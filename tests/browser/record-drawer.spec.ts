import { test, expect, type Page } from '@playwright/test'

// The shared record drawer on the records the redesign was checked against: the 1966 F-4C crash,
// Bank OZK at 202 E Davis Blvd, a D. P. Davis house, a lost landmark, a record with no photograph, a
// record whose photographs are held elsewhere, and a record with many sources. Archive pictures are
// stand-ins here, so every photograph loads and the tests do not depend on outside hosts.
const archives =
  /digitalcollections\.hcplc\.org|wikimedia\.org|digitalcommons\.usf\.edu|mktgcdn\.com|thatssotampa\.com/
const standIns = (page: Page) =>
  page.route(archives, (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><rect width="900" height="600" fill="#9ab"/></svg>',
    }),
  )

test('the F-4C crash: photographs lead, a note opens its source, and the full record keeps the map', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await standIns(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?place=f-4c-phantom-crash-1966&year=1966')
  const drawer = page.locator('.recordDrawer[data-event="f-4c-phantom-crash-1966"]')
  await expect(drawer.locator('.lmKind')).toHaveText('Historical event')
  await expect(drawer.getByRole('heading', { level: 2 })).toHaveText(
    'F-4C Phantom II crash on Davis Islands',
  )
  await expect(drawer.locator('.rdMeta')).toContainText('May 26, 1966')
  await expect(drawer.locator('.rdMeta')).toContainText('695 Geneva Place')
  // The three Gandy photographs lead, the overview follows, and Old Tampa Photos' copy is a link.
  await expect(drawer.locator('[data-photo-count="3"]')).toBeVisible()
  const order = await drawer.evaluate((d) =>
    ['.pcSet', '.rdOverview', '[data-external="otp-21"]', '.rdSources'].map(
      (s) => d.querySelector(s)!.getBoundingClientRect().top,
    ),
  )
  expect(order).toEqual([...order].sort((a, b) => a - b))
  await expect(drawer.locator('.rdExternal img')).toHaveCount(0)
  await expect(drawer.getByText('What the record shows')).toHaveCount(0)
  // A note number opens the sources at its note, and Back to the text returns to it.
  const sources = drawer.locator('.rdSources')
  await expect(sources).not.toHaveAttribute('open')
  const cite = drawer.locator('.rdOverview .rdCite a').first()
  await cite.click()
  await expect(sources).toHaveAttribute('open')
  const note = sources.locator('li.active')
  await expect(note).toBeFocused()
  await expect(note.locator('a').first()).toHaveAttribute('href', /^https:/)
  await note.getByRole('button', { name: 'Back to the text' }).click()
  await expect(cite).toBeFocused()
  // The gallery: N of M, arrows, the strip, Esc; the record and the address are as they were.
  const address = page.url()
  await drawer.locator('[data-photo-all]').click()
  const viewer = page.getByRole('dialog', { name: /Photographs of F-4C Phantom II crash/ })
  await expect(viewer.locator('.lightboxCount')).toHaveText('1 of 3')
  await page.keyboard.press('ArrowRight')
  await expect(viewer.locator('.lightboxCount')).toHaveText('2 of 3')
  await expect(viewer.locator('.pvCredit')).toContainText('Gandy Collection')
  await expect(viewer.locator('.pvCredit')).toContainText('CC BY-NC 3.0')
  await viewer.locator('[data-strip="ast-11034"]').click()
  await expect(viewer.locator('.lightboxCount')).toHaveText('3 of 3')
  await expect(viewer.locator('[data-strip="ast-11034"]')).toHaveAttribute('aria-current', 'true')
  await page.keyboard.press('Escape')
  await expect(viewer).toHaveCount(0)
  await expect(drawer).toBeVisible()
  expect(page.url()).toBe(address)
  await expect(drawer.locator('[data-photo-all]')).toBeFocused()
  // View full record: the whole window, in the address and the history; the disputed accounts.
  await drawer.getByRole('button', { name: 'View full record' }).click()
  await expect(page).toHaveURL(/view=full/)
  await expect(drawer).toHaveAttribute('data-view', 'full')
  await expect(drawer.getByRole('heading', { level: 2 })).toBeFocused()
  await expect
    .poll(async () => Math.round((await page.locator('.legend').boundingBox())!.width))
    .toBe(1440)
  await expect(drawer.locator('[data-conflict-id="cfl-1101"]')).toBeVisible()
  await expect(drawer.getByRole('button', { name: 'Back to map' })).toBeVisible()
  // The browser's Back closes it, with the year and the selection kept.
  await page.goBack()
  await expect(page).not.toHaveURL(/view=full/)
  expect(page.url()).toBe(address)
  await expect(drawer).toHaveAttribute('data-view', 'side')
  await expect(drawer.getByRole('heading', { level: 2 })).toHaveText(
    'F-4C Phantom II crash on Davis Islands',
  )
  // Forward opens it again; Back to map closes it without adding to the history.
  await page.goForward()
  await expect(drawer).toHaveAttribute('data-view', 'full')
  await drawer.getByRole('button', { name: 'Back to map' }).click()
  await expect(drawer).toHaveAttribute('data-view', 'side')
  expect(page.url()).toBe(address)
  expect(errors).toEqual([])
})

test('the drawer works from the keyboard: full record, Esc to collapse, Esc to close', async ({
  page,
}) => {
  await standIns(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?place=f-4c-phantom-crash-1966&year=1966')
  const drawer = page.locator('.recordDrawer[data-event="f-4c-phantom-crash-1966"]')
  const full = drawer.getByRole('button', { name: 'View full record' })
  await full.focus()
  await page.keyboard.press('Enter')
  await expect(drawer).toHaveAttribute('data-view', 'full')
  await page.keyboard.press('Escape')
  await expect(drawer).toHaveAttribute('data-view', 'side')
  await expect(page).not.toHaveURL(/view=full/)
  // Focus is back on the control that opened it.
  await expect(full).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(drawer).toHaveCount(0)
  await expect(page).toHaveURL(/year=1966/)
})

test('Bank OZK: its photograph before Street View, who is there, every business and its sources', async ({
  page,
}) => {
  await standIns(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/village?building=bld-0019')
  const drawer = page.locator('.recordDrawer[data-building="bld-0019"]')
  await expect(drawer.locator('.lmKind')).toHaveText('Village building')
  await expect(drawer.getByRole('heading', { level: 2 })).toHaveText('Bank OZK')
  await expect(drawer.locator('.rdMeta')).toContainText('202 E Davis Blvd')
  await expect(drawer.locator('.rdMeta')).toContainText('Built about 1959')
  // The shared bar: back to the list, previous and next, copy link, expand, close.
  for (const name of [
    'All buildings',
    /Previous building/,
    /Next building/,
    'Copy link to this record',
    'Expand the record to full screen',
    'Close building',
  ])
    await expect(drawer.getByRole('button', { name }).first()).toBeVisible()
  // The photograph leads; Street View is offered after it.
  const media = await drawer.evaluate((d) => [
    d.querySelector('.pcSet')!.getBoundingClientRect().top,
    d.querySelector('.streetButton')!.getBoundingClientRect().top,
  ])
  expect(media[0]).toBeLessThan(media[1])
  await expect(drawer.locator('.villageNow')).toContainText('Bank OZK')
  // Nothing is said of who is not known, but for one line that asks.
  await expect(drawer.locator('.photoNote')).toContainText('Do you know who was here from')
  await expect(drawer.getByText(/not verified|unverified|no business on record/i)).toHaveCount(0)
  // Every business in a readable card, with its period, its evidence and its sources by number.
  await expect(drawer.locator('.stayEntry')).toHaveCount(3)
  const bank = drawer.locator('.stayEntry').first()
  await expect(bank.locator('.entrySpan')).toHaveText(/2016/)
  await bank.locator('summary').click()
  await expect(bank.locator('.entrySources .rdCite a').first()).toBeVisible()
  // No source chips: the record's sources are one numbered list.
  await expect(drawer.locator('.villageNow .sourceLinks, .stayEntry summary a')).toHaveCount(0)
  const ids = await drawer
    .locator('.rdNotes li')
    .evaluateAll((li) => li.map((l) => l.getAttribute('data-source-id')))
  expect(ids.length).toBeGreaterThan(5)
  expect(new Set(ids).size).toBe(ids.length)
  // The neighbour is one step away and the drawer stays the same drawer.
  await drawer.getByRole('button', { name: /Next building/ }).click()
  await expect(page).toHaveURL(/building=bld-0020/)
  await expect(page.locator('.recordDrawer[data-building="bld-0020"]')).toBeVisible()
})

test('a D. P. Davis house and a lost landmark share the drawer', async ({ page }) => {
  await standIns(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?layer=houses&house=116-w-davis-blvd')
  const house = page.locator('.recordDrawer.houseDrawer')
  await expect(house.getByRole('heading', { level: 2 })).toHaveText('116 W Davis Blvd')
  await expect(house).toContainText('Demolished 2025')
  await expect(house.locator('.rdOverview .rdCite').first()).toBeVisible()
  await expect(house.locator('.rdSources summary')).toHaveText(/^View sources \(\d+\)$/)
  await expect(house.getByRole('button', { name: 'Copy link to this record' })).toBeVisible()
  // The Coliseum: lost, seen in the last year it stood, with its link-only photograph as a card.
  await page.goto('/explore?landmark=davis-islands-coliseum')
  const lost = page.locator('[data-landmark-drawer="davis-islands-coliseum"]')
  await expect(lost).toHaveClass(/recordDrawer/)
  await expect(lost.locator('.lmState')).toContainText('Demolished 1967')
  await expect(lost.getByRole('button', { name: 'Copy link to this record' })).toBeVisible()
  await expect(lost.locator('[data-external]').first()).toBeVisible()
  await expect(lost.locator('[data-external] a').first()).toHaveAttribute(
    'href',
    /^https:\/\/www\.oldtampaphotos\.com\//,
  )
  await expect(lost.locator('.rdExternal img')).toHaveCount(0)
})

test('a record with no photograph draws no empty frame, and one with many sources lists each once', async ({
  page,
}) => {
  await standIns(page)
  await page.goto('/explore?landmark=davis-islands-baptist-church')
  const church = page.locator('[data-landmark-drawer="davis-islands-baptist-church"]')
  await expect(church.getByRole('heading', { level: 2 })).toBeVisible()
  await expect(church.locator('.rdMedia, .pcSet, .pcMissing')).toHaveCount(0)
  await expect(church.locator('.lmIntro')).not.toBeEmpty()
  // The Village Shops: many businesses and many sources, numbered once each.
  await page.goto('/village?building=bld-0026')
  const shops = page.locator('.recordDrawer[data-building="bld-0026"]')
  const count = Number(
    (await shops.locator('.rdSources summary').textContent())!.match(/\((\d+)\)/)![1],
  )
  expect(count).toBeGreaterThan(20)
  const ids = await shops
    .locator('.rdNotes li')
    .evaluateAll((li) => li.map((l) => l.getAttribute('data-source-id')))
  expect(ids).toHaveLength(count)
  expect(new Set(ids).size).toBe(count)
  // Each note shows its number, whatever list rules the page around it carries.
  await shops.locator('.rdSources summary').click()
  await expect(shops.locator('.rdNotes li').nth(1).locator('.rdNoteNo')).toBeVisible()
  await expect(shops.locator('.rdNotes li').nth(1).locator('.rdNoteNo')).toHaveText('2')
  const cited = await shops
    .locator('[data-cite]')
    .evaluateAll((a) => a.map((x) => Number(x.getAttribute('data-cite'))))
  expect(Math.max(...cited)).toBeLessThanOrEqual(count)
})

test('on a phone the record is a sheet, the full record fills the screen and the gallery swipes', async ({
  page,
}) => {
  await standIns(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/explore?place=f-4c-phantom-crash-1966&year=1966')
  const drawer = page.locator('.recordDrawer[data-event="f-4c-phantom-crash-1966"]')
  await expect(drawer.getByRole('heading', { level: 2 })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  // Every control in the bar is a comfortable target.
  for (const button of await drawer.locator('.rdBar button:visible').all()) {
    const box = (await button.boundingBox())!
    expect(box.height).toBeGreaterThanOrEqual(40)
  }
  await drawer.getByRole('button', { name: 'View full record' }).click()
  await expect(drawer).toHaveAttribute('data-view', 'full')
  const sheet = (await page.locator('.legend').boundingBox())!
  // Everything under the site's header, down to the bottom of the screen.
  const header = (await page.locator('header.header').first().boundingBox())!
  expect(Math.abs(sheet.y - (header.y + header.height))).toBeLessThan(20)
  expect(Math.round(sheet.y + sheet.height)).toBe(844)
  const back = drawer.getByRole('button', { name: 'Back to map' })
  await expect(back).toBeInViewport()
  await back.click()
  await expect(drawer).toHaveAttribute('data-view', 'side')
  // A swipe moves through the photographs.
  await drawer.locator('[data-photo-all]').click()
  const viewer = page.getByRole('dialog', { name: /Photographs of F-4C/ })
  await expect(viewer.locator('.lightboxCount')).toHaveText('1 of 3')
  const stage = viewer.locator('.lightboxStage')
  const box = (await stage.boundingBox())!
  const y = box.y + box.height / 2
  const touch = { pointerType: 'touch', isPrimary: true, pointerId: 7 }
  await stage.dispatchEvent('pointerdown', {
    ...touch,
    clientX: box.x + box.width * 0.8,
    clientY: y,
  })
  await stage.dispatchEvent('pointerup', { ...touch, clientX: box.x + box.width * 0.2, clientY: y })
  await expect(viewer.locator('.lightboxCount')).toHaveText('2 of 3')
  await viewer.getByRole('button', { name: 'Close viewer (Esc)' }).click()
  await expect(viewer).toHaveCount(0)
  // The Village on a phone: the page scrolls as one, and the bar keeps the back button.
  await page.goto('/village?building=bld-0019')
  const ozk = page.locator('.recordDrawer[data-building="bld-0019"]')
  await expect(ozk.getByRole('button', { name: 'All buildings' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})
