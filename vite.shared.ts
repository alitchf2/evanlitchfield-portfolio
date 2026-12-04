import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const fromRepo = (path: string) => fileURLToPath(new URL(path, import.meta.url))

interface AppOptions {
  name: 'site' | 'admin' | 'friendlyfire'
  /** Folder containing the app's index.html, relative to the repo. */
  root: string
  port: number
  /** Extra pages besides index.html, relative to root. */
  pages?: string[]
}

/** One repo, three independent apps. Each builds to its own dist/ folder. */
export function defineApp({ name, root, port, pages = [] }: AppOptions) {
  const input = ['index.html', ...pages].map((page) => fromRepo(`${root}/${page}`))
  return defineConfig({
    base: '/',
    root: fromRepo(root),
    publicDir: fromRepo('./public'),
    envDir: fromRepo('./'),
    cacheDir: fromRepo(`./node_modules/.vite-${name}`),
    plugins: [react(), tailwindcss()],
    server: { port, strictPort: true, fs: { allow: [fromRepo('./')] } },
    preview: { port, strictPort: true },
    build: { outDir: fromRepo(`./dist/${name}`), emptyOutDir: true, rollupOptions: { input } },
  })
}
