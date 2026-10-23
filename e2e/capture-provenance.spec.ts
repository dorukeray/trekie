import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/** Ticket 14 — multiformat Capture provenance and honest extraction states. */

const PASSWORD = 'a-good-password'

function uniqueEmail(label: string) {
  return `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`
}

async function waitForHydration(page: Page) {
  await page.waitForFunction(() => {
    const field = document.querySelector('#email')
    return !!field && Object.keys(field).some((key) => key.startsWith('__reactProps'))
  })
}

async function createWorkspace(page: Page, email: string) {
  await page.goto('/signup')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create workspace' }).click()
  await page.waitForURL('**/onboarding')
  await page.getByRole('button', { name: 'I’ll do this later' }).click()
  await page.waitForURL('**/today')
}

function inboxItem(page: Page, content: string) {
  return page
    .getByRole('list', { name: 'Captured thoughts' })
    .getByRole('listitem')
    .filter({ hasText: content })
}

async function saveCapture(
  page: Page,
  type: string,
  content: string,
  file?: { name: string; mimeType: string; buffer: Buffer },
) {
  await page.getByRole('button', { name: 'Capture' }).click()
  const dialog = page.getByRole('dialog', { name: 'Capture' })
  await dialog.getByLabel('Capture type').selectOption(type)

  if (type === 'link') {
    await dialog.getByLabel('Link reference').fill(content)
  } else if (type === 'shared') {
    await dialog.getByLabel('Shared content').fill(content)
  } else if (file) {
    await dialog.getByLabel('Attachment').setInputFiles(file)
  } else {
    await dialog.getByRole('textbox').fill(content)
  }

  await dialog.getByRole('button', { name: 'Save to Inbox' }).click()
  await expect(dialog).toBeHidden()
}

test('all multiformat captures retain original provenance and extraction state', async ({
  page,
}) => {
  const sharedContent = 'Shared launch draft from the team channel'
  await createWorkspace(page, uniqueEmail('capture-provenance'))

  await saveCapture(
    page,
    'voice',
    'voice-note.webm',
    {
      name: 'voice-note.webm',
      mimeType: 'audio/webm',
      buffer: Buffer.from('voice bytes'),
    },
  )
  await saveCapture(page, 'link', 'https://example.com/release-notes')
  await saveCapture(page, 'image', 'launch-sketch.png', {
    name: 'launch-sketch.png',
    mimeType: 'image/png',
    buffer: Buffer.from('image bytes'),
  })
  await saveCapture(page, 'file', 'launch-plan.pdf', {
    name: 'launch-plan.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('pdf bytes'),
  })
  await saveCapture(page, 'file', 'broken.bin', {
    name: 'broken.bin',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from([0, 1, 2, 3]),
  })
  await saveCapture(page, 'shared', sharedContent)

  await page.goto('/inbox')
  await expect(page.getByText('Capture type: Voice', { exact: true })).toBeVisible()
  await expect(page.getByText(/Original attachment: voice-note\.webm/)).toBeVisible()
  await expect(page.getByText('Capture type: Link', { exact: true })).toBeVisible()
  await expect(
    page.getByText('Original reference: https://example.com/release-notes', {
      exact: true,
    }),
  ).toBeVisible()
  await expect(page.getByText('Capture type: Image', { exact: true })).toBeVisible()
  await expect(page.getByText('Capture type: File', { exact: true })).toHaveCount(2)
  await expect(page.getByText('Extraction failed — original kept', { exact: true })).toBeVisible()
  await expect(page.getByText('Capture type: Shared content', { exact: true })).toBeVisible()
  await expect(page.getByText(sharedContent, { exact: true })).toBeVisible()

  await page.reload()
  await expect(page.getByText(/Original attachment: launch-plan\.pdf/)).toBeVisible()
  await expect(page.getByText('Extraction failed — original kept', { exact: true })).toBeVisible()
})

test('Project conversion keeps a visible link to the original media Capture', async ({
  page,
}) => {
  const content = 'Shared project brief from a team channel'
  await createWorkspace(page, uniqueEmail('capture-conversion'))
  await saveCapture(page, 'shared', content)
  await page.goto('/inbox')

  const item = inboxItem(page, content)
  await item.getByRole('button', { name: 'Turn into Project' }).click()
  const dialog = page.getByRole('dialog', { name: 'Turn into Project' })
  await dialog.getByLabel('Why it matters').fill('The brief needs one durable home.')
  await dialog.getByLabel('Definition of done').fill('The brief is ready to review.')
  await dialog.getByRole('button', { name: 'Create Project' }).click()

  await expect(page.getByRole('heading', { name: /Shared project brief/ })).toBeVisible()
  await expect(page.getByText('Source Capture', { exact: true })).toBeVisible()
  await expect(page.getByText('Capture type: Shared content', { exact: true })).toBeVisible()
  await expect(page.getByLabel('From your Inbox').getByText(content, { exact: true })).toBeVisible()

  await page.reload()
  await expect(page.getByText('Source Capture', { exact: true })).toBeVisible()
  await expect(page.getByText('Capture type: Shared content', { exact: true })).toBeVisible()
})
