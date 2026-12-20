import { defineConfig, devices } from '@playwright/test'

const PORT = 5180
const ADMIN_PORT = 5181
const FRIENDLYFIRE_PORT = 5182

// Tests always use the stand-ins, even where AWS settings exist.
const MOCK = {
  VITE_MEDIA_URL: '',
  VITE_API_URL: '',
  VITE_USER_POOL_ID: '',
  VITE_USER_POOL_CLIENT_ID: '',
  VITE_TURNSTILE_SITE_KEY: '',
}

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  // The first run after a fresh install is slow while the dev servers prepare.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  // Uses the installed Chrome, so there is no browser to download.
  use: {
    ...devices['Desktop Chrome'],
    channel: 'chrome',
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  // --bypass-lock lets the tests run on their own ports while `npm run dev` is open.
  webServer: [
    {
      command: `node node_modules/vite/bin/vite.js --port ${PORT} --bypass-lock`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: false,
      env: MOCK,
    },
    {
      command: `node node_modules/vite/bin/vite.js -c vite.admin.config.ts --port ${ADMIN_PORT} --bypass-lock`,
      url: `http://localhost:${ADMIN_PORT}`,
      reuseExistingServer: false,
      env: MOCK,
    },
    {
      command: `node node_modules/vite/bin/vite.js -c vite.friendlyfire.config.ts --port ${FRIENDLYFIRE_PORT} --bypass-lock`,
      url: `http://localhost:${FRIENDLYFIRE_PORT}`,
      reuseExistingServer: false,
      env: MOCK,
    },
  ],
})
