import { test, expect } from '@playwright/test'
import { toRecord } from './timeline'

test.beforeEach(async ({ page }) => {
  await page.route('https://digitalcollections.hcplc.org/iiif/**', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"/>',
    }),
  )
})
test('filter the collection, inspect a print and return to its evidence year', async ({ page }) => {
  await page.goto('/archive')
  await expect(page.locator('.reviewedPrints article')).toHaveCount(14)
  await page.locator('.filterBar .subjects').getByRole('link', { name: 'The Village', exact: true }).click()
  await expect(page.locator('.reviewedPrints article')).toHaveCount(5)
  await page.getByRole('link', { name: 'Oldest first' }).click()
  await expect(page.locator('.reviewedPrints article').first()).toContainText('1952')
  await page.locator('.printGrid a[href="/archive/7769"]').click()
  await expect(page).toHaveURL(/archive\/7769$/)
  await expect(page.getByText('PA 6926')).toBeVisible()
  await page.getByRole('button', { name: 'Enlarge photograph' }).click()
  const viewer = page.getByRole('dialog')
  await viewer.getByRole('button', { name: 'Zoom in' }).click()
  await expect(viewer.getByText('150%')).toBeVisible()
  await expect(viewer.locator('.zoomImage')).toHaveAttribute('data-zoomed', 'true')
  // Esc zooms out first, then closes.
  await page.keyboard.press('Escape')
  await expect(viewer.getByText('100%')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(viewer).not.toBeVisible()
  await page.getByRole('link', { name: 'View in 1952' }).click()
  await expect(page.getByRole('heading', { name: 'Bay Isle Commercial Building' })).toBeVisible()
  // The place's featured photograph is the print the archive linked from.
  const image = page.locator('.pcLead img')
  await expect(image).toHaveAttribute('src', /p15391coll1:7769\/full/)
  // Browsing in the gallery leaves the address, year and selection alone.
  const address = page.url()
  await page.locator('.pcLead [data-photo-open]').click()
  const gallery = page.locator('dialog.photoViewer')
  await expect(gallery.getByRole('button', { name: 'Close viewer (Esc)' })).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(gallery.locator('.lightboxStage img')).toHaveAttribute('src', /p15391coll1:7768\/full/)
  await expect(gallery.getByRole('link', { name: 'Its page in the project archive' })).toHaveAttribute('href', '/archive/7768')
  await page.keyboard.press('Escape')
  expect(page.url()).toBe(address)
  // A link to a photograph still opens with it featured, in the year it belongs to.
  await page.goto('/explore?year=1952&place=bay-isle-building&photo=7768')
  await expect(image).toHaveAttribute('src', /p15391coll1:7768\/full/)
  await toRecord(page, '1926')
  await expect(image).toHaveAttribute('src', /p15391coll1:4245\/full/)
  await page.goto('/explore?year=1926&place=bay-isle-building&photo=7769')
  await expect(image).toHaveAttribute('src', /p15391coll1:4245\/full/)
})

test('a phone reader can search the archive and save and remove a photograph, story and place', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/archive')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.getByRole('searchbox').fill('PA 6926')
  await page
    .getByRole('dialog')
    .getByRole('link', { name: /Bay Isle Building/ })
    .click()
  for (const link of [
    'The storefronts of East Davis Boulevard',
    'Visit the place record for Bay Isle Commercial Building',
    'Saved items',
  ]) {
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Saved', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await page.getByRole('link', { name: link, exact: true }).first().click()
  }
  const entries = page.locator('.saved article')
  await expect(page).toHaveURL(/\/saved$/)
  await expect(entries).toHaveCount(3)
  await page.reload()
  await expect(entries).toHaveCount(3)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  for (const count of [2, 1, 0]) {
    await entries.first().getByRole('button', { name: 'Saved' }).click()
    await expect(entries).toHaveCount(count)
  }
  await expect(page.getByText(/Save places, photographs and stories here/)).toBeVisible()
})
test('unreviewed prints are not served and a failed preview keeps its citation', async ({
  page,
  request,
}) => {
  for (const path of ['/archive/4604', '/archive/4604.jpg', '/archive/7769.jpg']) {
    expect((await request.get(path)).status()).toBe(404)
  }
  await page.route('https://digitalcollections.hcplc.org/iiif/**', (route) => route.abort())
  await page.goto('/archive/6428')
  await expect(page.locator('.enlarge')).toContainText('Preview unavailable')
  await expect(page.getByRole('link', { name: 'Library record' })).toHaveAttribute(
    'href',
    /hcplc.org.*\/id\/6428$/,
  )
  // The library's date for this print is given as the library's; the disagreement is in the sources.
  await expect(page.getByText('Library date: July 10, 1928')).toBeVisible()
  await expect(page.locator('.archiveSources .statement').first()).toBeHidden()
  await page.locator('.archiveSources > summary').click()
  await expect(page.locator('.archiveSources .statement').first()).toBeVisible()
})
test('a photograph we date differently from its library says so on its page', async ({ page }) => {
  await page.goto('/archive/ast-13111')
  await expect(page.locator('.printDetail .eyebrow')).toHaveText('About 1966')
  await expect(page.locator('.printDetail dl')).toContainText('The library has 1970.')
  await page.goto('/archive/ast-9524')
  await expect(page.locator('.printDetail .eyebrow')).toHaveText('1926-11-27')
  await expect(page.locator('.printDetail dl')).not.toContainText('The library has')
})
test('a photograph from Wikimedia names its photographer on its page and on its card', async ({ page }) => {
  await page.route(/wikimedia\.org/, (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"/>' }),
  )
  await page.goto('/archive/ast-9316')
  await expect(page.locator('.printDetail figcaption')).toHaveText('Eric Statzer, via Wikimedia Commons')
  await page.goto('/archive?more=Yacht+basin')
  await expect(page.locator('.morePrints [data-asset-id="ast-9316"] .credit')).toHaveText('Eric Statzer, via Wikimedia Commons')
})
