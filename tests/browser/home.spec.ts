import { test, expect, type Page } from '@playwright/test'

// The homepage below the hero, and the site footer. The hero itself is covered by intro.spec.ts
// and landmarks.spec.ts; here it is only checked to be where it was. Library pictures are refused.
const hosted =
  process.env.TEST_URL ?? 'http://127.0.0.1:' + (Number(process.env.TEST_PORT ?? 3131) + 1)
const offline = (page: Page) =>
  page.route(/digitalcollections\.hcplc\.org|wikimedia\.org|digitalcommons\.usf\.edu|archive\.org|loc\.gov/, (r) => r.abort())

test('below the hero: about, four ways in, then the stories, places, Village and storms in order', async ({ page }) => {
  await offline(page)
  await page.goto(hosted + '/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Davis Islands\s*Through Time/)
  await expect(page.locator('.cover .actions a')).toHaveCount(2)
  const order = [
    'About the project',
    'Where to start',
    'Island Stories',
    'The island, in their own words',
    'Iconic Places & Lost Landmarks',
    'The Village',
    'Storms and surge',
  ]
  const headings = await page.locator('main h2').allTextContents()
  const at = order.map((h) => headings.indexOf(h))
  for (const [i, h] of order.entries()) expect(at[i], h).toBeGreaterThanOrEqual(0)
  expect([...at].sort((a, b) => a - b)).toEqual(at)

  const about = page.locator('section.homeAbout')
  await expect(about.getByRole('link', { name: /Read about the project/ })).toHaveAttribute('href', '/about')
  // No counts or figures the record cannot stand behind.
  await expect(about).not.toContainText(/\d/)

  await expect(page.locator('section.featured').getByRole('link', { name: /All Island Stories/ })).toHaveAttribute(
    'href',
    '/stories/island',
  )
  // Without the Resident Stories service: a short note and the way to the collection, no cards.
  const voices = page.locator('[data-voices]')
  await expect(voices).toHaveAttribute('data-voices', 'off')
  await expect(voices.getByRole('link', { name: /About Resident Stories/ })).toHaveAttribute('href', '/stories/residents')
  await expect(voices.locator('.rsVoice')).toHaveCount(0)
})

test('each way in is one link that covers the card, with nothing else to press inside it', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(hosted + '/')
  const cards = page.locator('.homeWay')
  await expect(cards).toHaveCount(4)
  const want = [
    ['3D Map', '/explore'],
    ['Stories', '/stories'],
    ['Property Values', '/values'],
    ['Storms', '/storms'],
  ]
  for (const [i, [name, href]] of want.entries()) {
    const card = cards.nth(i)
    await expect(card.locator('a, button, input, select, textarea, [tabindex]')).toHaveCount(1)
    await expect(card.getByRole('link')).toHaveAccessibleName(name)
    await expect(card.getByRole('link')).toHaveAttribute('href', href)
    await expect(card.locator('img')).toHaveAttribute('loading', 'lazy')
    await expect(card.locator('img')).toHaveAttribute('alt', '')
  }
  // The photograph keeps its credit, as plain words.
  await expect(cards.nth(1).locator('.homeWayCredit')).toContainText('Library of Congress')

  // Keyboard focus outlines the whole card.
  await cards.nth(0).getByRole('link').focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await expect(cards.nth(0).getByRole('link')).toBeFocused()
  expect(await cards.nth(0).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid')

  // A press on the picture, not the title, follows the card's link.
  // (The link covers the picture, so press at its place on screen.)
  await cards.nth(2).scrollIntoViewIfNeeded()
  const picture = (await cards.nth(2).locator('.homeWayPicture').boundingBox())!
  await page.mouse.click(picture.x + picture.width / 2, picture.y + picture.height / 2)
  await expect(page).toHaveURL(/\/values$/)
})

test('the footer has three groups of links and keeps the map credit', async ({ page }) => {
  await offline(page)
  await page.goto(hosted + '/about')
  const footer = page.locator('footer.siteFooter')
  await expect(footer.locator('.brand img')).toHaveAttribute('src', '/brand/logo-header-inverse.svg')
  await expect(footer.locator('.footBrand p')).toHaveText(
    'A living atlas of the people, places, and stories that shaped Davis Islands.',
  )
  const nav = footer.getByRole('navigation', { name: 'Footer' })
  await expect(nav.getByRole('heading', { level: 2 })).toHaveText(['Explore', 'Stories and archive', 'The project'])
  const links = await nav.getByRole('link').evaluateAll((all) =>
    all.map((a) => [a.textContent, a.getAttribute('href')]),
  )
  expect(links).toEqual([
    ['3D Map', '/explore'],
    ['The Village', '/village'],
    ['Places', '/places'],
    ['Self-guided tour', '/tour'],
    ['D. P. Davis Houses', '/houses'],
    ['Property Values', '/values'],
    ['Storms', '/storms'],
    ['Stories', '/stories'],
    ['Island Stories', '/stories/island'],
    ['Resident Stories', '/stories/residents'],
    ['Archive', '/archive'],
    ['About', '/about'],
    ['Historical Branding', '/branding'],
    ['The Project’s Visual Identity', '/about/branding'],
    ['Sources', '/sources'],
  ])
  for (const [, href] of links) expect((await page.request.get(hosted + href!)).status(), href!).toBe(200)
  await expect(footer.getByRole('link', { name: 'Map data © OpenStreetMap contributors' })).toHaveAttribute(
    'href',
    'https://www.openstreetmap.org/copyright',
  )
  // The share link is the local edition's alone.
  await expect(footer.getByRole('link', { name: 'Share a memory' })).toHaveCount(0)
})

test('on this computer the footer also offers the local edition’s share link', async ({ page }) => {
  test.skip(!!process.env.TEST_URL, 'The local edition runs only on this computer.')
  await offline(page)
  await page.goto('/about')
  await expect(page.locator('footer.siteFooter .footBase').getByRole('link', { name: 'Share a memory' })).toBeVisible()
})

for (const width of [320, 390, 768, 1024, 1440, 1920]) {
  test(`the homepage and footer fit the screen · ${width}`, async ({ page }) => {
    await offline(page)
    await page.setViewportSize({ width, height: 900 })
    await page.goto(hosted + '/')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    // A section's "All …" link stays on one line, beside the heading or, on small phones, under it.
    const all = page.locator('#home-island-stories + a')
    expect((await all.boundingBox())!.height, 'section link on one line').toBeLessThan(30)
    for (const link of await page.locator('footer.siteFooter nav a').all())
      expect((await link.boundingBox())!.height, 'footer link target').toBeGreaterThanOrEqual(24)
  })
}
