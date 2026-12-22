import { test, expect } from '@playwright/test'

test('the Village timeline shows each year as the record holds it', async ({ page }) => {
  // Sixty-six years in a row: allow three times as long on a machine with no graphics card.
  test.slow()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  // WebKit throws after 100 history updates in ten seconds. Chromium only ignores the excess.
  await page.addInitScript(() => {
    const replace = history.replaceState
    const calls: number[] = []
    history.replaceState = function (...args) {
      const now = performance.now()
      while (calls.length && now - calls[0] > 10000) calls.shift()
      if (calls.push(now) > 100) throw new DOMException('Too many updates', 'SecurityError')
      return replace.apply(this, args)
    }
  })
  await page.goto('/village')
  const legend = page.locator('.legend')
  const year = page.getByRole('slider', { name: 'Year' })
  await expect(year).toHaveValue('2026')
  await expect(legend.getByText('18 buildings drawn from dated views')).toBeVisible()
  // A long drag: every year is shown at once, and the address follows after a pause.
  await year.focus()
  for (let i = 0; i < 66; i++) await year.press('ArrowLeft')
  await expect(page.locator('.dockYear')).toHaveText('1960')
  await expect(page).toHaveURL(/year=1960/)
  // 1960: nothing is drawn from a later view. Buildings without a dated view are plain blocks.
  await expect(legend.locator('.drawnSummary')).toContainText('14 stood here with no dated view')
  await expect(legend.locator('.drawnSummary')).not.toContainText('drawn from dated views')
  await expect(legend.getByText('Hurricane Donna (1960)')).toBeVisible()
  // One business has a dated sighting in 1960. Two more are only reported, so they stay apart.
  await expect(legend.locator('.tenantRows').first()).toContainText('Davis Island Supermarket')
  await expect(legend.getByText('Possibly here · 2')).toBeVisible()
  await expect(legend.locator('.tenantRows').first()).not.toContainText('Pharmacy')
  await expect(page.locator('.streetNote')).toContainText('1960')
  await page.getByRole('button', { name: 'Next year' }).click()
  await expect(page.locator('.dockYear')).toHaveText('1961')
  await page.locator('.timeDock').getByRole('button', { name: 'Present' }).click()
  await expect(year).toHaveValue('2026')
  expect(errors).toEqual([])
})

test('a storefront shows how it is drawn, who was there and what is missing', async ({ page }) => {
  await page.goto('/village?year=2025&building=522963672')
  const panel = page.locator('.recordDrawer')
  await expect(panel.getByRole('heading', { level: 2 })).toContainText('Village Shops')
  await expect(panel.locator('.drawnAs')).toHaveText('As seen December 2025')
  await expect(panel.locator('.levels')).toContainText('Height3.8 m · measured')
  await expect(panel.getByRole('link', { name: /Street view · December 2025/ }).first()).toHaveAttribute(
    'href',
    /map_action=pano&pano=/,
  )
  // 219 has no wall that research found touching, so nothing is said about one.
  await expect(panel.locator('.sharedWalls')).toHaveCount(0)
  // A wall moved to meet a neighbour is said to be an interpretation, with the dated evidence for it.
  await page.goto('/village?year=2026&building=522963675')
  await expect(panel.locator('.sharedWalls').first()).toContainText('Interpretation')
  await expect(panel.locator('.sharedWalls').first()).toContainText(/beside 211\. The shared wall is drawn on the assessor’s parcel line/)
  await expect(panel.locator('.sharedWalls').first()).toContainText('Beside 211 the lidar survey of January 2025 shows roof across the gap.')
  await expect(panel.locator('.sharedWalls').first().getByRole('link').first()).toHaveAttribute('href', /^https:/)
  // The joint with 219 is disputed between the field note and the survey, and says so.
  await expect(panel.locator('.sharedWalls').nth(1)).toContainText(/Not settled.*beside 219/)
  // Each wall is closed from the year of its own evidence, and in no earlier year.
  await page.goto('/village?year=2025&building=522963675')
  await expect(panel.locator('.sharedWalls')).toHaveCount(1)
  await page.goto('/village?year=2024&building=522963675')
  await expect(panel.getByRole('heading', { level: 2 })).toBeVisible()
  await expect(panel.locator('.sharedWalls')).toHaveCount(0)
  await page.goto('/village?year=2022&building=522963692')
  await expect(panel.locator('.sharedWalls')).toContainText('Beside 202 the two were seen touching in a street view of April 2022.')
  await page.goto('/village?year=2021&building=522963692')
  await expect(panel.getByRole('heading', { level: 2 })).toBeVisible()
  await expect(panel.locator('.sharedWalls')).toHaveCount(0)
  await page.goto('/village?year=2025&building=522963672')
  // Businesses seen in the year shown come first, each with its dates and sources.
  const first = panel.locator('.stay').first()
  await expect(first).toContainText('seen this year')
  // Its sources are numbered notes at the foot of the record, each linking to the source itself.
  await expect(first.locator('.rdCite a').first()).toHaveAttribute('href', /^#village-bld-\d+-ref-\d+$/)
  await first.locator('.rdCite a').first().click()
  await expect(panel.locator('.rdNotes li.active a').first()).toHaveAttribute('href', /^https:/)
  // One quiet line asks for photographs, not a mark on every business.
  await expect(panel.getByText('Have an old photo of a business here?')).toHaveCount(1)
  await expect(panel.locator('.stayEntry .photoWanted')).toHaveCount(0)
  await expect(panel.getByText(/A gap is not a vacancy/)).toBeVisible()
  // 2018 falls between two different dated looks, so the modern front is not shown.
  await page.goto('/village?year=2018&building=522963672')
  await expect(panel.locator('.drawnAs')).toHaveText('Appearance unknown')
  await expect(panel.getByText('Photo wanted for 2018')).toBeVisible()
  await expect(panel.locator('.levels')).toHaveCount(0)
  // 1952: Bay Isle is drawn from its dated public-domain photographs, with the credit line.
  await page.goto('/village?year=1952&building=522963677')
  await expect(panel.locator('.drawnAs')).toHaveText('As seen 1926 to February 1952')
  await expect(panel.getByText('Courtesy, Tampa-Hillsborough County Public Library System').first()).toBeVisible()
  await expect(panel.locator('.levels')).toContainText('Colourunknown')
  // 1930: a building first recorded later is not shown at all.
  await page.goto('/village?year=1930&building=522963672')
  await expect(panel.locator('.drawnAs')).toHaveText('Not recorded')
})

test('the Village record fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 815 })
  await page.goto('/village?year=2024&building=522962334')
  await expect(page.locator('.recordDrawer .drawnAs')).toBeVisible()
  await page.getByRole('button', { name: 'Time' }).click()
  await expect(page.getByRole('slider', { name: 'Year' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  for (const button of await page.locator('.dockSteps button').all())
    expect((await button.boundingBox())!.width).toBeGreaterThanOrEqual(44)
})

test('Helene keeps the measured gauge and the modelled depth apart', async ({ page }) => {
  await page.goto('/village?year=2024')
  const card = page.locator('.surge')
  await card.getByRole('button', { name: 'Show the water level' }).click()
  await expect(card.locator('.classTag.measured')).toHaveText('Measured')
  await expect(card.locator('.classTag.estimate')).toHaveText('Modelled')
  await expect(card).toContainText('8.0 ft above NAVD88')
  await expect(card).toContainText('18 of 18 Village buildings')
  await expect(card).toContainText('Modeled from tide gauge and 2025 lidar')
  await expect(card.getByRole('link').first()).toHaveAttribute('href', /noaa\.gov/)
  const time = card.getByRole('slider', { name: 'Time during Hurricane Helene' })
  await time.fill('0')
  await expect(card).toContainText('No Village building has water at this level')
  await card.getByRole('button', { name: 'Hide' }).click()
  await expect(card.getByRole('button', { name: 'Show the water level' })).toBeVisible()
  // The layer belongs to 2024 only.
  await page.goto('/village?year=2023')
  await expect(page.locator('.surge')).toHaveCount(0)
})
