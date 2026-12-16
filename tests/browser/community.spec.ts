import { test, expect, type Page } from '@playwright/test'

// Never write test contributions to an existing site.
test.skip(!!process.env.TEST_URL, 'Requires a disposable, test-only local review database.')
const endpoint = '/api/community'
const place = '/places/roy-jenkins-pool'
async function signIn(page: Page) {
  await page.goto('/admin')
  await page.getByLabel('Editor key').fill(process.env.DIP_TEST_KEY!)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
}
async function submit(page: Page) {
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: /send for review|resubmit for review/i }).click()
  await expect(page.getByRole('heading', { name: 'Sent for review' })).toBeVisible()
}

test('only a reviewed memory is visible, and edits or withdrawal immediately hide it', async ({
  page: writer,
  browser,
  request,
  baseURL,
}) => {
  const editor = await browser.newPage({ baseURL })
  const reader = await browser.newPage({ baseURL })
  try {
    const original = 'A temporary memory for the review test.'
    const revised = 'A revised memory for the review test.'
    const publicItems = async () =>
      (await (await request.get(endpoint + '?scope=public&place=P001')).json()).items
    expect((await request.get(endpoint + '?scope=review')).status()).toBe(401)
    expect((await request.post(endpoint, { data: { action: 'login' } })).status()).toBe(403)
    expect(
      (
        await request.post(endpoint, {
          headers: { Origin: baseURL! },
          data: { action: 'moderate' },
        })
      ).status(),
    ).toBe(401)
    await writer.goto('/community?place=roy-jenkins-pool')
    await writer.getByLabel('What do you remember?').fill(original)
    await submit(writer)
    await expect(writer.getByText(original)).toBeVisible()
    await reader.goto(place)
    await expect(reader.getByText(/No memories have been published/)).toBeVisible()
    expect(await publicItems()).toEqual([])
    expect((await (await request.get(endpoint + '?scope=mine')).json()).items).toEqual([])
    await signIn(editor)
    await expect(editor.getByText(original)).toBeVisible()
    await editor.getByRole('button', { name: 'Publish memory' }).click()
    await expect(editor.getByText('Memory published on the place page.')).toBeVisible()
    await reader.reload()
    await expect(reader.getByText(original)).toBeVisible()
    await expect(reader.locator('.memories figcaption')).toHaveText('Anonymous')
    const published = await publicItems()
    expect(published).toHaveLength(1)
    expect(published[0]).not.toHaveProperty('status')
    expect(
      (
        await request.post(endpoint, {
          headers: { Origin: baseURL! },
          data: { action: 'withdraw', id: published[0].id },
        })
      ).status(),
    ).toBe(403)
    await writer.reload()
    await writer.getByRole('button', { name: 'Edit', exact: true }).click()
    await writer.getByLabel('What do you remember?').fill(revised)
    await submit(writer)
    await expect(writer.getByText(revised)).toBeVisible()
    expect(await publicItems()).toEqual([])
    await editor.getByRole('button', { name: 'Refresh' }).click()
    await expect(editor.getByText(revised)).toBeVisible()
    await editor.getByRole('button', { name: 'Publish memory' }).click()
    await expect(editor.getByText('No contributions are waiting for review.')).toBeVisible()
    await reader.reload()
    await expect(reader.getByText(revised)).toBeVisible()
    await writer.getByRole('button', { name: 'Withdraw' }).click()
    await writer.getByRole('button', { name: 'Yes, delete' }).click()
    await expect(writer.getByText('No contributions from this browser yet.')).toBeVisible()
    expect(await publicItems()).toEqual([])
    await reader.reload()
    await expect(reader.getByText(/No memories have been published/)).toBeVisible()
    await editor.getByRole('button', { name: 'Sign out' }).click()
    await expect(editor.getByLabel('Editor key')).toBeVisible()
    expect((await editor.request.get(endpoint + '?scope=review')).status()).toBe(401)
  } finally {
    await editor.close()
    await reader.close()
  }
})

test('corrections stay private, while sourced revisions retain the original key date', async ({
  page,
  browser,
  baseURL,
  request,
}) => {
  const editor = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 } })
  try {
    const privateText = 'Private suggestion for the test editor.'
    const reason = 'A private test review reason.'
    const update = 'A test-only revision of the first date.'
    await page.goto(place)
    await page.getByRole('link', { name: 'Suggest a correction' }).click()
    await page.getByLabel('What should we check?').fill(privateText)
    await page.getByLabel(/Source link/).fill('https://example.org/private-correction')
    await submit(page)
    await signIn(editor)
    await expect(editor.getByText(privateText)).toBeVisible()
    await editor.getByRole('button', { name: 'Mark reviewed' }).click()
    await expect(editor.getByText(/Suggestion reviewed/)).toBeVisible()
    await editor.getByRole('button', { name: 'Key dates' }).click()
    await editor.getByLabel('Description').fill(update)
    await editor.getByLabel('Evidence link').fill('https://example.org/test-source')
    await editor.getByLabel(/Reason for this revision/).fill(reason)
    await editor.getByRole('button', { name: 'Publish revision' }).click()
    await expect(editor.getByText(/Published the revision/)).toBeVisible()
    await expect(editor.getByText(reason, { exact: false })).toBeVisible()
    expect(await editor.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    const visible = await (await request.get(endpoint + '?scope=public')).text()
    expect(visible).not.toContain(reason)
    expect(visible).not.toContain(privateText)
    expect(visible).not.toContain('private-correction')
    await page.goto(place)
    await expect(page.getByText(update, { exact: false })).toBeVisible()
    await expect(page.getByRole('link', { name: /Revised entry/ })).toHaveAttribute(
      'href',
      'https://example.org/test-source',
    )
    await page.getByText('Earlier versions').click()
    await expect(page.getByRole('link', { name: 'Original source' })).toBeVisible()
  } finally {
    await editor.close()
  }
})

test('the local review endpoint rejects invalid writes and oversized submissions', async ({
  request,
  baseURL,
}) => {
  const send = (data: object, origin = baseURL!) =>
    request.post(endpoint, { headers: { Origin: origin }, data })
  const input = {
    action: 'submit',
    placeId: 'P001',
    kind: 'memory',
    body: 'A test memory without consent.',
    byline: '',
    when: '',
    source: '',
    consent: false,
  }
  expect((await send(input, 'https://example.org')).status()).toBe(403)
  expect((await send(input)).status()).toBe(400)
  expect((await send({ ...input, consent: true, placeId: 'not-a-place' })).status()).toBe(400)
  expect((await send({ ...input, consent: true, body: 'a'.repeat(24001) })).status()).toBe(400)
  expect((await send({ action: 'login', key: 'invalid' })).status()).toBe(401)
  const mine = await request.get(endpoint + '?scope=mine')
  expect(mine.headers()['cache-control']).toContain('no-store')
  expect((await mine.json()).items).toEqual([])
})
