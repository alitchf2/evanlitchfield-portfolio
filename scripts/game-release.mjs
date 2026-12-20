// The parts of upload-game.mjs that don't touch AWS, so they can be tested.

/** What goes in the game-release folder, and the name visitors download it as. */
export const FILES = [
  { id: 'web', name: 'web.zip', required: true },
  { id: 'windows', label: 'Windows', name: 'windows.zip', download: 'Friendly-Fire-Windows.zip' },
  { id: 'mac', label: 'Mac', name: 'mac.zip', download: 'Friendly-Fire-Mac.zip' },
  { id: 'linux', label: 'Linux', name: 'linux.zip', download: 'Friendly-Fire-Linux.zip' },
  { id: 'html', label: 'offline HTML', name: 'friendly-fire.html', download: 'Friendly-Fire.html' },
]

export const DEFAULT_STAGE = { width: 480, height: 360 }

/**
 * Checks the folder's file names. Returns the files found, the required ones missing,
 * and the .sb3 files (the stage size is read from one).
 */
export function checkFolder(names) {
  const lower = new Map(names.map((name) => [name.toLowerCase(), name]))
  const found = FILES.filter((file) => lower.has(file.name)).map((file) => ({
    ...file,
    actual: lower.get(file.name),
  }))
  const missing = FILES.filter((file) => file.required && !lower.has(file.name))
  const projects = names.filter((name) => name.toLowerCase().endsWith('.sb3'))
  return { found, missing, projects }
}

/**
 * TurboWarp keeps a custom stage size in a stage comment ending "// _twconfig_".
 * Scratch projects have no such comment and use 480 x 360.
 */
export function stageFromProject(project) {
  const stage = project?.targets?.find((target) => target.isStage)
  for (const comment of Object.values(stage?.comments ?? {})) {
    const text = typeof comment?.text === 'string' ? comment.text : ''
    if (!text.includes('_twconfig_')) continue
    try {
      const config = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
      const { width, height } = config
      if (width > 0 && height > 0 && Number.isFinite(width) && Number.isFinite(height)) {
        return { width, height }
      }
    } catch {
      // A damaged comment: fall through to the default.
    }
  }
  return { ...DEFAULT_STAGE }
}

/**
 * The packager writes the stage size it used into the game's index.html, which beats the .sb3
 * because the size can also be changed in the packager. Null if it isn't there.
 */
export function stageFromPackagedHtml(html) {
  const match = /scaffolding\.width\s*=\s*(\d+)\s*;\s*scaffolding\.height\s*=\s*(\d+)/.exec(html)
  if (!match) return null
  const [width, height] = [Number(match[1]), Number(match[2])]
  return width > 0 && height > 0 ? { width, height } : null
}

/** The page reads this to show the game and its download buttons. */
export function buildRelease(stage, downloads, released = new Date()) {
  return {
    stage,
    downloads: downloads.map(({ id, download, bytes }) => ({ id, file: download, bytes })),
    released: released.toISOString(),
  }
}

/** Finds the folder holding index.html: the zip's top level, or its only folder. */
export function findGameRoot(entries) {
  if (entries.some((entry) => entry.name === 'index.html' && entry.file)) return ''
  const folders = entries.filter((entry) => !entry.file)
  if (folders.length === 1 && entries.length === 1) return folders[0].name
  return null
}

export const formatMegabytes = (bytes) => `${(bytes / 1_000_000).toFixed(1)} MB`
