import { test, expect } from '@playwright/test'
import { noPrefetch, watchScripts } from './scripts'
import { hosted } from './servers'

// The home page draws the Village's buildings and ten landmarks, and its script once held all that
// is known of them: the Village's records and pictures, the catalog and the landmark index, 850 kB
// that every other page then fetched ahead for the logo's link. Now the server reads the records
// and hands each card what it prints (src/components/landmarks/home-landmarks.tsx,
// building-card.tsx). tests/home-records.test.ts holds that by reading the imports. This holds the
// built site to it.
//
// The site is asked as a host serves it, which is how a reader meets it. On the computer that runs
// the local edition the home page also draws an invitation to share a memory, fetched once the page
// is running (src/community/invite.tsx). Its photograph is drawn by the archive's component, which
// reads the catalog, so there the catalog does come before anything is pressed.
const site = process.env.TEST_URL ?? hosted.url

/** Text that only a record holds as built. Found in a script, it says the script carries that record. */
const marks = {
  'the Village’s record': '"partyWalls":',
  'the Village’s pictures': '"title_evidence_class":',
  'the catalog': '"businessId":',
  'the landmark index': '"hero_featured":',
}
const holding = (scripts: { url: string; text: string }[], mark: string) =>
  scripts.filter((script) => script.text.includes(mark)).map((script) => script.url)

test('the home page fetches none of the records until a landmark is opened', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  // The map behind "Explore the island" reads all four for itself, and the router fetches it ahead.
  await noPrefetch(page)
  const scripts = watchScripts(page)
  await page.goto(site + '/')
  // Interactive, and then long enough for anything left to an idle moment to have been asked for.
  await expect(page.locator('header button.navGroupButton')).toHaveCount(2)
  await page.waitForTimeout(2000)
  const first = await scripts()
  expect(first.length, 'the page has fetched its scripts').toBeGreaterThan(4)
  for (const [source, mark] of Object.entries(marks))
    expect(holding(first, mark), `scripts holding ${source}, before anything on the home page is pressed`).toEqual([])

  // What the records say is on the page all the same: the server read them.
  await expect(page.locator('[data-hero-pin]')).toHaveCount(5)
  await expect(page.locator('[data-landmark-card]')).toHaveCount(10)
  expect(await page.locator('.villageStrip [data-building]').count(), 'Village cards').toBeGreaterThan(10)
  await expect(page.locator('[data-landmark-card="davis-islands-coliseum"]')).toContainText('Lost · Demolished 1967')

  // A landmark's story is read from the landmark index and the catalog, and they come when one is
  // opened. So the marks above are ones the built scripts do carry.
  await page.locator('[data-hero-pin="roy-jenkins-pool"]').click()
  await expect(page.getByRole('dialog', { name: /Roy Jenkins Pool/ })).toBeVisible()
  await expect
    .poll(async () => {
      const later = (await scripts()).slice(first.length)
      return ['the catalog', 'the landmark index'].filter((source) => !holding(later, marks[source as keyof typeof marks]).length)
    }, 'records the drawer reads that have not been fetched')
    .toEqual([])

  // The Village's own page is where its records are loaded, and its HTML names their script.
  const village = await (await page.request.get(site + '/village')).text()
  const named = [...village.matchAll(/<script\b[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&'))
  const texts = await Promise.all(named.map(async (url) => ({ url, text: await (await page.request.get(site + url)).text() })))
  for (const source of ['the Village’s record', 'the Village’s pictures'] as const)
    expect(holding(texts, marks[source]).length, `scripts of /village holding ${source}`).toBeGreaterThan(0)
})
