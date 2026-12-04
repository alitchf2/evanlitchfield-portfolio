import ImageField from '../ImageField.tsx'
import type { EditorProps } from '../PageEditor.tsx'
import { Panel, TextField } from '../ui.tsx'

export default function HomeEditor({ draft, setDraft, addFile, fileUrl }: EditorProps<'home'>) {
  return (
    <>
      <Panel title="Text">
        <TextField
          label="Title"
          required
          maxLength={100}
          value={draft.title}
          onChange={(title) => setDraft((page) => ({ ...page, title }))}
          error={draft.title.trim() ? undefined : 'The title is required.'}
        />
        <TextField
          label="Subtitle"
          maxLength={200}
          value={draft.subtitle}
          onChange={(subtitle) => setDraft((page) => ({ ...page, subtitle }))}
        />
      </Panel>
      <Panel title="Background">
        <ImageField
          label="Background photo"
          value={draft.background}
          onChange={(background) => setDraft((page) => ({ ...page, background }))}
          folder="home"
          maxEdge={2560}
          addFile={addFile}
          fileUrl={fileUrl}
        />
      </Panel>
    </>
  )
}
