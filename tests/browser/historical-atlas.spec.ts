import { test, expect, type Page } from '@playwright/test'
import { openTime, record, toRecord } from './timeline'

// The island atlas through time: each year draws the land of its own record, says in its panel how it
// was drawn and how closely, and works by keyboard, on a phone and without WebGL.
const archives = /digitalcollections\.hcplc\.org|wikimedia\.org|digitalcommons\.usf\.edu/
const offline = (page: Page) => page.route(archives, (route) => route.abort())
const note = (page: Page) => page.locator('.landNote')
const panel = (page: Page) => page.locator('.yearPanel')
const layers = (page: Page) => page.locator('.mapLayers')
/** On a desktop the year's record is the sidebar's second tab; on a phone it follows the switches. */
const about = (page: Page) => page.getByRole('tab', { name: /^About / }).click()

function noWebGL(page: Page) {
  return page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return /webgl/.test(type) ? null : (get as (...a: unknown[]) => unknown).call(this, type, ...rest)
    } as typeof get
  })
}

test('each dated record draws the land of its own time and says what it is', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/explore?year=1879')
  const expected: [string, string, string][] = [
    ['1879', 'land-1879', 'observed'],
    ['1921', 'land-1921', 'observed'],
    ['1924', 'land-1921', 'dredging'],
    ['1926', 'land-1921', 'dredging'],
    ['1927', 'land-1921', 'dredging'],
    ['1928', 'inferred-1928', 'inferred'],
    ['1934', 'inferred-1928', 'inferred'],
    ['1938', 'inferred-1928', 'inferred'],
    ['1942', 'land-1942', 'observed'],
    ['1952', 'land-1942', 'carried'],
    ['1954', 'land-1954', 'observed'],
    ['1966', 'land-1954', 'carried'],
    ['1969', 'land-1969', 'observed'],
    ['1981', 'land-1981', 'observed'],
    ['1995', 'land-1995', 'observed'],
    ['Today', 'land-2026', 'today'],
  ]
  for (const [label, id, status] of expected) {
    await toRecord(page, label)
    await expect(record(page, label)).toHaveAttribute('aria-pressed', 'true')
    await expect(panel(page)).toHaveAttribute('data-status', status)
    await expect(panel(page)).toContainText(/within about \d+ m/)
    if (label === 'Today') {
      // Today's map has no note over it: its accuracy is in the sidebar.
      await expect(note(page)).toHaveCount(0)
      continue
    }
    await expect(note(page)).toHaveAttribute('data-land', id)
    await expect(note(page)).toHaveAttribute('data-status', status)
    await expect(panel(page)).toContainText(`Davis Islands at the end of ${label}`)
  }
  expect(errors).toEqual([])
})

test('the dredging years show the natural islands, the land being made and the plan, never a finished island', async ({
  page,
}) => {
  await offline(page)
  await page.goto('/explore?year=1926')
  await expect(note(page)).toContainText('Being dredged and filled')
  const key = note(page).locator('.landKey')
  await expect(key).toContainText('Natural islands')
  await expect(key).toContainText('Being made')
  await expect(key).toContainText('1927 plan')
  await expect(panel(page)).toContainText('We have no outline of how far the work had come in 1926')
  // The count is of the landmarks on the map, and says so.
  await expect(panel(page)).toContainText('14 of the 24 landmarks on our map were standing')
})

test('a year with no map of its own carries the last one forward and says so', async ({ page }) => {
  await offline(page)
  await page.goto('/explore?year=1950')
  await expect(note(page)).toHaveAttribute('data-status', 'carried')
  await about(page)
  await expect(panel(page).getByRole('heading', { name: 'Last mapped 1942' })).toBeVisible()
  await expect(panel(page)).toContainText('We have no map from 1950')
  await expect(note(page).locator('.landKey')).toContainText('Water by the next map')
})

test('the timeline works from the keyboard: a year at a time, or record to record', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?year=1950')
  const slider = page.locator('.islandDock').getByRole('slider', { name: 'Year' })
  await expect(slider).toHaveAttribute('aria-valuetext', 'End of 1950')
  await slider.focus()
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(/year=1951/)
  await page.keyboard.press('PageDown')
  await expect(page).toHaveURL(/year=1952/)
  await page.keyboard.press('PageUp')
  await expect(page).toHaveURL(/year=1942/)
  await page.keyboard.press('Home')
  await expect(page).toHaveURL(/year=1879/)
  await expect(page.locator('.islandDock').getByRole('button', { name: 'No earlier record' })).toBeDisabled()
  await page.locator('.islandDock').getByRole('button', { name: 'Next dated record, 1921' }).click()
  await expect(page).toHaveURL(/year=1921/)
  await expect(note(page)).toHaveAttribute('data-land', 'land-1921')
})

test('every layer is one switch in the sidebar, and each stays in the address', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?year=1938')
  const coast = layers(page).getByRole('switch', { name: 'Today’s coastline', exact: true })
  await coast.check()
  await expect(page).toHaveURL(/compare=1/)
  await expect(note(page).locator('.landKey')).toContainText('Today’s coast')
  await expect(page.locator('[data-lm-pin]').first()).toBeAttached()
  await layers(page).getByRole('switch', { name: 'Landmarks', exact: true }).uncheck()
  await expect(page).toHaveURL(/pins=0/)
  await expect(page.locator('[data-lm-pin]')).toHaveCount(0)
  // Both carry across a change of year.
  await toRecord(page, '1954')
  await expect(page).toHaveURL(/year=1954/)
  await expect(page).toHaveURL(/compare=1/)
  await expect(page).toHaveURL(/pins=0/)
  // Events have their own switch, apart from the landmarks.
  await toRecord(page, '1969')
  await expect(page.locator('[data-event-pin]')).toHaveCount(2)
  await layers(page).getByRole('switch', { name: 'Events', exact: true }).uncheck()
  await expect(page).toHaveURL(/events=0/)
  await expect(page.locator('[data-event-pin]')).toHaveCount(0)
  // Today the coastline is the map itself: its row says so and offers no switch.
  await toRecord(page, 'Today')
  await expect(layers(page).locator('[data-layer="compare"]')).toContainText('choose an earlier year on the timeline')
  await expect(coast).toHaveCount(0)
  await expect(layers(page).locator('[data-layer="buildings"]')).toContainText('heights measured in 2025')
})

test('no landmark stands on water in any year, and later events wait for their year', async ({ page }) => {
  await offline(page)
  await page.goto('/explore?year=1879')
  await expect(page.locator('[data-event-pin]')).toHaveCount(0)
  for (const label of ['1924', '1926', '1928', '1934', '1942', '1952', '1969', '1995', 'Today']) {
    await toRecord(page, label)
    await expect(record(page, label)).toHaveAttribute('aria-pressed', 'true')
    const grounds = await page
      .locator('[data-lm-pin][data-state="standing"]')
      .evaluateAll((pins) => pins.map((p) => (p as HTMLElement).dataset.lmPin + ' ' + (p as HTMLElement).dataset.ground))
    expect(grounds.filter((g) => g.endsWith(' water')), label).toEqual([])
  }
})

test('on a phone the dock is one row, the ruler is longer than it and the panel holds the key', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/explore?year=1926')
  await expect(page.locator('.mapWrap')).toBeVisible()
  // Nothing of the years or the time lies over the map until the sheet is opened.
  await expect(page.getByRole('button', { name: 'Map help' })).toBeVisible()
  await expect(page.locator('.timeDock, .dayClock')).toHaveCount(0)
  await openTime(page)
  const dock = page.locator('.islandDock')
  await expect(dock).toBeVisible()
  const prev = (await dock.locator('.dockRecord').first().boundingBox())!
  const next = (await dock.locator('.dockRecord').last().boundingBox())!
  const year = (await dock.locator('.dockYear').boundingBox())!
  const track = (await dock.locator('.dockTrack').boundingBox())!
  expect(Math.abs(prev.y - next.y)).toBeLessThan(2)
  // The ruler lies between the two steps, and the year stands over the middle of it.
  expect(prev.x + prev.width).toBeLessThanOrEqual(track.x + 1)
  expect(track.x + track.width).toBeLessThanOrEqual(next.x + 1)
  expect(Math.abs(year.x + year.width / 2 - 195)).toBeLessThan(2)
  expect(year.y + year.height).toBeLessThanOrEqual(track.y + 2)
  expect(prev.height).toBeGreaterThanOrEqual(44)
  expect(prev.width).toBeGreaterThanOrEqual(44)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toEqual(390)
  expect((await dock.locator('.rulerStrip').boundingBox())!.width).toBeGreaterThan(390 * 5)
  // The key of the land is in the sheet, under the ruler, and the sheet's record follows the year.
  await expect(page.locator('.yearKey')).toBeVisible()
  await toRecord(page, '1942')
  await expect(dock.locator('.dockYear')).toHaveText('1942')
  await expect(page.locator('.yearPanel')).toContainText('Davis Islands at the end of 1942')
  await expect(page.locator('.yearPanel')).toHaveAttribute('data-status', 'observed')
})

test('without WebGL the year, its land and its sources stay readable', async ({ page }) => {
  await offline(page)
  await noWebGL(page)
  await page.goto('/explore?year=1938')
  await expect(panel(page)).toContainText('Davis Islands at the end of 1938')
  await about(page)
  await expect(panel(page).getByRole('heading', { level: 2 }).first()).toContainText('Drawn from the 1942 map and the 1927 plan')
  await toRecord(page, '1954')
  await expect(panel(page)).toContainText('Davis Islands at the end of 1954')
  await panel(page).getByText('How this year is drawn').click()
  await expect(panel(page).locator('[data-source-id="geo-usgs-1956-24000"] a').first()).toHaveAttribute('href', /^https:\/\/prd-tnm/)
})

test('a year with an aerial reading shows its lots as a range; a year between two shows the earlier and what the next adds', async ({
  page,
}) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?year=1957')
  await about(page)
  const lots = panel(page).locator('.yearLots')
  await expect(lots).toHaveAttribute('data-lots', 'snap-1957')
  await expect(lots).toHaveAttribute('data-span', 'reading')
  await expect(lots.getByRole('heading', { name: 'Built lots in 1957' })).toBeVisible()
  await expect(lots).toContainText('1,311 to 1,704')
  await expect(lots).toContainText('today’s lot lines')
  // Another count of the same years is with the method, a click away.
  const other = lots.locator('[data-conflict-id="cfl-5202"]')
  await expect(other).toBeHidden()
  await lots.getByText('How the lots were counted').click()
  await expect(other).toBeVisible()
  const row = layers(page).locator('[data-layer="lots"]')
  await expect(row).toContainText('Hard to read')
  const lotSwitch = row.getByRole('switch', { name: 'Built lots', exact: true })
  await lotSwitch.uncheck()
  await expect(page).toHaveURL(/lots=0/)
  await expect(row).not.toContainText('Hard to read')
  await lotSwitch.check()
  await expect(page).not.toHaveURL(/lots=0/)
  // Between two readings: the earlier is drawn, and the lots the next first shows built are marked.
  await toRecord(page, '1952')
  await expect(lots).toHaveAttribute('data-lots', 'snap-1938-39')
  await expect(lots).toHaveAttribute('data-next', 'snap-1957')
  await expect(lots).toHaveAttribute('data-span', 'between')
  await expect(lots).toContainText('We have no aerial photograph of 1952')
  await expect(lots).toContainText('1,090 more had one by March 23, 1957')
  await expect(row).toContainText('Built by 1957')
  // The city directories' counts are shown beside them, and say what they count.
  const counts = panel(page).locator('.yearDirectories')
  await expect(counts).toContainText('1951')
  await expect(counts).toContainText('They count listed addresses')
  // After the last reading it is carried until today, and says so.
  await page.goto('/explore?year=2005')
  await about(page)
  await expect(lots).toHaveAttribute('data-span', 'after')
  await expect(lots).toContainText('This is the last aerial photograph we have read')
  await expect(panel(page).locator('.yearDirectories')).toHaveCount(0)
  // Before the first photograph no lot is drawn and the switch says why.
  await toRecord(page, '1934')
  await expect(lots).toHaveCount(0)
  await expect(row).toContainText('The first aerial photograph that shows the lots is from November 1938')
  await expect(row.getByRole('switch')).toHaveCount(0)
  // The photographs read from FDOT flights stay off the site.
  await toRecord(page, '1976')
  await expect(lots).toContainText('The photograph itself is not shown here')
})

test('in an early year, unbuilt landmarks stay readable and each pin is named by its visible label', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?year=1938')
  const row = page.locator('.lmRow.unbuilt').first()
  await expect(row).toBeVisible()
  // The row's words are not faded below AA: only the picture and the status dot are.
  expect(await row.evaluate((el) => getComputedStyle(el).opacity)).toBe('1')
  expect(await row.locator('.lmRowText b').evaluate((el) => getComputedStyle(el).color)).toBe('rgb(71, 91, 85)')
  await page.goto('/explore?year=1969')
  const pins = page.locator('[data-lm-pin]')
  await expect(page.locator('[data-lm-pin="davis-islands-coliseum"]')).toHaveAttribute('data-state', 'lost')
  for (const pin of await pins.all()) {
    const label = (await pin.locator('.lmPinLabel').textContent())!.trim().toLowerCase()
    expect((await pin.getAttribute('aria-label'))!.toLowerCase()).toContain(label)
  }
})
