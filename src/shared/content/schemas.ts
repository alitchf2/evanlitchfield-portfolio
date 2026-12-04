import { z } from 'zod'
import { richTextSchema } from './richText.ts'
import { isRealDate } from './timeline.ts'

/** The single definition of what each page can contain, used by site, admin, and API. */

const id = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/)
const text = (max: number) => z.string().trim().min(1).max(max)
const optionalText = (max: number) => z.string().trim().max(max).optional()

const listOf = <T extends z.ZodType<{ id: string }>>(item: T, max: number) =>
  z
    .array(item)
    .max(max)
    .refine((items) => new Set(items.map((entry) => entry.id)).size === items.length, 'Duplicate id')

const mediaKey = (folder: string, extension: string) =>
  z.string().regex(new RegExp(`^uploads/${folder}/[A-Za-z0-9-]{1,64}\\.${extension}$`))

const image = (folder: string) =>
  z.object({
    key: mediaKey(folder, 'webp'),
    thumbKey: mediaKey(folder, 'webp').optional(),
    width: z.number().int().positive().max(10_000),
    height: z.number().int().positive().max(10_000),
  })

export const homeSchema = z.object({
  title: text(100),
  subtitle: z.string().trim().max(200),
  background: image('home').nullable(),
})

export const timelineEntrySchema = z.object({
  id,
  event: text(200),
  date: z
    .object({
      year: z.number().int().min(1900).max(2200),
      month: z.number().int().min(1).max(12),
      day: z.number().int().min(1).max(31).optional(),
    })
    .refine(isRealDate, 'That date does not exist'),
})

export const aboutSchema = z.object({
  headshot: image('about').nullable(),
  body: richTextSchema,
  timeline: listOf(timelineEntrySchema, 300),
})

const resumeItemSchema = z.object({
  id,
  primary: text(200),
  secondary: optionalText(200),
  tertiary: optionalText(200),
})

export const resumeSchema = z.object({
  pdf: z.object({ key: mediaKey('resume', 'pdf'), fileName: text(200) }).nullable(),
  sections: listOf(z.object({ id, title: text(100), items: listOf(resumeItemSchema, 200) }), 50),
})

export const MAX_FEATURED_TAPES = 10

const tapeSchema = z.object({
  id,
  title: text(200),
  videoId: z.string().regex(/^[A-Za-z0-9_-]{11}$/),
})

export const tapesSchema = z
  .object({
    tapes: listOf(tapeSchema, 500),
    featuredIds: z
      .array(id)
      .max(MAX_FEATURED_TAPES)
      .refine((ids) => new Set(ids).size === ids.length, 'A tape is featured twice'),
  })
  .refine(({ tapes, featuredIds }) => {
    const known = new Set(tapes.map((tape) => tape.id))
    return featuredIds.every((featured) => known.has(featured))
  }, 'A featured tape does not exist')
  .refine(
    ({ tapes }) => new Set(tapes.map((tape) => tape.videoId)).size === tapes.length,
    'The same YouTube video is added twice',
  )
  .refine(
    ({ tapes }) => new Set(tapes.map((tape) => tapeTitleKey(tape.title))).size === tapes.length,
    'Two tapes have the same title',
  )

/** Titles count as the same regardless of capitals and extra spaces. */
export function tapeTitleKey(title: string): string {
  return title.trim().replace(/\s+/g, ' ').toLowerCase()
}

export const gallerySchema = z.object({
  photos: listOf(z.object({ id, image: image('gallery'), caption: optionalText(500) }), 500),
})

export const contentSchemas = {
  home: homeSchema,
  about: aboutSchema,
  resume: resumeSchema,
  tapes: tapesSchema,
  gallery: gallerySchema,
}

export type PageName = keyof typeof contentSchemas
export type PageContent = { [P in PageName]: z.infer<(typeof contentSchemas)[P]> }
export const pageNames = Object.keys(contentSchemas) as PageName[]

export function parseContent<P extends PageName>(page: P, data: unknown): PageContent[P] {
  return contentSchemas[page].parse(data) as PageContent[P]
}
