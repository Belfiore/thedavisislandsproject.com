import { test, expect, type Page } from '@playwright/test'

// The time of day on today's map (src/atlas/island-time.tsx, DayClock): one bar, always in sight,
// with the time, a slider and "Now". A chosen time is kept in the address as `at=2026-12-19T21:00`,
// in Tampa time; with no `at` the map is live.

const night = '/explore?at=2026-12-19T21:00'
const clock = (page: Page) => page.getByRole('group', { name: 'Time of day in Tampa' })
const slider = (page: Page) => clock(page).getByRole('slider', { name: 'Time of day' })
const now = (page: Page) => clock(page).getByRole('button', { name: /^Now/ })

test('A chosen time is read as text, moved by keyboard and kept in the address', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(night)
  await expect(clock(page)).toContainText('9:00 PM')
  await expect(clock(page)).toContainText('Night')
  await expect(slider(page)).toHaveAttribute('aria-valuetext', /^9:00 PM, Night/)
  await expect(slider(page)).toHaveAttribute('title', 'Sunrise 7:16 AM, sunset 5:38 PM')
  await expect(now(page)).toHaveAttribute('aria-pressed', 'false')

  // Left and right are five minutes, Page Up an hour, Home the start of the day. The date stays the address's.
  await slider(page).focus()
  await page.keyboard.press('ArrowRight')
  await expect(clock(page)).toContainText('9:05 PM')
  await expect(page).toHaveURL(/at=2026-12-19T21(:|%3A)05/)
  await page.keyboard.press('PageUp')
  await expect(clock(page)).toContainText('10:05 PM')
  await page.keyboard.press('Home')
  await expect(clock(page)).toContainText('12:00 AM')
  await page.keyboard.press('End')
  await expect(clock(page)).toContainText('11:59 PM')
  await expect(page).toHaveURL(/at=2026-12-19T23(:|%3A)59/)

  // "Now" follows the real time again, and the address forgets the chosen one.
  await now(page).click()
  await expect(now(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(page).not.toHaveURL(/at=/)
  await expect(clock(page).locator('.dayDate')).toHaveCount(0)
})

test('Dragging the slider changes the time at once, to the nearest five minutes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(night)
  const box = (await slider(page).boundingBox())!
  const y = box.y + box.height / 2
  // The middle of the track is noon. The thumb's own width is left out of the track at either end.
  const at = (share: number) => box.x + 12 + (box.width - 24) * share
  await page.mouse.move(at(21 / 24), y)
  await page.mouse.down()
  await page.mouse.move(at(0.6), y, { steps: 4 })
  const read = clock(page).locator('.dayTime')
  // The words beside it change as it goes, and it stays where it is.
  await expect(read).not.toHaveText('9:00 PM')
  await page.mouse.move(at(0.5), y, { steps: 4 })
  await expect(read).toHaveText(/^(11:5[05]|12:0[05]|12:10) (AM|PM)$/)
  expect(await slider(page).boundingBox()).toEqual(box)
  await page.mouse.up()
  expect(await read.textContent()).toMatch(/:\d[05] /)
  await expect(page).toHaveURL(/at=2026-12-19T1[12]/)
})

test('The bar is all there is: nothing to open, and none of what it used to hold', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const address of [night, '/village?at=2026-12-19T21:00']) {
    await page.goto(address)
    await expect(slider(page)).toBeVisible()
    // The one button is "Now".
    await expect(clock(page).getByRole('button')).toHaveCount(1)
    await expect(clock(page).locator('[aria-expanded]')).toHaveCount(0)
    await expect(page.getByRole('switch', { name: 'Map life' })).toHaveCount(0)
    await expect(page.locator('.atlas')).not.toContainText('The buildings are today’s on every date')
    // Nor a note of what today's map is, on the island or in the Village.
    await expect(page.locator('.mapWrap')).not.toContainText(/±5 m|Modern map/)
    await expect(page.locator('.landNote, .streetNote, .mapNote')).toHaveCount(0)
  }
  // Today's accuracy is in the sidebar still.
  await page.goto('/explore')
  await expect(page.locator('.yearPanel')).toContainText('±5 m')
})

test('A time inside a listed event names it, and a time outside it does not', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  // The Holiday Lighted Boat Parade is listed for 6:15 to 8:30 PM on December 19, 2026 (calendar.ts).
  await page.goto('/explore?at=2026-12-19T19:00')
  await expect(clock(page)).toContainText('7:00 PM')
  await expect(clock(page).locator('.dayEvent')).toHaveText('Holiday Lighted Boat Parade · Sat, Dec 19, 2026 · on the Hillsborough River, outside this map')
  await page.goto(night)
  await expect(clock(page)).toContainText('9:00 PM')
  await expect(clock(page).locator('.dayEvent')).toHaveCount(0)
})

test('A past year has no time of day, and the fixed light is its own address', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?year=1927&at=2026-12-19T21:00')
  await expect(page.locator('canvas').first()).toBeVisible()
  await expect(page.locator('.dayClock')).toHaveCount(0)

  await page.goto('/explore?at=fixed')
  await expect(clock(page)).toContainText('Fixed light')
  await expect(clock(page)).toContainText('No time of day')
  await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Fixed light, no time of day')
  // Moving the slider gives the map a time.
  await slider(page).focus()
  await page.keyboard.press('Home')
  await expect(clock(page)).toContainText('12:00 AM')
})

test('With no WebGL the time and the event are still read as text', async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return /webgl/.test(type) ? null : (get as (...a: unknown[]) => unknown).call(this, type, ...rest)
    } as typeof get
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?at=2026-12-19T19:00')
  await expect(clock(page)).toContainText('7:00 PM in Tampa · Night')
  await expect(clock(page).locator('.dayEvent')).toContainText('Holiday Lighted Boat Parade')
  await expect(clock(page).getByRole('slider')).toHaveCount(0)
})

for (const [size, viewport] of [
  ['a desktop', { width: 1440, height: 900 }],
  ['a phone', { width: 390, height: 844 }],
] as const)
  test(`On ${size} every part of the bar can be pressed, and it covers none of the map’s buttons`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize(viewport)
    for (const address of ['/explore?at=2026-12-19T19:00', '/explore?view=village&at=2026-12-19T19:00', '/explore?view=village&walk=little-palm&at=2026-12-19T19:00', '/explore?year=1926', '/explore?view=village&year=1960']) {
      await page.goto(address)
      await expect(page.getByRole('button', { name: 'Map help' })).toBeVisible()
      const found = await page.evaluate(() =>
        [...document.querySelectorAll('.dayClock button, .dayClock input, .controls button, .timeDock > button, .dockSteps button, .dockModes button, .streetEntry, .lmFold, .walkBar button, .walkBar select')]
          .filter((e) => (e as HTMLElement).offsetParent !== null)
          .map((e) => {
            const r = e.getBoundingClientRect()
            const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
            return {
              name: e.getAttribute('aria-label') ?? e.textContent!.trim(),
              width: r.width,
              height: r.height,
              right: r.right,
              clear: e === top || e.contains(top),
            }
          }),
      )
      expect(found.length, address).toBeGreaterThan(8)
      for (const { name, width, height, right, clear } of found) {
        expect(height, `${address}: ${name}, height`).toBeGreaterThanOrEqual(44)
        expect(width, `${address}: ${name}, width`).toBeGreaterThanOrEqual(44)
        expect(right, `${address}: ${name}, right edge`).toBeLessThanOrEqual(viewport.width)
        expect(clear, `${address}: ${name} is covered`).toBe(true)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width)
    }
  })
