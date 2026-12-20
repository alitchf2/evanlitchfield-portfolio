import { devices, expect, test, type Page } from '@playwright/test'

const URL = 'http://localhost:5182/'

const release = {
  stage: { width: 640, height: 360 },
  downloads: [
    { id: 'windows', file: 'Friendly-Fire-Windows.zip', bytes: 92_000_000 },
    { id: 'html', file: 'Friendly-Fire.html', bytes: 14_500_000 },
  ],
  released: '2026-12-20T12:00:00.000Z',
}

async function serve(page: Page, body: unknown | null) {
  await page.route('**/game/release.json', (route) =>
    body === null
      ? route.fulfill({ status: 403, body: 'AccessDenied' })
      : route.fulfill({ json: body }),
  )
  await page.route('**/game/index.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<p>game here</p>' }),
  )
}

test('says coming soon before the game is uploaded', async ({ page }) => {
  await serve(page, null)
  await page.goto(URL)
  await expect(page.getByRole('heading', { level: 1, name: 'Friendly Fire' })).toBeVisible()
  await expect(page.getByText('Coming soon')).toBeVisible()
  await expect(page.locator('iframe')).toHaveCount(0)
})

test('shows the game and only the downloads that exist', async ({ page }) => {
  await serve(page, release)
  await page.goto(URL)
  const game = page.frameLocator('iframe[title="Friendly Fire"]')
  await expect(game.getByText('game here')).toBeVisible()

  const frame = await page.locator('iframe').boundingBox()
  expect(frame!.width / frame!.height).toBeCloseTo(640 / 360, 1)

  const links = page.getByRole('region', { name: 'Downloads' }).getByRole('link')
  await expect(links).toHaveText(['Windows\u00a0(92 MB)', 'Play offline (HTML)\u00a0(15 MB)'])
  await expect(links.first()).toHaveAttribute('href', '/downloads/Friendly-Fire-Windows.zip')
  await expect(links.first()).toHaveAttribute('download', 'Friendly-Fire-Windows.zip')
  await expect(page.getByText('Coming soon')).toHaveCount(0)
})

test.describe('on a phone', () => {
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['Pixel 7']
  test.use({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch })

  test('explains it needs a keyboard instead of showing the game', async ({ page }) => {
    await serve(page, release)
    await page.goto(URL)
    await expect(page.getByText('played with a keyboard')).toBeVisible()
    await expect(page.locator('iframe')).toHaveCount(0)
    await expect(page.getByRole('link')).toHaveCount(0)
  })
})
