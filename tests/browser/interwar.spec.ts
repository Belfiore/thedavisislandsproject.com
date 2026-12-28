import { expect, test, type Page } from '@playwright/test'

const drawing = (w: number, h: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#d8c9a3"/><rect y="${h - 40}" width="${w}" height="40" fill="#b5462b"/></svg>`
async function repositories(page: Page) {
  await page.route(/^https:\/\/(digitalcollections\.hcplc\.org|digitalcommons\.usf\.edu)\//, (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: drawing(800, 1200) }),
  )
}
const series = '/stories/interwar-1927-1945'
const slugs = [
  'finished-on-paper',
  'a-hospital-on-the-park',
  'bridge-golf-and-the-pool',
  'the-downtown-airport',
  'the-island-in-wartime',
]
const noSideScroll = async (page: Page, width: number) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)

for (const size of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'phone portrait', width: 390, height: 844 },
]) {
  test(`the interwar series card leads through five chapters · ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height })
    await repositories(page)
    await page.goto('/stories/island')
    const card = page.locator('.seriesCard').filter({ has: page.getByRole('heading', { name: 'After the Boom' }) })
    await expect(card.getByRole('heading', { name: 'After the Boom' })).toBeVisible()
    await noSideScroll(page, size.width)
    await card.getByRole('link', { name: /Start with chapter 1/ }).click()
    for (const [i, slug] of slugs.entries()) {
      await expect(page).toHaveURL(new RegExp(`${series}/${slug}$`))
      await expect(page.locator('.railCount')).toHaveText(`Chapter ${i + 1} of 5`)
      await expect(page.locator('h1')).toBeVisible()
      await noSideScroll(page, size.width)
      const nav = page.getByRole('navigation', { name: 'Previous and next chapter' })
      if (i < 4) await nav.locator('a[rel="next"]').click()
      else await expect(nav.locator('.nextChapter')).toHaveAttribute('href', '/stories/island')
    }
  })
}

test('link-only items stay links, and the unconfirmed films are not embedded', async ({ page }) => {
  await repositories(page)
  await page.goto(`${series}/finished-on-paper`)
  await expect(page.locator('.seriesLink[data-asset="ast-12001"]')).toBeVisible()
  await expect(page.locator('.seriesLink[data-asset="ast-12010"]')).toContainText('not footage')
  await page.goto(`${series}/the-island-in-wartime`)
  await expect(page.locator('.seriesLink[data-asset="ast-12011"]')).toContainText('Not confirmed')
  await expect(page.locator('video, iframe')).toHaveCount(0)
  await page.goto(`${series}/the-downtown-airport`)
  await expect(page.locator('section.accounts')).toContainText('1935')
  await expect(page.locator('section.accounts')).toContainText('1937')
  await page.goto('/places/roy-jenkins-pool')
  await expect(page.getByRole('link', { name: /pool was built in 1929/ })).toBeVisible()
  await page.goto('/places/peter-o-knight-airport')
  await expect(page.getByRole('link', { name: /downtown airport story/ })).toBeVisible()
  await page.goto('/places/tampa-general-hospital')
  await expect(page.getByRole('link', { name: /Tampa Municipal Hospital opened/ })).toBeVisible()
  // Sources differ on how many beds it opened with, so the page gives no number.
  await expect(page.locator('.deck')).toContainText('Tampa Municipal Hospital')
  await expect(page.locator('.deck')).not.toContainText(/\d+ beds/)
})

test('a failed library photograph keeps its credit and a plain fallback', async ({ page }) => {
  await page.route(/digitalcollections\.hcplc\.org/, (route) => route.fulfill({ status: 403, body: 'no' }))
  await page.goto(`${series}/a-hospital-on-the-park`)
  await expect(page.locator('.seriesFigure .seriesMissing').first()).toBeVisible()
  await expect(page.locator('.seriesFigure').first()).toContainText('Photograph unavailable here')
})
