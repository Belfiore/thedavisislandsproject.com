import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { CONSENT_VERSION } from '../../src/resident-stories/types'

// Connected resident stories, against the same disposable fixture as resident-stories.spec.ts
// (this file runs after it). Every story, name and quotation here is made up for the test, is
// marked as a test, and never leaves this computer. The last test takes them all down again, so
// the specs that follow see the site as it was.
test.skip(!!process.env.TEST_URL, 'Requires the disposable, test-only Resident Stories fixture.')
test.describe.configure({ mode: 'serial', timeout: 150000 })

const POOL_TITLE = 'Test story: a summer at the pool'
const STORM_TITLE = 'Test story: the night the water came'
const QUOTE = 'This is a test story written by the browser tests.'
const BODY = (lead: string) =>
  lead +
  ' This is a test story written by the browser tests. It has enough words to be sent for review, and it ' +
  'says nothing about any real person. The words are here only to check where a published story appears.'
const published: string[] = []

const doc = (text: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })

async function account(page: Page, first: string, last: string, email: string, next: string) {
  await page.goto('/auth/sign-in?mode=create&next=' + encodeURIComponent(next))
  await page.getByLabel('First name').fill(first)
  await page.getByLabel('Last name').fill(last)
  await page.getByLabel('Email').fill(email)
  const send = page.getByRole('button', { name: 'Create account and email me a link' })
  const link = page.getByTestId('fixture-email').getByRole('link', { name: 'Open the sign-in link' })
  const limited = page.getByText('That was a lot of requests in a minute')
  await send.click()
  await expect(link.or(limited)).toBeVisible()
  // The earlier spec signs in several people in the same minute; wait the limit out rather than fail.
  if (await limited.isVisible()) {
    await page.waitForTimeout(61000)
    await send.click()
  }
  await link.click()
  await page.waitForURL((u) => u.pathname === next.split('?')[0])
}

// Signing in is rate limited (six a minute), so each account signs in once and later tests reuse
// its cookies.
const session = (who: string) => 'test-results/resident-voices-' + who + '.json'
async function resume(page: Page, who: string) {
  const { cookies } = JSON.parse(readFileSync(session(who), 'utf8'))
  await page.context().addCookies(cookies)
}

/** Calls the story API as the signed-in page would, with its same-site origin. */
async function call(page: Page, method: 'POST' | 'PUT', path: string, data: unknown) {
  const origin = new URL(page.url()).origin
  const r = await page.request.fetch('/api/resident-stories' + path, { method, data, headers: { origin } })
  expect(r.ok(), method + ' ' + path + ' ' + r.status() + ' ' + (await r.text())).toBe(true)
  return r.status() === 204 ? null : r.json()
}

/** The static pages are built before any story exists: clear their cached story data. */
async function refresh(page: Page) {
  const r = await page.request.post('/api/resident-stories/fixture-storage?refresh=1')
  expect(r.status()).toBe(204)
}

/** Reloads until a static page has picked up a change made a moment ago. */
async function fresh(page: Page, url: string, check: () => Promise<void>) {
  await refresh(page)
  await expect(async () => {
    await page.goto(url)
    await check()
  }).toPass({ timeout: 30000, intervals: [500, 1000, 2000] })
}

async function writeAndSend(page: Page, id: string, title: string, text: string) {
  await call(page, 'PUT', '/stories/' + id, { title, body_doc: doc(text), category: 'storms_weather' })
  await call(page, 'POST', '/stories/' + id + '/submit', { consent: true, consent_version: CONSENT_VERSION })
}

test('a place invites a memory, and the link keeps its place through sign-in', async ({ page }) => {
  await fresh(page, '/places/roy-jenkins-pool', async () => {
    await expect(page.locator('section.rsMemories.empty[data-memories="0"]')).toBeVisible({ timeout: 2000 })
  })
  const invite = page.locator('section.rsMemories').getByRole('link', { name: /Share your story/ })
  await expect(invite).toHaveAttribute('href', '/stories/write?building=bld-0010&from=%2Fplaces%2Froy-jenkins-pool')
  // Reading needs no account; writing sends the reader to sign in, and the context goes with them.
  await invite.click()
  await expect(page).toHaveURL(/\/auth\/sign-in\?next=%2Fstories%2Fwrite%3Fbuilding%3Dbld-0010%26from%3D%252Fplaces%252Froy-jenkins-pool/)
  await account(page, 'Rhea', 'Tester', 'voices-writer@example.test', '/stories/write?building=bld-0010&from=%2Fplaces%2Froy-jenkins-pool')
  await page.context().storageState({ path: session('writer') })
  await expect(page).toHaveURL(/building=bld-0010/)
  await expect(page.locator('[data-write-context="building:bld-0010"]')).toContainText('Roy Jenkins Pool')
  await expect(page.getByRole('link', { name: 'Back to the page you came from' })).toHaveAttribute('href', '/places/roy-jenkins-pool')

  await page.getByRole('button', { name: 'Start writing' }).click()
  await page.waitForURL(/\/stories\/write\/[0-9a-f-]{36}\?from=%2Fplaces%2Froy-jenkins-pool$/)
  await expect(page.getByRole('list', { name: 'Places in your story, chosen' })).toContainText('Roy Jenkins Pool')
  await expect(page.getByRole('link', { name: 'Back to the page you came from' })).toHaveAttribute('href', '/places/roy-jenkins-pool')
  const id = new URL(page.url()).pathname.split('/').pop()!
  await writeAndSend(page, id, POOL_TITLE, BODY('We swam at the pool every summer.'))
  published.push(id)

  // Bad links say so and link nothing; no link ever leads off the site.
  await page.goto('/stories/write?building=bld-9999&story=not-a-story&from=https%3A%2F%2Fevil.example')
  await expect(page.locator('[data-write-unknown]')).toContainText('building and Island Story')
  await expect(page.locator('[data-write-context]')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Back to the page you came from' })).toHaveCount(0)
})

test('a storm collects accounts of its own, and the writer comes back to that storm', async ({ page }) => {
  await resume(page, 'writer')
  await page.goto('/stories/write?event=evt-1223&from=%2Fstorms%3Fevent%3Devt-1223%23tracks')
  await expect(page.locator('[data-write-context="event:evt-1223"]')).toContainText('Milton')
  await page.getByRole('button', { name: 'Start writing' }).click()
  await page.waitForURL(/\/stories\/write\/[0-9a-f-]{36}\?from=/)
  const id = new URL(page.url()).pathname.split('/').pop()!
  await writeAndSend(page, id, STORM_TITLE, BODY('The water reached the front step.'))
  published.push(id)
})

test('an editor publishes, orders the homepage and sees how a story will look there', async ({ page }) => {
  await account(page, 'Eddie', 'Editor', 'editor@example.test', '/admin')
  await page.context().storageState({ path: session('editor') })
  for (const id of published) await call(page, 'POST', '/admin/stories/' + id, { action: 'approve' })
  const [pool, storm] = published
  await call(page, 'POST', '/admin/stories/' + pool, { action: 'feature', featured: true })
  await call(page, 'POST', '/admin/stories/' + storm, { action: 'feature', featured: true })

  // A quotation must be copied from the story; a made-up one is refused.
  const bad = await page.request.post('/api/resident-stories/admin/stories/' + storm, {
    data: { action: 'quote', quote: 'Words the writer never wrote at all.' },
    headers: { origin: new URL(page.url()).origin },
  })
  expect(bad.status()).toBe(400)
  await call(page, 'POST', '/admin/stories/' + storm, { action: 'quote', quote: QUOTE })

  await page.goto('/admin/stories/' + storm)
  const preview = page.getByLabel('Homepage preview')
  await expect(preview.locator('blockquote')).toContainText(QUOTE)
  await expect(page.locator('[data-featured-rank]')).toContainText('Not yet placed in the homepage order')

  await page.goto('/admin?queue=featured')
  const rows = page.locator('[data-featured-row]')
  await expect(rows).toHaveCount(2)
  const first = await rows.first().getAttribute('data-featured-row')
  await page.getByRole('button', { name: `Move ${(await rows.nth(1).locator('h2').textContent())!} up` }).click()
  await expect(page.getByRole('status').filter({ hasText: 'moved to position 1' })).toBeVisible()
  await page.getByRole('button', { name: 'Save homepage order' }).click()
  await expect(page.getByText('Order saved.')).toBeVisible()
  await expect(rows.nth(1)).toHaveAttribute('data-featured-row', first!)
})

test('the place, the storm and the research show the published memories', async ({ page }) => {
  await fresh(page, '/places/roy-jenkins-pool', async () => {
    await expect(page.locator('section.rsMemories[data-memories="1"]')).toBeVisible({ timeout: 2000 })
  })
  const memories = page.locator('section.rsMemories')
  await expect(memories.getByRole('heading', { name: 'Memories of Roy Jenkins Pool' })).toBeVisible()
  await expect(memories).toContainText('Recollections shared by people who were there')
  await memories.getByRole('link', { name: POOL_TITLE }).click()
  await expect(page.getByRole('heading', { level: 1, name: POOL_TITLE })).toBeVisible()
  const json = JSON.parse((await page.locator('script[type="application/ld+json"]').first().textContent())!)
  expect(json['@type']).toBe('Article')
  expect(json.author.name).toBe('Rhea T.')
  // The story links back to its place and to the research behind it.
  await expect(page.getByRole('link', { name: 'Roy Jenkins Pool' }).first()).toBeVisible()
  const research = page.locator('section.rsResearch')
  await expect(research.getByRole('heading', { name: 'The history behind this memory' })).toBeVisible()
  await expect(research.getByRole('link').first()).toHaveAttribute('href', '/stories/upstairs-for-a-swim')
  // And the Island Story about the pool lists the memory, under its own label.
  await page.goto('/stories/upstairs-for-a-swim')
  await expect(page.locator('section.rsMemories')).toContainText(POOL_TITLE)
  await expect(page.locator('section.rsMemories .rsLabel').first()).toHaveText('Resident stories')

  // Storms: each storm has its own accounts, with no stale results between storms.
  await page.goto('/storms?event=evt-1223#tracks')
  await expect(page.locator('[data-storm-accounts="evt-1223"]')).toHaveAttribute('data-memories', '1')
  await expect(page.locator('[data-storm-accounts="evt-1223"]')).toContainText(STORM_TITLE)
  await expect(page.locator('[data-storm-accounts="evt-1223"]')).toContainText('not measurements')
  await page.getByRole('button', { name: 'Earlier storm' }).click()
  await expect(page.locator('[data-storm-accounts="evt-1223"]')).toHaveCount(0)
  await expect(page.getByText(STORM_TITLE)).toHaveCount(0)
})

test('a Village building asks whether a memory is about the building or a business there', async ({ page }) => {
  await page.goto('/village?building=bld-0005')
  const panel = page.locator('.rsMemPanel')
  await expect(panel).toHaveAttribute('data-memories', '0')
  const choose = panel.getByLabel('What is your memory about?')
  await expect(choose.locator('option').first()).toHaveText('This building')
  await expect(panel.locator('[data-share-link]')).toHaveAttribute('data-share-link', 'building:bld-0005')
  await choose.selectOption({ label: 'Island Bistro' })
  await expect(panel.locator('[data-share-link]')).toHaveAttribute('data-share-link', 'business:biz-0016')
  await expect(panel.locator('[data-share-link]')).toHaveAttribute('href', /business=biz-0016&from=%2Fexplore%3Fview%3Dvillage%26building%3Dbld-0005/)
})

test('the homepage strip shows the editors’ order and the approved quotation, and the search finds stories', async ({ page }) => {
  await fresh(page, '/', async () => {
    await expect(page.locator('[data-voices="featured"]')).toBeVisible({ timeout: 2000 })
  })
  const strip = page.locator('[data-voices="featured"]')
  await expect(strip.getByRole('heading', { name: 'The island, in their own words' })).toBeVisible()
  const cards = strip.locator('.rsVoice')
  await expect(cards).toHaveCount(2)
  // The pool story was moved first. It has no approved quotation, so it opens with its first lines.
  await expect(cards.first()).toContainText(POOL_TITLE)
  await expect(cards.first().locator('blockquote')).toHaveCount(0)
  await expect(cards.nth(1).locator('blockquote')).toContainText(QUOTE)
  await expect(strip.getByRole('link', { name: 'Share your story' })).toHaveAttribute('href', '/stories/write')

  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByRole('searchbox', { name: /Search places/ }).fill('summer at the pool')
  const results = page.locator('dialog .results')
  await expect(results.getByText('Resident stories', { exact: true })).toBeVisible()
  await expect(results.locator('[data-resident-hit]')).toContainText(POOL_TITLE)
  await expect(results.locator('[data-resident-hit]')).toContainText('By Rhea T.')
})

test('on a phone the strip scrolls by buttons and the map drawer lists memories', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const strip = page.locator('.rsVoices')
  await strip.scrollIntoViewIfNeeded()
  const list = page.locator('#rs-voices-list')
  const more = page.getByRole('button', { name: 'More stories' })
  await expect(more).toBeEnabled()
  await more.click()
  await expect.poll(() => list.evaluate((el) => el.scrollLeft)).toBeGreaterThan(50)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)

  await page.setViewportSize({ width: 1280, height: 860 })
  await page.goto('/explore?landmark=roy-jenkins-pool')
  const drawer = page.locator('[data-landmark-drawer="roy-jenkins-pool"]')
  const panel = drawer.locator('.lmMemories [data-memories="1"]')
  await expect(panel).toBeVisible()
  await expect(panel.locator('.rsMini')).toContainText(POOL_TITLE)
  await expect(panel.locator('[data-share-link]')).toHaveAttribute('data-share-link', 'building:bld-0010')
})

test('a withdrawn story leaves every page again', async ({ page }) => {
  await resume(page, 'editor')
  await page.goto('/admin')
  for (const id of published) await call(page, 'POST', '/admin/stories/' + id, { action: 'unpublish', note: 'Test cleanup.' })
  await fresh(page, '/places/roy-jenkins-pool', async () => {
    await expect(page.locator('section.rsMemories.empty')).toBeVisible({ timeout: 2000 })
  })
  await page.goto('/stories/residents')
  await expect(page.getByText(POOL_TITLE)).toHaveCount(0)
  await expect(page.getByText(STORM_TITLE)).toHaveCount(0)
})
