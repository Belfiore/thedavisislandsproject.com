import { test, expect, type Page } from '@playwright/test'
import { openTime } from './timeline'

const dock = (page: Page) => page.locator('.timeDock')
// The address's query, whatever its order.
const query = (page: Page) => Object.fromEntries(new URL(page.url()).searchParams)
const rows = (page: Page) => page.locator('.buildingList li.buildingRow')

test('one slim time dock runs along the bottom of the map', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/village')
  const bar = dock(page)
  await expect(bar).toBeVisible()
  // The toggle and the year live in the dock now, not in the panel.
  await expect(page.locator('.legend').getByRole('button', { name: 'Past' })).toHaveCount(0)
  await expect(page.locator('.legend').getByRole('slider', { name: 'Year' })).toHaveCount(0)
  const map = (await page.locator('.mapWrap').boundingBox())!
  const box = (await bar.boundingBox())!
  expect(Math.abs(box.x - map.x)).toBeLessThan(1)
  expect(Math.abs(box.width - map.width)).toBeLessThan(1)
  expect(Math.abs(box.y + box.height - (map.y + map.height))).toBeLessThan(1)
  expect(box.height).toBeLessThanOrEqual(68)
  // Left to right: period, ruler, steps. The year stands over the middle of the ruler, which is the middle of the map.
  const left = async (selector: string) => (await bar.locator(selector).boundingBox())!.x
  expect(await left('.dockModes')).toBeLessThan(await left('.dockTrack'))
  expect(await left('.dockTrack')).toBeLessThan(await left('.dockSteps'))
  const flag = (await bar.locator('.dockYear').boundingBox())!
  expect(Math.abs(flag.x + flag.width / 2 - (map.x + map.width / 2))).toBeLessThan(2)
  // The ruler is the island's: longer than the map, with the Village's storms, sales and buildings marked on it.
  expect((await bar.locator('.rulerStrip').boundingBox())!.width).toBeGreaterThan(101 * 14)
  for (const kind of ['storm', 'sale', 'building']) await expect(bar.locator('.rulerDots .' + kind)).not.toHaveCount(0)
  // The tick legend rises only on hover or focus.
  const legend = bar.locator('.dockLegend')
  await expect(legend).toHaveCSS('opacity', '0')
  await bar.locator('.rulerView').hover()
  await expect(legend).toHaveCSS('opacity', '1')
  await expect(legend).toContainText('Land sale')
  await expect(bar.getByRole('button', { name: 'Present' })).toHaveAttribute('aria-pressed', 'true')
  await expect(bar.locator('.dockYear')).toHaveText('Today')
})

test('the dock steps by keyboard, keeps the year in the address and says it aloud', async ({ page }) => {
  await page.goto('/village?year=1960')
  const bar = dock(page)
  const year = bar.getByRole('slider', { name: 'Year' })
  await expect(year).toHaveValue('1960')
  await expect(bar.locator('.dockYear')).toHaveText('1960')
  await expect(bar.getByRole('button', { name: 'Past' })).toHaveAttribute('aria-pressed', 'true')
  // The year read aloud, once it settles.
  await expect(bar.locator('[aria-live="polite"]')).toHaveText('1960. 15 buildings.')
  // On the slider: arrows step a year, Home and End go to 1925 and today.
  await year.focus()
  await page.keyboard.press('ArrowRight')
  await expect(bar.locator('.dockYear')).toHaveText('1961')
  await expect(page).toHaveURL(/year=1961/)
  await page.keyboard.press('Home')
  await expect(bar.locator('.dockYear')).toHaveText('1925')
  await expect(page).toHaveURL(/year=1925/)
  await page.keyboard.press('End')
  await expect(bar.locator('.dockYear')).toHaveText('Today')
  await expect(page).toHaveURL(/\/village$/)
  // Page Up goes back to the last year with a mark and Page Down on to the next, as on the island's ruler.
  const marked = (await bar.locator('.rulerMarks > span').evaluateAll((all) => all.map((el) => el.getAttribute('title')!.slice(0, 4)))).filter((y) => y !== '2026')
  await page.keyboard.press('PageUp')
  await expect(year).toHaveValue(marked.at(-1)!)
  await page.keyboard.press('PageUp')
  await expect(year).toHaveValue(marked.at(-2)!)
  await page.keyboard.press('PageDown')
  await expect(year).toHaveValue(marked.at(-1)!)
  await page.keyboard.press('End')
  await page.keyboard.press('PageDown')
  await expect(year).toHaveValue('2026')
  // Elsewhere in the dock the same keys move the year.
  await bar.getByRole('button', { name: 'Previous year' }).click()
  await expect(bar.locator('.dockYear')).toHaveText('2025')
  await page.keyboard.press('ArrowLeft')
  await expect(bar.locator('.dockYear')).toHaveText('2024')
  await page.keyboard.press('Home')
  await expect(bar.locator('.dockYear')).toHaveText('1925')
  await expect(bar.getByRole('button', { name: 'Previous year' })).toBeDisabled()
  await expect(page).toHaveURL(/year=1925/)
  await expect(bar.locator('[aria-live="polite"]')).toHaveText('1925. No buildings yet.')
  // A shared address opens on its year.
  await page.goto('/village?year=1975')
  await expect(bar.locator('.dockYear')).toHaveText('1975')
  await expect(year).toHaveValue('1975')
  // The period buttons keep the building that is open.
  await page.goto('/village?year=1975&building=bld-0029')
  await bar.getByRole('button', { name: 'Present' }).click()
  await expect.poll(() => query(page)).toEqual({ building: 'bld-0029' })
  await bar.getByRole('button', { name: 'Past' }).click()
  await expect.poll(() => query(page)).toEqual({ building: 'bld-0029', year: '1952' })
})

test('the list shows only the buildings that stood in the year', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/village?year=1925')
  const count = page.locator('.listCount')
  await expect(count).toHaveText(
    'The Village had no buildings yet. The first, the Bay Isle Building, opened in 1926.',
  )
  await expect(rows(page)).toHaveCount(0)
  await page.goto('/village?year=1926')
  await expect(count).toHaveText('1 building in 1926, north to south')
  await expect(rows(page)).toHaveCount(1)
  await expect(rows(page)).toHaveAttribute('data-building', 'bld-0005')
  await page.goto('/village?year=1960')
  await expect(count).toHaveText('15 buildings in 1960, north to south')
  await expect(rows(page)).toHaveCount(15)
  // A row names the business of the year, never today's as if it were then.
  const pete = page.locator('.buildingRow[data-building="bld-0031"]')
  await expect(pete.locator('.rowNow')).toHaveText("In 1960: Davis Island Supermarket (Pete's)")
  await expect(page.locator('.buildingList')).not.toContainText('Now:')
  // A building dated only by the county is "built about", and says whose year it is.
  await expect(page.locator('.buildingRow[data-building="bld-0026"]')).toContainText('Built about 1953 (county record)')
  // Stepping a year brings a building in: 201 is dated 1952 by the county.
  await page.goto('/village?year=1951')
  await expect(rows(page)).toHaveCount(4)
  await expect(page.locator('.buildingRow[data-building="bld-0018"]')).toHaveCount(0)
  await dock(page).getByRole('button', { name: 'Next year' }).click()
  await expect(page.locator('.buildingRow[data-building="bld-0018"]')).toBeVisible()
  await expect(rows(page)).toHaveCount(5)
  // The filter works within the year.
  await page.getByRole('searchbox', { name: /Filter buildings/ }).fill('pharmacy')
  await expect(count).toHaveText('1 of 5 buildings in 1952')
  await expect(rows(page)).toHaveAttribute('data-building', 'bld-0028')
})

test('a business older than the county’s year built shows an earlier building, not today’s', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/village?year=1955')
  const gas = page.locator('.buildingRow[data-building="bld-0030"]')
  await expect(gas).toHaveAttribute('data-lot', 'earlier')
  await expect(gas.locator('.earlierTag')).toHaveText('Earlier building on this site')
  await expect(gas).toContainText('Today: Gas station and corner store, built about 1995 (county record)')
  // Within two years of the county's year, the building starts with its first business.
  const pete = page.locator('.buildingRow[data-building="bld-0031"]')
  await expect(pete).toHaveAttribute('data-lot', 'standing')
  await expect(pete.locator('.earlierTag')).toHaveCount(0)
  await expect(pete).toContainText('Built by 1955 (county record says 1956)')
  await page.goto('/village?year=1948')
  await expect(page.locator('.buildingRow[data-building="bld-0028"]')).toHaveCount(0)
  await page.goto('/village?year=1949')
  const pharmacy = page.locator('.buildingRow[data-building="bld-0028"]')
  await expect(pharmacy).toHaveAttribute('data-lot', 'standing')
  await expect(pharmacy).toContainText('Built by 1949 (county record says 1950)')
  await expect(page.locator('.earlierTag')).toHaveCount(0)
  // 337: nothing before its first business in 1975, an earlier building until 1981.
  await page.goto('/village?year=1974')
  await expect(page.locator('.buildingRow[data-building="bld-0033"]')).toHaveCount(0)
  await page.goto('/village?year=1975')
  await expect(page.locator('.buildingRow[data-building="bld-0033"]')).toHaveAttribute('data-lot', 'earlier')
  await page.goto('/village?year=1981')
  await expect(page.locator('.buildingRow[data-building="bld-0033"]')).toHaveAttribute('data-lot', 'standing')
})

test('the dock has a past and a present, and no future: nothing proposed is on record', async ({ page }) => {
  await page.goto('/village')
  const bar = dock(page)
  await expect(bar.locator('.dockModes button')).toHaveText(['Past', 'Present'])
  await expect(bar.getByRole('button', { name: 'Future' })).toHaveCount(0)
  // An old link to the future opens today.
  await page.goto('/village?mode=future')
  await expect(bar.locator('.dockYear')).toHaveText('Today')
  await expect(bar.getByRole('button', { name: 'Present' })).toHaveAttribute('aria-pressed', 'true')
  await expect(rows(page)).toHaveCount(18)
  await expect(page.locator('.proposedList')).toHaveCount(0)
})

test('rows keep the thumbnail clear and a quiet plate where there is no photograph', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/village')
  const row = page.locator('.buildingRow[data-building="bld-0018"]')
  // No name repeated on the plate: the street number large and the use small.
  await expect(row.locator('.quietPlate b')).toHaveText('201')
  await expect(row.locator('.quietPlate')).not.toContainText('Office building')
  // "View street" is a text button in the meta line, clear of the picture.
  const street = row.getByRole('button', { name: /View street/ })
  await expect(street).toBeVisible()
  const button = (await street.boundingBox())!
  const picture = (await row.locator('.buildingPicture').boundingBox())!
  expect(button.x).toBeGreaterThanOrEqual(picture.x + picture.width)
  await expect(row.locator('.rowMeta')).toContainText('View street')
  // The row still opens the building.
  await row.locator('.rowOpen').click()
  await expect(page).toHaveURL(/building=bld-0018$/)
})

test('the map names only the building selected and the one pointed at', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/village?year=1975')
  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible()
  await expect(page.locator('.marker[data-place]:visible')).toHaveCount(0)
  await expect(page.locator('[data-tag]:visible')).toHaveCount(0)
  await page.locator('.buildingRow[data-building="bld-0030"]').hover()
  const tag = page.locator('[data-tag="hovered"]')
  await expect(tag).toBeVisible()
  await expect(tag).toHaveText('302 E Davis Blvd · earlier building')
  await page.locator('.mapWrap').hover({ position: { x: 5, y: 5 } })
  await expect(page.locator('[data-tag]:visible')).toHaveCount(0)
  // Selecting keeps one name on the map, and the time dock leaves the view where it is.
  await page.goto('/village?year=1975&building=bld-0029')
  await expect(page.locator('[data-tag="selected"]')).toHaveText('234 E Davis Blvd')
  await expect(page.locator('[data-tag="selected"]')).toBeVisible()
  await page.waitForTimeout(1600)
  const before = (await page.locator('[data-tag="selected"]').boundingBox())!
  await dock(page).getByRole('button', { name: 'Next year' }).click()
  await expect(dock(page).locator('.dockYear')).toHaveText('1976')
  await page.waitForTimeout(600)
  const after = (await page.locator('[data-tag="selected"]').boundingBox())!
  expect(Math.abs(after.x - before.x)).toBeLessThan(2)
  expect(Math.abs(after.y - before.y)).toBeLessThan(2)
})

test('on a phone the dock sits above the sheet, in reach of a thumb', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/village?year=1960')
  await openTime(page)
  const bar = dock(page)
  await expect(bar).toBeVisible()
  const box = (await bar.boundingBox())!
  expect(box.width).toBeLessThanOrEqual(390)
  for (const button of await bar.locator('.dockSteps button, .dockModes button').all())
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  for (const button of await bar.locator('.dockSteps button').all())
    expect((await button.boundingBox())!.width).toBeGreaterThanOrEqual(44)
  await expect(bar.getByRole('slider', { name: 'Year' })).toBeInViewport()
  // What the note over a wide map says is said here: an empty lawn is not a fact.
  await expect(page.locator('.legend')).toContainText('The Village in 1960 · surroundings not drawn')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('at its own address the Village keeps it, and a year just chosen goes along to the island and back', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/village?year=1960&atlaslevel=3')
  const bar = dock(page)
  await expect(bar.locator('.dockYear')).toHaveText('1960')
  await bar.getByRole('slider', { name: 'Year' }).focus()
  // Left before the address has caught up with the slider.
  await page.keyboard.press('ArrowRight')
  await page.getByRole('button', { name: 'The whole island' }).click()
  await expect(page).toHaveURL(/\/explore\?year=1961&atlaslevel=3$|\/explore\?year=1961$/)
  await expect(page.locator('.islandDock .dockYear')).toHaveText('1961')
  await page.goBack()
  await expect(page).toHaveURL(/\/village\?year=1961/)
  await expect(bar.locator('.dockYear')).toHaveText('1961')
  // The steps write the address where it is.
  await bar.getByRole('button', { name: 'Next year' }).click()
  await expect(page).toHaveURL(/\/village\?year=1962/)
  await page.goForward()
  await expect(page).toHaveURL(/\/explore\?year=1961/)
  await expect(page.locator('.islandDock .dockYear')).toHaveText('1961')
})
