import { z } from 'zod'

/** Where the upload script (scripts/upload-game.mjs) puts the game's details. */
export const RELEASE_URL = '/game/release.json'

export const DOWNLOADS = {
  windows: 'Windows',
  mac: 'Mac',
  linux: 'Linux',
  html: 'Play offline (HTML)',
} as const
export type DownloadId = keyof typeof DOWNLOADS

const releaseSchema = z.object({
  stage: z.object({ width: z.number().positive(), height: z.number().positive() }),
  downloads: z.array(
    z.object({
      id: z.enum(Object.keys(DOWNLOADS) as [DownloadId, ...DownloadId[]]),
      // Only plain names inside downloads/, never a path or another site.
      file: z.string().regex(/^[\w.-]+$/),
      bytes: z.number().int().nonnegative(),
    }),
  ),
})
export type Release = z.infer<typeof releaseSchema>

/** The released game, or null when there is none yet. */
export async function loadRelease(fetcher: typeof fetch = fetch): Promise<Release | null> {
  try {
    const response = await fetcher(RELEASE_URL, { cache: 'no-store' })
    if (!response.ok) return null
    const parsed = releaseSchema.safeParse(await response.json())
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

/** "87 MB", "640 KB". */
export function formatSize(bytes: number): string {
  if (bytes >= 1_000_000) return `${Math.round(bytes / 1_000_000)} MB`
  return `${Math.max(1, Math.round(bytes / 1000))} KB`
}
