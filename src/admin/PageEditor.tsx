import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react'
import { contentSchemas, type PageContent, type PageName } from '../shared/content/schemas.ts'
import { placeholders } from '../shared/placeholders/index.ts'
import { ApiError, errorMessage, type Api } from './api.ts'
import { fileKeysIn, pendingKey, uploadPending, type PendingFile } from './pending.ts'
import PreviewFrame, { type Device } from './PreviewFrame.tsx'
import SplitView from './SplitView.tsx'
import { useWidth } from './useWidth.ts'
import { Button, Notice } from './ui.tsx'
import type { UploadFolder } from '../shared/content/uploads.ts'

/** What each page's form gets. */
export interface EditorProps<P extends PageName> {
  draft: PageContent[P]
  setDraft: (update: (draft: PageContent[P]) => PageContent[P]) => void
  /** Keeps a chosen file until Save, and returns its temporary key. */
  addFile: (blob: Blob, folder: UploadFolder, fileName?: string) => string
  /** The address to show any file at, saved or not. */
  fileUrl: (key: string) => string
  /** Changes whenever the draft is replaced from outside, such as by Cancel. */
  revision: number
}

interface Loaded<P extends PageName> {
  saved: PageContent[P]
  version: string | null
  isPlaceholder: boolean
}

type Status =
  | { name: 'loading' }
  | { name: 'load-failed'; message: string }
  | { name: 'editing' }
  | { name: 'saving'; progress: string }
  | { name: 'saved' }
  | { name: 'save-failed'; message: string; issues?: string[] }
  | { name: 'conflict' }

type View = 'both' | 'current' | 'change'

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

interface PageEditorProps<P extends PageName> {
  page: P
  title: string
  api: Api
  onDirtyChange: (dirty: boolean) => void
  form: ComponentType<EditorProps<P>>
}

export default function PageEditor<P extends PageName>({
  page,
  title,
  api,
  onDirtyChange,
  form: Form,
}: PageEditorProps<P>) {
  const [loaded, setLoaded] = useState<Loaded<P> | null>(null)
  const [draft, setDraftState] = useState<PageContent[P] | null>(null)
  const [status, setStatus] = useState<Status>({ name: 'loading' })
  const [pending, setPending] = useState(() => new Map<string, PendingFile>())
  const [device, setDevice] = useState<Device>('desktop')
  const [view, setView] = useState<View>('both')
  const [revision, setRevision] = useState(0)
  const fileUrls = useRef<string[]>([])
  const [previewBox, previewWidth] = useWidth<HTMLElement>()

  const load = useCallback(async () => {
    try {
      const stored = await api.getContent(page)
      const neverSaved = stored.data === null
      const saved = neverSaved
        ? placeholders[page]
        : (contentSchemas[page].parse(stored.data) as PageContent[P])
      setLoaded({ saved, version: stored.version, isPlaceholder: neverSaved })
      setDraftState(saved)
      setPending(new Map())
      setRevision((count) => count + 1)
      setStatus({ name: 'editing' })
    } catch (error) {
      setStatus({ name: 'load-failed', message: errorMessage(error) })
    }
  }, [api, page])

  useEffect(() => {
    void (async () => load())()
  }, [load])

  const dirty = loaded !== null && draft !== null && !same(loaded.saved, draft)
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange])

  // Chosen files are only in this browser until saved, so free them when leaving.
  useEffect(() => {
    const urls = fileUrls.current
    return () => urls.forEach((url) => URL.revokeObjectURL(url))
  }, [])

  const setDraft = useCallback((update: (draft: PageContent[P]) => PageContent[P]) => {
    setDraftState((current) => (current === null ? current : update(current)))
    setStatus((current) => (current.name === 'saved' || current.name === 'save-failed' ? { name: 'editing' } : current))
  }, [])

  const addFile = useCallback((blob: Blob, folder: UploadFolder, fileName?: string) => {
    const key = pendingKey(folder)
    const url = URL.createObjectURL(blob)
    fileUrls.current.push(url)
    setPending((current) => new Map(current).set(key, { blob, folder, fileName, url }))
    return key
  }, [])

  const fileUrl = useCallback(
    (key: string) => pending.get(key)?.url ?? api.mediaUrl(key),
    [pending, api],
  )

  const cancel = () => {
    if (!loaded) return
    setDraftState(loaded.saved)
    setPending(new Map())
    setRevision((count) => count + 1)
    setStatus({ name: 'editing' })
  }

  const save = async () => {
    if (!loaded || !draft) return
    const check = contentSchemas[page].safeParse(draft)
    if (!check.success) {
      const issues = check.error.issues.map((issue) => issue.message)
      return setStatus({ name: 'save-failed', message: 'Some of the changes need fixing first:', issues })
    }
    try {
      setStatus({ name: 'saving', progress: 'Saving...' })
      const ready = await uploadPending(api, draft, pending, (done, total) => {
        if (total) setStatus({ name: 'saving', progress: `Uploading files: ${done} of ${total}...` })
      })
      setStatus({ name: 'saving', progress: 'Saving...' })
      const result = await api.saveContent(page, ready, loaded.version)
      const saved = contentSchemas[page].parse(result.data) as PageContent[P]
      setLoaded({ saved, version: result.version, isPlaceholder: false })
      setDraftState(saved)
      setPending(new Map())
      setRevision((count) => count + 1)
      setStatus({ name: 'saved' })
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) return setStatus({ name: 'conflict' })
      setStatus({ name: 'save-failed', message: `Nothing was saved. ${errorMessage(error)}` })
    }
  }

  if (status.name === 'loading') return <p role="status">Loading {title}...</p>
  if (status.name === 'load-failed' || !loaded || !draft) {
    return (
      <div className="space-y-3">
        <Notice tone="error">{status.name === 'load-failed' ? status.message : 'Something went wrong.'}</Notice>
        <Button onClick={() => void load()}>Try again</Button>
      </div>
    )
  }

  const saving = status.name === 'saving'
  // Side-by-side previews go one above the other when there isn't room for two.
  const pairUp = view === 'both' && previewWidth >= (device === 'desktop' ? 720 : 440)
  const filesFor = (content: unknown) =>
    Object.fromEntries(fileKeysIn(content).map((key) => [key, fileUrl(key)]))

  const previews = {
    current: (
      <PreviewFrame
        title="Current view"
        page={page}
        content={loaded.saved}
        isPlaceholder={loaded.isPlaceholder}
        device={device}
        files={filesFor(loaded.saved)}
      />
    ),
    change: (
      <PreviewFrame
        title={dirty ? 'Change preview' : 'Change preview (no changes yet)'}
        page={page}
        content={draft}
        isPlaceholder={loaded.isPlaceholder && !dirty}
        device={device}
        files={filesFor(draft)}
      />
    ),
  }

  return (
    <div className="pb-28">
      <h1 className="mb-5 text-2xl font-semibold">{title}</h1>

      {status.name === 'conflict' && (
        <div className="mb-4">
          <Notice tone="error">
            <p>Someone else saved this page while you were editing, so your changes weren't saved.</p>
            <p className="mt-1">Reload to see their version. Your unsaved changes will be lost, so copy any text you need first.</p>
            <Button className="mt-2" onClick={() => void load()}>
              Reload this page
            </Button>
          </Notice>
        </div>
      )}

      <SplitView
        label="Resize the editing and preview sides"
        minLeft={380}
        minRight={340}
        left={<Form draft={draft} setDraft={setDraft} addFile={addFile} fileUrl={fileUrl} revision={revision} />}
        right={
        <section aria-label="Previews" ref={previewBox} className="space-y-3">
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <fieldset className="flex items-center gap-2">
              <legend className="sr-only">Preview size</legend>
              {(['desktop', 'phone'] as const).map((size) => (
                <Button key={size} tone={device === size ? 'primary' : 'secondary'} aria-pressed={device === size} onClick={() => setDevice(size)}>
                  {size === 'desktop' ? 'Computer' : 'Phone'}
                </Button>
              ))}
            </fieldset>
            <fieldset className="flex items-center gap-2">
              <legend className="sr-only">Which previews</legend>
              {(['both', 'current', 'change'] as const).map((choice) => (
                <Button key={choice} tone={view === choice ? 'primary' : 'secondary'} aria-pressed={view === choice} onClick={() => setView(choice)}>
                  {{ both: 'Side by side', current: 'Current only', change: 'Change only' }[choice]}
                </Button>
              ))}
            </fieldset>
          </div>
          <div className={`grid gap-4 ${pairUp ? 'grid-cols-2' : ''}`}>
            {view !== 'change' && previews.current}
            {view !== 'current' && previews.change}
          </div>
        </section>
        }
      />

      {(dirty || saving || status.name === 'saved' || status.name === 'save-failed') && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-stone-300 bg-white/95 px-4 py-3 shadow-[0_-4px_20px_#0002] lg:left-64">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <div role="status" aria-live="polite" className="min-w-0">
              {saving && status.progress}
              {status.name === 'saved' && !dirty && <span className="font-semibold text-green-800">Saved. The website now shows this.</span>}
              {status.name === 'save-failed' && (
                <div className="font-medium text-red-800">
                  <p>{status.message}</p>
                  {status.issues && (
                    <ul className="list-disc pl-5">
                      {[...new Set(status.issues)].map((issue) => (
                        <li key={issue}>{issue}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              {dirty && !saving && status.name !== 'save-failed' && 'You have unsaved changes.'}
            </div>
            {dirty && (
              <div className="flex gap-2">
                <Button onClick={cancel} disabled={saving}>
                  Cancel
                </Button>
                <Button tone="primary" onClick={() => void save()} disabled={saving || status.name === 'conflict'}>
                  Save
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
