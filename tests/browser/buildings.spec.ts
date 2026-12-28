import { test, expect, type Page } from '@playwright/test'

// The address's query, whatever its order.
const query = (page: Page) => Object.fromEntries(new URL(page.url()).searchParams)

test('the home page strip opens a building in the Village', async ({ page }) => {
  await page.goto('/')
  const strip = page.locator('.villageStrip')
  await expect(strip.getByRole('link', { name: 'View all buildings' })).toHaveAttribute(
    'href',
    '/explore?view=village',
  )
  await expect(strip.locator('article')).toHaveCount(18)
  await expect(strip).toContainText('Now: Davis Islands Pharmacy')
  await strip.getByRole('link', { name: /238 E Davis Blvd · Bay Isle Building/ }).click()
  await expect(page).toHaveURL(/\/explore\?view=village&building=bld-0005$/)
  const record = page.locator('.recordDrawer[data-building="bld-0005"]')
  await expect(record.locator('h2')).toHaveText('Bay Isle Building')
  await expect(record.locator('.rdMeta')).toContainText('238 E Davis Blvd')
  await expect(record.locator('.otherNames')).toContainText('Bay Isle Commercial Building')
})

test('the list leads to a building’s story and back', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/village')
  const rows = page.locator('.buildingRow')
  const map = page.locator('.mapWrap')
  await expect(rows).toHaveCount(18)
  await expect(rows.first()).toContainText('201 E Davis Blvd')
  await expect(rows.last()).toContainText('340 E Davis Blvd')
  const wide = (await map.boundingBox())!.width
  // The filter covers past businesses and says which one matched.
  const filter = page.getByRole('searchbox', { name: /Filter buildings/ })
  await filter.fill("yeoman's")
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('Matches Yeoman')
  await rows.click()
  await expect(page).toHaveURL(/building=bld-0029$/)
  const panel = page.locator('.recordDrawer')
  await expect(panel.locator('.stayEntry')).toHaveCount(4)
  const share = (await page.locator('.legend').boundingBox())!.width / 1440
  expect(share).toBeGreaterThan(0.45)
  expect(share).toBeLessThan(0.5)
  expect((await map.boundingBox())!.width).toBeLessThan(wide)
  // Opening an entry shows its note and every record of it.
  const pub = panel.locator('[data-occupancy="occ-0060"]')
  await expect(pub.getByText(/registered at 236/)).toBeHidden()
  await pub.locator('summary').click()
  await expect(pub.getByText(/registered at 236/)).toBeVisible()
  await expect(pub.locator('.records li')).not.toHaveCount(0)
  // The neighbours are one step away, and the last building has nothing after it.
  await panel
    .getByRole('button', { name: /Next building/ })
    .first()
    .click()
  await expect(page).toHaveURL(/building=bld-0005$/)
  await expect(panel.locator('.stayEntry')).toHaveCount(15)
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/village$/)
  // The filter is as it was, and the map has its width back.
  await expect(filter).toHaveValue("yeoman's")
  expect((await map.boundingBox())!.width).toBe(wide)
  await page.goBack()
  await expect(page).toHaveURL(/building=bld-0005$/)
  await panel.getByRole('button', { name: 'All buildings' }).first().click()
  await expect(panel).toHaveCount(0)
  await page.goto('/village?building=bld-0034')
  await expect(panel.getByRole('button', { name: /Next building/ }).first()).toBeDisabled()
  expect(errors).toEqual([])
})

test('a past year never borrows from today', async ({ page }) => {
  await page.goto('/village?year=1930&building=bld-0005')
  const panel = page.locator('.recordDrawer')
  await expect(panel.getByRole('heading', { level: 2 })).toContainText('Bay Isle')
  // No business is known from 1930, so none is named, least of all today's.
  await expect(panel.locator('.villageNow')).toHaveCount(0)
  await expect(panel.locator('.pcLead .pcDate')).toHaveText('June 16, 1926')
  // 304 was first photographed about 1960, so in 1957 its record says the photographs are later.
  await page.goto('/village?year=1957&building=bld-0031')
  await expect(panel.locator('.pcLead')).toContainText('later than 1957')
  await expect(panel.locator('.pcLead .pcDate')).not.toHaveText(/19[0-5]\d/)
  // Changing the period keeps the building open.
  await page.getByRole('button', { name: 'Present', exact: true }).click()
  await expect(page).toHaveURL(/\/village\?/)
  await expect.poll(() => query(page)).toEqual({ building: 'bld-0031' })
  await expect(panel.getByRole('heading', { name: 'In the building now' })).toBeVisible()
})

test('the map and the list point at the same building', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/village')
  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible()
  const box = (await page.locator('canvas').boundingBox())!
  const pointed = page.locator('.buildingRow.pointed')
  // Cross the Village on the map until a building is under the pointer.
  await expect(async () => {
    for (let y = 0.3; y < 0.8; y += 0.05)
      for (let x = 0.3; x < 0.75; x += 0.05) {
        await page.mouse.move(box.x + box.width * x, box.y + box.height * y)
        await page.waitForTimeout(50)
        if (await pointed.count()) return
      }
    throw Error('no building under the pointer')
  }).toPass()
  await expect(pointed).toBeInViewport()
  const id = await pointed.getAttribute('data-building')
  await page.mouse.down()
  await page.mouse.up()
  await expect(page).toHaveURL(new RegExp('building=' + id + '$'))
})

test('a building’s story reads without the map', async ({ page }) => {
  await page.route('**/atlas.json', (r) => r.abort())
  await page.goto('/village?building=bld-0026')
  await expect(page.locator('.stayEntry')).toHaveCount(22)
  await page.getByRole('button', { name: 'All buildings' }).first().click()
  await expect(page.locator('.buildingRow')).toHaveCount(18)
})

test('on a phone the map sits above a full-height sheet', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/village')
  await page.getByRole('button', { name: 'Places', exact: true }).click()
  await page.locator('.buildingRow[data-building="bld-0028"]').click()
  await expect(page.locator('.recordDrawer h2')).toHaveText('Davis Islands Pharmacy')
  const map = (await page.locator('.mapWrap').boundingBox())!
  const sheet = (await page.locator('.legend').boundingBox())!
  expect(map.y).toBeLessThan(sheet.y)
  expect(map.height).toBeGreaterThan(270)
  expect(sheet.height).toBeLessThanOrEqual(844 * 0.55)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  // Entries with a photograph must not widen the page either.
  await page.goto('/village?building=bld-0005')
  await expect(page.locator('.stayEntry')).toHaveCount(15)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  // The record scrolls in its sheet to its end, over the bar at the foot, and the page itself does not.
  const last = page.locator('.legend .stayEntry').last()
  await last.scrollIntoViewIfNeeded()
  const [end, bar] = [(await last.boundingBox())!, (await page.locator('.phoneBar').boundingBox())!]
  expect(end.y + Math.min(end.height, 40)).toBeLessThanOrEqual(bar.y)
  expect(bar.y + bar.height).toBe(844)
  expect(await page.evaluate(() => [document.documentElement.scrollHeight, window.scrollY])).toEqual([844, 0])
})

test('the home page strip turns through every building', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  const strip = page.locator('.villageStrip')
  const back = strip.getByRole('button', { name: 'Previous buildings' })
  const next = strip.getByRole('button', { name: 'Next buildings' })
  const at = strip.locator('.position')
  // It opens at the Bay Isle building, with the start of the street to its left.
  await expect(at).toHaveText('13–15 of 18')
  await expect(strip.locator('article').nth(12)).toHaveAttribute('data-building', 'bld-0005')
  for (const text of ['10–12', '7–9', '4–6', '1–3']) {
    await back.click()
    await expect(at).toHaveText(text + ' of 18')
  }
  await expect(back).toBeDisabled()
  for (const text of ['4–6', '7–9', '10–12', '13–15', '16–18']) {
    await next.click()
    await expect(at).toHaveText(text + ' of 18')
  }
  await expect(next).toBeDisabled()
  await back.click()
  await expect(at).toHaveText('13–15 of 18')
  await strip.getByRole('list').focus()
  await page.keyboard.press('Home')
  await expect(at).toHaveText('1–3 of 18')
  await page.keyboard.press('ArrowRight')
  await expect(at).toHaveText('2–4 of 18')
  // On a phone one card and part of the next are in view, and the page does not widen.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(at).toHaveText('13 of 18')
  await next.click()
  await expect(at).toHaveText('14 of 18')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('a photograph on a business card opens the gallery, and Escape closes only that', async ({ page }) => {
  // The photograph is on the University of South Florida library's site. It is answered here, so that the test does not wait on
  // that site: refused, the gallery rightly says "Preview unavailable" and there is no picture to measure.
  await page.route('https://digitalcommons.usf.edu/**', (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"/>' }),
  )
  await page.goto('/village?building=bld-0005')
  const card = page.locator('[data-occupancy="occ-0018"]')
  await expect(card.locator('.photoDate').first()).toHaveText('About 1973')
  await card.getByRole('button', { name: /Open in the gallery/ }).first().click()
  const view = page.getByRole('dialog', { name: /All photos and media · 238 E Davis Blvd/ })
  await expect(view).toBeVisible()
  await expect(view).toContainText('CC BY 3.0')
  // The whole picture is shown, not the crop used on the card.
  const shape = (el: Element) => getComputedStyle(el).aspectRatio
  expect(await view.locator('.zoomImage img').evaluate(shape)).toBe('auto')
  // Arrows move through every item, with its credit on each.
  const at = view.locator('output')
  const before = await at.textContent()
  await page.keyboard.press('ArrowRight')
  await expect(at).not.toHaveText(before!)
  await expect(view.locator('.slideMeta .photoCredit')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(view).toHaveCount(0)
  await expect.poll(() => query(page)).toEqual({ building: 'bld-0005' })
})

test('a building page shows its photographs over time, and never an FDOT frame', async ({ page }) => {
  await page.goto('/village?building=bld-0005')
  // Folded in the compact record, under its own heading.
  await page.locator('.villagePhotos summary').click()
  const timeline = page.locator('.photoTimeline')
  await expect(timeline.getByRole('heading', { name: '1920s' })).toBeVisible()
  await expect(timeline.locator('[data-display="restricted_reference"]').first()).toContainText('1965 aerial')
  await expect(page.locator('[data-display="restricted_reference"] img')).toHaveCount(0)
  await expect(page.locator('[data-display="aerial_crop_pending"] img')).toHaveCount(0)
  // A street view from a business's years is worded as the address, never as a photo of the business.
  await expect(page.locator('.atCapture').first()).toContainText('The address in ')
})
