import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react'
import type { PageName } from '../shared/content/schemas.ts'
import AccountMenu from './AccountMenu.tsx'
import AdminsPanel from './AdminsPanel.tsx'
import type { AdminAccount, Api } from './api.ts'
import AboutEditor from './editors/AboutEditor.tsx'
import GalleryEditor from './editors/GalleryEditor.tsx'
import HomeEditor from './editors/HomeEditor.tsx'
import ResumeEditor from './editors/ResumeEditor.tsx'
import TapesEditor from './editors/TapesEditor.tsx'
import MessagesPanel from './MessagesPanel.tsx'
import PageEditor, { type EditorProps } from './PageEditor.tsx'
import { Button } from './ui.tsx'

type Tab = PageName | 'messages' | 'admins'
const OWNER_TABS: Tab[] = ['messages', 'admins']

const pages: { page: PageName; title: string; form: ComponentType<EditorProps<never>> }[] = [
  { page: 'home', title: 'Home', form: HomeEditor as never },
  { page: 'about', title: 'About', form: AboutEditor as never },
  { page: 'resume', title: 'Resume', form: ResumeEditor as never },
  { page: 'tapes', title: 'Tapes', form: TapesEditor as never },
  { page: 'gallery', title: 'Gallery', form: GalleryEditor as never },
]

const LEAVE = 'You have unsaved changes on this page. Leave without saving?'

function tabFromHash(owner: boolean): Tab {
  const name = location.hash.slice(1)
  if (owner && OWNER_TABS.includes(name as Tab)) return name as Tab
  return pages.some((entry) => entry.page === name) ? (name as PageName) : 'home'
}

export default function Dashboard({ api, me, onSignOut }: {
  api: Api
  me: AdminAccount
  onSignOut: () => void
}) {
  const owner = me.role === 'owner'
  const [tab, setTab] = useState<Tab>(() => tabFromHash(owner))
  const [menuOpen, setMenuOpen] = useState(false)
  const dirty = useRef(false)
  const shownHash = useRef(location.hash)

  const setDirty = useCallback((value: boolean) => {
    dirty.current = value
  }, [])

  const go = (next: Tab) => {
    if (next !== tab && dirty.current && !window.confirm(LEAVE)) return
    dirty.current = false
    shownHash.current = `#${next}`
    history.pushState(null, '', `#${next}`)
    setTab(next)
    setMenuOpen(false)
    document.getElementById('content')?.focus()
  }

  // Back and forward buttons, with the same warning.
  useEffect(() => {
    const onHash = () => {
      if (dirty.current && !window.confirm(LEAVE)) {
        history.pushState(null, '', shownHash.current)
        return
      }
      dirty.current = false
      shownHash.current = location.hash
      setTab(tabFromHash(owner))
    }
    const onLeave = (event: BeforeUnloadEvent) => {
      if (dirty.current) event.preventDefault()
    }
    addEventListener('popstate', onHash)
    addEventListener('beforeunload', onLeave)
    return () => {
      removeEventListener('popstate', onHash)
      removeEventListener('beforeunload', onLeave)
    }
  }, [owner])

  const current = pages.find((entry) => entry.page === tab)
  const signOut = () => {
    if (!dirty.current || window.confirm(LEAVE)) onSignOut()
  }
  const navItem = (id: Tab, label: string) => (
    <li key={id}>
      <button
        type="button"
        aria-current={tab === id ? 'page' : undefined}
        onClick={() => go(id)}
        className={`flex min-h-11 w-full items-center rounded-md px-3 text-left ${tab === id ? 'bg-[#4d0f1b] font-medium text-white shadow-sm' : 'hover:bg-stone-200'}`}
      >
        {label}
      </button>
    </li>
  )
  // Section titles are small capitals with a rule, so they never look like something to click.
  const heading = (text: string) => (
    <h2 className="mt-6 mb-2 flex items-center gap-3 px-3 text-sm font-semibold tracking-[0.12em] text-stone-500 uppercase">
      {text}
      <span aria-hidden="true" className="h-px flex-1 bg-stone-300" />
    </h2>
  )

  return (
    <div className="min-h-svh bg-stone-100 text-stone-900">
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">
        Skip to editing
      </a>
      <header className="relative z-30 flex items-center justify-between gap-3 border-b border-stone-300 bg-white px-4 py-2 lg:hidden">
        <AccountMenu email={me.email} onSignOut={signOut} />
        <Button onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen} aria-controls="admin-nav">Menu</Button>
      </header>
      <nav
        id="admin-nav"
        aria-label="Pages"
        // Above the editing area, so the account popup is never hidden behind it.
        className={`${menuOpen ? 'block' : 'hidden'} border-b border-stone-300 bg-stone-50 p-3 lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64 lg:overflow-visible lg:border-r lg:border-b-0`}
      >
        <div className="hidden px-3 pt-2 lg:block">
          <AccountMenu email={me.email} onSignOut={signOut} />
        </div>
        {heading('Pages')}
        <ul className="space-y-1">
          {pages.map(({ page, title }) => navItem(page, title))}
        </ul>
        {owner && (
          <>
            {heading('Inbox')}
            <ul>{navItem('messages', 'Messages')}</ul>
            {heading('Settings')}
            <ul>{navItem('admins', 'Admins')}</ul>
          </>
        )}
        <a
          href="https://evanlitchfield.com"
          target="_blank"
          rel="noopener"
          className="mt-6 flex min-h-11 items-center gap-2 border-t border-stone-300 px-3 pt-3 text-stone-700 hover:text-[#4d0f1b] hover:underline"
        >
          To evanlitchfield.com
          <span aria-hidden="true">↗</span>
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </nav>
      <main id="content" tabIndex={-1} className="px-4 py-6 focus:outline-none sm:px-6 lg:ml-64">
        {current ? (
          <PageEditor
            key={current.page}
            page={current.page}
            title={current.title}
            api={api}
            onDirtyChange={setDirty}
            form={current.form as unknown as ComponentType<EditorProps<PageName>>}
          />
        ) : tab === 'messages' ? (
          <MessagesPanel api={api} />
        ) : (
          <AdminsPanel api={api} me={me} />
        )}
      </main>
    </div>
  )
}
