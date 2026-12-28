import { test, expect, type Page } from '@playwright/test'

// The picture is drawn on the processor here, as on a machine with no graphics card.
test.describe.configure({ timeout: 100000 })

async function open(page: Page) {
  await page.goto('/storms')
  const theatre = page.locator('.theatre')
  await theatre.locator('.theatreView').scrollIntoViewIfNeeded()
  await expect(theatre).toHaveAttribute('data-state', 'ready', { timeout: 60000 })
  await expect(theatre.locator('canvas')).toHaveAttribute('data-frames', /^[1-9]/)
  return theatre
}
const reading = (theatre: ReturnType<Page['locator']>, label: string) =>
  theatre.locator('.reading', { hasText: label }).locator('dd strong')

test('the replay waits to be scrolled to, starts silent and still, and plays', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/storms')
  const theatre = page.locator('.theatre')
  // Before it is on screen there is no picture, and the record is already readable.
  await expect(theatre).toHaveAttribute('data-state', 'waiting')
  await expect(theatre.locator('canvas')).toBeHidden()
  await expect(theatre.locator('.clockTime')).toContainText('4:30 PM')
  await expect(theatre.locator('.theatreChapters li')).toHaveCount(5)
  await expect(page.getByRole('link', { name: 'Replay the two storms' })).toHaveAttribute(
    'href',
    '#replay',
  )

  await theatre.locator('.theatreView').scrollIntoViewIfNeeded()
  await expect(theatre).toHaveAttribute('data-state', 'ready', { timeout: 60000 })
  const sound = theatre.getByRole('button', { name: /^Sound/ })
  await expect(sound).toHaveText('Sound off')
  await expect(sound).toHaveAttribute('aria-pressed', 'false')
  await expect(theatre).toHaveAttribute('data-playing', 'false')

  const from = Number(await theatre.getAttribute('data-position'))
  await theatre.getByRole('button', { name: 'Play the replay' }).click()
  await expect(theatre).toHaveAttribute('data-playing', 'true')
  await expect
    .poll(async () => Number(await theatre.getAttribute('data-position')), { timeout: 30000 })
    .toBeGreaterThan(from + 0.004)
  // Sound comes only when asked for, and goes when asked.
  await sound.click()
  await expect(sound).toHaveText('Sound on')
  await expect(sound).toHaveAttribute('aria-pressed', 'true')
  await sound.click()
  await expect(sound).toHaveText('Sound off')
  // Scrolled out of sight, the replay stops itself.
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect(theatre).toHaveAttribute('data-playing', 'false')
  expect(errors).toEqual([])
})

test('Helene’s chapters carry the gauge, the model and the county’s outage report', async ({
  page,
}) => {
  const theatre = await open(page)
  const canvas = theatre.locator('canvas')
  await expect(reading(theatre, 'Island under water (estimate)')).toHaveText('0%')
  await expect(canvas).toHaveAttribute('data-burning', /^\d+$/)
  const lit = Number(await canvas.getAttribute('data-burning'))
  expect(lit).toBeGreaterThan(3000)

  await theatre
    .locator('.theatreChapters')
    .getByRole('button', { name: /Seawalls topped \(8:12 PM\)/ })
    .click()
  await expect(theatre.locator('.clockTime')).toContainText('8:12 PM')
  await expect(reading(theatre, 'Height of the bay')).toHaveText('4.1 ft')
  await expect(theatre).toHaveAttribute('data-view', 'seawall')
  await expect(theatre.getByRole('button', { name: 'Seawall & Bayfront' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )

  await theatre
    .locator('.theatreChapters')
    .getByRole('button', { name: /Peak surge & blackout \(12:42 AM\)/ })
    .click()
  await expect(theatre.locator('.clockTime')).toContainText('12:42 AM')
  await expect(theatre.locator('.clockDay')).toContainText('Fri, Sep 27, 2024')
  await expect(reading(theatre, 'Height of the bay')).toHaveText('7.2 ft')
  await expect(theatre.locator('.reading', { hasText: 'Height of the bay' })).toContainText(
    'Above a normal high tide, at the East Bay gauge',
  )
  await expect(reading(theatre, 'Island under water (estimate)')).toHaveText('98%')
  const model = theatre.locator('.reading', { hasText: 'Island under water (estimate)' })
  // A foot or two over most lots, never five to eight.
  await expect(model).toContainText(/typically 1\.\d ft deep/)
  const power = theatre.locator('.reading', { hasText: 'Power out, Hillsborough County' })
  await expect(power.locator('dd strong')).toHaveText('9.0%')
  await expect(power).toContainText('Tampa Electric report of')
  await expect(theatre.locator('.theatreCaption')).toContainText('typically 1.4 to 2.5 ft deep')
  await expect(theatre.locator('.theatreCaption')).toContainText('The island was likely dark')
  // The lamps the water has reached are out.
  await expect
    .poll(async () => Number(await canvas.getAttribute('data-burning')))
    .toBeLessThan(lit * 0.2)

  await theatre.getByRole('button', { name: 'Tampa General (AquaFence)' }).click()
  await expect(theatre).toHaveAttribute('data-view', 'tgh')
  await expect(theatre.locator('.viewNote')).toContainText('barrier')
  await theatre.getByRole('button', { name: 'Knight Airport' }).click()
  await expect(theatre.locator('.viewNote')).toContainText('4 ft')

  // The aftermath: permits by the day they were issued, and what they are not.
  await theatre
    .locator('.theatreChapters')
    .getByRole('button', { name: /Aftermath \(185 permits\)/ })
    .click()
  await expect(theatre.locator('.clockDay')).toContainText('Aftermath · permit issue dates')
  await expect(theatre.locator('.theatreCaption')).toContainText('not the day a house came down')
  await expect(theatre.locator('.theatreCaption')).toContainText('About 60 of the 185')
  await theatre.getByRole('slider', { name: /Time in the replay/ }).fill('1000')
  await expect(reading(theatre, 'Demolition permits issued')).toHaveText('185 of 185')
  await expect(reading(theatre, 'New-house permits on those lots')).toHaveText('100')
  await expect(reading(theatre, 'Expected by now without the storm')).toHaveText('about 60')
  await expect(theatre.locator('.clockTime')).toContainText('Dec 16, 2026')
})

test('Milton draws the bay down and never floods the island', async ({ page }) => {
  const theatre = await open(page)
  await theatre
    .locator('.theatreSwitch')
    .getByRole('button', { name: /Milton/ })
    .click()
  await expect(theatre).toHaveAttribute('data-storm', 'milton')
  const list = theatre.locator('.theatreChapters')
  await expect(list.locator('li')).toHaveCount(3)
  await expect(theatre.locator('.clockTime')).toContainText('5:00 PM')
  await list.getByRole('button', { name: /Bay pulled out \(−5\.6 ft, 10:12 PM\)/ }).click()
  await expect(theatre.locator('.clockTime')).toContainText('10:12 PM')
  await expect(reading(theatre, 'Height of the bay')).toHaveText('5.6 ft')
  await expect(theatre.locator('.reading', { hasText: 'Height of the bay' })).toContainText(
    'Below a normal high tide',
  )
  await expect(reading(theatre, 'Island under water (estimate)')).toHaveText('0%')
  await expect(reading(theatre, 'Wind over the island')).toHaveText('within reach of 58 mph winds')
  await expect(theatre.locator('.theatreCaption')).toContainText(
    'did not flood Davis Islands from the bay',
  )
  await expect(theatre.locator('.theatreCaption')).toContainText('illustrative')
  await list.getByRole('button', { name: /Peak blackout \(75\.6%\)/ }).click()
  await expect(reading(theatre, 'Power out, Hillsborough County')).toHaveText('75.6%')
  // The whole of Milton's three days, a step at a time: the model never puts the bay on the land.
  const slider = theatre.getByRole('slider', { name: /Time in the replay of Hurricane Milton/ })
  for (const at of ['0', '250', '475', '600', '1000']) {
    await slider.fill(at)
    await expect(reading(theatre, 'Island under water (estimate)')).toHaveText('0%')
  }
})

test('the replay fits a phone, with its controls under the picture', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const theatre = await open(page)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0)
  const view = (await theatre.locator('.theatreView').boundingBox())!
  const bar = (await theatre.locator('.theatreBar').boundingBox())!
  expect(view.width).toBe(390)
  expect(view.height).toBeGreaterThan(844 * 0.4)
  expect(Math.abs(bar.y - (view.y + view.height))).toBeLessThan(2)
  for (const name of [/Play the replay/, /^Sound/]) {
    const box = (await theatre.getByRole('button', { name }).boundingBox())!
    expect(box.height).toBeGreaterThanOrEqual(44)
    expect(box.y).toBeLessThan(bar.y + bar.height)
  }
  await expect(theatre.getByRole('slider', { name: /Time in the replay/ })).toBeVisible()
  // The readings fold away, and open.
  const toggle = theatre.locator('.telemetryToggle')
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(theatre.locator('.telemetry')).toBeHidden()
  await toggle.click()
  await expect(theatre.locator('.telemetry')).toBeVisible()
  await expect(reading(theatre, 'Height of the bay')).toContainText('ft')
  // A chapter chosen from the list below brings the picture back.
  await theatre
    .locator('.theatreChapters')
    .getByRole('button', { name: /Peak surge & blackout/ })
    .click()
  await expect(toggle).toContainText('Bay 7.2 ft')
  await expect
    .poll(async () => (await theatre.locator('.theatreView').boundingBox())!.y, { timeout: 8000 })
    .toBeGreaterThan(-200)
})

test('with less motion asked for, the replay is still until invited', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/storms')
  const theatre = page.locator('.theatre')
  await theatre.locator('.theatreView').scrollIntoViewIfNeeded()
  await expect(theatre).toHaveAttribute('data-state', 'still')
  await expect(theatre.locator('.theatreStill')).toContainText('your device asks for less motion')
  await expect(theatre.getByRole('button', { name: 'Play the replay' })).toBeDisabled()
  // The record does not depend on the picture.
  await theatre
    .locator('.theatreChapters')
    .getByRole('button', { name: /Peak surge & blackout/ })
    .click()
  await expect(reading(theatre, 'Height of the bay')).toHaveText('7.2 ft')
  await theatre.locator('summary', { hasText: 'Read the replay as text' }).click()
  await expect(theatre.locator('.theatreText tbody tr')).toHaveCount(8)
  await expect(theatre.locator('.theatreText tbody tr').nth(2)).toContainText('7.2')
  await theatre.getByRole('button', { name: /Show the 3D replay/ }).click()
  await expect(theatre).toHaveAttribute('data-state', 'ready', { timeout: 60000 })
})

test('without WebGL the replay says so and keeps its record', async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      ...rest: unknown[]
    ) {
      return /webgl/.test(kind)
        ? null
        : (real as (...a: unknown[]) => unknown).call(this, kind, ...rest)
    } as typeof real
  })
  await page.goto('/storms')
  const theatre = page.locator('.theatre')
  await expect(theatre).toHaveAttribute('data-state', 'unsupported')
  await expect(theatre.locator('.theatreStill')).toContainText('3D graphics turned off')
  await theatre
    .locator('.theatreSwitch')
    .getByRole('button', { name: /Milton/ })
    .click()
  await theatre
    .locator('.theatreChapters')
    .getByRole('button', { name: /Bay pulled out/ })
    .click()
  await expect(reading(theatre, 'Height of the bay')).toHaveText('5.6 ft')
})

// ── Performance and lifecycle, through the measurements page (?stormdebug=1) ──

type Stats = {
  rendersPerVsync: number
  flashes: number
  contextLost: number
  geometries: number
  textures: number
  engine: { quality: number } | null
  levelChanges?: { at?: number; what?: string; from: number; to: number; why: string }[]
}
declare global {
  interface Window {
    __stormStats?: (reset?: boolean) => Stats
    __stormDebug?: {
      hold: (on: boolean) => void
      flashSoon: () => void
      feed: (ms: number | number[], count: number) => number
    }
    __glContexts?: { made: number; live: () => number }
  }
}

/**
 * Counts the WebGL contexts the page makes, and how many of them are still alive. Each context is
 * asked whether it is lost: the loss event arrives later, and not at all for a canvas let go first.
 */
async function countContexts(page: Page) {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext
    const made: WebGLRenderingContext[] = []
    window.__glContexts = {
      get made() {
        return made.length
      },
      live: () => made.filter((gl) => !gl.isContextLost()).length,
    }
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      ...rest: unknown[]
    ) {
      const context = (real as (...a: unknown[]) => unknown).call(this, kind, ...rest)
      if (context && /webgl/.test(kind) && !made.includes(context as WebGLRenderingContext))
        made.push(context as WebGLRenderingContext)
      return context
    } as typeof real
  })
}
const liveContexts = (page: Page) => page.evaluate(() => window.__glContexts!.live())

test('both storms play through lightning on one loop, keep their context and do not grow', async ({
  page,
}) => {
  // Two tours, each chapter waited to rest, take about three minutes here and longer on GitHub's
  // software renderer. The checks themselves are unchanged.
  test.setTimeout(600000)
  await countContexts(page)
  await page.goto('/storms?stormdebug=1')
  const theatre = page.locator('.theatre')
  await theatre.locator('.theatreView').scrollIntoViewIfNeeded()
  await expect(theatre).toHaveAttribute('data-state', 'ready', { timeout: 60000 })
  const stats = (reset = false) => page.evaluate((r) => window.__stormStats!(r), reset)
  const cdp = await page.context().newCDPSession(page)
  const heap = async () => {
    await cdp.send('HeapProfiler.collectGarbage')
    await cdp.send('HeapProfiler.collectGarbage')
    return (await cdp.send('Runtime.getHeapUsage')).usedSize / 1e6
  }
  const chapter = (name: RegExp) =>
    theatre.locator('.theatreChapters').getByRole('button', { name })
  const storm = (name: RegExp) => theatre.locator('.theatreSwitch').getByRole('button', { name })
  const canvas = theatre.locator('canvas')
  /** Waits until the picture has finished the frames this view asked for and come to rest. */
  async function rested() {
    let last = ''
    let same = 0
    await expect
      .poll(
        async () => {
          const roofs = await canvas.getAttribute('data-roofs')
          const drawing = await canvas.getAttribute('data-drawing')
          const flying = await canvas.getAttribute('data-moving')
          const now = (await canvas.getAttribute('data-frames')) ?? ''
          // A software frame can take several seconds. The same frame count then is a frame
          // still being drawn, not a picture at rest. A flight still on its way has not yet
          // asked for the roof squares the chapter's view wants. Choosing a chapter marks the
          // canvas moving at once, so the previous chapter's stillness is not taken for this one.
          if (drawing !== '0' || flying !== '0' || roofs !== 'ready' || now === '' || now !== last) {
            last = now
            same = 0
          } else same++
          return same
        },
        // A slow software frame can take more than a second, so a short pause is not rest.
        { timeout: 60000, intervals: [500] },
      )
      .toBeGreaterThanOrEqual(6)
  }
  /**
   * Geometry is counted only after the same settled chapter, once the card has uploaded what
   * that view built. Three.js counts a geometry when it is first drawn, and roof squares are
   * built as a close view needs them, so a count taken mid-tour depends on how far a slow
   * renderer has got rather than on what a second tour left behind.
   */
  async function settled() {
    await storm(/Helene/).click()
    await chapter(/Afternoon calm/).click()
    await rested()
    let last = -1
    let same = 0
    await expect
      .poll(
        async () => {
          const geo = (await stats()).geometries
          if (geo === last) same++
          else {
            last = geo
            same = 0
          }
          return same
        },
        { timeout: 20000, intervals: [400] },
      )
      .toBeGreaterThanOrEqual(3)
    return stats(true)
  }
  // The check for WebGL lets its context go at once: one context is kept, the replay's own.
  expect(await liveContexts(page)).toBe(1)
  await stats(true)

  /** Every chapter of both storms, each held with lightning brought forward, then a little play. */
  async function tour() {
    for (const [name, list] of [
      [/Helene/, [/Afternoon calm/, /Seawalls topped/, /Peak surge/, /Dawn/, /Aftermath/]],
      [/Milton/, [/Before landfall/, /Bay pulled out/, /Peak blackout/]],
    ] as const) {
      await storm(name).click()
      for (const c of list) {
        await chapter(c).click()
        await page.evaluate(() => {
          window.__stormDebug!.hold(true)
          window.__stormDebug!.flashSoon()
        })
        await page.waitForTimeout(1800)
        await page.evaluate(() => window.__stormDebug!.hold(false))
        // A slow flight can still be on its way, and roofs are built one square a frame.
        // Waiting here makes both tours show the same views before the count is taken.
        await rested()
      }
      await theatre.getByRole('slider', { name: /Time in the replay/ }).fill('300')
      await theatre.getByRole('button', { name: 'Play the replay' }).click()
      await page.waitForTimeout(4000)
      await theatre.getByRole('button', { name: 'Pause the replay' }).click()
      await rested()
    }
  }
  await tour()
  const first = await settled()
  const firstHeap = await heap()
  // Lightning flashed, and the scene still drew once a display frame.
  expect(first.flashes).toBeGreaterThan(0)
  expect(first.rendersPerVsync).toBe(1)
  expect(first.contextLost).toBe(0)

  await tour()
  for (let i = 0; i < 10; i++) {
    await storm(i % 2 ? /Helene/ : /Milton/).click()
    await page.waitForTimeout(300)
  }
  const second = await settled()
  const secondHeap = await heap()
  expect(second.rendersPerVsync).toBe(1)
  expect(second.contextLost).toBe(0)
  // A second tour and ten switches leave nothing behind: the same geometry and textures, and the
  // heap within a few megabytes.
  expect(second.geometries).toBeLessThanOrEqual(first.geometries)
  expect(second.textures).toBeLessThanOrEqual(first.textures)
  expect(secondHeap - firstHeap).toBeLessThan(8)
  expect(await liveContexts(page)).toBe(1)

  // Playing, then scrolled out of sight: the replay pauses and the picture stops drawing.
  await theatre.getByRole('button', { name: 'Play the replay' }).click()
  await page.waitForTimeout(1500)
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect(theatre).toHaveAttribute('data-playing', 'false')
  await page.waitForTimeout(3000)
  const frames = await theatre.locator('canvas').getAttribute('data-frames')
  await page.waitForTimeout(2500)
  await expect(theatre.locator('canvas')).toHaveAttribute('data-frames', frames!)

  // Leaving the page lets the context go; coming back makes one, and only one.
  await page.getByRole('link', { name: 'Saved items' }).click()
  await expect(page).not.toHaveURL(/\/storms/)
  await expect.poll(() => liveContexts(page)).toBe(0)
  await page.goBack()
  await page.locator('.theatre .theatreView').scrollIntoViewIfNeeded()
  await expect(page.locator('.theatre')).toHaveAttribute('data-state', 'ready', { timeout: 60000 })
  expect(await liveContexts(page)).toBe(1)
})

test('the picture draws less when frames run slow, and more again when there is room', async ({
  page,
}) => {
  const theatre = await openDebug(page)
  const canvas = theatre.locator('canvas')
  const level = () => page.evaluate(() => window.__stormStats!().engine!.quality)
  const width = () => canvas.evaluate((c: HTMLCanvasElement) => c.width)
  const start = await level()
  const narrow = await width()
  // A card quick at the middle levels and too slow at the top two: the picture climbs, tries the
  // level that is too much, and comes back from it. The governor is fed in one turn, so the
  // still picture's own frames are not mixed into the reckoning.
  const climbed = await page.evaluate(() => {
    window.__stormDebug!.feed([60, 45, 15, 15, 15], 2500)
    return window.__stormStats!().engine!.quality
  })
  expect(climbed).toBeLessThan(start)
  expect(climbed).toBeGreaterThanOrEqual(1)
  await expect.poll(width).toBeGreaterThan(narrow)
  const changes = (await page.evaluate(() => window.__stormStats!())).levelChanges ?? []
  expect(changes.some((c) => c.why === 'a step up was too slow')).toBe(true)
  // Now the card is slower everywhere but the lowest level (a heavier storm, a hotter laptop): it
  // steps down a level at a time while each step helps, and draws fewer pixels.
  const fed = await page.evaluate(() => {
    const before = performance.now()
    const quality = window.__stormDebug!.feed([70, 60, 50, 40, 15], 250)
    return { ms: performance.now() - before, quality }
  })
  expect(fed.ms).toBeLessThan(5000)
  expect(fed.quality).toBe(4)
  expect(await level()).toBe(4)
  await expect
    .poll(async () => (await width()) < (await canvas.evaluate((c) => c.clientWidth)))
    .toBe(true)
  await expect(canvas).toHaveAttribute('data-quality', '4')
})

test('Forty frames a second is not accepted: a steady 25 ms frame gives up pixels within half a second, then detail', async ({
  page,
}) => {
  const theatre = await openDebug(page)
  const canvas = theatre.locator('canvas')
  const changes = async () => (await page.evaluate(() => window.__stormStats!())).levelChanges ?? []
  const before = (await changes()).length
  // Twenty frames of 25 ms are half a second of a storm playing at forty frames a second. The old
  // ladder took that for good enough. Now something is given up inside that half second, and the
  // first thing to go is resolution while the storm moves, not a part of the picture.
  const start = await page.evaluate(() => {
    const quality = window.__stormStats!().engine!.quality
    window.__stormDebug!.feed(25, 20)
    return quality
  })
  const first = (await changes()).slice(before)
  expect(first.length).toBeGreaterThan(0)
  expect(first[0].what).toBe('ambient')
  expect(first[0].to).toBeGreaterThan(first[0].from)
  expect(await page.evaluate(() => window.__stormStats!().engine!.quality)).toBe(start)
  // A card that only keeps up at the level below the old lowest is taken all the way there, and is
  // left there: the ladder has a rung under the one it used to end on.
  const ended = await page.evaluate(() => window.__stormDebug!.feed([25, 25, 25, 25, 25, 12], 1200))
  expect(ended).toBe(5)
  await expect(canvas).toHaveAttribute('data-quality', '5')
  // The picture at rest is drawn with every pixel the level has, whatever was given up while it moved.
  await expect
    .poll(async () => {
      const s = await canvas.evaluate((c: HTMLCanvasElement) => ({ width: c.width, client: c.clientWidth }))
      return s.width / s.client
    })
    .toBeGreaterThanOrEqual(0.6)
})

async function openDebug(page: Page) {
  await page.goto('/storms?stormdebug=1')
  const theatre = page.locator('.theatre')
  await theatre.locator('.theatreView').scrollIntoViewIfNeeded()
  await expect(theatre).toHaveAttribute('data-state', 'ready', { timeout: 60000 })
  await expect(theatre.locator('canvas')).toHaveAttribute('data-frames', /^[1-9]/)
  return theatre
}
