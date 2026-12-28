import { test, expect, type Page } from '@playwright/test'
import sharp from 'sharp'
import { openTime, sheets } from './timeline'

// The time of day on today's map (src/atlas/island-time.tsx, DayClock): one bar, always in sight,
// with the time, a slider and "Now". A chosen time is kept in the address as `at=2026-12-19T21:00`,
// in Tampa time; with no `at` the map is live. On a phone the same bar is in the Time sheet, under the years.

const night = '/explore?at=2026-12-19T21:00'
const clock = (page: Page) => page.getByRole('group', { name: 'Time of day in Tampa' })
const slider = (page: Page) => clock(page).getByRole('slider', { name: 'Time of day' })
const now = (page: Page) => clock(page).getByRole('button', { name: /^Now/ })

/** How light a piece of the map is, 0 to 255, away from the bar and the panel. */
async function brightness(page: Page) {
  const { channels } = await sharp(await page.screenshot({ clip: { x: 700, y: 400, width: 300, height: 200 } })).stats()
  return channels.slice(0, 3).reduce((sum, channel) => sum + channel.mean, 0) / 3
}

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
  // A run of arrows, faster than a paint, still moves five minutes each.
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight')
  await expect(clock(page)).toContainText('9:35 PM')
  await expect(page).toHaveURL(/at=2026-12-19T21(:|%3A)35/)
  await page.keyboard.press('PageUp')
  await expect(clock(page)).toContainText('10:35 PM')
  await page.keyboard.press('Home')
  await expect(clock(page)).toContainText('12:00 AM')
  // Midnight is the start of the bar: a step back stays there, on the same date.
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('PageDown')
  await expect(clock(page)).toContainText('12:00 AM')
  await expect(page).toHaveURL(/at=2026-12-19T00(:|%3A)00/)
  await page.keyboard.press('End')
  await expect(clock(page)).toContainText('11:59 PM')
  await expect(page).toHaveURL(/at=2026-12-19T23(:|%3A)59/)

  // "Now" follows the real time again, and the address forgets the chosen one.
  await now(page).click()
  await expect(now(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(page).not.toHaveURL(/at=/)
  await expect(clock(page).locator('.dayDate')).toHaveCount(0)
  // The time is not a live region: it changes every minute, and would be read out each time.
  await expect(clock(page).locator('.dayRead')).toHaveAttribute('aria-live', 'off')
})

test('Dragging the slider changes the time at once, to the nearest five minutes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(night + '&atlaslevel=3&life=0')
  await expect(page.getByRole('button', { name: 'Map help' })).toBeVisible()
  const dark = await brightness(page)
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
  // The map is in daylight while the slider is still held.
  await expect.poll(() => brightness(page), { timeout: 15000 }).toBeGreaterThan(dark + 40)
  await page.mouse.up()
  expect(await read.textContent()).toMatch(/:\d[05] /)
  await expect(page).toHaveURL(/at=2026-12-19T1[12]/)
})

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }])
  test(`A drag from the live time leaves the slider where it is (${viewport.width} px)`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize(viewport)
    await page.goto('/explore?atlaslevel=3')
    if (viewport.width < 741) await openTime(page)
    await expect(now(page)).toHaveAttribute('aria-pressed', 'true')
    const box = (await slider(page).boundingBox())!
    const share = Number(await slider(page).inputValue()) / 1439
    const y = box.y + box.height / 2
    const x = box.x + 12 + (box.width - 24) * share
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + (share < 0.5 ? 20 : -20), y, { steps: 5 })
    await expect(now(page)).toHaveAttribute('aria-pressed', 'false')
    expect(await slider(page).boundingBox()).toEqual(box)
    await page.mouse.up()
  })

test('A swipe up the page that begins on the slider gives back the time that was shown', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
  const page = await context.newPage()
  await page.goto('/explore?at=2026-12-19T21:00&atlaslevel=3')
  await openTime(page)
  await expect(clock(page)).toContainText('9:00 PM')
  // A finger comes down at the start of the day, and the browser then takes the touch for its own.
  await slider(page).evaluate((el: HTMLInputElement) => {
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }))
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, '60')
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await expect(clock(page)).toContainText('1:00 AM')
  await slider(page).dispatchEvent('pointercancel')
  await expect(clock(page)).toContainText('9:00 PM')
  await expect(page).toHaveURL(/at=2026-12-19T21(:|%3A)00/)
  await context.close()
})

test('“Now” is the time it is, however long the page has stood, and a time held past midnight has its date', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-22T15:00:00-05:00') })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/explore?at=2026-12-22T09:00&atlaslevel=3')
  await expect(clock(page)).toContainText('9:00 AM')
  await expect(clock(page).locator('.dayDate')).toHaveCount(0)
  // Three hours on, still held.
  await page.clock.setSystemTime(new Date('2026-12-22T18:00:00-05:00'))
  await now(page).click()
  await expect(clock(page).locator('.dayTime')).toHaveText(/^6:0\d PM$/)
  await expect(clock(page).locator('.srOnly')).toHaveText(/^6:0\d PM, Tuesday, December 22, 2026\. Dusk\. Live: the time in Tampa now\.$/)
  // Held at 11 PM, and the next day the slider is moved again: it is yesterday's date, and says so.
  await slider(page).focus()
  await page.keyboard.press('End')
  await expect(clock(page)).toContainText('11:59 PM')
  await expect(clock(page).locator('.dayDate')).toHaveCount(0)
  await page.clock.setSystemTime(new Date('2026-12-23T08:00:00-05:00'))
  await page.keyboard.press('PageDown')
  await expect(clock(page)).toContainText('10:59 PM')
  await expect(clock(page).locator('.dayDate')).toHaveText('Dec 22')
})

test('The time and a still map go with the reader into the Village and back', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?at=2026-12-19T21:00&life=0&atlaslevel=3&cam=470,-480,6,0,35')
  await page.getByRole('button', { name: /^The Village East Davis/ }).click()
  await expect(page).toHaveURL(/view=village/)
  await expect(page).toHaveURL(/life=0/)
  await expect(page).toHaveURL(/at=2026-12-19T21/)
  await expect(clock(page)).toContainText('9:00 PM')
  // A time chosen a moment before leaving goes along as well.
  await slider(page).focus()
  await page.keyboard.press('PageUp')
  await page.getByRole('button', { name: 'The whole island' }).click()
  await expect(page).not.toHaveURL(/view=village/)
  await expect(page).toHaveURL(/life=0/)
  await expect(page).toHaveURL(/at=2026-12-19T22/)
  await expect(clock(page)).toContainText('10:00 PM')
})

test('On a slow machine a press is never lost and the time never goes back', async ({ page, context }) => {
  // Twenty-four presses under a tenfold CPU throttle take about a second each on GitHub, so the
  // default 45 s ends while the last assertion is still waiting for the bar.
  test.setTimeout(120000)
  await page.setViewportSize({ width: 900, height: 600 })
  await page.goto('/explore?at=2026-12-21T17:00&atlaslevel=3')
  await expect(page.getByRole('button', { name: 'Map help' })).toBeVisible()
  await expect(clock(page)).toBeVisible()
  await page.evaluate(() => {
    const read = document.querySelector('.dayTime')!
    const seen: string[] = ((window as unknown as { seen: string[] }).seen = [])
    new MutationObserver(() => seen.push(read.textContent!)).observe(read, { characterData: true, childList: true, subtree: true })
  })
  await slider(page).focus()
  await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 10 })
  // The address is written a fifth of a second after a press, so presses about that far apart cross it on its way.
  for (let i = 0; i < 24; i++) {
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(150 + (i % 8) * 20)
  }
  await expect(clock(page)).toContainText('7:00 PM')
  await expect(page).toHaveURL(/at=2026-12-21T19(:|%3A)00/)
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen)
  expect(seen).toEqual(Array.from({ length: 24 }, (_, i) => `${5 + Math.floor(((i + 1) * 5) / 60)}:${String(((i + 1) * 5) % 60).padStart(2, '0')} PM`))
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
  // Today's accuracy is in the sidebar still, and what moves is said to be an illustration in the map's help.
  await page.goto('/explore')
  await expect(page.locator('.yearPanel')).toContainText('within about 5 m')
  await page.getByRole('button', { name: 'Map help' }).click()
  await expect(page.locator('.guide')).toContainText(/The rest is illustration:.*people, aircraft and the lights at night/)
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
  ['a phone with the browser’s bars', { width: 390, height: 664 }],
  ['a small phone', { width: 320, height: 568 }],
  ['a tablet', { width: 768, height: 1024 }],
] as const)
  test(`On ${size} every part of the bar can be pressed, and it covers none of the map’s buttons`, async ({ page }) => {
    // Nine atlas views, each waiting until Map help is on the page, take about half a minute here
    // and longer on GitHub's software WebGL, so the default 45 s ends while a later view is still loading.
    test.setTimeout(120000)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize(viewport)
    for (const [query, timed] of [
      ['at=2026-12-19T19:00', true],
      ['at=2026-12-19T19:00&cam=470,-480,6,0,35', true],
      ['at=2026-12-19T19:00&landmark=davis-islands-coliseum', true],
      ['view=village&at=2026-12-19T19:00', true],
      ['view=village&at=2026-12-19T19:00&building=bld-0005', true],
      ['view=village&walk=little-palm&at=2026-12-19T19:00', true],
      ['year=1926', false],
      ['year=1950&cam=470,-480,6,0,35', false],
      ['view=village&year=1960', false],
    ] as const) {
      const address = '/explore?atlaslevel=3&life=0&' + query
      await page.goto(address)
      await expect(page.getByRole('button', { name: 'Map help' })).toBeVisible()
      const check = async (parts: string, least: number) => {
        const found = await page.evaluate(
          (parts) =>
            [...document.querySelectorAll(parts)]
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
          parts,
        )
        expect(found.length, address).toBeGreaterThanOrEqual(least)
        for (const { name, width, height, right, clear } of found) {
          expect(height, `${address}: ${name}, height`).toBeGreaterThanOrEqual(44)
          expect(width, `${address}: ${name}, width`).toBeGreaterThanOrEqual(44)
          expect(right, `${address}: ${name}, right edge`).toBeLessThanOrEqual(viewport.width)
          expect(clear, `${address}: ${name} is covered`).toBe(true)
        }
        return found.map(({ name }) => name)
      }
      const time = '.dayClock button, .dayClock input, .timeDock > button, .dockSteps button, .dockModes button'
      const map = '.controls button, .streetEntry, .lmFold, .walkBar button, .walkBar select, .walkBar input'
      let names: string[]
      if (viewport.width < 741) {
        // The map's own buttons first, then the Time sheet over it. With a record open, Time closes it.
        await check(map + ', .phoneBar button, .villageChip, .mapBack', 7)
        await openTime(page)
        names = await check(time + ', .phoneSheetBar button, .phoneBar button', 6)
        // The sheet leaves the map about half the screen, and ends on the bar at the foot.
        const [sheet, foot] = [(await page.locator('.legend').boundingBox())!, (await sheets(page).boundingBox())!]
        expect(sheet.height, address).toBeLessThanOrEqual(viewport.height * 0.52)
        expect(sheet.y + sheet.height, address).toBeLessThanOrEqual(foot.y + 1)
      } else names = await check(time + ', ' + map, 9)
      await expect(slider(page)).toHaveCount(timed ? 1 : 0)
      // The day's slider keeps a way to go worth the name: a pixel is no more than a quarter of an hour.
      if (timed) {
        expect(names).toEqual(expect.arrayContaining(['Time of day', 'Now: follow the time in Tampa']))
        expect((await slider(page).boundingBox())!.width - 24, address).toBeGreaterThanOrEqual(96)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width)
    }
    // The button that closes Map help is as large as the one that opens it.
    if (viewport.width < 741) await page.getByRole('button', { name: 'Close the sheet' }).click()
    await page.getByRole('button', { name: 'Map help' }).click()
    const close = (await page.getByRole('button', { name: 'Close help' }).boundingBox())!
    expect(Math.min(close.width, close.height)).toBeGreaterThanOrEqual(44)
    await page.getByRole('button', { name: 'Close help' }).click()
    await expect(page.locator('.guide')).toHaveCount(0)
  })

test('Beside a panel drawn wide on a tablet the bar keeps a slider worth the name, and nothing covers a button', async ({ page }) => {
  // With no graphics card, as on GitHub's machines, the processor draws the map, and the page can
  // answer nothing for longer than the usual 12 s while it does. The first two waits can meet that.
  test.setTimeout(180000)
  const drawn = { timeout: 80000 }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 768, height: 1024 })
  await page.addInitScript(() => localStorage.setItem('dip:landmark-panel-width', '460'))
  await page.goto('/explore?atlaslevel=3&life=0&at=2026-12-19T19:00&landmark=davis-islands-coliseum')
  await expect(page.getByRole('button', { name: 'Map help' })).toBeVisible(drawn)
  await expect.poll(async () => (await page.locator('.mapWrap').boundingBox())!.width, drawn).toBeLessThan(320)
  expect((await slider(page).boundingBox())!.width - 24).toBeGreaterThanOrEqual(80)
  // The way into the Village is shown here, close over it, and it has its own place.
  await expect(page.locator('.villageChip')).toBeVisible()
  const covered = await page.evaluate(() =>
    [...document.querySelectorAll('.dayClock button, .dayClock input, .controls button, .villageChip')].flatMap((e) => {
      const r = e.getBoundingClientRect()
      const spots = [0.1, 0.5, 0.9].flatMap((x) => [0.2, 0.5, 0.8].map((y) => document.elementFromPoint(r.x + r.width * x, r.y + r.height * y)))
      return spots.every((top) => e.contains(top)) ? [] : [e.getAttribute('aria-label') ?? e.textContent!.trim()]
    }),
  )
  expect(covered).toEqual([])
})

test('On a phone what is opened stands in sight over its record, with its name', async ({ page }) => {
  test.setTimeout(120000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const height of [844, 664])
    for (const [address, label] of [
      ['/explore?landmark=davis-islands-coliseum', '.lmPin.active .lmPinLabel'],
      ['/explore?landmark=davis-islands-coliseum&year=1928', '.lmPin.active .lmPinLabel'],
      ['/village?building=bld-0005', '.buildingTag[data-tag="selected"]'],
      ['/village?building=bld-0029&year=1960', '.buildingTag[data-tag="selected"]'],
    ]) {
      await page.setViewportSize({ width: 390, height })
      await page.goto(address + '&atlaslevel=3&life=0&at=2026-12-22T16:40')
      await expect(page.getByRole('button', { name: 'Map help' })).toBeVisible()
      // The record's sheet ends on the bar at the foot of the screen, and the top of Close is Close.
      const [sheet, bar] = [(await page.locator('.legend').boundingBox())!, (await sheets(page).boundingBox())!]
      expect(sheet.y + sheet.height).toBeLessThanOrEqual(bar.y + 1)
      const close = (await page.locator('.legend .lmClose').boundingBox())!
      expect(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.lmClose'), [close.x + close.width / 2, close.y + 2])).toBe(true)
      // Its name is over the record, not behind it, and under none of the map's buttons.
      await expect
        .poll(
          () =>
            page.evaluate((label) => {
              const name = [...document.querySelectorAll<HTMLElement>(label)].find((e) => e.checkVisibility({ visibilityProperty: true }))
              if (!name) return ['no name']
              const n = name.getBoundingClientRect()
              const map = document.querySelector('.mapWrap')!.getBoundingClientRect()
              const over = [...document.querySelectorAll('.legend, .controls, .streetEntry')].filter((e) => {
                const r = e.getBoundingClientRect()
                return n.left < r.right && n.right > r.left && n.top < r.bottom && n.bottom > r.top
              })
              return [...over.map((e) => e.className), ...(n.top < map.top ? ['off the map'] : [])]
            }, label),
          { message: `${address} at ${height}`, timeout: 10000 },
        )
        .toEqual([])
    }
})

/** Where the scene draws the pin or the marker of what is opened, on the map: also where a cluster stands for it. */
const openedAt = (page: Page) =>
  page.evaluate(() => {
    const map = document.querySelector('.mapWrap')!.getBoundingClientRect()
    const pin = document.querySelector('.lmPin.active')?.getBoundingClientRect()
    return pin ? Math.round(pin.y + pin.height / 2 - map.y) : -1
  })

test('What is opened is in sight on a phone from the first one on, in a past year and on a phone held sideways', async ({ page }) => {
  test.setTimeout(120000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const over = async (message: string) => {
    const [sheet, map] = [(await page.locator('.legend').boundingBox())!, (await page.locator('.mapWrap').boundingBox())!]
    await expect.poll(async () => { const y = await openedAt(page); return y > 0 && y < sheet.y - map.y }, { message, timeout: 10000 }).toBe(true)
  }
  // The first landmark of a visit: its drawer is fetched while the map is already on its way there.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/explore?atlaslevel=3&life=0&at=2026-12-22T16:40')
  await expect(page.getByRole('button', { name: 'Map help' })).toBeVisible()
  await sheets(page).getByRole('button', { name: 'Places' }).click()
  await page.locator('[data-landmark-row="davis-islands-coliseum"]').click()
  await expect(page.locator('.legend').getByRole('heading', { name: 'Davis Islands Coliseum' })).toBeVisible()
  await over('the first landmark opened')
  for (const [width, height, address] of [
    [390, 664, '/explore?place=tampa-police-helicopter-crash-1971&year=1971'],
    [320, 568, '/explore?place=tampa-police-helicopter-crash-1971&year=1971'],
    [667, 375, '/explore?landmark=davis-islands-coliseum'],
    [568, 320, '/explore?landmark=davis-islands-coliseum'],
  ] as const) {
    await page.setViewportSize({ width, height })
    await page.goto(address + '&atlaslevel=3&life=0')
    await expect(page.getByRole('button', { name: 'Map help' })).toBeVisible()
    await over(`${address} at ${width} by ${height}`)
    // Drawn up, the record leaves some of the map and does not reach the site's header.
    await page.getByRole('button', { name: 'Show more of the record' }).click()
    await expect
      .poll(async () => (await page.locator('.legend').boundingBox())!.y - (await page.locator('.mapWrap').boundingBox())!.y)
      .toBeCloseTo(48, 0)
  }
})

test('On a wide map a record opened from one at full screen is framed as any other', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/village?building=bld-0005&atlaslevel=3&life=0&at=2026-12-22T16:40')
  await expect(page.getByRole('button', { name: 'Map help' })).toBeVisible()
  const tag = page.locator('.buildingTag[data-tag="selected"]')
  const next = page.getByRole('button', { name: /^Next building/ })
  const place = async () => {
    await expect(tag).toBeVisible()
    return Math.round((await tag.boundingBox())!.y)
  }
  await next.click()
  await expect(page).not.toHaveURL(/bld-0005/)
  const usual = await place()
  await page.getByRole('button', { name: /^Previous building/ }).click()
  await expect(page).toHaveURL(/bld-0005/)
  await page.getByRole('button', { name: 'Expand the record to full screen' }).click()
  await next.click()
  await expect(page).not.toHaveURL(/bld-0005/)
  await expect.poll(place).toBe(usual)
})

test('On a phone the bar at the foot marks the sheet that is on the screen, not one a record covers', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/explore?year=1927&atlaslevel=3&life=0')
  await openTime(page)
  const time = sheets(page).getByRole('button', { name: /^Time/ })
  await expect(time).toHaveAttribute('aria-pressed', 'true')
  // A story opened from the year's record takes the sheet's place, and the bar says so.
  await page.getByRole('region', { name: 'Island Stories set in 1927' }).getByRole('button').first().click()
  await expect(page).toHaveURL(/story=/)
  await expect(time).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.legend > .timeDock')).toHaveCount(0)
  // One press on Time leaves the story for the years.
  await time.click()
  await expect(page).not.toHaveURL(/story=/)
  await expect(time).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.legend > .timeDock')).toBeVisible()
})

test('On a phone the bar at the foot is as wide as the screen, and the list of places ends over it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 664 })
  await page.goto('/explore?atlaslevel=3&life=0&at=2026-12-22T16:40')
  await expect(page.getByRole('button', { name: 'Map help' })).toBeVisible()
  const bar = (await sheets(page).boundingBox())!
  expect([bar.x, bar.width]).toEqual([0, 390])
  await sheets(page).getByRole('button', { name: 'Places' }).click()
  const last = page.locator('.legend .lmDirectory.panel-variant button:visible, .legend .lmDirectory.panel-variant a:visible').last()
  await last.scrollIntoViewIfNeeded()
  const row = (await last.boundingBox())!
  expect(row.y + row.height).toBeLessThanOrEqual(bar.y)
})

test('With the whole island in view, a name that a control or the note of an event would cover is not written', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const [width, height] of [[768, 1024], [844, 390]]) {
    await page.setViewportSize({ width, height })
    await page.goto('/explore?atlaslevel=3&life=0&at=2026-12-19T19:00')
    await expect(page.locator('.dayEvent')).toBeVisible()
    await expect(page.locator('[data-lm-pin][data-labelled]').first()).toBeAttached()
    await expect
      .poll(() =>
        page.evaluate(() => {
          const over = [...document.querySelectorAll('.dayBar, .controls, .dockYear, .dayEvent, .lmDirectory.floating')].map((e) => e.getBoundingClientRect())
          return [...document.querySelectorAll('.stage [data-labelled="1"] .lmPinLabel')]
            .filter((e) => {
              const r = e.getBoundingClientRect()
              return over.some((o) => r.left < o.right && r.right > o.left && r.top < o.bottom && r.bottom > o.top)
            })
            .map((e) => e.textContent)
        }),
      )
      .toEqual([])
  }
})

test('With no WebGL the time in Tampa goes on by itself', async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return /webgl/.test(type) ? null : (get as (...a: unknown[]) => unknown).call(this, type, ...rest)
    } as typeof get
  })
  await page.clock.install({ time: new Date('2026-12-22T21:58:30Z') })
  await page.goto('/explore')
  await expect(page.locator('.dayStill')).toContainText('4:58 PM in Tampa')
  await page.clock.runFor(95_000)
  await expect(page.locator('.dayStill')).toContainText('5:00 PM in Tampa')
})

test('On the whole island the names of its two ends are written, clear of the buttons', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?atlaslevel=3&life=0&at=2026-12-22T16:40')
  for (const name of ['Tampa General', 'Yacht Club'])
    await expect(page.locator('[data-lm-pin][data-labelled="1"]', { hasText: name })).toBeVisible()
})

test('On a phone’s street walk the storefront is in sight, on a street and not on water', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const height of [844, 664]) {
    await page.setViewportSize({ width: 390, height })
    await page.goto('/village?walk=little-palm&atlaslevel=3&life=0&at=2026-12-22T16:40')
    await expect(page.getByRole('button', { name: 'Map help' })).toBeVisible()
    const box = async (selector: string) => (await page.locator(selector).first().boundingBox())!
    // Between the buttons and the walk's bar there is a clear view.
    const [buttons, walk] = [await box('.controls'), await box('.walkBar')]
    expect(walk.y - buttons.y - buttons.height).toBeGreaterThanOrEqual(90)
    // The bay is far off here. Its green lay over the road at this shape of the screen.
    await expect
      .poll(async () => {
        const { data, info } = await sharp(await page.locator('.stage canvas, canvas').first().screenshot())
          .raw()
          .toBuffer({ resolveWithObject: true })
        const at = (Math.floor(info.height * 0.66) * info.width + 4) * info.channels
        return data[at + 1] - data[at]
      }, { timeout: 15000 })
      .toBeLessThan(12)
  }
})
