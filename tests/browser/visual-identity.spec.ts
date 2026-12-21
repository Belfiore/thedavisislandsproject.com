import { test, expect } from '@playwright/test'

// /about/branding: the project's own logo, colours, type, icons and files, and where the lettering
// comes from. Library pictures may not load on a test machine; nothing here waits on them.

test('the visual identity page sits under About and says where the lettering comes from', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/about')
  await page.locator('#main').getByRole('link', { name: 'The Project’s Visual Identity' }).click()
  await expect(page).toHaveURL(/\/about\/branding$/)
  await expect(page).toHaveTitle(/^The Project’s Visual Identity/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The Project’s Visual Identity')
  const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' })
  await expect(crumbs.getByRole('link', { name: 'About' })).toHaveAttribute('href', '/about')
  await expect(crumbs.locator('[aria-current="page"]')).toHaveText('Visual identity')
  // The header marks About as the current section.
  await expect(
    page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'About' }),
  ).toHaveAttribute('aria-current', 'page')

  for (const name of [
    'Where it comes from',
    'Logos',
    'Colour',
    'Type',
    'Favicon and device icons',
    'Using the logo',
    'Downloads',
  ])
    await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible()

  // The sources are shown as the records they are, with their library credit, beside the modern work.
  const origins = page.locator('#origins')
  await expect(origins.locator('[data-item="ast-2202"]')).toBeVisible()
  await expect(origins).toContainText('Burgert Brothers Photographic Collection')
  await expect(origins).toContainText('Suniland')
  await expect(origins).toContainText('not traced')
  await expect(origins.locator('.idLineage dt')).toHaveCount(6)

  // The typefaces are named for what they are, with no historical claim.
  const type = page.locator('#type')
  await expect(type).toContainText('Newsreader')
  await expect(type).toContainText('DM Sans')
  await expect(type).toContainText('no connection to the 1920s advertising')

  await expect(page.locator('.idOnward').getByRole('link', { name: /historical branding/i })).toHaveAttribute(
    'href',
    '/branding',
  )
  expect(errors).toEqual([])
})

test('every identity download is served', async ({ page, request }) => {
  await page.goto('/about/branding')
  const files = await page
    .locator('[data-download]')
    .evaluateAll((all) => [...new Set(all.map((a) => a.getAttribute('href')!))])
  expect(files.length).toBeGreaterThan(20)
  for (const href of files) {
    expect(href).toMatch(/^\/brand\//)
    const res = await request.get(href)
    expect(res.status(), href).toBe(200)
  }
  await expect(page.locator('#downloads [data-download]').first()).toHaveAttribute('download', '')
})

test('the visual identity page fits a phone and opens its sources in the lightbox', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/about/branding')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.locator('#origins [data-item="ast-2202"]').click()
  await expect(page).toHaveURL(/\/about\/branding\?item=ast-2202$/)
  const viewer = page.locator('dialog.brandViewer')
  await expect(viewer).toBeVisible()
  await expect(viewer.locator('.viewerFacts')).toContainText('Tampa-Hillsborough County Public Library')
  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()
  await expect(page).toHaveURL(/\/about\/branding$/)
})

// The device icons once pushed the page 46 px wider than a 320 px phone.
for (const width of [320, 768, 1024, 1920]) {
  test(`the visual identity page fits the screen · ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/about/branding')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  })
}
