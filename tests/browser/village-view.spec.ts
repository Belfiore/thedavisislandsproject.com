import { test, expect, type Page } from '@playwright/test'

// The Village as a view of the one map: /village is its own address, /explore?view=village is the
// same view, and both are reached from a chip over East Davis, from the Village landmark and from a
// storefront on the island; and left for the whole island without reloading the map.
const archives = /digitalcollections\.hcplc\.org|wikimedia\.org|digitalcommons\.usf\.edu/
const offline = (page: Page) => page.route(archives, (route) => route.abort())
// Close over East Davis Boulevard: metres east and south of the scene's origin, zoom, bearing, tilt.
const close = 'cam=470,-480,6,0,35'
const chip = (page: Page) => page.locator('[data-village-chip]')
const nav = (page: Page) => page.getByRole('navigation', { name: 'Main' })
// Explore is a group in the header: the 3D map and the Village sit in its list, not as links of their own.
const exploreGroup = (page: Page) => nav(page).getByRole('button', { name: 'Explore' })
const explorePanel = (page: Page) => page.locator('#nav-explore')
async function openExplore(page: Page) {
  await exploreGroup(page).click()
  await expect(explorePanel(page)).toBeVisible()
}
// The address's query, whatever its order.
const query = (page: Page) => Object.fromEntries(new URL(page.url()).searchParams)

test('/village opens the view and keeps its building, year and walk', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/village?year=1952&building=bld-0005')
  await expect(page).toHaveURL(/\/village\?/)
  await expect.poll(() => query(page)).toEqual({ year: '1952', building: 'bld-0005' })
  await expect(page.locator('.recordDrawer[data-building="bld-0005"] h2')).toHaveText('Bay Isle Building')
  await expect(page).toHaveTitle('The Village · The Davis Islands Project')
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    /East Davis Boulevard, building by building/,
  )
  // The header names the view as the Village, not the island map.
  await openExplore(page)
  await expect(explorePanel(page).getByRole('link', { name: /The Village/ })).toHaveAttribute('aria-current', 'page')
  await expect(explorePanel(page).getByRole('link', { name: /The 3D map/ })).not.toHaveAttribute('aria-current', /.+/)
  await page.keyboard.press('Escape')
  await page.goto('/village?year=1952&walk=little-palm')
  await expect(page).toHaveURL(/\/village\?/)
  await expect(page).toHaveURL(/walk=little-palm/)
  // The text archive keeps its own page.
  await page.goto('/village/records')
  await expect(page).toHaveURL(/\/village\/records$/)
})

test('a chip over East Davis opens the view, and the whole island is one step back', async ({ page }) => {
  // Thirty steps on a map that keeps moving: with no graphics card each is answered a frame later, half a second.
  test.slow()
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore')
  await expect(page.locator('[data-lm-pin]:visible').first()).toBeVisible()
  // The island-wide view has no chip.
  await expect(chip(page)).toBeHidden()
  await page.goto('/explore?' + close)
  await expect(chip(page)).toBeVisible()
  await expect(page.locator('[data-nav-group="explore"]')).toHaveAttribute('data-current', 'true')
  await openExplore(page)
  await expect(explorePanel(page).getByRole('link', { name: /The 3D map/ })).toHaveAttribute('aria-current', 'page')
  await page.keyboard.press('Escape')
  // The map is not reloaded on the way in or out.
  await page.evaluate(() => ((window as unknown as { kept: boolean }).kept = true))
  const canvas = await page.locator('canvas').elementHandle()
  await chip(page).click()
  await expect(page).toHaveURL(/\/explore\?view=village$/)
  await expect(page.getByRole('heading', { level: 1, name: 'The Village' })).toBeVisible()
  await expect(page.locator('.timeDock').getByRole('button', { name: 'Past' })).toBeVisible()
  await expect(page.locator('.buildingList li.buildingRow')).toHaveCount(18)
  await openExplore(page)
  await expect(explorePanel(page).getByRole('link', { name: /The Village/ })).toHaveAttribute('aria-current', 'page')
  await page.keyboard.press('Escape')
  await expect(chip(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'The whole island' }).click()
  await expect(page).toHaveURL(/\/explore$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Davis Islands' })).toBeVisible()
  await expect(page.locator('.islandDock')).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { kept?: boolean }).kept)).toBe(true)
  expect(await canvas!.evaluate((el) => el.isConnected)).toBe(true)
  // The browser's Back returns to the view.
  await page.goBack()
  await expect(page).toHaveURL(/view=village/)
  await expect(page.getByRole('heading', { level: 1, name: 'The Village' })).toBeVisible()
})

test('the chip keeps the year from 1925, and is not offered before the Village', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?year=1952&' + close)
  await chip(page).click()
  await expect(page).toHaveURL(/view=village&year=1952$/)
  await expect(page.locator('.timeDock .dockYear')).toHaveText('1952')
  // Leaving keeps the year on the island.
  await page.getByRole('button', { name: 'The whole island' }).click()
  await expect(page).toHaveURL(/\/explore\?year=1952$/)
  await page.goto('/explore?year=1921&' + close)
  await expect(page.locator('[data-lm-pin]').first()).toBeAttached()
  await expect(chip(page)).toHaveCount(0)
})

test('the Village landmark and the header lead to the view', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?landmark=the-village-east-davis-blvd')
  const link = page.getByRole('link', { name: 'Every Village building and business' })
  await expect(link).toHaveAttribute('href', '/explore?view=village')
  await link.click()
  await expect(page).toHaveURL(/\/explore\?view=village$/)
  await expect(page.locator('.buildingList li.buildingRow')).toHaveCount(18)
  await page.goto('/houses')
  await openExplore(page)
  await explorePanel(page).getByRole('link', { name: /The Village/ }).click()
  await expect(page).toHaveURL(/\/village$/)
  await expect(page.getByRole('heading', { level: 1, name: 'The Village' })).toBeVisible()
})

test('on a phone the view has its way back and the chip fits the map', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/explore?' + close)
  await expect(chip(page)).toBeVisible()
  const map = (await page.locator('.mapWrap').boundingBox())!
  const box = (await chip(page).boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(map.x)
  expect(box.x + box.width).toBeLessThanOrEqual(map.x + map.width)
  // Clear of the bottom bar that opens Places, Time and Layers.
  const bar = (await page.locator('.phoneBar').boundingBox())!
  expect(box.y + box.height).toBeLessThanOrEqual(bar.y)
  // And of the words over it.
  const words = (await page.locator('.touchHint').boundingBox())!
  expect(box.y + box.height).toBeLessThanOrEqual(words.y)
  await chip(page).click()
  await expect(page).toHaveURL(/view=village/)
  await expect(page.getByRole('button', { name: 'The whole island' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toEqual(390)
})

test('a landmark or event opened from the view opens on the island, and Back returns', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?view=village')
  await expect(page.locator('.buildingList li.buildingRow')).toHaveCount(18)
  // The Village landmark is the view itself, so its pin is not drawn there; the others are.
  await expect(page.locator('[data-lm-pin="the-village-east-davis-blvd"]')).toHaveCount(0)
  await expect(page.locator('[data-lm-pin]').first()).toBeAttached()
  // An event's record is on the island.
  await page.locator('[data-event-pin="coliseum-fire-1967"]').evaluate((el) => (el as HTMLButtonElement).click())
  await expect.poll(() => query(page).place).toBe('coliseum-fire-1967')
  expect(query(page).view).toBeUndefined()
  await expect(page.locator('[data-event-pin="coliseum-fire-1967"]')).toHaveAttribute('aria-pressed', 'true')
  await page.goBack()
  await expect.poll(() => query(page)).toEqual({ view: 'village' })
  await expect(page.getByRole('heading', { level: 1, name: 'The Village' })).toBeVisible()
  // So is a landmark's.
  const pin = page.locator('[data-lm-pin]').first()
  const slug = await pin.getAttribute('data-lm-pin')
  await pin.evaluate((el) => (el as HTMLButtonElement).click())
  await expect.poll(() => query(page).landmark).toBe(slug)
  expect(query(page).view).toBeUndefined()
  await page.goBack()
  await expect.poll(() => query(page)).toEqual({ view: 'village' })
})

test('a Village storefront on the island opens its building’s record in the view', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  // Straight over the Bay Isle Building, 238 East Davis, close enough to fill the map with it.
  await page.goto('/explore?cam=435,-473,30,0,70')
  await expect(chip(page)).toBeVisible()
  const box = (await page.locator('canvas').boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect.poll(() => query(page)).toEqual({ view: 'village', building: 'bld-0005' })
  await expect(page.locator('.recordDrawer[data-building="bld-0005"] h2')).toHaveText('Bay Isle Building')
})
