import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: { include: ['{src,backend}/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs'], environment: 'node' },
})
