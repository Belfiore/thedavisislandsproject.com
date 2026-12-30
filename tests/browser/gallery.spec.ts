import { test, expect, type Page } from '@playwright/test'
import { record, toRecord } from './timeline'

// The photographs on the explorer's sheet and the full-viewport gallery they open. Archive images are
// refused here, as the library refuses this browser, so every case also covers a failed load.
const archives = /digitalcollections\.hcplc\.org|wikimedia\.org|digitalcommons\.usf\.edu/
const offline = (page: Page) => page.route(archives, (route) => route.abort())

test('browsing photographs keeps the place, year, address and sidebar scroll, and returns focus', async ({
  page,
}) => {
  // Stand-in pictures, so the photographs load and can be zoomed.
  await page.route(archives, (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"/>',
    }),
  )
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?landmark=tampa-general-hospital&year=1952')
  const drawer = page.locator('[data-landmark-drawer="tampa-general-hospital"]')
  await expect(
    drawer.getByRole('heading', { name: 'Tampa General Hospital', level: 2 }),
  ).toBeVisible()
  // The featured photograph is the first thing under the heading, visible without scrolling.
  const lead = drawer.locator('.pcLead')
  await expect(lead).toBeInViewport()
  // A photograph taken in another year says so, so the map's year is never in doubt.
  await expect(drawer.locator('.pcYearNote')).toContainText('The map is set to 1952')
  const legend = page.locator('.legend')
  const opener = drawer.getByRole('button', { name: /View all \d+ photographs/ })
  await opener.scrollIntoViewIfNeeded()
  const scroll = await legend.evaluate((l) => l.scrollTop)
  const address = page.url()
  await opener.focus()
  await page.keyboard.press('Enter')
  const gallery = page.locator('dialog.photoViewer')
  await expect(gallery).toBeVisible()
  // Zoom, then step on: the next photograph starts whole. The zoom controls appear, and the keys
  // work, once the photograph has loaded; a key pressed before that is ignored.
  const level = gallery.locator('.zoomLevel')
  await expect(level).toHaveText('100%')
  await page.keyboard.press('+')
  await expect(level).toHaveText('150%')
  await page.keyboard.press('0')
  await expect(level).toHaveText('100%')
  await gallery.getByRole('button', { name: 'Zoom in' }).click()
  await page.keyboard.press('ArrowRight')
  await expect(level).toHaveText('100%')
  // The change is announced.
  await expect(gallery.locator('.pvCaption [aria-live="polite"]')).toContainText(/Photograph \d+ of \d+/)
  await page.keyboard.press('Escape')
  await expect(gallery).toHaveCount(0)
  await expect(drawer).toBeVisible()
  await expect(opener).toBeFocused()
  expect(page.url()).toBe(address)
  await expect(record(page, '1952')).toHaveAttribute('aria-pressed', 'true')
  expect(Math.abs((await legend.evaluate((l) => l.scrollTop)) - scroll)).toBeLessThan(2)
})

test('focus stays inside the gallery, and a photograph that fails keeps its caption', async ({
  page,
}) => {
  await offline(page)
  await page.goto('/explore?landmark=davis-islands-coliseum')
  const opener = page.locator('.pcLead [data-photo-open]')
  await opener.click()
  const gallery = page.locator('dialog.photoViewer')
  await expect(gallery).toBeVisible()
  // A photograph that cannot load keeps its caption, credit and navigation, and is not zoomed.
  await expect(gallery.locator('.pvMissing')).toBeVisible()
  await expect(gallery.locator('.pvCaption')).not.toBeEmpty()
  await expect(gallery.getByRole('button', { name: 'Next item (→)' })).toBeEnabled()
  await expect(gallery.getByRole('button', { name: 'Zoom in' })).toHaveCount(0)
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab')
    expect(await gallery.evaluate((g) => g.contains(document.activeElement))).toBe(true)
  }
  await gallery.getByRole('button', { name: 'Close viewer (Esc)' }).click()
  await expect(opener).toBeFocused()
})

test('a library photograph whose large copy is refused still opens, with the same strip and controls', async ({
  page,
}) => {
  // The library serves the breakfast nook's thumbnail and its own scan, and refuses the 1,200-pixel copy
  // the gallery asks for first. Other pictures are stood in, so the rest of the set can load.
  const jpeg = Buffer.from(
    '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
    'base64',
  )
  await page.route(archives, (route) => {
    const url = route.request().url()
    if (url.includes('p15391coll1:4247') && url.includes('/full/1200,/'))
      return route.fulfill({ status: 403, body: 'refused' })
    return route.fulfill({ contentType: 'image/jpeg', body: jpeg })
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?landmark=spanish-apartments')
  const drawer = page.locator('[data-landmark-drawer="spanish-apartments"]')
  await drawer.getByRole('button', { name: /View all \d+ photographs/ }).click()
  const gallery = page.locator('dialog.photoViewer')
  await expect(gallery).toBeVisible()
  const strip = gallery.locator('.pvStrip button')
  const openCount = await strip.count()
  expect(openCount).toBe(21)
  for (let i = 0; i < 21; i++) {
    if ((await gallery.locator('.lightboxCount').innerText()).startsWith('8 of')) break
    await gallery.getByRole('button', { name: 'Next item (→)' }).click()
  }
  await expect(gallery.locator('.lightboxCount')).toHaveText('8 of 21')
  await expect(gallery.locator('.pvText')).toContainText('Breakfast nook')
  await expect(gallery.locator('.pvMissing')).toHaveCount(0)
  await expect(gallery.locator('.lightboxStage img')).toHaveAttribute('src', /p15391coll1:4247\/full\/full\//)
  await expect(gallery.locator('.zoomLevel')).toHaveText('100%')
  await expect(gallery.getByRole('button', { name: 'Next item (→)' })).toBeEnabled()
  await expect(gallery.getByRole('button', { name: 'Close viewer (Esc)' })).toBeVisible()
  await expect(strip).toHaveCount(openCount)
  await gallery.getByRole('button', { name: 'Next item (→)' }).click()
  await expect(gallery.locator('.lightboxCount')).toHaveText('9 of 21')
  await expect(strip).toHaveCount(openCount)
  await expect(gallery.getByRole('button', { name: 'Next item (→)' })).toBeEnabled()
})

test('a landmark with one photograph has no gallery count, and one with none has no empty frame', async ({
  page,
}) => {
  await offline(page)
  await page.goto('/explore?landmark=davis-island-yacht-club')
  const club = page.locator('[data-landmark-drawer="davis-island-yacht-club"]')
  await expect(club.locator('[data-photo-count]')).toHaveAttribute('data-photo-count', '14')
  await expect(club.locator('[data-photo-all]')).toHaveCount(1)
  await club.locator('.pcLead [data-photo-open]').click()
  const gallery = page.locator('dialog.photoViewer')
  await expect(gallery.locator('.lightboxCount')).toHaveText(/ of 14$/)
  await expect(gallery.getByRole('button', { name: 'Next item (→)' })).toBeEnabled()
  await page.keyboard.press('Escape')
  await page.goto('/explore?landmark=davis-islands-baptist-church')
  const church = page.locator('[data-landmark-drawer="davis-islands-baptist-church"]')
  await expect(church.getByRole('heading', { level: 2 })).toBeVisible()
  await expect(church.locator('.pcSet, .lmPhotoWait, .pcFrame')).toHaveCount(0)
  await expect(church.locator('.lmIntro')).not.toBeEmpty()
})

test('history comes before measurements, which wait behind a labelled disclosure', async ({
  page,
}) => {
  await offline(page)
  await page.goto('/explore?landmark=tampa-general-hospital')
  const drawer = page.locator('[data-landmark-drawer="tampa-general-hospital"]')
  await expect(drawer.locator('.lmIntro')).toContainText('1927')
  const technical = drawer.locator('[data-technical]')
  await expect(technical.locator('summary')).toHaveText(/Measurements and map notes/)
  await expect(technical).not.toHaveAttribute('open')
  const order = await drawer.evaluate((d) =>
    ['.lmIntro', '[data-technical]', '.lmSources'].map(
      (s) => d.querySelector(s)!.getBoundingClientRect().top,
    ),
  )
  expect(order).toEqual([...order].sort((a, b) => a - b))
})

test('a place keeps its photographs to its year, and the gallery never writes to the address', async ({
  page,
}) => {
  await offline(page)
  await page.goto('/explore?year=1926&place=bay-isle-building')
  const sheet = page.locator('.placeSheet')
  await expect(
    sheet.getByRole('heading', { name: 'Bay Isle Commercial Building', level: 2 }),
  ).toBeVisible()
  // Two prints were taken by 1926; the 1952 ones wait for 1952.
  await expect(sheet.locator('[data-photo-count]')).toHaveAttribute('data-photo-count', '2')
  await toRecord(page, '1952')
  await expect(sheet.locator('[data-photo-count]')).toHaveAttribute('data-photo-count', '4')
  const address = page.url()
  await sheet.getByRole('button', { name: 'View all 4 photographs' }).click()
  const gallery = page.locator('dialog.photoViewer')
  await expect(gallery.getByRole('button', { name: 'Close viewer (Esc)' })).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(
    gallery.getByRole('link', { name: 'See the original at the library' }),
  ).toHaveAttribute('href', /^https:\/\/digitalcollections\.hcplc\.org\//)
  await page.keyboard.press('Escape')
  expect(page.url()).toBe(address)
  await expect(sheet).toBeVisible()
})

test('on a phone the sheet opens over the map, expands to read and the gallery fills the screen', async ({
  page,
}) => {
  await offline(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/explore?landmark=davis-islands-coliseum')
  const legend = page.locator('.legend')
  const handle = page.getByRole('button', { name: 'Show more of the record' })
  await expect(handle).toHaveAttribute('aria-expanded', 'false')
  const low = (await legend.boundingBox())!.height
  await handle.click()
  await expect(page.getByRole('button', { name: 'Map: show less of the record' })).toHaveAttribute(
    'aria-expanded',
    'true',
  )
  await expect.poll(async () => (await legend.boundingBox())!.height).toBeGreaterThan(low * 1.5)
  // The close control is a full-size target.
  const close = (await page.getByRole('button', { name: 'Close landmark story' }).boundingBox())!
  expect(close.width).toBeGreaterThanOrEqual(44)
  expect(close.height).toBeGreaterThanOrEqual(44)
  await page.locator('.pcLead [data-photo-open]').click()
  const gallery = (await page.locator('dialog.photoViewer').boundingBox())!
  expect(gallery.width).toBe(390)
  expect(gallery.height).toBe(844)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Map: show less of the record' }).click()
  await expect.poll(async () => (await legend.boundingBox())!.height).toBeLessThan(low * 1.2)
})

test('without WebGL the story and its photographs stay readable', async ({ page }) => {
  await offline(page)
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...rest: unknown[]
    ) {
      return /webgl/.test(type)
        ? null
        : (get as (...a: unknown[]) => unknown).call(this, type, ...rest)
    } as typeof get
  })
  await page.goto('/explore?landmark=davis-islands-coliseum')
  const drawer = page.locator('[data-landmark-drawer="davis-islands-coliseum"]')
  await expect(
    drawer.getByRole('heading', { name: 'Davis Islands Coliseum', level: 2 }),
  ).toBeVisible()
  await expect(drawer.locator('.pcCaption')).not.toBeEmpty()
  await drawer.getByRole('button', { name: 'View all 28 photographs' }).click()
  await expect(page.locator('dialog.photoViewer')).toBeVisible()
})

for (const [name, viewport, deviceScaleFactor] of [
  ['phone', { width: 390, height: 844 }, 3],
  ['desktop', { width: 1440, height: 900 }, 2],
] as const)
  test.describe(name, () => {
    test.use({ viewport, deviceScaleFactor })
    test('a photograph that Wikimedia sends narrower than 1,200 still fills its frame', async ({ page }) => {
      // Stand-ins of the width each address names: the Yacht Club's photograph comes at 500 and at 960.
      await page.route(archives, (route) => {
        const width = /\/(\d+)px-/.exec(route.request().url())?.[1] ?? 1200
        return route.fulfill({
          contentType: 'image/svg+xml',
          body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${width}"/>`,
        })
      })
      await page.goto('/explore?landmark=davis-island-yacht-club')
      const frame = page.locator('[data-landmark-drawer="davis-island-yacht-club"] .pcLead .pcFrame')
      const picture = frame.locator('img')
      await expect(frame).not.toHaveClass(/pending/)
      expect(await picture.evaluate((img: HTMLImageElement) => img.currentSrc)).toContain('/960px-')
      const [held, shown] = await Promise.all([frame, picture].map((l) => l.boundingBox()))
      expect(held!.width - shown!.width).toBeLessThan(2)
    })
  })
