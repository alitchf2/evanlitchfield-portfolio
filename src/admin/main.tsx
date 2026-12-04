import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { createApi } from './api.ts'
import './index.css'
import App from './App.tsx'

const { VITE_API_URL, VITE_MEDIA_URL, VITE_USER_POOL_ID, VITE_USER_POOL_CLIENT_ID } = import.meta.env

async function start(): Promise<ReactNode> {
  if (VITE_API_URL && VITE_MEDIA_URL && VITE_USER_POOL_ID && VITE_USER_POOL_CLIENT_ID) {
    const { createCognitoAuth } = await import('./cognitoAuth.ts')
    const auth = createCognitoAuth(VITE_USER_POOL_ID, VITE_USER_POOL_CLIENT_ID)
    return <App auth={auth} api={createApi(VITE_API_URL, VITE_MEDIA_URL, auth)} />
  }
  if (import.meta.env.DEV) {
    const [{ mockAuth }, { createMockApi }] = await Promise.all([
      import('./mockAuth.ts'),
      import('./mockApi.ts'),
    ])
    return <App auth={mockAuth} api={createMockApi()} />
  }
  return <p className="p-6">Admin isn't set up yet.</p>
}

createRoot(document.getElementById('root')!).render(<StrictMode>{await start()}</StrictMode>)
