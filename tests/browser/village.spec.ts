import { test, expect } from '@playwright/test'

test('the Village timeline shows each year as it was', async ({ page }) => {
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
  await legend.getByText('How the map draws 2026').click()
  await expect(legend.getByText('18 buildings are drawn from dated pictures.')).toBeVisible()
  // A long drag: every year is shown at once, and the address follows after a pause.
  await year.focus()
  for (let i = 0; i < 66; i++) await year.press('ArrowLeft')
  await expect(page.locator('.dockYear')).toHaveText('1960')
  await expect(page).toHaveURL(/year=1960/)
  // 1960: nothing is drawn from a later view. Buildings without a dated picture are plain blocks.
  await expect(legend.locator('.drawnSummary')).toContainText('14 buildings stood here, but we have no picture from 1960, so they are plain blocks')
  await expect(legend.locator('.drawnSummary')).not.toContainText('drawn from dated pictures')
  await expect(legend.locator('.moments').getByText('Hurricane Donna')).toBeVisible()
  // One business was seen here in 1960. Two more are known from the years around it, so they stay apart.
  await expect(legend.locator('.tenantRows').first()).toContainText('Davis Island Supermarket')
  await expect(legend.getByText('Here around 1960 · 2')).toBeVisible()
  await expect(legend.locator('.tenantRows').first()).not.toContainText('Pharmacy')
  await expect(page.locator('.streetNote')).toContainText('1960')
  await page.getByRole('button', { name: 'Next year' }).click()
  await expect(page.locator('.dockYear')).toHaveText('1961')
  await page.locator('.timeDock').getByRole('button', { name: 'Present' }).click()
  await expect(year).toHaveValue('2026')
  expect(errors).toEqual([])
})

test('a storefront shows how it is drawn and who was there', async ({ page }) => {
  await page.goto('/village?year=2025&building=522963672')
  const panel = page.locator('.recordDrawer')
  // Folded in the compact record, under its own heading.
  const howDrawn = panel.getByLabel('How this building is drawn')
  await expect(panel.getByRole('heading', { level: 2 })).toContainText('Village Shops')
  await expect(panel.locator('.drawnAs')).toHaveText('As seen December 2025')
  await expect(howDrawn).toContainText('Drawn 3.8 m high. Its height is from the lidar survey of January 2025.')
  await expect(howDrawn.locator('a', { hasText: 'Street view · December 2025' }).first()).toHaveAttribute(
    'href',
    /map_action=pano&pano=/,
  )
  // 219 has no wall that research found touching, so nothing is said about one.
  await expect(panel.locator('.sharedWalls')).toHaveCount(0)
  // A wall moved to meet a neighbour says so in plain words, with the dated evidence for it.
  await page.goto('/village?year=2026&building=522963675')
  await expect(panel.locator('.sharedWalls').first()).toContainText('We close it on the map')
  await expect(panel.locator('.sharedWalls').first()).toContainText(/beside 211\. We close it on the map and draw the shared wall on the county’s parcel line/)
  await expect(panel.locator('.sharedWalls').first()).toContainText('Beside 211 the lidar survey of January 2025 shows roof across the gap.')
  await expect(panel.locator('.sharedWalls').first().locator('a').first()).toHaveAttribute('href', /^https:/)
  // The joint with 219 is disputed between the field note and the survey, and says so.
  await expect(panel.locator('.sharedWalls').nth(1)).toContainText(/keeps the gap of .* beside 219 .*A field note says the walls touch/)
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
  await expect(first).toContainText('Seen here from 2010 to 2026')
  // Its sources are numbered notes at the foot of the record, each linking to the source itself.
  await expect(first.locator('.rdCite a').first()).toHaveAttribute('href', /^#village-bld-\d+-ref-\d+$/)
  await first.locator('.rdCite a').first().click()
  await expect(panel.locator('.rdNotes li.active a').first()).toHaveAttribute('href', /^https:/)
  // One quiet line asks for photographs, not a mark on every business.
  await expect(panel.getByText('Have an old photo of a business here?')).toHaveCount(1)
  await expect(panel.locator('.stayEntry .photoWanted')).toHaveCount(0)
  // 2018 falls between two different dated looks, so the modern front is not shown.
  await page.goto('/village?year=2018&building=522963672')
  await expect(panel.locator('.drawnAs')).toHaveText('Drawn as a plain block')
  await panel.locator('summary', { hasText: 'How the map draws it in 2018' }).click()
  await expect(panel.getByText('Photo wanted for 2018')).toBeVisible()
  await expect(howDrawn).not.toContainText('m high')
  // 1952: Bay Isle is drawn from its dated public-domain photographs, with the credit line.
  await page.goto('/village?year=1952&building=522963677')
  await expect(panel.locator('.drawnAs')).toHaveText('As seen 1926 to February 1952')
  await expect(panel.getByText('Courtesy, Tampa-Hillsborough County Public Library System').first()).toBeVisible()
  await expect(howDrawn).toContainText('The number of arches and windows is approximate')
  // 1930: a building first recorded later is not shown at all.
  await page.goto('/village?year=1930&building=522963672')
  await expect(panel.locator('.drawnAs')).toHaveText('Nothing known here')
})

test('the Village record fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 815 })
  await page.goto('/village?year=2024&building=522962334')
  await page.locator('.recordDrawer summary', { hasText: 'How the map draws it in 2024' }).click()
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
  await expect(card).toContainText('The East Bay tide gauge read 8.0 ft')
  await expect(card).toContainText('about 18 of 18 Village buildings')
  await card.getByText('How the water is estimated').click()
  await expect(card).toContainText('The gauge reading is a measurement')
  await expect(card).toContainText('in feet above NAVD88')
  await expect(card).toContainText('The depth at each building is an estimate')
  await expect(card.getByRole('link').first()).toHaveAttribute('href', /noaa\.gov/)
  const time = card.getByRole('slider', { name: 'Time during Hurricane Helene' })
  await time.fill('0')
  await expect(card).toContainText('the water is below every Village building')
  await card.getByRole('button', { name: 'Hide' }).click()
  await expect(card.getByRole('button', { name: 'Show the water level' })).toBeVisible()
  // The layer belongs to 2024 only.
  await page.goto('/village?year=2023')
  await expect(page.locator('.surge')).toHaveCount(0)
})
