import { expect, test, type Page } from '@playwright/test'

async function openContact(page: Page) {
  await page.goto('/')
  await page.getByRole('contentinfo').getByRole('link', { name: 'Contact' }).click()
  await expect(page.getByRole('heading', { name: 'Contact', level: 1 })).toBeVisible()
  await expect(page).toHaveTitle('Contact | Evan Litchfield')
}

async function fill(page: Page, values: { name?: string; email?: string; subject?: string; message?: string }) {
  const all = { name: 'Ann Lee', email: 'ann@example.com', subject: 'Audition', message: 'Hello Evan', ...values }
  await page.getByLabel('Name').fill(all.name)
  await page.getByLabel('Email').fill(all.email)
  await page.getByLabel('Subject').fill(all.subject)
  await page.getByLabel('Message').fill(all.message)
}

test('the footer leads to the contact page, which points to the resume', async ({ page }) => {
  await openContact(page)
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Contact' })).toHaveCount(0)
  await page.getByRole('main').getByRole('link', { name: 'his resume' }).click()
  await expect(page.getByRole('heading', { name: 'Resume', level: 1 })).toBeVisible()
})

test('Send stays off until every field is valid and the bot check is passed', async ({ page }) => {
  await openContact(page)
  const send = page.getByRole('button', { name: 'Send' })
  await expect(send).toBeDisabled()

  await fill(page, { email: 'ann@' })
  await page.getByLabel('Message').focus()
  await expect(page.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText('Enter a valid email address')).toBeVisible()
  await page.getByLabel('Bot check (local test stand-in)').check()
  await expect(send).toBeDisabled()

  await page.getByLabel('Email').fill('ann@example.com')
  await expect(page.getByText('Enter a valid email address')).toBeHidden()
  await expect(send).toBeEnabled()

  await page.getByLabel('Name').fill('  ')
  await expect(send).toBeDisabled()
  await page.getByLabel('Name').fill('Ann Lee')
  await page.getByLabel('Bot check (local test stand-in)').uncheck()
  await expect(send).toBeDisabled()
})

test('a sent message thanks the visitor and clears the form', async ({ page }) => {
  await openContact(page)
  await fill(page, {})
  await page.getByLabel('Bot check (local test stand-in)').check()
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByRole('status')).toHaveText('Thank you. Your message has been sent to Evan.')
  await page.getByRole('button', { name: 'Send another message' }).click()
  await expect(page.getByLabel('Name')).toHaveValue('')
  await expect(page.getByLabel('Bot check (local test stand-in)')).not.toBeChecked()
})

test('an address that takes no mail is pointed out, and keeps the bot check', async ({ page }) => {
  await openContact(page)
  await fill(page, { email: 'ann@nomail.example' })
  await page.getByLabel('Bot check (local test stand-in)').check()
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByText("That email address can't receive mail. Check it for typos.")).toBeVisible()
  await expect(page.getByLabel('Email')).toBeFocused()
  await expect(page.getByLabel('Bot check (local test stand-in)')).toBeChecked()
  await page.getByLabel('Email').fill('ann@example.com')
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByRole('status')).toContainText('Your message has been sent')
})

test('a failed send keeps the message and asks for a new bot check', async ({ page }) => {
  await openContact(page)
  await fill(page, { subject: 'fail' })
  await page.getByLabel('Bot check (local test stand-in)').check()
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByRole('alert')).toContainText("Your message couldn't be sent")
  await expect(page.getByLabel('Message')).toHaveValue('Hello Evan')
  await expect(page.getByLabel('Bot check (local test stand-in)')).not.toBeChecked()
  await expect(page.getByRole('button', { name: 'Send' })).toBeDisabled()
})
