import { expect, test, type Page } from '@playwright/test'

// Taking hold of the map: with a finger, and what a change of the window does to the view that was chosen.
// The pins ride on the land, so where one stands on the screen says where the camera is.

const quiet = 'life=0&at=fixed&atlaslevel=3'

/** Where a pin stands on the page, once it has stopped moving. */
async function pin(page: Page) {
  const at = () =>
    page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('.stage [data-lon][data-always="1"], .stage [data-lm-pin]')!
      const moved = /translate3d\((-?[\d.]+)px, (-?[\d.]+)px/.exec(el.style.transform)
      return moved ? [Number(moved[1]), Number(moved[2])] : undefined
    })
  let last = ''
  await expect
    .poll(async () => {
      const now = JSON.stringify(await at())
      const still = now === last && now !== undefined && now !== 'null'
      last = now
      return still
    }, { timeout: 30000, intervals: [400] })
    .toBe(true)
  return (await at())!
}
const ready = (page: Page) => expect(page.locator('.mapState')).toHaveCount(0, { timeout: 30000 })

test('On a phone one finger moves the map and two enlarge the map, not the page', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
  const page = await context.newPage()
  await page.goto('/explore?' + quiet)
  await ready(page)
  const before = await pin(page)
  const touch = await context.newCDPSession(page)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints })
  await send('touchStart', [{ x: 150, y: 450, id: 1 }])
  for (let i = 1; i <= 10; i++) await send('touchMove', [{ x: 150 + 8 * i, y: 450 - 10 * i, id: 1 }])
  await send('touchEnd', [])
  const after = await pin(page)
  expect(Math.abs(after[0] - before[0] - 80)).toBeLessThan(3)
  expect(Math.abs(after[1] - before[1] + 100)).toBeLessThan(3)

  await send('touchStart', [{ x: 170, y: 400, id: 1 }, { x: 220, y: 400, id: 2 }])
  for (let i = 1; i <= 10; i++) await send('touchMove', [{ x: 170 - 8 * i, y: 400, id: 1 }, { x: 220 + 8 * i, y: 400, id: 2 }])
  await send('touchEnd', [])
  expect(await page.evaluate(() => window.visualViewport!.scale)).toBe(1)
  const closer = await pin(page)
  expect(Math.hypot(closer[0] - after[0], closer[1] - after[1])).toBeGreaterThan(20)
  await context.close()
})

test('A window that changes its size frames the first view again, and leaves the reader where they have gone', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1200, height: 800 })
  await page.goto('/explore?' + quiet)
  await ready(page)
  await pin(page)
  const middle = async () => {
    const box = (await page.locator('.stage canvas').boundingBox())!
    return [box.x + box.width / 2, box.y + box.height / 2] as const
  }
  /** Where the pin stands from the middle of the map, in meters of the picture: the scale goes by the map's height. */
  const from = async () => {
    const [x, y] = await pin(page)
    const box = (await page.locator('.stage canvas').boundingBox())!
    return [(x - box.width / 2) / box.height, (y - box.height / 2) / box.height]
  }
  const [x, y] = await middle()
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 150, y - 60, { steps: 5 })
  await page.mouse.up()
  await page.mouse.wheel(0, -240)
  const gone = await from()
  await page.setViewportSize({ width: 1200, height: 740 })
  const kept = await from()
  expect(Math.abs(kept[0] - gone[0])).toBeLessThan(0.02)
  expect(Math.abs(kept[1] - gone[1])).toBeLessThan(0.02)
})
