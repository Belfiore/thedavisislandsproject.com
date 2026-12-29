import { test, expect, type BrowserContext, type Locator, type Page, type Request } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { CONSENT_VERSION } from '../../src/resident-stories/types'

// The island timeline (/timeline) at a desktop and a phone size: the main events, the legend that
// adds and removes kinds of events, the era rail and sheets, deep links, the photo viewer, the page
// without scripts and with reduced motion, accessibility scans, the links into and out of the page,
// and Neighbors' memories from the Resident Stories test fixture.
//
// Every request to another host is answered here: a picture with a small drawing (or, where a test
// needs it, a failure), anything else with a failure. So no result depends on the network. The
// drawing has no size of its own, so each picture keeps the shape its width and height give it, as
// the real photograph would, and the page lays out as it does with the real pictures.

type Size = { name: string; width: number; height: number }
const desktop: Size = { name: 'desktop', width: 1440, height: 900 }
const phone: Size = { name: 'phone', width: 390, height: 844 }
const sizes = [desktop, phone]

const site = new URL(process.env.TEST_URL ?? 'http://127.0.0.1:' + (process.env.TEST_PORT ?? 3131))
// The second test server runs the same build with none of the local settings: story sharing is off.
const off = 'http://127.0.0.1:' + (Number(process.env.TEST_PORT ?? 3131) + 1)
const ours = (url: URL) => url.hostname === site.hostname || url.hostname === '127.0.0.1' || url.hostname === 'localhost'

/** The main events: the editorial list of 35 cards. */
const MAIN = 35
const eras = ['before', 'making', 'bust', 'filling', 'settled', 'storms']
/** The legend's kinds that are always there. Neighbors' memories has a box only while stories can be read. */
const kinds = ['storms', 'landmarks', 'village', 'davis', 'sky', 'law', 'maps']

const drawing = '<svg xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#d8c9a3"/></svg>'
async function pictures(page: Page, answer: 'drawn' | 'failed' = 'drawn') {
  await page.route(
    (url) => !ours(url),
    (route) =>
      answer === 'drawn' && route.request().resourceType() === 'image'
        ? route.fulfill({ contentType: 'image/svg+xml', body: drawing })
        : route.abort(),
  )
}

/** Hydrated: the header's Explore and Stories turn from links into buttons once React has run the page. */
const ready = (page: Page) => expect(page.locator('button.navGroupButton').first()).toBeAttached()

async function open(page: Page, size: Size, path = '/timeline') {
  await page.setViewportSize({ width: size.width, height: size.height })
  await pictures(page)
  await page.goto(path)
  await ready(page)
}

/**
 * Opens a page of the switched-off server, as open() does on the local one. Each test server
 * serves its own copy of the build (playwright.config.ts), so the page is the one the build
 * prerendered or one this server has rendered since, both without the local settings, and never
 * one the local server rendered with story sharing open. caches.spec.ts checks the separation.
 */
const openOff = (page: Page, size: Size, path: string) => open(page, size, off + path)

const top = (target: Locator) => target.evaluate((el) => el.getBoundingClientRect().top)
/** Waits until a jump (smooth, unless motion is reduced) has brought the target's top to the top of the window. */
const landsNearTop = (target: Locator, within: number) =>
  expect
    .poll(async () => {
      const at = await top(target)
      return at >= -1 && at < within
    })
    .toBe(true)
const card = (page: Page, slug: string) => page.locator(`[data-card="${slug}"]`)
const rowById = (page: Page, id: string) => page.locator(`[id="${id}"]`)
const shownRows = (page: Page, kind?: string) =>
  page.locator(kind ? `[data-row][data-category="${kind}"]:visible` : '[data-row]:visible')
const status = (page: Page) => page.locator('[data-timeline-status]')
const noSideScroll = async (page: Page, width: number) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)

/**
 * Waits until the page has answered its last scroll. The browser tells a page of a scroll in its
 * next frame, and React draws what the page decides then in a task of its own after that frame. A
 * wide window's legend folds to its pill that way (LegendDock in controls.tsx), so for a moment
 * after a scroll the open panel is still there to be seen. A frame's callbacks run after its scroll
 * events, and an idle callback only once the page has run all it had queued, so by then the panel
 * has folded if it was going to. No length of time is waited for.
 *
 * The dock's data-state cannot be waited for instead, since where the page stands does not say
 * which state is coming: a panel that held focus while the page scrolled stays open after focus
 * has left it, until the next scroll.
 */
const scrollAnswered = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((done) => requestAnimationFrame(() => requestIdleCallback(() => done()))),
  )

/**
 * Brings the legend's checkboxes into reach: the panel at the top right of a wide window (opened
 * from its pill once it has folded), or the bottom sheet a phone opens from the Show button. It
 * looks only once the page has answered any scroll. A panel that is about to fold is not in reach:
 * a click on what it held would wait for it until the test ran out of time.
 */
async function showLegend(page: Page) {
  const legend = page.locator('[data-legend]')
  await scrollAnswered(page)
  if (await legend.isVisible()) return
  const show = page.locator('[data-show-button]')
  if (await show.isVisible()) {
    await show.click()
    await expect(page.getByRole('dialog', { name: 'Show more events', exact: true })).toBeVisible()
  } else await page.locator('.tmPill').click()
  await expect(legend).toBeVisible()
}

/** Closes a phone's legend sheet with Done, which hands focus back to the Show button. */
async function closeLegend(page: Page) {
  const sheet = page.getByRole('dialog', { name: 'Show more events', exact: true })
  if (!(await sheet.isVisible())) return
  await sheet.getByRole('button', { name: 'Done' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.locator('[data-show-button]')).toBeFocused()
}

/** Ticks kinds of events in the legend as a reader does, then closes the sheet on a phone. */
async function tick(page: Page, wanted: string[] | 'every') {
  await showLegend(page)
  for (const box of await page.locator('[data-legend] input[name="show"]').all())
    if (wanted === 'every' || wanted.includes((await box.getAttribute('value')) ?? '')) await box.check()
  await closeLegend(page)
}

/** A WCAG 2.1 A and AA scan of the whole page with axe-core. */
async function axe(page: Page, state: string) {
  // A sheet fades in over 0.22 s. Text caught halfway has the contrast of neither state, so let it settle.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished.catch(() => {})),
    ),
  )
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(
    violations.map((v) => v.id + ': ' + v.nodes.slice(0, 6).map((n) => n.target.join(' ')).join(' | ')),
    'axe, ' + state,
  ).toEqual([])
}

/** The header search, opened from its button, with a query typed in. */
async function search(page: Page, query: string) {
  const dialog = page.getByRole('dialog', { name: 'Search the project' })
  if (!(await dialog.isVisible())) await page.getByRole('button', { name: 'Search', exact: true }).click()
  await dialog.getByRole('searchbox').fill(query)
  return dialog.locator('.results')
}

/**
 * Every request a page makes for /timeline: the document, the router's data for it (RSC) or a
 * prefetch of either. And, to know the router is prefetching at all, its prefetches of other pages.
 */
function watchTimeline(page: Page) {
  const timeline: string[] = []
  const others: string[] = []
  const data = (r: Request, url: URL) => !!r.headers()['rsc'] || url.searchParams.has('_rsc')
  page.on('request', (r) => {
    const url = new URL(r.url())
    if (!ours(url)) return
    if (/^\/timeline(?:$|[/.])/.test(url.pathname)) timeline.push(r.resourceType() + ' ' + url.pathname + url.search)
    else if (data(r, url)) others.push(url.pathname)
  })
  return { timeline, others }
}

/** Hovers every link to the timeline that a reader can see, after bringing it into view. */
async function hoverTimelineLinks(page: Page) {
  let seen = 0
  for (const link of await page.locator('a[href^="/timeline"]').all()) {
    if (!(await link.isVisible())) continue
    await link.scrollIntoViewIfNeeded()
    await link.hover()
    seen++
  }
  return seen
}

/**
 * A link into a series' master timeline lands its row in the window, below the series' sticky
 * chapter rail, with nothing over the row's title.
 */
async function landsBelowRail(page: Page, id: string) {
  const row = page.locator(`[id="${id}"]`)
  await expect(row).toBeInViewport()
  await expect
    .poll(() =>
      row.evaluate((el) => {
        const rail = document.querySelector('.chapterRail')?.getBoundingClientRect()
        const box = el.getBoundingClientRect()
        const title = (el.querySelector('.tlTitle') ?? el).getBoundingClientRect()
        const hit = document.elementFromPoint(title.left + 4, title.top + title.height / 2)
        return {
          railOnScreen: !!rail && rail.bottom > 0,
          belowRail: !!rail && box.top >= rail.bottom - 1,
          nearTop: box.top < innerHeight / 2,
          titleUncovered: !!hit && el.contains(hit),
        }
      }),
    )
    .toEqual({ railOnScreen: true, belowRail: true, nearTop: true, titleUncovered: true })
}

/** Three.js's core: it sets window.__THREE__ when it runs, and its renderer names itself. */
const hasThree = (code: string) => code.includes('__THREE__') || code.includes('THREE.WebGLRenderer')

// ------------------------------------------------------------------------------------------------
// The page, as the spec's browser list describes it.

for (const size of sizes)
  test(`opens with the main events only, and nothing a reader can type into · ${size.name}`, async ({ page }) => {
    await open(page, size)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^The history of Davis Islands, \d{4} to today$/)
    await expect(page.locator('[data-era]')).toHaveCount(eras.length)
    expect(await page.locator('[data-era]').evaluateAll((all) => all.map((s) => s.getAttribute('data-era')))).toEqual(eras)
    await expect(page.locator('[data-card]:visible')).toHaveCount(MAIN)
    await expect(page.locator('.tmKindMain .tmKindCount')).toHaveText(String(MAIN))
    expect(await page.locator('[data-row]').count()).toBeGreaterThan(50)
    await expect(shownRows(page)).toHaveCount(0)
    for (const box of await page.locator('[data-legend] input[name="show"]').all()) await expect(box).not.toBeChecked()
    expect(new URL(page.url()).search).toBe('')
    // The page opens on words and a chart, so every photograph waits until it is near.
    for (const img of await page.locator('[data-card] [data-photo-fig] img').all()) await expect(img).toHaveAttribute('loading', 'lazy')
    // One menu: the parts are listed once, on the rail, and a phone keeps them in its sheet.
    await expect(page.locator('[data-timeline] nav')).toHaveCount(1)
    await noSideScroll(page, size.width)
    // The legend filters and nothing more: no form, no text box, no other input in the page.
    const main = page.locator('#main')
    await expect(main.locator('form')).toHaveCount(0)
    await expect(main.locator('textarea')).toHaveCount(0)
    await expect(main.locator('select')).toHaveCount(0)
    await expect(main.locator('[contenteditable]:not([contenteditable="false"])')).toHaveCount(0)
    const boxes = await main.locator('[data-legend] input[type="checkbox"][name="show"]').count()
    expect(boxes).toBeGreaterThanOrEqual(kinds.length)
    await expect(main.locator('input')).toHaveCount(boxes)
  })

test('the era rail jumps to an era and marks it, without adding history · desktop', async ({ page }) => {
  await open(page, desktop)
  const rail = page.getByRole('navigation', { name: 'Parts of the timeline' })
  await expect(rail).toBeVisible()
  await expect(rail.locator('a[data-era-link]')).toHaveCount(eras.length)
  // Before the reader starts, the first part is open and lists its events; the others are closed.
  await expect(rail.locator('a[data-event-link]')).toHaveCount(MAIN)
  await expect(rail.locator('a[data-event-link]:visible')).toHaveCount(await page.locator('#era-before [data-card]').count())
  const entries = await page.evaluate(() => history.length)
  for (const key of ['filling', 'bust']) {
    await rail.locator(`a[data-era-link="${key}"]`).click()
    await expect(page.locator(`#era-${key}-title`)).toBeFocused()
    await expect(page).toHaveURL(new RegExp(`/timeline#era-${key}$`))
    await expect(rail.locator(`a[data-era-link="${key}"]`)).toHaveAttribute('aria-current', 'true')
    await expect(rail.locator('a[aria-current="true"]')).toHaveCount(1)
    await expect(rail.locator('a[data-event-link]:visible')).toHaveCount(await page.locator(`#era-${key} [data-card]`).count())
    await landsNearTop(page.locator(`#era-${key}`), 60)
  }
  // An event in the open part: a jump to its title, marked with its part.
  await rail.locator('a[data-event-link="1929-pool"]').click()
  await expect(card(page, '1929-pool').locator('h3')).toBeFocused()
  await expect(page).toHaveURL(/\/timeline#1929-pool$/)
  await expect(rail.locator('a[aria-current="location"]')).toHaveAttribute('data-event-link', '1929-pool')
  await expect(rail.locator('a[aria-current="true"]')).toHaveAttribute('data-era-link', 'bust')
  expect(await page.evaluate(() => history.length)).toBe(entries)
})

test('the rail fits a short window and keeps the current event in view · desktop', async ({ page }) => {
  await open(page, { name: 'desktop', width: 1280, height: 420 })
  await card(page, '1934-06-airport').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }))
  const current = page.locator('[data-era-rail] a[aria-current="location"]')
  await expect(current).toHaveAttribute('data-event-link', '1934-06-airport')
  await expect(current).toBeInViewport({ ratio: 1 })
})

test('the phone era sheet jumps to an era and marks it · phone', async ({ page }) => {
  await open(page, phone)
  const button = page.locator('[data-phone-bar] button.tmBarEra')
  await expect(button).toHaveText('Part 1: Before the islands · 1874')
  const entries = await page.evaluate(() => history.length)
  await button.click()
  const sheet = page.getByRole('dialog', { name: 'Go to a part or an event' })
  await expect(sheet).toBeVisible()
  await expect(sheet.locator('a[data-era-link]')).toHaveCount(eras.length)
  // The part being read is open in the sheet, as on the rail.
  await expect(sheet.locator('a[data-event-link]:visible')).toHaveCount(await page.locator('#era-before [data-card]').count())
  await sheet.getByRole('link', { name: /^4\. Postwar building/ }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.locator('#era-filling-title')).toBeFocused()
  await expect(page).toHaveURL(/\/timeline#era-filling$/)
  await landsNearTop(page.locator('#era-filling'), 120)
  // The bar names the era and the year of the card at the top, and the sheet marks the era.
  await expect(button).toHaveText('Part 4: Postwar building · 1945')
  await button.click()
  await expect(sheet.locator('a[aria-current="true"]')).toHaveCount(1)
  await expect(sheet.locator('a[aria-current="true"]')).toHaveText(/^4\. Postwar building/)
  await sheet.locator('a[data-event-link="1954-08-10-park-auction"]').click()
  await expect(sheet).toHaveCount(0)
  await expect(card(page, '1954-08-10-park-auction').locator('h3')).toBeFocused()
  await button.click()
  await expect(sheet.locator('a[aria-current="location"]')).toHaveAttribute('data-event-link', '1954-08-10-park-auction')
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await expect(button).toBeFocused()
  expect(await page.evaluate(() => history.length)).toBe(entries)
})

for (const size of sizes)
  test(`the legend adds and removes the storms, keeps the reader's place and says so · ${size.name}`, async ({ page }) => {
    await open(page, size, '/timeline#1966-05-26-phantom-crash')
    const phantom = card(page, '1966-05-26-phantom-crash')
    await expect(phantom.locator('h3')).toBeFocused()
    const before = await top(phantom)
    const storms = await page.locator('[data-row][data-category="storms"]').count()
    expect(storms).toBeGreaterThan(0)
    await showLegend(page)
    await expect(page.locator('label[for="show-storms"] [data-count]')).toHaveText(String(storms))
    await page.locator('#show-storms').check()
    await expect(shownRows(page, 'storms')).toHaveCount(storms)
    await expect(shownRows(page)).toHaveCount(storms)
    await expect(page).toHaveURL(/\/timeline\?show=storms#1966-05-26-phantom-crash$/)
    await expect(status(page)).toHaveText(`Showing ${MAIN} main events and ${storms} storms.`)
    await expect(status(page)).toHaveAttribute('aria-live', 'polite')
    expect(Math.abs((await top(phantom)) - before)).toBeLessThan(2)
    if (size === desktop) await expect(page.locator('.tmPill')).toHaveText('More events · 1 kind on')
    await page.locator('#show-storms').uncheck()
    await expect(shownRows(page)).toHaveCount(0)
    await expect(page).toHaveURL(/\/timeline#1966-05-26-phantom-crash$/)
    await expect(status(page)).toHaveText(`Showing ${MAIN} main events.`)
    expect(Math.abs((await top(phantom)) - before)).toBeLessThan(2)
    if (size === desktop) {
      // Escape folds the panel back to its pill and hands the pill focus.
      await page.keyboard.press('Escape')
      await expect(page.locator('.tmDock')).toHaveAttribute('data-state', 'pill')
      await expect(page.locator('.tmPill')).toBeFocused()
    } else {
      // The sheet keeps Tab inside it; Escape closes it and hands focus back to Show.
      const sheet = page.getByRole('dialog', { name: 'Show more events', exact: true })
      await sheet.getByRole('button', { name: 'Done' }).focus()
      await page.keyboard.press('Tab')
      expect(await page.evaluate(() => !!document.activeElement?.closest('.tmDock[data-sheet="open"]'))).toBe(true)
      await page.keyboard.press('Escape')
      await expect(sheet).toHaveCount(0)
      await expect(page.locator('[data-show-button]')).toBeFocused()
    }
  })

for (const size of sizes)
  test(`a shared address opens with its kinds on · ${size.name}`, async ({ page }) => {
    await open(page, size, '/timeline?show=storms,village')
    await expect(page.locator('#show-storms')).toBeChecked()
    await expect(page.locator('#show-village')).toBeChecked()
    for (const kind of kinds.filter((k) => k !== 'storms' && k !== 'village'))
      await expect(page.locator('#show-' + kind)).not.toBeChecked()
    const storms = await page.locator('[data-row][data-category="storms"]').count()
    const village = await page.locator('[data-row][data-category="village"]').count()
    expect(storms * village).toBeGreaterThan(0)
    await expect(shownRows(page, 'storms')).toHaveCount(storms)
    await expect(shownRows(page, 'village')).toHaveCount(village)
    await expect(shownRows(page)).toHaveCount(storms + village)
    // The address is left as it was shared.
    await expect(page).toHaveURL(/\/timeline\?show=storms,village$/)
    await noSideScroll(page, size.width)
  })

for (const size of sizes)
  test(`a card's address lands on its title, and Back from its story returns to it · ${size.name}`, async ({ page }) => {
    await open(page, size, '/timeline#1929-pool')
    const pool = card(page, '1929-pool')
    await expect(pool.locator('h3')).toBeFocused()
    await expect(pool).toBeInViewport()
    const at = await top(pool)
    expect(at).toBeGreaterThanOrEqual(0)
    expect(at).toBeLessThan(100)
    await pool.getByRole('link', { name: /^Read the story: / }).click()
    await expect(page).toHaveURL(/\/stories\/upstairs-for-a-swim$/)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.goBack()
    await expect(page).toHaveURL(/\/timeline#1929-pool$/)
    await expect(pool).toBeInViewport()
    await expect.poll(async () => Math.abs((await top(pool)) - at)).toBeLessThan(40)
  })

for (const size of sizes)
  test(`a card's photograph opens in the photo viewer, and Escape closes it · ${size.name}`, async ({ page }) => {
    await open(page, size, '/timeline#1929-pool')
    const link = card(page, '1929-pool').locator('a[data-photo-open]').first()
    await link.click()
    const viewer = page.locator('dialog.lightbox[open]')
    await expect(viewer).toBeVisible()
    await expect(viewer).toHaveAccessibleName('The Davis Islands pool is built on Columbia Drive for $75,000')
    await expect(viewer.locator('img').first()).toBeVisible()
    await expect(viewer.locator('.pvCaption')).toContainText('Burgert Brothers')
    await expect(viewer.locator('.pvCaption')).toContainText('Tampa-Hillsborough County Public Library System')
    await page.keyboard.press('Escape')
    await expect(page.locator('dialog.lightbox[open]')).toHaveCount(0)
    await expect(link).toBeFocused()
    // Each of the event's photographs opens as itself.
    const second = card(page, '1929-pool').locator('a[data-photo-open]').nth(1)
    const alt = (await second.locator('img').getAttribute('alt')) ?? ''
    await second.click()
    await expect(viewer.locator('img').first()).toHaveAttribute('alt', alt)
    await page.keyboard.press('Escape')
  })

for (const size of sizes)
  test(`a film asks its host for nothing until the reader plays it, and the player takes the poster's place · ${size.name}`, async ({ page }) => {
    const asked: string[] = []
    page.on('request', (r) => {
      if (/youtube|ytimg|googlevideo/.test(new URL(r.url()).hostname)) asked.push(r.url())
    })
    await open(page, size, '/timeline#1934-06-airport')
    const film = card(page, '1934-06-airport').locator('[data-video-id]')
    const poster = film.locator('a.tmPoster')
    await poster.scrollIntoViewIfNeeded()
    await expect(poster).toHaveAccessibleName(/^Play the video: \S/)
    await expect(poster).toHaveAttribute('href', /^https:\/\/www\.youtube\.com\//)
    // The still is one of the site's own cleared photographs, credited under it.
    await expect(poster.locator('img')).not.toHaveAttribute('src', /ytimg|youtube/)
    await expect(film.locator('figcaption')).toContainText('Still: ')
    expect(asked).toEqual([])
    const before = (await film.boundingBox())!
    await poster.click()
    await expect(film.locator('iframe')).toHaveAttribute('src', /^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]+\?autoplay=1$/)
    const after = (await film.boundingBox())!
    expect(Math.abs(after.height - before.height)).toBeLessThan(1)
    // A film with no still shows its title, and one that cannot play here is a link to its site.
    await expect(page.locator('[data-video-id] a.tmPoster[aria-label^="Watch at its site: "]')).toHaveCount(1)
    for (const name of await page.locator('[data-video-id] a.tmPoster').evaluateAll((all) => all.map((a) => a.getAttribute('aria-label'))))
      expect(name).toMatch(/^(Play the video|Watch at its site): \S/)
  })

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false })
  for (const size of sizes)
    test(`the main events read, and a legend box still shows its rows · ${size.name}`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height })
      await pictures(page)
      await page.goto('/timeline')
      await expect(page.locator('[data-card]:visible')).toHaveCount(MAIN)
      await expect(page.locator('[data-card] [data-photo-fig] img').first()).toBeVisible()
      await expect(page.locator('[data-card] h3').first()).toBeVisible()
      await expect(shownRows(page)).toHaveCount(0)
      // No phone bar and no pill: the legend sits in the page.
      await expect(page.locator('[data-phone-bar]')).toBeHidden()
      await expect(page.locator('[data-legend]')).toBeVisible()
      // The list of parts is in the page at every size, with every event, since nothing marks a place.
      await expect(page.locator('#eras a[data-event-link]:visible')).toHaveCount(MAIN)
      await expect(page.locator('#eras a[data-era-link]:visible')).toHaveCount(eras.length)
      const village = await page.locator('[data-row][data-category="village"]').count()
      expect(village).toBeGreaterThan(0)
      await page.locator('label[for="show-village"]').click()
      await expect(page.locator('#show-village')).toBeChecked()
      await expect(shownRows(page, 'village')).toHaveCount(village)
      await expect(shownRows(page)).toHaveCount(village)
      await page.locator('label[for="show-village"]').click()
      await expect(shownRows(page)).toHaveCount(0)
      await noSideScroll(page, size.width)
    })
})

type Motion = { __motion: string[] }
for (const size of sizes)
  test(`with reduced motion nothing moves, and jumps are instant · ${size.name}`, async ({ page }) => {
    // Every transition or animation that starts anywhere on the page is written down.
    await page.addInitScript(() => {
      const runs: string[] = []
      ;(window as unknown as Motion).__motion = runs
      for (const type of ['transitionrun', 'animationstart'])
        addEventListener(type, (e) => runs.push(type + ' ' + (e.target as Element).tagName), true)
    })
    const runs = () => page.evaluate(() => (window as unknown as Motion).__motion)
    if (size === desktop) {
      // First, that the record works: without reduced motion a photograph's entrance is seen.
      await open(page, size)
      await expect(page.locator('[data-enter]').first()).toBeAttached()
      await page.mouse.wheel(0, 2400)
      await expect.poll(async () => (await runs()).length).toBeGreaterThan(0)
    }
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page, size)
    // No photograph is held back for an entrance.
    await expect(page.locator('[data-enter]')).toHaveCount(0)
    await page.mouse.wheel(0, 2400)
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(1000)
    await tick(page, ['storms'])
    await expect(shownRows(page, 'storms').first()).toBeAttached()
    if (size === desktop) {
      const done = page.locator('.tmDock .tmDone')
      if (await done.isVisible()) await done.click()
      await page.getByRole('navigation', { name: 'Parts of the timeline' }).locator('a[data-era-link="storms"]').click()
    } else {
      await page.locator('[data-phone-bar] button.tmBarEra').click()
      await page.getByRole('dialog', { name: 'Go to a part or an event' }).getByRole('link', { name: /^6\. Storms and rebuilding/ }).click()
    }
    // Read at once, with no waiting: the jump has already arrived.
    const arrived = await top(page.locator('#era-storms'))
    expect(arrived).toBeGreaterThanOrEqual(-1)
    expect(arrived).toBeLessThan(120)
    await expect(page.locator('#era-storms-title')).toBeFocused()
    if (size === phone) {
      await showLegend(page)
      expect(await page.locator('.tmDock').evaluate((el) => getComputedStyle(el).transitionDuration)).toBe('0s')
      await closeLegend(page)
    }
    expect(await runs()).toEqual([])
  })

for (const size of sizes)
  test(`axe finds no WCAG 2.1 A or AA problem with the legend closed, open, and every kind on · ${size.name}`, async ({ page }) => {
    test.setTimeout(120000)
    await open(page, size)
    await axe(page, 'as it opens')
    // The legend open: the panel opened again from its pill on a wide window, the sheet on a phone.
    await page.goto('/timeline#1927-hospital')
    await ready(page)
    await showLegend(page)
    if (size === desktop) await expect(page.locator('.tmDock')).toHaveAttribute('data-state', 'open')
    else await expect(page.getByRole('dialog', { name: 'Show more events', exact: true })).toBeVisible()
    await axe(page, 'legend open')
    if (size === phone) {
      await closeLegend(page)
      await page.locator('[data-phone-bar] button.tmBarEra').click()
      await expect(page.getByRole('dialog', { name: 'Go to a part or an event' })).toBeVisible()
      await axe(page, 'era sheet open')
      await page.keyboard.press('Escape')
    }
    // Every kind on, and every View sources opened.
    await page.goto('/timeline')
    await ready(page)
    await tick(page, 'every')
    await expect(shownRows(page).first()).toBeVisible()
    await page.locator('details[data-how-we-know]').evaluateAll((all) => all.forEach((d) => d.setAttribute('open', '')))
    await noSideScroll(page, size.width)
    await axe(page, 'every kind on, View sources open')
  })

for (const size of sizes)
  test(`Reset returns to the main events only · ${size.name}`, async ({ page }) => {
    await open(page, size, '/timeline?show=storms,village')
    await expect(shownRows(page).first()).toBeVisible()
    await page.evaluate(() => ((window as unknown as { __samePage: boolean }).__samePage = true))
    await showLegend(page)
    const reset = page.locator('[data-legend] a[data-reset]')
    await expect(reset).toHaveText('Reset')
    await expect(reset).toHaveAttribute('href', '/timeline')
    await reset.click()
    await expect(page).toHaveURL(/\/timeline$/)
    for (const box of await page.locator('[data-legend] input[name="show"]').all()) await expect(box).not.toBeChecked()
    await expect(shownRows(page)).toHaveCount(0)
    await expect(status(page)).toHaveText(`Showing ${MAIN} main events.`)
    expect(await page.evaluate(() => (window as unknown as { __samePage?: boolean }).__samePage)).toBe(true)
    await closeLegend(page)
  })

for (const size of sizes)
  test(`a row's address shows that row with every kind off · ${size.name}`, async ({ page }) => {
    await open(page, size, '/timeline#evt-0010')
    const row = rowById(page, 'evt-0010')
    await expect(row).toBeVisible()
    await expect(row).toBeInViewport()
    await expect(row.locator('[data-row-link]')).toBeFocused()
    await expect(page.locator('#show-law')).not.toBeChecked()
    await expect(shownRows(page)).toHaveCount(1)
    expect(new URL(page.url()).search).toBe('')
  })

for (const size of sizes)
  test(`the header search finds a timeline card and opens it on its title · ${size.name}`, async ({ page }) => {
    await open(page, size, '/stories')
    const results = await search(page, 'Coliseum burns')
    await expect(results.locator('p.eyebrow', { hasText: /^Timeline$/ })).toBeVisible()
    const result = results.locator('a[href="/timeline#1967-01-26-coliseum-burns"]')
    await expect(result).toContainText('The empty Coliseum burns down, 41 years after it opened')
    await expect(result).toContainText('January 26, 1967')
    await result.click()
    await expect(page).toHaveURL(/\/timeline#1967-01-26-coliseum-burns$/)
    await expect(card(page, '1967-01-26-coliseum-burns').locator('h3')).toBeFocused()
    await expect(card(page, '1967-01-26-coliseum-burns')).toBeInViewport()
  })

for (const size of sizes)
  test(`the timeline's own scripts carry no Three.js, and none runs · ${size.name}`, async ({ page }) => {
    await open(page, size)
    // The scripts the page's HTML asks for. Other pages' chunks can arrive later (the footer's 3D Map
    // link prefetches /explore once the reader scrolls it into view); they are not the timeline's, so
    // they are not read.
    const html = await (await page.request.get('/timeline')).text()
    const scripts = [...new Set([...html.matchAll(/<script\b[^>]*?\bsrc="([^"]+)"/g)].map((m) => m[1]))]
    expect(scripts.filter((src) => /\/app\/timeline\/page-[\w-]+\.js$/.test(src))).toHaveLength(1)
    for (const src of scripts) expect(hasThree(await (await page.request.get(src)).text()), src).toBe(false)
    // Nothing the page does later starts it either.
    await tick(page, ['storms'])
    await page.goto('/timeline#1929-pool')
    await ready(page)
    await card(page, '1929-pool').locator('a[data-photo-open]').first().click()
    await expect(page.locator('dialog.lightbox[open]')).toBeVisible()
    await page.keyboard.press('Escape')
    expect(await page.evaluate(() => '__THREE__' in window)).toBe(false)
  })

test('the Three.js check does find it on the 3D map', async ({ page }) => {
  test.setTimeout(90000)
  await page.setViewportSize({ width: desktop.width, height: desktop.height })
  await pictures(page)
  const found: string[] = []
  page.on('response', async (r) => {
    if (!/\/_next\/static\/chunks\/.+\.js$/.test(new URL(r.url()).pathname)) return
    try {
      if (hasThree(await r.text())) found.push(r.url())
    } catch {}
  })
  await page.goto('/explore')
  await expect.poll(() => found.length, { timeout: 45000 }).toBeGreaterThan(0)
  await expect.poll(() => page.evaluate(() => '__THREE__' in window), { timeout: 45000 }).toBe(true)
})

for (const size of sizes)
  test(`with Resident Stories switched off, the legend gives the reason and no memories box · ${size.name}`, async ({ page }) => {
    test.skip(!!process.env.TEST_URL, 'The switched-off server runs only beside the local test server.')
    await openOff(page, size, '/timeline')
    await showLegend(page)
    const memories = page.locator('[data-legend] li', { hasText: "Neighbors' memories" })
    await expect(memories).toBeVisible()
    await expect(memories).toContainText('Resident stories are not available right now.')
    await expect(page.locator('#show-memories')).toHaveCount(0)
    await expect(page.locator('[data-legend] input[name="show"]')).toHaveCount(kinds.length)
    await expect(page.locator('[data-row][data-category="memories"]')).toHaveCount(0)
    await closeLegend(page)
  })

// ------------------------------------------------------------------------------------------------
// After review: one test for each problem the reviewers found and each decision the fixes made.

test.describe('after review', () => {
  for (const size of sizes)
    test(`a photograph that fails leaves no unnamed link, its fallback names the card, and axe passes · ${size.name}`, async ({ page }) => {
      test.setTimeout(90000)
      await page.setViewportSize({ width: size.width, height: size.height })
      await pictures(page, 'failed')
      await page.goto('/timeline')
      await ready(page)
      const figures = page.locator('[data-card] [data-photo-fig]')
      let failed = 0
      for (const figure of await figures.all()) {
        const src = (await figure.locator('img').getAttribute('src')) ?? ''
        if (!/^https?:\/\//.test(src) || ours(new URL(src))) continue
        await figure.scrollIntoViewIfNeeded()
        await expect(figure).toHaveAttribute('data-failed', '')
        failed++
        const title = (await figure.locator('xpath=ancestor::article[1]').locator('h3').textContent())!.trim()
        // The link around the picture leaves with it; the panel's link says where and what.
        await expect(figure.locator('a.tmPhotoLink')).toBeHidden()
        const fallback = figure.locator('.tmMissing a')
        await expect(fallback).toBeVisible()
        await expect(figure.locator('.tmMissing')).toContainText('This photograph did not load.')
        const words = ((await fallback.textContent()) ?? '').trim()
        expect(words).toMatch(/^See it at \S/)
        await expect(fallback).toHaveAccessibleName(words + ': ' + title)
        for (const link of await figure.locator('a:visible').all()) await expect(link).toHaveAccessibleName(/\S/)
      }
      expect(failed).toBeGreaterThan(10)
      await page.evaluate(() => scrollTo(0, 0))
      await axe(page, 'photographs failed')
    })

  for (const [width, height] of [
    [1440, 900],
    [1366, 768],
  ])
    test(`the first event's date and title are in the first window, before its pictures, at ${width} by ${height}`, async ({ page }) => {
      await open(page, { name: 'desktop', width, height })
      const first = page.locator('[data-card]').first()
      await expect(first.locator('.tmDateLine time')).toBeInViewport({ ratio: 1 })
      await expect(first.locator('h3')).toBeInViewport({ ratio: 0.5 })
      // The same order for every event: date, title, text, pictures, links, sources.
      const order = await page.locator('[data-card]').evaluateAll((all) =>
        all.map((el) => [...el.children].map((c) => ['tmDateLine', 'tmText', 'tmMedia', 'tmLinks', 'tmKnow'].find((k) => c.classList.contains(k)) ?? c.tagName).join(' ')),
      )
      for (const o of order) expect(o).toMatch(/^tmDateLine H3 tmText (tmMedia )?tmLinks tmKnow$/)
    })

  for (const size of sizes)
    test(`Skip to the first part shows on focus and goes to its heading, past the list and the legend · ${size.name}`, async ({ page }) => {
      await open(page, size)
      const skip = page.locator('[data-timeline] > a[data-skip-era]')
      expect(await page.locator('[data-timeline]').evaluate((root) => root.firstElementChild?.hasAttribute('data-skip-era'))).toBe(true)
      await expect(skip).toHaveText('Skip to the first part')
      await expect(skip).toHaveAttribute('href', '#era-before')
      // Clipped away until it has focus.
      await expect(skip).toHaveCSS('clip-path', 'inset(50%)')
      await skip.focus()
      await expect(skip).toHaveCSS('clip-path', 'none')
      await page.keyboard.press('Enter')
      await expect(page.locator('#era-before-title')).toBeFocused()
      await expect(page).toHaveURL(/\/timeline#era-before$/)
      await expect(page.locator('#era-before-title')).toBeInViewport()
      // The next Tab goes on inside the first era.
      await page.keyboard.press('Tab')
      expect(await page.evaluate(() => !!document.activeElement?.closest('#era-before'))).toBe(true)
    })

  for (const size of sizes)
    test(`with every kind on, the Today card is the last thing on the page, after December 1, 2025 · ${size.name}`, async ({ page }) => {
      await open(page, size)
      await tick(page, 'every')
      const values = await page.locator('[data-legend] input[name="show"]').evaluateAll((all) => all.map((b) => (b as HTMLInputElement).value))
      await expect(page).toHaveURL(new RegExp('/timeline\\?show=' + values.join(',') + '$'))
      const items = page.locator('[data-card]:visible, [data-row]:visible')
      await expect(items.last()).toHaveAttribute('data-card', 'today')
      const davis = rowById(page, 'evt-9415')
      await expect(davis).toBeVisible()
      await expect(davis.locator('time')).toHaveText('December 1, 2025')
      const order = await page.evaluate(() => {
        const row = document.getElementById('evt-9415')!
        const today = document.querySelector('[data-card="today"]')!
        return {
          before: !!(row.compareDocumentPosition(today) & Node.DOCUMENT_POSITION_FOLLOWING),
          above: row.getBoundingClientRect().bottom <= today.getBoundingClientRect().top,
        }
      })
      expect(order).toEqual({ before: true, above: true })
    })

  for (const size of sizes)
    test(`a timeline result chosen on the timeline keeps ?show= and lands on the card without a reload · ${size.name}`, async ({ page }) => {
      await open(page, size, '/timeline?show=storms')
      await expect(page.locator('#show-storms')).toBeChecked()
      const storms = await page.locator('[data-row][data-category="storms"]').count()
      await page.evaluate(() => ((window as unknown as { __samePage: boolean }).__samePage = true))
      const results = await search(page, 'Helene')
      await results.locator('a[href="/timeline#2024-09-26-helene"]').click()
      await expect(page).toHaveURL(/\/timeline\?show=storms#2024-09-26-helene$/)
      const helene = card(page, '2024-09-26-helene')
      await expect(helene.locator('h3')).toBeFocused()
      await expect(helene).toBeInViewport()
      expect(await page.evaluate(() => (window as unknown as { __samePage?: boolean }).__samePage)).toBe(true)
      await expect(page.locator('#show-storms')).toBeChecked()
      await expect(shownRows(page, 'storms')).toHaveCount(storms)
    })

  for (const size of sizes)
    test(`the header search finds cards by their sentences, and only by the whole query · ${size.name}`, async ({ page }) => {
      await open(page, size, '/stories')
      const timelineGroup = (results: Locator) => results.locator('p.eyebrow', { hasText: /^Timeline$/ })
      // Neither word is in a card's title: each is in its sentences.
      let results = await search(page, 'Phantom')
      await expect(results.locator('a[href="/timeline#1966-05-26-phantom-crash"]')).toBeVisible()
      await expect(timelineGroup(results)).toBeVisible()
      results = await search(page, 'Majestic')
      await expect(results.locator('a[href="/timeline#1926-10-12-davis-lost-at-sea"]')).toBeVisible()
      // "Place" alone is in a card's title; the whole query is in none.
      results = await search(page, 'No such place')
      await expect(results).toContainText('No matches')
      await expect(timelineGroup(results)).toHaveCount(0)
      await expect(results.locator('a[href^="/timeline"]')).toHaveCount(0)
    })

  for (const size of sizes)
    test(`a creation row's link lands its master timeline row below the chapter rail · ${size.name}`, async ({ page }) => {
      await open(page, size, '/timeline?show=law')
      const link = rowById(page, 'evt-0010').locator('[data-row-link]')
      await expect(link).toHaveAttribute('href', '/stories/creation-1924-1926#timeline-evt-0010')
      await link.click()
      await expect(page).toHaveURL(/\/stories\/creation-1924-1926#timeline-evt-0010$/)
      await landsBelowRail(page, 'timeline-evt-0010')
    })

  for (const size of sizes)
    test(`Story sharing links appear only while sharing is open · ${size.name}`, async ({ page }) => {
      test.skip(!!process.env.TEST_URL, 'Needs both local test servers and the Resident Stories fixture.')
      await openOff(page, size, '/timeline')
      await expect(page.locator('#main a[href^="/stories/write"]')).toHaveCount(0)
      await expect(page.locator('[data-closing]')).not.toContainText('Have a photograph or a memory we are missing?')
      // The local server, once the stories cache has been refreshed: sharing is open.
      await freshPage(page, '/timeline', async () => {
        await expect(page.locator('[data-closing] a[href="/stories/write"]')).toBeAttached({ timeout: 2000 })
      })
      await ready(page)
      // The one invitation is at the foot of the page. A card with nothing to show says nothing of it.
      await expect(page.locator('#main a[href^="/stories/write"]')).toHaveCount(1)
      const pavilion = card(page, '2007-bayshore-pavilion')
      await expect(pavilion.locator('.tmMedia')).toHaveCount(0)
      await expect(pavilion.locator('.tmDateLine')).toBeVisible()
      await expect(page.locator('[data-closing]').getByRole('link', { name: 'Have a photograph or a memory we are missing?' })).toHaveAttribute('href', '/stories/write')
    })

  for (const size of sizes)
    test(`the saved shelf invites timeline moments and lists a saved card · ${size.name}`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height })
      await pictures(page)
      await page.goto('/saved')
      await expect(
        page.getByText('Save places, photographs and stories here as you explore. You can save moments from the timeline too.', { exact: true }),
      ).toBeVisible()
      await page.goto('/timeline#1928-05-16-permanent-bridge')
      await ready(page)
      const bridge = card(page, '1928-05-16-permanent-bridge')
      await bridge.getByRole('button', { name: 'Save: A concrete bridge replaces the wooden one', exact: true }).click()
      await expect(bridge.getByRole('button', { name: 'Saved: A concrete bridge replaces the wooden one', exact: true })).toHaveAttribute('aria-pressed', 'true')
      await page.goto('/saved')
      const entry = page.locator('#main article.entry').filter({ has: page.locator('a[href="/timeline#1928-05-16-permanent-bridge"]') })
      await expect(entry).toHaveCount(1)
      await expect(entry).toContainText('A concrete bridge replaces the wooden one')
      await expect(entry).toContainText('Timeline moment · May 16, 1928')
      await entry.locator('a[href="/timeline#1928-05-16-permanent-bridge"]').click()
      await expect(page).toHaveURL(/\/timeline#1928-05-16-permanent-bridge$/)
      await expect(bridge.locator('h3')).toBeFocused()
    })

  for (const size of sizes)
    test(`the homepage's six era tiles link to their eras, without prefetching, in small files · ${size.name}`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height })
      const asked = watchTimeline(page)
      await pictures(page)
      await page.goto('/')
      await ready(page)
      const section = page.locator('section.homeTimeline')
      await expect(section.getByRole('heading', { level: 2 })).toHaveText(`Davis Islands in ${MAIN} moments`)
      const tiles = section.locator('ol.homeTimelineEras > li')
      await expect(tiles).toHaveCount(eras.length)
      for (const [i, key] of eras.entries())
        await expect(tiles.nth(i).locator('a.homeTimelineLink')).toHaveAttribute('href', '/timeline#era-' + key)
      // Every era has a photograph now.
      await expect(section).not.toContainText('No cleared photograph yet')
      // Only the tile whose photograph was taken outside its era carries the card's caption.
      await expect(section.locator('.homeTimelineCaption')).toHaveCount(1)
      await expect(tiles.nth(0).locator('.homeTimelineCaption')).toContainText('before the dredging began')
      // A date catalogued "About 1967" reads "about 1967" after the comma.
      await expect(section).toContainText(', about 1967.')
      await expect(section).not.toContainText('About 1967')
      // The tiles use small files: the library's 400 px IIIF rendition, Wikimedia's 500 px thumbnail,
      // or the site's own small file. Their pictures load once the section is near.
      await section.scrollIntoViewIfNeeded()
      const images = section.locator('img')
      await expect.poll(() => images.count()).toBeGreaterThanOrEqual(5)
      for (const img of await images.all()) {
        const src = (await img.getAttribute('src')) ?? ''
        if (src.startsWith('https://digitalcollections.hcplc.org/')) expect(src).toMatch(/\/full\/400,\/0\/default\.jpg$/)
        else if (src.startsWith('https://upload.wikimedia.org/')) expect(src).toMatch(/\/500px-[^/]+$/)
        else expect(src).toMatch(/^\/[^/]/)
        expect(Number(await img.getAttribute('width'))).toBeLessThanOrEqual(500)
      }
      // In view and hovered, the tiles fetch nothing of the timeline.
      await section.scrollIntoViewIfNeeded()
      for (const link of await tiles.locator('a').all()) await link.hover()
      await expect.poll(() => asked.others.length).toBeGreaterThan(0)
      await page.waitForTimeout(1500)
      expect(asked.timeline).toEqual([])
      await tiles.nth(2).locator('a.homeTimelineLink').click()
      await expect(page).toHaveURL(/\/timeline#era-bust$/)
      await expect(page.locator('#era-bust-title')).toBeFocused()
      await expect(page.locator('#era-bust-title')).toBeInViewport()
    })

  for (const size of sizes)
    test(`neither the homepage nor About fetches the timeline before a reader chooses it · ${size.name}`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height })
      const asked = watchTimeline(page)
      await pictures(page)
      await page.goto('/')
      await ready(page)
      await page.locator('section.homeTimeline').scrollIntoViewIfNeeded()
      expect(await hoverTimelineLinks(page)).toBeGreaterThanOrEqual(eras.length)
      await expect.poll(() => asked.others.length).toBeGreaterThan(0)
      await page.waitForTimeout(1500)
      expect(asked.timeline, 'homepage').toEqual([])
      await page.goto('/about')
      await ready(page)
      const menu = page.getByRole('button', { name: 'Open navigation' })
      if (await menu.isVisible()) await menu.click()
      expect(await hoverTimelineLinks(page)).toBeGreaterThan(0)
      await page.waitForTimeout(1500)
      expect(asked.timeline, 'About').toEqual([])
    })

  test('the phone bar names its era button by what it shows and describes what it does · phone', async ({ page }) => {
    await open(page, phone)
    const button = page.locator('[data-phone-bar] button.tmBarEra')
    await expect(button).toHaveAccessibleName('Part 1: Before the islands · 1874')
    await expect(button).toHaveAttribute('aria-describedby', 'tm-era-button-hint')
    await expect(button).toHaveAccessibleDescription('Go to a part or an event')
  })

  for (const size of sizes)
    test(`every card's links are named "words: title", with no space before the colon · ${size.name}`, async ({ page }) => {
      await open(page, size)
      let archive = 0
      for (const one of await page.locator('[data-card]').all()) {
        const title = ((await one.locator('h3').textContent()) ?? '').trim()
        expect(title.length).toBeGreaterThan(0)
        const links = one.locator('.tmLinks')
        await expect(links.getByRole('link', { name: 'On the map: ' + title, exact: true })).toHaveText('On the map')
        const story = links.locator('a', { hasText: 'Read the story' })
        if (await story.count()) await expect(story).toHaveAccessibleName(/^Read the story: \S/)
        const record = links.locator('a', { hasText: 'In the archive' })
        if (await record.count()) {
          archive++
          await expect(record).toHaveAccessibleName('In the archive: ' + title)
        }
        await expect(links.getByRole('button', { name: 'Copy link: ' + title, exact: true })).toHaveCount(1)
        await expect(links.getByRole('button', { name: 'Save: ' + title, exact: true })).toHaveCount(1)
        for (const link of await links.locator('a').all()) {
          await expect(link).toHaveAccessibleName(/^\S[^:]*\S: \S/)
          await expect(link).not.toHaveAccessibleName(/\s:/)
        }
      }
      expect(archive).toBeGreaterThan(0)
      await expect(
        card(page, '1927-hospital').getByRole('link', { name: 'Read the story: A Hospital on the Park', exact: true }),
      ).toHaveCount(1)
    })

  for (const size of sizes)
    test(`an After the Boom row shows with Landmarks and buildings and lands on its series row · ${size.name}`, async ({ page }) => {
      await open(page, size)
      const row = rowById(page, 'evt-12002')
      await expect(row).toBeHidden()
      await tick(page, ['landmarks'])
      await expect(row).toBeVisible()
      await expect(row).toHaveAttribute('data-category', 'landmarks')
      await expect(row.locator('time')).toHaveText('March 30, 1926')
      const link = row.locator('[data-row-link]')
      await expect(link).toHaveText('Hospital construction begins')
      await expect(link).toHaveAttribute('href', '/stories/interwar-1927-1945#timeline-evt-12002')
      await link.click()
      await expect(page).toHaveURL(/\/stories\/interwar-1927-1945#timeline-evt-12002$/)
      await landsBelowRail(page, 'timeline-evt-12002')
    })

  for (const size of sizes)
    test(`cards and series chapters link to each other · ${size.name}`, async ({ page }) => {
      await open(page, size, '/timeline#1927-hospital')
      const story = card(page, '1927-hospital').getByRole('link', { name: 'Read the story: A Hospital on the Park', exact: true })
      await expect(story).toHaveAttribute('href', '/stories/interwar-1927-1945/a-hospital-on-the-park')
      await story.click()
      await expect(page).toHaveURL(/\/stories\/interwar-1927-1945\/a-hospital-on-the-park$/)
      const back = page.getByRole('link', { name: 'On the island timeline: Tampa opens its city hospital at the north end of Davis Islands', exact: true })
      await expect(back).toHaveAttribute('href', '/timeline#1927-hospital')
      await back.click()
      await expect(page).toHaveURL(/\/timeline#1927-hospital$/)
      await expect(card(page, '1927-hospital').locator('h3')).toBeFocused()
      await expect(card(page, '1927-hospital')).toBeInViewport()
      await page.goto('/stories/after-1945/the-island-fills-up')
      await ready(page)
      const links = page.getByRole('link', { name: /^On the island timeline: / })
      await expect(links).toHaveCount(3)
      await expect(page.getByRole('link', { name: 'On the island timeline: W. Howard Frankland and three partners buy the Davis Islands company', exact: true })).toHaveAttribute(
        'href',
        '/timeline#1945-10-22-new-owners',
      )
      await expect(page.getByRole('link', { name: 'On the island timeline: By 1957, most lots on the island have a building', exact: true })).toHaveAttribute(
        'href',
        '/timeline#1957-03-23-island-fills-in',
      )
    })

  for (const width of [1181, 1280, 1440])
    test(`Timeline follows Explore in the header, on one row clear of Search, and is never prefetched at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      const asked = watchTimeline(page)
      await pictures(page)
      await page.goto('/about')
      await ready(page)
      const nav = page.getByRole('navigation', { name: 'Main' })
      const link = nav.getByRole('link', { name: 'Timeline', exact: true })
      await link.hover()
      await expect.poll(() => asked.others.length).toBeGreaterThan(0)
      await page.waitForTimeout(1500)
      expect(asked.timeline).toEqual([])
      await link.click()
      await expect(page).toHaveURL(/\/timeline$/)
      await expect(link).toHaveAttribute('aria-current', 'page')
      const layout = await nav.evaluate((el) => {
        const explore = el.querySelector('[data-nav-group="explore"]')
        const shown = [...el.children].filter((c) => c.getClientRects().length > 0).map((c) => c.getBoundingClientRect())
        const search = document.querySelector('.searchTrigger')!.getBoundingClientRect()
        const middles = shown.map((b) => b.top + b.height / 2)
        return {
          afterExplore: explore?.nextElementSibling?.getAttribute('href'),
          oneRow: Math.max(...middles) - Math.min(...middles) <= 4,
          apart: shown.every((b, i) => i === 0 || shown[i - 1].right <= b.left),
          clearOfSearch: Math.max(...shown.map((b) => b.right)) <= search.left,
        }
      })
      expect(layout).toEqual({ afterExplore: '/timeline', oneRow: true, apart: true, clearOfSearch: true })
    })

  test('Timeline follows Explore in the phone menu and is never prefetched · phone', async ({ page }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height })
    const asked = watchTimeline(page)
    await pictures(page)
    await page.goto('/about')
    await ready(page)
    await page.getByRole('button', { name: 'Open navigation' }).click()
    const nav = page.getByRole('navigation', { name: 'Main' })
    const explore = nav.locator('[data-nav-group="explore"]')
    const link = nav.getByRole('link', { name: 'Timeline', exact: true })
    await expect(link).toBeVisible()
    expect(await explore.evaluate((el) => el.nextElementSibling?.getAttribute('href'))).toBe('/timeline')
    const [above, below] = [(await explore.boundingBox())!, (await link.boundingBox())!]
    expect(below.y).toBeGreaterThanOrEqual(above.y + above.height - 1)
    await link.hover()
    await expect.poll(() => asked.others.length).toBeGreaterThan(0)
    await page.waitForTimeout(1500)
    expect(asked.timeline).toEqual([])
    await link.click()
    await expect(page).toHaveURL(/\/timeline$/)
    await page.getByRole('button', { name: 'Open navigation' }).click()
    await expect(link).toHaveAttribute('aria-current', 'page')
  })

  for (const size of sizes)
    test(`a Village row opens the Village in its year on the map · ${size.name}`, async ({ page }) => {
      await open(page, size, '/timeline?show=village')
      const links = page.locator('[data-row][data-category="village"] a[data-row-link][href^="/village?year="]')
      expect(await links.count()).toBeGreaterThan(0)
      // The Village's own record starts in 1925, and so do its rows' links.
      for (const href of await links.evaluateAll((all) => all.map((a) => a.getAttribute('href') ?? '')))
        expect(Number(/^\/village\?year=(\d{4})$/.exec(href)?.[1])).toBeGreaterThanOrEqual(1925)
      const link = links.first()
      const year = /year=(\d{4})/.exec((await link.getAttribute('href')) ?? '')![1]
      await link.click()
      await expect(page).toHaveURL(
        (url) => url.pathname === '/village' && url.searchParams.get('year') === year,
      )
    })

  for (const [width, height] of [
    [390, 844],
    [768, 1024],
    [1440, 900],
  ])
    test(`the homepage reads About the project, Where to start, the timeline, then Island Stories, and fits at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await pictures(page)
      await page.goto('/')
      await ready(page)
      const order = await page.locator('#main section[aria-labelledby]').evaluateAll((all) => all.map((s) => s.getAttribute('aria-labelledby')))
      const at = (id: string) => order.indexOf(id)
      expect(at('home-about')).toBeGreaterThanOrEqual(0)
      expect([at('home-ways'), at('home-timeline'), at('home-island-stories')]).toEqual([
        at('home-about') + 1,
        at('home-about') + 2,
        at('home-about') + 3,
      ])
      await expect(page.locator('#home-about')).toHaveText('About the project')
      await expect(page.locator('#home-ways')).toHaveText('Where to start')
      await expect(page.locator('#home-island-stories')).toHaveText('Island Stories')
      await noSideScroll(page, width)
      const box = async (id: string) => (await page.locator(`section[aria-labelledby="${id}"]`).boundingBox())!
      const [ways, timeline, stories] = [await box('home-ways'), await box('home-timeline'), await box('home-island-stories')]
      expect(ways.y + ways.height).toBeLessThanOrEqual(timeline.y + 0.5)
      expect(timeline.y + timeline.height).toBeLessThanOrEqual(stories.y + 0.5)
      // Nothing in the timeline section spills out of it.
      const tiles = page.locator('section.homeTimeline ol.homeTimelineEras > li')
      for (const tile of await tiles.all()) {
        const b = (await tile.boundingBox())!
        expect(b.x).toBeGreaterThanOrEqual(timeline.x - 0.5)
        expect(b.x + b.width).toBeLessThanOrEqual(timeline.x + timeline.width + 0.5)
        expect(b.y + b.height).toBeLessThanOrEqual(timeline.y + timeline.height + 0.5)
      }
    })
})

// ------------------------------------------------------------------------------------------------
// After the second review: one test for each problem it found in how the page behaves.

/** The reading line LegendDock holds the page to (behaviour.ts keepPlace): 40 percent down the window. */
const readingLine = (page: Page) => page.evaluate(() => innerHeight * 0.4)
/** True when the element, or one of its ancestors, is inert. */
const inert = (target: Locator) => target.evaluate((el) => !!el.closest('[inert]'))
const eraSheet = (page: Page) => page.getByRole('dialog', { name: 'Go to a part or an event' })

test.describe('after the second review', () => {
  for (const size of sizes)
    test(`Reset with every kind on keeps the reader at the place they were reading · ${size.name}`, async ({ page }) => {
      await open(page, size, '/timeline?show=' + kinds.join(','))
      await expect(shownRows(page).first()).toBeVisible()
      // A row in the middle of the page, just above the reading line, and the card that comes after it.
      const line = await readingLine(page)
      const row = shownRows(page).nth(40)
      await row.evaluate((el, at) => scrollBy({ top: el.getBoundingClientRect().top - at, behavior: 'instant' }), line - 20)
      const next = await row.evaluate((el) => {
        const all = [...document.querySelectorAll('[data-card], [data-row]')]
        const after = all.slice(all.indexOf(el) + 1).find((x) => x.hasAttribute('data-card'))
        return after?.getAttribute('data-card') ?? null
      })
      expect(next).not.toBeNull()
      const was = await top(row)
      expect(Math.abs(was - (line - 20))).toBeLessThan(2)
      await showLegend(page)
      expect(Math.abs((await top(row)) - was), 'opening the legend moves nothing').toBeLessThan(2)
      await page.locator('[data-legend] a[data-reset]').click()
      await expect(shownRows(page)).toHaveCount(0)
      await expect(page).toHaveURL(/\/timeline$/)
      // The rows are gone, so the reader goes on with the next card, where the row was.
      expect(Math.abs((await top(card(page, next!))) - was)).toBeLessThan(2)
      await closeLegend(page)
    })

  for (const size of sizes)
    test(`Back and Forward after a search result keep the legend in step with the address · ${size.name}`, async ({ page }) => {
      await open(page, size, '/timeline?show=storms')
      const storms = await page.locator('[data-row][data-category="storms"]').count()
      const results = await search(page, 'Helene')
      await results.locator('a[href="/timeline#2024-09-26-helene"]').click()
      await expect(page).toHaveURL(/\/timeline\?show=storms#2024-09-26-helene$/)
      await expect(card(page, '2024-09-26-helene').locator('h3')).toBeFocused()
      await showLegend(page)
      await page.locator('#show-storms').uncheck()
      await expect(page).toHaveURL(/\/timeline#2024-09-26-helene$/)
      await closeLegend(page)
      await page.goBack()
      await expect(page).toHaveURL(/\/timeline\?show=storms$/)
      await expect(page.locator('#show-storms')).toBeChecked()
      await expect(shownRows(page, 'storms')).toHaveCount(storms)
      if (size === desktop) await expect(page.locator('.tmPill')).toHaveText('More events · 1 kind on')
      await page.goForward()
      await expect(page).toHaveURL(/\/timeline#2024-09-26-helene$/)
      await expect(page.locator('#show-storms')).not.toBeChecked()
      await expect(shownRows(page)).toHaveCount(0)
    })

  test('the legend sheet does not come back open after the reader leaves with it open · phone', async ({ page }) => {
    await open(page, phone, '/about')
    await page.getByRole('button', { name: 'Open navigation' }).click()
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Timeline', exact: true }).click()
    await expect(page).toHaveURL(/\/timeline$/)
    await page.locator('[data-show-button]').click()
    const sheet = page.getByRole('dialog', { name: 'Show more events', exact: true })
    await expect(sheet).toBeVisible()
    await page.goBack()
    await expect(page).toHaveURL(/\/about$/)
    // Nothing the sheet made inert stays so.
    await expect(page.locator('[inert]')).toHaveCount(0)
    await page.goForward()
    await expect(page).toHaveURL(/\/timeline$/)
    await expect(page.locator('[data-card]').first()).toBeVisible()
    await expect(page.locator('.tmDock')).not.toHaveAttribute('data-sheet', 'open')
    await expect(sheet).toHaveCount(0)
    await expect(page.locator('[data-show-button]')).toHaveAttribute('aria-expanded', 'false')
  })

  test('a window that crosses 1100 px keeps focus on a control the reader can see', async ({ page }) => {
    const narrow = { width: 1000, height: 800 }
    const wide = { width: 1280, height: 800 }
    const focusShows = () =>
      page.evaluate(() => {
        const el = document.activeElement
        return !!el && el !== document.body && el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible'
      })
    await open(page, { name: 'tablet', ...narrow })
    // The legend's sheet becomes the open panel, with focus where it was.
    await page.locator('[data-show-button]').click()
    await page.locator('#show-village').focus()
    await page.setViewportSize(wide)
    await expect(page.locator('.tmDock')).toHaveAttribute('data-state', 'open')
    await expect(page.locator('#show-village')).toBeFocused()
    await expect(page.locator('#show-village')).toBeVisible()
    expect(await page.locator('[inert]').count()).toBe(0)
    // Focus in the panel goes to Show when the panel is hidden.
    await page.setViewportSize(narrow)
    await expect(page.locator('[data-show-button]')).toBeFocused()
    // The era sheet: its focus goes to the rail, and the rail's to the era button.
    await page.locator('[data-phone-bar] button.tmBarEra').click()
    await expect(eraSheet(page)).toBeVisible()
    await page.setViewportSize(wide)
    await expect(eraSheet(page)).toHaveCount(0)
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('[data-era-rail]'))).toBe(true)
    expect(await focusShows()).toBe(true)
    await page.setViewportSize(narrow)
    await expect(page.locator('[data-phone-bar] button.tmBarEra')).toBeFocused()
    // Show, hidden on a wide window, hands focus to the legend.
    await page.locator('[data-show-button]').focus()
    await page.setViewportSize(wide)
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('.tmDock'))).toBe(true)
    expect(await focusShows()).toBe(true)
  })

  test('a window between 1099 and 1100 px, or between 740 and 741 px, still gets one layout', async ({
    playwright,
    launchOptions,
  }) => {
    test.setTimeout(90000)
    // At 120 percent a window's width in CSS pixels can fall between two whole numbers. The window is
    // narrowed a pixel at a time until the page reads a width just over 1099 px, then just over 740 px.
    // The browser is launched as the configuration launches it (its channel or path, and its
    // arguments), with the scale and the window size added.
    const browser = await playwright.chromium.launch({
      args: [...(launchOptions.args ?? []), '--force-device-scale-factor=1.2', '--window-size=1100,900'],
    })
    try {
      const context = await browser.newContext({ viewport: null, baseURL: site.origin })
      const page = await context.newPage()
      await pictures(page)
      await page.goto('/timeline')
      await ready(page)
      const cdp = await context.newCDPSession(page)
      const { windowId } = await cdp.send('Browser.getWindowForTarget')
      // The width the media queries read: the largest that (min-width) still matches. Chrome allows
      // a sixty-fourth of a pixel either way, so a whole width reads as a little over it.
      const width = () =>
        page.evaluate(() => {
          let [lo, hi] = [0, 5000]
          for (let i = 0; i < 40; i++) {
            const mid = (lo + hi) / 2
            if (matchMedia(`(min-width: ${mid}px)`).matches) lo = mid
            else hi = mid
          }
          return lo
        })
      const between = async (lo: number) => {
        const w = await width()
        return w > lo + 0.05 && w < lo + 0.95
      }
      for (const lo of [1099, 740]) {
        let found = false
        for (let outer = lo + 4; outer >= lo - 6 && !found; outer--) {
          await cdp.send('Browser.setWindowBounds', { windowId, bounds: { width: outer } })
          await page.waitForTimeout(150)
          found = await between(lo)
        }
        expect(found, `a window the page reads as between ${lo} and ${lo + 1} px`).toBe(true)
        // Narrow (under 1100 px) to the CSS and the scripts alike, and not a phone (over 740 px): the
        // phone bar, the legend's sheet at the tablet's width, no rail.
        const layout = await page.evaluate(() => {
          const cs = (sel: string) => getComputedStyle(document.querySelector(sel)!)
          return {
            wideToScripts: matchMedia('(min-width: 1100px)').matches,
            rail: cs('.tmRail').display,
            bar: cs('.tmPhoneBar').display,
            dock: cs('.tmDock').position,
            sheetWidth: cs('.tmDock').maxWidth,
          }
        })
        expect(layout, `between ${lo} and ${lo + 1} px`).toEqual({
          wideToScripts: false,
          rail: 'none',
          bar: 'flex',
          dock: 'fixed',
          sheetWidth: '600px',
        })
      }
      await context.close()
    } finally {
      await browser.close()
    }
  })

  for (const size of sizes)
    test(`a deep-linked row leaves once the reader jumps elsewhere · ${size.name}`, async ({ page }) => {
      await open(page, size, '/timeline#evt-0010')
      const row = rowById(page, 'evt-0010')
      await expect(row).toBeVisible()
      await expect(page.locator('[data-timeline]')).toHaveAttribute('data-js', '')
      if (size === desktop) await page.getByRole('navigation', { name: 'Parts of the timeline' }).locator('a[data-era-link="filling"]').click()
      else {
        await page.locator('[data-phone-bar] button.tmBarEra').click()
        await eraSheet(page).getByRole('link', { name: /^4\. Postwar building/ }).click()
      }
      await expect(page).toHaveURL(/\/timeline#era-filling$/)
      await expect(row).toBeHidden()
      await expect(shownRows(page)).toHaveCount(0)
    })

  for (const size of sizes)
    test(`a row's photograph keeps its place when it fails, with its credit directly under it · ${size.name}`, async ({ page }) => {
      // The rows of the three kinds ticked. A published Resident Story with a date and a cover adds a
      // Neighbors' memories row with its own thumbnail, on the page but hidden while that kind is off.
      const inShown = '[data-row]:is([data-category="maps"], [data-category="village"], [data-category="landmarks"]) [data-thumb]'
      const measure = () =>
        page.locator(inShown).evaluateAll((all) =>
          all.map((box) => {
            const b = box.getBoundingClientRect()
            const credit = box.parentElement!.querySelector('figcaption')!.getBoundingClientRect()
            return { id: box.closest('[data-row]')!.id, height: Math.round(b.height), gap: Math.round(credit.top - b.bottom) }
          }),
        )
      const thumbs = page.locator(inShown)
      await open(page, size, '/timeline?show=maps,village,landmarks')
      expect(await thumbs.count()).toBe(3)
      for (const box of await thumbs.all()) {
        await box.scrollIntoViewIfNeeded()
        await expect(box.locator('img')).toHaveJSProperty('complete', true)
        await expect(box.locator('a[data-photo-open]')).toBeVisible()
        await expect(box.locator('xpath=following-sibling::figcaption')).toHaveText(/^Photo: \S/)
      }
      const drawn = await measure()
      for (const t of drawn) {
        expect(t.height, t.id).toBeGreaterThan(40)
        expect(t.gap, t.id + ': the credit sits directly under the photograph').toBeGreaterThanOrEqual(0)
        expect(t.gap, t.id).toBeLessThanOrEqual(8)
      }
      // The same rows with every outside picture failing: nothing moves, and the credit stays.
      await pictures(page, 'failed')
      await page.goto('/timeline?show=maps,village,landmarks')
      await ready(page)
      for (const box of await thumbs.all()) {
        await box.scrollIntoViewIfNeeded()
        await expect(box).toHaveAttribute('data-failed', '')
        await expect(box.locator('.tmThumbMissing')).toBeVisible()
        await expect(box.locator('a[data-photo-open]')).toBeHidden()
        await expect(box.locator('xpath=following-sibling::figcaption')).toBeVisible()
      }
      expect(await measure()).toEqual(drawn)
      await page.evaluate(() => scrollTo(0, 0))
      await axe(page, 'row photographs failed')
    })

  test('Shift+Tab never leaves focus under the phone bar · phone', async ({ page }) => {
    await open(page, phone, '/timeline?show=storms,village')
    await page.locator('[id="2024-09-26-helene"] summary').focus()
    let seen = 0
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Shift+Tab')
      const at = await page.evaluate(() => {
        const el = document.activeElement!
        if (!el.closest('.tmEras')) return null
        const box = el.getBoundingClientRect()
        const bar = document.querySelector('[data-phone-bar]')!.getBoundingClientRect()
        return { name: (el.textContent ?? el.tagName).trim().slice(0, 40), top: box.top, barBottom: bar.bottom }
      })
      if (!at) continue
      seen++
      expect(at.top, at.name).toBeGreaterThanOrEqual(at.barBottom - 1)
    }
    expect(seen).toBeGreaterThan(30)
  })

  test('an open sheet keeps the page behind it inert and focus inside it · phone', async ({ page }) => {
    await open(page, phone)
    const show = page.locator('[data-show-button]')
    await show.click()
    const sheet = page.getByRole('dialog', { name: 'Show more events', exact: true })
    await expect(sheet).toBeVisible()
    for (const behind of ['header.header', '.tmHead', '[data-phone-bar]', '.tmEras', 'footer.siteFooter'])
      expect(await inert(page.locator(behind).first()), behind).toBe(true)
    expect(await inert(sheet)).toBe(false)
    // What a change shows is still said: the status line is in the sheet, not in the inert page.
    await sheet.locator('#show-storms').check()
    const said = sheet.locator('[data-timeline-status]')
    await expect(said).toHaveText(/^Showing \d+ main events and \d+ storms\.$/)
    expect(await inert(said)).toBe(false)
    await sheet.locator('#show-storms').uncheck()
    await expect(said).toHaveText(/^Showing \d+ main events\.$/)
    // A tap on the sheet's own words keeps focus in it, and Escape still closes it.
    await page.locator('#tm-legend-title').click()
    expect(await page.evaluate(() => !!document.activeElement?.closest('.tmDock'))).toBe(true)
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    await expect(show).toBeFocused()
    await expect(page.locator('[inert]')).toHaveCount(0)
    // The era sheet does the same.
    const eras = page.locator('[data-phone-bar] button.tmBarEra')
    await eras.click()
    await expect(eraSheet(page)).toBeVisible()
    expect(await inert(page.locator('.tmEras'))).toBe(true)
    await page.locator('#tm-era-sheet-title').click()
    expect(await page.evaluate(() => !!document.activeElement?.closest('.tmSheet'))).toBe(true)
    await page.keyboard.press('Shift+Tab')
    expect(await page.evaluate(() => !!document.activeElement?.closest('.tmSheet'))).toBe(true)
    await page.keyboard.press('Escape')
    await expect(eraSheet(page)).toHaveCount(0)
    await expect(eras).toBeFocused()
    await expect(page.locator('[inert]')).toHaveCount(0)
  })

  test('Show works before the page has hydrated, and the sheet stays open once it has · phone', async ({ page }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height })
    await pictures(page)
    // Hold the timeline's own script until the reader has used the phone bar.
    let release = () => {}
    const held = new Promise<void>((done) => (release = done))
    await page.route(/\/_next\/static\/chunks\/app\/timeline\/page-[\w-]+\.js$/, async (route) => {
      await held
      await route.continue()
    })
    await page.goto('/timeline', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('[data-timeline]')).not.toHaveAttribute('data-js', '')
    // The era button shows the list of parts in the page.
    await page.locator('[data-phone-bar] button.tmBarEra').click()
    await expect(page.locator('#eras a').first()).toBeFocused()
    const show = page.locator('[data-show-button]')
    await show.click()
    await expect(page.locator('.tmDock')).toHaveAttribute('data-sheet', 'open')
    await expect(show).toHaveAttribute('aria-expanded', 'true')
    await page.locator('#show-storms').check()
    await expect(shownRows(page, 'storms').first()).toBeAttached()
    expect(await page.locator('[data-timeline]').getAttribute('data-js')).toBeNull()
    release()
    await expect(page.locator('[data-timeline]')).toHaveAttribute('data-js', '')
    // Hydrated: the same sheet, now a dialog that keeps the page inert, and the address follows.
    const sheet = page.getByRole('dialog', { name: 'Show more events', exact: true })
    await expect(sheet).toBeVisible()
    await expect(page).toHaveURL(/\/timeline\?show=storms$/)
    expect(await inert(page.locator('.tmEras'))).toBe(true)
    await sheet.getByRole('button', { name: 'Done' }).click()
    await expect(sheet).toHaveCount(0)
    await expect(show).toBeFocused()
    await expect(show).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('[inert]')).toHaveCount(0)
    await expect(shownRows(page, 'storms').first()).toBeAttached()
  })

  test('the legend opened again from its pill fits a short window and scrolls inside · desktop', async ({ page }) => {
    // Short enough that the legend outgrows it whether Neighbors' memories shows a checkbox (a dated
    // Resident Story is published) or the longer line that says why it has none.
    await open(page, { name: 'desktop', width: 1280, height: 520 })
    await page.mouse.wheel(0, 1600)
    await expect(page.locator('.tmDock')).toHaveAttribute('data-state', 'pill')
    await page.locator('.tmPill').click()
    const box = page.locator('.tmLegendBox')
    await expect(box).toBeVisible()
    const fit = await box.evaluate((el) => ({ bottom: el.getBoundingClientRect().bottom, height: innerHeight, scrolls: el.scrollHeight > el.clientHeight }))
    expect(fit.bottom).toBeLessThanOrEqual(fit.height)
    expect(fit.scrolls).toBe(true)
    const done = page.locator('.tmDock .tmDone')
    await done.scrollIntoViewIfNeeded()
    await expect(done).toBeInViewport()
    await done.click()
    await expect(page.locator('.tmDock')).toHaveAttribute('data-state', 'pill')
  })

  test('the current era is marked by more than its colour, in forced colours too', async ({ page }) => {
    const marks = (links: Locator) =>
      links.evaluateAll((all) =>
        all.map((a) => ({
          current: a.getAttribute('aria-current') === 'true',
          bar: getComputedStyle(a).borderLeftWidth,
          line: getComputedStyle(a.querySelector('.tmRailTitle')!).textDecorationLine,
        })),
      )
    const check = async (links: Locator, others: string) => {
      const found = await marks(links)
      expect(found.filter((f) => f.current)).toEqual([{ current: true, bar: '4px', line: 'underline' }])
      for (const f of found.filter((f) => !f.current)) expect(f).toEqual({ current: false, bar: others, line: 'none' })
    }
    await open(page, desktop)
    const rail = page.getByRole('navigation', { name: 'Parts of the timeline' })
    await rail.locator('a[data-era-link="filling"]').click()
    await expect(rail.locator('a[data-era-link="filling"]')).toHaveAttribute('aria-current', 'true')
    await check(rail.locator('a.tmPartLink'), '2px')
    await page.emulateMedia({ forcedColors: 'active' })
    await check(rail.locator('a.tmPartLink'), '2px')
    await page.emulateMedia({ forcedColors: 'none' })
    await page.setViewportSize({ width: phone.width, height: phone.height })
    await page.locator('[data-phone-bar] button.tmBarEra').click()
    await expect(eraSheet(page)).toBeVisible()
    await check(eraSheet(page).locator('a.tmPartLink'), '0px')
  })

  for (const width of [320, 360])
    test(`the phone bar shows its whole year and era at ${width} px`, async ({ page }) => {
      await open(page, { name: 'phone', width, height: 740 })
      const button = page.locator('[data-phone-bar] button.tmBarEra')
      for (const name of [/^3\. After the bust/, /^6\. Storms and rebuilding/]) {
        await button.click()
        await eraSheet(page).getByRole('link', { name }).click()
        await expect(button).toHaveText(/^Part \d: .+ · \d{4}$/)
        const fit = await page.locator('[data-phone-bar]').evaluate((bar) => {
          const words = bar.querySelector('.tmBarEra span')!
          return { whole: words.scrollWidth <= words.clientWidth + 1, height: bar.getBoundingClientRect().height }
        })
        expect(fit.whole).toBe(true)
        expect(fit.height).toBeLessThanOrEqual(56)
      }
    })

  for (const size of sizes)
    test(`the homepage's era photographs wait for their section, and a failed one says so · ${size.name}`, async ({ page }) => {
      const asked: string[] = []
      page.on('request', (r) => {
        if (r.resourceType() === 'image') asked.push(r.url())
      })
      await page.setViewportSize({ width: size.width, height: size.height })
      await pictures(page, 'failed')
      await page.goto('/')
      await ready(page)
      const section = page.locator('section.homeTimeline')
      const mats = section.locator('.homeTimelineMat')
      await expect(mats).toHaveCount(6)
      // Each tile's photograph, from the plain picture kept for readers without scripts.
      const files = await mats.evaluateAll((all) =>
        all.map((mat) => {
          const src = /src="([^"]+)"/.exec(mat.querySelector('noscript')?.textContent ?? '')?.[1] ?? ''
          return new URL(src.replace(/&amp;/g, '&'), location.href).href
        }),
      )
      expect(files.every((f) => /^https?:\/\/[^/]+\/./.test(f))).toBe(true)
      const far = await section.evaluate((el) => el.getBoundingClientRect().top > innerHeight + 400)
      expect(far, 'the section starts well below the first window').toBe(true)
      // While it waits, each mat stands for its photograph, so a screen reader reading ahead hears it.
      for (const mat of await mats.all()) {
        await expect(mat).toHaveAttribute('role', 'img')
        expect((await mat.getAttribute('aria-label'))?.length ?? 0).toBeGreaterThan(20)
      }
      await page.waitForTimeout(1000)
      expect(asked.filter((u) => files.includes(u)), 'nothing asked for before the section is near').toEqual([])
      await section.scrollIntoViewIfNeeded()
      for (const [i, mat] of (await mats.all()).entries()) {
        // Every outside picture fails here; the site's own file still loads.
        if (ours(new URL(files[i]))) await expect(mat.locator('img')).toHaveJSProperty('complete', true)
        else await expect(mat).toHaveText('Photograph unavailable here.')
        // The picture (or the note) has taken the mat's place, so it no longer stands in.
        await expect(mat).not.toHaveAttribute('role', 'img')
        const b = (await mat.boundingBox())!
        expect(Math.abs(b.width / b.height - 5 / 4)).toBeLessThan(0.02)
      }
      expect(new Set(asked.filter((u) => files.includes(u))).size).toBe(6)
      await expect(section.locator('.homeTimelineCredit').first()).toBeVisible()
      await noSideScroll(page, size.width)
    })
})

// After the third review: one test for each problem it found in how the page behaves.

/** Holds the timeline's own script until the returned function is called, so a reader can act first. */
async function holdTimelineScript(page: Page) {
  let release = () => {}
  const held = new Promise<void>((done) => (release = done))
  await page.route(/\/_next\/static\/chunks\/app\/timeline\/page-[\w-]+\.js$/, async (route) => {
    await held
    await route.continue()
  })
  return release
}

/** Chooses Timeline in the header's row of links, or in the phone menu. */
async function chooseTimeline(page: Page, size: Size) {
  if (size === phone) await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Timeline', exact: true }).click()
}

/** True when focus is in the legend's dock, or on nothing at all (it has left the page). */
const focusInDockOrNowhere = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement
    return !el || el === document.body || !!el.closest('.tmDock')
  })

test.describe('after the third review', () => {
  for (const size of sizes)
    test(`Back from another page to a search result's address brings the timeline back at the card · ${size.name}`, async ({ page }) => {
      await open(page, size)
      const results = await search(page, 'Helene')
      await results.locator('a[href="/timeline#2024-09-26-helene"]').click()
      const helene = card(page, '2024-09-26-helene')
      await expect(helene.locator('h3')).toBeFocused()
      await helene.locator('.tmLinks a', { hasText: 'On the map' }).click()
      await expect(page).toHaveURL(/\/explore\?year=2024$/)
      await expect(page.locator('[data-timeline]')).toHaveCount(0)
      await page.goBack()
      await expect(page).toHaveURL(/\/timeline#2024-09-26-helene$/)
      // The timeline itself, not the map left standing under the timeline's address.
      await expect(page.locator('[data-timeline]')).toBeVisible()
      await expect(helene).toBeInViewport()
      // Skip to content makes an entry of the same kind.
      await page.locator('a.skip').focus()
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(/\/timeline#main$/)
      await card(page, '1924-10-04-first-sale').locator('.tmLinks a', { hasText: 'Read the story' }).click()
      await expect(page).toHaveURL(/\/stories\/first-land-sale$/)
      await page.goBack()
      await expect(page).toHaveURL(/\/timeline#main$/)
      await expect(page.locator('[data-timeline]')).toBeVisible()
    })

  for (const size of sizes)
    test(`Timeline chosen in the header on the timeline starts again from the main events · ${size.name}`, async ({ page }) => {
      await open(page, size)
      await tick(page, ['storms'])
      await expect(page).toHaveURL(/\/timeline\?show=storms$/)
      await expect(shownRows(page, 'storms').first()).toBeVisible()
      await chooseTimeline(page, size)
      await expect(page).toHaveURL(/\/timeline$/)
      await expect(page.locator('[data-legend] input[name="show"]:checked')).toHaveCount(0)
      await expect(shownRows(page)).toHaveCount(0)
      if (size === desktop) await expect(page.locator('.tmPill')).toHaveText('Show more events')
      // A row the old address held open leaves with it.
      await open(page, size, '/timeline?show=storms#evt-0010')
      await expect(rowById(page, 'evt-0010')).toBeVisible()
      await chooseTimeline(page, size)
      await expect(page).toHaveURL(/\/timeline$/)
      await expect(rowById(page, 'evt-0010')).toBeHidden()
      await expect(shownRows(page)).toHaveCount(0)
    })

  test('a sheet opened before the page hydrates closes if the window has grown wide since · tablet', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 1366 })
    await pictures(page)
    const release = await holdTimelineScript(page)
    await page.goto('/timeline', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('[data-timeline]')).not.toHaveAttribute('data-js', '')
    const show = page.locator('[data-show-button]')
    const dock = page.locator('.tmDock')
    await show.click()
    await expect(dock).toHaveAttribute('data-sheet', 'open')
    // The tablet turns before the scripts arrive: wide, the legend is a panel, not a sheet.
    await page.setViewportSize({ width: 1366, height: 1024 })
    release()
    await expect(page.locator('[data-timeline]')).toHaveAttribute('data-js', '')
    for (const name of ['data-sheet', 'role', 'aria-modal', 'aria-labelledby'])
      await expect(dock, name).not.toHaveAttribute(name)
    await expect(show).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('[inert]')).toHaveCount(0)
    await expect(page.locator('[data-legend]')).toBeVisible()
    // The page behind answers again.
    await page.getByRole('navigation', { name: 'Parts of the timeline' }).locator('a[data-era-link="bust"]').click()
    await expect(page).toHaveURL(/\/timeline#era-bust$/)
  })

  for (const size of sizes)
    test(`Reset with an era's last row near the top keeps the next era's heading in view · ${size.name}`, async ({ page }) => {
      await open(page, size, '/timeline?show=' + kinds.join(','))
      await expect(shownRows(page).first()).toBeVisible()
      const last = await page.locator('[data-era="making"]').evaluate((era) => {
        const items = [...era.querySelectorAll('[data-card], [data-row]')].filter((el) => el.getClientRects().length > 0)
        const end = items[items.length - 1]
        return end.hasAttribute('data-row') ? end.id : null
      })
      expect(last, 'Making the islands ends with a row').not.toBeNull()
      // The row just below anything sticky; the next era's heading below it, above the reading line.
      await rowById(page, last!).evaluate((el) => {
        const stick = parseFloat(getComputedStyle(el).getPropertyValue('--tmStick'))
        scrollBy({ top: el.getBoundingClientRect().top - stick - 10, behavior: 'instant' })
      })
      const heading = page.locator('#era-bust-title')
      const was = await top(heading)
      expect(was).toBeLessThan(await readingLine(page))
      await showLegend(page)
      await page.locator('[data-legend] a[data-reset]').click()
      await expect(shownRows(page)).toHaveCount(0)
      // The heading stays where it was, with its dates and introduction, rather than the era's first
      // card taking the row's place and pushing them above the window.
      expect(Math.abs((await top(heading)) - was)).toBeLessThan(2)
      await expect(page.locator('#era-bust .tmEraSpan')).toBeInViewport()
      await expect(page.locator('#era-bust .tmEraIntro')).toBeInViewport()
      await closeLegend(page)
    })

  for (const size of sizes)
    test(`Forward to a search result's address puts the reader back where they were, not on the card · ${size.name}`, async ({ page }) => {
      await open(page, size)
      const results = await search(page, 'Helene')
      await results.locator('a[href="/timeline#2024-09-26-helene"]').click()
      const helene = card(page, '2024-09-26-helene')
      await expect(helene.locator('h3')).toBeFocused()
      // The reader reads on past the card.
      await page.evaluate(() => scrollBy({ top: 1500, behavior: 'instant' }))
      const left = await page.evaluate(() => Math.round(scrollY))
      // Chrome can record a scroll in the history entry up to a second late, so a Back taken sooner
      // can leave the entry with the card's position, and Forward then restores that, even on a page
      // with no script (6 of 20 times, measured; none of 10 after this pause). The reader rests.
      await page.waitForTimeout(1500)
      await page.goBack()
      await expect(page).toHaveURL(/\/timeline$/)
      await page.goForward()
      await expect(page).toHaveURL(/\/timeline#2024-09-26-helene$/)
      const at = () => page.evaluate(() => Math.round(scrollY))
      await expect.poll(at).toBe(left)
      // Long enough for a jump to the card to have happened, had there been one.
      await page.waitForTimeout(600)
      expect(await at()).toBe(left)
      expect(await top(helene)).toBeLessThan(-1000)
    })

  test('focus on the legend sheet itself goes to the first box when the window crosses 1100 px · tablet', async ({ page }) => {
    await open(page, { name: 'tablet', width: 1000, height: 800 })
    await page.locator('[data-show-button]').click()
    await expect(page.getByRole('dialog', { name: 'Show more events', exact: true })).toBeVisible()
    // A tap on the sheet's own words puts focus on the sheet.
    await page.locator('#tm-legend-title').click()
    await expect(page.locator('.tmDock')).toBeFocused()
    await page.setViewportSize({ width: 1280, height: 800 })
    await expect(page.locator('.tmDock')).toHaveAttribute('data-state', 'open')
    await expect(page.locator('#show-storms')).toBeFocused()
    await expect(page.locator('#show-storms')).toBeVisible()
  })

  for (const size of sizes)
    test(`a card's link followed just after Back on another page still lands on the card's title · ${size.name}`, async ({ page }) => {
      await open(page, size)
      await card(page, '1924-10-04-first-sale').locator('.tmLinks a', { hasText: 'Read the story' }).click()
      await expect(page).toHaveURL(/\/stories\/first-land-sale$/)
      await page.locator('footer a[href="/about"]').first().click()
      await expect(page).toHaveURL(/\/about$/)
      await page.goBack()
      await expect(page).toHaveURL(/\/stories\/first-land-sale$/)
      // At once, well inside the two seconds in which a page mounting where Back left it counts as
      // come back: this page mounts somewhere else.
      await page.locator('a.textlink', { hasText: 'On the island timeline' }).first().click()
      await expect(page).toHaveURL(/\/timeline#1924-10-04-first-sale$/)
      await expect(card(page, '1924-10-04-first-sale').locator('h3')).toBeFocused()
    })

  test('the sheet Show opens before the page hydrates keeps the page behind it inert, and gives it back · phone', async ({ page }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height })
    await pictures(page)
    const release = await holdTimelineScript(page)
    await page.goto('/timeline', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('[data-timeline]')).not.toHaveAttribute('data-js', '')
    const show = page.locator('[data-show-button]')
    const dock = page.locator('.tmDock')
    await show.click()
    await expect(dock).toHaveAttribute('aria-modal', 'true')
    for (const behind of ['header.header', '.tmHead', '[data-phone-bar]', '.tmEras', 'footer.siteFooter'])
      expect(await inert(page.locator(behind).first()), behind).toBe(true)
    expect(await inert(dock)).toBe(false)
    // Tab from Done never reaches a control under the sheet: it leaves the page, then comes back to
    // the sheet.
    await dock.locator('.tmDone').focus()
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab')
      expect(await focusInDockOrNowhere(page), 'Tab ' + (i + 1)).toBe(true)
    }
    await page.keyboard.press('Shift+Tab')
    expect(await focusInDockOrNowhere(page), 'Shift+Tab').toBe(true)
    // Closed, the stand-in gives back what it made inert, and Show takes focus.
    await page.keyboard.press('Escape')
    await expect(dock).not.toHaveAttribute('data-sheet')
    await expect(page.locator('[inert]')).toHaveCount(0)
    await expect(show).toBeFocused()
    // Opened again and then hydrated: LegendDock takes over the sheet and the page behind it.
    await show.click()
    await expect(page.locator('[data-tm-inert]').first()).toBeAttached()
    release()
    await expect(page.locator('[data-timeline]')).toHaveAttribute('data-js', '')
    const sheet = page.getByRole('dialog', { name: 'Show more events', exact: true })
    await expect(sheet).toBeVisible()
    await expect(page.locator('[data-tm-inert]')).toHaveCount(0)
    expect(await inert(page.locator('.tmEras'))).toBe(true)
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    await expect(page.locator('[inert]')).toHaveCount(0)
    await expect(show).toBeFocused()
  })

  for (const size of sizes)
    test(`a row photograph's link shows its focus ring around the photograph · ${size.name}`, async ({ page }) => {
      await open(page, size, '/timeline?show=maps,village,landmarks')
      const rows = page.locator('[data-row]:has(a[data-photo-open])')
      expect(await rows.count()).toBe(3)
      for (const row of await rows.all()) {
        await row.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
        const link = row.locator('a[data-photo-open]')
        await expect(link.locator('img')).toHaveJSProperty('complete', true)
        await row.locator('a[data-row-link]').focus()
        await page.keyboard.press('Tab')
        await expect(link).toBeFocused()
        expect(await link.evaluate((el) => el.matches(':focus-visible'))).toBe(true)
        // The box clips what spills out of it, so it draws the ring, in the site's colour, outside
        // itself.
        const ring = await row.locator('.tmThumb').evaluate((box) => {
          const cs = getComputedStyle(box)
          return [cs.outlineStyle, cs.outlineWidth, cs.outlineColor, cs.outlineOffset].join(' ')
        })
        expect(ring).toBe('solid 3px rgb(203, 98, 57) 4px')
        // And the ring shows: the strip just above the photograph changes when focus leaves.
        const b = (await row.locator('.tmThumb').boundingBox())!
        const strip = { x: b.x - 10, y: b.y - 9, width: b.width + 20, height: 7 }
        const focused = await page.screenshot({ clip: strip })
        await link.evaluate((el) => el.blur())
        expect(focused.equals(await page.screenshot({ clip: strip }))).toBe(false)
      }
    })
})

// ------------------------------------------------------------------------------------------------
// Neighbors' memories, against the disposable Resident Stories fixture on the local test server.
// Stories are written and approved through the fixture's own API (no editor screens), and taken
// down again at the end. Another spec may leave a story of its own published, so these look for
// their stories by title and never count the rows.

async function call(page: Page, method: 'POST' | 'PUT', path: string, data: unknown) {
  const origin = new URL(page.url()).origin
  const r = await page.request.fetch('/api/resident-stories' + path, { method, data, headers: { origin } })
  expect(r.ok(), method + ' ' + path + ' ' + r.status() + ' ' + (await r.text())).toBe(true)
  return r.status() === 204 ? null : r.json()
}

/** Signs in without the form: in fixture mode the sign-in answer carries the emailed link. */
async function signIn(page: Page, first: string, last: string, email: string) {
  await page.goto('/stories/residents')
  const origin = new URL(page.url()).origin
  const data = { email, mode: 'create', first_name: first, last_name: last, next: '/account/stories' }
  let r = await page.request.post('/api/resident-stories/auth/sign-in', { data, headers: { origin } })
  // Sign-in allows six a minute; the Resident Stories specs before this one use several.
  if (r.status() === 429) {
    await page.waitForTimeout(61000)
    r = await page.request.post('/api/resident-stories/auth/sign-in', { data, headers: { origin } })
  }
  expect(r.status(), await r.text()).toBe(200)
  const { fixture } = (await r.json()) as { fixture: { link: string; code: string } }
  await page.goto(fixture.link)
  await page.waitForURL((u) => u.pathname === '/account/stories')
}

const storyDoc = (lead: string) => ({
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text:
            lead +
            ' This is a test story written by the browser tests. It has enough words to be sent for review, and it ' +
            'says nothing about any real person. The words are here only to check where a published story appears.',
        },
      ],
    },
  ],
})

/** Writes and sends one story. No `date` means "Date not known". */
async function send(page: Page, title: string, date?: Record<string, unknown>) {
  const { id } = (await call(page, 'POST', '/stories', {})) as { id: string }
  await call(page, 'PUT', '/stories/' + id, { title, body_doc: storyDoc('We flew kites from the seawall.'), ...(date ? { date } : {}) })
  await call(page, 'POST', '/stories/' + id + '/submit', { consent: true, consent_version: CONSENT_VERSION })
  return id
}

/** Static pages keep their story data until the cache is refreshed: refresh it, then reload until fresh. */
async function freshPage(page: Page, url: string, check: () => Promise<void>) {
  expect((await page.request.post('/api/resident-stories/fixture-storage?refresh=1')).status()).toBe(204)
  await expect(async () => {
    await page.goto(url)
    await check()
  }).toPass({ timeout: 30000, intervals: [500, 1000, 2000] })
}

test.describe("Neighbors' memories", () => {
  test.skip(!!process.env.TEST_URL, 'Requires the disposable, test-only Resident Stories fixture.')
  test.describe.configure({ mode: 'serial', timeout: 150000 })

  const DATED = 'Test story: kites over the seawall'
  const UNDATED = 'Test story: a morning with no date'
  const PENDING = 'Test story: still waiting for review'
  const ids: Record<string, string> = {}
  const published: string[] = []
  let slug = ''
  // The editor's session, kept so the clean-up signs in no more (sign-in is rate limited).
  let editorState: Awaited<ReturnType<BrowserContext['storageState']>> | undefined

  test('a writer sends three stories and an editor publishes two of them', async ({ browser }) => {
    const writer = await (await browser.newContext()).newPage()
    await signIn(writer, 'Tessa', 'Timeline', 'timeline-writer@example.test')
    ids.dated = await send(writer, DATED, { precision: 'approximate', year: 1962 })
    ids.undated = await send(writer, UNDATED)
    ids.pending = await send(writer, PENDING, { precision: 'year', year: 1970 })
    const editor = await (await browser.newContext()).newPage()
    // editor@example.test is an admin through RESIDENT_STORIES_FIXTURE_ADMINS (playwright.config.ts).
    await signIn(editor, 'Eddie', 'Editor', 'editor@example.test')
    editorState = await editor.context().storageState()
    slug = ((await call(editor, 'POST', '/admin/stories/' + ids.dated, { action: 'approve' })) as { slug: string }).slug
    published.push(ids.dated)
    await call(editor, 'POST', '/admin/stories/' + ids.undated, { action: 'approve' })
    published.push(ids.undated)
    expect(slug).toMatch(/^test-story-kites-over-the-seawall-[0-9a-f]+$/)
    await writer.context().close()
    await editor.context().close()
  })

  for (const size of sizes)
    test(`a published dated story is a memory row at its date, and undated or unpublished ones never show · ${size.name}`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height })
      await pictures(page)
      const row = page.locator(`[data-row][data-story-slug="${slug}"]`)
      await freshPage(page, '/timeline', async () => {
        await expect(row).toBeAttached({ timeout: 2000 })
      })
      await ready(page)
      await expect(row).toBeHidden()
      await expect(page.locator('label[for="show-memories"] [data-count]')).toHaveText(/^[1-9]\d*$/)
      await tick(page, ['memories'])
      await expect(page).toHaveURL(/\/timeline\?show=memories$/)
      await expect(row).toBeVisible()
      await expect(row).toHaveAttribute('id', 'memory-' + slug)
      await expect(row).toHaveAttribute('data-category', 'memories')
      await expect(row.locator('.tmRowKind')).toHaveText("Neighbors' memories")
      // The story's own date label, at its start date: About 1962 sits in Postwar building, after 1957.
      await expect(row.locator('time')).toHaveText('About 1962')
      await expect(row.locator('time')).toHaveAttribute('datetime', '1962-01-01')
      await expect(row).toHaveAttribute('data-evidence', 'Recollection')
      await expect(row.locator('.tmRowBy')).toHaveText('By Tessa T.')
      await expect(page.locator('#era-filling').locator(`[data-story-slug="${slug}"]`)).toHaveCount(1)
      expect(
        await row.evaluate((el) => {
          const before = document.querySelector('[data-card="1957-03-23-island-fills-in"]')!
          return !!(before.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)
        }),
      ).toBe(true)
      await expect(page.locator('#main').getByText(UNDATED)).toHaveCount(0)
      await expect(page.locator('#main').getByText(PENDING)).toHaveCount(0)
      const link = row.getByRole('link', { name: DATED, exact: true })
      await expect(link).toHaveAttribute('href', '/stories/residents/' + slug)
      await link.click()
      await expect(page).toHaveURL(new RegExp('/stories/residents/' + slug + '$'))
      await expect(page.getByRole('heading', { level: 1, name: DATED })).toBeVisible()
    })

  // Runs even when a test above failed: the stories leave the site, so the specs after this one see
  // it as it was.
  test.afterAll(async ({ browser }) => {
    if (!editorState) return
    const context = await browser.newContext({ storageState: editorState })
    const editor = await context.newPage()
    await editor.goto('/stories/residents')
    for (const id of published) await call(editor, 'POST', '/admin/stories/' + id, { action: 'unpublish', note: 'Test cleanup.' })
    if (ids.pending) await call(editor, 'POST', '/admin/stories/' + ids.pending, { action: 'decline', note: 'Test cleanup.' })
    await freshPage(editor, '/timeline', async () => {
      await expect(editor.locator('#main').getByText(DATED)).toHaveCount(0, { timeout: 2000 })
    })
    await context.close()
  })
})
