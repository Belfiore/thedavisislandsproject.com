import { test, expect, type Page } from '@playwright/test'

// Back to an address reached by a plain fragment link: Skip to content, a page's own contents. The
// browser gives such an entry no router state, and Next's router ignores Back to it from another
// page, so the address changed and the other page stayed. src/components/fragment-history.tsx has
// the router write its state into the entry. Library pictures are refused so nothing waits on them.
const offline = (page: Page) =>
  page.route(
    /digitalcollections\.hcplc\.org|wikimedia\.org|digitalcommons\.usf\.edu|archive\.org/,
    (r) => r.abort(),
  )

const sizes = [
  ['wide', { width: 1440, height: 900 }],
  ['phone', { width: 390, height: 844 }],
] as const

/**
 * Opens a page once the router has taken it over. The router patches history.replaceState in the
 * same pass of effects that starts the site's fragment listener, so from then on both are in place.
 * Before that, a link still works as a plain link and loads its page whole, which hides the bug.
 */
async function open(page: Page, path: string) {
  await page.goto(path)
  await page.waitForFunction(() => !String(history.replaceState).includes('[native code]'))
  // A full reload would also show the right page. This mark shows the router brought it back.
  await page.evaluate(() => ((window as { kept?: boolean }).kept = true))
}
const kept = (page: Page) => page.evaluate(() => (window as { kept?: boolean }).kept === true)
const entries = (page: Page) => page.evaluate(() => history.length)
/**
 * True once the router's state is in the current entry. A reader takes a moment before following
 * the next link, and the router writes the state in that moment. Without the fix nothing ever
 * writes it; the wait then gives up and the test goes on to show what a reader sees.
 */
const settled = (page: Page) =>
  page
    .waitForFunction(() => history.state?.__NA === true, undefined, { timeout: 3000 })
    .then(
      () => true,
      () => false,
    )

for (const [name, size] of sizes) {
  test(`Back to the Skip to content address shows the About page (${name})`, async ({ page }) => {
    await offline(page)
    await page.setViewportSize(size)
    await open(page, '/about')
    const before = await entries(page)

    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/about#main$/)
    const ready = await settled(page)
    // The fragment link added one entry. The router's state went into it without adding another.
    expect(await entries(page)).toBe(before + 1)

    // Skip to content still takes the keyboard past the header: Tab reaches the first link in main.
    const card = page.locator('main a[href="/about/branding"]').first()
    await page.keyboard.press('Tab')
    await expect(card).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/about\/branding$/)
    await expect(page.locator('main h1')).toHaveText('The Project’s Visual Identity')

    await page.goBack()
    await expect(page).toHaveURL(/\/about#main$/)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Before the stories slip away' }),
    ).toBeVisible()
    await expect(page.locator('main h1')).toHaveCount(1)
    expect(await kept(page), 'the router showed the page, without a reload').toBe(true)
    expect(ready, 'the router state reached the Skip to content entry').toBe(true)

    // Forward still leads to the page that was followed, and nothing added an entry on the way.
    await page.goForward()
    await expect(page).toHaveURL(/\/about\/branding$/)
    await expect(page.locator('main h1')).toHaveText('The Project’s Visual Identity')
    expect(await entries(page)).toBe(before + 2)
    expect(await kept(page)).toBe(true)
  })

  test(`Back to a contents link's address shows its page (${name})`, async ({ page }) => {
    await offline(page)
    await page.setViewportSize(size)
    await open(page, '/about/branding')
    const before = await entries(page)

    const logos = page.locator('main a[href="#logos"]').first()
    await logos.click()
    await expect(page).toHaveURL(/\/about\/branding#logos$/)
    const ready = await settled(page)
    // Writing the router's state into the entry left the reader where the link took them.
    await expect(page.locator('#logos')).toBeInViewport()

    // The same link again, at the address already shown: the browser replaces the entry and fires
    // no hashchange. Chrome keeps the entry's state then, so Back below still finds it.
    await logos.click()
    await expect(page.locator('#logos')).toBeInViewport()
    expect(await entries(page)).toBe(before + 1)

    await page.locator('footer a[href="/sources"]').click()
    await expect(page).toHaveURL(/\/sources$/)
    await page.goBack()
    await expect(page).toHaveURL(/\/about\/branding#logos$/)
    await expect(page.locator('main h1')).toHaveText('The Project’s Visual Identity')
    expect(await kept(page), 'the router showed the page, without a reload').toBe(true)
    expect(ready, 'the router state reached the contents link entry').toBe(true)
    expect(await entries(page)).toBe(before + 2)
  })
}
