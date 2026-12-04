import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { richTextSchema, safeLink, type RichText } from '../../shared/content/richText.ts'

/** Keeps only what the site can show, so a save never fails on stray formatting. */
function clean(json: unknown): RichText {
  const parsed = richTextSchema.safeParse(json)
  return parsed.success ? parsed.data : (json as RichText)
}

function setLink(editor: Editor) {
  const current = editor.getAttributes('link').href as string | undefined
  const answer = window.prompt('Link address (leave empty to remove the link):', current ?? 'https://')
  if (answer === null) return
  const href = answer.trim()
  if (!href || href === 'https://') {
    editor.chain().focus().extendMarkRange('link').unsetLink().run()
    return
  }
  const withScheme = /^[a-z]+:/i.test(href) ? href : `https://${href}`
  if (!safeLink.safeParse(withScheme).success) {
    window.alert('Links must be web addresses (https://...) or email addresses (mailto:...).')
    return
  }
  editor.chain().focus().extendMarkRange('link').setLink({ href: withScheme }).run()
}

type ListKind = 'bullet' | 'ordered' | 'none'
type Style = 'paragraph' | 'heading' | 'subheading'

const toolButton = 'inline-flex min-h-9 min-w-9 items-center justify-center rounded px-1.5 text-stone-800 hover:bg-stone-200 disabled:opacity-35 disabled:hover:bg-transparent'
const pressed = 'bg-[#4d0f1b]/12 text-[#4d0f1b] ring-1 ring-[#4d0f1b]/40'

function ToolButton({ label, active, disabled, onClick, children }: {
  label: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      // Keeps the text selected while clicking the toolbar.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`${toolButton} ${active ? pressed : ''}`}
    >
      {children}
    </button>
  )
}

const BulletIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" fill="currentColor">
    {[5, 10, 15].map((y) => <circle key={y} cx="3.5" cy={y} r="1.6" />)}
    {[5, 10, 15].map((y) => <rect key={y} x="7" y={y - 0.9} width="11" height="1.8" rx="0.9" />)}
  </svg>
)
const NumberIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" fill="currentColor">
    {[5, 10, 15].map((y, index) => (
      <text key={y} x="0.5" y={y + 2.6} fontSize="7" fontWeight="700" fontFamily="system-ui, sans-serif">{index + 1}</text>
    ))}
    {[5, 10, 15].map((y) => <rect key={y} x="7" y={y - 0.9} width="11" height="1.8" rx="0.9" />)}
  </svg>
)

/** One List button that asks which kind, as word processors do. */
function ListMenu({ current, onChoose }: { current: ListKind; onChoose: (kind: ListKind) => void }) {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLUListElement>(null)
  const choices: { kind: ListKind; label: string; icon: ReactNode }[] = [
    { kind: 'bullet', label: 'Bulleted list', icon: <BulletIcon /> },
    { kind: 'ordered', label: 'Numbered list', icon: <NumberIcon /> },
    ...(current === 'none' ? [] : [{ kind: 'none' as const, label: 'No list', icon: <span className="w-5" /> }]),
  ]

  useEffect(() => {
    if (!open) return
    const items = () => [...(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])]
    items()[0]?.focus()
    const outside = (event: PointerEvent) => {
      const target = event.target as Node
      if (!menu.current?.contains(target) && !button.current?.contains(target)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  const onKey = (event: KeyboardEvent) => {
    const items = [...(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])]
    const index = items.indexOf(document.activeElement as HTMLElement)
    if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault()
      setOpen(false)
      button.current?.focus()
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      items[(index + step + items.length) % items.length]?.focus()
    }
  }

  return (
    <div className="relative">
      <button
        ref={button}
        type="button"
        aria-label="List"
        title="List"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setOpen(!open)}
        className={`${toolButton} gap-0.5 ${current !== 'none' ? pressed : ''}`}
      >
        {current === 'ordered' ? <NumberIcon /> : <BulletIcon />}
        <span aria-hidden="true" className="text-[0.6rem]">▼</span>
      </button>
      {open && (
        <ul
          ref={menu}
          id={menuId}
          role="menu"
          aria-label="List type"
          onKeyDown={onKey}
          className="absolute top-full left-0 z-30 mt-1 w-48 rounded-md border border-stone-300 bg-white py-1 shadow-lg"
        >
          {choices.map(({ kind, label, icon }) => (
            <li key={kind} role="none">
              <button
                type="button"
                role="menuitemradio"
                aria-checked={current === kind}
                tabIndex={-1}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setOpen(false)
                  onChoose(kind)
                }}
                className="flex min-h-10 w-full items-center gap-3 px-3 text-left hover:bg-stone-100 focus:bg-stone-100 focus:outline-none"
              >
                {icon}
                <span className="flex-1">{label}</span>
                {current === kind && <span aria-hidden="true">✓</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function chooseList(editor: Editor, kind: ListKind) {
  const chain = editor.chain().focus()
  const inBullet = editor.isActive('bulletList')
  const inOrdered = editor.isActive('orderedList')
  if (kind === 'bullet' && !inBullet) chain.toggleBulletList().run()
  else if (kind === 'ordered' && !inOrdered) chain.toggleOrderedList().run()
  else if (kind === 'none') {
    if (inBullet) chain.toggleBulletList().run()
    else if (inOrdered) chain.toggleOrderedList().run()
  }
}

function chooseStyle(editor: Editor, style: Style) {
  const chain = editor.chain().focus()
  if (style === 'paragraph') chain.setParagraph().run()
  else chain.setHeading({ level: style === 'heading' ? 2 : 3 }).run()
}

/**
 * The editor reads `value` only when it starts, so give it a `key` that changes
 * whenever the text is replaced from outside, such as by Cancel.
 */
export default function RichTextEditor({ label, value, onChange }: {
  label: string
  value: RichText
  onChange: (value: RichText) => void
}) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        blockquote: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        heading: { levels: [2, 3] },
        link: {
          openOnClick: false,
          autolink: true,
          defaultProtocol: 'https',
          isAllowedUri: (url) => safeLink.safeParse(url).success,
        },
      }),
    ],
    content: value,
    editorProps: {
      attributes: {
        'aria-label': label,
        'aria-multiline': 'true',
        role: 'textbox',
        class: 'doc-editor min-h-72 max-h-[36rem] overflow-y-auto px-5 py-4 focus:outline-none',
      },
    },
    onUpdate: ({ editor: current }) => onChange(clean(current.getJSON())),
  })

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e?.isActive('bold') ?? false,
      italic: e?.isActive('italic') ?? false,
      underline: e?.isActive('underline') ?? false,
      strike: e?.isActive('strike') ?? false,
      link: e?.isActive('link') ?? false,
      list: (e?.isActive('bulletList') ? 'bullet' : e?.isActive('orderedList') ? 'ordered' : 'none') as ListKind,
      style: (e?.isActive('heading', { level: 2 })
        ? 'heading'
        : e?.isActive('heading', { level: 3 })
          ? 'subheading'
          : 'paragraph') as Style,
      canUndo: e?.can().undo() ?? false,
      canRedo: e?.can().redo() ?? false,
    }),
  })

  const run = (action: (editor: Editor) => void) => () => editor && action(editor)
  const divider = <span aria-hidden="true" className="mx-1 h-6 w-px bg-stone-300" />

  return (
    <div className="rounded-md border border-stone-400 bg-white focus-within:outline-3 focus-within:outline-[#4d0f1b]">
      <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-0.5 rounded-t-md border-b border-stone-300 bg-stone-100 px-1.5 py-1">
        <ToolButton label="Undo" disabled={!state?.canUndo} onClick={run((e) => e.chain().focus().undo().run())}>
          <span aria-hidden="true" className="text-lg leading-none">↶</span>
        </ToolButton>
        <ToolButton label="Redo" disabled={!state?.canRedo} onClick={run((e) => e.chain().focus().redo().run())}>
          <span aria-hidden="true" className="text-lg leading-none">↷</span>
        </ToolButton>
        {divider}
        <select
          aria-label="Text style"
          title="Text style"
          value={state?.style ?? 'paragraph'}
          onChange={(event) => editor && chooseStyle(editor, event.target.value as Style)}
          className="min-h-9 rounded border border-transparent bg-transparent px-1 text-sm hover:bg-stone-200"
        >
          <option value="paragraph">Normal text</option>
          <option value="heading">Heading</option>
          <option value="subheading">Subheading</option>
        </select>
        {divider}
        <ToolButton label="Bold" active={state?.bold} onClick={run((e) => e.chain().focus().toggleBold().run())}>
          <span aria-hidden="true" className="font-bold">B</span>
        </ToolButton>
        <ToolButton label="Italic" active={state?.italic} onClick={run((e) => e.chain().focus().toggleItalic().run())}>
          <span aria-hidden="true" className="font-serif italic">I</span>
        </ToolButton>
        <ToolButton label="Underline" active={state?.underline} onClick={run((e) => e.chain().focus().toggleUnderline().run())}>
          <span aria-hidden="true" className="underline">U</span>
        </ToolButton>
        <ToolButton label="Strikethrough" active={state?.strike} onClick={run((e) => e.chain().focus().toggleStrike().run())}>
          <span aria-hidden="true" className="line-through">S</span>
        </ToolButton>
        {divider}
        <ToolButton label="Link" active={state?.link} onClick={run(setLink)}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
            <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
          </svg>
        </ToolButton>
        <ListMenu current={state?.list ?? 'none'} onChoose={(kind) => editor && chooseList(editor, kind)} />
      </div>
      <EditorContent editor={editor} />
    </div>
  )
}
