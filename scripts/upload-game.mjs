// Puts Friendly Fire on friendlyfire.evanlitchfield.com from the files in game-release/.
// It shows what it will upload and does nothing until you type y. See docs/aws-setup.md, part F.
//   --remove    takes the game down (the page goes back to "Coming soon")
//   --dry-run   shows what would happen without contacting AWS
//   --preview   unpacks the game so `npm run dev:friendlyfire` can show it locally (no AWS)
import { spawnSync } from 'node:child_process'
import {
  copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import {
  buildRelease, checkFolder, DEFAULT_STAGE, FILES, findGameRoot, formatMegabytes, stageFromPackagedHtml,
  stageFromProject,
} from './game-release.mjs'

const PROFILE = 'evan-site'
const REGION = 'us-east-1'
const STACK = 'evan-site'
const FOLDER = 'game-release'
const DRY_RUN = process.argv.includes('--dry-run')
const REMOVE = process.argv.includes('--remove')

class Stop extends Error {}
const stop = (message) => {
  throw new Stop(message)
}

function aws(args, { show = false } = {}) {
  const full = [...args, '--profile', PROFILE, '--region', REGION]
  if (DRY_RUN) {
    console.log(`  [dry run] aws ${full.join(' ')}`)
    return args[0] === 'sts' ? '{"Arn":"arn:aws:iam::0:user/dry-run","Account":"0000"}' : '{}'
  }
  const result = spawnSync('aws', full, {
    encoding: 'utf8',
    stdio: ['ignore', show ? 'inherit' : 'pipe', 'pipe'],
    env: { ...process.env, AWS_PAGER: '' },
  })
  if (result.error) stop(`Could not run the AWS command line: ${result.error.message}`)
  if (result.status !== 0) stop(`aws ${args.slice(0, 2).join(' ')} failed:\n${result.stderr.trim()}`)
  return result.stdout ?? ''
}
const awsJson = (args) => JSON.parse(aws([...args, '--output', 'json']) || '{}')

/** Windows' own tar opens zip files (and .sb3 files, which are zips). */
function unzip(file, into, only = []) {
  const windowsTar = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe')
  const tar = process.platform === 'win32' && existsSync(windowsTar) ? windowsTar : 'tar'
  mkdirSync(into, { recursive: true })
  const result = spawnSync(tar, ['-xf', file, '-C', into, ...only], { encoding: 'utf8' })
  if (result.status !== 0) stop(`Could not open ${file}:\n${(result.stderr || '').trim()}`)
}

function signIn() {
  const account = awsJson(['sts', 'get-caller-identity'])
  if (account.Arn?.endsWith(':root')) stop('Signed in as root. Sign in as alex-admin (part A5).')
  console.log(`Signed in as ${account.Arn?.split('/').pop()}`)
}

function findSite() {
  if (DRY_RUN) return { bucket: 'dry-run-bucket', distribution: 'DRYRUN' }
  const { Stacks } = awsJson(['cloudformation', 'describe-stacks', '--stack-name', STACK])
  const value = Object.fromEntries(Stacks[0].Outputs.map((o) => [o.OutputKey, o.OutputValue]))
  if (!value.FRIENDLYFIRES3BUCKET || !value.FRIENDLYFIREDISTRIBUTIONID) {
    stop('The Friendly Fire site was not found in AWS. Tell Claude.')
  }
  return { bucket: value.FRIENDLYFIRES3BUCKET, distribution: value.FRIENDLYFIREDISTRIBUTIONID }
}

function refresh(distribution) {
  aws([
    'cloudfront', 'create-invalidation', '--distribution-id', distribution,
    '--paths', '/game/*', '/downloads/*',
  ])
}

function readStage(projects, work) {
  if (projects.length === 0) {
    console.log(`No .sb3 file in ${FOLDER}, so the game is shown at Scratch's usual 480 x 360.`)
    return { ...DEFAULT_STAGE }
  }
  if (projects.length > 1) stop(`${FOLDER} has more than one .sb3 file. Keep only the current one.`)
  const into = join(work, 'project')
  unzip(join(FOLDER, projects[0]), into, ['project.json'])
  const file = join(into, 'project.json')
  if (!existsSync(file)) stop(`${projects[0]} doesn't look like a Scratch project.`)
  return stageFromProject(JSON.parse(readFileSync(file, 'utf8')))
}

/** The packager's own record of the size first, then the project's. */
function gameStage(game, projects, work) {
  return stageFromPackagedHtml(readFileSync(join(game, 'index.html'), 'utf8')) ?? readStage(projects, work)
}

function prepareGame(work) {
  const into = join(work, 'web')
  unzip(join(FOLDER, 'web.zip'), into)
  const entries = readdirSync(into, { withFileTypes: true }).map((entry) => ({
    name: entry.name,
    file: entry.isFile(),
  }))
  const root = findGameRoot(entries)
  const game = root === null ? null : join(into, root)
  if (!game || !existsSync(join(game, 'index.html'))) {
    stop('web.zip has no index.html. Package it again with Environment "Zip (ideal for websites)".')
  }
  return game
}

function readFolder() {
  if (!existsSync(FOLDER)) stop(`There is no ${FOLDER} folder in the project. See part F3.`)
  const result = checkFolder(readdirSync(FOLDER))
  if (result.missing.length) {
    stop(`${FOLDER} is missing ${result.missing.map((file) => file.name).join(', ')}. See part F4.`)
  }
  return result
}

const sizes = (found) =>
  found
    .filter((file) => file.download)
    .map((file) => ({ ...file, bytes: statSync(join(FOLDER, file.actual)).size }))

/** For `npm run dev:friendlyfire`: unpacks the game into game-release/preview. No AWS. */
function preview() {
  const { found, projects } = readFolder()
  const target = join(FOLDER, 'preview')
  rmSync(target, { recursive: true, force: true })
  const work = join(target, 'work')
  const unpacked = prepareGame(work)
  const stage = gameStage(unpacked, projects, work)
  const game = join(target, 'game')
  cpSync(unpacked, game, { recursive: true })
  rmSync(work, { recursive: true, force: true })
  writeFileSync(join(game, 'release.json'), `${JSON.stringify(buildRelease(stage, sizes(found)), null, 2)}\n`)
  console.log(`Ready. Run npm run dev:friendlyfire and open http://localhost:5175 (game shown at ${stage.width} x ${stage.height}).`)
}

async function upload(ask) {
  const { found, projects } = readFolder()

  signIn()
  const { bucket, distribution } = findSite()
  const work = mkdtempSync(join(tmpdir(), 'friendly-fire-'))
  try {
    const game = prepareGame(work)
    const stage = gameStage(game, projects, work)

    const downloads = sizes(found)

    console.log('\nThis will be uploaded:\n')
    console.log(`  Playable game     web.zip (${formatMegabytes(statSync(join(FOLDER, 'web.zip')).size)}), shown at ${stage.width} x ${stage.height}`)
    for (const file of downloads) {
      console.log(`  ${file.download.padEnd(26)} from ${file.actual} (${formatMegabytes(file.bytes)})`)
    }
    const skipped = FILES.filter((file) => file.download && !found.some((f) => f.id === file.id))
    for (const file of skipped) console.log(`  (no ${file.name}, so no ${file.label} download)`)
    console.log('\nThis replaces any game already on the site.')
    if ((await ask('Upload? (y/n): ')).toLowerCase() !== 'y') stop('Stopped. Nothing was changed.')

    // Copies under the names visitors see, so one sync uploads them and removes old ones.
    const shelf = join(work, 'downloads')
    mkdirSync(shelf)
    for (const file of downloads) copyFileSync(join(FOLDER, file.actual), join(shelf, file.download))

    console.log('\nUploading. The downloads are large, so this can take several minutes...')
    aws(
      // release.json is kept until the new one replaces it, so the page doesn't blink to "Coming soon".
      [
        's3', 'sync', game, `s3://${bucket}/game/`, '--delete', '--exclude', 'release.json',
        '--only-show-errors', '--cache-control', 'no-cache',
      ],
      { show: true },
    )
    aws(
      [
        's3', 'sync', shelf, `s3://${bucket}/downloads/`, '--delete', '--only-show-errors',
        '--cache-control', 'no-cache', '--content-disposition', 'attachment',
      ],
      { show: true },
    )
    // Last, so the page only offers the game once every file is in place.
    const release = join(work, 'release.json')
    writeFileSync(release, `${JSON.stringify(buildRelease(stage, downloads), null, 2)}\n`)
    aws([
      's3', 'cp', release, `s3://${bucket}/game/release.json`, '--only-show-errors',
      '--cache-control', 'no-cache', '--content-type', 'application/json',
    ])
    refresh(distribution)
    console.log('\nDone. Within a few minutes it is live at https://friendlyfire.evanlitchfield.com')
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

async function remove(ask) {
  signIn()
  const { bucket, distribution } = findSite()
  console.log('\nThis takes the game and its downloads off the site. The page will say "Coming soon".')
  if ((await ask('Remove the game? (y/n): ')).toLowerCase() !== 'y') stop('Stopped. Nothing was changed.')
  // First, so the page stops offering the game before its files go.
  aws(['s3', 'rm', `s3://${bucket}/game/release.json`, '--only-show-errors'])
  aws(['s3', 'rm', `s3://${bucket}/game/`, '--recursive', '--only-show-errors'])
  aws(['s3', 'rm', `s3://${bucket}/downloads/`, '--recursive', '--only-show-errors'])
  refresh(distribution)
  console.log('\nDone. The page shows "Coming soon" within a few minutes.')
}

const terminal = createInterface({ input: process.stdin, output: process.stdout })
try {
  const ask = async (question) => (await terminal.question(question)).trim()
  if (process.argv.includes('--preview')) preview()
  else await (REMOVE ? remove(ask) : upload(ask))
} catch (error) {
  if (!(error instanceof Stop)) throw error
  console.error(`\n${error.message}`)
  process.exitCode = 1
} finally {
  terminal.close()
}
