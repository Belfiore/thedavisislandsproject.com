import { test, expect } from '@playwright/test'

test('the storms page reads from the nav and the home page', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'See the storms' }).click()
  await expect(page).toHaveURL(/\/storms$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('When the bay came in')
  await expect(
    page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Storms' }),
  ).toHaveAttribute('aria-current', 'page')
  // The headline figures are two sentences, and the one that is an estimate says so.
  const facts = page.locator('.boldFacts p')
  await expect(facts).toHaveCount(2)
  await expect(facts.nth(0)).toContainText('7.2 feet above a normal high tide')
  await expect(facts.nth(0)).toContainText('an estimated 97% of the island')
  await expect(facts.nth(1)).toContainText('185 lots')
  // Every link in the contents reaches a section.
  for (const href of await page
    .locator('.stormsToc a')
    .evaluateAll((a) => a.map((x) => x.getAttribute('href')))) {
    await expect(page.locator(href!)).toHaveCount(1)
  }
})

test('sources stay closed until a reader opens them', async ({ page }) => {
  await page.goto('/storms')
  const toggles = page.locator('.storms .viewSources')
  expect(await toggles.count()).toBeGreaterThanOrEqual(7)
  await expect(page.locator('.storms .viewSources[open]')).toHaveCount(0)
  // The last one holds the notes on the numbers and every source the page cites.
  const all = page.locator('#sources')
  const listed = await all
    .locator('[data-source-id]')
    .evaluateAll((li) => li.map((x) => x.getAttribute('data-source-id')))
  const cited = await toggles
    .locator('[data-source-id]')
    .evaluateAll((li) => li.map((x) => x.getAttribute('data-source-id')))
  expect(listed.length).toBeGreaterThan(20)
  expect(new Set(listed).size).toBe(listed.length)
  for (const id of cited) expect(listed).toContain(id)
  await all.locator('summary').click()
  await expect(all).toContainText('8.05 ft NAVD88')
  await expect(all).toContainText('The flood figures are estimates')
})

test('a storm can be picked on the strip and stepped through', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/storms')
  const detail = page.locator('.stormDetail')
  await expect(detail.getByRole('heading', { level: 3 })).toHaveText('Helene 2024')
  await expect(detail).toContainText('123 miles west of the island')
  await expect(detail).toContainText('Sep 26, 7:15 p.m. EDT')
  await page.getByRole('button', { name: /^Irma 2017/ }).click()
  await expect(detail.getByRole('heading', { level: 3 })).toHaveText('Irma 2017')
  await expect(detail).toContainText('21 miles east of the island')
  await detail.getByRole('button', { name: 'Later storm' }).click()
  await expect(detail.getByRole('heading', { level: 3 })).toHaveText('Eta 2020')
  // The storm with no hurricane track says so.
  await page.getByRole('button', { name: /March 1993 extratropical storm/ }).click()
  await expect(detail).toContainText('No hurricane track')
  await page.getByRole('button', { name: 'Within 175 miles' }).click()
  await expect(page.getByRole('button', { name: 'Within 175 miles' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  // Each storm names its own sources.
  await detail.locator('.viewSources summary').click()
  await expect(detail.locator('.sourceList li').first()).toBeVisible()
  expect(errors).toEqual([])
})

test('the gauge chart switches storms and reads hours by keyboard', async ({ page }) => {
  await page.goto('/storms')
  const gauges = page.locator('.gauges')
  await expect(gauges.locator('.peakLabel')).toHaveText('Peak 7.2 ft')
  const chart = gauges.getByRole('img', { name: /Hourly water level at East Bay during Helene/ })
  await chart.focus()
  await chart.press('End')
  await expect(gauges.locator('.chartTip')).toContainText('East Bay, Sep 29')
  await gauges.getByRole('button', { name: 'Milton' }).click()
  await expect(gauges.locator('.peakLabel')).toHaveText('Lowest −5.6 ft')
  // The island's ground is drawn against the gauge beside it, and no other.
  await expect(gauges.locator('.groundBand')).toHaveCount(1)
  await gauges.getByLabel('Gauge').selectOption({ label: 'Old Port Tampa' })
  await expect(gauges.locator('.groundBand')).toHaveCount(0)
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
  await expect(explorer.locator('output')).toHaveText('4.6 ft')
  await expect(explorer.locator('.readout .figure')).toHaveText('19%')
  await expect(canvas).not.toHaveAttribute('data-reached', String(atPeak))
  const atIdalia = Number(await canvas.getAttribute('data-reached'))
  expect(atIdalia).toBeLessThan(atPeak * 0.25)
  const slider = explorer.getByRole('slider', {
    name: 'Water level, feet above a normal high tide',
  })
  await slider.fill('3')
  await expect(explorer.locator('.readout .figure')).toHaveText('1%')
  // The map says it is an estimate, and what it leaves out.
  await expect(explorer).toContainText(
    'This is an estimate, from the tide gauge and a 2025 survey of the ground. Real water came in through low seawalls and storm drains',
  )
  await explorer.getByRole('button', { name: 'Play the night of Helene' }).click()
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
  const byYear = rebuild.getByRole('img', { name: /Lots with a demolition permit, by year/ })
  await byYear.focus()
  await byYear.press('End')
  await expect(rebuild.locator('.chartTip')).toContainText('Through December 16')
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
