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
  await expect(drawer.locator('[data-otp-id="otp-04"]')).toContainText('Boats in the Mirasol Hotel Yacht Basin')
  await expect(drawer.locator('[data-otp-id="otp-22"]')).toContainText('Mirasol Hotel')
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
  await expect(page.locator('[data-otp-id="otp-29"]')).toBeVisible()
  await page.goto('/explore')
  for (const slug of [
    'f-4c-phantom-crash-1966',
    'tampa-police-helicopter-crash-1971',
    'c-17-wrong-airport-landing-2012',
    'coliseum-fire-1967',
  ])
    await expect(page.locator(`[data-event-pin="${slug}"]`)).toBeVisible()
  await page.goto('/stories/f-4c-phantom-crash')
  await expect(page.getByRole('heading', { name: 'The morning a Phantom came down on Geneva Place' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'See the crash site on the map' })).toHaveAttribute(
    'href',
    '/explore?place=f-4c-phantom-crash-1966',
  )
  await expect(page.locator('img[src*="squarespace"], img[src*="oldtampaphotos"]')).toHaveCount(0)
  await expect(page.locator('.crashPhotos img')).toHaveCount(3)
})
