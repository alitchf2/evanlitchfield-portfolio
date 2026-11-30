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
import { uploadRules, type UploadTicket } from '../../src/shared/content/uploads.ts'
import type { Admin, Role, Services } from './app.ts'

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

export function createAwsServices(bucket: string, userPool: string): Services {
  const s3 = new S3Client({})
  const cognito = new CognitoIdentityProviderClient({})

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
  }
}
