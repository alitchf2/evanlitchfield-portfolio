// Creates or updates the AWS backend in infra/template.yaml. It lists every
// change and does nothing until you type "yes". See docs/aws-setup.md, part C.
// Use --bundle-only to build the API without contacting AWS.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { build } from 'esbuild'

const PROFILE = 'evan-site'
const REGION = 'us-east-1'
const STACK = 'evan-site'
const DOMAIN = 'evanlitchfield.com'
const SETTINGS = 'infra/deploy.local.json'
const PACKAGED = 'infra/build/packaged.yaml'

class Stop extends Error {}
const stop = (message) => {
  throw new Stop(message)
}

/** Runs the AWS command line. Returns null instead of stopping when `allow` matches the error. */
function aws(args, { allow, quiet = true } = {}) {
  const result = spawnSync('aws', [...args, '--profile', PROFILE, '--region', REGION], {
    encoding: 'utf8',
    stdio: ['ignore', quiet ? 'pipe' : 'inherit', 'pipe'],
    env: { ...process.env, AWS_PAGER: '' },
  })
  if (result.error) stop(`Could not run the AWS command line: ${result.error.message}`)
  if (result.status === 0) return result.stdout ?? ''
  if (allow?.test(result.stderr)) return null
  stop(`aws ${args.slice(0, 2).join(' ')} failed:\n${result.stderr.trim()}`)
}
const awsJson = (args, options) => {
  const output = aws([...args, '--output', 'json'], options)
  return output === null ? null : JSON.parse(output)
}

async function bundle() {
  rmSync('infra/build', { recursive: true, force: true })
  mkdirSync('infra/build', { recursive: true })
  await build({
    entryPoints: ['backend/src/index.ts'],
    outfile: 'infra/build/api/index.mjs',
    bundle: true,
    platform: 'node',
    target: 'node24',
    format: 'esm',
    minifySyntax: true,
    minifyWhitespace: true,
    logLevel: 'warning',
    // Lets bundled CommonJS packages load Node's own modules.
    banner: {
      js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
    },
  })
}

async function findSettings(ask) {
  const saved = existsSync(SETTINGS) ? JSON.parse(readFileSync(SETTINGS, 'utf8')) : {}

  if (!saved.HostedZoneId) {
    const zones = awsJson(['route53', 'list-hosted-zones-by-name', '--dns-name', DOMAIN])
    const matches = zones.HostedZones.filter(
      (zone) => zone.Name === `${DOMAIN}.` && !zone.Config?.PrivateZone,
    )
    if (matches.length !== 1) {
      stop(`Expected one hosted zone for ${DOMAIN}, found ${matches.length}. Tell Claude.`)
    }
    saved.HostedZoneId = matches[0].Id.replace('/hostedzone/', '')
  }

  if (!saved.CertificateArn) {
    const list = awsJson(['acm', 'list-certificates', '--certificate-statuses', 'ISSUED'])
    const matches = list.CertificateSummaryList.filter(
      (cert) =>
        cert.DomainName === `*.${DOMAIN}` ||
        cert.SubjectAlternativeNameSummaries?.includes(`*.${DOMAIN}`),
    )
    if (matches.length !== 1) {
      stop(`Expected one certificate for *.${DOMAIN}, found ${matches.length}. Tell Claude.`)
    }
    saved.CertificateArn = matches[0].CertificateArn
  }

  if (!saved.DeployerUserName) {
    const suggestion = 'github-actions-e-portfolio-deployer'
    const answer = await ask(`GitHub deployer user name [${suggestion}]: `)
    saved.DeployerUserName = answer || suggestion
  }
  aws(['iam', 'get-user', '--user-name', saved.DeployerUserName])

  // Kept only in the git-ignored settings file, never in the repository.
  while (!saved.ContactEmail) {
    const answer = (await ask("Email that contact messages go to (Evan's): ")).toLowerCase()
    if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(answer)) saved.ContactEmail = answer
    else console.log('That is not an email address. Try again.')
  }

  writeFileSync(SETTINGS, `${JSON.stringify(saved, null, 2)}\n`)
  return saved
}

function showChanges(changeSet) {
  const changes = changeSet.Changes.map(({ ResourceChange: change }) => change)
  console.log(`\nAWS will make these ${changes.length} changes:\n`)
  for (const { Action, ResourceType, LogicalResourceId, Replacement } of changes) {
    const note =
      Action === 'Remove' || Replacement === 'True'
        ? '   <-- STOP and ask Claude before continuing'
        : Replacement === 'Conditional'
          ? '   <-- may be replaced; ask Claude first'
          : ''
    console.log(`  ${Action.padEnd(7)} ${ResourceType.padEnd(40)} ${LogicalResourceId}${note}`)
  }
}

function showOutputs(stack) {
  const value = Object.fromEntries(stack.Outputs.map((o) => [o.OutputKey, o.OutputValue]))
  const variables = {
    ADMIN_S3_BUCKET: value.ADMINS3BUCKET,
    ADMIN_DISTRIBUTION_ID: value.ADMINDISTRIBUTIONID,
    FRIENDLYFIRE_S3_BUCKET: value.FRIENDLYFIRES3BUCKET,
    FRIENDLYFIRE_DISTRIBUTION_ID: value.FRIENDLYFIREDISTRIBUTIONID,
    VITE_MEDIA_URL: value.VITEMEDIAURL,
    VITE_API_URL: value.VITEAPIURL,
    VITE_USER_POOL_ID: value.VITEUSERPOOLID,
    VITE_USER_POOL_CLIENT_ID: value.VITEUSERPOOLCLIENTID,
  }
  console.log('\nGitHub variables for part D (not secret):\n')
  for (const [name, text] of Object.entries(variables)) console.log(`  ${name.padEnd(30)} ${text}`)
  console.log(`\nMedia bucket, for part G: ${value.MediaBucketName}`)
}

async function main(ask) {
  const account = awsJson(['sts', 'get-caller-identity'])
  if (account.Arn.endsWith(':root')) stop('Signed in as root. Sign in as alex-admin (part A5).')
  console.log(`Signed in as ${account.Arn.split('/').pop()}, account ending ${account.Account.slice(-4)}`)

  const settings = await findSettings(ask)

  console.log('Building the API...')
  await bundle()

  const artifacts = `${STACK}-artifacts-${account.Account}`
  const exists = aws(['s3api', 'head-bucket', '--bucket', artifacts], { allow: /404|Not Found/ })
  if (exists === null) {
    console.log('\nA private bucket is needed to hold API uploads (first time only).')
    if ((await ask('Create it? Type yes: ')) !== 'yes') stop('Stopped. Nothing was changed.')
    aws(['s3api', 'create-bucket', '--bucket', artifacts])
  }
  aws([
    'cloudformation', 'package',
    '--template-file', 'infra/template.yaml',
    '--s3-bucket', artifacts,
    '--output-template-file', PACKAGED,
  ])

  const missing = { allow: /does not exist/ }
  const describe = ['cloudformation', 'describe-stacks', '--stack-name', STACK]
  const status = awsJson(describe, missing)?.Stacks[0].StackStatus
  if (status === 'ROLLBACK_COMPLETE') {
    stop('The first attempt failed and must be cleared before retrying. See part C, "If it fails".')
  }
  if (status && status !== 'REVIEW_IN_PROGRESS' && !/_COMPLETE$/.test(status)) {
    stop(`AWS is still working (${status}). Wait a few minutes and try again.`)
  }
  const creating = !status || status === 'REVIEW_IN_PROGRESS'

  console.log('Working out what would change...')
  const name = `change-${Date.now()}`
  const target = ['--stack-name', STACK, '--change-set-name', name]
  aws([
    'cloudformation', 'create-change-set', ...target,
    '--change-set-type', creating ? 'CREATE' : 'UPDATE',
    '--template-body', `file://${PACKAGED}`,
    '--capabilities', 'CAPABILITY_IAM',
    '--parameters',
    ...Object.entries(settings).map(([key, value]) => `ParameterKey=${key},ParameterValue=${value}`),
  ])
  aws(['cloudformation', 'wait', 'change-set-create-complete', ...target], { allow: /./ })
  const changeSet = awsJson(['cloudformation', 'describe-change-set', ...target])

  const discard = () => {
    aws(['cloudformation', 'delete-change-set', ...target])
    if (creating) aws(['cloudformation', 'delete-stack', '--stack-name', STACK])
  }
  if (changeSet.Status === 'FAILED') {
    discard()
    if (/didn't contain changes|No updates/i.test(changeSet.StatusReason)) {
      console.log('\nAWS is already up to date.')
      if (!creating) showOutputs(awsJson(describe).Stacks[0])
      return
    }
    stop(`AWS rejected the template:\n${changeSet.StatusReason}`)
  }

  showChanges(changeSet)
  if ((await ask('\nMake these changes? Type yes to continue: ')) !== 'yes') {
    discard()
    stop('Stopped. Nothing was changed.')
  }

  aws(['cloudformation', 'execute-change-set', ...target])
  console.log('\nWorking. This usually takes 5 to 15 minutes. Leave this window open.')
  const wait = creating ? 'stack-create-complete' : 'stack-update-complete'
  aws(['cloudformation', 'wait', wait, '--stack-name', STACK], { allow: /./ })

  const stack = awsJson(describe).Stacks[0]
  if (!['CREATE_COMPLETE', 'UPDATE_COMPLETE'].includes(stack.StackStatus)) {
    const { StackEvents } = awsJson([
      'cloudformation', 'describe-stack-events', '--stack-name', STACK,
    ])
    const failures = StackEvents.filter((event) => event.ResourceStatus.endsWith('_FAILED'))
    console.log('\nWhat failed, most recent first:')
    for (const event of failures.slice(0, 10)) {
      console.log(`  ${event.LogicalResourceId}: ${event.ResourceStatusReason}`)
    }
    stop(`AWS did not finish (${stack.StackStatus}). Send Claude the lines above, without account numbers.`)
  }

  aws([
    'cloudformation', 'update-termination-protection',
    '--enable-termination-protection', '--stack-name', STACK,
  ])
  console.log('\nDone.')
  showOutputs(stack)
}

if (process.argv.includes('--bundle-only')) {
  await bundle()
  console.log('Built infra/build/api')
} else {
  const terminal = createInterface({ input: process.stdin, output: process.stdout })
  try {
    await main(async (question) => (await terminal.question(question)).trim())
  } catch (error) {
    if (!(error instanceof Stop)) throw error
    console.error(`\n${error.message}`)
    process.exitCode = 1
  } finally {
    terminal.close()
  }
}
