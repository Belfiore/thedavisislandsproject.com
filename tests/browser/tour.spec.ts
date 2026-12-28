import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const phone = { width: 390, height: 844 }
const archives = /^https:\/\/(digitalcollections\.hcplc\.org|digitalcommons\.usf\.edu|commons\.wikimedia\.org|upload\.wikimedia\.org|thumb\.wikimedia\.org)\//

async function mockPhotos(page: Page) {
  const drawing = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#d8c9a3"/></svg>'
  await page.route(archives, (route) => route.fulfill({ contentType: 'image/svg+xml', body: drawing }))
}

/** A voice that says each sentence at once, or that waits, and keeps a list of what it was given. */
async function mockSpeech(page: Page) {
  await page.addInitScript(() => {
    const spoken: string[] = []
    const synth = {
      speaking: false,
      paused: false,
      pending: false,
      getVoices: () => [],
      speak(utter: SpeechSynthesisUtterance) {
        spoken.push(utter.text)
        this.speaking = true
        utter.onstart?.(new Event('start') as SpeechSynthesisEvent)
      },
      cancel() {
        this.speaking = false
      },
      pause() {},
      resume() {},
      addEventListener() {},
      removeEventListener() {},
    }
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth })
    ;(window as unknown as { __spoken: string[] }).__spoken = spoken
  })
}
/** Opens the tour and waits for it to show one screen at a time. */
async function open(page: Page, hash = '') {
  if (page.url().includes('/tour')) await page.goto('/about')
  await page.goto('/tour' + hash)
  await expect(page.locator('.tourApp[data-screen]')).toBeVisible()
}
const screen = (page: Page, name: string) => page.locator(`.tourApp[data-screen="${name}"]`)
const title = (page: Page) => page.getByRole('heading', { level: 1 })
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test('the tour is linked from Explore, and its overview says how far, how long and where it starts', async ({ page }) => {
  await mockPhotos(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/about')
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Explore' }).click()
  await page.locator('#nav-explore').getByRole('link', { name: /Self-guided tour/ }).click()
  await expect(page).toHaveURL(/\/tour$/)
  await expect(title(page)).toHaveText('The island that was sold before it was built')

  await page.setViewportSize(phone)
  // Without scrolling: the picture, the distance, the time, the stops, the start and the button.
  for (const seen of [page.locator('.coverPhoto'), page.getByText('3 miles', { exact: true }), page.getByText('14 stops', { exact: true }), page.getByText(/Starts and ends at the parking lot in Marjorie Park/), page.getByRole('link', { name: 'Start the walk' })])
    await expect(seen).toBeInViewport({ ratio: 0.9 })
  await expect(page.locator('.coverFacts')).toContainText(/hour/)
  await expect(page.getByRole('heading', { name: 'What you will learn' })).toBeAttached()
  await expect(page.locator('.coverStops .stopList li')).toHaveCount(14)
  await expect(page.getByRole('link', { name: /Directions to the parking lot/ })).toHaveAttribute('href', /google\.com\/maps\/dir\/\?api=1&destination=27\.93\d+,-82\.45\d+/)
})

test('the whole walk, from the overview to the end, with only the main button', async ({ page }) => {
  test.setTimeout(90_000)
  await mockPhotos(page)
  await page.setViewportSize(phone)
  await open(page)
  const titles: string[] = []
  await page.getByRole('link', { name: 'Start the walk' }).click()
  for (let n = 1; n <= 14; n++) {
    await expect(screen(page, 'walk')).toBeVisible()
    await expect(page.locator('.barStops')).toContainText(`To stop ${n} of 14`)
    await expect(page.getByText('You are here', { exact: true }).first()).toBeVisible()
    await expect(page.getByText('Go here', { exact: true }).first()).toBeVisible()
    await expect(page.locator('.legSum')).toContainText(/\d+ min\s*[\d.,]+ (feet|miles?)/)
    expect(await page.locator('.steps ol > li').count()).toBeGreaterThan(0)
    await expect(page.getByRole('link', { name: 'Open walking directions' })).toHaveAttribute('href', /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=[\d.]+,-[\d.]+&travelmode=walking$/)
    expect(await sideways(page)).toBe(0)
    await page.locator('.tourMain').click()

    await expect(screen(page, 'stop')).toBeVisible()
    await expect(page.locator('.barStops')).toContainText(`Stop ${n} of 14`)
    // Each screen starts at its top, with the heading read first.
    expect(await page.evaluate(() => scrollY)).toBe(0)
    await expect(title(page)).toBeFocused()
    for (const name of ['Stand here', 'Look for these', 'The story', 'Before you leave']) await expect(page.getByRole('heading', { name, exact: true })).toBeAttached()
    await expect(page.locator('.lookFor ol > li')).toHaveCount(3)
    await expect(page.locator('.mapStand')).toBeAttached()
    expect(await sideways(page)).toBe(0)
    titles.push((await title(page).textContent())!)
    await expect(page.locator('.tourMain')).toContainText(n < 14 ? /^(Walk|Go) to .+\d+ min/ : /Walk back to the car/)
    await page.locator('.tourMain').click()
  }
  expect(new Set(titles).size).toBe(14)
  await expect(page).toHaveURL(/#walk-back$/)
  await page.locator('.tourMain').click()
  await expect(screen(page, 'finish')).toBeVisible()
  await expect(page.locator('.coverFacts')).toContainText('14 stops')
  for (const href of ['/explore', '/stories', '/timeline']) await expect(page.locator(`.onward a[href="${href}"]`)).toBeVisible()
})

test('Back moves one screen and returns to the same line, and a reload stays', async ({ page }) => {
  await mockPhotos(page)
  await page.setViewportSize(phone)
  await open(page)
  await page.getByRole('link', { name: 'Start the walk' }).click()
  await page.locator('.tourMain').click()
  await expect(page).toHaveURL(/#marjorie-park$/)
  await expect(page.locator('.tourMain')).toBeEnabled()
  await page.evaluate(() => window.scrollTo(0, 900))
  await page.locator('.tourMain').click()
  await expect(page).toHaveURL(/#walk-tampa-general$/)
  await page.goBack()
  await expect(page).toHaveURL(/#marjorie-park$/)
  await expect(page.locator('.barStops')).toContainText('Stop 1 of 14')
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(900)
  await page.goBack()
  await expect(page).toHaveURL(/#walk-marjorie-park$/)
  await page.goForward()
  await page.reload()
  await expect(page.locator('.barStops')).toContainText('Stop 1 of 14')

  // A reload comes back to the line it was on. A link from outside opens at the top, where the pin is,
  // and not partway down at the same stop's place in the whole page.
  await page.evaluate(() => window.scrollTo(0, 640))
  await page.reload()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(640)
  await open(page, '#mirasol')
  await expect(page.locator('.mapFrame').first()).toBeInViewport()
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await open(page, '#marjorie-park')

  // The way back on the page itself, for a phone without a back button.
  await page.getByRole('button', { name: 'Back to the directions to this stop' }).click()
  await expect(screen(page, 'walk')).toBeVisible()
  await page.getByRole('button', { name: 'Back to the overview' }).click()
  // The overview offers the place that was left, and a fresh start.
  await expect(page.getByRole('link', { name: /Continue at stop 1/ })).toBeVisible()
  await page.reload()
  await expect(screen(page, 'overview')).toBeVisible()
  await page.getByRole('link', { name: /Continue at stop 1/ }).click()
  await expect(page).toHaveURL(/#walk-marjorie-park$/)
  await page.goBack()
  await page.getByRole('button', { name: 'Start over' }).click()
  await expect(page.getByRole('link', { name: 'Start the walk' })).toBeVisible()
})

test('old stop addresses still open the same places', async ({ page }) => {
  await mockPhotos(page)
  await page.setViewportSize(phone)
  for (const [old, now, name] of [
    ['stop-1', 'bridges', /Bridge/],
    ['stop-6', 'palace-of-florence', /Palace of Florence/],
    ['stop-7', 'mirasol', /Mirasol/],
    ['stop-14', 'airport', /Airport/],
    ['stop-18', 'marjorie-park', /Marjorie Park/],
  ] as const) {
    await open(page, '#' + old)
    await expect(page).toHaveURL(new RegExp(`#${now}$`))
    await expect(title(page)).toHaveText(name)
  }
  // The airport is only on the loop, so the count is the loop's.
  await open(page, '#stop-14')
  await expect(page.locator('.barStops')).toContainText('of 18')
})

test('the list of stops shows what has been visited and goes to any of them', async ({ page }) => {
  await mockPhotos(page)
  await page.setViewportSize(phone)
  await open(page, '#mirasol')
  await page.locator('.tourMain').click()
  await page.locator('.barStops').click()
  const list = page.getByRole('dialog', { name: 'The stops' })
  await expect(list.locator('.stopList li')).toHaveCount(14)
  await expect(list.locator('.stopList li', { hasText: 'Mirasol' }).first()).toContainText('Visited')
  await expect(list.locator('[aria-current="step"]')).toHaveCount(1)
  await list.getByRole('link', { name: /Palmerin/ }).click()
  await expect(list).toBeHidden()
  await expect(page).toHaveURL(/#palmerin$/)
  await page.locator('.barStops').click()
  await page.keyboard.press('Escape')
  await expect(list).toBeHidden()
  await page.locator('.barStops').click()
  await list.getByRole('button', { name: 'The overview and the whole map' }).click()
  await expect(screen(page, 'overview')).toBeVisible()
})

test('the hospital can be left out, and the cart loop has all eighteen', async ({ page }) => {
  await mockPhotos(page)
  await page.setViewportSize(phone)
  await open(page, '#marjorie-park')
  await page.getByRole('button', { name: 'Go straight to the bridges' }).click()
  await expect(page).toHaveURL(/#walk-bridges$/)
  await expect(page.locator('.barStops')).toContainText('To stop 2 of 13')
  await page.getByRole('button', { name: /^Back to/ }).click()
  await page.getByRole('button', { name: 'Put it back' }).click()
  await expect(page.locator('.tourMain')).toContainText('Walk to Tampa General')

  await open(page)
  await page.getByRole('button', { name: 'Cart or car' }).click()
  await expect(page.getByText('18 stops', { exact: true })).toBeVisible()
  await expect(page.locator('.coverStops .stopList li')).toHaveCount(18)
  // What only matters on foot is left out of the advice, and the rest is about the loop.
  await expect(page.locator('.tips').first()).toContainText('at stop 16 of 18')
  await expect(page.locator('.tips dt', { hasText: 'Shade' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Walk', exact: true }).click()
  await expect(page.locator('.coverStops .stopList li')).toHaveCount(14)
})

test('the hospital comes back when Back leads to it, and never as an empty page', async ({ page }) => {
  await mockPhotos(page)
  await page.setViewportSize(phone)
  await open(page, '#walk-tampa-general')
  await page.locator('.tourBack').click()
  await expect(page).toHaveURL(/#marjorie-park$/)
  await page.goBack()
  await expect(page).toHaveURL(/#walk-tampa-general$/)
  await page.goForward()
  await page.getByRole('button', { name: 'Go straight to the bridges' }).click()
  await expect(page).toHaveURL(/#walk-bridges$/)
  await page.goBack()
  await page.goBack()
  await expect(page).toHaveURL(/#walk-tampa-general$/)
  await expect(title(page)).toContainText('Tampa General')
  await expect(page.locator('.steps')).toBeVisible()
})

test('a stop that is only on the cart loop says that the tour has changed, and gives the walk back', async ({ page }) => {
  await mockPhotos(page)
  await page.setViewportSize(phone)
  await open(page, '#mirasol')
  await expect(page.locator('.barStops')).toContainText('Stop 8 of 14')
  await page.evaluate(() => void (location.hash = '#airport'))
  await expect(page.locator('.turned')).toContainText('the tour has changed to it')
  await expect(page.locator('.barStops')).toContainText('of 18')
  await page.getByRole('button', { name: 'Go back to the walk' }).click()
  await expect(page).toHaveURL(/#mirasol$/)
  await expect(page.locator('.barStops')).toContainText('Stop 8 of 14')
  await expect(page.locator('.turned')).toHaveCount(0)
})

test('Skip to content stays on the screen, and Back then Forward keep the line', async ({ page }) => {
  await mockPhotos(page)
  await page.setViewportSize(phone)
  await open(page, '#mirasol')
  const skip = page.getByRole('link', { name: 'Skip to content' })
  await skip.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#mirasol$/)
  await expect(screen(page, 'stop')).toBeVisible()
  await expect(title(page)).toHaveText('The Mirasol')

  await page.locator('.tourMain').click()
  await expect(page).toHaveURL(/#walk-west-davis$/)
  await page.evaluate(() => window.scrollTo(0, 700))
  await page.goBack()
  await expect(page).toHaveURL(/#mirasol$/)
  await page.goForward()
  await expect(page).toHaveURL(/#walk-west-davis$/)
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(700)
})

test('a link in the page tapped before the script has started opens its screen, and does not lose it', async ({ page }) => {
  await mockPhotos(page)
  await page.setViewportSize(phone)
  // A slow connection: the whole tour is on the page for a while before anything answers a tap.
  let go = () => {}
  const held = new Promise<void>((done) => (go = done))
  await page.route(/\/_next\/static\/chunks\/.*\.js/, async (route) => {
    await held
    await route.continue()
  })
  await page.goto('/tour', { waitUntil: 'commit' })
  await page.locator('.tourApp.whole .coverStops a[href="#mirasol"]').click()
  await expect(page.locator('#mirasol')).toBeInViewport()
  go()
  await expect(screen(page, 'stop')).toBeVisible()
  await expect(title(page)).toHaveText('The Mirasol')
  await expect(page).toHaveURL(/#mirasol$/)
})

test('a link from the foot of another page opens the tour at its top, and Back from another page keeps the line', async ({ page }) => {
  await mockPhotos(page)
  await page.setViewportSize(phone)
  await page.goto('/about')
  await page.locator('footer').getByRole('link', { name: /tour/i }).first().click()
  await expect(screen(page, 'overview')).toBeVisible()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)

  // On a phone the site's footer is on the overview only.
  const last = page.locator('footer').getByRole('link', { name: 'About', exact: true }).first()
  await last.scrollIntoViewIfNeeded()
  const line = await page.evaluate(() => scrollY)
  expect(line).toBeGreaterThan(500)
  await last.click()
  await expect(page).toHaveURL(/\/about$/)
  await page.goBack()
  await expect(screen(page, 'overview')).toBeVisible()
  await expect.poll(async () => Math.abs((await page.evaluate(() => scrollY)) - line)).toBeLessThan(120)

  // The line is the overview's. After a slow reload, somebody who has gone on to a stop by the time the script starts is at the top of that stop.
  let go = () => {}
  const held = new Promise<void>((done) => (go = done))
  await page.route(/\/_next\/static\/chunks\/.*\.js/, async (route) => {
    await held
    await route.continue()
  })
  await page.reload({ waitUntil: 'commit' })
  await expect(page.locator('.tourApp.whole')).toBeVisible()
  await expect.poll(() => page.evaluate(() => { document.getElementById('mirasol')!.scrollIntoView(); return Math.round(document.getElementById('mirasol')!.getBoundingClientRect().top) })).toBeLessThan(120)
  go()
  await expect(screen(page, 'stop')).toBeVisible()
  await expect(title(page)).toHaveText('The Mirasol')
  expect(await page.evaluate(() => scrollY)).toBeLessThan(200)
})

test('Back from a stop of the cart loop gives the walk back', async ({ page }) => {
  await mockPhotos(page)
  await page.setViewportSize(phone)
  await open(page, '#mirasol')
  await page.evaluate(() => void (location.hash = '#airport'))
  await expect(page.locator('.barStops')).toContainText('of 18')
  await page.goBack()
  await expect(page.locator('.barStops')).toContainText('Stop 8 of 14')
  await page.goForward()
  await expect(page.locator('.barStops')).toContainText('of 18')
  await page.locator('.barStops').click()
  await page.getByRole('button', { name: 'The overview and the whole map' }).click()
  await expect(screen(page, 'overview')).toBeVisible()
  // This overview shows the cart loop. Somebody who goes on from it has taken the loop, and Back does not change it.
  await expect(page.locator('.coverStops .stopList li')).toHaveCount(18)
  await page.waitForTimeout(500)
  await page.locator('.coverGo .tourMain').click()
  await expect(screen(page, 'overview')).toBeHidden()
  await page.goBack()
  await expect(screen(page, 'overview')).toBeVisible()
  await expect(page.locator('.coverStops .stopList li')).toHaveCount(18)

  await page.evaluate(() => localStorage.clear())
  await open(page)
  await page.evaluate(() => void (location.hash = '#airport'))
  await expect(page.locator('.turned')).toBeVisible()
  await page.goBack()
  await expect(page.locator('.coverStops .stopList li')).toHaveCount(14)
  await expect(page.getByRole('link', { name: 'Start the walk' })).toBeVisible()
})

test('where people live, the page asks to stay on the sidewalk', async ({ page }) => {
  await mockPhotos(page)
  await page.setViewportSize(phone)
  await open(page, '#west-davis')
  await expect(page.locator('.standNote')).toContainText('Look from the sidewalk')
  await open(page, '#aegean-avenue')
  await expect(page.locator('.standNote')).toContainText('Stay on the sidewalk')
})

test('a double tap does not skip the directions, and the tab has the name of the screen', async ({ page }) => {
  await mockPhotos(page)
  await page.setViewportSize(phone)
  await open(page, '#mirasol')
  await expect(page).toHaveTitle(/^The Mirasol · /)
  await page.locator('.tourMain').click()
  await page.locator('.tourMain').dispatchEvent('click')
  await page.waitForTimeout(500)
  await expect(page).toHaveURL(/#walk-west-davis$/)
  await expect(page).toHaveTitle(/^The way to /)
  await page.reload()
  await page.waitForTimeout(800)
  await expect(page).toHaveTitle(/^The way to /)
})

test('the end lists what was seen, and the overview then offers a fresh start', async ({ page }) => {
  await mockPhotos(page)
  await page.setViewportSize(phone)
  await open(page, '#roy-jenkins-pool')
  await page.locator('.tourMain').click()
  await expect(page).toHaveURL(/#walk-back$/)
  await page.locator('.tourMain').click()
  await expect(screen(page, 'finish')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'What you saw' })).toBeVisible()
  await expect(page.locator('.sawThese .stopList li')).toHaveCount(14)
  await expect(page.locator('.detours')).toContainText(/miles? from the lot, \d+ min on foot/)
  await page.locator('.tourMain').click()
  await expect(page.getByRole('link', { name: 'Start the walk' })).toBeVisible()
  await expect(page.locator('.coverGo')).not.toContainText('Continue')
  // What was visited is still ticked, and Start over clears it.
  await expect(page.locator('.coverStops .listSeen')).toHaveCount(1)
  // For a moment the button takes no press, which could be the second half of a double tap on the last one.
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Start over' }).click()
  await expect(page.locator('.coverStops .listSeen')).toHaveCount(0)
})

test('a double tap at the end stops at the overview, and a click for a new tab leaves the page alone', async ({ page, context }) => {
  await mockPhotos(page)
  await page.setViewportSize(phone)
  await open(page, '#roy-jenkins-pool')
  await page.locator('.tourMain').click()
  await expect(page).toHaveURL(/#walk-back$/)
  await open(page, '#finish')
  await expect(page.locator('.tourMain')).toBeEnabled()
  await page.locator('.tourMain').click()
  await page.locator('.coverGo .tourMain').dispatchEvent('click')
  // Start over comes up under the same finger. It would wipe what was visited.
  await page.getByRole('button', { name: 'Start over' }).dispatchEvent('click')
  await page.waitForTimeout(500)
  await expect(screen(page, 'overview')).toBeVisible()
  await expect(page.locator('.coverStops .listSeen')).toHaveCount(1)
  const [tab] = await Promise.all([context.waitForEvent('page'), page.locator('.coverGo .tourMain').click({ modifiers: ['ControlOrMeta'] })])
  await expect(tab).toHaveURL(/#walk-marjorie-park$/)
  await expect(screen(page, 'overview')).toBeVisible()
  await tab.close()
})

test('the start is told above the button on a short phone, with the browser’s bars showing', async ({ page }) => {
  await mockPhotos(page)
  // The windows of an iPhone 14 and an iPhone SE in Safari, with the address bar in view, and two between them.
  for (const [width, height] of [[390, 664], [375, 650], [360, 600], [375, 553]]) {
    await page.setViewportSize({ width, height })
    await open(page)
    const [line, button] = [(await page.getByText(/Starts and ends at the parking lot/).boundingBox())!, (await page.locator('.coverGo .tourMain').boundingBox())!]
    expect(line.y + line.height, `${width} x ${height}`).toBeLessThanOrEqual(button.y)
    await expect(page.locator('.coverGo .tourMain')).toBeInViewport({ ratio: 0.9 })
  }
})

test('a photograph whose viewer cannot be fetched leaves the stop as it was', async ({ page, context }) => {
  await mockPhotos(page)
  await page.setViewportSize(phone)
  // The viewer's code comes a moment after the page. Here the signal is gone before that.
  await page.addInitScript(() => {
    const wait = window.setTimeout
    window.setTimeout = ((f: TimerHandler, ms?: number, ...a: unknown[]) => (ms === 1200 ? 0 : wait(f, ms, ...a))) as typeof window.setTimeout
  })
  await open(page, '#mirasol')
  await page.waitForLoadState('load')
  await context.setOffline(true)
  const photo = page.locator('.tourStrip .photoOpen, .lookFor .photoOpen').first()
  await photo.scrollIntoViewIfNeeded()
  await photo.click()
  await expect(page.locator('.photoStuck')).toContainText('needs a signal')
  await expect(title(page)).toHaveText('The Mirasol')
  await context.setOffline(false)
})

test('the map enlarges, zooms, drags and closes from the keyboard', async ({ page }) => {
  await mockPhotos(page)
  await page.setViewportSize(phone)
  await open(page, '#mirasol')
  const enlarge = page.getByRole('button', { name: /Enlarge the map/ })
  await enlarge.focus()
  await page.keyboard.press('Enter')
  const large = page.locator('dialog.mapLarge')
  await expect(large).toBeVisible()
  const stand = large.locator('.mapStand circle').first(),
    was = (await stand.boundingBox())!
  await large.getByRole('button', { name: 'Zoom in' }).click()
  const scale = large.locator('.mapScale text')
  await expect(scale).toBeVisible()
  await page.mouse.move(195, 500)
  await page.mouse.down()
  await page.mouse.move(255, 560, { steps: 4 })
  await page.mouse.up()
  const now = (await stand.boundingBox())!
  expect(Math.abs(now.x - was.x) + Math.abs(now.y - was.y)).toBeGreaterThan(40)
  await page.keyboard.press('Escape')
  await expect(large).toBeHidden()
  await expect(enlarge).toBeFocused()
})

test('a tap twice zooms the map in, and letting go of a pinch does not', async ({ page }) => {
  await mockPhotos(page)
  await page.setViewportSize(phone)
  await open(page, '#mirasol')
  await page.getByRole('button', { name: /Enlarge the map/ }).click()
  const frame = page.locator('.mapLargeFrame'),
    ground = () => frame.locator('svg > g').first().evaluate((g) => +/scale\(([\d.]+)/.exec(g.getAttribute('transform')!)![1])
  await expect(frame).toBeVisible()
  await page.waitForTimeout(300)
  /** Fingers on the glass: what each does, in order. */
  const fingers = (moves: [string, number, number, number][]) =>
    frame.evaluate((el, moves) => {
      const set = el.setPointerCapture
      el.setPointerCapture = () => {}
      for (const [type, pointerId, clientX, clientY] of moves) el.dispatchEvent(new PointerEvent(type, { pointerId, clientX, clientY, pointerType: 'touch', isPrimary: pointerId === 1, bubbles: true }))
      el.setPointerCapture = set
    }, moves)
  await fingers([['pointerdown', 1, 150, 400], ['pointerdown', 2, 250, 400], ['pointermove', 2, 270, 400], ['pointerup', 1, 150, 400], ['pointerup', 2, 270, 400]])
  await page.waitForTimeout(100)
  const pinched = await ground()
  // Two fingers move at once, 100 pixels apart to 140, before the map is drawn again: it follows both.
  await fingers([['pointerdown', 1, 150, 400], ['pointerdown', 2, 250, 400], ['pointermove', 1, 130, 400], ['pointermove', 2, 270, 400], ['pointerup', 1, 130, 400], ['pointerup', 2, 270, 400]])
  await page.waitForTimeout(100)
  const both = await ground()
  expect(both / pinched).toBeCloseTo(1.4, 2)
  // Another, quick pinch: no more than the fingers did.
  await fingers([['pointerdown', 1, 150, 400], ['pointerdown', 2, 250, 400], ['pointerup', 2, 250, 400], ['pointerup', 1, 150, 400]])
  await page.waitForTimeout(100)
  expect(await ground()).toBeCloseTo(both, 3)
  await page.waitForTimeout(400)
  await fingers([['pointerdown', 1, 150, 400], ['pointerup', 1, 150, 400], ['pointerdown', 1, 150, 400], ['pointerup', 1, 150, 400]])
  await expect.poll(ground).toBeGreaterThan(both * 1.5)
})

test('location is asked for only on request, stays on the phone, and can be refused', async ({ page, context }) => {
  await mockPhotos(page)
  await page.setViewportSize(phone)
  await page.addInitScript(() => {
    const asked = navigator.geolocation.watchPosition.bind(navigator.geolocation)
    ;(window as unknown as { __asked: number }).__asked = 0
    navigator.geolocation.watchPosition = (...a) => ((window as unknown as { __asked: number }).__asked++, asked(...a))
  })
  const sent: string[] = []
  page.on('request', (r) => sent.push(r.url() + (r.postData() ?? '')))
  await open(page, '#mirasol')
  await expect(page.locator('.mapDot')).toHaveCount(0)
  expect(await page.evaluate(() => (window as unknown as { __asked: number }).__asked)).toBe(0)

  // Refused: the page says so and goes on working.
  await page.getByRole('button', { name: 'Show where I am' }).click()
  await expect(page.locator('.whereAmI')).toContainText(/did not share your location/)
  await expect(page.locator('.tourMain')).toBeEnabled()

  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 27.9321, longitude: -82.4569, accuracy: 9 })
  await page.reload()
  await expect(screen(page, 'stop')).toBeVisible()
  await page.getByRole('button', { name: 'Show where I am' }).click()
  await expect(page.locator('.tourMap .mapDot')).toHaveCount(1)
  await expect(page.locator('.whereAmI')).toContainText(/\d+ feet|mile/)
  expect(sent.some((u) => u.includes('27.9321') || u.includes('82.4569'))).toBe(false)
  expect(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))).not.toContain('27.9321')

  // A phone that only knows the neighborhood is not told how far it has to walk.
  await context.setGeolocation({ latitude: 27.9325, longitude: -82.4569, accuracy: 900 })
  await expect(page.locator('.whereAmI')).toContainText(/only place you to within/)
})

test('the voice reads the stop, goes on as the page scrolls, and stops with the screen', async ({ page }) => {
  await mockSpeech(page)
  await mockPhotos(page)
  await page.setViewportSize(phone)
  await open(page, '#palace-of-florence')
  await page.getByRole('button', { name: /^Listen/ }).click()
  await expect(page.getByRole('button', { name: 'Pause the voice' })).toBeVisible()
  const spoken = () => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken)
  await expect.poll(async () => (await spoken()).length).toBeGreaterThan(0)
  await page.evaluate(() => window.scrollTo(0, 1500))
  expect(await page.evaluate(() => speechSynthesis.speaking)).toBe(true)
  await expect(page.getByRole('button', { name: 'Pause the voice' })).toBeInViewport()
  await page.getByRole('button', { name: 'Pause the voice' }).click()
  expect(await page.evaluate(() => speechSynthesis.speaking)).toBe(false)
  await page.getByRole('button', { name: /^Listen/ }).first().click()
  await page.locator('.tourMain').click()
  await expect(screen(page, 'walk')).toBeVisible()
  expect(await page.evaluate(() => speechSynthesis.speaking)).toBe(false)
  // The way there is its own short clip.
  await page.getByRole('button', { name: /^Listen/ }).first().click()
  expect((await spoken()).at(-1)).toContain('crosswalk')
})

test('a voice that fails says so and then leaves the title free', async ({ page }) => {
  await mockPhotos(page)
  await page.setViewportSize(phone)
  await page.addInitScript(() => {
    const synth = { speaking: false, paused: false, pending: false, getVoices: () => [], speak: (u: SpeechSynthesisUtterance) => u.onerror?.({ error: 'synthesis-failed' } as SpeechSynthesisErrorEvent), cancel() {}, pause() {}, resume() {}, addEventListener() {}, removeEventListener() {} }
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth })
  })
  await open(page, '#mirasol')
  await page.getByRole('button', { name: /^Listen/ }).first().click()
  await expect(page.locator('.barTrouble')).toBeVisible()
  await expect(page.locator('.barTrouble')).toHaveCount(0, { timeout: 12_000 })
})

test('the large photograph fills the window and its close button can be reached', async ({ page }) => {
  await mockPhotos(page)
  await page.setViewportSize(phone)
  await open(page, '#mirasol')
  const photo = page.locator('.tourStrip .photoOpen').last()
  await photo.scrollIntoViewIfNeeded()
  await photo.click()
  const large = page.locator('.zoomImage img').first()
  await expect(large).toBeVisible()
  await expect.poll(async () => (await large.boundingBox())?.height ?? 0).toBeGreaterThan(150)
  const close = page.locator('.lightboxClose')
  await expect(close).toBeInViewport({ ratio: 0.95 })
  await close.click()
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('photographs open large, and one that does not load leaves its description and credit', async ({ page }) => {
  await mockPhotos(page)
  await page.setViewportSize(phone)
  await open(page, '#palace-of-florence')
  const photo = page.locator('.tourPair .photoOpen').first()
  await photo.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(photo).toBeFocused()

  await page.unroute(archives)
  await page.route(archives, (route) => route.abort())
  await page.reload()
  await expect(screen(page, 'stop')).toBeVisible()
  await page.locator('.tourPair').scrollIntoViewIfNeeded()
  await expect(page.locator('.tourPair .photoLost').first()).toBeVisible()
  await expect(page.locator('.tourPair .photoCredit').first()).toContainText('Burgert Brothers')
  await page.locator('.tourMain').click()
  await expect(screen(page, 'walk')).toBeVisible()
})

test('once it has loaded, the walk goes on with no signal', async ({ page, context }) => {
  await mockPhotos(page)
  await page.setViewportSize(phone)
  await open(page, '#mirasol')
  await expect(screen(page, 'stop')).toBeVisible()
  await page.waitForLoadState('load')
  await context.setOffline(true)
  await page.locator('.tourMain').click()
  await expect(screen(page, 'walk')).toBeVisible()
  await page.locator('.tourMain').click()
  await expect(page).toHaveURL(/#west-davis$/)
  await expect(page.locator('.mapStand')).toBeAttached()
  await page.goBack()
  await expect(screen(page, 'walk')).toBeVisible()
  await context.setOffline(false)
})

test('every stop and every walk can be read before any script runs', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: phone, baseURL })
  const page = await context.newPage()
  await mockPhotos(page)
  await page.goto('/tour')
  await expect(title(page)).toHaveText('The island that was sold before it was built')
  await expect(page.locator('article[data-stop]')).toHaveCount(18)
  await expect(page.locator('article[data-leg]')).toHaveCount(15)
  await expect(page.locator('#mirasol')).toContainText('Stand here')
  await expect(page.locator('#walk-mirasol')).toContainText('You are there')
  await context.close()
})

test('nothing scrolls sideways on narrow and wide phones, and a finger can hit every control', async ({ page }) => {
  await mockPhotos(page)
  for (const width of [360, 390, 430]) {
    await page.setViewportSize({ width, height: 800 })
    for (const hash of ['', '#mirasol', '#walk-coliseum', '#finish']) {
      await open(page, hash)
      expect(await sideways(page), `${hash} at ${width}`).toBe(0)
      const small = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.tourApp button, .tourMain, .stopList a, .googleWay a, .getThere a, .moreHistory summary')]
          .map((el) => ({ name: el.textContent!.trim().slice(0, 40), box: el.getBoundingClientRect() }))
          .filter(({ box }) => box.width > 0 && box.height < 44)
          .map(({ name, box }) => `${name} ${box.height}`),
      )
      expect(small, `${hash} at ${width}`).toEqual([])
    }
  }
})

for (const [name, size] of [['phone', phone], ['desktop', { width: 1440, height: 900 }]] as const)
  test(`axe finds no serious problem on any kind of screen · ${name}`, async ({ page }) => {
    await mockPhotos(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize(size)
    for (const hash of ['', '#palace-of-florence', '#walk-mirasol', '#finish']) {
      await open(page, hash)
      if (hash === '#walk-mirasol') await page.locator('.barStops').click()
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      expect(violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? '')).map((v) => `${hash}: ${v.id} ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([])
    }
  })

test('at a desk the map stays beside the words', async ({ page }) => {
  await mockPhotos(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, '#mirasol')
  const map = page.locator('.mapSide .mapFrame'),
    story = page.getByRole('heading', { name: 'The story' })
  await story.scrollIntoViewIfNeeded()
  await expect(map).toBeInViewport({ ratio: 0.9 })
  const [a, b] = [(await map.boundingBox())!, (await story.boundingBox())!]
  expect(a.x).toBeGreaterThan(b.x + b.width - 1)
})
