import { defineConfig, devices } from '@playwright/test'

const PORT = 5180
const ADMIN_PORT = 5181

// Tests always use the stand-ins, even where AWS settings exist.
const MOCK = {
  VITE_MEDIA_URL: '',
  VITE_API_URL: '',
  VITE_USER_POOL_ID: '',
  VITE_USER_POOL_CLIENT_ID: '',
}

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  // Uses the installed Chrome, so there is no browser to download.
  use: {
    ...devices['Desktop Chrome'],
    channel: 'chrome',
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: `node node_modules/vite/bin/vite.js --port ${PORT}`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: false,
      env: MOCK,
    },
    {
      command: `node node_modules/vite/bin/vite.js -c vite.admin.config.ts --port ${ADMIN_PORT}`,
      url: `http://localhost:${ADMIN_PORT}`,
      reuseExistingServer: false,
      env: MOCK,
    },
  ],
})
