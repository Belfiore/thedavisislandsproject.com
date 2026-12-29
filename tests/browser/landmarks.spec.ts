import { test, expect, type Locator, type Page } from '@playwright/test'
import { toRecord } from './timeline'

// Archival images are served from their repositories, which a test browser may not reach. The
// tests check the address, credit and record link of each photograph and the plate that stands in
// when it cannot load, and make the failure certain rather than waiting on the network.
const archives = /digitalcollections\.hcplc\.org|wikimedia\.org|digitalcommons\.usf\.edu/
const offline = (page: Page) => page.route(archives, (route) => route.abort())

const overlaps = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
async function boxes(locator: Locator) {
  const out = []
  for (const one of await locator.all()) if (await one.isVisible()) out.push((await one.boundingBox())!)
  return out
}

for (const [width, height, count] of [
  [1440, 900, 5],
  [390, 844, 3],
] as const)
  test(`the homepage illustration carries ${count} landmark pins at ${width}px, clear of each other and the title`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    const pins = page.locator('[data-hero-pin]')
    await expect(pins.first()).toBeVisible()
    const placed = await boxes(pins)
    expect(placed).toHaveLength(count)
    for (const [i, a] of placed.entries()) for (const b of placed.slice(i + 1)) expect(overlaps(a, b)).toBe(false)
    const words = await boxes(page.locator('.intro h1, .intro .desc, .intro .actions'))
    expect(words.length).toBeGreaterThan(0)
    for (const pin of placed) for (const text of words) expect(overlaps(pin, text)).toBe(false)
    if (width > 740) await expect(page.locator('[data-hero-pin="davis-islands-coliseum"]')).toHaveText('Coliseum · 1925–67')
  })

test('a hero pin opens the landmark story on the homepage, with its photograph credited', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.locator('[data-hero-pin="roy-jenkins-pool"]').click()
  await expect(page).toHaveURL(/\/$/)
  const drawer = page.getByRole('dialog', { name: /Roy Jenkins Pool/ })
  await expect(drawer).toBeVisible()
  await expect(drawer.getByRole('heading', { level: 2 })).toBeFocused()
  await expect(drawer.locator('.lmState')).toContainText('Standing')
  // The photograph's own address, credit line and archive record, and the plate in its place.
  await expect(drawer.locator('.pcCredit')).toContainText('Burgert Brothers Photographic Collection')
  await expect(drawer.locator('.pcCredit a')).toHaveAttribute('href', /^https:\/\/digitalcollections\.hcplc\.org\//)
  await expect(drawer.locator('.pcLead .pcMissing')).toContainText('Photograph unavailable here')
  await expect(drawer.locator('.pcLead .pcCaption')).not.toBeEmpty()
  await expect(drawer.getByRole('link', { name: 'Fly to on 3D map' })).toHaveAttribute('href', '/explore?landmark=roy-jenkins-pool')
  await expect(drawer.getByRole('link', { name: 'More about this place' })).toHaveAttribute('href', /^\/places\//)
  // Escape closes it and returns to the pin.
  await page.keyboard.press('Escape')
  await expect(drawer).toHaveCount(0)
  await expect(page.locator('[data-hero-pin="roy-jenkins-pool"]')).toBeFocused()
})

test('every photograph is served from its archive, lazily, without a referrer', async ({ page }) => {
  let seen = 0
  await page.route(archives, (route) => {
    seen++
    expect(route.request().headers()['referer']).toBeUndefined()
    return route.abort()
  })
  await page.goto('/')
  await page.locator('[data-hero-pin="the-village-east-davis-blvd"]').click()
  const drawer = page.locator('[data-landmark-drawer="the-village-east-davis-blvd"]')
  await expect(drawer.locator('[data-photo-open]').first()).toBeAttached()
  // Read at once: an image that fails is replaced by its plate.
  const images = await page
    .locator('[data-landmark-drawer] img, .lmCards img')
    .evaluateAll((all) => all.map((i) => [i.getAttribute('src'), i.getAttribute('referrerpolicy'), i.getAttribute('loading')]))
  for (const [src, policy, loading] of images) {
    expect(src).toMatch(archives)
    expect(policy).toBe('no-referrer')
    expect(loading).toBe('lazy')
  }
  await expect.poll(() => seen).toBeGreaterThan(0)
})

test('the gallery steps through a landmark’s photographs and Escape closes only the gallery', async ({ page }) => {
  await offline(page)
  await page.goto('/explore?landmark=davis-islands-coliseum')
  const drawer = page.locator('[data-landmark-drawer="davis-islands-coliseum"]')
  await expect(drawer.locator('[data-photo-count]')).toHaveAttribute('data-photo-count', '28')
  const opener = drawer.getByRole('button', { name: 'View all 28 photographs' })
  await opener.click()
  const box = page.locator('dialog.photoViewer')
  await expect(box).toBeVisible()
  await expect(box.getByRole('button', { name: 'Close viewer (Esc)' })).toBeFocused()
  // Every photograph is there, oldest first, and the arrows wrap round.
  const years: string[] = []
  for (let n = 0; n < 28 && (await box.locator('.lightboxCount').textContent()) !== '1 of 28'; n++)
    await page.keyboard.press('ArrowRight')
  await expect(box.locator('.lightboxCount')).toHaveText('1 of 28')
  for (let i = 0; i < 28; i++) {
    await expect(box.locator('.lightboxCount')).toHaveText(`${i + 1} of 28`)
    const date = (await box.locator('.pvDate').textContent())!
    const year = date.match(/\b(1[89]\d\d|20\d\d)\b/)
    if (year && !/catalog date|Date not given/.test(date)) years.push(year[1])
    await page.keyboard.press('ArrowRight')
  }
  expect(years).toEqual([...years].sort())
  await expect(box).toContainText('Photograph 1 of 28')
  await expect(box.getByRole('link', { name: /See the original/ })).toHaveAttribute('href', /^https:\/\//)
  await expect(box).toContainText(/Burgert Brothers|Public Library|USF Libraries|South Florida|Wikimedia/)
  await page.keyboard.press('ArrowRight')
  await expect(box).toContainText('Photograph 2 of 28')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(box).toContainText('Photograph 28 of 28')
  await page.keyboard.press('Escape')
  await expect(box).toHaveCount(0)
  // Escape closed only the photographs: the story stays open, and focus is back where it was.
  await expect(drawer).toBeVisible()
  await expect(opener).toBeFocused()
})

test('the editorial band filters the ten featured landmarks and opens their stories', async ({ page }) => {
  await offline(page)
  await page.goto('/')
  const band = page.locator('section[aria-labelledby="iconic-places"]')
  await band.scrollIntoViewIfNeeded()
  await expect(band.getByRole('heading', { name: 'Iconic Places & Lost Landmarks' })).toBeVisible()
  const cards = band.locator('[data-landmark-card]')
  await expect(cards).toHaveCount(10)
  await band.getByRole('button', { name: 'Lost · 1925–67' }).click()
  await expect(cards).toHaveCount(2)
  await expect(band.locator('[data-landmark-card="davis-islands-coliseum"]')).toContainText('Lost · Demolished 1967')
  await band.getByRole('button', { name: 'Standing' }).click()
  await expect(cards).toHaveCount(8)
  await band.getByRole('button', { name: 'All' }).click()
  await expect(cards).toHaveCount(10)
  const coliseum = band.locator('[data-landmark-card="davis-islands-coliseum"]')
  await expect(coliseum.getByRole('link', { name: /on the 3D map/ })).toHaveAttribute('href', '/explore?landmark=davis-islands-coliseum')
  // Every card names its photograph's maker or shows that none is verified.
  for (const card of await cards.all()) await expect(card.locator('.lmCardCredit, .lmPlate').first()).toBeAttached()
  const opener = coliseum.getByRole('heading').getByRole('link')
  await opener.scrollIntoViewIfNeeded()
  const before = await page.evaluate(() => scrollY)
  await opener.click()
  await expect(page).toHaveURL(/\/$/)
  const drawer = page.locator('[data-landmark-drawer="davis-islands-coliseum"]')
  await expect(drawer.getByRole('heading', { name: 'Davis Islands Coliseum', level: 2 })).toBeVisible()
  await expect(drawer.locator('.lmState')).toHaveText('Lost · Demolished 1967 · 1925–1967')
  expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(2)
  // The nearest landmarks open in the same drawer.
  const nearby = drawer.locator('[data-nearby]')
  await expect(nearby).toHaveCount(3)
  await expect(nearby.first()).toContainText(/\d+ m · 0\.\d+ mi/)
  await drawer.locator('[data-nearby="the-village-east-davis-blvd"]').click()
  await expect(page.locator('[data-landmark-drawer="the-village-east-davis-blvd"]')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Every Village building and business' })).toHaveAttribute('href', '/explore?view=village')
})

test('copy link gives the landmark’s address on the map', async ({ page, context, baseURL }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/explore?landmark=hotel-mirasol')
  await expect(page.locator('[data-lm-pin="hotel-mirasol"]')).toBeVisible()
  const drawer = page.locator('[data-landmark-drawer="hotel-mirasol"]')
  // The share icon keeps its name; the copied state is shown and announced beside it.
  await drawer.getByRole('button', { name: 'Copy link to this record' }).click()
  await expect(drawer.locator('.rdShareState')).toHaveText('Link copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(baseURL + '/explore?landmark=hotel-mirasol')
})

test('the directory searches and filters, and the address follows the open landmark', async ({ page }) => {
  await page.goto('/explore')
  await expect(page.locator('[data-lm-pin="davis-islands-coliseum"]')).toBeVisible()
  const directory = page.locator('.lmDirectory.panel-variant')
  const rows = directory.locator('[data-landmark-row]')
  await expect(rows).toHaveCount(24)
  // The categories are those of /places: a landmark answers those of the directory rows that describe it.
  await directory.getByRole('button', { name: 'Lost places', exact: true }).click()
  await expect(rows).toHaveCount(3)
  await expect(page.locator('[data-lm-pin][data-match="1"]')).toHaveCount(3)
  await directory.getByRole('button', { name: 'Hotels & lodging', exact: true }).click()
  await expect(rows).toHaveCount(5)
  await directory.getByRole('button', { name: 'All', exact: true }).click()
  // Accents and case are ignored, and an address finds its landmark.
  await directory.getByRole('searchbox', { name: 'Search every place and event' }).fill('chesapeake')
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('Davis Islands Coliseum')
  await directory.getByRole('searchbox', { name: 'Search every place and event' }).fill('zzzz')
  await expect(directory.getByText('Nothing matches')).toBeVisible()
  await directory.getByRole('button', { name: 'Clear the search' }).click()
  await expect(rows).toHaveCount(24)
  await directory.locator('[data-landmark-row="venetian-apartments"]').click()
  await expect(page).toHaveURL(/landmark=venetian-apartments/)
  await expect(page.locator('[data-lm-pin="venetian-apartments"]')).toHaveAttribute('data-active', '1')
  // While a story is open it takes the directory's place; its nearby places lead on.
  await expect(directory).toHaveCount(0)
  const next = page.locator('[data-landmark-drawer="venetian-apartments"] [data-nearby]').first()
  const slug = (await next.getAttribute('data-nearby'))!
  await next.click()
  await expect(page).toHaveURL(new RegExp('landmark=' + slug))
  await page.goBack()
  await expect(page).toHaveURL(/landmark=venetian-apartments/)
  await expect(page.locator('[data-landmark-drawer="venetian-apartments"]')).toBeVisible()
})

test('pins follow the year: unbuilt landmarks stand aside and lost ones stand until their demolition', async ({ page }) => {
  const pin = (slug: string) => page.locator(`[data-lm-pin="${slug}"]`)
  await page.goto('/explore?year=1952')
  await expect(pin('davis-islands-coliseum')).toHaveAttribute('data-state', 'standing')
  await expect(pin('venetian-apartments')).toHaveAttribute('data-state', 'standing')
  await expect(pin('davis-islands-country-club')).toHaveAttribute('data-state', 'standing')
  await expect(pin('tampa-fire-station-17')).toHaveAttribute('data-state', 'unbuilt')
  await expect(pin('tampa-fire-station-17')).toBeHidden()
  await toRecord(page, 'Today')
  for (const slug of ['davis-islands-coliseum', 'venetian-apartments', 'davis-islands-country-club'])
    await expect(pin(slug)).toHaveAttribute('data-state', 'lost')
  await expect(pin('tampa-fire-station-17')).toHaveAttribute('data-state', 'standing')
})

test('a lost landmark can be seen in the last mapped year it stood, and again today', async ({ page }) => {
  await page.goto('/explore?landmark=davis-islands-coliseum')
  const drawer = page.locator('[data-landmark-drawer="davis-islands-coliseum"]')
  await expect(drawer.locator('[data-year-note]')).toContainText('Gone by 2026. It was demolished in 1967')
  await expect(page.locator('[data-lm-pin="davis-islands-coliseum"]')).toHaveAttribute('data-state', 'lost')
  // 1954 is the last year it stood whose land is drawn from a map of the time.
  await drawer.getByRole('button', { name: 'See it in 1954' }).click()
  await expect(page).toHaveURL(/landmark=davis-islands-coliseum&year=1954/)
  await expect(page.getByRole('button', { name: '1954', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(drawer.locator('[data-year-note]')).toHaveText('Standing in 1954. Demolished 1967.')
  await expect(page.locator('[data-lm-pin="davis-islands-coliseum"]')).toHaveAttribute('data-state', 'standing')
  await drawer.getByRole('button', { name: 'See the site today' }).click()
  await expect(page).toHaveURL(/landmark=davis-islands-coliseum$/)
  await expect(page.getByRole('button', { name: 'Today', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('on a phone the story is a bottom sheet that leaves the map above it free', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/explore?landmark=davis-islands-coliseum&year=1926')
  const drawer = page.locator('[data-landmark-drawer="davis-islands-coliseum"]')
  await expect(drawer.getByRole('heading', { name: 'Davis Islands Coliseum', level: 2 })).toBeVisible()
  const sheet = (await drawer.boundingBox())!
  const stage = (await page.locator('canvas').boundingBox())!
  expect(sheet.y).toBeGreaterThan(stage.y + 150)
  const handle = drawer.getByRole('button', { name: 'Show more of the record' })
  await expect(handle).toHaveAttribute('aria-expanded', 'false')
  await handle.click()
  await expect(drawer.getByRole('button', { name: 'Map: show less of the record' })).toHaveAttribute('aria-expanded', 'true')
  await drawer.getByRole('button', { name: 'Close landmark story' }).click()
  await expect(page).toHaveURL(/\/explore\?year=1926$/)
  await expect(page.getByRole('button', { name: 'Places', exact: true })).toBeVisible()
  // On the homepage, too, the story rises from the bottom.
  await page.goto('/')
  await page.locator('[data-hero-pin="peter-o-knight-airport"]').click()
  const home = page.getByRole('dialog', { name: /Peter O. Knight Airport/ })
  await expect(home).toBeVisible()
  const homeSheet = (await home.boundingBox())!
  expect(homeSheet.y + homeSheet.height).toBeGreaterThanOrEqual(843)
  expect(homeSheet.y).toBeGreaterThan(200)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toEqual(390)
})
