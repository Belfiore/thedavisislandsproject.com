import { test, expect, type Page } from '@playwright/test'

// The island identity in the header, the explorer's name pills and resizable story panel, and the
// Places directory. Archive images are refused: none of this depends on them.
const offline = (page: Page) =>
  page.route(/digitalcollections\.hcplc\.org|wikimedia\.org|digitalcommons\.usf\.edu/, (route) => route.abort())

test('the header logo keeps its size and clear space at every width', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/about')
  const logo = page.locator('header .brand img')
  await expect(logo).toHaveAttribute('src', '/brand/logo-header.svg')
  await expect(page.locator('footer .brand img')).toHaveAttribute('src', '/brand/logo-header-inverse.svg')
  for (const [width, height] of [
    [1440, 56],
    [1280, 56],
    [1024, 52],
    [768, 52],
    [390, 46],
  ]) {
    await page.setViewportSize({ width, height: 900 })
    const box = (await logo.boundingBox())!
    expect(Math.round(box.height), `logo at ${width}`).toBe(height)
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `scroll at ${width}`).toBe(width)
    // Where the links are in the bar, the first starts well clear of the logo.
    const first = page.locator('header nav a').first()
    if (await first.isVisible()) expect((await first.boundingBox())!.x - (box.x + box.width)).toBeGreaterThanOrEqual(32)
  }
  // Tab icon, home-screen icons and the manifest are the island's.
  await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute('href', /icon\.svg/)
  const manifest = await (await page.request.get('/manifest.webmanifest')).json()
  expect(manifest.theme_color).toBe('#114933')
  expect(manifest.icons.map((i: { src: string }) => i.src)).toContain('/brand/maskable-icon-512x512.png')
})

test('a name pill is a button that opens the story, and stays on for the open landmark', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore')
  const pill = page.locator('[data-lm-pin][data-labelled="1"] .lmPinLabel').first()
  await expect(pill).toBeVisible({ timeout: 20000 })
  const slug = await pill.evaluate((el) => el.closest<HTMLElement>('[data-lm-pin]')!.dataset.lmPin!)
  expect((await pill.boundingBox())!.height).toBeGreaterThanOrEqual(32)
  expect(await pill.evaluate((el) => getComputedStyle(el).cursor)).toBe('pointer')
  await pill.click()
  const drawer = page.locator(`[data-landmark-drawer="${slug}"]`)
  await expect(drawer).toBeVisible()
  const pin = page.locator(`[data-lm-pin="${slug}"]`)
  await expect(pin).toHaveAttribute('data-active', '1')
  await expect(pin.locator('.lmPinLabel')).toBeVisible()
  await expect(pin).toHaveAccessibleName(/.+/)
  // The keyboard reaches the same button.
  await drawer.getByRole('button', { name: 'Close landmark story' }).click()
  await expect(drawer).toHaveCount(0)
  await pin.focus()
  await page.keyboard.press('Enter')
  await expect(drawer).toBeVisible()
})

test('the story panel resizes, remembers its width, goes full screen and Esc steps back', async ({ page }) => {
  // This opens the map three times. With no graphics card, as on GitHub's machines, the processor
  // draws it, and the page can answer nothing for longer than the usual 12 s while it does. So the
  // waits that can meet that freeze are long ones.
  test.setTimeout(240000)
  const drawn = { timeout: 80000 }
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?landmark=merry-makers-club')
  const drawer = page.locator('[data-landmark-drawer="merry-makers-club"]')
  await expect(drawer).toBeVisible(drawn)
  const handle = page.getByRole('separator', { name: 'Resize the landmark panel' })
  // The handle reports the narrowest width until the panel has been measured, which on a busy
  // machine can come after the drawer is shown. Read the starting width once it is the panel's own.
  const panelWidth = async () => String(Math.round((await page.locator('.legend').boundingBox())!.width))
  await expect.poll(async () => (await handle.getAttribute('aria-valuenow')) === (await panelWidth()), drawn).toBe(true)
  const start = await handle.getAttribute('aria-valuenow')
  await handle.focus()
  await page.keyboard.press('End')
  await expect(handle).toHaveAttribute('aria-valuenow', String(Math.floor(1440 * 0.6)))
  await page.keyboard.press('Home')
  await expect(handle).toHaveAttribute('aria-valuenow', '360')
  await page.keyboard.press('ArrowRight')
  await expect(handle).toHaveAttribute('aria-valuenow', '384')
  await expect.poll(() => page.evaluate(() => localStorage.getItem('dip:landmark-panel-width'))).toBe('384')
  await expect.poll(async () => Math.round((await page.locator('.legend').boundingBox())!.width)).toBe(384)
  await handle.dblclick()
  await expect(handle).toHaveAttribute('aria-valuenow', start!)
  // Full screen is in the address; Esc shrinks, a second Esc closes.
  await drawer.getByRole('button', { name: 'Expand the record to full screen' }).click()
  await expect(page).toHaveURL(/view=full/)
  await expect(handle).toHaveCount(0)
  await expect.poll(async () => Math.round((await page.locator('.legend').boundingBox())!.width)).toBe(1440)
  await page.keyboard.press('Escape')
  await expect(page).not.toHaveURL(/view=full/)
  await expect(drawer).toHaveAttribute('data-view', 'side')
  await page.keyboard.press('Escape')
  await expect(drawer).toHaveCount(0, drawn)
  // A full-screen link opens full screen, and X closes it at once.
  await page.goto('/explore?landmark=merry-makers-club&view=full')
  await expect(drawer.getByRole('button', { name: 'Collapse the record to the side panel' })).toBeVisible(drawn)
  await drawer.getByRole('button', { name: 'Close landmark story' }).click()
  await expect(drawer).toHaveCount(0, drawn)
  // A phone keeps the bottom sheet, with no handle.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/explore?landmark=merry-makers-club')
  await expect(drawer).toBeVisible(drawn)
  await expect(page.locator('[data-lm-resize]')).toHaveCount(0, drawn)
})

test('Places counts each category, filters in the address and says when nothing matches', async ({ page }) => {
  await page.goto('/places')
  const rows = page.locator('[data-place-row]')
  const chips = page.getByRole('group', { name: 'Category' }).getByRole('button')
  const count = async (chip: ReturnType<typeof chips.first>) => Number(await chip.locator('span').textContent())
  // "All" counts every row, and each category chip counts its own rows.
  await expect(rows.first()).toBeVisible()
  const total = await count(chips.first())
  await expect(rows).toHaveCount(total)
  for (const chip of await chips.all()) {
    const n = await count(chip)
    expect(n).toBeGreaterThan(0)
    if ((await chip.getAttribute('data-category')) === null) continue
    await chip.click()
    await expect(page).toHaveURL(new RegExp('category=' + (await chip.getAttribute('data-category'))))
    await expect(rows).toHaveCount(n)
    await chip.click()
  }
  await page.getByRole('button', { name: 'Present', exact: true }).click()
  await expect(page).toHaveURL(/status=present/)
  await expect(page.locator('[data-place-row].isLost')).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Search places by name or address' }).fill('roy jenkins')
  await expect(rows.first()).toContainText('Roy Jenkins Pool')
  await page.getByRole('searchbox', { name: 'Search places by name or address' }).fill('zzzz')
  await expect(page.getByText('No places match. Try another category or clear the search.')).toBeVisible()
  await expect(page).toHaveURL(/q=zzzz/)
  await page.reload()
  await expect(page.getByText('No places match.', { exact: false })).toBeVisible()
  await page.locator('.pdEmpty').getByRole('button', { name: 'Clear filters' }).click()
  await expect(page).not.toHaveURL(/q=zzzz/)
  await expect(rows).toHaveCount(total)
  await expect(chips.first().locator('span')).toHaveText(String(total))
})
