import { describe, expect, it } from 'vitest'
import { placeholders } from '../placeholders/index.ts'
import { createMockBackend } from './mockBackend.ts'
import { richTextSchema } from './richText.ts'
import {
  contentSchemas,
  pageNames,
  resumeSchema,
  tapesSchema,
  timelineEntrySchema,
} from './schemas.ts'
import { ConflictError, loadPage, savePage, type ContentBackend } from './store.ts'
import { canMovePast, formatDate, isUpcoming, orderTimeline } from './timeline.ts'
import { parseYouTubeId } from './youtube.ts'

const ID = 'abcDEF123_-'

describe('parseYouTubeId', () => {
  it.each([
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtube.com/watch?list=abc&v=${ID}&t=10s`,
    `http://m.youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}?si=xyz`,
    `youtu.be/${ID}`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://www.youtube.com/live/${ID}`,
    `https://www.youtube.com/embed/${ID}`,
    `  https://youtu.be/${ID}  `,
  ])('accepts %s', (link) => {
    expect(parseYouTubeId(link)).toBe(ID)
  })

  it.each([
    '',
    'hello',
    ID,
    'https://vimeo.com/12345',
    'https://www.youtube.com/@channel',
    'https://www.youtube.com/watch',
    'https://youtu.be/short',
    `https://youtube.com.evil.com/watch?v=${ID}`,
    `javascript:alert(1)//youtu.be/${ID}`,
  ])('rejects %j', (link) => {
    expect(parseYouTubeId(link)).toBeNull()
  })
})

describe('timeline', () => {
  const entry = (year: number, month: number, day?: number) => ({ date: { year, month, day } })

  it('sorts by month, keeping day-less entries where they were placed in the month', () => {
    const input = [entry(2021, 1), entry(2020, 12, 1), entry(2020, 12), entry(2019, 5, 9)]
    expect(orderTimeline(input)).toEqual([
      entry(2019, 5, 9),
      entry(2020, 12, 1),
      entry(2020, 12),
      entry(2021, 1),
    ])
    expect(input[0]).toEqual(entry(2021, 1))
  })

  it('keeps days in order around day-less entries', () => {
    const named = (event: string, month: number, day?: number) => ({ event, date: { year: 2020, month, day } })
    const thanksgiving = named('Thanksgiving', 11)
    const wokeUp = named('Woke up', 12)
    const ran = named('Ran', 12)
    const christmas = named('Christmas', 12, 25)
    const newYears = named("New Year's Eve", 12, 31)
    // New Year's Eve was put before Christmas, so they trade places; Ran stays between them.
    expect(orderTimeline([wokeUp, newYears, ran, christmas, thanksgiving]).map((e) => e.event)).toEqual([
      'Thanksgiving', 'Woke up', 'Christmas', 'Ran', "New Year's Eve",
    ])
  })

  it('moves only entries without a day, and only within their month', () => {
    expect(canMovePast({ year: 2020, month: 12 }, { year: 2020, month: 12, day: 25 })).toBe(true)
    expect(canMovePast({ year: 2020, month: 12 }, { year: 2020, month: 12 })).toBe(true)
    expect(canMovePast({ year: 2020, month: 12, day: 25 }, { year: 2020, month: 12 })).toBe(false)
    expect(canMovePast({ year: 2020, month: 12, day: 25 }, { year: 2020, month: 12, day: 25 })).toBe(false)
    expect(canMovePast({ year: 2020, month: 11 }, { year: 2020, month: 12 })).toBe(false)
    expect(canMovePast({ year: 2019, month: 12 }, { year: 2020, month: 12 })).toBe(false)
  })

  it('formats with and without a day', () => {
    expect(formatDate({ year: 2020, month: 12 })).toBe('December 2020')
    expect(formatDate({ year: 2020, month: 12, day: 4 })).toBe('December 4, 2020')
  })

  it('decides what is upcoming', () => {
    const today = new Date(2026, 10, 29)
    expect(isUpcoming({ year: 2026, month: 11, day: 29 }, today)).toBe(false)
    expect(isUpcoming({ year: 2026, month: 11, day: 30 }, today)).toBe(true)
    expect(isUpcoming({ year: 2026, month: 11 }, today)).toBe(false)
    expect(isUpcoming({ year: 2026, month: 12 }, today)).toBe(true)
  })

  it('rejects dates that do not exist', () => {
    const ok = (date: object) =>
      timelineEntrySchema.safeParse({ id: 'a', event: 'x', date }).success
    expect(ok({ year: 2024, month: 2, day: 29 })).toBe(true)
    expect(ok({ year: 2023, month: 2, day: 29 })).toBe(false)
    expect(ok({ year: 2023, month: 13 })).toBe(false)
    expect(ok({ year: 2023 })).toBe(false)
  })
})

describe('rich text', () => {
  const link = (href: string) => ({
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'text', text: 'x', marks: [{ type: 'link', attrs: { href } }] }],
      },
    ],
  })

  it.each(['https://example.com', 'http://example.com', 'mailto:a@example.com'])(
    'allows %s',
    (href) => {
      expect(richTextSchema.safeParse(link(href)).success).toBe(true)
    },
  )

  it.each(['javascript:alert(1)', ' JaVaScRiPt:alert(1)', 'data:text/html,x', '//a.com', 'a'])(
    'blocks %s',
    (href) => {
      expect(richTextSchema.safeParse(link(href)).success).toBe(false)
    },
  )

  it('blocks unknown nodes and drops unknown attributes', () => {
    const script = { type: 'doc', content: [{ type: 'script' }] }
    expect(richTextSchema.safeParse(script).success).toBe(false)
    const parsed = richTextSchema.parse({
      type: 'doc',
      content: [{ type: 'paragraph', attrs: { onclick: 'x' } }],
    })
    expect(parsed.content[0]).toEqual({ type: 'paragraph' })
  })

  it('allows nested lists up to the limit and no deeper', () => {
    const nest = (depth: number): object => ({
      type: 'bulletList',
      content: [
        {
          type: 'listItem',
          content: [{ type: 'paragraph' }, ...(depth > 1 ? [nest(depth - 1)] : [])],
        },
      ],
    })
    const ok = (depth: number) =>
      richTextSchema.safeParse({ type: 'doc', content: [nest(depth)] }).success
    expect(ok(5)).toBe(true)
    expect(ok(6)).toBe(false)
  })
})

describe('page schemas', () => {
  const tapes = (count: number) =>
    Array.from({ length: count }, (_, i) => ({ id: `t${i}`, title: `T${i}`, videoId: `${ID.slice(0, 9)}${String(i).padStart(2, '0')}` }))
  const featuring = (count: number) => ({
    tapes: tapes(11),
    featuredIds: tapes(count).map((tape) => tape.id),
  })

  it('limits featured tapes to 10 that exist, each once', () => {
    const ok = (data: object) => tapesSchema.safeParse(data).success
    expect(ok(featuring(10))).toBe(true)
    expect(ok(featuring(11))).toBe(false)
    expect(ok({ tapes: tapes(1), featuredIds: ['nope'] })).toBe(false)
    expect(ok({ tapes: tapes(1), featuredIds: ['t0', 't0'] })).toBe(false)
  })

  it('refuses the same video or title twice', () => {
    const ok = (list: object[]) => tapesSchema.safeParse({ tapes: list, featuredIds: [] }).success
    const [a, b] = tapes(2)
    expect(ok([a, b])).toBe(true)
    expect(ok([a, { ...b, videoId: a.videoId }])).toBe(false)
    expect(ok([a, { ...b, title: `  ${a.title.toLowerCase()} ` }])).toBe(false)
  })

  it('requires only the first resume column', () => {
    const ok = (item: object) =>
      resumeSchema.safeParse({
        pdf: null,
        sections: [{ id: 's', title: 'S', items: [{ id: 'i', ...item }] }],
      }).success
    expect(ok({ primary: 'A' })).toBe(true)
    expect(ok({ primary: 'A', secondary: 'B', tertiary: 'C' })).toBe(true)
    expect(ok({ secondary: 'B' })).toBe(false)
    expect(ok({ primary: '   ' })).toBe(false)
  })

  it('rejects file paths outside the upload folders', () => {
    const ok = (key: string) =>
      resumeSchema.safeParse({ pdf: { key, fileName: 'r.pdf' }, sections: [] }).success
    expect(ok('uploads/resume/abc-1.pdf')).toBe(true)
    expect(ok('uploads/resume/../x.pdf')).toBe(false)
    expect(ok('content/home.json')).toBe(false)
  })

  it.each(pageNames)('%s placeholder is valid', (page) => {
    expect(contentSchemas[page].safeParse(placeholders[page]).success).toBe(true)
  })
})

describe('loading and saving', () => {
  const makeBackend = () => {
    const map = new Map<string, string>()
    return createMockBackend({
      getItem: (key) => map.get(key) ?? null,
      setItem: (key, value) => void map.set(key, value),
    })
  }

  it('shows the placeholder only until the first save', async () => {
    const backend = makeBackend()
    expect((await loadPage(backend, 'home')).isPlaceholder).toBe(true)
    await savePage(backend, 'home', { title: 'New', subtitle: '', background: null }, null)
    const loaded = await loadPage(backend, 'home')
    expect(loaded.isPlaceholder).toBe(false)
    expect(loaded.data.title).toBe('New')
  })

  it('keeps a saved-but-empty page empty', async () => {
    const backend = makeBackend()
    await savePage(backend, 'resume', { pdf: null, sections: [] }, null)
    const loaded = await loadPage(backend, 'resume')
    expect(loaded).toMatchObject({ isPlaceholder: false, data: { sections: [] } })
  })

  it('refuses a stale save', async () => {
    const backend = makeBackend()
    const page = { title: 'A', subtitle: '', background: null }
    const first = await savePage(backend, 'home', page, null)
    await savePage(backend, 'home', { ...page, title: 'B' }, first.version)
    const stale = savePage(backend, 'home', { ...page, title: 'C' }, first.version)
    await expect(stale).rejects.toThrow(ConflictError)
    expect((await loadPage(backend, 'home')).data.title).toBe('B')
  })

  it('never hides a failure or corrupt data behind placeholders', async () => {
    const backend = makeBackend()
    const down: ContentBackend = { ...backend, read: () => Promise.reject(new Error('down')) }
    await expect(loadPage(down, 'home')).rejects.toThrow('down')
    const corrupt: ContentBackend = {
      ...backend,
      read: async () => ({ data: { bad: true }, version: '1' }),
    }
    await expect(loadPage(corrupt, 'home')).rejects.toThrow()
  })
})
