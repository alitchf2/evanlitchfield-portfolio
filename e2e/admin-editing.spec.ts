import { expect, test, type Page } from '@playwright/test'

test.use({ baseURL: 'http://localhost:5181' })

// A real 4x3 PNG, so photo preparation runs as it does for Evan.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAMklEQVR4nAEnANj/AAAoUHigyPAYQGiQuABGbpa+5g42Xoau1v4AjLTcBCxUfKTM9BxESxoRyRj+/BQAAAAASUVORK5CYII=',
  'base64',
)
const photo = (name: string) => ({ name, mimeType: 'image/png', buffer: PNG })

let problems: string[]

test.beforeEach(async ({ page }) => {
  problems = []
  page.on('pageerror', (error) => problems.push(error.message))
  await page.route(/i\.ytimg\.com/, (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' }),
  )
  await page.goto('/')
  await page.getByLabel('Email').fill('alex@example.com')
  await page.getByLabel('Password').fill('password')
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: 'Home', level: 1 })).toBeVisible()
})

test.afterEach(() => expect(problems).toEqual([]))

const nav = (page: Page) => page.getByRole('navigation', { name: 'Pages' })
const current = (page: Page) => page.frameLocator('iframe[title="Current view"]')
const change = (page: Page) => page.frameLocator('iframe[title^="Change preview"]')
const save = async (page: Page) => {
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Saved. The website now shows this.')).toBeVisible()
}

test('home: preview, cancel, and save', async ({ page }) => {
  await expect(page.getByText('Placeholder')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0)

  const title = page.getByLabel('Title', { exact: true })
  await title.fill('Changed name')
  await expect(change(page).getByRole('heading', { name: 'Changed name' })).toBeVisible()
  await expect(current(page).getByRole('heading', { name: 'Evan Litchfield' })).toBeVisible()

  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(title).toHaveValue('Evan Litchfield')
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0)

  await title.fill('')
  await expect(page.getByText('The title is required.')).toBeVisible()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Some of the changes need fixing first:')).toBeVisible()

  await title.fill('Saved name')
  await page.getByLabel('Choose photo').setInputFiles(photo('stage.png'))
  await expect(page.getByAltText('Chosen background photo')).toBeVisible()
  await expect(change(page).locator('.hero-backdrop img')).toHaveAttribute('src', /^blob:/)
  await save(page)
  await expect(current(page).getByRole('heading', { name: 'Saved name' })).toBeVisible()

  await page.reload()
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Saved name')
})

test('photos that cannot be used are explained', async ({ page }) => {
  await page.getByLabel('Choose photo').setInputFiles({ name: 'IMG_1.HEIC', mimeType: 'image/heic', buffer: PNG })
  await expect(page.getByRole('alert')).toContainText('iPhone HEIC photo')
  await page.getByLabel('Choose photo').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: PNG })
  await expect(page.getByRole('alert')).toContainText("isn't a JPEG, PNG, or WebP")
})

test('leaving with unsaved changes asks first', async ({ page }) => {
  await page.getByLabel('Title', { exact: true }).fill('Unsaved')
  page.once('dialog', (dialog) => dialog.dismiss())
  await nav(page).getByRole('button', { name: /About/ }).click()
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Unsaved')
  page.once('dialog', (dialog) => dialog.accept())
  await nav(page).getByRole('button', { name: /About/ }).click()
  await expect(page.getByRole('heading', { name: 'About', level: 1 })).toBeVisible()
  await page.goBack()
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Evan Litchfield')
})

test('about: formatted text and a sorted timeline', async ({ page }) => {
  await nav(page).getByRole('button', { name: /About/ }).click()
  const text = page.getByRole('textbox', { name: 'About text' })
  await text.click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Plain then ')
  await page.getByRole('button', { name: 'Bold' }).click()
  await page.keyboard.type('bold words')
  await expect(change(page).locator('.rich-text strong')).toHaveText('bold words')

  // One List button asks which kind, and the box shows the bullets or numbers.
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'List', exact: true }).click()
  await page.getByRole('menuitemradio', { name: 'Bulleted list' }).click()
  await page.keyboard.type('First point')
  await expect(text.locator('ul li')).toHaveText('First point')
  expect(await text.locator('ul').evaluate((list) => getComputedStyle(list).listStyleType)).toBe('disc')
  await page.getByRole('button', { name: 'List', exact: true }).click()
  await page.getByRole('menuitemradio', { name: 'Numbered list' }).click()
  await expect(text.locator('ol li')).toHaveText('First point')
  await expect(change(page).locator('.rich-text ol li')).toHaveText('First point')
  await expect(page.getByRole('button', { name: 'Quote' })).toHaveCount(0)

  await expect(page.getByLabel('Event')).toHaveAttribute('placeholder', 'Type an event here...')
  await page.getByLabel('Event').fill('Later show')
  await page.getByLabel('Month').selectOption('February')
  await page.getByLabel('Year').fill('2024')
  await page.getByLabel('Day').selectOption('30')
  await page.getByRole('button', { name: 'Add to timeline' }).click()
  await expect(page.getByRole('alert')).toHaveText("February doesn't have 30 days in 2024.")
  await page.getByLabel('Day').selectOption('29')
  await page.getByRole('button', { name: 'Add to timeline' }).click()

  await page.getByLabel('Event').fill('Earlier show')
  await page.getByLabel('Month').selectOption('December')
  await page.getByLabel('Year').fill('2020')
  await page.getByRole('button', { name: 'Add to timeline' }).click()

  const events = change(page).locator('.timeline-track li')
  await expect(events.nth(0)).toContainText('December 2020')
  await expect(events.nth(1)).toContainText('February 29, 2024')

  await page.getByRole('button', { name: 'Edit: Earlier show' }).click()
  await page.getByLabel('Event').nth(1).fill('Edited show')
  await page.getByRole('button', { name: 'Update entry' }).click()
  await expect(events.nth(0)).toContainText('Edited show')
  await page.getByRole('button', { name: 'Remove: Later show' }).click()
  await expect(events).toHaveCount(1)
  await save(page)

  await page.reload()
  await expect(page.getByRole('textbox', { name: 'About text' }).locator('strong')).toHaveText('bold words')
})

test('timeline: only events without a day move, and only within their month', async ({ page }) => {
  await nav(page).getByRole('button', { name: /About/ }).click()
  const removeButtons = page.getByRole('button', { name: /^Remove: / })
  while (await removeButtons.count()) await removeButtons.first().click()
  const add = async (event: string, month: string, day?: string) => {
    await page.getByLabel('Event').first().fill(event)
    await page.getByLabel('Month').first().selectOption(month)
    await page.getByLabel('Year').first().fill('2020')
    await page.getByLabel('Day').first().selectOption(day ?? '')
    await page.getByRole('button', { name: 'Add to timeline' }).click()
  }
  await add('Thanksgiving', 'November')
  await add('Woke up', 'December')
  await add('Ran', 'December')
  await add('Christmas', 'December', '25')
  await add("New Year's Eve", 'December', '31')
  const events = change(page).locator('.timeline-track li')
  const order = async (names: string[]) => {
    for (const [index, name] of names.entries()) await expect(events.nth(index)).toContainText(name)
  }
  await order(['Thanksgiving', 'Woke up', 'Ran', 'Christmas', "New Year's Eve"])

  // Ran can move between Christmas and New Year's Eve.
  await page.getByRole('button', { name: 'Move down: Ran' }).click()
  await order(['Thanksgiving', 'Woke up', 'Christmas', 'Ran', "New Year's Eve"])
  await page.getByRole('button', { name: 'Move down: Ran' }).click()
  await order(['Thanksgiving', 'Woke up', 'Christmas', "New Year's Eve", 'Ran'])
  // Events with a day can't be moved at all, and Woke up can't go before Thanksgiving.
  for (const fixed of ['Christmas', "New Year's Eve"]) {
    await expect(page.getByRole('button', { name: `Drag to reorder: ${fixed}` })).toHaveCount(0)
  }
  await expect(page.getByRole('button', { name: 'Move up: Woke up' })).toBeDisabled()
  // Thanksgiving is alone in its month, so it has nothing to move past.
  await expect(page.getByRole('button', { name: 'Move down: Thanksgiving' })).toHaveCount(0)

  // Dragging somewhere not allowed leaves it where it was and says why.
  await page.getByRole('button', { name: 'Drag to reorder: Woke up' }).focus()
  await page.keyboard.press('Space')
  await expect(page.getByText(/position 2 of 5/)).toBeAttached()
  await page.keyboard.press('ArrowUp')
  await expect(page.getByText(/position 1 of 5\. It can't be dropped here\./)).toBeAttached()
  await page.keyboard.press('Space')
  await expect(page.getByRole('alert')).toHaveText(
    'Woke up cannot be moved to that spot given the date information given.',
  )
  await order(['Thanksgiving', 'Woke up'])
  await save(page)
  await expect(current(page).locator('.timeline-track li').nth(4)).toContainText('Ran')
})

test('resume: sections, three columns, reordering, and a PDF', async ({ page }) => {
  await nav(page).getByRole('button', { name: /Resume/ }).click()
  await page.getByRole('button', { name: 'Remove section: Awards' }).click({ trial: true })
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Remove section: Awards' }).click()
  await page.getByRole('button', { name: 'Add section', exact: true }).click()
  await page.getByLabel('Section title').last().fill('Skills')
  await page.getByLabel('Column 1').last().fill('Tap')
  const line = page.getByRole('listitem').filter({ has: page.getByLabel('Column 1').last() }).last()
  await expect(line.getByRole('textbox', { name: 'Column 2' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Add a column to: Tap' }).click()
  await page.getByRole('button', { name: 'Add a column to: Tap' }).click()
  await expect(page.getByRole('button', { name: 'Add a column to: Tap' })).toHaveCount(0)
  const column = (n: number) => line.getByRole('textbox', { name: `Column ${n}` })
  await column(2).fill('Middle')
  await column(3).fill('Advanced')
  await page.getByRole('button', { name: 'Remove column 2 from: Tap' }).click()
  await expect(column(2)).toHaveValue('Advanced')
  await expect(column(3)).toHaveCount(0)
  await page.getByRole('button', { name: 'Move up: Skills' }).click()
  const headings = change(page).getByRole('heading', { level: 2 })
  await expect(headings).toHaveText(['Credits', 'Skills', 'Training'])

  await page.getByLabel('Choose PDF').setInputFiles({ name: 'Evan Resume.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') })
  await expect(page.getByText('Current file: Evan Resume.pdf')).toBeVisible()
  await expect(change(page).getByRole('link', { name: 'Download Resume' })).toBeVisible()
  await save(page)
  await expect(current(page).getByRole('heading', { level: 2 })).toHaveText(['Credits', 'Skills', 'Training'])
})

test('tapes: add, reject bad links, feature up to the limit, remove', async ({ page }) => {
  await nav(page).getByRole('button', { name: /Tapes/ }).click()
  const add = async (title: string, link: string) => {
    await page.getByLabel('Title', { exact: true }).first().fill(title)
    await page.getByLabel('YouTube link').first().fill(link)
    await page.getByRole('button', { name: 'Add tape' }).click()
  }
  await add('Bad', 'https://vimeo.com/123')
  await expect(page.getByText("That isn't a YouTube video link.")).toBeVisible()
  for (let n = 1; n <= 11; n++) await add(`Tape ${n}`, `https://youtu.be/abcdefghi${String(n).padStart(2, '0')}`)
  await expect(page.getByRole('heading', { name: 'All tapes (11)' })).toBeVisible()

  // No video or title twice, ignoring capitals and spaces.
  await add(' tape 3 ', 'https://youtu.be/zzzzzzzzzzz')
  await expect(page.getByText('"Tape 3" is already used as a title.')).toBeVisible()
  await add('Something new', 'https://www.youtube.com/watch?v=abcdefghi04')
  await expect(page.getByText('That video has already been added as "Tape 4".')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'All tapes (11)' })).toBeVisible()
  await page.getByLabel('Title', { exact: true }).first().fill('')
  await page.getByLabel('YouTube link').first().fill('')

  await expect(page.getByRole('checkbox')).toHaveCount(0)
  const all = page.locator('section', { has: page.getByRole('heading', { name: /^All tapes/ }) })
  const pins = all.getByRole('button', { name: /^Featured: / })
  for (let n = 0; n < 10; n++) await pins.nth(n).click()
  await expect(pins.nth(0)).toHaveAttribute('aria-pressed', 'true')
  await expect(pins.nth(10)).toHaveAttribute('aria-pressed', 'false')
  await expect(pins.nth(10)).toBeDisabled()
  await expect(change(page).locator('.carousel-slide')).toHaveCount(10)

  await page.getByRole('button', { name: 'Remove: Tape 1', exact: true }).click()
  await expect(pins.nth(9)).toBeEnabled()
  await expect(page.getByRole('heading', { name: 'Featured tapes (9 of 10)' })).toBeVisible()
  await page.getByRole('button', { name: 'Edit: Tape 2' }).click()
  await page.getByLabel('Title', { exact: true }).nth(1).fill('Renamed')
  await page.getByRole('button', { name: 'Update tape' }).click()
  await expect(change(page).locator('.tape-grid')).toContainText('Renamed')
  await save(page)
})

test('gallery: several photos, captions, order, removal', async ({ page }) => {
  await nav(page).getByRole('button', { name: /Gallery/ }).click()
  await page.getByLabel('Add photos').setInputFiles([photo('a.png'), photo('b.png'), { name: 'c.heic', mimeType: 'image/heic', buffer: PNG }])
  await expect(page.getByRole('heading', { name: 'Photos (2)' })).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('c.heic')

  // Step through the photos that have no caption.
  await page.getByRole('button', { name: 'Photos without captions (2)' }).click()
  const box = page.getByRole('dialog')
  await expect(box.getByRole('heading', { name: 'Photo 1 of 2' })).toBeVisible()
  await box.getByLabel('Caption', { exact: true }).fill('First photo')
  await box.getByRole('button', { name: 'Next photo without a caption' }).click()
  await expect(box.getByRole('heading', { name: 'Photo 2 of 2' })).toBeVisible()
  await box.getByLabel('Caption', { exact: true }).fill('Second photo')
  await expect(box.getByText('Every photo has a caption now.')).toBeVisible()
  await box.getByRole('button', { name: 'Move earlier' }).click()
  await expect(box.getByRole('heading', { name: 'Photo 1 of 2' })).toBeVisible()
  await box.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('button', { name: /Photos without captions/ })).toHaveCount(0)

  // The grid shows the caption on hover, and a click opens the photo's box.
  const tiles = page.getByRole('list', { name: 'Photos' }).getByRole('button')
  await expect(tiles.first()).toHaveAccessibleName('Photo 1: Second photo')
  await tiles.first().hover()
  await expect(tiles.first().getByText('Second photo')).toBeVisible()
  await expect(change(page).locator('.photo-tile').first()).toHaveAccessibleName('Enlarge Second photo')

  await tiles.nth(1).click()
  await box.getByRole('button', { name: 'Remove photo' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(change(page).locator('.photo-tile')).toHaveCount(1)
  await save(page)
  await expect(current(page).locator('.photo-tile img')).toHaveAttribute('src', /^blob:/)
})

test('reordering works by keyboard too', async ({ page }) => {
  await nav(page).getByRole('button', { name: /Resume/ }).click()
  await page.getByRole('button', { name: 'Drag to reorder: Training' }).focus()
  await page.keyboard.press('Space')
  await expect(page.getByText(/position 3 of 3/)).toBeAttached()
  await page.keyboard.press('ArrowUp')
  await expect(page.getByText(/position 2 of 3/)).toBeAttached()
  await page.keyboard.press('ArrowUp')
  await expect(page.getByText(/position 1 of 3/)).toBeAttached()
  await page.keyboard.press('Space')
  await expect(page.getByText(/Dropped Training at position 1/)).toBeAttached()
  await expect(change(page).getByRole('heading', { level: 2 }).first()).toHaveText('Training')
})

test('admins: invite, protect the last owner, remove', async ({ page }) => {
  await nav(page).getByRole('button', { name: 'Admins' }).click()
  await page.getByLabel('Email').fill('not-an-email')
  await page.getByRole('button', { name: 'Send invitation', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText('Enter a valid email address.')
  await page.getByLabel('Email').fill('Friend@Example.com')
  await page.getByRole('button', { name: 'Send invitation', exact: true }).click()
  await expect(page.getByText('friend@example.com', { exact: true })).toBeVisible()

  page.once('dialog', (dialog) => dialog.accept())
  await page.getByLabel('Role for alex@example.com').selectOption('editor')
  await expect(page.getByRole('alert')).toContainText('The last owner cannot be removed')

  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('listitem').filter({ hasText: 'friend@example.com' }).getByRole('button', { name: 'Remove' }).click()
  await expect(page.getByText('friend@example.com', { exact: true })).toHaveCount(0)
})

test('the editing and preview sides can be resized, within limits', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  const handle = page.getByRole('separator', { name: 'Resize the editing and preview sides' })
  const editing = page.getByLabel('Title', { exact: true })
  const frames = [page.locator('iframe[title="Current view"]'), page.locator('iframe[title^="Change preview"]')]
  const sideBySide = async () => {
    const [a, b] = await Promise.all(frames.map((frame) => frame.boundingBox()))
    return Math.abs(a!.y - b!.y) < 2
  }

  // Smallest editing side: previews have room to sit side by side.
  await handle.focus()
  await page.keyboard.press('Home')
  const narrow = (await editing.boundingBox())!.width
  await expect.poll(sideBySide).toBe(true)

  // Dragging right widens the editing side; the previews then stack.
  const grip = (await handle.boundingBox())!
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
  await page.mouse.down()
  await page.mouse.move(grip.x + 600, grip.y + grip.height / 2, { steps: 8 })
  await page.mouse.up()
  expect((await editing.boundingBox())!.width).toBeGreaterThan(narrow + 300)
  await expect.poll(sideBySide).toBe(false)

  // Neither side can be squeezed below its minimum.
  await page.keyboard.press('End')
  const preview = (await frames[0].boundingBox())!.width
  expect(preview).toBeGreaterThan(300)
  await page.keyboard.press('Home')
  expect((await editing.boundingBox())!.width).toBeGreaterThan(300)

  // The choice is remembered.
  await page.keyboard.press('End')
  const kept = await handle.getAttribute('aria-valuenow')
  await page.reload()
  await expect(handle).toHaveAttribute('aria-valuenow', kept!)
})

test('admin fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  for (const name of ['Home', 'About', 'Resume', 'Tapes', 'Gallery', 'Admins']) {
    await page.getByRole('button', { name: 'Menu' }).click()
    await nav(page).getByRole('button', { name: new RegExp(name) }).click()
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow, name).toBeLessThanOrEqual(0)
  }
})
