import { test, expect, type Page } from '@playwright/test'
import { tapAsInteractive } from './interactive'

// The header's search reads the whole catalog: the evidence, the stories, the three series and the
// timeline index, about 440 kB of script. The header is on every page, so that script was in every
// page's first load. Now the header fetches it when Search is first pointed at, focused, pressed or
// opened (src/components/header.tsx, header-search.ts). These tests hold three things: a page that
// has no use for the catalog fetches none of it until then, a search typed before it has arrived is
// answered when it does, and a download that fails is said and asked for again.

/**
 * Text that only the catalog holds as built, one piece from each source the search reads. Found in
 * a script, it says the script carries that source.
 */
const marks = {
  'the evidence': '"businessId":',
  'the stories': 'disappearance-of-d-p-davis',
  'the creation series': 'two-muddy-islands',
  'the interwar series': 'finished-on-paper',
  'the series after 1945': 'the-island-fills-up',
  'the timeline index': '1967-01-26-coliseum-burns',
}

/**
 * Refuses the router's own fetches. Next fetches ahead the page behind each link in view, with
 * that page's script, and some of those pages read the catalog for themselves (the home page
 * behind the logo, for one). That is the linked page's cost, not the search's, and it would hide
 * what is measured here.
 */
const noPrefetch = (page: Page) =>
  page.route('**/*', (route) => (route.request().headers()['rsc'] ? route.abort() : route.fallback()))

/** Every script of the build the page fetches from now on, in order, each with its text. */
function watchScripts(page: Page) {
  const fetched: { url: string; text: Promise<string> }[] = []
  page.on('response', (response) => {
    const url = response.url()
    if (url.includes('/_next/static/chunks/') && url.endsWith('.js'))
      fetched.push({ url, text: response.text().catch(() => '') })
  })
  return () => Promise.all(fetched.map(async ({ url, text }) => ({ url, text: await text })))
}

/** The scripts the page's own HTML names: its first load. Any other script is fetched later. */
async function firstLoad(page: Page, path: string) {
  const html = await (await page.request.get(path)).text()
  return (url: string) => html.includes(new URL(url).pathname)
}

const dialogOf = (page: Page) => page.getByRole('dialog', { name: 'Search the project' })

// /about draws links of its own. A missing page draws only what the root layout and the not-found
// page draw, so it shows whether those alone bring the catalog (src/components/footer.tsx).
for (const [path, by] of [
  ['/about', 'pointer'],
  ['/no-such-page', 'keyboard'],
] as const)
  test(`the catalog is fetched when Search is first used, and not before · ${path}, by ${by}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await noPrefetch(page)
    const scripts = watchScripts(page)
    await page.goto(path)
    // Interactive, and then long enough for anything left to an idle moment to have been asked for.
    await expect(page.locator('header button.navGroupButton')).toHaveCount(2)
    await page.waitForTimeout(2000)
    const first = await scripts()
    expect(first.length, 'the page has fetched its scripts').toBeGreaterThan(4)
    for (const [source, mark] of Object.entries(marks))
      expect(
        first.filter((script) => script.text.includes(mark)).map((script) => script.url),
        `scripts holding ${source}, before Search is used on ${path}`,
      ).toEqual([])

    // Pointing at Search, or reaching it with the keyboard, asks for all of it. Search is not open.
    const trigger = page.getByRole('button', { name: 'Search', exact: true })
    if (by === 'pointer') await trigger.hover()
    else await trigger.focus()
    await expect
      .poll(async () => {
        const later = (await scripts()).slice(first.length)
        return Object.entries(marks)
          .filter(([, mark]) => !later.some((script) => script.text.includes(mark)))
          .map(([source]) => source)
      }, 'sources the search reads that have not been fetched')
      .toEqual([])
    const dialog = dialogOf(page)
    await expect(dialog).toBeHidden()

    // And it is the search that uses it.
    if (by === 'pointer') await trigger.click()
    else await page.keyboard.press('Enter')
    const box = dialog.getByRole('searchbox')
    await expect(box).toBeFocused()
    await page.keyboard.type('Palmerin')
    await expect(dialog.locator('a[href="/village/records#occ-0003"]')).toContainText('Palmerin Hotel')
    await expect(dialog.locator('.results p.eyebrow', { hasText: /^Early businesses$/ })).toBeVisible()
    // The keyboard is as it was. Escape first empties a search box that has words in it, which is
    // the browser's doing, and the list goes back to every place and story. Escape again closes
    // Search and gives focus back to its button.
    await page.keyboard.press('Escape')
    await expect(box).toHaveValue('')
    await expect(dialog.locator('.results p.eyebrow')).toHaveText(['Places', 'Island Stories'])
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(trigger).toBeFocused()
  })

test('a search typed as the page becomes interactive is answered when the catalog arrives', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await noPrefetch(page)
  // The catalog is held back, as on a slow connection, until the test lets it through.
  const inFirstLoad = await firstLoad(page, '/about')
  let release = () => {}
  const held = new Promise<void>((done) => (release = done))
  let asked = 0
  await page.route('**/_next/static/chunks/**', async (route) => {
    if (inFirstLoad(route.request().url())) return route.fallback()
    asked++
    await held
    await route.fallback()
  })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  await tapAsInteractive(page, '.searchTrigger')
  await page.goto('/about', { waitUntil: 'domcontentloaded' })
  const dialog = dialogOf(page)
  await expect(dialog).toBeVisible()
  const box = dialog.getByRole('searchbox')
  await box.fill('PA 6926')

  // The tap asked for the catalog, and it has not come. The box takes what is typed, the list is
  // still the one an empty box shows, and nothing says that the words have no matches.
  await expect.poll(() => asked, 'scripts asked for by the tap').toBeGreaterThan(0)
  await expect(box).toHaveValue('PA 6926')
  const results = dialog.locator('.results')
  await expect(results.locator('p.eyebrow')).toHaveText(['Places', 'Island Stories'])
  expect(await results.locator('a[href^="/explore?place="]').count(), 'places listed').toBeGreaterThan(1)
  expect(await results.locator('a[href^="/stories/"]').count(), 'stories listed').toBeGreaterThan(1)
  await expect(results.getByText(/No matches/)).toHaveCount(0)
  await expect(results.locator('a[href^="/archive/"]')).toHaveCount(0)

  // It arrives: the list answers what was typed, with nothing typed again.
  release()
  await expect(results.getByRole('link', { name: /Bay Isle Building/ })).toBeVisible()
  await expect(results.locator('p.eyebrow')).toHaveText(['Photographs'])
  await expect(results.getByRole('link')).toHaveCount(1)
  // Now that the catalog has been asked, words with no matches are said to have none.
  await box.fill('No such place')
  await expect(results).toHaveText('No matches. Try “pool” or “East Davis”.')
  expect(errors).toEqual([])
})

test('when the catalog cannot be fetched Search says so, and asks again at the next letter', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await noPrefetch(page)
  const inFirstLoad = await firstLoad(page, '/about')
  let down = true
  await page.route('**/_next/static/chunks/**', (route) =>
    down && !inFirstLoad(route.request().url()) ? route.abort() : route.fallback(),
  )
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  await page.goto('/about')
  await expect(page.locator('header button.navGroupButton')).toHaveCount(2)
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  const dialog = dialogOf(page)
  const box = dialog.getByRole('searchbox')
  const results = dialog.locator('.results')
  // With nothing typed the list needs no catalog: it came with the page.
  await expect(results.locator('p.eyebrow')).toHaveText(['Places', 'Island Stories'])
  expect(await results.getByRole('link').count(), 'places and stories listed').toBeGreaterThan(2)

  await box.fill('pool')
  await expect(results).toHaveText('The search did not load. Check the connection, then type again.')
  await expect(results.getByRole('link')).toHaveCount(0)

  // The connection is back. The next letter asks again, and the search answers.
  down = false
  await box.fill('pools')
  await expect(results.getByText(/did not load/)).toHaveCount(0)
  await box.fill('Palmerin')
  await expect(dialog.locator('a[href="/village/records#occ-0003"]')).toContainText('Palmerin Hotel')
  expect(errors).toEqual([])
})
