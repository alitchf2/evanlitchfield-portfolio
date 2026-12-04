import { expect, test, type Page } from '@playwright/test'

const pages = ['/', '/about', '/resume', '/tapes', '/gallery', '/contact']
const phone = { width: 390, height: 844 }

let problems: string[]

test.beforeEach(async ({ page }) => {
  problems = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text())
  })
  // Tests never contact YouTube.
  await page.route(/i\.ytimg\.com/, (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"/>',
    }),
  )
  await page.route(/www\.youtube\.com/, (route) =>
    route.fulfill({ contentType: 'text/html', body: 'player' }),
  )
})

const expectNoProblems = () => expect(problems).toEqual([])

async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
}

for (const mode of ['placeholder', 'demo']) {
  for (const path of pages) {
    test(`${path} (${mode}) loads cleanly and fits a phone`, async ({ page }) => {
      const url = mode === 'demo' ? `${path}?demo` : path
      await page.goto(url)
      await expect(page.locator('h1')).toBeAttached()
      await expectNoSidewaysScroll(page)
      await page.setViewportSize(phone)
      await expectNoSidewaysScroll(page)
      expectNoProblems()
    })
  }
}

test('navbar goes to every page and the name goes home', async ({ page }) => {
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Main' })
  for (const name of ['About', 'Resume', 'Tapes', 'Gallery']) {
    await nav.getByRole('link', { name }).click()
    await expect(page).toHaveURL(`/${name.toLowerCase()}`)
    await expect(page).toHaveTitle(`${name} | Evan Litchfield`)
    await expect(nav.getByRole('link', { name })).toHaveAttribute('aria-current', 'page')
  }
  await page.getByRole('banner').getByRole('link', { name: 'Evan Litchfield' }).click()
  await expect(page).toHaveURL('/')
})

test('phone menu opens, closes with Escape, and closes after choosing', async ({ page }) => {
  await page.setViewportSize(phone)
  await page.goto('/')
  const menu = page.getByRole('button', { name: 'Menu' })
  const link = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Tapes' })
  await expect(link).toBeHidden()
  await menu.click()
  await expect(link).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(link).toBeHidden()
  await menu.click()
  await link.click()
  await expect(page).toHaveURL('/tapes')
  await expect(link).toBeHidden()
})

test('unknown address shows page not found', async ({ page }) => {
  await page.goto('/nope')
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
})

test('footer has the copyright, credit, and no resume link without a PDF', async ({ page }) => {
  await page.goto('/')
  const footer = page.getByRole('contentinfo')
  await expect(footer).toContainText(
    `© ${new Date().getFullYear()} Evan Litchfield. All rights reserved.`,
  )
  await expect(footer.getByRole('link', { name: 'Alex Litchfield' })).toHaveAttribute(
    'href',
    'https://alexlitchfield.com',
  )
  await expect(footer.getByRole('link', { name: 'Download Resume' })).toHaveCount(0)
  await page.goto('/?demo')
  await expect(footer.getByRole('link', { name: 'Download Resume' })).toBeVisible()
})

test('placeholders are clearly placeholders', async ({ page }) => {
  await page.goto('/resume')
  await expect(page.getByRole('button', { name: /Download Resume/ })).toBeDisabled()
  await page.goto('/tapes')
  await expect(page.getByText('Coming soon')).toHaveCount(3)
  await expect(page.getByText('Featured Tapes')).toHaveCount(0)
  await page.goto('/gallery')
  await expect(page.getByText('Coming soon')).toHaveCount(4)
})

test('saved content replaces the placeholder, and a saved-empty page stays empty', async ({
  page,
}) => {
  const save = (name: string, data: object) =>
    page.addInitScript(
      ([key, value]) => localStorage.setItem(key, value),
      [`mock-content:${name}`, JSON.stringify({ data, version: '1' })],
    )
  await save('home', { title: 'Changed title', subtitle: '', background: null })
  await save('gallery', { photos: [] })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Changed title' })).toBeVisible()
  await page.goto('/gallery')
  await expect(page.getByText('No photos have been posted yet.')).toBeVisible()
  await expect(page.getByText('Coming soon')).toHaveCount(0)
})

test('broken content shows an error that can be retried, never a placeholder', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() =>
    localStorage.setItem('mock-content:home', JSON.stringify({ data: { bad: 1 }, version: '1' })),
  )
  await page.reload()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.locator('h1')).toHaveCount(0)
  await page.evaluate(() => localStorage.clear())
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(page.getByRole('heading', { name: 'Evan Litchfield' })).toBeVisible()
})

test('a very long home title still fits', async ({ page }) => {
  await page.addInitScript(
    (title) =>
      localStorage.setItem(
        'mock-content:home',
        JSON.stringify({ data: { title, subtitle: 'x', background: null }, version: '1' }),
      ),
    'W'.repeat(50) + ' ' + 'W'.repeat(49),
  )
  await page.setViewportSize(phone)
  await page.goto('/')
  await expect(page.locator('h1')).toBeVisible()
  await expectNoSidewaysScroll(page)
})

test('timeline is sorted, opens at the latest past event, and scrolls', async ({ page }) => {
  await page.goto('/about?demo')
  const track = page.locator('.timeline-track')
  const items = track.locator('li')
  await page.locator('#timeline-title').evaluate((heading) => heading.scrollIntoView())
  await expect(items.first()).toContainText('Sample event 1')
  await expect(items.last()).toContainText('Upcoming')
  await expect(page.getByText('Upcoming')).toHaveCount(1)
  await expect(items.nth(6)).toBeInViewport()
  await expect(items.first()).not.toBeInViewport()
  const earlier = page.getByRole('button', { name: 'Earlier events' })
  while (await earlier.isEnabled()) {
    await earlier.click()
    await page.waitForTimeout(500)
  }
  await expect(items.first()).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Later events' })).toBeEnabled()
})

test('a tape opens in the YouTube player and closes', async ({ page }) => {
  await page.goto('/tapes?demo')
  const card = page.locator('.tape-grid').getByRole('button', { name: 'Sample tape 2' })
  await card.click()
  const player = page.locator('iframe.player')
  await expect(player).toHaveAttribute('src', /^https:\/\/www\.youtube\.com\/embed\/M7lc1UVf-VE\?/)
  await expect(player).toHaveAttribute('referrerpolicy', 'strict-origin-when-cross-origin')
  const size = await player.boundingBox()
  expect(size!.width).toBeGreaterThan(700)
  expect(size!.width / size!.height).toBeCloseTo(16 / 9, 1)
  await page.keyboard.press('Escape')
  await expect(player).toHaveCount(0)
  await expect(card).toBeFocused()
  await card.click()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(player).toHaveCount(0)
})

test('featured tapes rotate, pause, and move with the arrows', async ({ page }) => {
  await page.clock.install()
  await page.goto('/tapes?demo')
  const dots = page.locator('.carousel-dot')
  await expect(dots).toHaveCount(4)
  await expect(dots.nth(0)).toHaveAttribute('aria-current', 'true')
  await page.mouse.move(5, 5)
  await page.clock.runFor(6500)
  await expect(dots.nth(1)).toHaveAttribute('aria-current', 'true')
  await page.locator('.marquee').hover()
  await page.clock.runFor(13000)
  await expect(dots.nth(1)).toHaveAttribute('aria-current', 'true')
  await page.getByRole('button', { name: 'Next featured tape' }).click()
  await expect(dots.nth(2)).toHaveAttribute('aria-current', 'true')
  await page.getByRole('button', { name: 'Pause rotation' }).click()
  await page.mouse.move(5, 5)
  await page.clock.runFor(13000)
  await expect(dots.nth(2)).toHaveAttribute('aria-current', 'true')
})

test('featured tapes do not rotate for reduced-motion visitors', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install()
  await page.goto('/tapes?demo')
  const dots = page.locator('.carousel-dot')
  await expect(dots.nth(0)).toHaveAttribute('aria-current', 'true')
  await page.clock.runFor(20000)
  await expect(dots.nth(0)).toHaveAttribute('aria-current', 'true')
})

test('gallery captions show on hover, and the enlarged view moves both ways', async ({ page }) => {
  await page.goto('/gallery?demo')
  const tiles = page.locator('.photo-tile')
  await expect(tiles).toHaveCount(7)
  const caption = tiles.nth(0).locator('.photo-caption')
  await expect(caption).toHaveCSS('opacity', '0')
  await tiles.nth(0).hover()
  await expect(caption).toHaveCSS('opacity', '1')
  await expect(tiles.nth(1).locator('.photo-caption')).toHaveCount(0)

  await tiles.nth(0).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('figcaption')).toHaveText('Sample caption for photo 1')
  await dialog.getByRole('button', { name: 'Next photo' }).click()
  await expect(dialog.getByRole('img')).toHaveAttribute('alt', 'Photo 2')
  await expect(dialog.locator('figcaption')).toHaveCount(0)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(dialog.getByRole('img')).toHaveAttribute('alt', 'Sample caption for photo 7')
  await dialog.locator('.lightbox').click({ position: { x: 200, y: 30 } })
  await expect(dialog).toHaveCount(0)
})

for (const size of [{ width: 1440, height: 900 }, phone, { width: 844, height: 390 }]) {
  test(`enlarged photos stay on screen at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size)
    await page.goto('/gallery?demo')
    await page.locator('.photo-tile').first().click()
    const dialog = page.getByRole('dialog')
    for (let n = 0; n < 7; n++) {
      const image = await dialog.getByRole('img').boundingBox()
      expect(image!.width).toBeGreaterThan(60)
      expect(image!.y).toBeGreaterThanOrEqual(0)
      expect(image!.y + image!.height).toBeLessThanOrEqual(size.height)
      expect(image!.x).toBeGreaterThanOrEqual(0)
      expect(image!.x + image!.width).toBeLessThanOrEqual(size.width + 0.5)
      for (const name of ['Next photo', 'Previous photo', 'Close']) {
        await expect(dialog.getByRole('button', { name })).toBeInViewport({ ratio: 1 })
      }
      await dialog.getByRole('button', { name: 'Next photo' }).click()
    }
  })
}

test('carousel controls are hidden when every featured tape fits', async ({ page }) => {
  const tapes = [1, 2].map((n) => ({ id: `t${n}`, title: `T${n}`, videoId: `M7lc1UVf-V${n}` }))
  const data = { tapes, featuredIds: ['t1', 't2'] }
  await page.addInitScript(
    (value) => localStorage.setItem('mock-content:tapes', value),
    JSON.stringify({ data, version: '1' }),
  )
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/tapes')
  await expect(page.locator('.marquee .tape')).toHaveCount(2)
  await expect(page.locator('.carousel-dot')).toHaveCount(0)
  await page.setViewportSize(phone)
  await expect(page.locator('.carousel-dot')).toHaveCount(2)
})
