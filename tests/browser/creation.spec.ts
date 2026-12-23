import { expect, test, type Page } from '@playwright/test'

// The Creation & Land Boom series in /stories. Repository images are answered with drawings of a
// known shape, so these journeys never depend on Wikimedia or the county library being reachable.
const drawing = (w: number, h: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#d8c9a3"/><rect y="${h - 40}" width="${w}" height="40" fill="#b5462b"/></svg>`
async function repositories(page: Page) {
  await page.route(/^https:\/\/(upload|thumb)\.wikimedia\.org\//, (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: drawing(1600, 1050) }),
  )
  await page.route(/^https:\/\/(digitalcollections\.hcplc\.org|archive\.org|ark\.digitalcommonwealth\.org)\//, (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: drawing(800, 1200) }),
  )
}
const series = '/stories/creation-1924-1926'
const slugs = [
  'two-muddy-islands',
  'the-promoter-and-the-machine',
  'raising-an-island',
  'three-hours-on-franklin-street',
  'stucco-arches-and-a-bridge',
  'one-third-built-and-gone-at-sea',
]
const noSideScroll = async (page: Page, width: number) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)

for (const size of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet portrait', width: 768, height: 1024 },
  { name: 'phone portrait', width: 390, height: 844 },
]) {
  test(`the series card leads to six chapters read in order with the rail and prev/next · ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height })
    await repositories(page)
    await page.goto('/stories/island')
    // The island stories keep their place under the featured series.
    await expect(page.locator('.stories h2 a')).toHaveCount(16)
    const card = page.locator('.seriesCard').filter({ has: page.getByRole('heading', { name: 'Creation & Land Boom' }) })
    await expect(card.getByRole('heading', { name: 'Creation & Land Boom' })).toBeVisible()
    await noSideScroll(page, size.width)
    await card.getByRole('link', { name: /Start with chapter 1/ }).click()
    for (const [i, slug] of slugs.entries()) {
      await expect(page).toHaveURL(new RegExp(`${series}/${slug}$`))
      const rail = page.getByRole('navigation', { name: 'Chapters in this series' })
      await expect(rail.locator('li')).toHaveCount(6)
      await expect(rail.locator('a[aria-current="page"]')).toHaveAttribute('href', `${series}/${slug}`)
      await expect(rail.locator('li[data-state="done"]')).toHaveCount(i)
      await expect(page.locator('.railCount')).toHaveText(`Chapter ${i + 1} of 6`)
      await expect(page.locator('h1')).toBeVisible()
      await noSideScroll(page, size.width)
      const nav = page.getByRole('navigation', { name: 'Previous and next chapter' })
      if (i < 5) await nav.locator('a[rel="next"]').click()
      else await expect(nav.locator('.nextChapter')).toHaveAttribute('href', '/stories/island')
    }
    await page.getByRole('navigation', { name: 'Previous and next chapter' }).locator('a[rel="prev"]').click()
    await expect(page).toHaveURL(new RegExp(`${slugs[4]}$`))
    // The rail jumps straight to any chapter.
    await page.getByRole('navigation', { name: 'Chapters in this series' }).locator(`a[href$="${slugs[1]}"]`).click()
    await expect(page).toHaveURL(new RegExp(`${slugs[1]}$`))
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('The Promoter and the Machine')
  })
}

test('Myth vs. Record callouts start closed and open by click or keyboard', async ({ page }) => {
  await repositories(page)
  const expected: Record<string, string[]> = {
    'two-muddy-islands': ['Big and Little Grassy Key'],
    'raising-an-island': ['875 acres'],
    'three-hours-on-franklin-street': ['auction'],
    'stucco-arches-and-a-bridge': ['Tampa Yacht & Country Club', 'Columbus Drive'],
  }
  for (const [slug, myths] of Object.entries(expected)) {
    await page.goto(`${series}/${slug}`)
    const callouts = page.locator('details.mythRecord')
    await expect(callouts).toHaveCount(myths.length)
    for (const [i, myth] of myths.entries()) {
      const callout = callouts.nth(i)
      await expect(callout.locator('.mrText.myth')).toContainText(myth)
      await expect(callout.locator('.pill.myth')).toHaveText('Myth')
      await expect(callout.locator('.pill.record')).toHaveText('Record')
      await expect(callout.locator('.mrBody')).toBeHidden()
      await callout.locator('summary').click()
      await expect(callout.locator('.mrBody')).toBeVisible()
      await expect(callout.locator('.seriesRefs a').first()).toBeVisible()
    }
  }
  // Keyboard: Enter on the summary opens and closes it.
  await page.goto(`${series}/two-muddy-islands`)
  const summary = page.locator('details.mythRecord summary')
  await summary.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('details.mythRecord')).toHaveAttribute('open', '')
  await expect(page.locator('.mrBody')).toContainText('Grassy Key')
  await page.keyboard.press('Enter')
  await expect(page.locator('details.mythRecord')).not.toHaveAttribute('open', '')
})

test('a photograph opens whole in the shared viewer with its credit, steps, and closes with Esc', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await repositories(page)
  await page.goto(`${series}/two-muddy-islands`)
  const first = page.locator('.seriesFigure[data-asset="ast-9901"]')
  await expect(first.locator('[data-credit="license"]')).toHaveText('Public domain')
  await expect(first.locator('[data-credit="creator"]')).toContainText('Army Air Service')
  await expect(first.locator('[data-credit="repository"]')).toContainText('National Archives')
  await first.locator('.seriesPicture').click()
  const dialog = page.locator('dialog.lightbox[open]')
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('.lightboxCount')).toHaveText('1 of 2')
  await expect(dialog.locator('.pvCaption')).toContainText('NARA 18-AA-33-20')
  await expect(dialog.locator('.pvCaption')).toContainText('Public domain')
  // The whole picture sits inside the stage, above the caption: nothing is cut off.
  const picture = dialog.locator('.zoomImage[data-ready="true"] img')
  await expect(picture).toBeVisible()
  const image = (await picture.boundingBox())!
  const stage = (await dialog.locator('.lightboxStage').boundingBox())!
  const foot = (await dialog.locator('.lightboxFoot').boundingBox())!
  expect(image.y).toBeGreaterThanOrEqual(stage.y - 0.5)
  expect(image.y + image.height).toBeLessThanOrEqual(foot.y + 0.5)
  expect(image.x + image.width).toBeLessThanOrEqual(stage.x + stage.width + 0.5)
  await page.keyboard.press('ArrowRight')
  await expect(dialog.locator('.lightboxCount')).toHaveText('2 of 2')
  await expect(dialog.locator('.pvCaption')).toContainText('NARA 18-AA-33-26')
  // A click zooms on the spot; Esc zooms out, then closes.
  await dialog.locator('.zoomImage[data-ready="true"]').click()
  await expect(dialog.locator('.zoomToggle')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await expect(dialog.locator('.zoomToggle')).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog.lightbox[open]')).toHaveCount(0)
})

test('Creative Commons photographs carry attribution and a licence link, here and in the viewer', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await repositories(page)
  await page.goto(`${series}/stucco-arches-and-a-bridge`)
  for (const [id, licence] of [
    ['ast-9903', 'CC BY-SA 3.0'],
    ['ast-9904', 'CC BY 2.5'],
    ['ast-9907', 'CC BY-SA 4.0'],
  ]) {
    const link = page.locator(`.seriesFigure[data-asset="${id}"] a[rel~="license"]`)
    await expect(link).toHaveText(licence)
    await expect(link).toHaveAttribute('href', /^https:\/\/creativecommons\.org\/licenses\//)
  }
  await page.locator('.seriesFigure[data-asset="ast-9907"] .seriesPicture').click()
  const dialog = page.locator('dialog.lightbox[open]')
  await expect(dialog.locator('.pvCaption')).toContainText('James E. Scholz')
  await expect(dialog.locator('.pvCaption a[rel~="license"]')).toHaveText('CC BY-SA 4.0')
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog.lightbox[open]')).toHaveCount(0)
  await noSideScroll(page, 390)
})

test('the sources drawer lists every id and the timeline filters by years and evidence', async ({ page }) => {
  await repositories(page)
  await page.goto(`${series}/one-third-built-and-gone-at-sea`)
  const accounts = page.locator('section.accounts').filter({ hasText: 'What happened to D. P. Davis?' })
  await expect(accounts.locator('.accountGroup').first().locator('li')).toHaveCount(2)
  await expect(accounts.locator('.accountGroup').nth(1).locator('li')).toHaveCount(3)
  const drawer = page.locator('details#sources')
  await expect(drawer.locator('.drawerBody')).toBeHidden()
  await drawer.locator('summary').click()
  for (const id of ['clm-9924', 'clm-9925', 'clm-9929', 'cfl-9903', 'cfl-0004', 'src-9902', 'ast-9908'])
    await expect(drawer.locator('.drawerBody')).toContainText(id)
  // An id beside a paragraph jumps to its entry in the drawer.
  await page.goto(`${series}/one-third-built-and-gone-at-sea`)
  await page.locator('.seriesRefs a[href="#ev-clm-9924"]').first().click()
  await expect(page.locator('#ev-clm-9924')).toBeVisible()

  await page.goto(series)
  const timeline = page.locator('#timeline')
  const count = timeline.locator('.tlCount')
  await expect(count).toHaveText(/^45 of 45 events$/)
  await timeline.getByRole('button', { name: 'Before 1924' }).click()
  const before = Number((await count.textContent())!.split(' ')[0])
  expect(before).toBeGreaterThan(5)
  for (const row of await timeline.locator('.tlList li').all())
    expect(Number((await row.locator('.tlDate').textContent())!.match(/\d{4}/)![0])).toBeLessThan(1924)
  await timeline.getByRole('button', { name: 'Primary record' }).click()
  await expect(timeline.locator('.tlList li[data-evidence]:not([data-evidence="verified_primary_fact"])')).toHaveCount(0)
  await timeline.getByRole('button', { name: 'All years' }).click()
  await timeline.getByRole('button', { name: 'All evidence' }).click()
  await expect(count).toHaveText(/^45 of 45 events$/)
  for (const row of await timeline.locator('.tlList li').all()) {
    await expect(row.locator('.tlBadge.precision')).not.toBeEmpty()
    await expect(row.locator('.tlBadge.evidence')).not.toBeEmpty()
  }
})

test('with reduced motion the disclosures do not animate', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await repositories(page)
  await page.goto(`${series}/raising-an-island`)
  const duration = await page
    .locator('details.mythRecord .mrChevron')
    .evaluate((el) => getComputedStyle(el).transitionDuration)
  expect(duration).toBe('0s')
})

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false })
  test('every chapter reads in full and its photographs link to their archives', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await repositories(page)
    for (const slug of slugs) {
      await page.goto(`${series}/${slug}`)
      await expect(page.locator('.seriesText p').first()).toBeVisible()
      const pictures = page.locator('.seriesPicture')
      expect(await pictures.count()).toBeGreaterThan(0)
      for (const href of await pictures.evaluateAll((a) => a.map((x) => x.getAttribute('href'))))
        expect(href).toMatch(/^https:\/\//)
      await page.locator('details#sources summary').click()
      await expect(page.locator('details#sources [data-claim-id]').first()).toBeVisible()
      await noSideScroll(page, 390)
    }
  })
})
