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
