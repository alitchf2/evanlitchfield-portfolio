import { useState } from 'react'
import { MAX_FEATURED_TAPES, tapeTitleKey, type PageContent } from '../../shared/content/schemas.ts'
import { parseYouTubeId } from '../../shared/content/youtube.ts'
import { newId } from '../ids.ts'
import type { EditorProps } from '../PageEditor.tsx'
import SortableList from '../SortableList.tsx'
import { Button, Panel, TextField } from '../ui.tsx'

type Tape = PageContent['tapes']['tapes'][number]

const LINK_HINT = 'Any YouTube link works, such as youtu.be/... or youtube.com/watch?v=... The video must be public or unlisted.'

function TapeForm({ initial, others, submitLabel, onSubmit, onCancel }: {
  initial: { title: string; link: string }
  /** The other tapes, which this one mustn't repeat. */
  others: Tape[]
  submitLabel: string
  onSubmit: (tape: Omit<Tape, 'id'>) => void
  onCancel?: () => void
}) {
  const [title, setTitle] = useState(initial.title)
  const [link, setLink] = useState(initial.link)
  const [errors, setErrors] = useState<{ title?: string; link?: string }>({})

  const submit = () => {
    const videoId = parseYouTubeId(link)
    const sameVideo = others.find((tape) => tape.videoId === videoId)
    const sameTitle = others.find((tape) => tapeTitleKey(tape.title) === tapeTitleKey(title))
    const found = {
      title: !title.trim()
        ? 'Give the tape a title.'
        : sameTitle
          ? `"${sameTitle.title}" is already used as a title.`
          : undefined,
      link: !videoId
        ? "That isn't a YouTube video link."
        : sameVideo
          ? `That video has already been added as "${sameVideo.title}".`
          : undefined,
    }
    setErrors(found)
    if (found.title || found.link || !videoId) return
    onSubmit({ title: title.trim(), videoId })
    setTitle('')
    setLink('')
  }

  return (
    <div className="space-y-3 rounded border border-stone-300 bg-stone-50 p-3">
      <TextField label="Title" required maxLength={200} value={title} onChange={setTitle} error={errors.title} />
      <TextField label="YouTube link" required type="url" value={link} onChange={setLink} error={errors.link} hint={LINK_HINT} />
      <div className="flex gap-2">
        <Button tone="primary" onClick={submit}>{submitLabel}</Button>
        {onCancel && <Button onClick={onCancel}>Cancel</Button>}
      </div>
    </div>
  )
}

const thumbnail = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`

/** Filled when the tape is featured. */
function PinButton({ title, pinned, disabled, onClick }: {
  title: string
  pinned: boolean
  disabled?: boolean
  onClick: () => void
}) {
  const hint = pinned
    ? 'Featured. Click to stop featuring.'
    : disabled
      ? `${MAX_FEATURED_TAPES} tapes are already featured.`
      : 'Click to feature this tape.'
  return (
    <button
      type="button"
      aria-label={`Featured: ${title}`}
      aria-pressed={pinned}
      title={hint}
      disabled={disabled}
      onClick={onClick}
      className={`grid size-11 flex-none place-items-center rounded-full disabled:cursor-not-allowed disabled:opacity-40 ${pinned ? 'text-[#4d0f1b]' : 'text-stone-500 hover:bg-stone-100 hover:text-stone-800'}`}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill={pinned ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
        <path d="M9 3h6l-1 6 4 4v2H6v-2l4-4-1-6Z" />
        <path d="M12 15v6" fill="none" />
      </svg>
    </button>
  )
}

export default function TapesEditor({ draft, setDraft }: EditorProps<'tapes'>) {
  const [editing, setEditing] = useState<string | null>(null)
  const { tapes, featuredIds } = draft
  const full = featuredIds.length >= MAX_FEATURED_TAPES
  const byId = new Map(tapes.map((tape) => [tape.id, tape]))
  const featured = featuredIds.flatMap((id) => byId.get(id) ?? [])

  const setTapes = (next: Tape[]) => setDraft((page) => ({ ...page, tapes: next }))
  const setFeatured = (ids: string[]) => setDraft((page) => ({ ...page, featuredIds: ids }))
  const toggleFeatured = (id: string) =>
    setFeatured(featuredIds.includes(id) ? featuredIds.filter((entry) => entry !== id) : [...featuredIds, id])

  return (
    <>
      <Panel title="Add a tape">
        <TapeForm
          initial={{ title: '', link: '' }}
          others={tapes}
          submitLabel="Add tape"
          onSubmit={(tape) => setTapes([...tapes, { id: newId(), ...tape }])}
        />
      </Panel>

      <Panel title={`Featured tapes (${featured.length} of ${MAX_FEATURED_TAPES})`}>
        {featured.length === 0 ? (
          <p className="text-stone-600">None yet. Click a tape's pin to feature it.</p>
        ) : (
          <SortableList
            items={featured}
            onChange={(items) => setFeatured(items.map((tape) => tape.id))}
            describe={(tape) => tape.title}
            render={(tape) => (
              <div className="flex items-center gap-3">
                <img src={thumbnail(tape.videoId)} alt="" className="w-24 flex-none rounded" />
                <span className="min-w-0 flex-1 break-words font-medium">{tape.title}</span>
                <PinButton title={tape.title} pinned onClick={() => toggleFeatured(tape.id)} />
              </div>
            )}
          />
        )}
      </Panel>

      <Panel title={`All tapes (${tapes.length})`}>
        {tapes.length === 0 ? (
          <p className="text-stone-600">No tapes yet.</p>
        ) : (
          <SortableList
            items={tapes}
            onChange={setTapes}
            describe={(tape) => tape.title}
            render={(tape) =>
              editing === tape.id ? (
                <TapeForm
                  initial={{ title: tape.title, link: `https://youtu.be/${tape.videoId}` }}
                  others={tapes.filter((entry) => entry.id !== tape.id)}
                  submitLabel="Update tape"
                  onCancel={() => setEditing(null)}
                  onSubmit={(changed) => {
                    setTapes(tapes.map((entry) => (entry.id === tape.id ? { ...entry, ...changed } : entry)))
                    setEditing(null)
                  }}
                />
              ) : (
                <div className="flex items-start gap-1">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
                  <img src={thumbnail(tape.videoId)} alt="" className="w-28 flex-none rounded" />
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-medium">{tape.title}</p>
                    <a className="text-sm underline" href={`https://youtu.be/${tape.videoId}`} target="_blank" rel="noopener noreferrer">
                      Open on YouTube
                    </a>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button onClick={() => setEditing(tape.id)} aria-label={`Edit: ${tape.title}`}>Edit</Button>
                    <Button
                      tone="danger"
                      aria-label={`Remove: ${tape.title}`}
                      onClick={() =>
                        setDraft((page) => ({
                          tapes: page.tapes.filter((entry) => entry.id !== tape.id),
                          featuredIds: page.featuredIds.filter((id) => id !== tape.id),
                        }))
                      }
                    >
                      Remove
                    </Button>
                  </div>
                </div>
                <PinButton
                  title={tape.title}
                  pinned={featuredIds.includes(tape.id)}
                  disabled={full && !featuredIds.includes(tape.id)}
                  onClick={() => toggleFeatured(tape.id)}
                />
                </div>
              )
            }
          />
        )}
        {full && (
          <p className="text-sm text-stone-600">
            {MAX_FEATURED_TAPES} tapes are featured, the most allowed. Unpin one to feature another.
          </p>
        )}
      </Panel>
    </>
  )
}
