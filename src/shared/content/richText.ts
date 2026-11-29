import { z } from 'zod'

/**
 * Formatted text is stored as structured data, never HTML. These schemas are
 * an allow-list: an unknown node or mark is rejected and an unknown attribute
 * is dropped, so saved text cannot carry scripts.
 */
export const safeLink = z
  .string()
  .max(2048)
  .refine((href) => {
    try {
      return ['http:', 'https:', 'mailto:'].includes(new URL(href).protocol)
    } catch {
      return false
    }
  }, 'Links must start with http://, https:// or mailto:')

const mark = z.discriminatedUnion('type', [
  z.object({ type: z.literal('bold') }),
  z.object({ type: z.literal('italic') }),
  z.object({ type: z.literal('underline') }),
  z.object({ type: z.literal('strike') }),
  z.object({ type: z.literal('link'), attrs: z.object({ href: safeLink }) }),
])

const inline = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('text'),
    text: z.string().min(1).max(20_000),
    marks: z.array(mark).max(5).optional(),
  }),
  z.object({ type: z.literal('hardBreak') }),
])

const paragraph = z.object({
  type: z.literal('paragraph'),
  content: z.array(inline).max(500).optional(),
})
const heading = z.object({
  type: z.literal('heading'),
  attrs: z.object({ level: z.union([z.literal(2), z.literal(3)]) }),
  content: z.array(inline).max(100).optional(),
})

export type ListItem = { type: 'listItem'; content: ListChild[] }
export type ListBlock = { type: 'bulletList' | 'orderedList'; content: ListItem[] }
export type ListChild = z.infer<typeof paragraph> | ListBlock

/** Depth is bounded so a crafted document cannot overflow the stack. */
const MAX_LIST_DEPTH = 5

function listSchema(depth: number): z.ZodType<ListBlock> {
  const child: z.ZodType<ListChild> =
    depth < MAX_LIST_DEPTH ? z.union([paragraph, listSchema(depth + 1)]) : paragraph
  const item = z.object({ type: z.literal('listItem'), content: z.array(child).min(1).max(20) })
  return z.object({
    type: z.enum(['bulletList', 'orderedList']),
    content: z.array(item).min(1).max(200),
  })
}

const list = listSchema(1)
const quote = z.object({
  type: z.literal('blockquote'),
  content: z.array(z.union([paragraph, list])).min(1).max(50),
})

export const richTextSchema = z.object({
  type: z.literal('doc'),
  content: z.array(z.union([paragraph, heading, list, quote])).max(500),
})
export type RichText = z.infer<typeof richTextSchema>
