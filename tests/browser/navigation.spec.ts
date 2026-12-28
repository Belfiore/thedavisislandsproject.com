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
  await expect(panel.getByRole('link', { name: /Self-guided tour/ })).toContainText('Fourteen stops on foot, or eighteen by cart or car')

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

/**
 * Taps one of the header's buttons once, as the page becomes interactive: straight after React's
 * first commit, when the buttons answer, and before the effects that follow it. React names that
 * moment only to its developer tools, so this stands in for them. If it ever stops being named,
 * nothing is tapped and the tests below fail.
 *
 * Library pictures are left loading, as on a slow connection. One that has already failed makes
 * React run the effects within the commit, and then no tap can come before them.
 */
async function tapAsInteractive(page: Page, button: string) {
  await page.route(/digitalcollections\.hcplc\.org|wikimedia\.org|digitalcommons\.usf\.edu|archive\.org/, () => {})
  await page.addInitScript((button) => {
    let tapped = false
    const tap = () => document.querySelector<HTMLElement>(button)!.click()
    Object.assign(window, {
      __REACT_DEVTOOLS_GLOBAL_HOOK__: {
        supportsFiber: true,
        inject: () => 1,
        onCommitFiberUnmount() {},
        onCommitFiberRoot() {
          if (tapped) return
          tapped = true
          queueMicrotask(tap)
        },
      },
    })
  }, button)
}

// The archive is where this was found. The Village by its older address is the one page whose
// route the header corrects just after it has loaded.
for (const [path, here] of [
  ['/archive', '/archive'],
  ['/explore?view=village', '/village'],
]) {
  test(`Search opened as the page becomes interactive stays open · ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await tapAsInteractive(page, '.searchTrigger')
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    // The group's button and the mark on the page's own link show that the first effects have run.
    await expect(page.locator('header button.navGroupButton')).toHaveCount(2)
    await expect(page.locator(`#navigation a[href="${here}"]`)).toHaveAttribute('aria-current', 'page')
    const dialog = page.getByRole('dialog', { name: 'Search the project' })
    expect(await dialog.isVisible(), 'the dialog is still open').toBe(true)
    await dialog.getByRole('searchbox').fill('PA 6926')
    await expect(dialog.getByRole('link', { name: /Bay Isle Building/ })).toBeVisible()
  })

  test(`the phone menu opened as the page becomes interactive stays open · ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await tapAsInteractive(page, 'button.menu')
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await expect(page.locator('header button.navGroupButton')).toHaveCount(2)
    await expect(page.locator(`#navigation a[href="${here}"]`)).toHaveAttribute('aria-current', 'page')
    expect(await page.getByRole('navigation', { name: 'Main' }).isVisible(), 'the menu is still open').toBe(true)
    await expect(page.getByRole('button', { name: 'Close navigation' })).toHaveAttribute('aria-expanded', 'true')
  })
}

test('a change of page closes Search and the phone menu: a result, a menu link, Back and Forward', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/archive')
  const dialog = page.getByRole('dialog', { name: 'Search the project' })
  const nav = page.getByRole('navigation', { name: 'Main' })
  const search = async () => {
    await page.getByRole('button', { name: 'Search', exact: true }).click()
    await expect(dialog).toBeVisible()
  }
  const menu = async () => {
    await page.getByRole('button', { name: 'Open navigation' }).click()
    await expect(nav).toBeVisible()
  }

  await search()
  await dialog.getByRole('searchbox').fill('PA 6926')
  await dialog.getByRole('link', { name: /Bay Isle Building/ }).click()
  await expect(page).toHaveURL(/\/archive\/\d+$/)
  await expect(dialog).toBeHidden()
  await menu()
  await nav.getByRole('link', { name: 'About' }).click()
  await expect(page).toHaveURL(/\/about$/)
  await expect(nav).toBeHidden()

  // No link is followed here, so only the change of page can close them.
  await search()
  await page.goBack()
  await expect(page).toHaveURL(/\/archive\/\d+$/)
  await expect(dialog).toBeHidden()
  await menu()
  await page.goBack()
  await expect(page).toHaveURL(/\/archive$/)
  await expect(nav).toBeHidden()
  await search()
  await page.goForward()
  await expect(page).toHaveURL(/\/archive\/\d+$/)
  await expect(dialog).toBeHidden()
})

test('going between the map and its Village view closes Search', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/explore')
  // Interactive, so the router sees the new address.
  await expect(page.locator('header button.navGroupButton')).toHaveCount(2)
  await expect(page.locator('#nav-explore a[href="/explore"]')).toHaveAttribute('aria-current', 'page')
  await page.evaluate(() => history.pushState(null, '', '/explore?view=village'))
  await expect(page.locator('#nav-explore a[href="/village"]')).toHaveAttribute('aria-current', 'page')
  const dialog = page.getByRole('dialog', { name: 'Search the project' })
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await expect(dialog).toBeVisible()
  await page.goBack()
  await expect(page.locator('#nav-explore a[href="/explore"]')).toHaveAttribute('aria-current', 'page')
  await expect(dialog).toBeHidden()
})

// The account button shows between 1181 and 1500 pixels. Wider, its links stand in the row; narrower,
// they are in the phone menu.
test('the account menu opened as the page becomes interactive stays open', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await tapAsInteractive(page, '.accountIcon')
  await page.goto('/about', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('header button.navGroupButton')).toHaveCount(2)
  expect(await page.locator('#account-menu').isVisible(), 'the account menu is still open').toBe(true)
  await expect(page.getByRole('button', { name: 'Account options' })).toHaveAttribute('aria-expanded', 'true')
})

test('a press outside, Escape, a link in it and Back close the account menu', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/about')
  const button = page.getByRole('button', { name: 'Account options' })
  const menu = page.locator('#account-menu')
  const open = async () => {
    await button.click()
    await expect(menu).toBeVisible()
  }

  await open()
  await page.getByRole('heading', { level: 1 }).click()
  await expect(menu).toBeHidden()
  await open()
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(button).toBeFocused()
  await open()
  await menu.getByRole('link', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/auth\/sign-in\?/)
  await expect(menu).toBeHidden()
  // No press here, so only the change of page can close it.
  await open()
  await page.goBack()
  await expect(page).toHaveURL(/\/about$/)
  await expect(menu).toBeHidden()
})
