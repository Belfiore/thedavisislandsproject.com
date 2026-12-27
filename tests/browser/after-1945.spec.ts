import { expect, test, type Page } from '@playwright/test'

const drawing = (w: number, h: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#d8c9a3"/></svg>`
async function repositories(page: Page) {
  await page.route(/^https:\/\/digitalcollections\.hcplc\.org\//, (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: drawing(1200, 800) }),
  )
}
const series = '/stories/after-1945'
const slugs = [
  'the-island-fills-up',
  'golf-course-to-houses',
  'country-club-after-the-club',
  'berkeley-prep-in-a-hotel',
  'islands-club-at-the-palmerin',
  'venetian-and-the-second-bridge',
  'the-cat-man',
  'wrestlers-in-the-bay',
  'plane-into-a-house',
  'mirasol-hotel-vote',
]
const noSideScroll = async (page: Page, width: number) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)

for (const size of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'phone portrait', width: 390, height: 844 },
]) {
  test(`the After 1945 card leads through ten chapters · ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height })
    await repositories(page)
    await page.goto('/stories/island')
    await expect(page.locator('.stories h2 a')).toHaveCount(16)
    const card = page.locator('.seriesCard').filter({ hasText: 'After 1945' })
    await expect(card.getByRole('heading', { name: 'After 1945' })).toBeVisible()
    await noSideScroll(page, size.width)
    await card.getByRole('link', { name: /Start with chapter 1/ }).click()
    for (const [i, slug] of slugs.entries()) {
      await expect(page).toHaveURL(new RegExp(`${series}/${slug}$`))
      const rail = page.getByRole('navigation', { name: 'Chapters in this series' })
      await expect(rail.locator('li')).toHaveCount(10)
      await expect(page.locator('h1')).toBeVisible()
      await noSideScroll(page, size.width)
      const nav = page.getByRole('navigation', { name: 'Previous and next chapter' })
      if (i < 9) await nav.locator('a[rel="next"]').click()
      else await expect(nav.locator('.nextChapter')).toHaveAttribute('href', '/stories/island')
    }
  })
}

test('the 1948 film and the 2007 rebuild are linked, and Flower of Tampa stays unconfirmed', async ({ page }) => {
  await repositories(page)
  await page.goto(`${series}/the-island-fills-up`)
  await expect(page.locator('.seriesLink a[href="https://floridamemory.com/items/show/232397"]')).toBeVisible()
  await expect(page.locator('.seriesLink a[href="https://www.youtube.com/watch?v=7gAIx_k2Gx0"]')).toBeVisible()
  await page.locator('details.mythRecord summary').click()
  await expect(page.locator('.mrBody')).toContainText('does not treat Flower of Tampa as footage of Davis Islands')
  await page.goto(`${series}/plane-into-a-house`)
  await expect(page.locator('.seriesLink a[href="https://www.youtube.com/watch?v=-tHTEbdxzuE"]')).toBeVisible()
  await expect(page.locator('.seriesLink a[href="https://www.youtube.com/watch?v=_WWA46_wKxs"]')).toBeVisible()
})

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false })
  test('every After 1945 chapter can be read, and the sources drawer opens', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await repositories(page)
    for (const slug of slugs) {
      await page.goto(`${series}/${slug}`)
      await expect(page.locator('.seriesText p').first()).toBeVisible()
      await page.locator('details#sources summary').click()
      await expect(page.locator('details#sources [data-claim-id]').first()).toBeVisible()
      await noSideScroll(page, 390)
    }
  })
})
