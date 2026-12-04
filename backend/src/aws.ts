import { randomUUID } from 'node:crypto'
import {
  AdminAddUserToGroupCommand,
  AdminCreateUserCommand,
  AdminDeleteUserCommand,
  AdminGetUserCommand,
  AdminListGroupsForUserCommand,
  AdminRemoveUserFromGroupCommand,
  AdminUserGlobalSignOutCommand,
  CognitoIdentityProviderClient,
  ListUsersInGroupCommand,
  paginateListUsers,
  UsernameExistsException,
  UserNotFoundException,
  type AttributeType,
  type UserType,
} from '@aws-sdk/client-cognito-identity-provider'
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  NoSuchKey,
  NotFound,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from '@aws-sdk/client-s3'
import { createPresignedPost } from '@aws-sdk/s3-presigned-post'
import { ConditionalCheckFailedException, DynamoDBClient } from '@aws-sdk/client-dynamodb'
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb'
import { SendEmailCommand, SESv2Client } from '@aws-sdk/client-sesv2'
import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm'
import { Resolver } from 'node:dns/promises'
import {
  MESSAGE_DAYS,
  newMessageId,
  type Message,
} from '../../src/shared/content/contact.ts'
import { uploadRules, type UploadTicket } from '../../src/shared/content/uploads.ts'
import type { Admin, Role, Services } from './app.ts'
import { acceptsPass, canReceiveMail, messageEmail, type TurnstileResult } from './mail.ts'

export interface AwsSettings {
  mediaBucket: string
  userPool: string
  messagesTable: string
  /** Parameter Store name of the Turnstile secret key. */
  turnstileSecretName: string
  /** Pages the bot check may be passed on, such as evanlitchfield.com. */
  siteHostnames: string[]
  mailFrom: string
  mailTo: string
}

// Every message lives under this one key, sorted by its time-based ID.
const INBOX = 'inbox'
const PAGE_SIZE = 50

const GROUPS: Record<Role, string> = { owner: 'owners', editor: 'editors' }
const roleFromGroups = (groups: (string | undefined)[]): Role | null =>
  groups.includes(GROUPS.owner) ? 'owner' : groups.includes(GROUPS.editor) ? 'editor' : null

const attribute = (attributes: AttributeType[] | undefined, name: string) =>
  attributes?.find((entry) => entry.Name === name)?.Value ?? ''

/** Safe for any file name: plain text for old browsers, encoded for the rest. */
export function downloadHeader(fileName: string): string {
  const plain = fileName.replace(/[^\w .()-]/g, '_')
  const encoded = encodeURIComponent(fileName).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
  return `attachment; filename="${plain}"; filename*=UTF-8''${encoded}`
}

export function createAwsServices(settings: AwsSettings): Services {
  const { mediaBucket: bucket, userPool, messagesTable } = settings
  const s3 = new S3Client({})
  const cognito = new CognitoIdentityProviderClient({})
  const dynamo = DynamoDBDocumentClient.from(new DynamoDBClient({}))
  const ses = new SESv2Client({})
  const ssm = new SSMClient({})
  const dns = new Resolver({ timeout: 2500, tries: 2 })

  // Read once per warm Lambda. Kept out of the code and the template.
  let turnstileSecret: Promise<string> | undefined
  const secret = () =>
    (turnstileSecret ??= ssm
      .send(new GetParameterCommand({ Name: settings.turnstileSecretName, WithDecryption: true }))
      .then((result) => result.Parameter!.Value!)
      .catch((error: unknown) => {
        turnstileSecret = undefined
        throw error
      }))

  async function roleOf(id: string): Promise<Role | null> {
    try {
      const { Groups = [] } = await cognito.send(
        new AdminListGroupsForUserCommand({ UserPoolId: userPool, Username: id }),
      )
      return roleFromGroups(Groups.map((group) => group.GroupName))
    } catch (error) {
      if (error instanceof UserNotFoundException) return null
      throw error
    }
  }

  async function idsInGroup(role: Role): Promise<Set<string>> {
    const ids = new Set<string>()
    let token: string | undefined
    do {
      const result = await cognito.send(
        new ListUsersInGroupCommand({
          UserPoolId: userPool,
          GroupName: GROUPS[role],
          NextToken: token,
        }),
      )
      for (const user of result.Users ?? []) ids.add(user.Username!)
      token = result.NextToken
    } while (token)
    return ids
  }

  const addToGroup = (id: string, role: Role) =>
    cognito.send(
      new AdminAddUserToGroupCommand({
        UserPoolId: userPool,
        Username: id,
        GroupName: GROUPS[role],
      }),
    )

  return {
    roleOf,

    async getAdmin(id) {
      try {
        const user = await cognito.send(
          new AdminGetUserCommand({ UserPoolId: userPool, Username: id }),
        )
        return {
          id: user.Username!,
          email: attribute(user.UserAttributes, 'email'),
          role: await roleOf(id),
          active: user.UserStatus === 'CONFIRMED' && user.Enabled === true,
        }
      } catch (error) {
        if (error instanceof UserNotFoundException) return null
        throw error
      }
    },

    async listAdmins() {
      const [owners, editors] = await Promise.all([idsInGroup('owner'), idsInGroup('editor')])
      const users: UserType[] = []
      for await (const page of paginateListUsers({ client: cognito }, { UserPoolId: userPool })) {
        users.push(...(page.Users ?? []))
      }
      return users.map((user): Admin => {
        const id = user.Username!
        return {
          id,
          email: attribute(user.Attributes, 'email'),
          role: owners.has(id) ? 'owner' : editors.has(id) ? 'editor' : null,
          active: user.UserStatus === 'CONFIRMED' && user.Enabled === true,
        }
      })
    },

    async inviteAdmin(email, role) {
      try {
        const { User } = await cognito.send(
          new AdminCreateUserCommand({
            UserPoolId: userPool,
            Username: email,
            DesiredDeliveryMediums: ['EMAIL'],
            UserAttributes: [
              { Name: 'email', Value: email },
              { Name: 'email_verified', Value: 'true' },
            ],
          }),
        )
        await addToGroup(User!.Username!, role)
        return true
      } catch (error) {
        if (error instanceof UsernameExistsException) return false
        throw error
      }
    },

    async resendInvite(email) {
      await cognito.send(
        new AdminCreateUserCommand({
          UserPoolId: userPool,
          Username: email,
          MessageAction: 'RESEND',
          DesiredDeliveryMediums: ['EMAIL'],
        }),
      )
    },

    async setRole(id, role) {
      // Add before removing, so a failure in between never leaves someone without a role.
      await addToGroup(id, role)
      const other: Role = role === 'owner' ? 'editor' : 'owner'
      await cognito.send(
        new AdminRemoveUserFromGroupCommand({
          UserPoolId: userPool,
          Username: id,
          GroupName: GROUPS[other],
        }),
      )
    },

    async removeAdmin(id) {
      await cognito.send(
        new AdminUserGlobalSignOutCommand({ UserPoolId: userPool, Username: id }),
      )
      await cognito.send(new AdminDeleteUserCommand({ UserPoolId: userPool, Username: id }))
    },

    async readContent(page) {
      try {
        const object = await s3.send(
          new GetObjectCommand({ Bucket: bucket, Key: `content/${page}.json` }),
        )
        return { data: JSON.parse(await object.Body!.transformToString()), version: object.ETag! }
      } catch (error) {
        if (error instanceof NoSuchKey) return null
        throw error
      }
    },

    async writeContent(page, data, expected) {
      try {
        const result = await s3.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: `content/${page}.json`,
            Body: JSON.stringify(data),
            ContentType: 'application/json',
            CacheControl: 'no-cache',
            ...(expected === null ? { IfNoneMatch: '*' } : { IfMatch: expected }),
          }),
        )
        return result.ETag!
      } catch (error) {
        // 412: the version differs. 409: another save landed at the same moment.
        // 404: the page was expected to exist but doesn't.
        if (
          error instanceof S3ServiceException &&
          [404, 409, 412].includes(error.$metadata.httpStatusCode ?? 0)
        ) {
          return null
        }
        throw error
      }
    },

    async fileExists(key) {
      try {
        await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }))
        return true
      } catch (error) {
        if (error instanceof NotFound) return false
        throw error
      }
    },

    async deleteFile(key) {
      await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))
    },

    async createUpload({ folder, fileName }): Promise<UploadTicket> {
      const rule = uploadRules[folder]
      const key = `uploads/${folder}/${randomUUID()}.${rule.extension}`
      const fields: Record<string, string> = {
        'Content-Type': rule.contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
        ...(folder === 'resume' && {
          'Content-Disposition': downloadHeader(fileName ?? 'resume.pdf'),
        }),
      }
      // S3 enforces the exact name, type, and size, whatever the browser sends.
      const post = await createPresignedPost(s3, {
        Bucket: bucket,
        Key: key,
        Fields: fields,
        Conditions: [
          ['content-length-range', 1, rule.maxBytes],
          ...Object.entries(fields).map(([name, value]) => ({ [name]: value })),
        ],
        Expires: 300,
      })
      return { key, url: post.url, fields: post.fields }
    },

    async verifyHuman(token, ip) {
      const form = new URLSearchParams({ secret: await secret(), response: token })
      if (ip) form.set('remoteip', ip)
      const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(8000),
      })
      if (!response.ok) throw new Error(`Turnstile answered ${response.status}`)
      const result = (await response.json()) as TurnstileResult & { 'error-codes'?: string[] }
      if (!result.success) console.warn('Bot check refused', result['error-codes'])
      // A corrected secret in Parameter Store is then picked up on the next try.
      if (result['error-codes']?.includes('invalid-input-secret')) turnstileSecret = undefined
      return acceptsPass(result, settings.siteHostnames)
    },

    canReceiveMail: (domain) => canReceiveMail(dns, domain),

    async saveMessage(message) {
      const now = new Date()
      const id = newMessageId(now, randomUUID())
      await dynamo.send(
        new PutCommand({
          TableName: messagesTable,
          Item: {
            box: INBOX,
            id,
            ...message,
            sentAt: now.toISOString(),
            read: false,
            emailed: false,
            // DynamoDB deletes the message after this time (seconds).
            expiresAt: Math.floor(now.getTime() / 1000) + MESSAGE_DAYS * 24 * 60 * 60,
          },
          ConditionExpression: 'attribute_not_exists(id)',
        }),
      )
      return id
    },

    async emailMessage(message) {
      const { subject, text } = messageEmail(message)
      await ses.send(
        new SendEmailCommand({
          FromEmailAddress: settings.mailFrom,
          Destination: { ToAddresses: [settings.mailTo] },
          // Evan answers the visitor just by pressing Reply.
          ReplyToAddresses: [message.email],
          Content: {
            Simple: {
              Subject: { Data: subject, Charset: 'UTF-8' },
              Body: { Text: { Data: text, Charset: 'UTF-8' } },
            },
          },
        }),
      )
    },

    async markEmailed(id) {
      await dynamo.send(
        new UpdateCommand({
          TableName: messagesTable,
          Key: { box: INBOX, id },
          UpdateExpression: 'SET emailed = :yes',
          ExpressionAttributeValues: { ':yes': true },
        }),
      )
    },

    async listMessages(after) {
      const result = await dynamo.send(
        new QueryCommand({
          TableName: messagesTable,
          KeyConditionExpression: 'box = :inbox',
          ExpressionAttributeValues: { ':inbox': INBOX },
          ScanIndexForward: false,
          Limit: PAGE_SIZE,
          ...(after && { ExclusiveStartKey: { box: INBOX, id: after } }),
        }),
      )
      // Expired messages can linger for a day or two before DynamoDB removes them.
      const now = Date.now() / 1000
      const messages = (result.Items ?? [])
        .filter((item) => typeof item.expiresAt !== 'number' || item.expiresAt > now)
        .map(
          (item): Message => ({
            id: item.id,
            name: item.name,
            email: item.email,
            subject: item.subject,
            message: item.message,
            sentAt: item.sentAt,
            read: item.read === true,
            emailed: item.emailed === true,
          }),
        )
      const next = result.LastEvaluatedKey?.id
      return { messages, next: typeof next === 'string' ? next : null }
    },

    async setRead(id, read) {
      try {
        await dynamo.send(
          new UpdateCommand({
            TableName: messagesTable,
            Key: { box: INBOX, id },
            UpdateExpression: 'SET #read = :read',
            ExpressionAttributeNames: { '#read': 'read' },
            ExpressionAttributeValues: { ':read': read },
            ConditionExpression: 'attribute_exists(id)',
          }),
        )
        return true
      } catch (error) {
        if (error instanceof ConditionalCheckFailedException) return false
        throw error
      }
    },

    async deleteMessage(id) {
      await dynamo.send(new DeleteCommand({ TableName: messagesTable, Key: { box: INBOX, id } }))
    },
  }
}
