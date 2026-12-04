import type { PageContent } from '../shared/content/schemas.ts'
import type { ContentBackend } from '../shared/content/store.ts'

/**
 * Sample content for local development, opened with ?demo. It is never part of
 * a production build. The videos are public test clips, not Evan's.
 */
const photo = (folder: string, n: number, width: number, height: number) => ({
  key: `uploads/${folder}/demo-${n}-${width}x${height}.webp`,
  width,
  height,
})

const paragraph = (text: string) => ({
  type: 'paragraph' as const,
  content: [{ type: 'text' as const, text }],
})

const photoSizes = [
  [1200, 800],
  [800, 1200],
  [1000, 1000],
  [1600, 700],
  [900, 1200],
  [1200, 900],
  [700, 1400],
]

const clips = ['M7lc1UVf-VE', 'aqz-KE-bpKQ']

const content: PageContent = {
  home: {
    title: 'Evan Litchfield',
    subtitle: 'Actor | Singer | Dancer',
    background: photo('home', 1, 1920, 1080),
  },
  about: {
    headshot: photo('about', 1, 800, 1000),
    body: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Sample text with ' },
            { type: 'text', text: 'bold', marks: [{ type: 'bold' }] },
            { type: 'text', text: ', ' },
            { type: 'text', text: 'italic', marks: [{ type: 'italic' }] },
            { type: 'text', text: ', and ' },
            {
              type: 'text',
              text: 'a link',
              marks: [{ type: 'link', attrs: { href: 'https://example.com' } }],
            },
            { type: 'text', text: '.' },
          ],
        },
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Sample heading' }],
        },
        {
          type: 'bulletList',
          content: ['First bullet', 'Second bullet'].map((text) => ({
            type: 'listItem',
            content: [paragraph(text)],
          })),
        },
        ...[1, 2, 3].map(() =>
          paragraph('This sample paragraph fills space with a realistic amount of text. '.repeat(4)),
        ),
      ],
    },
    timeline: [
      // Deliberately out of order: the page sorts them.
      { id: 'future', event: 'Sample future event', date: { year: 2199, month: 4 } },
      ...[1, 2, 3, 4, 5, 6, 7].map((n) => ({
        id: `event-${n}`,
        event: `Sample event ${n}`,
        date: { year: 2016 + n, month: 2 + n, ...(n % 2 === 0 && { day: 14 }) },
      })),
    ],
  },
  resume: {
    pdf: { key: 'uploads/resume/demo.pdf', fileName: 'sample-resume.pdf' },
    sections: [
      {
        id: 'credits',
        title: 'Credits',
        items: [1, 2, 3, 4].map((n) => ({
          id: `credit-${n}`,
          primary: `Show title ${n}`,
          secondary: 'Role',
          tertiary: 'Theatre',
        })),
      },
      {
        id: 'awards',
        title: 'Awards',
        items: [{ id: 'award-1', primary: 'Award name', secondary: 'Organization' }],
      },
      {
        id: 'training',
        title: 'Training',
        items: [
          { id: 'training-1', primary: 'A single-column item' },
          { id: 'training-2', primary: 'First and third only', tertiary: 'Third column' },
        ],
      },
    ],
  },
  tapes: {
    tapes: [1, 2, 3, 4, 5, 6, 7].map((n) => ({
      id: `tape-${n}`,
      title: `Sample tape ${n}`,
      // Each video may appear once, so only tapes 2 and 3 play; the rest are stand-ins.
      videoId: clips[n - 2] ?? `sampleTape${n}`,
    })),
    featuredIds: ['tape-3', 'tape-2', 'tape-5', 'tape-4'],
  },
  gallery: {
    photos: photoSizes.map(([width, height], index) => ({
      id: `photo-${index + 1}`,
      image: photo('gallery', index + 1, width, height),
      ...(index % 2 === 0 && { caption: `Sample caption for photo ${index + 1}` }),
    })),
  },
}

export const demoBackend: ContentBackend = {
  read: async (page) => ({ data: content[page], version: 'demo' }),
  write: () => Promise.reject(new Error('Demo content is read-only')),
}

/** Draws a labeled block of the right size in place of each photo. */
export function demoMedia(key: string): string {
  const match = /demo-(\d+)-(\d+)x(\d+)/.exec(key)
  if (!match) return 'data:application/pdf,'
  const [, n, width, height] = match
  const hue = (Number(n) * 47 + 340) % 360
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
    `<rect width="100%" height="100%" fill="hsl(${hue} 35% 38%)"/>` +
    `<circle cx="50%" cy="50%" r="22%" fill="hsl(${hue} 35% 48%)"/>` +
    `<text x="50%" y="50%" fill="#fff" font-family="sans-serif" font-size="40" text-anchor="middle">` +
    `Sample ${width} x ${height}</text></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}
