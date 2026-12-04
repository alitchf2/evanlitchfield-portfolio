import { useState } from 'react'
import type { PageContent } from '../../shared/content/schemas.ts'
import { canMovePast, formatDate, isRealDate, orderTimeline, type PartialDate } from '../../shared/content/timeline.ts'
import ImageField from '../ImageField.tsx'
import { newId } from '../ids.ts'
import type { EditorProps } from '../PageEditor.tsx'
import SortableList from '../SortableList.tsx'
import { Button, Notice, Panel, TextField } from '../ui.tsx'
import RichTextEditor from './RichTextEditor.tsx'

type Entry = PageContent['about']['timeline'][number]

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December']

interface EntryDraft {
  event: string
  month: string
  year: string
  day: string
}

const blank: EntryDraft = { event: '', month: '', year: '', day: '' }
const toDraft = ({ event, date }: Entry): EntryDraft => ({
  event,
  month: String(date.month),
  year: String(date.year),
  day: date.day ? String(date.day) : '',
})

/** Returns a problem to show, or the finished date. */
function readDate({ month, year, day }: EntryDraft): string | PartialDate {
  if (!month) return 'Choose a month.'
  if (!/^\d{4}$/.test(year.trim())) return 'Enter the year as four digits, such as 2024.'
  const date: PartialDate = {
    year: Number(year),
    month: Number(month),
    ...(day && { day: Number(day) }),
  }
  if (date.year < 1900 || date.year > 2200) return 'Enter a year between 1900 and 2200.'
  if (!isRealDate(date)) return `${MONTHS[date.month - 1]} doesn't have ${day} days in ${year}.`
  return date
}

function EntryForm({ initial, submitLabel, onSubmit, onCancel }: {
  initial: EntryDraft
  submitLabel: string
  onSubmit: (entry: Omit<Entry, 'id'>) => void
  onCancel?: () => void
}) {
  const [draft, setDraft] = useState(initial)
  const [problem, setProblem] = useState('')
  const set = (field: keyof EntryDraft) => (value: string) =>
    setDraft((current) => ({ ...current, [field]: value }))

  const submit = () => {
    if (!draft.event.trim()) return setProblem('Describe the event.')
    const date = readDate(draft)
    if (typeof date === 'string') return setProblem(date)
    setProblem('')
    onSubmit({ event: draft.event.trim(), date })
    setDraft(blank)
  }

  const select = 'mt-1 block min-h-11 w-full rounded border border-stone-400 bg-white px-2'
  return (
    <div className="space-y-3 rounded border border-stone-300 bg-stone-50 p-3">
      <TextField label="Event" required maxLength={200} value={draft.event} onChange={set('event')} placeholder="Type an event here..." />
      <div className="grid grid-cols-3 gap-2">
        <label className="font-medium">
          Month
          <select className={select} value={draft.month} onChange={(event) => set('month')(event.target.value)}>
            <option value="">Choose</option>
            {MONTHS.map((name, index) => (
              <option key={name} value={index + 1}>{name}</option>
            ))}
          </select>
        </label>
        <label className="font-medium">
          Year
          <input className={select} inputMode="numeric" maxLength={4} value={draft.year} onChange={(event) => set('year')(event.target.value)} />
        </label>
        <label className="font-medium">
          Day <span className="font-normal text-stone-600">(optional)</span>
          <select className={select} value={draft.day} onChange={(event) => set('day')(event.target.value)}>
            <option value="">None</option>
            {Array.from({ length: 31 }, (_, index) => (
              <option key={index} value={index + 1}>{index + 1}</option>
            ))}
          </select>
        </label>
      </div>
      {problem && <p role="alert" className="font-medium text-red-800">{problem}</p>}
      <div className="flex gap-2">
        <Button tone="primary" onClick={submit}>{submitLabel}</Button>
        {onCancel && <Button onClick={onCancel}>Cancel</Button>}
      </div>
    </div>
  )
}

function TimelineEditor({ entries, onChange }: { entries: Entry[]; onChange: (entries: Entry[]) => void }) {
  const [editing, setEditing] = useState<string | null>(null)
  const [blocked, setBlocked] = useState('')
  // Shown in the order visitors see; every change is put back into date order.
  const ordered = orderTimeline(entries)
  const update = (next: Entry[]) => {
    setBlocked('')
    onChange(orderTimeline(next))
  }
  // An entry may move only if it may pass every entry between here and there.
  const allowMove = (from: number, to: number) => {
    const step = to > from ? 1 : -1
    for (let index = from + step; index !== to + step; index += step) {
      if (!canMovePast(ordered[from].date, ordered[index].date)) return false
    }
    return true
  }

  return (
    <Panel title="Timeline">
      <EntryForm
        initial={blank}
        submitLabel="Add to timeline"
        onSubmit={(entry) => update([...ordered, { id: newId(), ...entry }])}
      />
      {blocked && <Notice tone="error">{blocked}</Notice>}
      {ordered.length === 0 ? (
        <p className="text-stone-600">No entries yet.</p>
      ) : (
        <SortableList
          items={ordered}
          onChange={update}
          describe={(entry) => entry.event}
          allowMove={allowMove}
          onBlocked={(entry) =>
            setBlocked(`${entry.event} cannot be moved to that spot given the date information given.`)
          }
          render={(entry) =>
            editing === entry.id ? (
              <EntryForm
                initial={toDraft(entry)}
                submitLabel="Update entry"
                onCancel={() => setEditing(null)}
                onSubmit={(changed) => {
                  const sameMonth =
                    changed.date.year === entry.date.year && changed.date.month === entry.date.month
                  const edited = { ...entry, ...changed }
                  // A new month puts the entry at the end of that month.
                  update(
                    sameMonth
                      ? ordered.map((item) => (item.id === entry.id ? edited : item))
                      : [...ordered.filter((item) => item.id !== entry.id), edited],
                  )
                  setEditing(null)
                }}
              />
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 p-1">
                <div className="min-w-0">
                  <p className="text-sm text-stone-600">{formatDate(entry.date)}</p>
                  <p className="font-medium break-words">{entry.event}</p>
                </div>
                <div className="flex gap-2">
                  <Button onClick={() => setEditing(entry.id)} aria-label={`Edit: ${entry.event}`}>Edit</Button>
                  <Button
                    tone="danger"
                    aria-label={`Remove: ${entry.event}`}
                    onClick={() => update(ordered.filter((item) => item.id !== entry.id))}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            )
          }
        />
      )}
    </Panel>
  )
}

export default function AboutEditor({ draft, setDraft, addFile, fileUrl, revision }: EditorProps<'about'>) {
  return (
    <>
      <Panel title="Profile">
        <ImageField
          label="Profile picture"
          value={draft.headshot}
          onChange={(headshot) => setDraft((page) => ({ ...page, headshot }))}
          folder="about"
          maxEdge={1600}
          addFile={addFile}
          fileUrl={fileUrl}
        />
      </Panel>
      <Panel title="About text">
        <RichTextEditor
          key={revision}
          label="About text"
          value={draft.body}
          onChange={(body) => setDraft((page) => ({ ...page, body }))}
        />
      </Panel>
      <TimelineEditor
        entries={draft.timeline}
        onChange={(timeline) => setDraft((page) => ({ ...page, timeline }))}
      />
    </>
  )
}
