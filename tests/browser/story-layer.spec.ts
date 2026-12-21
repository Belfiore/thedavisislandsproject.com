import { test, expect, type Page } from '@playwright/test'

// The Island Stories on /explore: a small book beside the pin of the place each is set at, a card
// that says where it is set and leads to the whole story, and the records that name their stories.
const archives = /digitalcollections\.hcplc\.org|wikimedia\.org|digitalcommons\.usf\.edu/
const offline = (page: Page) => page.route(archives, (route) => route.abort())
const ready = (page: Page) => expect(page.locator('[data-lm-pin]:visible').first()).toBeVisible()
const pinned = ['upstairs-for-a-swim', 'an-airport-on-the-bay', 'east-davis-boulevard', 'davis-islands-coliseum', 'tampa-general-in-a-hurricane', 'f-4c-phantom-crash']
const anchors: Record<string, string> = {
  'upstairs-for-a-swim': '[data-lm-pin="roy-jenkins-pool"]',
  'an-airport-on-the-bay': '[data-lm-pin="peter-o-knight-airport"]',
  'east-davis-boulevard': '[data-lm-pin="the-village-east-davis-blvd"]',
  'davis-islands-coliseum': '[data-lm-pin="davis-islands-coliseum"]',
  'tampa-general-in-a-hurricane': '[data-lm-pin="tampa-general-hospital"]',
  'f-4c-phantom-crash': '[data-event-pin="f-4c-phantom-crash-1966"]',
}
const centre = async (page: Page, selector: string) => {
  const box = (await page.locator(selector + ' i').first().boundingBox())!
  return [box.x + box.width / 2, box.y + box.height / 2]
}

test('six stories stand beside the places they are set at, and none for a time or a question', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore')
  await ready(page)
  await expect(page.locator('[data-story-pin]')).toHaveCount(6)
  for (const slug of pinned) {
    const pin = page.locator(`[data-story-pin="${slug}"]`)
    await expect(pin).toBeVisible()
    // Beside its place's pin: near enough to read as one, apart enough to point at.
    const [x, y] = await centre(page, `[data-story-pin="${slug}"]`)
    const [ax, ay] = await centre(page, anchors[slug])
    const d = Math.hypot(x - ax, y - ay)
    expect(d, slug).toBeGreaterThan(14)
    expect(d, slug).toBeLessThan(40)
  }
  // The bust, the two hotels, the first sale, the swim and the making of the islands have no pin.
  for (const slug of ['1926-real-estate-bust', 'two-hotel-sites', 'first-land-sale', 'helen-wainwright', 'making-the-islands']) {
    await expect(page.locator(`[data-story-pin="${slug}"]`)).toHaveCount(0)
  }
  await expect(page.locator('.mapLayers [data-layer="stories"]')).toContainText('6 today, each beside the place where it is set')
  // A story's pin follows its place: choosing a category the place is not in dims it.
  const list = page.locator('.lmDirectory.panel-variant')
  await list.getByRole('button', { name: 'Schools', exact: true }).click()
  await expect(page.locator('[data-story-pin="davis-islands-coliseum"]')).toHaveAttribute('data-match', '0')
  await expect(page.locator('.mapLayers [data-layer="stories"] .layerBadge')).toContainText('Filtered')
})

test('a story is pinned only once its place is on the map of the year', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?year=1950')
  await ready(page)
  await expect(page.locator('[data-story-pin="f-4c-phantom-crash"]')).toHaveCount(0)
  await expect(page.locator('[data-story-pin="davis-islands-coliseum"]')).toHaveCount(1)
  await page.goto('/explore?year=1926')
  await ready(page)
  await expect(page.locator('[data-story-pin="helen-wainwright"]')).toHaveCount(0)
  await expect(page.locator('[data-story-pin="an-airport-on-the-bay"]')).toHaveCount(0)
})

test('a story opens in a card that says where it is set and leads to the whole story', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore')
  await ready(page)
  await page.locator('[data-story-pin="davis-islands-coliseum"]').click()
  await expect(page).toHaveURL(/story=davis-islands-coliseum/)
  const card = page.locator('[data-story-card="davis-islands-coliseum"]')
  await expect(card).toBeVisible()
  await expect(card.getByRole('heading', { name: 'The last crowd at the Davis Islands Coliseum' })).toBeVisible()
  await expect(card.locator('[data-story-read]')).toHaveAttribute('href', '/stories/davis-islands-coliseum')
  await expect(card.getByRole('heading', { name: 'Where it is set' })).toBeVisible()
  await expect(page.locator('[data-story-pin="davis-islands-coliseum"]')).toHaveAttribute('aria-pressed', 'true')
  // Its place opens its own record.
  await card.locator('[data-story-landmark="davis-islands-coliseum"]').click()
  await expect(page).toHaveURL(/landmark=davis-islands-coliseum/)
  await expect(page).not.toHaveURL(/story=/)
  // The landmark's record names its story, and leads to it.
  const told = page.locator('section[aria-labelledby="lm-stories"] [data-related-story="davis-islands-coliseum"]')
  await expect(told).toBeAttached()
  await page.goBack()
  await expect(card).toBeVisible()
  // An address opens the card, and closing it keeps the map.
  await page.goto('/explore?story=f-4c-phantom-crash')
  const crash = page.locator('[data-story-card="f-4c-phantom-crash"]')
  await expect(crash).toBeVisible()
  await expect(crash.locator('[data-story-event="f-4c-phantom-crash-1966"]')).toBeVisible()
  await crash.getByRole('button', { name: 'Close story' }).first().click()
  await expect(page).not.toHaveURL(/story=/)
  await expect(page.locator('[data-story-pin]').first()).toBeAttached()
})

test('before its event, a story’s card says when its pin comes', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?story=f-4c-phantom-crash&year=1950')
  const card = page.locator('[data-story-card="f-4c-phantom-crash"]')
  await expect(card).toBeVisible()
  await expect(card).toContainText('It happened in 1966, after 1950')
})

test('the Island Stories switch is kept in the address', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore')
  await ready(page)
  const layer = page.locator('.mapLayers [data-layer="stories"]')
  await layer.getByRole('switch').uncheck()
  await expect(page).toHaveURL(/stories=0/)
  await expect(page.locator('[data-story-pin]')).toHaveCount(0)
  await expect(page.locator('[data-lm-pin].storied')).toHaveCount(0)
  await page.locator('.lmDirectory.panel-variant [data-landmark-row="tampa-general-hospital"]').click()
  await expect(page).toHaveURL(/landmark=tampa-general-hospital/)
  await expect(page).toHaveURL(/stories=0/)
  // The record still names its story with the pins off.
  await expect(page.locator('section[aria-labelledby="lm-stories"] [data-related-story="tampa-general-in-a-hurricane"]')).toBeAttached()
})

test('the year’s panel lists the stories set in it', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?year=1927')
  await ready(page)
  await page.getByRole('tab', { name: /About 1927/ }).click()
  const year = page.locator('[data-year-stories="1927"]')
  await expect(year.getByRole('heading', { name: 'Island Stories set in 1927' })).toBeVisible()
  await expect(year.locator('[data-year-story]')).toHaveCount(1)
  await year.locator('[data-year-story="making-the-islands"]').click()
  await expect(page).toHaveURL(/story=making-the-islands/)
  await expect(page).toHaveURL(/year=1927/)
  const card = page.locator('[data-story-card="making-the-islands"]')
  await expect(card).toBeVisible()
  // It is set in no one place, so the card says nothing of where.
  await expect(card.getByRole('heading', { name: 'Where it is set' })).toHaveCount(0)
})

test('on a phone the place’s own pin carries the story, and its record names it', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/explore')
  await expect(page.locator('[data-story-pin]').first()).toBeAttached()
  await expect(page.locator('[data-story-pin]:visible')).toHaveCount(0)
  const tgh = page.locator('[data-lm-pin="tampa-general-hospital"]')
  await expect(tgh).toHaveClass(/storied/)
  await expect(tgh).toHaveAttribute('aria-label', /Island Story: How do you evacuate a hospital on an island\?/)
  await expect(page.locator('[data-lm-pin="hotel-mirasol"]')).not.toHaveClass(/storied/)
  await page.goto('/explore?landmark=tampa-general-hospital')
  await expect(page.locator('section[aria-labelledby="lm-stories"] [data-related-story="tampa-general-in-a-hurricane"]')).toBeAttached()
  // An address with a story opens its card on a phone too.
  await page.goto('/explore?story=tampa-general-in-a-hurricane')
  await expect(page.locator('[data-story-card="tampa-general-in-a-hurricane"]')).toBeVisible()
})

test('a place page names the Island Stories set at it', async ({ page }) => {
  await offline(page)
  await page.goto('/places/f-4c-phantom-crash-1966')
  await expect(page.locator('[data-place-story="f-4c-phantom-crash"]')).toHaveAttribute('href', '/stories/f-4c-phantom-crash')
  await page.goto('/places/coliseum-fire-1967')
  await expect(page.locator('[data-place-story="davis-islands-coliseum"]')).toHaveText('Read the Island Story: The last crowd at the Davis Islands Coliseum')
  await page.goto('/places/tampa-police-helicopter-crash-1971')
  await expect(page.locator('h1')).toBeVisible()
  await expect(page.locator('[data-place-story]')).toHaveCount(0)
})

test('a pinned story’s page opens it on the map, in its card', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/stories/tampa-general-in-a-hurricane')
  const link = page.locator('[data-story-map="tampa-general-in-a-hurricane"]')
  await expect(link).toHaveText('See it on the map')
  await expect(link).toHaveAttribute('href', '/explore?story=tampa-general-in-a-hurricane')
  await link.click()
  await expect(page.locator('[data-story-card="tampa-general-in-a-hurricane"]')).toBeVisible()
  // A story set in no one place keeps its year.
  await page.goto('/stories/making-the-islands')
  await expect(page.locator('[data-story-map="making-the-islands"]')).toHaveAttribute('href', '/explore?year=1927')
})
