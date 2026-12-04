import { useEffect, useRef, useState } from 'react'
import type { PageContent } from '../../shared/content/schemas.ts'
import { pdfProblem } from '../images.ts'
import { newId } from '../ids.ts'
import type { EditorProps } from '../PageEditor.tsx'
import SortableList from '../SortableList.tsx'
import { Button, FilePicker, Notice, Panel, TextField } from '../ui.tsx'

type Section = PageContent['resume']['sections'][number]
type Item = Section['items'][number]

const MAX_COLUMNS = 3
const columnsIn = (item: Item) => (item.tertiary ? 3 : item.secondary ? 2 : 1)

/** One line: starts with one column; more can be added up to three. */
function ItemColumns({ item, onChange }: { item: Item; onChange: (item: Item) => void }) {
  const [shown, setShown] = useState(() => columnsIn(item))
  const count = Math.max(shown, columnsIn(item))
  const row = useRef<HTMLDivElement>(null)
  const added = useRef(false)
  // A column that was just added gets the cursor, which also scrolls it into view.
  useEffect(() => {
    if (!added.current) return
    added.current = false
    const inputs = row.current?.querySelectorAll('input')
    inputs?.[inputs.length - 1]?.focus()
  }, [count])
  const name = item.primary.trim() || 'empty line'
  const values = [item.primary, item.secondary ?? '', item.tertiary ?? '']
  const write = (next: string[]) =>
    onChange({ ...item, primary: next[0], secondary: next[1] || undefined, tertiary: next[2] || undefined })

  return (
    // Columns keep a comfortable width and the row scrolls sideways when they don't fit.
    <div ref={row} className="flex items-end gap-2 overflow-x-auto pb-1">
      {values.slice(0, count).map((value, index) => (
        <div key={index} className="min-w-48 flex-1 basis-48">
          {index === 0 ? (
            <TextField
              label="Column 1"
              required
              maxLength={200}
              value={value}
              onChange={(text) => write(values.with(0, text))}
              error={value.trim() ? undefined : 'Required.'}
            />
          ) : (
            <div className="flex items-end gap-1">
              <div className="min-w-0 flex-1">
                <TextField
                  label={`Column ${index + 1}`}
                  markOptional={false}
                  maxLength={200}
                  value={value}
                  onChange={(text) => write(values.with(index, text))}
                />
              </div>
              <button
                type="button"
                aria-label={`Remove column ${index + 1} from: ${name}`}
                title="Remove this column"
                className="grid min-h-11 w-9 flex-none place-items-center rounded text-xl text-stone-600 hover:bg-stone-100 hover:text-red-800"
                onClick={() => {
                  write([...values.toSpliced(index, 1), ''])
                  setShown(count - 1)
                }}
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>
          )}
        </div>
      ))}
      {count < MAX_COLUMNS && (
        <button
          type="button"
          aria-label={`Add a column to: ${name}`}
          title="Add a column"
          className="grid min-h-11 w-11 flex-none place-items-center rounded border border-dashed border-stone-400 text-2xl text-stone-700 hover:bg-stone-100"
          onClick={() => {
            added.current = true
            setShown(count + 1)
          }}
        >
          <span aria-hidden="true">+</span>
        </button>
      )}
    </div>
  )
}

function SectionEditor({ section, onChange, onRemove, revision }: {
  section: Section
  onChange: (section: Section) => void
  onRemove: () => void
  revision: number
}) {
  const setItems = (items: Item[]) => onChange({ ...section, items })
  const setItem = (id: string, change: Partial<Item>) =>
    setItems(section.items.map((item) => (item.id === id ? { ...item, ...change } : item)))
  const name = section.title.trim() || 'Untitled section'

  return (
    <div className="space-y-3 p-1">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-48 flex-1">
          <TextField
            label="Section title"
            required
            maxLength={100}
            value={section.title}
            onChange={(title) => onChange({ ...section, title })}
            error={section.title.trim() ? undefined : 'A title is required.'}
          />
        </div>
        <Button
          tone="danger"
          aria-label={`Remove section: ${name}`}
          onClick={() => {
            if (window.confirm(`Remove the "${name}" section and everything in it?`)) onRemove()
          }}
        >
          Remove section
        </Button>
      </div>
      {section.items.length > 0 && (
        <SortableList
          items={section.items}
          onChange={setItems}
          describe={(item, index) => item.primary.trim() || `item ${index + 1}`}
          render={(item) => (
            <div>
              <ItemColumns key={revision} item={item} onChange={(changed) => setItem(item.id, changed)} />
              <Button
                tone="quiet"
                className="text-red-800"
                aria-label={`Remove line: ${item.primary || 'empty line'}`}
                onClick={() => setItems(section.items.filter((entry) => entry.id !== item.id))}
              >
                Remove line
              </Button>
            </div>
          )}
        />
      )}
      <Button onClick={() => setItems([...section.items, { id: newId(), primary: '' }])}>
        Add a line to {name}
      </Button>
    </div>
  )
}

export default function ResumeEditor({ draft, setDraft, addFile, revision }: EditorProps<'resume'>) {
  const [problem, setProblem] = useState('')
  const setSections = (sections: Section[]) => setDraft((page) => ({ ...page, sections }))

  const choosePdf = ([file]: File[]) => {
    if (!file) return
    const issue = pdfProblem(file)
    if (issue) return setProblem(issue)
    setProblem('')
    const fileName = file.name.replace(/[\\/]/g, '_').slice(0, 200)
    setDraft((page) => ({ ...page, pdf: { key: addFile(file, 'resume', fileName), fileName } }))
  }

  return (
    <>
      <Panel title="Downloadable resume">
        {draft.pdf && <p>Current file: <strong className="break-all">{draft.pdf.fileName}</strong></p>}
        <div className="flex flex-wrap gap-2">
          <FilePicker label={draft.pdf ? 'Replace PDF' : 'Choose PDF'} accept="application/pdf,.pdf" onFiles={choosePdf} />
          {draft.pdf && (
            <Button tone="danger" onClick={() => setDraft((page) => ({ ...page, pdf: null }))}>
              Remove PDF
            </Button>
          )}
        </div>
        <p className="text-sm text-stone-600">PDF up to 10 MB.</p>
        {problem && <Notice tone="error">{problem}</Notice>}
      </Panel>
      <Panel title="Sections">
        {draft.sections.length === 0 && <p className="text-stone-600">No sections yet.</p>}
        <SortableList
          items={draft.sections}
          onChange={setSections}
          describe={(section, index) => section.title.trim() || `section ${index + 1}`}
          render={(section) => (
            <SectionEditor
              section={section}
              revision={revision}
              onChange={(changed) => setSections(draft.sections.map((entry) => (entry.id === section.id ? changed : entry)))}
              onRemove={() => setSections(draft.sections.filter((entry) => entry.id !== section.id))}
            />
          )}
        />
        <Button
          tone="primary"
          onClick={() => setSections([...draft.sections, { id: newId(), title: '', items: [{ id: newId(), primary: '' }] }])}
        >
          Add section
        </Button>
      </Panel>
    </>
  )
}
