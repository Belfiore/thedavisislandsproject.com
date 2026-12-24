// Pictures of the map for checking it against the ground, a 400 m square at a time: straight
// down at a known scale, to lay beside the aerial, and from two angles. The map's controls and
// labels are hidden, so nothing covers the island. Not a test.
//
//   node scripts/atlas-audit.mjs --url http://127.0.0.1:3131 --out .local/audit/map
//   --squares -1:0,0:-3          only these squares (column:row of 400 m, east and south of the origin)
//   --views top,ne,sw            which pictures of each (the default is all three)
//   --at fixed                   the light: `fixed`, or a time in Tampa such as 2026-12-19T21:00
//   --level 0                    the rung of the quality ladder
//   --cam x,z,zoom,bearing,tilt --name villa    one picture of any pose instead
//   --places [a,b]              the places of scripts/atlas-places.json: each from above and close to
//   --size 1200x1200 --scale 1.65  the window, and device pixels to the CSS pixel (the scene draws no more than 1.65)
//
// The window is square, so a top-down picture at zoom 6 is exactly the 400 m square.
import { chromium } from 'playwright'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const argv = process.argv.slice(2)
const flag = (name, fallback) => {
  const i = argv.indexOf('--' + name)
  return i < 0 ? fallback : argv[i + 1]
}
const base = flag('url', 'http://127.0.0.1:3131')
const out = flag('out', '.local/audit/map')
const at = flag('at', 'fixed')
const level = flag('level', '0')
const settle = Number(flag('settle', 30000))
const [width, height] = flag('size', '1200x1200').split('x').map(Number)
const side = 400
mkdirSync(out, { recursive: true })

/** The squares with land in them, from the compiled map: [column, row], north first. */
function squares() {
  const { land } = JSON.parse(readFileSync('public/atlas.json', 'utf8'))
  const local = ([lon, lat]) => [(lon + 82.458) * 98432.57, (27.922 - lat) * 110818.18]
  const rings = land.map((ring) => ring.map(local))
  const inside = (x, z) =>
    rings.some((ring) => {
      let hit = false
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > z !== ring[j][1] > z && x < ((ring[j][0] - ring[i][0]) * (z - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) hit = !hit
      return hit
    })
  const found = new Map()
  for (let x = -1000; x < 1800; x += 25) for (let z = -2400; z < 2000; z += 25) if (inside(x, z)) found.set(Math.floor(x / side) + ':' + Math.floor(z / side), (found.get(Math.floor(x / side) + ':' + Math.floor(z / side)) ?? 0) + 1)
  return [...found].filter(([, n]) => n >= 4).map(([key]) => key.split(':').map(Number)).sort((a, b) => a[1] - b[1] || a[0] - b[0])
}
const kinds = { top: [6, 0, 6], ne: [8, 40, 50], sw: [8, 220, 50] }
const cam = flag('cam')
const wanted = flag('squares') ? flag('squares').split(',').map((s) => s.split(':').map(Number)) : squares()
// The places every pull request shows: from above at the size of their own piece of ground, and close to.
const chosen = argv.includes('--places') && (flag('places') ?? '')
const places = chosen === false ? undefined : JSON.parse(readFileSync('scripts/atlas-places.json', 'utf8')).filter(({ key }) => !chosen || chosen.startsWith('--') || chosen.split(',').includes(key))
const views = places
  ? places.flatMap(({ key, at, side, near }) => [{ name: key + '-top', cam: [...at, 2400 / side, 0, 6].join(',') }, { name: key + '-near', cam: [...at, ...near].join(',') }])
  : cam
  ? [{ name: flag('name', 'view'), cam }]
  : wanted.flatMap(([i, j]) => flag('views', 'top,ne,sw').split(',').map((k) => ({ name: `${i}_${j}-${k}`, cam: [(i + 0.5) * side, (j + 0.5) * side, ...kinds[k]].join(',') })))
if (argv.includes('--list')) {
  console.log(wanted.map((s) => s.join(':')).join(' '))
  process.exit()
}
const scale = Number(flag('scale', 1.65))
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'], executablePath: process.env.CHROME_PATH || undefined })
const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, reducedMotion: 'reduce' })
const page = await context.newPage()
// When the card was last asked to draw: with the water still, a picture is finished when that stops.
await page.addInitScript(() => {
  window.__drawn = { at: 0, count: 0 }
  const proto = WebGL2RenderingContext.prototype
  for (const name of ['drawArrays', 'drawElements', 'drawRangeElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const own = proto[name]
    proto[name] = function (...args) {
      window.__drawn.at = performance.now()
      window.__drawn.count++
      return own.apply(this, args)
    }
  }
})
const address = (v) => `/explore?cam=${v.cam}&atlaslevel=${level}&at=${at}&life=0`
async function open(v) {
  await page.goto(base + address(v), { waitUntil: 'load' })
  await page.locator('canvas').first().waitFor({ state: 'visible', timeout: 90000 })
  // Everything but the picture is hidden, and the picture is given the whole window.
  await page.addStyleTag({
    content: `body *{visibility:hidden!important} .mapWrap{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:99999!important} .mapWrap canvas{visibility:visible!important}`,
  })
  // The island's buildings, trees and ground arrive after the first picture.
  await rest(6000)
}
/** Waits until nothing has been drawn for `quiet` milliseconds. */
async function rest(quiet = 1800) {
  const until = Date.now() + settle * 4
  for (;;) {
    const idle = await page.evaluate(() => performance.now() - window.__drawn.at)
    if (idle > quiet || Date.now() > until) return
    await page.waitForTimeout(250)
  }
}
let opened = false,
  turn = false
for (const v of views) {
  const began = Date.now()
  if (!opened || cam) await open(v)
  else {
    // The page is kept, and only the camera's address changes. The map moves to an address's pose
    // when anything it draws from changes with it, so the walk's shading, which no map view has, is
    // turned off and on again.
    turn = !turn
    await page.evaluate((to) => history.pushState(null, '', to), address(v) + (turn ? '&shade=0' : ''))
    await page.waitForTimeout(1200)
    await rest()
  }
  opened = true
  const file = join(out, v.name + '.jpg')
  await page.screenshot({ path: file, type: 'jpeg', quality: 90 })
  console.log(file, Math.round((Date.now() - began) / 1000) + ' s')
}
await browser.close()
