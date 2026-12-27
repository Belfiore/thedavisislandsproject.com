import { test, expect, type Page } from '@playwright/test'

// The header's Explore and Stories groups: disclosure buttons on a wide screen, labelled lists in
// the phone menu. Library pictures are refused so nothing waits on them.
const offline = (page: Page) =>
  page.route(/digitalcollections\.hcplc\.org|wikimedia\.org|digitalcommons\.usf\.edu|archive\.org/, (r) => r.abort())

const storyHrefs = ['/stories', '/stories/island', '/stories/residents']
const exploreHrefs = ['/explore', '/village', '/places', '/tour']

test('on a wide screen Stories opens a list of three ordinary links, by mouse or keyboard', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/about')
  const nav = page.getByRole('navigation', { name: 'Main' })
  const button = nav.getByRole('button', { name: 'Stories' })
  const panel = page.locator('#nav-stories')
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  await expect(button).toHaveAttribute('aria-controls', 'nav-stories')
  await expect(panel).toBeHidden()
  // A disclosure with plain links: no menu roles.
  await expect(page.locator('header [role="menu"], header [role="menuitem"]')).toHaveCount(0)

  // Hovering does not open it.
  await button.hover()
  await page.waitForTimeout(300)
  await expect(button).toHaveAttribute('aria-expanded', 'false')

  // Opening it moves nothing else in the header.
  const storms = nav.getByRole('link', { name: 'Storms' })
  const before = await storms.boundingBox()
  await button.click()
  await expect(button).toHaveAttribute('aria-expanded', 'true')
  await expect(panel).toBeVisible()
  expect(await storms.boundingBox()).toEqual(before)
  await expect(panel.getByRole('link')).toHaveCount(3)
  expect(await panel.getByRole('link').evaluateAll((all) => all.map((a) => a.getAttribute('href')))).toEqual(storyHrefs)

  // Escape closes it and leaves focus on the button.
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await expect(button).toBeFocused()

  // Keyboard: Enter opens, Tab walks the links, and leaving the group closes it.
  await page.keyboard.press('Enter')
  await expect(panel).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(panel.getByRole('link', { name: /Stories overview/ })).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(panel.getByRole('link', { name: /Resident Stories/ })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await expect(button).toBeFocused()
  await page.keyboard.press('Enter')
  for (let i = 0; i < 4; i++) await page.keyboard.press('Tab')
  await expect(nav.getByRole('link', { name: 'Storms' })).toBeFocused()
  await expect(panel).toBeHidden()

  // A click outside closes it.
  await button.click()
  await expect(panel).toBeVisible()
  await page.mouse.click(700, 600)
  await expect(panel).toBeHidden()

  // Following a link closes it, and the new page is marked as current.
  await button.click()
  await panel.getByRole('link', { name: /Island Stories/ }).click()
  await expect(page).toHaveURL(/\/stories\/island$/)
  await expect(panel).toBeHidden()
  await expect(page.locator('[data-nav-group="stories"]')).toHaveAttribute('data-current', 'true')
  await button.click()
  await expect(panel.getByRole('link', { name: /Island Stories/ })).toHaveAttribute('aria-current', 'page')
  await expect(panel.getByRole('link', { name: /Stories overview/ })).not.toHaveAttribute('aria-current', /.+/)

  // On one story's page, its collection is marked as the section you are in, not as this page.
  await page.goto('/stories/disappearance-of-d-p-davis')
  await button.click()
  await expect(panel.getByRole('link', { name: /Island Stories/ })).toHaveAttribute('aria-current', 'true')
  await expect(panel.getByRole('link', { name: /Resident Stories/ })).not.toHaveAttribute('aria-current', /.+/)
})

test('the header still fits in one row wherever the row is shown', async ({ page }) => {
  await offline(page)
  for (const width of [1181, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/stories')
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `width ${width}`).toBe(width)
    const button = page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Stories' })
    await expect(button).toBeVisible()
    const box = (await button.boundingBox())!
    expect(box.height).toBeGreaterThanOrEqual(24)
    await button.click()
    const panel = (await page.locator('#nav-stories').boundingBox())!
    expect(panel.x + panel.width, `panel inside the page at ${width}`).toBeLessThanOrEqual(width)
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `open at ${width}`).toBe(width)
    const explore = page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Explore' })
    await explore.click()
    await expect(page.locator('#nav-stories')).toBeHidden()
    const list = (await page.locator('#nav-explore').boundingBox())!
    expect(list.x, `Explore panel inside the page at ${width}`).toBeGreaterThanOrEqual(0)
    expect(list.x + list.width, `Explore panel inside the page at ${width}`).toBeLessThanOrEqual(width)
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `Explore open at ${width}`).toBe(width)
  }
})

test('Explore gathers the 3D map, the Village and the list of every place, and marks where you are', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/about')
  const nav = page.getByRole('navigation', { name: 'Main' })
  // The Village and the list of places are no longer links of their own in the row. The island
  // timeline follows the Explore group.
  expect(await nav.evaluate((el) => [...el.children].filter((c) => c.matches('a')).map((a) => a.getAttribute('href')))).toEqual([
    '/',
    '/timeline',
    '/houses',
    '/values',
    '/branding',
    '/storms',
    '/archive',
    '/about',
  ])
  const button = nav.getByRole('button', { name: 'Explore' })
  const panel = page.locator('#nav-explore')
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  await expect(button).toHaveAttribute('aria-controls', 'nav-explore')
  await expect(panel).toBeHidden()
  await button.click()
  await expect(panel).toBeVisible()
  expect(await panel.getByRole('link').evaluateAll((all) => all.map((a) => a.getAttribute('href')))).toEqual(exploreHrefs)
  // Each address says how it differs from the others.
  await expect(panel.getByRole('link', { name: /The 3D map/ })).toContainText('1879')
  await expect(panel.getByRole('link', { name: /The Village/ })).toContainText('The shops on East Davis Boulevard, from 1925 to today')
  await expect(panel.getByRole('link', { name: /Every place, as a list/ })).toContainText('All the places in one list')
  await expect(panel.getByRole('link', { name: /Self-guided tour/ })).toContainText('Eighteen historic stops')

  // One group open at a time: opening Stories closes Explore.
  await nav.getByRole('button', { name: 'Stories' }).click()
  await expect(panel).toBeHidden()
  await expect(page.locator('#nav-stories')).toBeVisible()
  await page.keyboard.press('Escape')

  // Following a link closes the list and marks the page.
  await button.click()
  await panel.getByRole('link', { name: /Every place, as a list/ }).click()
  await expect(page).toHaveURL(/\/places$/)
  await expect(panel).toBeHidden()
  await expect(page.locator('[data-nav-group="explore"]')).toHaveAttribute('data-current', 'true')
  await button.click()
  await expect(panel.getByRole('link', { name: /Every place, as a list/ })).toHaveAttribute('aria-current', 'page')
  await expect(panel.getByRole('link', { name: /The 3D map/ })).not.toHaveAttribute('aria-current', /.+/)

  // A place's record and the Village's business records belong to their section.
  await page.goto('/places/roy-jenkins-pool')
  await button.click()
  await expect(panel.getByRole('link', { name: /Every place, as a list/ })).toHaveAttribute('aria-current', 'true')
  await page.goto('/village/records')
  await button.click()
  await expect(panel.getByRole('link', { name: /The Village/ })).toHaveAttribute('aria-current', 'true')
  await expect(page.locator('[data-nav-group="stories"]')).not.toHaveAttribute('data-current', /.+/)
})

test('Skip to content moves focus to the main landmark', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/about')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('main#main')).toBeFocused()
})

test('without scripts, Explore is a link to the 3D map', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  await offline(page)
  await page.goto('/about')
  await expect(page.locator('[data-nav-group="explore"] a.navGroupButton')).toHaveAttribute('href', '/explore')
  await context.close()
})

for (const width of [390, 320]) {
  test(`the phone menu lists the Explore and Stories links under their labels · ${width}`, async ({ page }) => {
    await offline(page)
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/')
    const menu = page.getByRole('button', { name: 'Open navigation' })
    await menu.click()
    const nav = page.getByRole('navigation', { name: 'Main' })
    await expect(nav.getByRole('button', { name: 'Stories' })).toBeHidden()
    await expect(nav.locator('[data-nav-group="stories"] .navGroupLabel')).toBeVisible()
    await expect(nav.getByRole('list', { name: 'Stories' })).toBeVisible()
    for (const href of storyHrefs) await expect(nav.locator(`a[href="${href}"]`)).toBeVisible()
    await expect(nav.locator('[data-nav-group="explore"] .navGroupLabel')).toBeVisible()
    await expect(nav.getByRole('list', { name: 'Explore' })).toBeVisible()
    for (const href of exploreHrefs) await expect(nav.locator(`#nav-explore a[href="${href}"]`)).toBeVisible()
    for (const link of await nav.locator('#nav-explore a').all())
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(40)
    for (const link of await nav.locator('#nav-stories a').all())
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(40)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)

    // Escape closes the menu and returns focus to its button.
    await page.keyboard.press('Escape')
    await expect(nav).toBeHidden()
    await expect(page.getByRole('button', { name: 'Open navigation' })).toBeFocused()

    await page.getByRole('button', { name: 'Open navigation' }).click()
    await nav.locator('a[href="/stories/residents"]').click()
    await expect(page).toHaveURL(/\/stories\/residents$/)
    await expect(nav).toBeHidden()
    await page.getByRole('button', { name: 'Open navigation' }).click()
    await expect(nav.locator('a[href="/stories/residents"]')).toHaveAttribute('aria-current', 'page')
  })
}
