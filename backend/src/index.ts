import { createApp } from './app.ts'
import { createAwsServices } from './aws.ts'

/** The parts of API Gateway's event that are used here. */
interface HttpApiEvent {
  rawPath: string
  body?: string
  isBase64Encoded: boolean
  queryStringParameters?: Record<string, string | undefined>
  requestContext: {
    http: { method: string; sourceIp?: string }
    authorizer?: { jwt?: { claims?: Record<string, unknown> } }
  }
}

function setting(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}

const handle = createApp(
  createAwsServices({
    mediaBucket: setting('MEDIA_BUCKET'),
    userPool: setting('USER_POOL_ID'),
    messagesTable: setting('MESSAGES_TABLE'),
    turnstileSecretName: setting('TURNSTILE_SECRET_NAME'),
    siteHostnames: setting('SITE_HOSTNAMES').split(','),
    mailFrom: setting('MAIL_FROM'),
    mailTo: setting('MAIL_TO'),
  }),
)

export async function handler(event: HttpApiEvent) {
  const body =
    event.body && event.isBase64Encoded
      ? Buffer.from(event.body, 'base64').toString('utf8')
      : event.body
  const response = await handle({
    method: event.requestContext.http.method,
    path: event.rawPath,
    claims: event.requestContext.authorizer?.jwt?.claims ?? {},
    body,
    query: event.queryStringParameters,
    ip: event.requestContext.http.sourceIp,
  })
  return {
    statusCode: response.status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    body: response.body === undefined ? '' : JSON.stringify(response.body),
  }
}
