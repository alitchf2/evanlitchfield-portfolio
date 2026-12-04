import { defineApp } from './vite.shared.ts'

export default defineApp({ name: 'admin', root: './src/admin', port: 5174, pages: ['preview.html'] })
