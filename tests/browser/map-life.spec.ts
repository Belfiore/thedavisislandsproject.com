import { test, expect, type Page } from '@playwright/test'
import { toRecord } from './timeline'

// Map life (src/atlas/life): the cars, boats, people and aircraft that move on today's island, and
// the rules they move by, checked in a page. What is about at an hour, and where, is checked without
// a browser (tests/atlas-life-*.test.ts); here it is the frames: that one loop draws them, that no
// frame is asked for when nothing may move, and that the address (`life=0`), the year and the fixed sun
// are obeyed. There is no switch for it on the page: on today's island it is always on.
//
// The suite draws with no graphics card. On such a machine the atlas holds what moves by itself
// still, as it does for reduced motion, so that the page can answer (one test here holds it to
// that). `atlasflow=1` draws it moving all the same, as a card would, and that is how the rest of
// these tests hold the rules of motion: what moves is drawn on the display's own frames, on no
// timer, and a slow card is given a plainer picture, never a pause. `atlaslevel=2` holds one
// level so that the tests do not depend on how fast this machine is. Nothing in the atlas links
// to either.

/** Over the middle of the island, close in: no water is in sight, so with nothing astir no frame is asked for. */
const inland = 'cam=240,-290,12,0,35'
/** A Monday at five in the afternoon, in Tampa: the evening's traffic. */
const monday = '2026-12-21T17:00'
const flow = 'atlaslevel=2&atlasflow=1&pins=0&events=0'
const moving = `/explore?${flow}&${inland}&at=${monday}`

type Frames = { tally: { run: number; twice: number; timed: number; longest: number }; recurring: (least: number) => number; counts: () => number[]; reset: () => void; hide: (on: boolean) => void }
const frames = () => (window as unknown as { __frames: Frames }).__frames

/**
 * Counts the page's animation frames from before its first script. `twice` counts every time a
 * callback was asked for while it was already waiting: the atlas's loop hands the display one
 * function, so two loops, or one loop asking twice, would show here. `recurring` is how many
 * different callbacks ran at least so many times since the last reset: a loop is one, and the
 * pacer's poll of the graphics card (pace.ts) is the only other the atlas has.
 * The page can also be told it is hidden, as a tab behind another is.
 * `timed` counts the frames that were asked for from inside a timer, and `longest` is the longest
 * the page went between two frames since the last reset: motion that waits on a timer shows in the
 * first, and a pause in the second.
 */
async function watch(page: Page) {
  await page.addInitScript(() => {
    const ask = window.requestAnimationFrame.bind(window)
    const drop = window.cancelAnimationFrame.bind(window)
    const waiting = new Map<number, FrameRequestCallback>()
    const ran = new Map<FrameRequestCallback, number>()
    const tally = { run: 0, twice: 0, timed: 0, longest: 0 }
    let inTimer = 0
    let last = 0
    const wait = window.setTimeout.bind(window)
    const timer = (fn: TimerHandler, ms?: number, ...rest: unknown[]) =>
      wait(
        (...given: unknown[]) => {
          inTimer++
          try {
            if (typeof fn === 'function') fn(...given)
          } finally {
            inTimer--
          }
        },
        ms,
        ...rest,
      )
    window.setTimeout = timer as typeof window.setTimeout
    window.requestAnimationFrame = (fn) => {
      for (const other of waiting.values()) if (other === fn) tally.twice++
      if (inTimer) tally.timed++
      const id = ask((time) => {
        waiting.delete(id)
        tally.run++
        const now = performance.now()
        if (last) tally.longest = Math.max(tally.longest, now - last)
        last = now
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
      reset: () => {
        ran.clear()
        tally.timed = 0
        tally.longest = 0
        last = 0
      },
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
/** Leaves map life out, or brings it back, as a link followed within the page would: by the address alone. */
const inAddress = (page: Page, on: boolean) =>
  page.evaluate((on) => {
    const query = new URLSearchParams(location.search)
    if (on) query.delete('life')
    else query.set('life', '0')
    history.replaceState(null, '', location.pathname + '?' + query)
  }, on)

test('What moves is drawn by the one loop: turned off and on, scrubbed and returned to live, it never leaves two frames waiting', async ({ page }) => {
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

  // Off and on by the address, a dozen times and as fast as it will go, and off at the end: the map agrees, and
  // on again there is still one loop.
  for (let i = 0; i < 13; i++) await inAddress(page, i % 2 === 1)
  await expect(canvas(page)).toHaveAttribute('data-life', 'off')
  await inAddress(page, true)
  await moves(page)
  expect(await loops(page)).toBeLessThanOrEqual(2)

  // The slider, dragged through two and a half hours by keyboard: the movers are of the new time, and still one loop.
  const slider = clock(page).getByRole('slider', { name: 'Time of day' })
  await slider.focus()
  for (let i = 0; i < 30; i++) await page.keyboard.press('ArrowRight')
  await expect(clock(page)).toContainText('7:30 PM')
  await moves(page)
  await expect
    .poll(async () => (await life(page)).second, { timeout: 20000 })
    .toBeGreaterThanOrEqual(Date.UTC(2026, 11, 22, 0, 30) / 1000)
  expect((await life(page)).second).toBeLessThan(Date.UTC(2026, 11, 22, 1, 0) / 1000)
  expect(await loops(page)).toBeLessThanOrEqual(2)

  // "Now" follows the real time again: the movers are of this minute.
  await clock(page).getByRole('button', { name: /^Now/ }).click()
  await expect(clock(page).getByRole('button', { name: /^Now/ })).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(async () => Math.abs((await life(page)).second - Date.now() / 1000), { timeout: 20000 }).toBeLessThan(180)
  expect((await life(page)).run).toBe(0)
  expect(await loops(page)).toBeLessThanOrEqual(2)
  expect(await twice(page)).toBe(0)
})

test('Map life has no switch: `life=0` in the address leaves it out, nothing is stood and no frame is asked for', async ({ page }) => {
  test.setTimeout(120000)
  await page.setViewportSize({ width: 900, height: 600 })
  await watch(page)
  await page.goto(moving)
  await moves(page)
  await expect(page.getByRole('switch', { name: 'Map life' })).toHaveCount(0)
  await inAddress(page, false)
  await expect(canvas(page)).toHaveAttribute('data-life', 'off')
  // With nothing astir and no water in sight the atlas draws on demand again: not one frame.
  await rests(page)

  // Opened from that address, the movers are never made.
  await page.reload()
  await expect(canvas(page)).toHaveAttribute('data-life', 'off')
  await rests(page)
  await expect(canvas(page)).toHaveAttribute('data-life', 'off')
  // The choice is the address's, and a change of the time keeps it.
  await clock(page).getByRole('slider', { name: 'Time of day' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(/17(:|%3A)05/)
  await expect(page).toHaveURL(/life=0/)
  await inAddress(page, true)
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

  // The address leaves them out as it does with motion.
  await inAddress(page, false)
  await expect(canvas(page)).toHaveAttribute('data-life', 'off')
  expect(await twice(page)).toBe(0)
})

test('With no graphics card what moves by itself stands still, the page is left alone, and the reader’s own move is drawn', async ({ page }) => {
  test.setTimeout(180000)
  await page.setViewportSize({ width: 900, height: 600 })
  await watch(page)
  // The address a reader has: no level held and nothing that asks for motion. This machine draws on its processor,
  // where a picture takes a quarter of a second and more and the page can answer nothing meanwhile.
  await page.goto(`/explore?pins=0&events=0&${inland}&at=${monday}`)
  await expect.poll(() => state(page), { timeout: 60000 }).toBe('still')
  await rests(page)
  const first = await life(page)
  expect(first.run).toBe(0)
  expect(first.second).toBe(Date.UTC(2026, 11, 21, 22, 0) / 1000)
  expect(first.total).toBeGreaterThan(30)
  await page.waitForTimeout(1500)
  expect(await life(page)).toEqual(first)
  // The whole island, with its water in sight: that stands still too, and once the map is whole no frame is asked for.
  await page.goto(`/explore?pins=0&events=0&at=${monday}`)
  await expect.poll(() => state(page), { timeout: 60000 }).toMatch(/still|idle/)
  await rests(page)
  // What the reader moves is drawn all the same, and the map rests again after it.
  const before = await run(page)
  const box = (await canvas(page).boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 20, { steps: 4 })
  await page.mouse.up()
  expect((await run(page)) - before).toBeGreaterThan(0)
  await rests(page)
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
  test.setTimeout(240000)
  // A small picture, so that a frame here is drawn in much less than the slow look's wait.
  await page.setViewportSize({ width: 520, height: 400 })
  await watch(page)
  // After half past three on a Monday morning, close in over the middle of the island: a few things are about, and none of
  // them here, unless somebody walks by. Who walks by in which minute changes with every walk that is added to the map, and
  // one takes most of a minute to pass. So where the first minute has a passer-by the next one is opened, and not waited out.
  // Four seconds with nothing in sight from their first to their last: sixteen waits of 230 ms stretch past those four on
  // GitHub, where each census read can take a second, and then a passer-by is counted in a window that was meant to hold none.
  let minute = 28
  let looks = 0
  await expect(async () => {
    minute += 4
    await page.goto(`/explore?${flow}&${inland}&at=2026-12-21T03:${minute}`)
    await expect.poll(() => state(page), { timeout: 60000 }).toBe('moving')
    expect((await life(page)).total).toBeGreaterThan(0)
    await expect.poll(async () => (await life(page)).near ?? NaN, { timeout: 10000 }).toBe(0)
    const seen: number[] = []
    const counted = drawnInFour(page)
    const until = Date.now() + 4000
    while (Date.now() < until) {
      seen.push((await life(page)).near ?? NaN)
      const left = until - Date.now()
      if (left > 0) await page.waitForTimeout(Math.min(230, left))
    }
    looks = await counted
    seen.push((await life(page)).near ?? NaN)
    expect(seen.length).toBeGreaterThan(0)
    expect(Math.max(...seen)).toBe(0)
  }).toPass({ timeout: 180000, intervals: [500] })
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
  await toRecord(page, 'Today')
  await moves(page)
  await toRecord(page, '1954')
  await expect(canvas(page)).toHaveAttribute('data-life', 'idle', { timeout: 30000 })
  await page.waitForTimeout(2500)
  await expect(canvas(page)).toHaveAttribute('data-life', 'idle')
  await toRecord(page, 'Today')
  await moves(page)
  expect(await loops(page)).toBeLessThanOrEqual(2)

  // The fixed sun is the picture as it was before there was a time of day: no movers.
  await page.goto(`/explore?${flow}&${inland}&at=fixed`)
  await expect(canvas(page)).toHaveAttribute('data-life', 'unmade', { timeout: 30000 })
  await rests(page)
  await page.waitForTimeout(1500)
  await expect(canvas(page)).toHaveAttribute('data-life', 'unmade')
  expect(await twice(page)).toBe(0)
})

test('On a phone what moves is always on, on the island and in the Village, and only the address leaves it out', async ({ browser }) => {
  test.setTimeout(120000)
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  for (const address of [`/explore?at=${monday}`, `/village?at=${monday}`]) {
    await page.goto(address)
    await expect.poll(() => state(page), { timeout: 30000 }).toMatch(/still|moving/)
    expect((await life(page)).total).toBeGreaterThan(30)
    await expect(page.getByRole('switch', { name: 'Map life' })).toHaveCount(0)
    // Nothing on the page says otherwise, and the address does.
    await inAddress(page, false)
    await expect(canvas(page)).toHaveAttribute('data-life', 'off')
  }
  await context.close()
})

test('What moves is drawn on the display\'s own frames: no timer stands between one frame and the next', async ({ page }) => {
  test.setTimeout(120000)
  await page.setViewportSize({ width: 520, height: 400 })
  await watch(page)
  // No level is held here: this is the picture a reader with a card has. `atlasflow=1` stands in for the card this
  // machine lacks, and without it nothing here would move.
  await page.goto(`/explore?atlasflow=1&pins=0&events=0&${inland}&at=${monday}`)
  await moves(page)
  await page.evaluate(() => (window as unknown as { __frames: Frames }).__frames.reset())
  const from = await run(page)
  await page.waitForTimeout(4000)
  const tally = await page.evaluate(() => (window as unknown as { __frames: Frames }).__frames.tally)
  // Frames kept coming, and none of them was asked for by a timer. The atlas has one timer that asks
  // for a frame, the slow look when nothing that moves is in sight, and here the traffic is in sight.
  expect(tally.run - from).toBeGreaterThan(8)
  expect(tally.timed).toBeLessThanOrEqual(1)
  expect(await state(page)).toBe('moving')
  expect(await twice(page)).toBe(0)
})

test('A slow card is given a plainer picture and never a pause: the movers go on for as long as they are watched', async ({ page }) => {
  test.setTimeout(180000)
  await page.setViewportSize({ width: 520, height: 400 })
  await watch(page)
  // `atlasflow=1` has this machine draw what moves as a card would, and no level is held.
  await page.goto(`/explore?atlasflow=1&pins=0&events=0&${inland}&at=${monday}`)
  await moves(page)
  // This machine has no card, so every frame is a slow one. Twenty seconds is long past the two slow
  // frames after which the atlas used to stop for four seconds and more, and past the rest it took
  // after each frame. In every stretch of it the movers' clock runs on and frames are drawn.
  await page.evaluate(() => (window as unknown as { __frames: Frames }).__frames.reset())
  let before = await life(page)
  let frames = await run(page)
  for (let stretch = 0; stretch < 5; stretch++) {
    await page.waitForTimeout(4000)
    const after = await life(page)
    const drawn = await run(page)
    expect(after.state).toBe('moving')
    expect(after.run - before.run, `the movers' clock in stretch ${stretch}`).toBeGreaterThanOrEqual(2)
    expect(drawn - frames, `frames in stretch ${stretch}`).toBeGreaterThan(4)
    before = after
    frames = drawn
  }
  const tally = await page.evaluate(() => (window as unknown as { __frames: Frames }).__frames.tally)
  expect(tally.longest).toBeLessThan(2500)
  // The level it settled on is one of the ladder's, and the picture is still there to see.
  const level = Number(await canvas(page).getAttribute('data-level'))
  expect(level).toBeGreaterThanOrEqual(0)
  expect(level).toBeLessThanOrEqual(5)
  expect(await twice(page)).toBe(0)
})
