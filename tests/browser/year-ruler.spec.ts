import { test, expect, type CDPSession, type Page } from '@playwright/test'
import { openTime, record } from './timeline'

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
// A machine with no graphics card draws each year the ruler passes in half a second, and the map no longer rests there: allow for it.
const rests = (page: Page, year: number) => expect.poll(async () => Math.abs((await under(page)) - year), { timeout: 45000 }).toBeLessThan(0.03)
async function open(page: Page, address: string, viewport = { width: 1440, height: 900 }) {
  await page.setViewportSize(viewport)
  await page.goto(address)
  await expect(page.getByRole('button', { name: 'Map help' })).toBeVisible()
}
/**
 * A throw of a tenth of a second and 240 pixels, to the right for `way` 1, sent as a mouse sends it: at its own
 * times, however busy the page is drawing. Shows what the page does with it, not what the test machine does.
 */
async function toss(page: Page, mouse: CDPSession, way: 1 | -1) {
  const { x, y } = await ruler(page)
  const start = Date.now() / 1000
  const send = (type: 'mousePressed' | 'mouseMoved' | 'mouseReleased', at: number, ms: number) =>
    mouse.send('Input.dispatchMouseEvent', { type, x: at, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, timestamp: start + ms / 1000 })
  const from = x - way * 200
  await Promise.all([
    send('mousePressed', from, 0),
    ...Array.from({ length: 12 }, (_, i) => send('mouseMoved', from + way * (i + 1) * 20, (i + 1) * 8)),
    send('mouseReleased', from + way * 240, 100),
  ])
}
/** Waits until the ruler has stood still on a whole year, and says which. */
async function stopped(page: Page) {
  await expect
    .poll(async () => {
      const at = await under(page)
      await page.waitForTimeout(150)
      return Math.abs(at - (await under(page))) + Math.abs(at - Math.round(at))
    }, { timeout: 45000 })
    .toBeLessThan(0.04)
  return Math.round(await under(page))
}
/** From here on, writes down where the ruler stands at every frame. `seen` gives the years. */
const watch = (page: Page) =>
  page.evaluate(() => {
    const [view, strip] = ['.rulerView', '.rulerStrip'].map((s) => document.querySelector('.timeDock ' + s)!)
    const places: number[] = ((window as unknown as { places: number[] }).places = [])
    const look = () => {
      const [v, s] = [view.getBoundingClientRect(), strip.getBoundingClientRect()]
      places.push(1879 + ((v.x + v.width / 2 - s.x) / s.width) * (2026 - 1879))
      requestAnimationFrame(look)
    }
    look()
  })
const seen = (page: Page) => page.evaluate(() => (window as unknown as { places: number[] }).places)

test('The ruler is far longer than the screen, with its years written and its records marked', async ({ page }) => {
  for (const [viewport, least] of [
    [{ width: 1440, height: 900 }, 14],
    [{ width: 390, height: 844 }, 18],
  ] as const) {
    await open(page, '/explore?year=1950', viewport)
    if (viewport.width < 741) await openTime(page)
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
  test.slow()
  await open(page, '/explore?year=1990')
  const { year } = await ruler(page)
  const mouse = await context.newCDPSession(page)
  await toss(page, mouse, 1)
  // The hand moved it ten years, and it goes on well past them.
  await expect.poll(() => under(page), { timeout: 15000 }).toBeLessThan(1990 - 240 / year - 10)
  const at = await stopped(page)
  await expect(slider(page)).toHaveValue(String(at))
  await expect(page).toHaveURL(new RegExp('year=' + at))

  // Thrown again the moment it has come to rest, it goes as far, and never turns back.
  await page.keyboard.press('End')
  await rests(page, 2026)
  await watch(page)
  await toss(page, mouse, 1)
  const again = await stopped(page)
  expect(Math.abs(2026 - again - (1990 - at))).toBeLessThanOrEqual(4)
  const places = await seen(page)
  expect(Math.max(...places.map((p, i) => (i ? p - places[i - 1] : 0)))).toBeLessThan(0.6)
})

test('What is chosen while it runs is the last word: a step, a key, or the browser’s Back', async ({ page, context }) => {
  test.slow()
  await open(page, '/explore?year=2010')
  const mouse = await context.newCDPSession(page)
  // A step to a record, in the middle of a throw. The year goes from the one on the screen to the record's.
  await toss(page, mouse, 1)
  await expect.poll(async () => Number(await flag(page).textContent())).toBeLessThan(1996)
  await watch(page)
  const step = dock(page).getByRole('button', { name: /^Previous dated record/ })
  await step.dispatchEvent('click')
  await rests(page, Number(await flag(page).textContent()))
  const chosen = await stopped(page)
  await expect(dock(page).locator('.rulerMarks button[aria-pressed="true"]')).toHaveAttribute('aria-label', String(chosen))
  expect(Math.max(...(await seen(page)))).toBeLessThan(1997)
  // The same with the key for it.
  await page.keyboard.press('End')
  await rests(page, 2026)
  await toss(page, mouse, 1)
  await expect.poll(async () => Number((await flag(page).textContent())!.replace('Today', '2026'))).toBeLessThan(2016)
  await watch(page)
  await page.keyboard.press('PageUp')
  const paged = await stopped(page)
  await expect(dock(page).locator('.rulerMarks button[aria-pressed="true"]')).toHaveAttribute('aria-label', String(paged))
  expect(Math.max(...(await seen(page)))).toBeLessThan(2017)

  // Back in the middle of a throw: the year before it, and the address of that year as it was.
  await page.goto('/explore?year=1930')
  await expect(page.getByRole('button', { name: 'Map help' })).toBeVisible()
  await record(page, '1934').click()
  await expect(page).toHaveURL(/year=1934/)
  await rests(page, 1934)
  await toss(page, mouse, -1)
  await expect.poll(async () => Number(await flag(page).textContent())).toBeGreaterThan(1940)
  await page.goBack()
  await expect(flag(page)).toHaveText('1930')
  await rests(page, 1930)
  await page.waitForTimeout(600)
  await expect(flag(page)).toHaveText('1930')
  await expect(page).toHaveURL(/year=1930/)
})

test('A link followed while it runs is followed, and the year it ran to does not come after', async ({ page, context }) => {
  await open(page, '/explore?year=2010')
  const mouse = await context.newCDPSession(page)
  const running = () => expect.poll(async () => Number(await flag(page).textContent())).toBeLessThan(2000)
  const village = page.getByRole('group', { name: 'The Village through time' }).locator('.dockYear')
  const nav = page.getByRole('navigation', { name: 'Main' })
  // To the same map: the Village opens on its own year, today, and stays there.
  await toss(page, mouse, 1)
  await running()
  await nav.getByRole('link', { name: /^The Village/, includeHidden: true }).dispatchEvent('click')
  await expect(village).toHaveText('Today')
  await page.waitForTimeout(2500)
  await expect(village).toHaveText('Today')
  expect(new URL(page.url()).searchParams.get('year')).toBeNull()
  // To another page: the reader gets there and is not called back.
  await open(page, '/explore?year=2010')
  await toss(page, mouse, 1)
  await running()
  await page.getByRole('link', { name: 'See every place as a list' }).first().dispatchEvent('click')
  await expect(page).toHaveURL(/\/places/)
  await page.waitForTimeout(2500)
  await expect(page).toHaveURL(/\/places/)
})

test('A record opened while it runs stays open, in the year it was opened in', async ({ page, context }) => {
  await open(page, '/explore?year=2010')
  const mouse = await context.newCDPSession(page)
  await toss(page, mouse, 1)
  await expect.poll(async () => Number(await flag(page).textContent())).toBeLessThan(2000)
  await page.locator('[data-lm-pin]').first().dispatchEvent('click')
  await expect(page).toHaveURL(/landmark=/)
  const year = await stopped(page)
  await page.waitForTimeout(600)
  await expect(flag(page)).toHaveText(String(year))
  await expect(page).toHaveURL(new RegExp(`landmark=.*year=${year}|year=${year}.*landmark=`))
})

test('A button let go where the page does not hear of it does not leave the ruler stuck to the hand', async ({ page }) => {
  await open(page, '/explore?year=1950')
  const { x, y, year } = await ruler(page)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 6, y)
  await page.mouse.move(x + 6 + year * 4.4, y, { steps: 4 })
  await expect(flag(page)).toHaveText('1946')
  // The next the page hears is the mouse moving with no button down.
  await page.locator('.islandDock .rulerView').evaluate((view, at) => {
    view.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, pointerType: 'mouse', buttons: 0, ...at }))
  }, { clientX: x + 200, clientY: y })
  await rests(page, 1946)
  await page.mouse.move(x - 200, y)
  await rests(page, 1946)
  await page.mouse.up()
  await rests(page, 1946)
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
  // The keys go on from the ruler, not from a mark that may slide out of sight.
  await expect(slider(page)).toBeFocused()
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
  // A press just beside a mark that wanders on to it is still a tap.
  const mark = (await record(page, '1938').boundingBox())!
  await page.mouse.move(mark.x - 1.5, y)
  await page.mouse.down()
  await page.mouse.move(mark.x + 1.5, y)
  await page.mouse.up()
  await expect(flag(page)).toHaveText(/^193[78]$/)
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
  // There is no record before the first: Page Up stays, and does not jump as the browser's own would.
  await page.keyboard.press('PageUp')
  await expect(slider(page)).toHaveValue('1879')
  await page.keyboard.press('End')
  await rests(page, 2026)
  await page.keyboard.press('PageDown')
  await expect(slider(page)).toHaveValue('2026')
  await page.keyboard.press('Home')
  await rests(page, 1879)
  // The year is read out once, when it settles, and not on the flag as well.
  await expect(flag(page)).toHaveAttribute('aria-live', 'off')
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
  await openTime(page)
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
