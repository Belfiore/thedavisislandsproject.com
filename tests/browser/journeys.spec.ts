import { test, expect } from '@playwright/test'
test('find a known address, restore a historical link and inspect the place record', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  const lookup = page.getByRole('searchbox')
  await lookup.fill('No such place')
  await expect(page.getByText(/No matches/)).toBeVisible()
  await lookup.fill('154 Columbia Dr')
  await page
    .getByRole('dialog')
    .getByRole('link', { name: /Roy Jenkins/ })
    .click()
  await expect(page.getByRole('heading', { name: 'Roy Jenkins Pool' })).toBeVisible()
  await page.getByRole('button', { name: '1930' }).click()
  await expect(page).toHaveURL(/year=1930/)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Davis Islands Swimming Pool' })).toBeVisible()
  await page.getByRole('link', { name: 'Full place record' }).click()
  await expect(page.getByText(/Renamed in memory/)).toBeVisible()
  await page.getByRole('link', { name: /Upstairs for a swim/ }).click()
  await page.getByRole('link', { name: /Open 1930/ }).click()
  await expect(page.getByRole('button', { name: '1930' })).toHaveAttribute('aria-pressed', 'true')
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
    if (await page.getByText('Mapped footprint').isVisible()) break
  }
  await expect(page.getByText('Mapped footprint')).toBeVisible()
  await expect(page).toHaveURL(/building=/)
})
test('Village distinguishes historical addresses and unknown future activity', async ({ page }) => {
  await page.goto('/village')
  const legend = page.locator('.legend')
  await expect(legend.getByText('Davis Islands Pharmacy')).toBeVisible()
  await legend.getByRole('button', { name: 'Past' }).click()
  await expect(legend.getByText('232 East Davis Boulevard')).toBeVisible()
  await expect(legend.getByText('Davis Islands Pharmacy')).toHaveCount(0)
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
  await expect(page.getByRole('heading', { name: 'Key dates' })).toBeVisible()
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
