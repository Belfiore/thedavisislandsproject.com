import { test, expect, type Page } from '@playwright/test'

// The site's one photo viewer (components/viewer), on /branding, /archive/[id] and the Village.
// Repository images are answered here with drawings of a known shape, so these tests never depend on
// a library's server: a tall page (600 by 1400) for the Internet Archive, a wide print (800 by 600)
// for the county library.
const drawing = (w: number, h: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#d8c9a3"/><rect y="${h - 40}" width="${w}" height="40" fill="#b5462b"/></svg>`

/** Answers the repositories, and records every full-resolution request. */
async function repositories(page: Page) {
  const full: string[] = []
  await page.route(/^https:\/\/archive\.org\/download\//, (route) => {
    if (!/_w\d+\.jpg$/.test(route.request().url())) full.push(route.request().url())
    return route.fulfill({ contentType: 'image/svg+xml', body: drawing(600, 1400) })
  })
  await page.route(/^https:\/\/digitalcollections\.hcplc\.org\/iiif\//, (route) => {
    if (route.request().url().includes('/full/full/')) full.push(route.request().url())
    return route.fulfill({ contentType: 'image/svg+xml', body: drawing(800, 600) })
  })
  await page.route(
    /^https:\/\/(digitalcommons\.usf\.edu|ark\.digitalcommonwealth\.org|upload\.wikimedia\.org|thumb\.wikimedia\.org)\//,
    (route) => route.fulfill({ contentType: 'image/svg+xml', body: drawing(1000, 650) }),
  )
  return full
}

const box = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!
/** The fraction across and down the picture that sits under a point of the window. */
const fraction = (b: { x: number; y: number; width: number; height: number }, x: number, y: number) => ({
  u: (x - b.x) / b.width,
  v: (y - b.y) / b.height,
})

const sizes = [
  { name: 'laptop', width: 1280, height: 720 },
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'full HD', width: 1920, height: 1080 },
  { name: 'iPad portrait', width: 768, height: 1024 },
  { name: 'iPhone portrait', width: 390, height: 844 },
]

for (const size of sizes) {
  test(`the bottom of a tall page is visible in the viewer and in the archive mats · ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height })
    await repositories(page)
    // The February 1925 Suniland advertisement, a full page.
    await page.goto('/branding?item=ast-9749')
    const picture = page.locator('dialog.lightbox .zoomImage[data-ready="true"] img')
    await expect(picture).toBeVisible()
    const image = await picture.boundingBox()
    const stage = await box(page, '.lightboxStage')
    const foot = await box(page, '.lightboxFoot')
    // The whole page is inside the stage: its bottom is above the caption and the controls.
    expect(image!.y).toBeGreaterThanOrEqual(stage.y - 0.5)
    expect(image!.y + image!.height).toBeLessThanOrEqual(stage.y + stage.height + 0.5)
    expect(image!.y + image!.height).toBeLessThanOrEqual(foot.y + 0.5)
    expect(image!.x).toBeGreaterThanOrEqual(stage.x - 0.5)
    expect(image!.x + image!.width).toBeLessThanOrEqual(stage.x + stage.width + 0.5)
    // It fills the stage's height: fitted, not left small.
    expect(image!.height).toBeGreaterThan(stage.height - 2)
    // The Enlarge button never covers the picture.
    const enlarge = await page.getByRole('button', { name: 'Enlarge', exact: true }).boundingBox()
    expect(enlarge!.y).toBeGreaterThanOrEqual(image!.y + image!.height - 0.5)

    // In the archive grid every piece sits whole inside its mat.
    await page.keyboard.press('Escape')
    await expect(page.locator('dialog.lightbox')).toBeHidden()
    await page.locator('.archiveGrid').scrollIntoViewIfNeeded()
    const card = page.locator('a.archiveCard[data-item="ast-9749"] .mat img')
    await expect(card).toBeVisible()
    await expect.poll(() => card.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
    const outside = await page.$$eval('.archiveCard .mat, .piece .mat', (mats) =>
      mats.filter((mat) => {
        const img = mat.querySelector('img')
        if (!img || !img.naturalWidth) return false
        const m = mat.getBoundingClientRect()
        const r = img.getBoundingClientRect()
        // The drawn picture, after "contain", must lie inside the mat.
        const k = Math.min(r.width / img.naturalWidth, r.height / img.naturalHeight)
        const w = img.naturalWidth * k
        const h = img.naturalHeight * k
        const left = r.left + (r.width - w) / 2
        const top = r.top + (r.height - h) / 2
        return left < m.left - 0.5 || top < m.top - 0.5 || left + w > m.right + 0.5 || top + h > m.bottom + 0.5
      }).length,
    )
    expect(outside).toBe(0)
    expect(await card.evaluate((img) => getComputedStyle(img).objectFit)).toBe('contain')
  })
}

test('the picture is at its size from the first frame, and does not shrink when its controls come', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await repositories(page)
  // This page already shows the picture, so in the viewer it is there at once, before the footer has its controls.
  await page.goto('/archive/7769')
  await page.getByRole('button', { name: 'Enlarge photograph' }).waitFor()
  const sizes = await page.evaluate(
    () =>
      new Promise<string[]>((done) => {
        const seen = new Set<string>()
        let frames = 0
        // Before the dialog opens everything in it measures nothing.
        const look = () => {
          const r = document.querySelector('.zoomImage[data-ready="true"] img')?.getBoundingClientRect()
          if (r?.width) seen.add(`${r.width.toFixed(1)} x ${r.height.toFixed(1)}`)
          return !!r?.width
        }
        const frame = () => {
          if (look()) frames++
          if (frames < 40) requestAnimationFrame(frame)
          else done([...seen])
        }
        // At each change of the page as well as each frame: the wrong size may last less than one.
        new MutationObserver(look).observe(document.body, { subtree: true, childList: true, attributes: true })
        ;[...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Enlarge photograph' || b.textContent?.trim() === 'Enlarge photograph')!.click()
        requestAnimationFrame(frame)
      }),
  )
  expect(sizes).toHaveLength(1)
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Enlarge' })).toBeVisible()
})

test('click zooms to 2.5x on the point clicked, the mouse pans with no gap, and a click zooms out', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await repositories(page)
  // This print page already shows the library's full-size file, so there is nothing larger to fetch.
  await page.goto('/archive/7769')
  await page.getByRole('button', { name: 'Enlarge photograph' }).click()
  const viewer = page.getByRole('dialog')
  const zoom = viewer.locator('.zoomImage[data-ready="true"]')
  await expect(zoom).toBeVisible()
  const picture = zoom.locator('img')
  expect(await zoom.evaluate((el) => getComputedStyle(el).cursor)).toBe('zoom-in')

  const rest = (await picture.boundingBox())!
  const x = rest.x + rest.width * 0.42
  const y = rest.y + rest.height * 0.56
  const before = fraction(rest, x, y)
  await page.mouse.move(x, y)
  await page.mouse.click(x, y)
  await expect(zoom).toHaveAttribute('data-zoomed', 'true')
  await expect(viewer.locator('.zoomLevel')).toHaveText('250%')
  expect(await zoom.evaluate((el) => getComputedStyle(el).cursor)).toBe('zoom-out')
  const zoomed = (await picture.boundingBox())!
  expect(zoomed.width / rest.width).toBeCloseTo(2.5, 2)
  // The spot that was clicked is still under the pointer.
  const after = fraction(zoomed, x, y)
  expect(Math.abs(after.u - before.u)).toBeLessThan(0.005)
  expect(Math.abs(after.v - before.v)).toBeLessThan(0.005)

  // Moving the mouse pans: at each stage edge, that edge of the picture meets it, and never a gap.
  const stage = await box(page, '.lightboxStage')
  const covers = async () => {
    const r = (await picture.boundingBox())!
    expect(r.x).toBeLessThanOrEqual(stage.x + 0.5)
    expect(r.y).toBeLessThanOrEqual(stage.y + 0.5)
    expect(r.x + r.width).toBeGreaterThanOrEqual(stage.x + stage.width - 0.5)
    expect(r.y + r.height).toBeGreaterThanOrEqual(stage.y + stage.height - 0.5)
    return r
  }
  await page.mouse.move(stage.x + stage.width - 0.5, stage.y + stage.height - 0.5, { steps: 8 })
  let r = await covers()
  expect(Math.abs(r.x + r.width - (stage.x + stage.width))).toBeLessThan(2)
  expect(Math.abs(r.y + r.height - (stage.y + stage.height))).toBeLessThan(2)
  await page.mouse.move(stage.x + stage.width * 0.7, stage.y + stage.height * 0.3, { steps: 8 })
  await covers()
  await page.mouse.move(stage.x, stage.y, { steps: 8 })
  r = await covers()
  expect(Math.abs(r.x - stage.x)).toBeLessThan(2)
  expect(Math.abs(r.y - stage.y)).toBeLessThan(2)
  // Back where the click happened, the clicked spot is under the pointer again.
  await page.mouse.move(x, y, { steps: 8 })
  const back = fraction((await picture.boundingBox())!, x, y)
  expect(Math.abs(back.u - before.u)).toBeLessThan(0.005)
  expect(Math.abs(back.v - before.v)).toBeLessThan(0.005)

  // Click again: the whole picture, fitted, as before.
  await page.mouse.click(x, y)
  await expect(zoom).toHaveAttribute('data-zoomed', 'false')
  const out = (await picture.boundingBox())!
  expect(out.x).toBeCloseTo(rest.x, 0)
  expect(out.y).toBeCloseTo(rest.y, 0)
  expect(out.width).toBeCloseTo(rest.width, 0)

  // The wheel zooms around the pointer, between 1x and 4x.
  for (let i = 0; i < 20; i++) await page.mouse.wheel(0, -120)
  await expect(viewer.locator('.zoomLevel')).toHaveText('400%')
  for (let i = 0; i < 30; i++) await page.mouse.wheel(0, 120)
  await expect(viewer.locator('.zoomLevel')).toHaveText('100%')

  // Enlarge does what a click at the centre does.
  await viewer.getByRole('button', { name: 'Enlarge' }).click()
  await expect(viewer.locator('.zoomLevel')).toHaveText('250%')
  const centred = fraction((await picture.boundingBox())!, stage.x + stage.width / 2, stage.y + stage.height / 2)
  expect(centred.u).toBeCloseTo(0.5, 2)
  expect(centred.v).toBeCloseTo(0.5, 2)
  await viewer.getByRole('button', { name: 'Fit to window' }).click()
  await expect(zoom).toHaveAttribute('data-zoomed', 'false')
})

test('Esc zooms out first, then closes the viewer; the full-size page loads only on zoom', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const full = await repositories(page)
  await page.goto('/branding')
  await page.locator('.archiveGrid [data-item="ast-9749"]').click()
  await expect(page).toHaveURL(/\?item=ast-9749$/)
  const zoom = page.locator('dialog.lightbox .zoomImage[data-ready="true"]')
  await expect(zoom).toBeVisible()
  const r = (await zoom.locator('img').boundingBox())!
  expect(full).toHaveLength(0)
  await expect(zoom.locator('img')).toHaveAttribute('src', /page\/n3_w1400\.jpg$/)
  await page.mouse.click(r.x + r.width / 2, r.y + r.height * 0.8)
  await expect(zoom).toHaveAttribute('data-zoomed', 'true')
  // The larger file is asked for only now, and takes the place of the preview once it arrives.
  await expect.poll(() => full).toEqual(['https://archive.org/download/suniland_1925-02_1_5/page/n3.jpg'])
  await expect(zoom.locator('img')).toHaveAttribute('src', /page\/n3\.jpg$/)
  await expect(zoom).toHaveAttribute('data-zoomed', 'true')
  await page.keyboard.press('Escape')
  await expect(zoom).toHaveAttribute('data-zoomed', 'false')
  await expect(page.locator('dialog.lightbox')).toBeVisible()
  await expect(page).toHaveURL(/\?item=ast-9749$/)
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog.lightbox')).toBeHidden()
  await expect(page).toHaveURL(/\/branding$/)
})

test('on a touch screen a double tap zooms at that point and another zooms out', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  })
  const page = await context.newPage()
  await repositories(page)
  await page.goto('/archive/7769')
  await page.getByRole('button', { name: 'Enlarge photograph' }).tap()
  const zoom = page.locator('dialog .zoomImage[data-ready="true"]')
  await expect(zoom).toBeVisible()
  const rest = (await zoom.locator('img').boundingBox())!
  const x = rest.x + rest.width * 0.4
  const y = rest.y + rest.height * 0.5
  await page.touchscreen.tap(x, y)
  await page.touchscreen.tap(x, y)
  await expect(zoom).toHaveAttribute('data-zoomed', 'true')
  const zoomed = (await zoom.locator('img').boundingBox())!
  expect(zoomed.width / rest.width).toBeCloseTo(2.5, 2)
  await page.waitForTimeout(400)
  await page.touchscreen.tap(x, y)
  await page.touchscreen.tap(x, y)
  await expect(zoom).toHaveAttribute('data-zoomed', 'false')
  await context.close()
})

// The footer's controls and caption, and the stage above them, to a tenth of a pixel. Each button is measured by
// itself: on a phone the row they share is as wide as the window whatever they do.
const footer = (page: Page) =>
  page.evaluate(() =>
    [
      ...document.querySelectorAll(
        ['Stage', 'Caption', 'Controls', 'Controls .zoomLevel', 'Controls button'].map((s) => 'dialog[open] .lightbox' + s).join(),
      ),
    ].map((el) => {
      const r = el.getBoundingClientRect()
      const name = el.getAttribute('aria-label') ?? el.className
      return [name, ...[r.x, r.y, r.width, r.height].map((n) => Math.round(n * 10) / 10)].join(' ')
    }),
  )

for (const { name, path, open, steps } of [
  { name: 'one photograph', path: '/archive/7769', open: 'Enlarge photograph', steps: false },
  { name: 'with previous and next', path: '/branding?item=ast-9749', open: null, steps: true },
]) {
  test(`zooming never moves the controls or the caption · ${name}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await repositories(page)
    await page.goto(path)
    if (open) await page.getByRole('button', { name: open }).click()
    const viewer = page.locator('dialog.lightbox')
    await expect(viewer.locator('.zoomImage[data-ready="true"]')).toBeVisible()
    await expect(viewer.locator('.lightboxCaption')).not.toBeEmpty()
    await expect(viewer.locator('.stepControls')).toHaveCount(steps ? 1 : 0)
    await page.evaluate(() => document.fonts.ready)
    for (const [width, height] of [
      [1440, 900],
      [1024, 768],
      [768, 1024],
      [414, 896],
      [390, 844],
      [360, 740],
      [320, 568],
    ]) {
      await page.setViewportSize({ width, height })
      const rest = await footer(page)
      // The names stay whole on a phone, where the button shows only "Fit".
      await viewer.getByRole('button', { name: 'Enlarge', exact: true }).click()
      await expect(viewer.locator('.zoomLevel')).toHaveText('250%')
      const fit = viewer.getByRole('button', { name: 'Fit to window', exact: true })
      await expect(fit).toBeVisible()
      expect(await footer(page), `zoomed at ${width} px`).toEqual(rest)
      await fit.click()
      await expect(viewer.locator('.zoomLevel')).toHaveText('100%')
      expect(await footer(page), `at rest again at ${width} px`).toEqual(rest)
      // Every control on one row, so a phone's picture does not give up a second one. 320 px has no room for that.
      if (width >= 360) expect((await box(page, 'dialog[open] .lightboxControls')).height, `one row at ${width} px`).toBe(44)
    }
  })
}
