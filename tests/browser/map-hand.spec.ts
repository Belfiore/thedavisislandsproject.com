import { expect, test, type Page } from '@playwright/test'

// Taking hold of the map: with a finger, and what a change of the window does to the view that was chosen.
// The pins ride on the land, so where one stands on the screen says where the camera is.

const quiet = 'life=0&at=fixed&atlaslevel=3'

/** Where a pin stands on the page, once it has stopped moving. */
async function pin(page: Page) {
  const at = () =>
    page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('.stage [data-lon][data-always="1"], .stage [data-lm-pin]')
      const moved = /translate3d\((-?[\d.]+)px, (-?[\d.]+)px/.exec(el?.style.transform ?? '')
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
/** The mean difference of two screenshots, of 255. */
const alike = (page: Page, a: Buffer, b: Buffer) =>
  page.evaluate(
    async ([a, b]) => {
      const read = async (data: string) => {
        const image = new Image()
        image.src = 'data:image/png;base64,' + data
        await image.decode()
        const flat = new OffscreenCanvas(image.width, image.height).getContext('2d')!
        flat.drawImage(image, 0, 0)
        return flat.getImageData(0, 0, image.width, image.height).data
      }
      const [p, q] = [await read(a), await read(b)]
      let sum = 0
      for (let i = 0; i < p.length; i++) sum += Math.abs(p[i] - q[i])
      return p.length === q.length ? sum / p.length : 255
    },
    [a.toString('base64'), b.toString('base64')],
  )
/** The map stands on the page and says nothing more of loading. Before its script has come there is nothing that says so either, which is why the button is waited for first. */
async function ready(page: Page) {
  await expect(page.getByRole('button', { name: 'Reset view' })).toBeVisible({ timeout: 30000 })
  await expect(page.locator('.mapState')).toHaveCount(0, { timeout: 30000 })
}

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

test('On a phone a finger that comes down on a cluster of pins moves the map, and one that taps opens its list', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
  const page = await context.newPage()
  await page.goto('/explore?' + quiet)
  await ready(page)
  const before = await pin(page)
  const box = (await page.locator('.pinCluster').first().boundingBox())!
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  const touch = await context.newCDPSession(page)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints })
  await send('touchStart', [{ x, y, id: 1 }])
  for (let i = 1; i <= 10; i++) await send('touchMove', [{ x: x + 5 * i, y: y + 4 * i, id: 1 }])
  await send('touchEnd', [])
  const after = await pin(page)
  expect(Math.abs(after[0] - before[0] - 50)).toBeLessThan(3)
  expect(Math.abs(after[1] - before[1] - 40)).toBeLessThan(3)
  const nearby = page.getByRole('dialog', { name: 'Nearby pins' })
  await expect(nearby).toHaveCount(0)

  // One finger on a pin and the other on the map are a pinch like any other.
  const held = (await page.locator('.pinCluster').first().boundingBox())!
  const [u, v] = [held.x + held.width / 2, held.y + held.height / 2]
  const way = u > 195 ? -1 : 1
  /** How far two pins stand from each other: they ride on the land, so that is how far in the camera is. */
  const apart = () =>
    page.evaluate(() => {
      const [a, b] = [...document.querySelectorAll<HTMLElement>('.stage [data-lm-pin]')].flatMap((el) => {
        const at = /translate3d\((-?[\d.]+)px, (-?[\d.]+)px/.exec(el.style.transform)
        return at ? [[Number(at[1]), Number(at[2])]] : []
      })
      return Math.hypot(a[0] - b[0], a[1] - b[1])
    })
  const near = await apart()
  await send('touchStart', [{ x: u, y: v, id: 1 }])
  await send('touchStart', [{ x: u, y: v, id: 1 }, { x: u + 60 * way, y: v, id: 2 }])
  for (let i = 1; i <= 10; i++) await send('touchMove', [{ x: u, y: v, id: 1 }, { x: u + (60 + 9 * i) * way, y: v, id: 2 }])
  await send('touchEnd', [])
  await pin(page)
  expect((await apart()) / near).toBeGreaterThan(1.6)
  await expect(nearby).toHaveCount(0)

  await page.locator('.pinCluster').first().tap()
  await expect(nearby).toBeVisible()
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

test('A graphics card that is taken away and given back leaves the map as it was, and one that stays away is said', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  // The far shores come some time after the map, and would tell the two pictures apart.
  await page.route(/\/(far|port|bridges)\.json$/, (route) => route.abort())
  await page.goto('/explore?' + quiet)
  await ready(page)
  await page.waitForTimeout(3000)
  const card = (what: 'loseContext' | 'restoreContext') =>
    page.locator('.stage canvas').first().evaluate((canvas: HTMLCanvasElement & { lose?: WEBGL_lose_context }, does) => {
      canvas.lose ??= canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!
      canvas.lose[does]()
    }, what)
  const drawn = () => page.locator('.stage').first().screenshot()
  await pin(page)
  const before = await drawn()
  await card('loseContext')
  await page.waitForTimeout(1000)
  await expect(page.locator('.mapState')).toHaveCount(0)
  await card('restoreContext')
  // The same picture stands there again, shadows and all.
  await expect.poll(async () => alike(page, before, await drawn()), { timeout: 30000, intervals: [1500] }).toBeLessThan(1)
  await expect(page.locator('.mapState')).toHaveCount(0)

  await card('loseContext')
  await expect(page.locator('.mapState')).toBeVisible({ timeout: 10000 })
  await card('restoreContext')
  await ready(page)
})

test('What does not come of the map is left out of it, and what fails for a moment is asked for again', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  // The far city never answers, and the land's own measured buildings fail the first time.
  let asked = 0
  await page.route('**/far.json', () => {})
  await page.route('**/bridges.json', (route) => (asked++ ? route.continue() : route.abort('connectionreset')))
  await page.goto('/explore?at=2026-12-19T15:00&atlaslevel=3')
  await ready(page)
  await expect(page.locator('.stage canvas').first()).toHaveAttribute('data-life', /still|moving/, { timeout: 40000 })
  expect(asked).toBeGreaterThan(1)
})

test('On the street a tap of an arrow key is a step, and a held key is a walk', async ({ page }) => {
  // A frame of the street takes a second or more without a graphics card.
  test.slow()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/village?year=2026&walk=bank&m=60&' + quiet)
  await ready(page)
  const slider = page.getByLabel('Position along East Davis')
  await expect(slider).toHaveValue('60', { timeout: 30000 })
  await page.locator('.stage canvas').first().focus()
  for (let i = 1; i <= 3; i++) {
    // Down and up at once, as a quick finger does and between two frames of a slow machine.
    await page.evaluate(() => {
      for (const type of ['keydown', 'keyup']) document.activeElement!.dispatchEvent(new KeyboardEvent(type, { key: 'ArrowUp', bubbles: true, cancelable: true }))
    })
    await expect.poll(async () => Math.abs(Number(await slider.inputValue()) - 60)).toBeCloseTo(i * 0.5, 5)
  }
})

test('On a phone the list of a cluster goes when something else of the map opens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/explore?life=0&at=2026-12-22T16:40')
  await ready(page)
  await page.locator('.pinCluster').first().click()
  const nearby = page.getByRole('dialog', { name: 'Nearby pins' })
  await expect(nearby).toBeVisible()
  await page.getByRole('button', { name: /^Time/ }).first().click()
  await expect(nearby).toHaveCount(0)
})
