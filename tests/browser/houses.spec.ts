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
  // The 32 other houses of the same years stay out of the collection and are not called Davis houses.
  const others = page.locator('#others')
  await expect(others).toContainText('32 more houses from the same years')
  await expect(others).toContainText('They are not counted as D. P. Davis houses.')
  await expect(others.locator('tbody tr')).toHaveCount(32)
  // The sources wait behind a click.
  const sources = page.locator('.viewSources')
  await expect(sources.locator('.sourceList')).toBeHidden()
  await sources.locator('summary').click()
  await expect(sources.locator('.sourceList a').first()).toBeVisible()
  await expect(page.locator('main')).not.toContainText(/unconfirmed|not yet verified|unverified/i)
  expect(errors).toEqual([])
})

test('the collection filters by pill and keeps the choice in the address', async ({ page }) => {
  await page.goto('/houses')
  const filters = page.getByRole('group', { name: 'Filter the houses' })
  await filters.getByRole('group', { name: 'Today' }).getByRole('button', { name: 'Demolished' }).click()
  await expect(page).toHaveURL(/status=demolished/)
  await expect(page.locator('.houseCard')).toHaveCount(7)
  await filters.getByRole('group', { name: 'Houses' }).getByRole('button', { name: 'D. P. Davis houses' }).click()
  await expect(page).toHaveURL(/tier=davis/)
  await expect(page.locator('.houseCard')).toHaveCount(2)
  await expect(page.locator('.collectionCount')).toContainText('2 of 20 houses')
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
  await page.getByRole('link', { name: /on the 3D map/ }).click()
  await expect(page).toHaveURL(/\/explore\?layer=houses&house=116-w-davis-blvd/)
  const drawer = page.locator('.houseDrawer')
  await expect(drawer).toContainText('116 W Davis Blvd')
  await expect(drawer).toContainText('Demolished 2025')
  await expect(drawer.getByRole('link', { name: /More about this house/ })).toHaveAttribute(
    'href',
    '/houses/116-w-davis-blvd',
  )
})

test('a house outside the list is never called a D. P. Davis house', async ({ page }) => {
  await page.goto('/houses/174-baltic-cir')
  await expect(page.locator('.tierBadge').first()).toHaveText('Davis-era house')
  await expect(page.locator('main')).toContainText('It is not counted as a D. P. Davis house.')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('174 Baltic Cir')
  await expect(page).not.toHaveTitle(/D\. P\. Davis house/)
})

test('the map layer follows the year and hides the other houses of the time by default', async ({ page }) => {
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
  // The other houses of the time have their own switch.
  const unverified = page.getByRole('checkbox', { name: /32 more houses from the same years/ })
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
