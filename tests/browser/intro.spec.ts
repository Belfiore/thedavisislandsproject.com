import { test, expect, type Page } from '@playwright/test'

// The first-visit intro on the homepage. Browser automation normally skips it, so the site's other
// specs are not held behind the animation; these tests present as an ordinary browser instead.
const asVisitor = (page: Page) =>
  page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }))
const offline = (page: Page) =>
  page.route(/digitalcollections\.hcplc\.org|wikimedia\.org|digitalcommons\.usf\.edu/, (route) =>
    route.abort(),
  )

test('the intro plays on a first visit and fills the screen in the clip colour', async ({
  page,
}) => {
  await offline(page)
  await asVisitor(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  const overlay = page.locator('.introSplash')
  await expect(overlay).toBeVisible()
  await expect(overlay).toHaveCSS('position', 'fixed')
  await expect(overlay).toHaveCSS('background-color', 'rgb(7, 46, 41)')
  const video = overlay.locator('video')
  await expect(video).toHaveAttribute('poster', '/media/intro-poster.webp')
  await expect(video).toHaveJSProperty('muted', true)
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0)
  // The page behind cannot scroll while it plays.
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe(
    'hidden',
  )
  // It ends by itself and fades away.
  await expect(overlay).toHaveCount(0, { timeout: 15000 })
  await expect(page.locator('h1')).toContainText('Davis Islands')
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).not.toBe(
    'hidden',
  )
  expect(await page.evaluate(() => sessionStorage.getItem('di_intro_seen'))).toBe('1')
})

test('Skip intro, and Escape, reveal the homepage, and a reload does not replay it', async ({
  page,
}) => {
  await offline(page)
  await asVisitor(page)
  await page.goto('/')
  const overlay = page.locator('.introSplash')
  await page.getByRole('button', { name: 'Skip intro' }).click()
  await expect(overlay).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Explore the island' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('link', { name: 'Explore the island' })).toBeVisible()
  await expect(overlay).toHaveCount(0)
  // A new tab is a new session: it plays again, and Escape skips it.
  const other = await page.context().newPage()
  await asVisitor(other)
  await other.goto('/')
  await expect(other.locator('.introSplash')).toBeVisible()
  await other.keyboard.press('Escape')
  await expect(other.locator('.introSplash')).toHaveCount(0)
})

test('the overlay is never in the way of the homepage for a returning visitor', async ({
  page,
}) => {
  await offline(page)
  await asVisitor(page)
  await page.addInitScript(() => sessionStorage.setItem('di_intro_seen', '1'))
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-intro-skip', '')
  await expect(page.locator('.introSplash')).toBeHidden()
})

test('reduced motion bypasses the intro', async ({ page }) => {
  await offline(page)
  await asVisitor(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('.introSplash')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Explore the island' })).toBeVisible()
})

test('a clip that fails to load fades out instead of trapping the visitor', async ({ page }) => {
  await offline(page)
  await asVisitor(page)
  await page.route('**/media/intro.mp4', (route) => route.abort())
  await page.goto('/')
  await expect(page.locator('.introSplash')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Explore the island' })).toBeVisible()
})

test('inner routes are not interrupted', async ({ page }) => {
  await offline(page)
  await asVisitor(page)
  await page.goto('/about')
  await expect(page.locator('.introSplash')).toHaveCount(0)
})
