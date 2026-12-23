import { test, expect } from '@playwright/test'

// The archive's pictures load from library hosts that a test machine may not reach. Nothing here
// waits on them: a piece that cannot load shows its typographic plate, with its title and date.

test('the branding exhibit is in the nav, in three parts, with the full archive', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Branding' })
    .click()
  await expect(page).toHaveURL(/\/branding$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(
    /^Historical branding, 1924 to the 1940s\s*: Selling the Dream$/,
  )
  await expect(page).toHaveTitle(/^Historical branding: Selling the Dream/)
  await expect(page.locator('.diptych [data-item]')).toHaveCount(2)
  // The project's own identity is a separate page, one link away.
  await expect(
    page.locator('.brandAcross').getByRole('link', { name: 'The Project’s Visual Identity' }),
  ).toHaveAttribute('href', '/about/branding')
  await expect(page.getByRole('heading', { name: 'The ads, 1924 and 1925' })).toBeVisible()
  await expect(page.locator('.adRun li')).toHaveCount(5)
  await expect(page.locator('.copyText')).toHaveCount(4)
  await expect(page.getByRole('heading', { name: 'Signs, photographs and postcards' })).toBeVisible()
  // The rooftop sign at 502 South Franklin Street, by day and lit at dusk, then the street.
  await expect(page.getByRole('heading', { name: 'The name on the roof' })).toBeVisible()
  await expect(page.locator('.signPair [data-item]')).toHaveCount(2)
  await expect(page.locator('.signPair [data-item="ast-2202"]')).toBeVisible()
  await expect(page.locator('.signPair [data-item="ast-2204"]')).toBeVisible()
  await expect(page.locator('.streetGrid .piece')).toHaveCount(4)
  // The page is only the historical branding: no logo files, swatches or downloads.
  await expect(page.locator('[data-download], #logos, #downloads, #colour')).toHaveCount(0)
  await expect(page.locator('.archiveCard')).toHaveCount(73)
  // Grid cards stay quiet: no credits, rights badges or archive links.
  await expect(page.locator('.archiveGrid .rightsPill, .archiveGrid a[href^="http"]')).toHaveCount(
    0,
  )
  // The link-only brochure is never loaded as a picture.
  await expect(page.locator('img[src*="oldtampaphotos"]')).toHaveCount(0)
  // Every picture sends no referrer to the library that holds it.
  for (const policy of await page
    .locator('.brandingPage img')
    .evaluateAll((all) => all.map((i) => i.getAttribute('referrerpolicy'))))
    expect(policy).toBe('no-referrer')
  expect(errors).toEqual([])
})

test('one control bar filters the archive by category, search and featured', async ({ page }) => {
  await page.goto('/branding')
  const bar = page.getByRole('search', { name: 'Filter the archive' })
  await bar.getByRole('button', { name: /Print Ads/ }).click()
  await expect(page.locator('.archiveCard')).toHaveCount(6)
  await bar.getByRole('button', { name: /^All/ }).click()
  await bar.getByLabel('Featured only').check()
  await expect(page.locator('.archiveCard')).toHaveCount(18)
  await bar.getByLabel('Featured only').uncheck()
  await bar.getByRole('searchbox').fill('mirasol')
  await expect(page.locator('.archiveCard')).toHaveCount(3)
  await expect(page.locator('.archiveCount')).toContainText('3 of 73 items')
  await bar.getByRole('searchbox').fill('no such thing')
  await expect(page.locator('.archiveEmpty')).toBeVisible()
  await page.getByRole('button', { name: 'Show everything' }).click()
  await expect(page.locator('.archiveCard')).toHaveCount(73)
})

test('the lightbox opens in place, steps with the arrow keys and closes with Esc', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/branding')
  await page.locator('.adRun [data-item="ast-9746"]').click()
  await expect(page).toHaveURL(/\/branding\?item=ast-9746$/)
  const viewer = page.locator('dialog.brandViewer')
  await expect(viewer).toBeVisible()
  await expect(viewer.getByRole('heading', { level: 2 })).toContainText('Suniland, October 1924')
  await expect(viewer.locator('.viewerCopy')).toContainText(
    'Tampa Tomorrow! Close Your Eyes and Visualize',
  )
  await expect(viewer.locator('.viewerFacts')).toContainText('Public Domain Mark 1.0')
  await expect(viewer.locator('.rightsPill')).toHaveText('Public domain')
  await expect(viewer.getByRole('link', { name: 'View original record' })).toHaveAttribute(
    'href',
    'https://archive.org/details/suniland_1924-10_1_1',
  )
  // ← and → stay within the run the item was opened from: the five Suniland pages.
  await expect(viewer.locator('.lightboxCount')).toContainText('1 of 5')
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(/item=ast-9747$/)
  await expect(viewer.getByRole('heading', { level: 2 })).toContainText('November 1924')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(page).toHaveURL(/item=ast-9750$/)
  await viewer.getByRole('button', { name: 'Copy link' }).click()
  await expect(viewer.getByRole('button', { name: 'Link copied' })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(
    /\/branding\?item=ast-9750$/,
  )
  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()
  await expect(page).toHaveURL(/\/branding$/)
})

test('a shared link opens its item, and a link-only item opens at its source', async ({ page }) => {
  await page.goto('/branding?item=ast-2220')
  const viewer = page.locator('dialog.brandViewer')
  await expect(viewer).toBeVisible()
  await expect(viewer.locator('.sourceCard')).toContainText('shown by link only')
  await expect(viewer.getByRole('link', { name: /Open at oldtampaphotos\.com/ })).toHaveAttribute(
    'href',
    'https://www.oldtampaphotos.com/davis-islands-sales-brochure-1924',
  )
  await expect(viewer.locator('.rightsPill')).toHaveText('All rights reserved · link only')
  // Where a statement comes from is in the sources, which open on a click.
  await expect(viewer.locator('.evidencePill')).toBeHidden()
  await viewer.locator('.viewerSources > summary').click()
  await expect(viewer.locator('.evidencePill')).toHaveText('From another website')
  await expect(viewer.locator('img')).toHaveCount(0)
  await viewer.getByRole('button', { name: /Close viewer/ }).click()
  await expect(viewer).toBeHidden()
  await expect(page).toHaveURL(/\/branding$/)
  // An unknown id opens nothing.
  await page.goto('/branding?item=ast-0000')
  await expect(viewer).toBeHidden()
})

test('the exhibit and its lightbox fit a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/branding')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.locator('[data-item="ast-9717"]').first().click()
  const viewer = page.locator('dialog.brandViewer')
  await expect(viewer).toBeVisible()
  await expect(viewer.getByRole('link', { name: 'View original record' })).toBeAttached()
  // The browser's Back button closes the lightbox, back to the page it was opened from.
  await page.goBack()
  await expect(viewer).toBeHidden()
  await expect(page).toHaveURL(/\/branding$/)
})

test('links to the identity sections that moved find them on /about/branding', async ({ page }) => {
  for (const id of ['logos', 'colour', 'icons', 'usage', 'downloads', 'origins']) {
    await page.goto(`/branding#${id}`)
    await expect(page).toHaveURL(new RegExp(`/about/branding#${id}$`))
    await expect(page.locator(`#${id}`)).toBeAttached()
  }
  // The exhibit's own sections stay where they are: no loop, no move.
  await page.goto('/branding#archive')
  await page.waitForTimeout(500)
  await expect(page).toHaveURL(/\/branding#archive$/)
  await page.goto('/about/branding#logos')
  await page.waitForTimeout(500)
  await expect(page).toHaveURL(/\/about\/branding#logos$/)
})
