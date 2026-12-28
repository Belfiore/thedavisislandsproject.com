import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { defaults, governor, measureDisplay, ratioFor, scales, type Motion } from '../src/atlas/governor'

/** A display: a frame that costs `ms` is shown at the first of its frames after that. */
const shown = (ms: number, display = 1000 / 60) => Math.max(1, Math.ceil(ms / display - 1e-6)) * display

/**
 * Runs the governor for `seconds` against a machine whose frame costs `cost(level, scale)`
 * milliseconds, on a display of `hz`. Returns it with the frame times it was given.
 */
function drive(options: { levels?: number; start?: number; seconds: number; motion?: Motion; hz?: number; cost: (level: number, scale: number, at: number) => number; g?: ReturnType<typeof governor> }) {
  const g = options.g ?? governor({ levels: options.levels ?? 6, start: options.start ?? 0 })
  const motion = options.motion ?? 'camera'
  if (options.hz) g.display(1000 / options.hz)
  const frames: number[] = []
  let now = 0
  while (now < options.seconds * 1000) {
    const ms = shown(options.cost(g.level, g.scale(motion), now), 1000 / (options.hz ?? 60))
    now += ms
    g.sample(ms, motion)
    frames.push(ms)
  }
  return { g, frames, now }
}
/** A card whose time goes mostly on pixels: `base` at each level, most of it by the share of pixels drawn. */
const pixelBound = (base: number[]) => (level: number, scale: number) => base[level] * (0.25 + 0.75 * scale * scale)

test('frames on time change nothing', () => {
  const { g } = drive({ seconds: 60, cost: () => 9 })
  assert.equal(g.level, 0)
  assert.equal(g.scale('camera'), 1)
  assert.equal(g.changes.length, 0)
})

test('a steady 25 ms frame does not stay at top quality: something is given up within half a second', () => {
  // Forty frames a second, steadily, at the best level: the old ladder left this alone up to 100 ms.
  const g = governor({ levels: 6, start: 0 })
  let spent = 0
  while (g.changes.length === 0 && spent < 2000) {
    g.sample(25, 'camera')
    spent += 25
  }
  assert.ok(spent <= 500, `the first step came after ${spent} ms`)
  assert.ok(g.scale('camera') < 1, 'pixels go first')
  assert.equal(g.level, 0, 'and the level is kept while pixels can still be given up')
  // The same for a scene that only plays: it is the moving picture's rate that counts, not the reader's hand.
  const playing = governor({ levels: 6, start: 0 })
  for (let i = 0; i < 20; i++) playing.sample(25, 'ambient')
  assert.ok(playing.scale('ambient') < 1)
})

test('a far slower frame is answered in half the time, two steps at once', () => {
  const g = governor({ levels: 6, start: 0 })
  let spent = 0
  while (g.changes.length === 0 && spent < 2000) {
    g.sample(60, 'camera')
    spent += 60
  }
  assert.ok(spent <= 400, `after ${spent} ms`)
  assert.equal(g.scale('camera'), scales[2])
})

test('pixels are given up before the picture, and the picture only for sixty frames a second', () => {
  // A card that holds sixty a second at the best level with 72% of the pixels each way.
  const light = drive({ seconds: 20, cost: pixelBound([24, 20, 16, 12, 10, 8]) }).g
  assert.equal(light.level, 0)
  assert.ok(light.scale('camera') <= scales[2])
  // One that cannot, at any scale, until the third level.
  const heavy = drive({ seconds: 20, cost: (level, scale) => [40, 34, 22, 18, 12, 8][level] * (0.6 + 0.4 * scale * scale) }).g
  assert.ok(heavy.level >= 2, `level ${heavy.level}`)
  // The level was left only once the scale was at its least.
  const first = heavy.changes.findIndex((c) => c.what === 'level')
  assert.equal(heavy.changes.slice(0, first).at(-1)!.to, scales.length - 1)
  // Every change is explained.
  for (const c of heavy.changes) assert.ok(c.why.length > 0)
})

test('once it has settled, the frames are on time and the picture does not flap', () => {
  const { g, frames } = drive({ seconds: 240, cost: pixelBound([24, 20, 16, 12, 10, 8]) })
  // The last two minutes: on time but for the trials of a better scale, which grow rarer.
  const late = frames.slice(-Math.round(120000 / 16.7))
  const slow = late.filter((ms) => ms > 20).length
  assert.ok(slow / late.length < 0.02, `${slow} slow frames of ${late.length}`)
  const lateChanges = g.changes.filter((c) => c.at > 120000)
  assert.ok(lateChanges.length <= 8, `${lateChanges.length} changes in the last two minutes`)
})

test('a step up is a trial: one that is too slow is undone and left alone for twice as long each time', () => {
  // Whole pixels are too much at any level; the next scale down is not.
  const { g } = drive({ seconds: 300, cost: (_level, scale) => (scale > 0.9 ? 26 : 12) })
  assert.equal(g.scale('camera'), scales[1])
  const tries = g.changes.filter((c) => c.what === 'camera' && c.to === 0)
  assert.ok(tries.length >= 2 && tries.length <= 9, `${tries.length} tries at the whole picture`)
  const gaps = tries.slice(1).map((c, i) => c.at - tries[i].at)
  for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i] >= gaps[i - 1] * 1.5 || gaps[i] >= defaults.longestWait, `waits ${gaps.join(', ')}`)
  // A machine with room climbs back to the best and stays.
  const fast = drive({ start: 4, seconds: 60, cost: () => 6 }).g
  assert.equal(fast.level, 0)
  assert.equal(fast.scale('camera'), 1)
  assert.equal(fast.changes.filter((c) => c.to > c.from).length, 0)
})

test('drawing less is given back when it buys nothing', () => {
  // A display held to thirty frames a second: nothing drawn or left out makes it quicker.
  const { g, now } = drive({ seconds: 60, hz: 30, cost: () => 5 })
  assert.equal(g.level, 0)
  assert.equal(g.scale('camera'), 1)
  // It was tried, once, and not again while the frames stayed as they were.
  const last = g.changes.at(-1)!
  assert.ok(last.at < 10000, `still changing at ${last.at} of ${Math.round(now)} ms`)
  assert.match(g.changes.map((c) => c.why).join(), /did not help/)
})

test('a display faster than sixty a second is aimed at with pixels, never with the picture', () => {
  // 120 Hz, and a card that makes it at the best level only with fewer pixels.
  const { g } = drive({ seconds: 30, hz: 120, cost: pixelBound([12, 10, 8, 6, 5, 4]) })
  assert.ok(g.aim('camera') < 9, `aim ${g.aim('camera')}`)
  assert.ok(g.scale('camera') < 1)
  assert.equal(g.level, 0)
  // And one that cannot make 120 at all but holds sixty: the level is not touched for the difference.
  const sixty = drive({ seconds: 30, hz: 120, cost: () => 13 }).g
  assert.equal(sixty.level, 0)
})

test('while only the scene moves the scale stops at 0.72, and a picture at rest is always whole', () => {
  const { g } = drive({ seconds: 20, motion: 'ambient', cost: (level) => [40, 34, 30, 12, 10, 8][level] })
  assert.equal(g.level, 3)
  const least = Math.max(...g.changes.filter((c) => c.what === 'ambient').map((c) => c.to))
  assert.equal(least, defaults.ambientFloor)
  assert.equal(g.scale('still'), 1)
  // The camera never draws more than the scene at rest does.
  assert.ok(g.scale('camera') <= g.scale('ambient'))
})

test('a slow card is answered by drawing less: one slow frame, or a pause, changes nothing', () => {
  const g = governor({ levels: 6, start: 1 })
  for (let i = 0; i < 60; i++) g.sample(16.7, 'camera')
  // A hitch: one frame of a tenth of a second among frames on time.
  g.sample(100, 'camera')
  for (let i = 0; i < 60; i++) g.sample(16.7, 'camera')
  assert.equal(g.changes.length, 0)
  // A tab put away and brought back is not a slow frame, and is not animation time.
  const before = g.time
  g.sample(5000, 'camera')
  for (let i = 0; i < 10; i++) g.sample(16.7, 'camera')
  assert.equal(g.changes.length, 0)
  assert.ok(Math.abs(g.time - before - 167) < 1e-6)
})

test('the level comes back only while the camera has its whole picture, so trees do not come and go', () => {
  // Dragging needs the fourth level; at rest the scene alone would hold the first.
  const g = governor({ levels: 6, start: 0 })
  const dragging = (level: number, scale: number) => [60, 50, 40, 14, 10, 8][level] * (0.7 + 0.3 * scale * scale)
  drive({ g, seconds: 15, cost: dragging })
  const settled = g.level
  assert.ok(settled >= 3)
  // A long rest with the water moving, on time: the level stays where the drag left it.
  drive({ g, seconds: 60, motion: 'ambient', cost: () => 9 })
  assert.equal(g.level, settled)
})

test('a pinned governor never moves', () => {
  const g = governor({ levels: 6, start: 2, pinned: true })
  for (let i = 0; i < 200; i++) g.sample(300, 'camera')
  assert.equal(g.level, 2)
  assert.equal(g.scale('camera'), 1)
  assert.equal(g.changes.length, 0)
  assert.equal(governor({ levels: 6, start: 9, pinned: true }).level, 5)
})

test('a picture at rest has the pixels it always had, in a window of any size; only a view that is turning is held by their count', () => {
  const level = { pixelRatio: 1.65, megapixels: 8.3 }
  // A laptop window: the ratio is the limit, as it always was.
  assert.equal(ratioFor(1440, 900, 2, level), 1.65)
  assert.equal(ratioFor(1440, 900, 1, level), 1)
  assert.equal(ratioFor(390, 844, 3, level), 1.65)
  // A 2560x1440 window on a dense screen is ten million pixels. At rest, and with only the water moving, it has them
  // all, as it had before: holding it to a count made the picture at rest softer on the largest screens.
  assert.equal(ratioFor(2560, 1440, 2, level), 1.65)
  assert.equal(ratioFor(2560, 1440, 2, level, 1, false), 1.65)
  // While the view is dragged, zoomed or turned, no more than the count.
  const large = ratioFor(2560, 1440, 2, level, 1, true)
  assert.ok(large < 1.65 && Math.abs(2560 * 1440 * large * large - 8.3e6) < 1e3, `ratio ${large}`)
  // In a window the count does not reach, turning changes nothing.
  assert.equal(ratioFor(1440, 900, 2, level, 1, true), 1.65)
  // The scale is a share of the ratio, each way, and the count holds what is left if that is still more.
  assert.ok(Math.abs(ratioFor(1440, 900, 2, level, 0.5) - 0.825) < 1e-9)
  assert.ok(Math.abs(ratioFor(2560, 1440, 2, level, 0.5, true) - 0.825) < 1e-9)
  assert.equal(ratioFor(2560, 1440, 2, level, 0.95, true), large)
  // The scenes ask for it so: at rest without the count, and with it only for a move of the view.
  const read = (file: string) => readFileSync(new URL('../src/' + file, import.meta.url), 'utf8')
  assert.match(read('atlas/scene.ts'), /const ratio = ratioFor\(width, height, window\.devicePixelRatio, level, quality\.scale\(motion\), motion === 'camera'\)/)
  assert.match(read('atlas/scene.ts'), /const whole = ratioFor\(width, height, window\.devicePixelRatio, level\)\n/)
  assert.match(read('components/storms/storm-scene.ts'), /const restRatio = \(\) => ratioFor\(width, height, window\.devicePixelRatio, pixels\(\)\)\n/)
  assert.match(read('components/storms/storm-scene.ts'), /rescale\(forced === null \? governor\.scale\(motion\) : 1, forced === null && motion === 'camera'\)/)
})

test('the display is timed from its own empty frames, by the quickest of them', () => {
  // A 120 Hz display, with a busy page making a few of its frames late.
  const times = [0]
  for (let i = 1; i <= 30; i++) times.push(times[i - 1] + (i % 7 === 0 ? 25 : 1000 / 120))
  let found = 0,
    i = 0
  measureDisplay(
    (ms) => (found = ms),
    (step) => {
      if (i < times.length) step(times[i++])
    },
  )
  assert.ok(Math.abs(found - 1000 / 120) < 0.01, `found ${found}`)
})

test('the display is asked for a second of frames and no more: a page too busy to give them is left alone', () => {
  // Software rendering: a frame every 280 ms. Two dozen of those would be seven seconds of frames
  // asked for beside the loop's own.
  let asked = 0
  let found = 0
  let now = 1000
  const waiting: ((now: number) => void)[] = []
  measureDisplay(
    (ms) => (found = ms),
    (step) => {
      asked++
      waiting.push(step)
    },
  )
  for (let i = 0; i < 60 && waiting.length; i++) waiting.shift()!((now += 280))
  assert.equal(found, 0, 'nothing is learned of the display from late frames')
  assert.ok(asked <= 5, `it asked for ${asked} frames`)
  assert.equal(waiting.length, 0, 'and it has stopped asking')
})

