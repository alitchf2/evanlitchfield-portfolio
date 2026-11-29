import type { PageContent } from '../content/schemas.ts'

const comingSoon = (title: string) => ({
  id: title.toLowerCase(),
  title,
  items: [{ id: `${title.toLowerCase()}-1`, primary: 'Coming soon' }],
})

/**
 * Shown for a page only until its first save in admin. Never add real or
 * realistic credits, awards, or people here: visitors could mistake them for
 * Evan's own. Null images and empty lists are drawn as "coming soon" states.
 */
export const placeholders: PageContent = {
  home: { title: 'Evan Litchfield', subtitle: 'Actor | Singer | Dancer', background: null },
  about: {
    headshot: null,
    body: {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'About text coming soon.' }] },
      ],
    },
    timeline: [],
  },
  resume: {
    pdf: null,
    sections: [comingSoon('Credits'), comingSoon('Awards'), comingSoon('Training')],
  },
  tapes: { tapes: [], featuredIds: [] },
  gallery: { photos: [] },
}
