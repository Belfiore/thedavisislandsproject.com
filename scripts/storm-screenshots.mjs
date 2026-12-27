// Pictures of the storm replay at four moments, at a desktop and a phone size, for comparing one
// version of the scene with another. Not a test.
//
//   node scripts/storm-screenshots.mjs --url http://127.0.0.1:3131 --out docs/pull-requests/x --prefix after
//   --query "stormdebug=1&stormlevel=0&stormaa=1" holds the top level with antialiasing, as on a
//   graphics card; without it the scene chooses for itself (on this machine, its lowest level).
//   CHROME_CHANNEL=chrome if Playwright's own Chromium build is not installed.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const argv = process.argv.slice(2)
const flag = (name, fallback) => {
  const i = argv.indexOf('--' + name)
  return i < 0 || argv[i + 1] === undefined ? fallback : argv[i + 1]
}
const base = flag('url', 'http://127.0.0.1:3131')
const out = flag('out', '.local/storm-screenshots')
const prefix = flag('prefix', 'shot')
const query = flag('query', '')
const scale = Number(flag('scale', 2))
mkdirSync(out, { recursive: true })

const moments = [
  ['helene-afternoon', /Helene/, /Afternoon calm/],
  ['helene-peak-1242am', /Helene/, /Peak surge & blackout/],
  ['milton-low', /Milton/, /Bay pulled out/],
  ['helene-aftermath', /Helene/, /Aftermath/],
]
const sizes = [
  ['desktop', 1440, 900],
  ['phone', 390, 844],
]
const args = ['--enable-unsafe-swiftshader']
if (process.env.SOFTWARE_GL) args.push('--use-angle=swiftshader')
const browser = await chromium.launch({ args, channel: process.env.CHROME_CHANNEL || undefined, executablePath: process.env.CHROME_PATH || undefined })
for (const [size, width, height] of sizes) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: scale,
  })
  context.setDefaultTimeout(120000)
  const page = await context.newPage()
  await page.goto(base + '/storms' + (query ? '?' + query : ''))
  await page.addStyleTag({ content: '.stormDebug { display: none !important; }' })
  const theatre = page.locator('.theatre')
  await theatre.locator('.theatreView').scrollIntoViewIfNeeded()
  await page.waitForFunction(() => document.querySelector('.theatre')?.dataset.state === 'ready')
  for (const [name, storm, chapter] of moments) {
    await theatre.locator('.theatreSwitch').getByRole('button', { name: storm }).click()
    await theatre.locator('.theatreChapters').getByRole('button', { name: chapter }).click()
    // The camera flies to the chapter's view; then the picture is still. Wait for its last frame.
    await page.waitForTimeout(2600)
    let frames = -1
    for (let i = 0; i < 60; i++) {
      const now = Number(await theatre.locator('canvas').getAttribute('data-frames'))
      if (now === frames) break
      frames = now
      await page.waitForTimeout(1500)
    }
    await theatre.locator('.theatreView').scrollIntoViewIfNeeded()
    await page.evaluate(() => {
      const view = document.querySelector('.theatre .theatreView')
      if (view) window.scrollBy(0, view.getBoundingClientRect().top - 8)
    })
    await page.waitForTimeout(300)
    const file = join(out, `${prefix}-${size}-${name}.jpg`)
    await page.screenshot({ path: file, type: 'jpeg', quality: 82 })
    console.log('wrote', file)
  }
  await context.close()
}
await browser.close()
