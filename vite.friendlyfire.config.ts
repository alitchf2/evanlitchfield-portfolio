import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import { defineApp } from './vite.shared.ts'

// Made by `npm run upload:game -- --preview`. Git ignores it.
const PREVIEW = fileURLToPath(new URL('./game-release/preview/game', import.meta.url))

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.wasm': 'application/wasm',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
}

/** In `npm run dev:friendlyfire`, serves the packaged game at /game/ so the page can be tried locally. */
function localGame(): Plugin {
  return {
    name: 'local-game',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/game', (request, response, next) => {
        const path = decodeURIComponent((request.url ?? '/').split('?')[0])
        const file = join(PREVIEW, path.endsWith('/') ? `${path}index.html` : path)
        if (!file.startsWith(PREVIEW + sep) || !existsSync(file) || !statSync(file).isFile()) {
          return next()
        }
        response.setHeader('content-type', TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream')
        response.setHeader('cache-control', 'no-cache')
        createReadStream(file).pipe(response)
      })
    },
  }
}

export default defineApp({
  name: 'friendlyfire',
  root: './src/friendlyfire',
  port: 5175,
  plugins: [localGame()],
})
