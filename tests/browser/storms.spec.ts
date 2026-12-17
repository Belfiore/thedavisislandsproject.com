import { test, expect } from '@playwright/test'

test('the storms page reads from the nav and the home page', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'See the storm record' }).click()
  await expect(page).toHaveURL(/\/storms$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('When the bay came in')
  await expect(
    page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Storms' }),
  ).toHaveAttribute('aria-current', 'page')
  // Each headline figure says how it is known.
  const stats = page.locator('.statRow li')
  await expect(stats).toHaveCount(4)
  await expect(stats.nth(0)).toContainText('8.05 ft')
  await expect(stats.nth(0).locator('.layerTag')).toHaveText('Measured')
  await expect(stats.nth(1).locator('.layerTag')).toHaveText('Modeled')
  await expect(stats.nth(2)).toContainText('936')
  await expect(stats.nth(3)).toContainText('185')
})

test('a storm can be picked on the strip and stepped through', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/storms')
  const detail = page.locator('.stormDetail')
  await expect(detail.getByRole('heading', { level: 3 })).toHaveText('Helene 2024')
  await expect(detail).toContainText('107 nm (123 mi) west of the island')
  await expect(detail).toContainText('Sep 26, 7:15 p.m. EDT')
  await page.getByRole('button', { name: /^Irma 2017/ }).click()
  await expect(detail.getByRole('heading', { level: 3 })).toHaveText('Irma 2017')
  await expect(detail).toContainText('18 nm (21 mi) east of the island')
  await detail.getByRole('button', { name: 'Later storm' }).click()
  await expect(detail.getByRole('heading', { level: 3 })).toHaveText('Eta 2020')
  // The storm with no best track says so.
  await page.getByRole('button', { name: /March 1993 extratropical storm/ }).click()
  await expect(detail).toContainText('No best track: not a tropical cyclone')
  await page.getByRole('button', { name: 'Within 150 nm' }).click()
  await expect(page.getByRole('button', { name: 'Within 150 nm' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  // Every source link on the page points at an entry in the sources section.
  for (const href of await page
    .locator('.cite a')
    .evaluateAll((a) => a.map((x) => x.getAttribute('href')))) {
    await expect(page.locator(href!)).toHaveCount(1)
  }
  expect(errors).toEqual([])
})

test('the gauge chart switches storms and reads hours by keyboard', async ({ page }) => {
  await page.goto('/storms')
  const gauges = page.locator('.gauges')
  await expect(gauges.locator('.peakLabel')).toHaveText('Peak 8.05 ft')
  const chart = gauges.getByRole('img', { name: /Hourly water level at East Bay during Helene/ })
  await chart.focus()
  await chart.press('End')
  await expect(gauges.locator('.chartTip')).toContainText('East Bay, Sep 29')
  await gauges.getByRole('button', { name: 'Milton' }).click()
  await expect(gauges.locator('.peakLabel')).toHaveText('Lowest −4.78 ft')
  await gauges.getByLabel('Gauge').selectOption({ label: 'Old Port Tampa' })
  await expect(gauges.getByRole('img', { name: /Old Port Tampa during Milton/ })).toBeVisible()
})

test('the flood explorer shades the island from the raster', async ({ page }) => {
  await page.goto('/storms')
  const explorer = page.locator('.floodExplorer')
  const canvas = explorer.locator('canvas')
  // Helene's peak at East Bay: the canvas counts the same cells the compiler did.
  await expect(canvas).toHaveAttribute('data-reached', /^\d+$/)
  const atPeak = Number(await canvas.getAttribute('data-reached'))
  await expect(explorer.locator('.readout .figure')).toHaveText('98%')
  await explorer.getByRole('button', { name: /Idalia 2023/ }).click()
  await expect(explorer.locator('output')).toHaveText('5.42 ft')
  await expect(explorer.locator('.readout .figure')).toHaveText('19%')
  await expect(canvas).not.toHaveAttribute('data-reached', String(atPeak))
  const atIdalia = Number(await canvas.getAttribute('data-reached'))
  expect(atIdalia).toBeLessThan(atPeak * 0.25)
  const slider = explorer.getByRole('slider', { name: 'Bay water level, feet NAVD88' })
  await slider.fill('3')
  await expect(explorer.locator('.readout .figure')).toHaveText('1%')
  // The modeled label from ANIMATION_SPEC is on screen.
  await expect(explorer).toContainText(
    'Modeled from tide gauge and 2025 lidar. Real water entered through low seawalls and drains',
  )
  await explorer.getByRole('button', { name: 'Play Helene’s night at East Bay' }).click()
  await expect(explorer.locator('.clock')).toContainText('EDT')
  await expect(explorer.locator('.clock')).toContainText('Sep 27', { timeout: 20000 })
})

test('the claims ladder and the rebuild charts carry their numbers', async ({ page }) => {
  await page.goto('/storms')
  const ladder = page.locator('.ladder').first()
  await expect(ladder.locator('tbody tr')).toHaveCount(5)
  await expect(ladder.locator('tr.lead')).toContainText('$130.7 million')
  await expect(page.locator('.ladder').nth(1).locator('tr.total')).toContainText('1,639')
  const rebuild = page.locator('#rebuild')
  await expect(rebuild.locator('.value')).toHaveText(['41', '129', '35'])
  await expect(rebuild.locator('.endLabel')).toHaveText(['185 demolition', '100 new house'])
  const byYear = rebuild.getByRole('img', { name: /full-demolition permit, by year/ })
  await byYear.focus()
  await byYear.press('End')
  await expect(rebuild.locator('.chartTip')).toContainText('partial year to 2026-12-16')
})

test('the storms page fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/storms')
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
  await expect(page.locator('.canvasFrame')).toBeVisible()
  const box = await page.locator('.canvasFrame').boundingBox()
  expect(box!.height).toBeLessThan(844 * 0.5)
})
