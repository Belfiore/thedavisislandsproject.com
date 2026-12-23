import { test, expect, type Page } from '@playwright/test'

// /stories: both collections, a few stories from each and the way to all of them. The hosted
// server has no Resident Stories service; the local one has the disposable test fixture.
const hosted =
  process.env.TEST_URL ?? 'http://127.0.0.1:' + (Number(process.env.TEST_PORT ?? 3131) + 1)
const offline = (page: Page) =>
  page.route(/digitalcollections\.hcplc\.org|wikimedia\.org|digitalcommons\.usf\.edu|archive\.org|loc\.gov/, (r) => r.abort())

test('the overview shows both collections and links to each in full', async ({ page }) => {
  await offline(page)
  await page.goto(hosted + '/stories')
  await expect(page).toHaveTitle(/^Stories/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Stories')
  const island = page.locator('section[aria-labelledby="sh-island"]')
  const residents = page.locator('section[aria-labelledby="sh-residents"]')
  await expect(island.getByRole('heading', { level: 2 })).toHaveText('Island Stories')
  await expect(residents.getByRole('heading', { level: 2 })).toHaveText('Resident Stories')
  // A selection, in the collection's own order, not the whole list.
  const picks = island.locator('.stories h3 a')
  await expect(picks).toHaveCount(3)
  await expect(picks.first()).toContainText('disappearance of developer D. P. Davis')
  await expect(island.getByRole('link', { name: 'All 13 Island Stories' })).toHaveAttribute('href', '/stories/island')
  await expect(island.getByRole('link', { name: /Creation & Land Boom/ })).toHaveAttribute(
    'href',
    '/stories/creation-1924-1926',
  )
  // Without the service: a plain note and the way to the collection page, never sample stories.
  await expect(residents.locator('[data-residents="off"]')).toContainText('Story sharing opens soon')
  await expect(residents.getByRole('link', { name: /About Resident Stories/ })).toHaveAttribute('href', '/stories/residents')
  await expect(residents.getByRole('link', { name: /Share your story/ })).toHaveCount(0)
  await expect(residents.locator('.rsVoice')).toHaveCount(0)
  await expect(residents).toContainText('not fact-checked')

  await picks.nth(1).click()
  await expect(page).toHaveURL(/\/stories\/an-airport-on-the-bay$/)
  await expect(page.locator('a.back')).toHaveAttribute('href', '/stories/island')
  await expect(page.locator('a.back')).toHaveText('Island Stories')
})

// The fixture is shared by the whole run, and resident-stories.spec.ts publishes into it, so in a
// full run this sees the list; run alone it sees the invitation. Each state is checked.
// Both test servers serve pages from one build, and Next keeps regenerated pages in
// .next/server/route-cache, which they share. Once this test has regenerated the overview on the
// fixture server, the hosted check above sees that copy until the next build, so rebuild before
// running this file again.
test('with the service on, Resident Stories shows what is published or invites the first story', async ({ page }) => {
  test.skip(!!process.env.TEST_URL, 'Requires the disposable, test-only Resident Stories fixture.')
  await offline(page)
  const r = await page.request.post('/api/resident-stories/fixture-storage?refresh=1')
  expect(r.status()).toBe(204)
  const residents = page.locator('section[aria-labelledby="sh-residents"]')
  const state = residents.locator('[data-residents="none"], [data-residents="recent"], [data-residents="featured"]')
  await expect(async () => {
    await page.goto('/stories')
    await expect(state).toBeVisible({ timeout: 2000 })
  }).toPass({ timeout: 30000, intervals: [500, 1000, 2000] })
  await expect(residents.getByRole('link', { name: 'Share your story' })).toHaveAttribute('href', '/stories/write')
  if ((await state.getAttribute('data-residents')) === 'none') {
    await expect(residents).toContainText('No resident stories are published yet')
    await expect(residents.getByRole('link', { name: /Read the guidelines/ })).toHaveAttribute(
      'href',
      '/stories/residents/guidelines',
    )
    await expect(residents.locator('.rsVoice')).toHaveCount(0)
  } else {
    // At most three stories, and a link to the whole collection with its count.
    const cards = await residents.locator('.rsVoice').count()
    expect(cards).toBeGreaterThan(0)
    expect(cards).toBeLessThanOrEqual(3)
    await expect(residents.getByRole('link', { name: /^All \d+ Resident Stor(y|ies)$/ })).toHaveAttribute(
      'href',
      '/stories/residents',
    )
  }
})

for (const width of [1440, 768, 390, 320]) {
  test(`the overview and Island Stories fit the screen · ${width}`, async ({ page }) => {
    await offline(page)
    await page.setViewportSize({ width, height: 900 })
    for (const path of ['/stories', '/stories/island']) {
      await page.goto(hosted + path)
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(width)
    }
    // The collection switch: both choices side by side or wrapped, the open one marked.
    const tabs = page.getByRole('navigation', { name: 'Story collections' })
    await expect(tabs.getByRole('link', { name: 'Island Stories' })).toHaveAttribute('aria-current', 'page')
    await expect(tabs.getByRole('link', { name: 'Island Stories' }).locator('svg')).toHaveCount(1)
    await expect(tabs.getByRole('link', { name: 'Resident Stories' }).locator('svg')).toHaveCount(0)
    await expect(page.locator('.stories h2 a')).toHaveCount(13)
  })
}

test('the sitemap lists the Stories overview, both collections and the visual identity page', async ({ request }) => {
  const xml = await (await request.get(hosted + '/sitemap.xml')).text()
  for (const path of [
    '/stories',
    '/stories/island',
    '/stories/residents',
    '/stories/residents/guidelines',
    '/branding',
    '/about/branding',
    '/places/220-east',
  ])
    expect(xml, path).toContain(`${path}</loc>`)
})
