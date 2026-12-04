import { expect, test, type Page } from '@playwright/test'

test.use({ baseURL: 'http://localhost:5181' })

const STRONG = 'Correct-horse-9'

async function signIn(page: Page, password: string) {
  await page.goto('/')
  await page.getByLabel('Email').fill('a@example.com')
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Continue' }).click()
}

test('wrong password is refused, right one signs in, and sign out works', async ({ page }) => {
  await signIn(page, 'wrong')
  await expect(page.getByRole('alert')).toHaveText('The email or password is incorrect.')
  await page.getByLabel('Password').fill('password')
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: 'Home', level: 1 })).toBeVisible()
  const account = page.getByRole('button', { name: 'Account' })
  await expect(account).toHaveText('a')
  await account.click()
  await expect(page.getByText('a@example.com', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText('a@example.com', { exact: true })).toBeHidden()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Home', level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'Account' }).click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
})

test('a first sign-in must choose a strong, matching password', async ({ page }) => {
  await signIn(page, 'temporary')
  await expect(page.getByRole('heading', { name: 'Choose your password' })).toBeVisible()
  const next = page.getByRole('button', { name: 'Continue' })
  await page.getByLabel('New password', { exact: true }).fill('short')
  await page.getByLabel('Repeat new password').fill('short')
  await next.click()
  await expect(page.getByRole('alert')).toContainText('At least 12 characters')
  await page.getByLabel('New password', { exact: true }).fill(STRONG)
  await next.click()
  await expect(page.getByRole('alert')).toHaveText("The passwords don't match.")
  await page.getByLabel('Repeat new password').fill(STRONG)
  await next.click()
  await expect(page.getByRole('heading', { name: 'Home', level: 1 })).toBeVisible()
})

test('a forgotten password can be reset', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Forgot your password?' }).click()
  await page.getByLabel('Email').fill('a@example.com')
  await page.getByRole('button', { name: 'Email me a code' }).click()
  await page.getByLabel('Code from the email').fill('000000')
  await page.getByLabel('New password', { exact: true }).fill(STRONG)
  await page.getByLabel('Repeat new password').fill(STRONG)
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('alert')).toHaveText('That code is incorrect.')
  await page.getByLabel('Code from the email').fill('123456')
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByText('Your password was changed.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
})

test('owners read, reply to, mark, and delete messages', async ({ page }) => {
  await signIn(page, 'password')
  await page.getByRole('button', { name: 'Messages' }).click()
  await expect(page.getByRole('heading', { name: 'Messages', level: 1 })).toContainText('2 unread')

  const first = page.getByRole('button', { name: /Unread: Casting Office/ })
  await first.click()
  await expect(page.getByText('We loved your reel.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Reply by email' })).toHaveAttribute(
    'href',
    'mailto:sender53@example.com?subject=Re%3A%20Audition%20next%20week',
  )
  await expect(page.getByRole('heading', { level: 1 })).toContainText('1 unread')

  await page.getByRole('button', { name: 'Mark as unread' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('2 unread')

  // The second message's email failed, which is shown when it is opened.
  await page.getByRole('button', { name: /Sample sender 52/ }).click()
  await expect(page.getByText("This message couldn't be emailed to Evan")).toBeVisible()
  page.once('dialog', (dialog) => void dialog.accept())
  await page.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByRole('button', { name: /Sample sender 52/ })).toHaveCount(0)

  const oldest = page.getByText('Sample sender 1', { exact: true })
  await expect(oldest).toHaveCount(0)
  await page.getByRole('button', { name: 'Show older messages' }).click()
  await expect(oldest).toBeVisible()
  await expect(page.getByRole('button', { name: 'Show older messages' })).toHaveCount(0)
})

test('login fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/')
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
})
