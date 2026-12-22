import { test, expect, type Page } from '@playwright/test'

// Map life (src/atlas/life): the cars, boats, people and aircraft that move on today's island, and
// the rules they move by, checked in a page. What is about at an hour, and where, is checked without
// a browser (tests/atlas-life-*.test.ts); here it is the frames: that one loop draws them, that no
// frame is asked for when nothing may move, and that the switch, the year and the fixed sun are obeyed.
//
// The suite draws with no graphics card, and on such a machine the atlas stills whatever moves after
// two slow frames. `atlasflow=1` keeps it moving and `atlaslevel=2` holds a level that draws motion,
// so the rules can be seen at work here. Nothing in the atlas links to either.

/** Over the middle of the island, close in: no water is in sight, so with nothing astir no frame is asked for. */
const inland = 'cam=240,-290,12,0,35'
/** A Monday at five in the afternoon, in Tampa: the evening's traffic. */
const monday = '2026-12-21T17:00'
const flow = 'atlaslevel=2&atlasflow=1&pins=0&events=0'
const moving = `/explore?${flow}&${inland}&at=${monday}`

type Frames = { tally: { run: number; twice: number }; recurring: (least: number) => number; counts: () => number[]; reset: () => void; hide: (on: boolean) => void }
const frames = () => (window as unknown as { __frames: Frames }).__frames

/**
 * Counts the page's animation frames from before its first script. `twice` counts every time a
 * callback was asked for while it was already waiting: the atlas's loop hands the display one
 * function, so two loops, or one loop asking twice, would show here. `recurring` is how many
 * different callbacks ran at least so many times since the last reset: a loop is one, and the
 * pacer's poll of the graphics card (pace.ts) is the only other the atlas has.
 * The page can also be told it is hidden, as a tab behind another is.
 */
async function watch(page: Page) {
  await page.addInitScript(() => {
    const ask = window.requestAnimationFrame.bind(window)
    const drop = window.cancelAnimationFrame.bind(window)
    const waiting = new Map<number, FrameRequestCallback>()
    const ran = new Map<FrameRequestCallback, number>()
    const tally = { run: 0, twice: 0 }
    window.requestAnimationFrame = (fn) => {
      for (const other of waiting.values()) if (other === fn) tally.twice++
      const id = ask((time) => {
        waiting.delete(id)
        tally.run++
        ran.set(fn, (ran.get(fn) ?? 0) + 1)
        fn(time)
      })
      waiting.set(id, fn)
      return id
    }
    window.cancelAnimationFrame = (id) => {
      waiting.delete(id)
      drop(id)
    }
    let hidden = false
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') })
    ;(window as unknown as { __frames: unknown }).__frames = {
      tally,
      recurring: (least: number) => [...ran.values()].filter((n) => n >= least).length,
      counts: () => [...ran.values()],
      reset: () => ran.clear(),
      hide: (on: boolean) => {
        hidden = on
        document.dispatchEvent(new Event('visibilitychange'))
      },
    }
  })
}
const run = (page: Page) => page.evaluate(() => (window as unknown as { __frames: Frames }).__frames.tally.run)
const twice = (page: Page) => page.evaluate(() => (window as unknown as { __frames: Frames }).__frames.tally.twice)
/** How many callbacks ran again and again. Two seconds is enough when frames are quick. A software
 * frame can take most of a second, and then a running loop has not yet been seen four times. */
async function loops(page: Page) {
  await page.evaluate(() => (window as unknown as { __frames: Frames }).__frames.reset())
  await page.waitForTimeout(2000)
  let seen = await page.evaluate(() => (window as unknown as { __frames: Frames }).__frames.recurring(4))
  const until = Date.now() + 6000
  while (seen === 0 && Date.now() < until) {
    await page.waitForTimeout(1000)
    seen = await page.evaluate(() => (window as unknown as { __frames: Frames }).__frames.recurring(4))
  }
  return seen
}
/**
 * How many frames the loop drew over four seconds. The pacer's poll runs at least once for every
 * frame drawn, so the loop's own callback is the one that ran least among those that kept running.
 */
async function drawnInFour(page: Page) {
  await page.evaluate(() => (window as unknown as { __frames: Frames }).__frames.reset())
  await page.waitForTimeout(4000)
  const counts = await page.evaluate(() => (window as unknown as { __frames: Frames }).__frames.counts())
  return Math.min(...counts.filter((n) => n >= 3))
}
/** Waits until no animation frame has run for well over a second. */
async function rests(page: Page) {
  await expect
    .poll(
      async () => {
        const before = await run(page)
        await page.waitForTimeout(1300)
        return (await run(page)) - before
      },
      { timeout: 30000 },
    )
    .toBe(0)
}

type Census = { state: string; second: number; run: number; total: number; drawn: number; near?: number; lit: number; digest: number; car?: number; walker?: number }
const canvas = (page: Page) => page.locator('.stage canvas')
/** What map life last said of itself (scene.ts, `tell`): a word while there is none, or what is about. */
async function life(page: Page): Promise<Census> {
  const said = (await canvas(page).getAttribute('data-life')) ?? ''
  return said.startsWith('{') ? JSON.parse(said) : { state: said, second: 0, run: 0, total: 0, drawn: 0, lit: 0, digest: 0 }
}
const state = async (page: Page) => (await life(page)).state
/** Waits until the movers' own clock is running on: they are being moved, frame after frame. */
async function moves(page: Page) {
  await expect.poll(() => state(page), { timeout: 30000 }).toBe('moving')
  const from = await run(page)
  await expect.poll(async () => (await run(page)) - from, { timeout: 30000 }).toBeGreaterThan(8)
}
const clock = (page: Page) => page.getByRole('group', { name: 'Time of day in Tampa' })
const toggle = (page: Page) => clock(page).getByRole('switch', { name: 'Map life' })
async function openClock(page: Page) {
  const chip = clock(page).locator('.dayChip')
  if ((await chip.getAttribute('aria-expanded')) !== 'true') await chip.click()
  await expect(chip).toHaveAttribute('aria-expanded', 'true')
}

test('What moves is drawn by the one loop: toggling, scrubbing and returning to live never leave two frames waiting', async ({ page }) => {
  // Thirty slider keys, each waiting behind a software frame, can outlast two minutes on GitHub.
  test.setTimeout(240000)
  await page.setViewportSize({ width: 900, height: 600 })
  await watch(page)
  await page.goto(moving)
  await moves(page)
  const evening = await life(page)
  expect(evening.total).toBeGreaterThan(30)
  expect(evening.drawn).toBeGreaterThan(10)
  expect(evening.car ?? 0).toBeGreaterThan(15)
  // Held at five o'clock, the movers' clock runs on from five: it is that hour, and things move.
  expect(evening.second).toBeGreaterThanOrEqual(Date.UTC(2026, 11, 21, 22, 0) / 1000)
  expect(evening.second).toBeLessThan(Date.UTC(2026, 11, 21, 22, 30) / 1000)
  await expect.poll(async () => (await life(page)).run, { timeout: 20000 }).toBeGreaterThan(1)
  // One loop and the pacer's poll, and nothing else, come round again and again.
  const steady = await loops(page)
  expect(steady).toBeGreaterThanOrEqual(1)
  expect(steady).toBeLessThanOrEqual(2)

  // The switch, pressed a dozen times as fast as the keyboard will go. A switch on this page answers at
  // once and then follows the address (atlas.tsx), so presses that outrun the address need not each count:
  // what is asked here is that the switch and the map agree once it settles, and that there is still one loop.
  await openClock(page)
  await toggle(page).focus()
  for (let i = 0; i < 12; i++) await page.keyboard.press('Space')
  await expect
    .poll(
      async () => {
        const before = await toggle(page).isChecked()
        await page.waitForTimeout(700)
        return before === (await toggle(page).isChecked())
      },
      { timeout: 20000 },
    )
    .toBe(true)
  if (await toggle(page).isChecked()) await expect.poll(() => state(page), { timeout: 20000 }).toBe('moving')
  else {
    await expect(canvas(page)).toHaveAttribute('data-life', 'off')
    await expect(page).toHaveURL(/life=0/)
    await page.keyboard.press('Space')
  }
  await expect(toggle(page)).toBeChecked()
  await expect(page).not.toHaveURL(/life=/)
  await moves(page)
  expect(await loops(page)).toBeLessThanOrEqual(2)

  // The slider, dragged through two and a half hours by keyboard: the movers are of the new time, and still one loop.
  const slider = clock(page).getByRole('slider', { name: 'Time of day' })
  await slider.focus()
  for (let i = 0; i < 30; i++) await page.keyboard.press('ArrowRight')
  await expect(clock(page).locator('.dayChip')).toContainText('7:30 PM')
  await moves(page)
  await expect
    .poll(async () => (await life(page)).second, { timeout: 20000 })
    .toBeGreaterThanOrEqual(Date.UTC(2026, 11, 22, 0, 30) / 1000)
  expect((await life(page)).second).toBeLessThan(Date.UTC(2026, 11, 22, 1, 0) / 1000)
  expect(await loops(page)).toBeLessThanOrEqual(2)

  // "Now" follows the real time again: the movers are of this minute.
  await clock(page).getByRole('button', { name: /^Now/ }).first().click()
  await expect(clock(page).locator('.dayChip')).toContainText('Live')
  await expect.poll(async () => Math.abs((await life(page)).second - Date.now() / 1000), { timeout: 20000 }).toBeLessThan(180)
  expect((await life(page)).run).toBe(0)
  expect(await loops(page)).toBeLessThanOrEqual(2)
  expect(await twice(page)).toBe(0)
})

test('Map life is turned off and on by keyboard: off, nothing is stood, no frame is asked for, and the address keeps the choice', async ({ page }) => {
  test.setTimeout(120000)
  await page.setViewportSize({ width: 900, height: 600 })
  await watch(page)
  await page.goto(moving)
  await moves(page)
  await openClock(page)
  const life0 = toggle(page)
  await expect(life0).toBeChecked()
  await expect(life0).toHaveAccessibleDescription(/Cars, boats, people and aircraft/)
  await life0.focus()
  await page.keyboard.press('Space')
  await expect(life0).not.toBeChecked()
  await expect(canvas(page)).toHaveAttribute('data-life', 'off')
  await expect(page).toHaveURL(/life=0/)
  // With nothing astir and no water in sight the atlas draws on demand again: not one frame.
  await rests(page)

  // Opened from that address, the movers are never made.
  await page.reload()
  await expect(canvas(page)).toHaveAttribute('data-life', 'off')
  await rests(page)
  await expect(canvas(page)).toHaveAttribute('data-life', 'off')
  await openClock(page)
  await expect(toggle(page)).not.toBeChecked()
  await toggle(page).focus()
  await page.keyboard.press('Space')
  await expect(toggle(page)).toBeChecked()
  await expect(page).not.toHaveURL(/life=/)
  await moves(page)
  expect(await twice(page)).toBe(0)
})

test('With reduced motion the movers stand where the time puts them, and the same time gives the same picture', async ({ page }) => {
  test.setTimeout(120000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 900, height: 600 })
  await watch(page)
  // Asked to keep moving on a slow machine, it still does not: reduced motion is a rule of its own.
  await page.goto(moving)
  await expect.poll(() => state(page), { timeout: 30000 }).toBe('still')
  await rests(page)
  const first = await life(page)
  expect(first.run).toBe(0)
  expect(first.second).toBe(Date.UTC(2026, 11, 21, 22, 0) / 1000)
  expect(first.total).toBeGreaterThan(30)
  expect(first.drawn).toBeGreaterThan(10)
  // Nothing has moved a moment later, and a second visit stands everything in the same places.
  await page.waitForTimeout(1500)
  expect(await life(page)).toEqual(first)
  await page.reload()
  await expect.poll(() => state(page), { timeout: 30000 }).toBe('still')
  await rests(page)
  expect(await life(page)).toEqual(first)

  // Another hour is another picture: the small hours have a fraction of the evening's cars.
  await page.goto(`/explore?${flow}&${inland}&at=2026-12-21T03:30`)
  await expect.poll(() => state(page), { timeout: 30000 }).toBe('still')
  await rests(page)
  const night = await life(page)
  expect(night.second).toBe(Date.UTC(2026, 11, 21, 8, 30) / 1000)
  expect(night.digest).not.toBe(first.digest)
  expect(night.car ?? 0).toBeLessThan((first.car ?? 0) / 3)

  // The switch works as it does with motion.
  await openClock(page)
  await toggle(page).click()
  await expect(canvas(page)).toHaveAttribute('data-life', 'off')
  expect(await twice(page)).toBe(0)
})

test('A hidden page and a map out of sight ask for no frames, and shown again things move on', async ({ page }) => {
  test.setTimeout(120000)
  await page.setViewportSize({ width: 900, height: 600 })
  await watch(page)
  await page.goto(moving)
  await moves(page)

  // The tab goes behind another. A real one would be given no frames; this one is, and asks for none.
  await page.evaluate(() => (window as unknown as { __frames: Frames }).__frames.hide(true))
  await rests(page)
  await page.evaluate(() => (window as unknown as { __frames: Frames }).__frames.hide(false))
  await moves(page)

  // The map is carried out of sight, as when the page is scrolled past it.
  await canvas(page).evaluate((el) => ((el as HTMLElement).style.transform = 'translateY(-400vh)'))
  await rests(page)
  await canvas(page).evaluate((el) => ((el as HTMLElement).style.transform = ''))
  await moves(page)
  expect(await loops(page)).toBeLessThanOrEqual(2)
  expect(await twice(page)).toBe(0)
})

test('With nothing that moves in sight the view is only looked at again, a few times a second', async ({ page }) => {
  test.setTimeout(120000)
  // A small picture, so that a frame here is drawn in much less than the slow look's wait.
  await page.setViewportSize({ width: 520, height: 400 })
  await watch(page)
  // Half past three on a Monday morning, close in over the middle of the island: a few things are about, and none of them here.
  await page.goto(`/explore?${flow}&${inland}&at=2026-12-21T03:30`)
  await expect.poll(() => state(page), { timeout: 60000 }).toBe('moving')
  await expect.poll(async () => (await life(page)).near, { timeout: 20000 }).toBe(0)
  expect((await life(page)).total).toBeGreaterThan(0)
  const looks = await drawnInFour(page)
  // The view is still looked at, so that what comes into it is met: but no more than five times a second.
  expect(looks).toBeGreaterThanOrEqual(3)
  expect(looks).toBeLessThanOrEqual(21)
  // The movers' clock kept its pace all the while. The canvas is written when a look is drawn, so a
  // look still in flight at three seconds is allowed to finish before the clock is read.
  const before = await life(page)
  await page.waitForTimeout(3000)
  if ((await life(page)).run - before.run < 2) {
    const mid = (await life(page)).second
    await expect.poll(async () => (await life(page)).second, { timeout: 10000 }).not.toBe(mid)
  }
  expect((await life(page)).run - before.run).toBeGreaterThanOrEqual(2)
  expect(await twice(page)).toBe(0)
})

test('Leaving the atlas ends its loop, and coming back starts one', async ({ page }) => {
  test.setTimeout(180000)
  await page.setViewportSize({ width: 1280, height: 720 })
  await watch(page)
  await page.goto(moving)
  await moves(page)
  // To another page of the site without loading a new document: the atlas is taken down, not the window.
  await page.evaluate(() => ((window as unknown as { __kept: boolean }).__kept = true))
  await page.locator('header').getByRole('link', { name: 'About', exact: true }).click()
  await expect(page).toHaveURL(/\/about$/)
  await expect(page.locator('.stage canvas')).toHaveCount(0)
  expect(await page.evaluate(() => (window as unknown as { __kept?: boolean }).__kept)).toBe(true)
  expect(await loops(page)).toBe(0)

  await page.goBack()
  await expect(page).toHaveURL(/\/explore/)
  await moves(page)
  const back = await loops(page)
  expect(back).toBeGreaterThanOrEqual(1)
  expect(back).toBeLessThanOrEqual(2)
  expect(await twice(page)).toBe(0)
})

test('Nothing modern moves in an earlier year, and nothing at all under the fixed sun', async ({ page }) => {
  test.setTimeout(120000)
  await page.setViewportSize({ width: 1280, height: 720 })
  await watch(page)
  // 1950, opened directly: the movers are never made.
  await page.goto(`/explore?year=1950&${flow}&${inland}&at=${monday}`)
  await expect(canvas(page)).toHaveAttribute('data-life', 'unmade', { timeout: 30000 })
  await rests(page)
  await page.waitForTimeout(1500)
  await expect(canvas(page)).toHaveAttribute('data-life', 'unmade')

  // Today from there, and they are made and move; back to an earlier year, and they are put away. The earlier
  // island is framed whole, with its water in sight and moving, so frames go on being drawn: in none of them are the movers stood.
  const years = page.getByRole('group', { name: 'Years with dated records' })
  await years.getByRole('button', { name: 'Today' }).click()
  await moves(page)
  await years.getByRole('button', { name: '1954' }).click()
  await expect(canvas(page)).toHaveAttribute('data-life', 'idle', { timeout: 30000 })
  await page.waitForTimeout(2500)
  await expect(canvas(page)).toHaveAttribute('data-life', 'idle')
  await years.getByRole('button', { name: 'Today' }).click()
  await moves(page)
  expect(await loops(page)).toBeLessThanOrEqual(2)

  // The fixed sun is the picture as it was before there was a time of day: no movers, and no switch for them.
  await page.goto(`/explore?${flow}&${inland}&at=fixed`)
  await expect(canvas(page)).toHaveAttribute('data-life', 'unmade', { timeout: 30000 })
  await rests(page)
  await page.waitForTimeout(1500)
  await expect(canvas(page)).toHaveAttribute('data-life', 'unmade')
  await openClock(page)
  await expect(toggle(page)).toHaveCount(0)
  expect(await twice(page)).toBe(0)
})

test('On a phone the switch takes a finger, hides nothing and is hidden by nothing, on the island and in the Village', async ({ browser }) => {
  test.setTimeout(120000)
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  const box = async (selector: string) => (await page.locator(selector).first().boundingBox())!
  const apart = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
    a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y
  /** True when a tap anywhere on the switch lands on the switch, and not on something lying over it. */
  const reachable = () =>
    page.locator('.dayLife').evaluate((el) => {
      const r = el.querySelector('input')!.getBoundingClientRect()
      const spots = [0.1, 0.5, 0.9].flatMap((u) => [0.1, 0.5, 0.9].map((v) => [r.x + r.width * u, r.y + r.height * v]))
      return spots.every(([x, y]) => el.contains(document.elementFromPoint(x, y)))
    })

  await page.goto(`/explore?at=${monday}`)
  await expect.poll(() => state(page), { timeout: 30000 }).toMatch(/still|moving/)
  await clock(page).locator('.dayChip').tap()
  await expect(toggle(page)).toBeChecked()
  // What takes the finger is 44 px each way, as every part of the clock is on a phone, and it lies over no other control.
  const finger = await box('.dayLife input')
  expect(finger.width).toBeGreaterThanOrEqual(44)
  expect(finger.height).toBeGreaterThanOrEqual(44)
  expect(await reachable()).toBe(true)
  for (const other of ['.dayPicks', '.dayDate']) expect(apart(finger, await box(other)), other).toBe(true)
  // It reaches up over the foot of the slider's row, and leaves the slider its track and its thumb: a tap on the
  // track above the switch, or within a thumb's reach under it, is still the slider's.
  const track = await box('.dayTrack input')
  for (const below of [0, 8]) {
    const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.getAttribute('aria-label'), [finger.x + finger.width / 2, track.y + track.height / 2 + below])
    expect(hit, 'the slider, ' + below + ' px under its middle').toBe('Time of day')
  }
  // The open clock is no taller for the switch: it stays clear of the landmarks' bar above it, the chip
  // and "Now" under it, the years with a record and the timeline.
  const panel = await box('.dayPanel')
  for (const other of ['.lmFold', '.dayChip', '.dayNow', '.recordYears', '.timeDock']) expect(apart(panel, await box(other)), other).toBe(true)
  expect(panel.x).toBeGreaterThanOrEqual(0)
  expect(panel.x + panel.width).toBeLessThanOrEqual(390)
  await page.locator('.dayLife').tap()
  await expect(toggle(page)).not.toBeChecked()
  await expect(canvas(page)).toHaveAttribute('data-life', 'off')
  await page.locator('.dayLife').tap()
  await expect(toggle(page)).toBeChecked()
  await expect.poll(() => state(page)).toMatch(/still|moving/)

  // In the Village the clock opens downward over a shorter map: the switch is above the timeline, not under it.
  await page.goto(`/village?at=${monday}`)
  await expect.poll(() => state(page), { timeout: 30000 }).toMatch(/still|moving/)
  await clock(page).locator('.dayChip').tap()
  await expect(toggle(page)).toBeChecked()
  expect(await reachable()).toBe(true)
  expect(apart(await box('.dayLife'), await box('.timeDock'))).toBe(true)
  await page.locator('.dayLife').tap()
  await expect(canvas(page)).toHaveAttribute('data-life', 'off')
  await context.close()
})
