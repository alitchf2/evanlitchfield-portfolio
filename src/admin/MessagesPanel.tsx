import { useEffect, useId, useState } from 'react'
import type { Message } from '../shared/content/contact.ts'
import { errorMessage, type Api } from './api.ts'
import { Button, Notice } from './ui.tsx'

const when = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function replyLink({ email, subject }: Message): string {
  const address = encodeURIComponent(email).replace('%40', '@')
  return `mailto:${address}?subject=${encodeURIComponent(`Re: ${subject}`)}`
}

/** Owners only. Messages sent from the contact page, newest first. */
export default function MessagesPanel({ api }: { api: Api }) {
  const [messages, setMessages] = useState<Message[] | null>(null)
  const [next, setNext] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let current = true
    api.listMessages().then(
      (page) => {
        if (!current) return
        setMessages(page.messages)
        setNext(page.next)
      },
      (failure: unknown) => current && setError(errorMessage(failure)),
    )
    return () => {
      current = false
    }
  }, [api])

  const update = (id: string, change: Partial<Message>) =>
    setMessages((list) => list?.map((message) => (message.id === id ? { ...message, ...change } : message)) ?? null)

  const setRead = async (message: Message, read: boolean) => {
    update(message.id, { read })
    try {
      await api.setMessageRead(message.id, read)
    } catch (failure) {
      update(message.id, { read: message.read })
      setError(errorMessage(failure))
    }
  }

  const toggle = (message: Message) => {
    const opening = open !== message.id
    setOpen(opening ? message.id : null)
    if (opening && !message.read) void setRead(message, true)
  }

  const remove = async (message: Message) => {
    if (!window.confirm(`Delete the message from ${message.name}? This can't be undone.`)) return
    setBusy(true)
    setError(null)
    try {
      await api.deleteMessage(message.id)
      setMessages((list) => list?.filter((entry) => entry.id !== message.id) ?? null)
      setOpen(null)
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  const loadOlder = async () => {
    setBusy(true)
    setError(null)
    try {
      const page = await api.listMessages(next)
      setMessages((list) => [...(list ?? []), ...page.messages])
      setNext(page.next)
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  const unread = messages?.filter((message) => !message.read).length ?? 0

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">
        Messages
        {unread > 0 && <span className="ml-3 text-base font-normal text-stone-600">{unread} unread</span>}
      </h1>
      {error && <Notice tone="error">{error}</Notice>}
      {!messages ? (
        !error && <p role="status">Loading...</p>
      ) : messages.length === 0 ? (
        <p className="rounded-lg border border-stone-300 bg-white p-5 text-stone-600">No messages yet.</p>
      ) : (
        <ul className="divide-y divide-stone-200 overflow-hidden rounded-lg border border-stone-300 bg-white">
          {messages.map((message) => (
            <MessageRow
              key={message.id}
              message={message}
              open={open === message.id}
              busy={busy}
              onToggle={() => toggle(message)}
              onUnread={() => {
                void setRead(message, false)
                setOpen(null)
              }}
              onDelete={() => void remove(message)}
            />
          ))}
        </ul>
      )}
      {next && (
        <Button disabled={busy} onClick={() => void loadOlder()}>
          Show older messages
        </Button>
      )}
    </div>
  )
}

function MessageRow({ message, open, busy, onToggle, onUnread, onDelete }: {
  message: Message
  open: boolean
  busy: boolean
  onToggle: () => void
  onUnread: () => void
  onDelete: () => void
}) {
  const bodyId = useId()
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? bodyId : undefined}
        onClick={onToggle}
        className={`grid w-full grid-cols-[1rem_1fr_auto] items-baseline gap-x-3 px-4 py-3 text-left hover:bg-stone-50 ${open ? 'bg-stone-50' : ''}`}
      >
        <span aria-hidden="true" className={`size-2.5 self-center rounded-full ${message.read ? '' : 'bg-[#4d0f1b]'}`} />
        <span className="min-w-0">
          <span className={`block truncate ${message.read ? '' : 'font-semibold'}`}>
            {!message.read && <span className="sr-only">Unread: </span>}
            {message.name}
          </span>
          <span className="block truncate text-stone-600">{message.subject}</span>
        </span>
        <time dateTime={message.sentAt} className="text-sm whitespace-nowrap text-stone-600">
          {when.format(new Date(message.sentAt))}
        </time>
      </button>
      {open && (
        <div id={bodyId} className="space-y-4 border-t border-stone-200 px-4 py-4 sm:pl-11">
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-sm">
            <dt className="text-stone-600">From</dt>
            <dd className="break-all">
              {message.name} &lt;{message.email}&gt;
            </dd>
            <dt className="text-stone-600">Subject</dt>
            <dd className="wrap-anywhere">{message.subject}</dd>
          </dl>
          {!message.emailed && (
            <Notice tone="error">This message couldn't be emailed to Evan, so it's only here.</Notice>
          )}
          <p className="whitespace-pre-wrap wrap-anywhere">{message.message}</p>
          <div className="flex flex-wrap gap-2">
            <a
              href={replyLink(message)}
              className="inline-flex min-h-11 items-center rounded bg-[#4d0f1b] px-4 font-semibold text-white hover:bg-[#3a0b14]"
            >
              Reply by email
            </a>
            <Button disabled={busy} onClick={onUnread}>Mark as unread</Button>
            <Button tone="danger" disabled={busy} onClick={onDelete}>Delete</Button>
          </div>
        </div>
      )}
    </li>
  )
}
