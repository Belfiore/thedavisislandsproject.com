import { test, expect, type Page } from '@playwright/test'
import sharp from 'sharp'

// Resident Stories against its test-only fixture: a disposable JSON store and photo folder under
// .local/resident-stories/<DIP_TEST_FOLDER>, removed by teardown.ts. Sign-in links are shown on
// screen instead of emailed. Every name, story and photo here is made up for the test and never
// leaves this computer.
test.skip(!!process.env.TEST_URL, 'Requires the disposable, test-only Resident Stories fixture.')
test.describe.configure({ mode: 'serial' })

const TITLE = 'Test story: the seawall at dusk'
const WORDS =
  'This is a test story written by the browser tests. It has enough words to be sent for review, ' +
  'and it says nothing about any real person or place. The words are here only to check that the ' +
  'editor saves, previews and sends a story the way a writer would expect it to.'
let storyId = ''

async function createAccount(page: Page, first: string, last: string, email: string, next: string) {
  await page.goto('/auth/sign-in?mode=create&next=' + encodeURIComponent(next))
  await page.getByLabel('First name').fill(first)
  await page.getByLabel('Last name').fill(last)
  await expect(page.getByTestId('byline-preview')).toHaveText(first + ' ' + last[0] + '.')
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Create account and email me a link' }).click()
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible()
  await page.getByTestId('fixture-email').getByRole('link', { name: 'Open the sign-in link' }).click()
  await page.waitForURL((u) => u.pathname === next)
}

/** A small JPEG that carries camera and GPS details, so the test can check they are removed. */
async function photoWithGps() {
  return sharp({ create: { width: 900, height: 600, channels: 3, background: { r: 30, g: 90, b: 70 } } })
    .jpeg()
    .withExif({
      IFD0: { Make: 'TestCamera', Model: 'Fixture 1' },
      IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '27/1 55/1 0/1', GPSLongitudeRef: 'W', GPSLongitude: '82/1 27/1 0/1' },
    })
    .toBuffer()
}

test('the collection switch moves between the two collections, and Resident Stories starts with a warm empty state', async ({ page }) => {
  await page.goto('/stories/island')
  const tabs = page.getByRole('navigation', { name: 'Story collections' })
  await expect(tabs.getByRole('link', { name: 'Island Stories' })).toHaveAttribute('aria-current', 'page')
  await expect(tabs.getByRole('link', { name: 'Stories', exact: true })).toHaveAttribute('href', '/stories')
  await tabs.getByRole('link', { name: 'Resident Stories' }).click()
  await expect(page).toHaveURL(/\/stories\/residents$/)
  await expect(page.getByRole('navigation', { name: 'Story collections' }).getByRole('link', { name: 'Resident Stories' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('heading', { name: 'The first resident stories are still to be written' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Share your story' }).first()).toBeVisible()
  // The address the brief asked for goes to the same page.
  await page.goto('/stories?tab=residents')
  await expect(page).toHaveURL(/\/stories\/residents(\?|$)/)
  // Reading never needs an account, and a write page sends a reader to sign in first.
  await page.goto('/stories/write')
  await expect(page).toHaveURL(/\/auth\/sign-in\?next=%2Fstories%2Fwrite/)
})

test('a writer writes, autosaves, adds a photo, previews and sends a story', async ({ page }) => {
  await createAccount(page, 'Testa', 'Writer', 'writer@example.test', '/stories/write')
  await page.getByRole('button', { name: 'Start writing' }).click()
  await page.waitForURL(/\/stories\/write\/[0-9a-f-]{36}$/)
  storyId = page.url().split('/').pop()!

  await page.getByLabel('Title').fill(TITLE)
  await page.getByTestId('story-body').click()
  await page.keyboard.type(WORDS)
  await expect(page.getByTestId('save-state')).toContainText('Saved at')

  await page.getByRole('radio', { name: 'A decade' }).check({ force: true })
  await page.getByLabel('Which decade?').selectOption('1960')
  await expect(page.getByText('Readers will see:')).toContainText('The 1960s')
  await page.getByLabel('Places in your story').fill('pool')
  await page.getByRole('list', { name: 'Matches' }).getByRole('button').first().click()
  await expect(page.getByRole('list', { name: 'Places in your story, chosen' }).getByRole('listitem')).toHaveCount(1)

  await page.getByTestId('photo-input').setInputFiles({ name: 'seawall.jpg', mimeType: 'image/jpeg', buffer: await photoWithGps() })
  const photo = page.getByTestId('photo-item')
  await expect(photo).toHaveCount(1, { timeout: 30000 })
  await photo.getByLabel(/Describe what is in the photo/).fill('A plain green test image')
  await photo.getByLabel('Caption').fill('A test photo made by the browser tests')
  await photo.getByRole('button', { name: 'Place in story' }).click()
  await expect(page.locator('.rsEditorSurface .rsInlinePhoto img')).toBeVisible()
  await expect(page.getByTestId('save-state')).toContainText('Saved at')

  // Everything was saved: a fresh load shows the same draft.
  await page.reload()
  await expect(page.getByLabel('Title')).toHaveValue(TITLE)
  await expect(page.getByTestId('story-body')).toContainText('written by the browser tests')
  await expect(page.getByTestId('photo-item').getByLabel(/Describe what is in the photo/)).toHaveValue('A plain green test image')

  // The preview is the public page itself.
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  const preview = page.locator('.rsPreviewFrame')
  await expect(preview.getByRole('heading', { name: TITLE })).toBeVisible()
  await expect(preview.getByText('Resident Story', { exact: true })).toBeVisible()
  await expect(preview.locator('.rsByline')).toContainText('Testa W.')
  await expect(preview.locator('.rsByline')).toContainText('The 1960s')
  await page.getByRole('button', { name: 'Back to writing' }).first().click()
  // Coming back from the preview keeps every word.
  await expect(page.getByTestId('story-body')).toContainText('written by the browser tests')
  await expect(page.locator('.rsEditorSurface .rsInlinePhoto img')).toBeVisible()

  await page.getByRole('button', { name: 'Send for review' }).click()
  await expect(page.locator('.rsAlert')).toContainText('tick the box')
  await page.getByRole('checkbox', { name: /I agree/ }).check()
  await page.getByRole('button', { name: 'Send for review' }).click()
  await expect(page.getByRole('heading', { name: 'Thank you. Your story is on its way.' })).toBeVisible()

  await page.goto('/account/stories')
  await expect(page.getByText('Waiting for review').first()).toBeVisible()
  await expect(page.getByText(TITLE)).toBeVisible()
})

test('nobody else can open a writer’s draft, and only editors reach moderation', async ({ page, request }) => {
  expect(storyId).not.toBe('')
  await createAccount(page, 'Otto', 'Reader', 'other@example.test', '/account/settings')
  const answer = await page.goto('/stories/write/' + storyId)
  expect(answer!.status()).toBe(404)
  await expect(page.getByText(TITLE)).toHaveCount(0)
  // The same through the API, with this account's session.
  const api = await page.request.get('/api/resident-stories/stories/' + storyId)
  expect(api.status()).toBe(404)
  const put = await page.request.put('/api/resident-stories/stories/' + storyId, {
    headers: { Origin: new URL(page.url()).origin },
    data: { title: 'Changed by someone else' },
  })
  expect(put.status()).toBe(404)
  // Moderation is for editors, whatever a browser claims.
  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: 'This page is for the project’s editors' })).toBeVisible()
  const approve = await page.request.post('/api/resident-stories/admin/stories/' + storyId, {
    headers: { Origin: new URL(page.url()).origin },
    data: { action: 'approve', role: 'admin' },
  })
  expect(approve.status()).toBe(403)
  // Signed out, there is nothing at all.
  expect((await request.get('/api/resident-stories/stories/' + storyId)).status()).toBe(401)
  expect((await request.get('/api/resident-stories/admin')).status()).toBe(401)
})

test('an editor approves the story, and its photos open in the site’s one viewer', async ({ page, request }) => {
  await createAccount(page, 'Eddie', 'Editor', 'editor@example.test', '/admin')
  await expect(page.getByRole('heading', { name: 'Moderation' })).toBeVisible()
  await page.getByRole('link', { name: TITLE }).click()
  await expect(page.getByRole('heading', { name: /^Contributor/ })).toBeVisible()
  await expect(page.getByText('writer@example.test')).toBeVisible()
  page.once('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'Approve and publish' }).click()
  await expect(page.getByText('Published.', { exact: true })).toBeVisible()

  await page.goto('/stories/residents')
  await page.getByRole('link', { name: TITLE }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: TITLE })).toBeVisible()
  await expect(page.getByText('Resident Story', { exact: true })).toBeVisible()
  await expect(page.locator('.rsByline')).toContainText('Testa W.')
  // The private last name and email are nowhere on the public page.
  const html = await (await request.get(page.url())).text()
  expect(html).not.toContain('Writer')
  expect(html).not.toContain('writer@example.test')

  const img = page.locator('.rsReader img').first()
  const src = await img.getAttribute('src')
  expect(src).toContain('/api/resident-stories/fixture-storage/public/')
  const bytes = await (await request.get(src!)).body()
  const meta = await sharp(bytes).metadata()
  expect(meta.exif).toBeUndefined()
  expect(meta.format).toBe('webp')

  await page.getByRole('button', { name: /Open photograph/ }).first().click()
  const viewer = page.locator('dialog.lightbox.residentViewer')
  await expect(viewer).toBeVisible()
  await expect(viewer).toContainText('A test photo made by the browser tests')
  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()
})
