import { test, expect, type Page } from '@playwright/test'
import { record } from './timeline'

// The timeline (src/components/year-ruler.tsx): one ruler of years, longer than the screen, that
// slides under a marker in the middle. These tests move it as a reader does.

const dock = (page: Page) => page.locator('.islandDock')
const flag = (page: Page) => dock(page).locator('.dockYear')
const slider = (page: Page) => dock(page).getByRole('slider', { name: 'Year' })
/** The middle of the ruler, where the marker is, and how wide a year is on it. */
async function ruler(page: Page) {
  const view = (await dock(page).locator('.rulerView').boundingBox())!
  const strip = (await dock(page).locator('.rulerStrip').boundingBox())!
  return { x: view.x + view.width / 2, y: view.y + 36, year: strip.width / (2026 - 1879), width: view.width, strip }
}
/** The year that stands under the marker, read off the ruler's own place and not off the page. */
async function under(page: Page) {
  const { x, year, strip } = await ruler(page)
  return 1879 + (x - strip.x) / year
}
const rests = (page: Page, year: number) => expect.poll(async () => Math.abs((await under(page)) - year), { timeout: 15000 }).toBeLessThan(0.03)
async function open(page: Page, address: string, viewport = { width: 1440, height: 900 }) {
  await page.setViewportSize(viewport)
  await page.goto(address)
  await expect(page.getByRole('button', { name: 'Map help' })).toBeVisible()
}

test('The ruler is far longer than the screen, with its years written and its records marked', async ({ page }) => {
  for (const [viewport, least] of [
    [{ width: 1440, height: 900 }, 14],
    [{ width: 390, height: 844 }, 18],
  ] as const) {
    await open(page, '/explore?year=1950', viewport)
    const { year, width, strip } = await ruler(page)
    expect(year).toBeGreaterThanOrEqual(least)
    expect(strip.width).toBeGreaterThan(width * 2)
    await rests(page, 1950)
    await expect(flag(page)).toHaveText('1950')
  }
  // Every fifth year is written, and the records are on the ruler and nowhere else.
  await expect(dock(page).locator('.rulerScale span')).toHaveText(Array.from({ length: 30 }, (_, i) => String(1880 + i * 5)))
  await expect(page.getByRole('group', { name: 'Years with dated records' })).toHaveCount(1)
  await expect(dock(page).locator('.rulerMarks button')).toHaveCount(21)
})

test('Dragged, it goes with the hand, year by year, and comes to rest on a whole year', async ({ page }) => {
  await open(page, '/explore?year=1950')
  const { x, y, year } = await ruler(page)
  await page.mouse.move(x, y)
  await page.mouse.down()
  // The first few pixels only make it a drag. Ten years and a third to the right is ten years back.
  await page.mouse.move(x + 6, y)
  await page.mouse.move(x + 6 + year * 5, y, { steps: 5 })
  await expect(flag(page)).toHaveText('1945')
  await page.mouse.move(x + 6 + year * 10.33, y, { steps: 5 })
  await expect(flag(page)).toHaveText('1940')
  // Held still before it is let go, it is not thrown.
  await page.waitForTimeout(250)
  await page.mouse.up()
  await rests(page, 1940)
  await expect(slider(page)).toHaveValue('1940')
  await expect(page).toHaveURL(/year=1940/)
  // The arrow keys go on from there.
  await page.keyboard.press('ArrowRight')
  await expect(flag(page)).toHaveText('1941')
  await rests(page, 1941)
})

test('Thrown, it carries on past the hand, tells the years as they pass and stops on one', async ({ page, context }) => {
  await open(page, '/explore?year=1990')
  const { x, y, year } = await ruler(page)
  // A throw of a tenth of a second, sent as a mouse sends it: at its own times, however busy the page is drawing.
  const mouse = await context.newCDPSession(page)
  const start = Date.now() / 1000
  const send = (type: 'mousePressed' | 'mouseMoved' | 'mouseReleased', at: number, ms: number) =>
    mouse.send('Input.dispatchMouseEvent', { type, x: at, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, timestamp: start + ms / 1000 })
  await Promise.all([
    send('mousePressed', x - 200, 0),
    ...Array.from({ length: 12 }, (_, i) => send('mouseMoved', x - 200 + (i + 1) * 20, (i + 1) * 8)),
    send('mouseReleased', x + 40, 100),
  ])
  // The hand moved it ten years, and it goes on well past them.
  await expect.poll(() => under(page), { timeout: 15000 }).toBeLessThan(1990 - 240 / year - 10)
  await expect
    .poll(async () => {
      const at = await under(page)
      await page.waitForTimeout(150)
      return Math.abs(at - (await under(page))) + Math.abs(at - Math.round(at))
    }, { timeout: 15000 })
    .toBeLessThan(0.04)
  const at = Math.round(await under(page))
  await expect(slider(page)).toHaveValue(String(at))
  await expect(page).toHaveURL(new RegExp('year=' + at))
})

test('It gives a little at its ends and comes back', async ({ page }) => {
  await open(page, '/explore?year=2025')
  const { x, y } = await ruler(page)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 400, y, { steps: 6 })
  await expect(flag(page)).toHaveText('Today')
  const pulled = await under(page)
  expect(pulled).toBeGreaterThan(2026)
  expect(pulled).toBeLessThan(2028)
  await page.mouse.up()
  await rests(page, 2026)
  await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Today, 2026')
})

test('A tap brings a year to the marker, a tap on a record opens it, and a drag that ends on one does not', async ({ page }) => {
  await open(page, '/explore?year=1930')
  let { x, y, year } = await ruler(page)
  // 1932 has no record: the plain ruler is pressed.
  await page.mouse.click(x + year * 2, y)
  await expect(flag(page)).toHaveText('1932')
  await rests(page, 1932)
  // 1938 has, six years on. It is kept in the browser's history, like opening any record.
  await record(page, '1938').click()
  await expect(flag(page)).toHaveText('1938')
  await expect(record(page, '1938')).toHaveAttribute('aria-pressed', 'true')
  await rests(page, 1938)
  await page.goBack()
  await expect(flag(page)).toHaveText('1932')
  await rests(page, 1932)
  // A drag of four years that starts and ends on the mark of 1934 is a drag.
  ;({ x, y, year } = await ruler(page))
  await page.mouse.move(x + year * 2, y)
  await page.mouse.down()
  await page.mouse.move(x + year * 2 - 6, y)
  await page.mouse.move(x + year * 2 - 6 - year * 4, y, { steps: 6 })
  await page.waitForTimeout(250)
  await page.mouse.up()
  await expect(flag(page)).toHaveText('1936')
  await rests(page, 1936)
})

test('A trackpad moves it sideways, and a mouse wheel a year at a time', async ({ page }) => {
  await open(page, '/explore?year=1950')
  const { x, y, year } = await ruler(page)
  await page.mouse.move(x, y)
  for (let i = 0; i < 5; i++) await page.mouse.wheel(year, 0)
  await expect(flag(page)).toHaveText('1955')
  await rests(page, 1955)
  await page.mouse.wheel(0, -100)
  await expect(flag(page)).toHaveText('1954')
  await rests(page, 1954)
  await expect(page).toHaveURL(/year=1954/)
  // The page did not go back or scroll.
  expect(await page.evaluate(() => [scrollX, scrollY])).toEqual([0, 0])
})

test('Every key works on it, and the ruler follows', async ({ page }) => {
  await open(page, '/explore?year=1950')
  await slider(page).focus()
  for (const [key, year] of [
    ['ArrowLeft', 1949],
    ['ArrowRight', 1950],
    ['PageDown', 1952],
    ['PageUp', 1942],
    ['End', 2026],
    ['Home', 1879],
  ] as const) {
    await page.keyboard.press(key)
    await expect(slider(page)).toHaveValue(String(year))
    await rests(page, year)
  }
  // The keys are the slider's, and its outline shows where they go.
  expect(await dock(page).locator('.ruler').evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid')
  // The Tab key goes from the step back to the ruler to the step on: the marks are not stops.
  await page.keyboard.press('Tab')
  await expect(dock(page).getByRole('button', { name: 'Next dated record, 1921' })).toBeFocused()
})

test('With reduced motion the year is there at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, '/explore?year=1950')
  await slider(page).focus()
  const at = await page.evaluate(async () => {
    const strip = document.querySelector<HTMLElement>('.rulerStrip')!
    const before = strip.style.transform
    const changes = new Set<string>()
    new MutationObserver(() => changes.add(strip.style.transform)).observe(strip, { attributes: true })
    document.querySelector<HTMLElement>('.rulerMarks button')!.click()
    await new Promise((done) => setTimeout(done, 1200))
    return { before, changes: [...changes] }
  })
  // One move, from 1950 to 1879, and nothing in between.
  expect(at.changes).toHaveLength(1)
  expect(at.changes[0]).not.toBe(at.before)
  await rests(page, 1879)
})

test('On a phone a finger slides it and throws it, and a tap brings a year', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  await page.goto('/explore?year=1950')
  await expect(page.getByRole('button', { name: 'Map help' })).toBeVisible()
  const { x, y, year } = await ruler(page)
  const touch = await context.newCDPSession(page)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: number) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints: at === undefined ? [] : [{ x: at, y }] })
  await send('touchStart', x)
  for (let i = 1; i <= 8; i++) await send('touchMove', x + i * 10)
  await page.waitForTimeout(250)
  await send('touchMove', x + 80)
  await send('touchEnd')
  // Eighty pixels, less those that made it a drag, at 24 to a year.
  await expect(flag(page)).toHaveText(/^194[67]$/)
  const rested = Number(await flag(page).textContent())
  await rests(page, rested)
  await page.touchscreen.tap(x + year * 3, y)
  await expect(flag(page)).toHaveText(String(rested + 3))
  await rests(page, rested + 3)
  // The step buttons take a finger as well.
  await dock(page).getByRole('button', { name: /^Next dated record/ }).tap()
  await expect(flag(page)).toHaveText('1952')
  await context.close()
})

test('The Village has the same ruler', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/village?year=1960')
  const bar = page.locator('.timeDock')
  await expect(page.getByRole('button', { name: 'Map help' })).toBeVisible()
  const view = (await bar.locator('.rulerView').boundingBox())!
  const year = (await bar.locator('.rulerStrip').boundingBox())!.width / (2026 - 1925)
  expect(year).toBeGreaterThanOrEqual(14)
  const [x, y] = [view.x + view.width / 2, view.y + 36]
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 6, y)
  await page.mouse.move(x - 6 - year * 7, y, { steps: 7 })
  await page.waitForTimeout(250)
  await page.mouse.up()
  await expect(bar.locator('.dockYear')).toHaveText('1967')
  await expect(page).toHaveURL(/year=1967/)
  await page.mouse.click(x + year * 3, y)
  await expect(bar.locator('.dockYear')).toHaveText('1970')
})
