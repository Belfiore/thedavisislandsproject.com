import { test, expect } from '@playwright/test'
import { toRecord } from './timeline'

// The photographs come from the archives themselves. Nothing here looks at them, and a page counts as open only once
// they have arrived, so an archive that is slow to answer must not fail the test.
test.beforeEach(({ page }) =>
  page.route(/digitalcollections\.hcplc\.org|wikimedia\.org|digitalcommons\.usf\.edu|archive\.org|loc\.gov/, (r) => r.abort()),
)

test('the houses page is in the nav and keeps the three tiers apart', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'DPD Houses' }).click()
  await expect(page).toHaveURL(/\/houses$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('DPD Houses')
  await expect(page.getByRole('link', { name: 'Explore on the 3D map' })).toHaveAttribute(
    'href',
    '/explore?layer=houses',
  )
  // Only the six documented houses are called D. P. Davis houses.
  await expect(page.locator('.houseCard')).toHaveCount(20)
  await expect(page.locator('.houseCard.tier1')).toHaveCount(6)
  await expect(page.locator('.houseCard .tierBadge', { hasText: /^D\. P\. Davis house$/ })).toHaveCount(6)
  // The 32 unverified houses stay out of the collection and keep their own label.
  const frontier = page.locator('#frontier')
  await expect(frontier).toContainText('32 possible Davis-era houses')
  await expect(frontier.locator('tbody tr')).toHaveCount(32)
  // Every source link on the page points at an entry in the sources section.
  for (const href of await page
    .locator('.houseCite a')
    .evaluateAll((a) => a.map((x) => x.getAttribute('href')))) {
    await expect(page.locator(href!)).toHaveCount(1)
  }
  expect(errors).toEqual([])
})

test('the collection filters by pill and keeps the choice in the address', async ({ page }) => {
  await page.goto('/houses')
  const filters = page.getByRole('group', { name: 'Filter the documented houses' })
  await filters.getByRole('group', { name: 'Today' }).getByRole('button', { name: 'Demolished' }).click()
  await expect(page).toHaveURL(/status=demolished/)
  await expect(page.locator('.houseCard')).toHaveCount(7)
  await filters.getByRole('group', { name: 'Evidence' }).getByRole('button', { name: 'D. P. Davis houses' }).click()
  await expect(page).toHaveURL(/tier=davis/)
  await expect(page.locator('.houseCard')).toHaveCount(2)
  await expect(page.locator('.collectionCount')).toContainText('2 of 20 documented houses')
  // A shared address opens on the same view.
  await page.goto('/houses?tier=nrhp&status=standing')
  await expect(page.locator('.houseCard')).toHaveCount(9)
})

test('a demolished dossier states the loss and flies to the map', async ({ page }) => {
  await page.goto('/houses/116-w-davis-blvd')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('116 W Davis Blvd')
  await expect(page.locator('.statusPill').first()).toContainText('Demolished 2025')
  await expect(page.locator('main')).toContainText('BDE-25-0444493')
  await expect(page.locator('main')).toContainText('$40,000')
  await expect(page.locator('main')).toContainText('Franklin O. Adams, Jr.')
  await expect(page.locator('.nearbyList a')).toHaveCount(3)
  await page.getByRole('link', { name: 'Fly to house on 3D map' }).click()
  await expect(page).toHaveURL(/\/explore\?layer=houses&house=116-w-davis-blvd/)
  const drawer = page.locator('.houseDrawer')
  await expect(drawer).toContainText('116 W Davis Blvd')
  await expect(drawer).toContainText('Demolished 2025')
  await expect(drawer.getByRole('link', { name: /Read house dossier/ })).toHaveAttribute(
    'href',
    '/houses/116-w-davis-blvd',
  )
})

test('an unverified house is never called a D. P. Davis house', async ({ page }) => {
  await page.goto('/houses/174-baltic-cir')
  await expect(page.locator('.tierBadge').first()).toHaveText(
    'Davis-era house (builder not yet verified)',
  )
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('174 Baltic Cir')
  await expect(page).not.toHaveTitle(/D\. P\. Davis house/)
})

test('the map layer follows the year and hides unverified houses by default', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/explore?layer=houses')
  await expect(page.getByRole('switch', { name: /D\.P\. Davis and Davis-era houses/ })).toBeChecked()
  const pins = page.locator('.stage [data-house]')
  await expect(pins).toHaveCount(20)
  await expect(page.locator('.stage [data-house].tier3')).toHaveCount(0)
  // The houses are drawn over the landmarks, not in their place.
  await expect(page.locator('[data-lm-pin]').first()).toBeAttached()
  // At the end of 1926 nothing documented has been lost; by today seven are ghosts.
  await toRecord(page, '1926')
  await expect(page).toHaveURL(/year=1926/)
  await expect(page.locator('.stage [data-house][class*="demolished"]')).toHaveCount(0)
  await toRecord(page, 'Today')
  await expect(page.locator('.stage [data-house][class*="demolished"]')).toHaveCount(7)
  // The unverified tier has its own switch.
  const unverified = page.getByRole('checkbox', { name: /builder is not yet verified/ })
  await unverified.click()
  await expect(unverified).toBeChecked()
  await expect(page).toHaveURL(/tier3=1/)
  await expect(page.locator('.stage [data-house].tier3')).toHaveCount(32)
  // A pin opens the preview drawer and the address keeps the house.
  await page.locator('.stage [data-house="36-aegean-ave"]').dispatchEvent('click')
  await expect(page).toHaveURL(/house=36-aegean-ave/)
  await expect(page.locator('.houseDrawer')).toContainText('36 Aegean Ave')
  expect(errors).toEqual([])
})
