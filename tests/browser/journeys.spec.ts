import { test, expect } from '@playwright/test'
test('find a known address, restore a historical link and inspect the place record', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  const lookup = page.getByRole('searchbox')
  await lookup.fill('No such place')
  await expect(page.getByText(/No matches/)).toBeVisible()
  await lookup.fill('238 East Davis')
  await page
    .getByRole('dialog')
    .getByRole('link', { name: /Bay Isle Commercial Building/ })
    .click()
  await expect(page.getByRole('heading', { name: 'Bay Isle Commercial Building' })).toBeVisible()
  await page.getByRole('button', { name: '1952' }).click()
  await expect(page).toHaveURL(/year=1952/)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Bay Isle Commercial Building' })).toBeVisible()
  await page.getByRole('link', { name: 'Full place record' }).click()
  await expect(page.getByText(/Martin L. Hampton/)).toBeVisible()
  await page.getByRole('link', { name: /The storefronts of East Davis/ }).click()
  await page.getByRole('link', { name: /Open 1952/ }).click()
  await expect(page.getByRole('button', { name: '1952' })).toHaveAttribute('aria-pressed', 'true')
})
test('orbit, zoom and select from the live WebGL scene', async ({ page }) => {
  await page.goto('/explore')
  const stage = page.locator('canvas')
  const airport = page.locator('[data-place="P003"]')
  await expect(airport).toBeVisible()
  const before = await airport.boundingBox()
  await page.getByRole('button', { name: 'Rotate right' }).click()
  await expect
    .poll(async () => Math.abs((await airport.boundingBox())!.x - before!.x))
    .toBeGreaterThan(12)
  await page.getByRole('button', { name: 'Reset view' }).click()
  await airport.click()
  await expect(page.getByRole('heading', { name: /Knight Airport/ })).toBeVisible()
  await page.getByRole('button', { name: 'Close details' }).click()
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(stage).toBeVisible()
  await page.goto('/village')
  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible()
  const box = (await stage.boundingBox())!
  const chosen = page.getByText(/Mapped footprint|Measured building|Surveyed outline|Village building/)
  // Sample a short transect across the mapped Village blocks.
  for (const [x, y] of [
    [0.61, 0.62],
    [0.67, 0.48],
    [0.72, 0.57],
    [0.58, 0.67],
    [0.43, 0.63],
    [0.3, 0.53],
    [0.75, 0.46],
    [0.38, 0.51],
  ]) {
    await stage.click({ position: { x: x * box.width, y: y * box.height } })
    // The record opens a moment after the click, and its panel narrows the map, so the next
    // point of the transect is tried only once this one is known to have chosen nothing.
    const opened = await chosen.waitFor({ timeout: 1500 }).then(
      () => true,
      () => false,
    )
    if (opened) break
  }
  await expect(chosen).toBeVisible()
  await expect(page).toHaveURL(/building=/)
})
test('Village distinguishes historical addresses and unknown future activity', async ({ page }) => {
  await page.goto('/village')
  const legend = page.locator('.legend')
  await expect(legend.getByText(/A sighting does not establish continuous operation/)).toBeVisible()
  await legend.getByRole('button', { name: 'Past' }).click()
  await expect(legend.getByText('Davis Island Super Market').first()).toBeVisible()
  await expect(legend.getByText(/February 28, 1952/).first()).toBeVisible()
  await legend.getByLabel('Observation year').selectOption('1927')
  await expect(legend.getByRole('heading', { name: 'Davis Islands Garage' })).toBeVisible()
  // The businesses on record in 1927. A building's own title, such as Davis Islands Pharmacy, stays on its row.
  const snapshot = legend.locator('.villageSnapshot')
  await expect(snapshot.getByText('Davis Island Super Market')).toHaveCount(0)
  await expect(snapshot.getByText('Davis Islands Pharmacy')).toHaveCount(0)
  await expect(legend.locator('.rowNow', { hasText: 'Davis Islands Pharmacy' })).toHaveCount(0)
  await legend.getByRole('button', { name: 'Future' }).click()
  await expect(legend.getByText(/No upcoming openings/)).toBeVisible()
  await page.goBack()
  await expect(legend.getByRole('button', { name: 'Past' })).toHaveAttribute('aria-pressed', 'true')
})
test('failed dataset leaves an accessible directory', async ({ page }) => {
  await page.route('**/atlas.json', (r) => r.abort())
  await page.goto('/explore')
  await page.getByRole('link', { name: 'Browse the directory' }).click()
  await page.getByRole('searchbox').fill('pool')
  await page.getByRole('link', { name: /Roy Jenkins/ }).click()
  await expect(page.getByRole('heading', { name: 'Research record' })).toBeVisible()
})
test('mobile navigation and reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('link', { name: 'Explore', exact: true }).click()
  await page.locator('[data-place="P001"]').click()
  await expect(page.getByRole('heading', { name: 'Roy Jenkins Pool' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Today' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toEqual(390)
})

test('changing periods replaces modern details with the historical evidence and its accuracy', async ({
  page,
}) => {
  await page.goto('/explore?place=roy-jenkins-pool&year=2026')
  await expect(page.getByText(/Architecture and deck details are illustrative/)).toBeVisible()
  await page.getByRole('button', { name: '1927', exact: true }).click()
  await expect(page.locator('.panel')).toHaveCount(0)
  const key = page.locator('.historicNote')
  await expect(key).toContainText('Approximate')
  await expect(key).toContainText('11.5 m RMS')
  await expect(key).toContainText('Preview only')
  await expect(key.locator('[data-source-id="src-0023"]')).toHaveAttribute('href', /^https:/)
  await page.getByRole('button', { name: '1879', exact: true }).click()
  await expect(key).toContainText('40 m')
  await expect(page.getByRole('heading', { name: 'Depot Key' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Grassy Island' })).toBeVisible()
  await page.getByRole('button', { name: '1921', exact: true }).click()
  await expect(key).toContainText('50 m')
  await expect(page.locator('.periodRecord')).toContainText('unnamed on the map')
})
test('hotel accounts, the conflicting caption and dates stay readable without a map', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/stories/two-hotel-sites')
  const note = page.locator('.passage').nth(1)
  await note.locator('summary').click()
  const comparison = note.locator('[data-conflict-id="cfl-0011"]')
  await expect(comparison).toBeVisible()
  await expect(comparison).toContainText('bld-0007')
  await expect(comparison).toContainText('bld-0014')
  await expect(comparison).toContainText('National Register · 1989')
  await expect(comparison).toContainText('July 7, 1928')
  await expect(comparison).toContainText('July 10, 1928')
  await expect(comparison.locator('[data-claim-id="clm-0074"] .evidenceLabel')).toHaveText(
    'Unverified',
  )
  await page.getByRole('link', { name: 'Browse dated business records' }).click()
  await expect(page.locator('article.businessRecord')).toHaveCount(5)
  await expect(page.locator('.unitRow')).toHaveCount(2)
  await expect(page.locator('#occ-0002')).toContainText('Date unknown')
  await expect(page.locator('#occ-0004')).toContainText('115 Davis Boulevard')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('business search goes to the matching occupancy, including businesses without map pins', async ({
  page,
}) => {
  await page.goto('/village')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('searchbox').fill('Stone & Webster')
  await expect(dialog.getByRole('link', { name: /Stone & Webster/ })).toContainText('Unverified')
  await dialog.getByRole('searchbox').fill('Palmerin')
  await dialog.getByRole('link', { name: /Palmerin Hotel/ }).click()
  await expect(page).toHaveURL(/village\/records#occ-0003$/)
  await expect(page.locator('#occ-0003')).toBeInViewport()
  await expect(page.locator('#occ-0003 [data-claim-id="clm-0103"]')).toContainText(
    'September 22, 1936',
  )
})
