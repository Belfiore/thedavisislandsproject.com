import { test, expect } from '@playwright/test'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import sharp from 'sharp'

// The light the atlas is drawn in is worked out from a sun (src/atlas/light.ts). Given no time
// of day it is drawn under one fixed sun, and that picture must not drift: survey colours are
// read off it. This draws the Village close-up and compares the middle of the map with a kept
// picture. tests/light.test.ts checks the numbers; this checks what reaches the screen.
//
// The kept picture was drawn on a processor (SOFTWARE_GL=1), where every run gives the same
// pixels. A graphics card smooths edges a little differently, so the comparison allows for
// that and still fails on a change of light: one step of exposure moves the mean by 8 or more.
// When the drawing itself is changed on purpose, draw the picture again with UPDATE_GOLDEN=1
// and look at it before keeping it.
const golden = join(__dirname, 'golden', 'village-light.png')
// `at=fixed` is that fixed sun: with no `at` the page opens at the real time in Tampa.
const view = '/explore?cam=414,-498,17,24,52&atlaslevel=0&at=fixed'

test('The Village is drawn in the same light as the kept picture', async ({ page }) => {
  test.setTimeout(120000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.text().includes('Shader Error')) errors.push(m.text())
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(view)
  const canvas = page.locator('canvas').first()
  await expect(canvas).toBeVisible()
  // Only the drawing is compared: names and pins over it are set in type, which differs by machine.
  // A rule, not a pass over what is there now: a pin that arrives after this is hidden as well.
  await canvas.evaluate((el) => {
    el.parentElement!.setAttribute('data-kept-picture', '')
    const rule = document.createElement('style')
    rule.textContent = '[data-kept-picture] > :not(canvas) { visibility: hidden !important }'
    document.head.append(rule)
  })
  const box = (await canvas.boundingBox())!
  const clip = { x: Math.round(box.x + box.width / 2 - 300), y: Math.round(box.y + box.height / 2 - 200), width: 600, height: 400 }
  // The island's buildings arrive after the first view: wait until two pictures in a row are the same.
  let shot = await page.screenshot({ clip })
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(1500)
    const next = await page.screenshot({ clip })
    const same = next.equals(shot)
    shot = next
    if (same && i >= 2) break
  }
  expect(errors).toEqual([])
  if (process.env.UPDATE_GOLDEN || !existsSync(golden)) {
    mkdirSync(dirname(golden), { recursive: true })
    writeFileSync(golden, shot)
    test.skip(!process.env.UPDATE_GOLDEN, 'No kept picture: one was written. Look at it, and run again.')
    return
  }
  const [now, kept] = await Promise.all([shot, golden].map((image) => sharp(image).removeAlpha().raw().toBuffer({ resolveWithObject: true })))
  expect([now.info.width, now.info.height]).toEqual([kept.info.width, kept.info.height])
  let sum = 0,
    far = 0
  const pixels = now.info.width * now.info.height
  for (let p = 0; p < pixels; p++) {
    let most = 0
    for (let c = 0; c < 3; c++) {
      const d = Math.abs(now.data[p * 3 + c] - kept.data[p * 3 + c])
      sum += d
      most = Math.max(most, d)
    }
    if (most > 40) far++
  }
  const mean = sum / (pixels * 3)
  // The same light: under 2.5 of 255 on average, and fewer than one pixel in 25 far from the kept one.
  expect(mean, `mean difference ${mean.toFixed(2)} of 255`).toBeLessThan(2.5)
  expect(far / pixels, `${((100 * far) / pixels).toFixed(2)}% of pixels far from the kept picture`).toBeLessThan(0.04)
})
