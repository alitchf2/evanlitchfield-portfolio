import { useCallback, useEffect, useState } from 'react'
import { ApiError, type AdminAccount, type Api } from './api.ts'
import type { Auth } from './auth.ts'
import Login from './Login.tsx'

type State =
  | { name: 'loading' }
  | { name: 'signed-out' }
  | { name: 'error'; message: string }
  | { name: 'ready'; account: AdminAccount }

export default function App({ auth, api }: { auth: Auth; api: Api }) {
  const [state, setState] = useState<State>({ name: 'loading' })

  const load = useCallback(async () => {
    try {
      if (!(await auth.isSignedIn())) return setState({ name: 'signed-out' })
      setState({ name: 'ready', account: await api.me() })
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setState({ name: 'signed-out' })
      } else if (error instanceof ApiError) {
        setState({ name: 'error', message: error.message })
      } else {
        setState({ name: 'error', message: "Couldn't reach the server. Check your connection." })
      }
    }
  }, [auth, api])

  useEffect(() => {
    void (async () => load())()
  }, [load])

  const retry = () => {
    setState({ name: 'loading' })
    void load()
  }
  const leave = async () => {
    await auth.signOut().catch(() => {})
    setState({ name: 'signed-out' })
  }

  if (state.name === 'signed-out') return <Login auth={auth} onSignedIn={retry} />

  return (
    <main className="grid min-h-svh place-content-center gap-4 bg-stone-200 p-6 text-center text-stone-900">
      {state.name === 'loading' && <p role="status">Loading...</p>}
      {state.name === 'error' && (
        <>
          <p role="alert">{state.message}</p>
          <button type="button" className="min-h-11 underline" onClick={retry}>
            Try again
          </button>
        </>
      )}
      {state.name === 'ready' && (
        <>
          <h1 className="text-2xl font-semibold">You're signed in</h1>
          <p>
            {state.account.email} ({state.account.role})
          </p>
          <p>The editing tools arrive in the next phase.</p>
        </>
      )}
      {state.name !== 'loading' && (
        <button type="button" className="min-h-11 underline" onClick={() => void leave()}>
          Sign out
        </button>
      )}
    </main>
  )
}
