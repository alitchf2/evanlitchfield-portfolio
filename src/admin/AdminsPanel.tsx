import { useCallback, useEffect, useState } from 'react'
import { errorMessage, type AdminAccount, type Api, type Role } from './api.ts'
import { Button, Notice, Panel, TextField } from './ui.tsx'

const ROLE_TEXT: Record<Role, string> = {
  owner: 'Owner: edits the site and manages admins',
  editor: 'Editor: edits the site only',
}

/** Owners only. Changes here take effect at once; there is no Save step. */
export default function AdminsPanel({ api, me }: { api: Api; me: AdminAccount }) {
  const [admins, setAdmins] = useState<AdminAccount[] | null>(null)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Role>('editor')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'info' | 'error'; text: string } | null>(null)

  const refresh = useCallback(async () => {
    try {
      setAdmins(await api.listAdmins())
    } catch (error) {
      setNotice({ tone: 'error', text: errorMessage(error) })
    }
  }, [api])

  useEffect(() => {
    void (async () => refresh())()
  }, [refresh])

  const act = async (work: () => Promise<void>, success: string) => {
    setBusy(true)
    setNotice(null)
    try {
      await work()
      setNotice({ tone: 'info', text: success })
      await refresh()
    } catch (error) {
      setNotice({ tone: 'error', text: errorMessage(error) })
    } finally {
      setBusy(false)
    }
  }

  const invite = () => {
    const address = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      return setNotice({ tone: 'error', text: 'Enter a valid email address.' })
    }
    void act(async () => {
      await api.inviteAdmin(address, role)
      setEmail('')
    }, `Invitation sent to ${address}. It expires in 7 days.`)
  }

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">Admins</h1>
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <Panel title="Invite someone">
        <TextField label="Email" required type="email" value={email} onChange={setEmail} />
        <fieldset>
          <legend className="font-medium">Role</legend>
          {(['editor', 'owner'] as const).map((choice) => (
            <label key={choice} className="flex min-h-11 items-center gap-2">
              <input type="radio" name="role" className="size-5" checked={role === choice} onChange={() => setRole(choice)} />
              {ROLE_TEXT[choice]}
            </label>
          ))}
        </fieldset>
        <Button tone="primary" disabled={busy} onClick={invite}>Send invitation</Button>
        <p className="text-sm text-stone-600">
          They get an email with a temporary password from AWS. Ask them to check spam.
        </p>
      </Panel>

      <Panel title="Everyone with access">
        {!admins ? (
          <p role="status">Loading...</p>
        ) : (
          <ul className="divide-y divide-stone-200">
            {admins.map((admin) => {
              const self = admin.id === me.id
              return (
                <li key={admin.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="break-all font-medium">
                      {admin.email} {self && <span className="text-stone-600">(you)</span>}
                    </p>
                    <p className="text-sm text-stone-600">
                      {admin.active ? 'Has signed in' : 'Invited, hasn\'t signed in yet'}
                      {!admin.role && ' · No role, so no access'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-2">
                      <span className="sr-only">Role for {admin.email}</span>
                      <select
                        className="min-h-11 rounded border border-stone-400 bg-white px-2"
                        value={admin.role ?? ''}
                        disabled={busy}
                        onChange={(event) => {
                          const next = event.target.value as Role
                          if (self && next !== 'owner' && !window.confirm("You'll no longer be able to manage admins. Continue?")) return
                          void act(() => api.setRole(admin.id, next), `${admin.email} is now an ${next}.`)
                        }}
                      >
                        {!admin.role && <option value="">No role</option>}
                        <option value="owner">Owner</option>
                        <option value="editor">Editor</option>
                      </select>
                    </label>
                    {!admin.active && (
                      <Button disabled={busy} onClick={() => void act(() => api.resendInvite(admin.id), `Invitation sent again to ${admin.email}.`)}>
                        Resend invitation
                      </Button>
                    )}
                    {!self && (
                      <Button
                        tone="danger"
                        disabled={busy}
                        onClick={() => {
                          if (window.confirm(`Remove ${admin.email}? They lose access immediately.`)) {
                            void act(() => api.removeAdmin(admin.id), `${admin.email} was removed.`)
                          }
                        }}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Panel>
    </div>
  )
}
