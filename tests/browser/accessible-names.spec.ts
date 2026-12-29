import { test, expect, type Locator, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// Label in Name (WCAG 2.5.3, level A): the words a link or a button shows are in the name it gives to assistive
// technology, so that someone who says the words they see to voice control reaches it. The audit of December 28,
// 2026 found the rule broken on 15 page loads (axe-core's label-content-name-mismatch).
//
// Most of them break only when an outside picture does not load. The words that stand in for the picture are then
// shown inside a link or a button whose aria-label left them out. So each page is read twice: with every outside
// picture refused, as on a machine that cannot reach the libraries, and with every one answered.
//
// The audit's sweep opens no drawer, so it missed three more of the same kind, which the second half of this file
// holds: the numbered source links, the buttons of a photo collection and the handle of a sheet on a phone.

const sizes = [
  ['desktop', { width: 1440, height: 900 }],
  ['phone', { width: 390, height: 844 }],
] as const
const states = ['refused', 'answered'] as const
type Pictures = (typeof states)[number]
type Size = (typeof sizes)[number][0]
type Look = (page: Page, pictures: Pictures, size: Size) => Promise<void>

const drawing =
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#d8c9a3"/></svg>'
/** What a print from a library shows when it does not load (components/print.tsx). */
const noPreview = 'Preview unavailable · See the library record'
/** What a photograph from a story series shows when it does not load. */
const notHere = 'Photograph unavailable here. Open it at its archive.'
const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const oneLine = (text: string | null) => (text ?? '').replace(/\s+/g, ' ').trim()

/** Nothing leaves the test server. An outside picture is refused or answered with a drawing, the rest is refused. */
async function outside(page: Page, baseURL: string, pictures: Pictures) {
  const home = new URL(baseURL).origin
  await page.route(
    (url) => url.origin !== home,
    (route) =>
      pictures === 'answered' && route.request().resourceType() === 'image'
        ? route.fulfill({ contentType: 'image/svg+xml', body: drawing })
        : route.abort(),
  )
}
/**
 * Scrolls the whole page past the window and back, so that every picture that waits until it is near the screen has
 * been asked for, then gives the page a moment to show what came of it.
 */
async function seeAll(page: Page) {
  await page.evaluate(async () => {
    const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
    const step = Math.max(300, innerHeight * 0.8)
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      scrollTo({ top: y, behavior: 'instant' })
      await wait(100)
    }
    scrollTo({ top: 0, behavior: 'instant' })
    await wait(400)
  })
}
/**
 * The links and buttons whose name, by axe-core's reading, does not hold the words they show: on the whole page, or
 * on all of it but one part that is named and accounted for where it is left out.
 */
async function mismatches(page: Page, except?: string) {
  const scan = new AxeBuilder({ page }).withRules(['label-content-name-mismatch'])
  const { violations } = await (except ? scan.exclude(except) : scan).analyze()
  return violations.flatMap((v) => v.nodes.map((n) => n.target.join(' ')))
}

/** The Coliseum's pin on the home page shows its name and its years. Both begin its name. */
const heroPins: Look = async (page, _pictures, size) => {
  // The picture on a phone has room for three pins, and the Coliseum is not one of them.
  if (size === 'phone') return
  const pin = page.locator('[data-hero-pin]').filter({ hasText: 'Coliseum' })
  const shown = oneLine(await pin.innerText())
  expect(shown).toMatch(/^Coliseum · \d{4}/)
  await expect(pin).toHaveAccessibleName(shown + ', lost landmark: open its story')
}
/** A photograph on About or in a story: a link to its record, around a print from the library. */
const recordLink: Look = async (page, pictures) => {
  const link = page.locator('figure .photo a[href^="/archive/"]').first()
  await link.scrollIntoViewIfNeeded()
  if (pictures === 'refused') {
    await expect(link).toContainText(noPreview)
    await expect(link).toHaveAccessibleName(
      new RegExp('^View photograph · \\S.+ ' + literal(noPreview) + '$'),
    )
  } else {
    await expect(link.locator('img')).toBeVisible()
    const alt = oneLine(await link.locator('img').getAttribute('alt'))
    expect(alt).not.toBe('')
    await expect(link).toHaveAccessibleName('View photograph · ' + alt)
  }
}
/** A photograph from a story series, which links to its own archive. */
const seriesLink: Look = async (page, pictures) => {
  const link = page.locator('figure.storyFigure .photo a[target="_blank"]').first()
  await link.scrollIntoViewIfNeeded()
  if (pictures === 'refused') {
    await expect(link).toContainText(notHere)
    await expect(link).toHaveAccessibleName(
      new RegExp('^View photograph · \\S.+ · ' + literal(notHere) + '$'),
    )
  } else {
    await expect(link.locator('img')).toBeVisible()
    await expect(link).toHaveAccessibleName(/^View photograph · \S/)
    await expect(link).not.toHaveAccessibleName(/unavailable/)
  }
}
/** A picture in a series on the overview of the stories. */
const seriesPicture: Look = async (page, pictures) => {
  const link = page.locator('.seriesPicture').first()
  await link.scrollIntoViewIfNeeded()
  if (pictures === 'refused') {
    await expect(link).toContainText(notHere)
    await expect(link).toHaveAccessibleName(
      new RegExp('^Open photograph: \\S.+ · ' + literal(notHere) + '$'),
    )
  } else {
    await expect(link.locator('img')).toBeVisible()
    await expect(link).toHaveAccessibleName(/^Open photograph: \S/)
    await expect(link).not.toHaveAccessibleName(/unavailable/)
  }
}
/** The button that enlarges the photograph on its record page. */
const enlarge: Look = async (page, pictures) => {
  const button = page.locator('.enlarge')
  // The name other tests find it by still does.
  await expect(page.getByRole('button', { name: 'Enlarge photograph' })).toBeVisible()
  if (pictures === 'refused') {
    await expect(button).toContainText(noPreview)
    await expect(button).toHaveAccessibleName(
      new RegExp('^Enlarge photograph \\S.+ ' + literal(noPreview) + '$'),
    )
    // The words are set as words, across the button. The rule for the round mark in its corner once took them too,
    // and drew them inside a circle 42 px wide.
    const words = (await button.locator('.offlinePrint').boundingBox())!
    expect(words.width).toBeGreaterThan(200)
  } else {
    await expect(button.locator('img')).toBeVisible()
    const alt = oneLine(await button.locator('img').getAttribute('alt'))
    await expect(button).toHaveAccessibleName('Enlarge photograph ' + alt)
  }
}
/** A piece of the branding exhibit. Without its picture it is a plate of words: kind, title, date and why. */
const pieces: Look = async (page, pictures) => {
  const link = page.locator('.pieceLink').first()
  await link.scrollIntoViewIfNeeded()
  if (pictures === 'refused') {
    await expect(link.locator('.brandPlate')).toBeVisible()
    const plate = oneLine(await link.locator('.brandPlate').innerText())
    expect(plate).toMatch(/preview unavailable · see the original record$/i)
    // Every word of the plate, in the order it is shown. The plate is set in capitals by its style alone.
    await expect(link).toHaveAccessibleName(new RegExp('^Open ' + literal(plate) + '$', 'i'))
  } else {
    await expect(link.locator('img')).toBeVisible()
    const alt = oneLine(await link.locator('img').getAttribute('alt'))
    await expect(link).toHaveAccessibleName('Open ' + alt)
  }
}
/** The buttons on a Village business card that open the gallery: a photograph with its date, or a plate of words. */
const galleryOpeners: Look = async (page, pictures, size) => {
  // On a phone the cards are in the Places sheet, under the map.
  if (size === 'phone')
    await page
      .getByRole('navigation', { name: 'Map sheets' })
      .getByRole('button', { name: 'Places' })
      .click()
  const plate = page
    .locator('.mediaOpen')
    .filter({ has: page.locator('.thumbPlate') })
    .first()
  await plate.scrollIntoViewIfNeeded()
  const words = oneLine(await plate.locator('.thumbPlate').innerText())
  const date = oneLine(await plate.locator('.photoDate').innerText())
  expect(words).not.toBe('')
  expect(date).not.toBe('')
  // What it does, the words on the plate, the date on it, and then the caption that it has no room to show.
  await expect(plate).toHaveAccessibleName(
    new RegExp('^Open in the gallery · ' + literal(words) + ' ' + literal(date) + ' · \\S', 'i'),
  )
  const photo = page
    .locator('.mediaOpen')
    .filter({ hasNot: page.locator('.thumbPlate') })
    .first()
  await photo.scrollIntoViewIfNeeded()
  const taken = oneLine(await photo.locator('.photoDate').innerText())
  if (pictures === 'refused') {
    await expect(photo).toContainText(noPreview)
    await expect(photo).toHaveAccessibleName(
      new RegExp('^Open in the gallery · \\S.+ ' + literal(noPreview) + ' ' + literal(taken) + '$'),
    )
  } else {
    await expect(photo.locator('img')).toBeVisible()
    const alt = oneLine(await photo.locator('img').getAttribute('alt'))
    await expect(photo).toHaveAccessibleName('Open in the gallery · ' + alt + ' ' + taken)
  }
}
/** The street table on Values: its headings sort it, and on a phone they are shortened. */
const streetTable: Look = async (page, _pictures, size) => {
  const board = page.locator('.leaderboard')
  const heads =
    size === 'phone'
      ? ['Median', '$/sq ft', 'Land', 'Water']
      : ['Homes', 'Median value', '$/sq ft', 'Land share', 'Waterfront']
  await board.scrollIntoViewIfNeeded()
  // Each is named by the heading that is shown. "Sort by waterfront" named a button that showed "Water".
  for (const head of heads)
    await expect(board.getByRole('button', { name: 'Sort by ' + head, exact: true })).toBeVisible()
  const last = board.getByRole('button', { name: 'Sort by ' + heads.at(-1), exact: true })
  await last.click()
  await expect(board.locator('thead th').last()).toHaveAttribute('aria-sort', 'descending')
  // The chip over the map that names the street it highlights.
  await board
    .getByRole('button', { name: /^Show .+ on the map$/ })
    .first()
    .click()
  const chip = page.locator('.streetChip')
  await expect(chip).toBeVisible()
  await expect(chip).toHaveAccessibleName(/^Stop highlighting \S.+ · \d+ homes$/)
}

const pages: { path: string; what: string; look: Look }[] = [
  { path: '/', what: 'the pins on the picture of the island', look: heroPins },
  { path: '/about', what: 'a photograph that links to its record', look: recordLink },
  {
    path: '/stories/disappearance-of-d-p-davis',
    what: 'a photograph that links to its record',
    look: recordLink,
  },
  {
    path: '/stories/tampa-general-in-a-hurricane',
    what: 'a photograph from a story series',
    look: seriesLink,
  },
  { path: '/stories/island', what: 'the pictures of a series', look: seriesPicture },
  { path: '/archive/5592', what: 'the button that enlarges the photograph', look: enlarge },
  { path: '/branding', what: 'the pieces of the exhibit', look: pieces },
  { path: '/village', what: 'the buttons that open the gallery', look: galleryOpeners },
  { path: '/values', what: 'the headings that sort the street table', look: streetTable },
]

for (const { path, what, look } of pages)
  for (const pictures of states)
    for (const [name, size] of sizes)
      test(`what is shown is in the name · ${path} · ${what} · pictures ${pictures} · ${name}`, async ({
        page,
        baseURL,
      }) => {
        await outside(page, baseURL!, pictures)
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.setViewportSize(size)
        await page.goto(path)
        await seeAll(page)
        await look(page, pictures, name)
        expect(await mismatches(page)).toEqual([])
      })

test('a row of the photographs over time names its picture and the date it does not show', async ({
  page,
  baseURL,
}) => {
  await outside(page, baseURL!, 'answered')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/village?building=bld-0005')
  const photos = page.locator('.villagePhotos')
  await photos.scrollIntoViewIfNeeded()
  const row = photos
    .locator('.mediaRow')
    .filter({ has: page.locator('.mediaOpen img') })
    .first()
  if (!(await row.isVisible())) await photos.locator('summary, button').first().click()
  await row.scrollIntoViewIfNeeded()
  const open = row.locator('.mediaOpen')
  // The row prints the date beside the button, not on it, so the button's name ends with it.
  await expect(open.locator('.photoDate')).toHaveCount(0)
  const alt = oneLine(await open.locator('img').getAttribute('alt'))
  await expect(open).toHaveAccessibleName(
    new RegExp('^Open in the gallery · ' + literal(alt) + ' · \\S'),
  )
  // The whole page. This scan once kept to the photographs, because the numbered source links of the same drawer
  // showed "15–17" and were named "Sources 15 to 17". They are named by what they show now.
  expect(await mismatches(page)).toEqual([])
})

test('the unseen words of a name stay inside their button and do not widen the page', async ({
  page,
  baseURL,
}) => {
  // On the narrowest phone the street table scrolls inside its own box. The unseen "Sort by" of its last heading was
  // placed against the page, past the edge of that box, and the whole page scrolled sideways by 4 px.
  await outside(page, baseURL!, 'refused')
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('/values')
  await page.locator('.leaderboard').scrollIntoViewIfNeeded()
  await expect(page.getByRole('button', { name: 'Sort by Water', exact: true })).toBeVisible()
  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(sideways).toBe(0)
})

// The drawers: a record of the Village, of a place or an event on the map, and a landmark's story. Each has numbered
// source links in its text, and a photo collection at its head: one large photograph, a row of previews and, on the
// last preview, the count of the photographs that are not previewed.

/** What the large photograph of a collection shows when it did not load (components/gallery/collection.tsx). */
const leadMissing = 'Photograph unavailable here The description and archive record are below'

/** The words a control shows: its text, without the words that are placed out of sight for its name alone. */
async function shownWords(control: Locator) {
  const text = await control.evaluate((node) => {
    const texts: string[] = []
    const walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
    for (let at = walk.nextNode(); at; at = walk.nextNode())
      if (!at.parentElement!.closest('.srOnly')) texts.push(at.textContent ?? '')
    return texts.join(' ')
  })
  return text.match(/[\p{L}\p{N}]+/gu) ?? []
}
/** A name that holds those words, each one whole and in the order they are shown, whatever else it says. */
const holding = (words: string[]) =>
  new RegExp(
    '(?<![\\p{L}\\p{N}])' + words.map(literal).join('[^\\p{L}\\p{N}]+') + '(?![\\p{L}\\p{N}])',
    'u',
  )

const drawers: {
  what: string
  path: string
  /** The pin on the home page that opens it. */
  pin?: string
  drawer: string
  /** On a phone it is a sheet over the lower part of the map, with a handle that draws it up. */
  sheet: boolean
  /** It has more photographs than it previews, so its last preview carries a count. */
  counted: boolean
  /** A part of the page that the scan leaves out. */
  except?: string
}[] = [
  {
    what: 'a building of the Village',
    path: '/village?building=bld-0005',
    drawer: '.recordDrawer[data-building="bld-0005"]',
    sheet: false,
    counted: true,
  },
  {
    what: 'a record with a collection',
    path: '/explore?place=f-4c-phantom-crash-1966&year=1966',
    drawer: '.recordDrawer[data-event="f-4c-phantom-crash-1966"]',
    sheet: true,
    counted: false,
    // The marks of the year ruler under the map are another matter, and are not in the drawer. A marked year that
    // follows a marked year shows its last two figures, "82", and is named by the year, "1982". With the ruler at
    // 1966 that mark is on screen at a desk. It is noted in PROGRESS.md and left to its own change.
    except: '.rulerMarks',
  },
  {
    what: 'a landmark with a collection',
    path: '/explore?landmark=davis-island-yacht-club',
    drawer: '[data-landmark-drawer="davis-island-yacht-club"]',
    sheet: true,
    counted: true,
    except: '.rulerMarks',
  },
  {
    what: 'a landmark opened from the home page',
    path: '/',
    pin: 'roy-jenkins-pool',
    drawer: '[data-landmark-drawer="roy-jenkins-pool"]',
    sheet: true,
    counted: true,
  },
]

for (const { what, path, pin, drawer: selector, sheet, counted, except } of drawers)
  for (const pictures of states)
    for (const [name, size] of sizes)
      test(`what is shown is in the name · the drawer of ${what} · pictures ${pictures} · ${name}`, async ({
        page,
        baseURL,
      }) => {
        await outside(page, baseURL!, pictures)
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.setViewportSize(size)
        await page.goto(path)
        if (pin) await page.locator(`[data-hero-pin="${pin}"]`).click()
        const drawer = page.locator(selector)
        const set = drawer.locator('.pcSet')
        await expect(set).toBeVisible()

        // The handle of a sheet shows one word. Down, "More", which "Show more of the record" holds. Drawn up, "Map",
        // which "Show less of the record" did not.
        const handle = drawer.locator('.lmHandle')
        if (sheet && name === 'phone') {
          await expect(handle).toHaveText('More')
          await expect(handle).toHaveAccessibleName('Show more of the record')
          await handle.click()
          await expect(handle).toHaveText('Map')
          await expect(handle).toHaveAccessibleName('Map: show less of the record')
        } else await expect(handle).toBeHidden()

        // Every photograph of the set has been asked for, and has come or has not.
        const buttons = set.locator('[data-photo-open]')
        const previews = set.locator('.pcPreviews [data-photo-open]')
        await previews.last().scrollIntoViewIfNeeded()
        const panels = set.locator('.pcMissing')
        if (pictures === 'refused') await expect(panels).toHaveCount(await buttons.count())
        else {
          await expect
            .poll(() =>
              set
                .locator('img')
                .evaluateAll((all) =>
                  all.every(
                    (i) =>
                      (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0,
                  ),
                ),
            )
            .toBe(true)
          await expect(panels).toHaveCount(0)
        }

        // No button of the set takes an aria-label, which would name it without the words it shows. Whatever one
        // shows, a panel's words or a count, is in its name, whole and in order.
        for (const button of await buttons.all()) {
          expect(await button.getAttribute('aria-label')).toBeNull()
          const words = await shownWords(button)
          if (pictures === 'refused') expect(words.length).toBeGreaterThan(0)
          if (words.length) await expect(button).toHaveAccessibleName(holding(words))
        }

        // The large photograph: its place in the set, then its caption and date as they are printed under it, then
        // the words of the panel that stands in for it.
        const count = Number(await set.getAttribute('data-photo-count'))
        const opens = '^Open photograph \\d+ of ' + count + ': '
        const caption = oneLine(await set.locator('.pcLead .pcCaption').innerText())
        const taken = oneLine(
          await set.locator('.pcLead .pcDate').evaluate((date) => date.firstChild!.textContent),
        )
        await expect(set.locator('.pcLeadButton')).toHaveAccessibleName(
          new RegExp(
            opens +
              literal(caption) +
              ', ' +
              literal(taken) +
              (pictures === 'refused' ? ' · ' + literal(leadMissing) : '') +
              '$',
          ),
        )

        // The previews: each with the date printed under it. A panel shows the year alone, so its name says first
        // what the large panel shows. The last carries the count of the photographs that are not previewed.
        const shown = await previews.count()
        const more = count - 1 - shown
        expect(more > 0).toBe(counted)
        for (let n = 0; n < shown; n++) {
          const button = previews.nth(n)
          const date = oneLine(
            await button.locator('xpath=..').locator('.pcPreviewDate').innerText(),
          )
          const last = more > 0 && n === shown - 1
          await expect(button.locator('.pcMore')).toHaveCount(last ? 1 : 0)
          await expect(button).toHaveAccessibleName(
            new RegExp(
              opens +
                '\\S.*, ' +
                literal(date) +
                (pictures === 'refused'
                  ? ' · Photograph unavailable here · ' +
                    (date.match(/\d{4}/)?.[0] ?? literal(date))
                  : '') +
                (last ? ' · \\+' + more + ' more photographs' : '') +
                '$',
            ),
          )
        }

        // The numbered source links: one number is "Source 5", and a range is named as it is written, "Sources
        // 15–17". It was named "Sources 15 to 17", which is not what the link shows. A note in a folded part of the
        // record has no name until that part is opened, so every link's label is read, and the name of each one
        // that is on show.
        const notes = drawer.locator('.rdCite a')
        const figures = (await notes.allTextContents()).map(oneLine)
        let ranges = 0
        for (const [n, figure] of figures.entries()) {
          const range = /^\d+–\d+$/.test(figure)
          const named = (range ? 'Sources ' : 'Source ') + figure
          await expect(notes.nth(n)).toHaveAttribute('aria-label', named)
          if (!(await notes.nth(n).isVisible())) continue
          await expect(notes.nth(n)).toHaveAccessibleName(named)
          if (range) ranges++
        }
        expect(ranges).toBeGreaterThan(0)

        expect(await mismatches(page, except)).toEqual([])
      })
