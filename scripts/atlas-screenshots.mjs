// Pictures of the atlas at its fixed bookmarks (scripts/atlas-bookmarks.mjs), at a desktop and a
// phone size, for comparing one version of the scene with another. Not a test.
//
//   node scripts/atlas-screenshots.mjs --url http://127.0.0.1:3131 --out docs/pull-requests/x --prefix after
//   --bookmarks village,marina   only these; --sizes desktop   only this size
//   --query "atlaslevel=0"       more of the address, for every picture
//   --path "/explore?cam=..." --name close-up   one picture of an address that is not a bookmark
//   --clip x,y,w,h               only that part of the page, in CSS pixels
//   --scale 2                    device pixels per CSS pixel in the saved picture (default 2 on a
//                                desktop; a phone is always pictured at its own three)
//   --settle 7000                how long to let the view come to rest, in ms
//   --reduced                    with reduced motion, so the water and the wind stand still
//   --png                        lossless, for comparing pixels (the default is JPEG)
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { address, bookmarks, sizes } from './atlas-bookmarks.mjs'

const argv = process.argv.slice(2)
const flag = (name, fallback) => {
  const i = argv.indexOf('--' + name)
  if (i < 0) return fallback
  const v = argv[i + 1]
  return v === undefined || v.startsWith('--') ? true : v
}
const base = flag('url', 'http://127.0.0.1:3131')
const out = flag('out', '.local/atlas-screenshots')
const prefix = flag('prefix', 'shot')
const query = flag('query', '')
const settle = Number(flag('settle', 7000))
const only = flag('bookmarks', '')
const onlySizes = flag('sizes', '')
const path = flag('path', '')
const clip = flag('clip', '')
mkdirSync(out, { recursive: true })

const views = path ? [{ key: flag('name', 'view'), path }] : bookmarks.filter((b) => !only || String(only).split(',').includes(b.key))
const args = ['--enable-unsafe-swiftshader']
if (process.env.SOFTWARE_GL) args.push('--use-angle=swiftshader')
const browser = await chromium.launch({ args, channel: process.env.CHROME_CHANNEL || undefined, executablePath: process.env.CHROME_PATH || undefined })
for (const size of sizes.filter((s) => !onlySizes || String(onlySizes).split(',').includes(s.key))) {
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: size.touch ? size.scale : Number(flag('scale', 2)),
    hasTouch: !!size.touch,
    isMobile: !!size.touch,
    reducedMotion: flag('reduced', false) ? 'reduce' : 'no-preference',
  })
  for (const view of views) {
    const page = await context.newPage()
    await page.goto(address(base, view, query), { waitUntil: 'load' })
    await page.locator('canvas').first().waitFor({ state: 'visible', timeout: 60000 })
    // The island's buildings arrive after the first view, and a close view builds its detail then.
    await page.waitForTimeout(settle)
    // JPEG by default, as the other pull requests' pictures are: a PNG of the map is two to three megabytes.
    const png = !!flag('png', false)
    const file = join(out, `${prefix}-${view.key}-${size.key}.${png ? 'png' : 'jpg'}`)
    const box = clip ? String(clip).split(',').map(Number) : undefined
    await page.screenshot({ path: file, clip: box ? { x: box[0], y: box[1], width: box[2], height: box[3] } : undefined, ...(png ? {} : { type: 'jpeg', quality: 84 }) })
    console.log(file)
    await page.close()
  }
  await context.close()
}
await browser.close()
