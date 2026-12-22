import { test, expect } from '@playwright/test'

// The time of day on today's map (src/atlas/island-time.tsx, DayClock). A chosen time is kept in
// the address as `at=2026-12-19T21:00`, in Tampa time; with no `at` the map is live.

const night = '/explore?at=2026-12-19T21:00'

test('A chosen time is read as text, moved by keyboard and kept in the address', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(night)
  const clock = page.getByRole('group', { name: 'Time of day in Tampa' })
  const chip = clock.locator('.dayChip')
  await expect(chip).toContainText('9:00 PM')
  await expect(chip).toContainText('Night')
  await expect(chip).toContainText('Chosen time')
  await expect(chip).toHaveAttribute('aria-expanded', 'false')

  await chip.focus()
  await page.keyboard.press('Enter')
  await expect(chip).toHaveAttribute('aria-expanded', 'true')
  const slider = clock.getByRole('slider', { name: 'Time of day' })
  await expect(slider).toHaveAttribute('aria-valuetext', '9:00 PM, Night')
  await expect(clock).toContainText('Sunrise 7:16 AM · Sunset 5:38 PM')
  await expect(clock).toContainText('Movement, time-of-day activity and night lights are illustrative')

  // Left and right are five minutes, Page Up an hour, Home the start of the day.
  await slider.focus()
  await page.keyboard.press('ArrowRight')
  await expect(chip).toContainText('9:05 PM')
  await expect(page).toHaveURL(/at=2026-12-19T21(:|%3A)05/)
  // A run of arrows, faster than a paint, still moves five minutes each.
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight')
  await expect(chip).toContainText('9:35 PM')
  await expect(page).toHaveURL(/at=2026-12-19T21(:|%3A)35/)
  await page.keyboard.press('PageUp')
  await expect(chip).toContainText('10:35 PM')
  await page.keyboard.press('Home')
  await expect(chip).toContainText('12:00 AM')

  // A quick time, then the next day: the date is in the address too.
  await clock.getByRole('button', { name: 'Lunch' }).click()
  await expect(chip).toContainText('12:30 PM')
  await expect(chip).toContainText('Day')
  await clock.getByRole('button', { name: 'Next day' }).click()
  await expect(clock.locator('output')).toContainText('Dec 20, 2026')
  await expect(page).toHaveURL(/at=2026-12-20T12(:|%3A)30/)

  // Escape closes the clock and gives the chip the focus back.
  await slider.focus()
  await page.keyboard.press('Escape')
  await expect(chip).toHaveAttribute('aria-expanded', 'false')
  await expect(chip).toBeFocused()

  // "Now" follows the real time again, and the address forgets the chosen one.
  await clock.getByRole('button', { name: /^Now/ }).click()
  await expect(chip).toContainText('Live')
  await expect(page).not.toHaveURL(/at=/)
})

test('A time inside a listed event names it, and a time outside it does not', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  // The Holiday Lighted Boat Parade is listed for 6:15 to 8:30 PM on December 19, 2026 (calendar.ts).
  await page.goto('/explore?at=2026-12-19T19:00')
  const clock = page.getByRole('group', { name: 'Time of day in Tampa' })
  await expect(clock.locator('.dayChip')).toContainText('7:00 PM')
  await expect(clock.locator('.dayEvent')).toHaveText('Holiday Lighted Boat Parade · Sat, Dec 19, 2026 · on the Hillsborough River, outside this map')
  await page.goto(night)
  await expect(clock.locator('.dayChip')).toContainText('9:00 PM')
  await expect(clock.locator('.dayEvent')).toHaveCount(0)
})

test('A past year has no time of day, and the fixed light is its own address', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?year=1927&at=2026-12-19T21:00')
  await expect(page.locator('canvas').first()).toBeVisible()
  await expect(page.locator('.dayClock')).toHaveCount(0)

  await page.goto('/explore?at=fixed')
  const chip = page.locator('.dayChip')
  await expect(chip).toContainText('Fixed light')
  await expect(chip).toContainText('No time of day')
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
  const clock = page.getByRole('group', { name: 'Time of day in Tampa' })
  await expect(clock).toContainText('7:00 PM in Tampa · Night')
  await expect(clock.locator('.dayEvent')).toContainText('Holiday Lighted Boat Parade')
  await expect(clock.getByRole('slider')).toHaveCount(0)
})

test('On a phone every part of the clock is 44 px high and nothing is wider than the page', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(night)
  const chip = page.locator('.dayChip')
  await expect(chip).toContainText('9:00 PM')
  await chip.click()
  await expect(page.locator('.dayPanel')).toBeVisible()
  const sizes = await page.evaluate(() =>
    [...document.querySelectorAll('.dayClock button, .dayClock input')]
      .filter((e) => (e as HTMLElement).offsetParent !== null)
      .map((e) => {
        const r = e.getBoundingClientRect()
        return { width: Math.round(r.width), height: Math.round(r.height), right: Math.round(r.right) }
      }),
  )
  expect(sizes.length).toBeGreaterThan(8)
  for (const size of sizes) {
    expect(size.height).toBeGreaterThanOrEqual(44)
    expect(size.width).toBeGreaterThanOrEqual(44)
    expect(size.right).toBeLessThanOrEqual(390)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  // The open clock stands above the years with a record, not over them.
  const panel = (await page.locator('.dayClock').boundingBox())!
  const years = (await page.locator('.recordYears').boundingBox())!
  expect(panel.y + panel.height).toBeLessThanOrEqual(years.y)
})
