import { test, expect, type Page } from '@playwright/test'


// Helen Wainwright on the 1926 map: drawn only that year, a click opens her story, and reduced
// motion holds her still. She uses the atlas's one loop; map-life.spec.ts already counts that loop.
const canvas = (page: Page) => page.locator('.stage canvas')
const pin = (page: Page) => page.locator('[data-wainwright-pin="helen-wainwright"]')

test('she is drawn in 1926 and in no other year, and a click opens her story', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?year=1926&atlasflow=1&atlaslevel=2')
  await expect(canvas(page)).toHaveAttribute('data-wainwright', /moving|still/, { timeout: 30000 })
  await expect(pin(page)).toBeVisible()
  await expect(page.locator('[data-wainwright-caption]')).toContainText('no surveyed course')
  await expect(page.locator('[data-wainwright-caption]')).toContainText("paper's, not the swim's")
  await expect(page.locator('[data-story-pin="helen-wainwright"]')).toHaveCount(0)
  await pin(page).click()
  await expect(page).toHaveURL(/story=helen-wainwright/)
  await expect(page).toHaveURL(/year=1926/)
  await expect(page.locator('[data-story-card="helen-wainwright"]')).toBeVisible()
  await expect(page.locator('[data-wainwright-story]')).toContainText('illustration')

  await page.goto('/explore?year=1927')
  await expect(page.locator('[data-lm-pin]:visible').first()).toBeVisible()
  await expect(pin(page)).toHaveCount(0)
  await expect(page.locator('[data-wainwright-caption]')).toHaveCount(0)

  await page.goto('/explore?year=1925')
  await expect(page.locator('[data-lm-pin]:visible').first()).toBeVisible()
  await expect(pin(page)).toHaveCount(0)

  await page.goto('/explore')
  await expect(page.locator('[data-lm-pin]:visible').first()).toBeVisible()
  await expect(pin(page)).toHaveCount(0)
})

test('with reduced motion she stays drawn and does not swim', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?year=1926')
  await expect(canvas(page)).toHaveAttribute('data-wainwright', 'still', { timeout: 30000 })
  await expect(pin(page)).toBeVisible()
  const first = await pin(page).evaluate((el) => el.style.transform)
  await page.waitForTimeout(1200)
  const later = await pin(page).evaluate((el) => el.style.transform)
  expect(later).toBe(first)
})

test('on a phone she is drawn in 1926, with her caption, and a tap opens her story', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/explore?year=1926&atlasflow=1&atlaslevel=2')
  await expect(canvas(page)).toHaveAttribute('data-wainwright', /moving|still/, { timeout: 30000 })
  await expect(pin(page)).toBeVisible()
  await expect(page.locator('[data-wainwright-caption]')).toBeVisible()
  await pin(page).click()
  await expect(page.locator('[data-story-card="helen-wainwright"]')).toBeVisible()
})

test('the Island Stories switch hides her with the other stories', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?year=1926&stories=0')
  await expect(page.locator('[data-lm-pin]:visible').first()).toBeVisible()
  await expect(pin(page)).toHaveCount(0)
  await expect(page.locator('[data-wainwright-caption]')).toHaveCount(0)
})

for (const [width, height] of [[1440, 900], [768, 1024], [390, 844], [320, 568], [667, 375]]) {
  test(`her caption hides no pin and no button, and she passes under the map’s buttons, at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/explore?year=1926&atlasflow=0&atlaslevel=2')
    const caption = page.locator('[data-wainwright-caption]')
    await expect(caption).toBeVisible({ timeout: 30000 })
    await expect(page.locator('[data-lm-pin]:visible').first()).toBeVisible()
    // What the caption lies over, once the map has come to rest: none of the pins, their labels or the controls.
    const under = () =>
      caption.evaluate((el) => {
        const c = el.getBoundingClientRect()
        const others = '.landNote, .controls button, .lmDirectory.floating, .dockYear, .hint, [data-lm-pin], .lmPinLabel, .osm'
        return [...el.closest('.mapWrap')!.querySelectorAll<HTMLElement>(others)]
          .filter((other) => other.checkVisibility({ visibilityProperty: true }) && !other.closest('[data-wainwright-pin]'))
          .filter((other) => {
            const r = other.getBoundingClientRect()
            return r.width > 1 && r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top
          })
          .map((other) => other.className + ' ' + other.textContent)
      })
    await expect.poll(under).toEqual([])
    // Her button brought over the map's own: the press is the map's.
    const zoom = page.getByRole('button', { name: 'Zoom in' })
    const topmost = await zoom.evaluate((el) => {
      const pin = document.querySelector<HTMLElement>('[data-wainwright-pin]')!
      const to = el.getBoundingClientRect(),
        from = pin.getBoundingClientRect()
      const x = to.left + to.width / 2,
        y = to.top + to.height / 2
      pin.style.marginLeft = x - from.left - from.width / 2 + 'px'
      pin.style.marginTop = y - from.top - from.height / 2 + 'px'
      return el.contains(document.elementFromPoint(x, y))
    })
    expect(topmost).toBe(true)
  })
}
