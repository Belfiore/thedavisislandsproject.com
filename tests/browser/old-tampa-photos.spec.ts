import { test, expect, type Page } from '@playwright/test'

const offline = (page: Page) =>
  page.route(/digitalcollections\.hcplc\.org|wikimedia\.org|digitalcommons\.usf\.edu|oldtampaphotos\.com/, (route) =>
    route.abort(),
  )

test('clicking the Mirasol shows the yacht-basin photograph link', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?landmark=hotel-mirasol')
  const drawer = page.locator('[data-landmark-drawer="hotel-mirasol"]')
  await expect(drawer).toBeVisible()
  // Link-only photographs are cards in the record that open the original at Old Tampa Photos.
  await expect(drawer.locator('[data-external="otp-04"]')).toContainText('Boats in the Mirasol Hotel Yacht Basin')
  await expect(drawer.locator('[data-external="otp-22"]')).toContainText('Mirasol Hotel')
  await expect(drawer.locator('img[src*="oldtampaphotos"], img[src*="squarespace"]')).toHaveCount(0)
})

test('the pharmacy and tennis club pages list their Old Tampa Photos entries', async ({ page }) => {
  await page.goto('/places/davis-islands-pharmacy')
  await expect(page.locator('[data-otp-id="otp-14"]')).toContainText('Davis Islands Pharmacy circa 1972')
  await page.goto('/places/sandra-w-freedman-tennis-complex')
  await expect(page.locator('[data-otp-id="otp-15"]')).toContainText('Davis Islands Tennis Club')
})

test('Events is a Places category and the crash pages open on the map', async ({ page }) => {
  await page.goto('/places')
  await page.getByRole('button', { name: /Events/ }).click()
  await expect(page).toHaveURL(/category=events/)
  await expect(page.locator('[data-place-row="tampa-police-helicopter-crash-1971"]')).toBeVisible()
  await expect(page.locator('[data-place-row="f-4c-phantom-crash-1966"]')).toBeVisible()
  await page.goto('/explore?place=tampa-police-helicopter-crash-1971')
  await expect(page.getByRole('heading', { name: 'Tampa Police Department helicopter crash' })).toBeVisible()
  await expect(page.locator('[data-external="otp-29"]')).toBeVisible()
  await page.goto('/explore')
  for (const slug of [
    'f-4c-phantom-crash-1966',
    'tampa-police-helicopter-crash-1971',
    'c-17-wrong-airport-landing-2012',
    'coliseum-fire-1967',
  ])
    await expect(page.locator(`[data-event-pin="${slug}"]`)).toBeVisible()
  await page.goto('/stories/f-4c-phantom-crash')
  await expect(page.getByRole('heading', { name: 'The 1966 F-4C fighter jet crash on Geneva Place' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'See the crash site on the map' })).toHaveAttribute(
    'href',
    '/explore?place=f-4c-phantom-crash-1966',
  )
  await expect(page.locator('img[src*="squarespace"], img[src*="oldtampaphotos"]')).toHaveCount(0)
  await expect(page.locator('.crashPhotos img')).toHaveCount(3)
})

test('an event pin names itself on hover and stays a diamond', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?year=1971')
  // Three had happened by the end of 1971; the 2012 landing waits for its year.
  await expect(page.locator('[data-event-pin]')).toHaveCount(3)
  const pin = page.locator('[data-event-pin="f-4c-phantom-crash-1966"]')
  await expect(pin).toBeVisible()
  await expect(pin).toHaveAttribute('data-ground', 'land')
  await pin.hover()
  await expect(pin).toHaveAttribute('data-hovered', '1')
  const label = pin.locator('.lmPinLabel')
  await expect(label).toBeVisible()
  await expect(label).toHaveText('F-4C Phantom II crash on Davis Islands · 1966')
  // Grown on hover, still turned 45 degrees: matrix(a, b, ...) with b = a for a square turned on its corner.
  await expect
    .poll(async () => {
      const m = (await pin.locator('i').evaluate((el) => getComputedStyle(el).transform)).match(/matrix\(([^,]+), ([^,]+)/)
      return m ? Math.abs(Number(m[1]) - Number(m[2])) < 0.01 && Number(m[2]) > 0.8 : false
    })
    .toBe(true)
  await page.mouse.move(5, 5)
  await expect(pin).toHaveAttribute('data-hovered', '0')
})

test('events are a filter of the map directory, and an event opens in its own year', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?year=1971')
  const directory = page.locator('.lmDirectory.panel-variant')
  await expect(directory.locator('[data-event-row]')).toHaveCount(4)
  const chip = directory.getByRole('button', { name: 'Events', exact: true })
  await chip.scrollIntoViewIfNeeded()
  const before = (await chip.boundingBox())!.y
  await chip.click()
  await expect(chip).toHaveAttribute('aria-pressed', 'true')
  // The switches above say the pins are filtered without moving the chips under the pointer.
  await expect(page.locator('.mapLayers [data-layer="pins"] .layerBadge')).toContainText('Filtered')
  await expect(page.locator('.mapLayers [data-layer="events"] .layerBadge')).toContainText('Filtered')
  expect(Math.abs((await chip.boundingBox())!.y - before)).toBeLessThan(0.5)
  await expect(directory.locator('[data-landmark-row]')).toHaveCount(0)
  await expect(directory.locator('[data-event-row]')).toHaveCount(4)
  await expect(directory).toContainText('4 of 120 places · 3 on the map in 1971')
  await expect(page.locator('[data-lm-pin][data-match="1"]')).toHaveCount(0)
  await expect(page.locator('[data-event-pin][data-match="1"]')).toHaveCount(3)
  await directory.getByRole('searchbox', { name: 'Search every place and event' }).fill('helicopter')
  await expect(directory.locator('[data-event-row]')).toHaveCount(1)
  await directory.locator('[data-event-row="tampa-police-helicopter-crash-1971"]').click()
  await expect(page).toHaveURL(/place=tampa-police-helicopter-crash-1971/)
  await expect(page).toHaveURL(/year=1971/)
  await expect(page.getByRole('heading', { name: 'Tampa Police Department helicopter crash' })).toBeVisible()
  await expect(page.locator('[data-event-pin="tampa-police-helicopter-crash-1971"]')).toHaveAttribute('data-active', '1')
  // Clicking a pin in an earlier year than today opens it there too.
  await page.goto('/explore?year=1969')
  await page.locator('[data-event-pin="coliseum-fire-1967"]').click()
  await expect(page).toHaveURL(/place=coliseum-fire-1967/)
  await expect(page).toHaveURL(/year=1969/)
  await expect(page.getByRole('heading', { name: 'Davis Islands Coliseum fire' })).toBeVisible()
})

test('an event’s photographs keep the library’s date beside ours, and a loose date is not made exact', async ({ page }) => {
  await page.route(/usf\.edu|bepress|hcplc|wikimedia/, (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"/>' }),
  )
  await page.goto('/explore?place=coliseum-fire-1967')
  // The landmark's own photographs come after the event's, fetched with its story.
  await expect(page.getByText('These photographs show Davis Islands Coliseum, where it happened.')).toBeVisible()
  await page.locator('.pcLead [data-photo-open]').first().click()
  const viewer = page.locator('dialog.photoViewer')
  await expect(async () => {
    await page.keyboard.press('ArrowRight')
    await expect(viewer).toContainText('Women Bowlers, Coliseum Lanes', { timeout: 100 })
  }).toPass()
  await expect(viewer.locator('.pvDate')).toHaveText(/^Before June 1965 · Davis Islands Coliseum\. The library has 1970\./)
  await page.goto('/explore?landmark=davis-islands-bridges&year=1968')
  await expect(page.locator('.pcYearNote')).toHaveText('Photographed about 1966. The map is set to 1968.')
})
