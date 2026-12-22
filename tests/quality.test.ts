import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, governor, levels, lowest, startFor, startLevel, tierOf, paceFor, pinnedFlow, pinnedLevel } from '../src/atlas/quality'
import { stride } from '../src/atlas/life/schedule'

const feed = (g: ReturnType<typeof governor>, costs: number[]) => costs.map((ms) => g.sample(ms))

test('the ladder only ever takes away as it goes down', () => {
  for (let i = 1; i < levels.length; i++) {
    const a = levels[i - 1],
      b = levels[i]
    assert.ok(b.pixelRatio <= a.pixelRatio && b.shadow <= a.shadow)
    for (const key of ['leaves', 'grain', 'occlusion', 'flow'] as const) assert.ok(a[key] || !b[key], `${key} comes back at level ${i}`)
  }
  // The least level is what a slow machine was given before: plain trees, still water, no shading of the street.
  assert.deepEqual({ ...levels[lowest], pixelRatio: 0, shadow: 0, leave: 0 }, { pixelRatio: 0, shadow: 0, leaves: false, grain: false, occlusion: false, flow: false, leave: 0 })
  // And the best is everything, at the pixel ratio the atlas has always capped at.
  assert.equal(levels[0].pixelRatio, 1.65)
  assert.ok(levels[0].leaves && levels[0].grain && levels[0].occlusion && levels[0].flow)
})

test('a card with no graphics hardware starts at the least, a discrete card at the best', () => {
  assert.equal(startLevel('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)'), lowest)
  assert.equal(startLevel('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)'), 0)
  assert.equal(startLevel('ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)'), 1)
  assert.equal(startLevel('Apple GPU', true), 1)
  assert.equal(startLevel('Mali-G78'), 1)
  assert.equal(startFor(tierOf('')), 1)
})

test('one slow frame changes nothing; two in a row step down; the first frames are not counted', () => {
  const g = governor(1)
  // The first frames of a view prepare shaders and buffers.
  assert.deepEqual(feed(g, [900, 600]), [1, 1])
  assert.deepEqual(feed(g, [20, 90, 20, 90, 40, 90, 40]), [1, 1, 1, 1, 1, 1, 1])
  assert.deepEqual(feed(g, [90, 90]), [1, 2])
  // After a step the next frames are the new level settling.
  assert.deepEqual(feed(g, [300, 300]), [2, 2])
  assert.deepEqual(feed(g, [80, 80]), [2, 3])
  // At the least there is nowhere to go.
  assert.deepEqual(feed(g, [500, 500, 500, 500, 500, 500]), [3, 3, 3, 3, 3, 3])
  assert.equal(g.changes.length, 2)
})

test('frames far too slow step down two levels at once', () => {
  const g = governor(0)
  feed(g, [0, 0])
  assert.deepEqual(feed(g, [400, 400]), [0, 2])
})

test('quick frames try the level above, and a step up that is too slow is undone and left alone for longer each time', () => {
  const g = governor(2)
  feed(g, [0, 0])
  const quick = Array.from({ length: defaults.calm }, () => 12)
  assert.equal(feed(g, quick).at(-1), 1)
  // The level above cannot be kept up: two settling frames, two slow ones, and back.
  assert.deepEqual(feed(g, [200, 200, 95, 95]), [1, 1, 1, 2])
  assert.equal(g.changes.at(-1)!.why, 'a step up was too slow')
  // It is not tried again at once, however quick the frames.
  feed(g, [12, 12])
  assert.equal(feed(g, quick).at(-1), 2)
  /** How many quick frames until the level above is tried again. */
  const until = () => {
    for (let n = 1; n < 5000; n++) if (g.sample(12) === 1) return n
    return Infinity
  }
  const first = until()
  assert.ok(first < 200, `tried again after ${first} frames`)
  // And a second failure bars it for twice as long as the first.
  feed(g, [200, 200, 95, 95])
  assert.equal(g.level, 2)
  const second = until()
  assert.ok(second > first * 1.5 && second < 5000, `first wait ${first} frames, second ${second}`)
})

test('a step up that holds is kept, and the next is tried', () => {
  const g = governor(2)
  feed(g, [0, 0])
  const out = feed(g, Array.from({ length: 60 }, () => 10))
  assert.equal(out.at(-1), 0)
  // Middling frames at the best level: it stays.
  assert.equal(feed(g, Array.from({ length: 40 }, () => 60)).at(-1), 0)
})

test('a pinned level never moves', () => {
  const g = governor(0, true)
  assert.deepEqual(new Set(feed(g, Array.from({ length: 50 }, () => 2000))), new Set([0]))
  assert.equal(g.changes.length, 0)
  assert.equal(governor(9, true).level, lowest)
})

test('quality: a page address can hold one level, and nothing else in it can', () => {
  assert.equal(pinnedLevel(''), undefined)
  assert.equal(pinnedLevel('?year=1952'), undefined)
  assert.equal(pinnedLevel('?atlaslevel=0'), 0)
  assert.equal(pinnedLevel('?cam=1,2,3&atlaslevel=2'), 2)
  // A level past the last is the last; anything that is not one digit is ignored.
  assert.equal(pinnedLevel('?atlaslevel=9'), lowest)
  assert.equal(pinnedLevel('?atlaslevel='), undefined)
  assert.equal(pinnedLevel('?atlaslevel=-1'), undefined)
  assert.equal(pinnedLevel('?atlaslevel=1.5'), undefined)
  assert.equal(pinnedLevel('?atlaslevel=high'), undefined)
})

test('quality: a page address can keep things moving on a slow machine, only by asking in so many words', () => {
  assert.equal(pinnedFlow(''), false)
  assert.equal(pinnedFlow('?atlaslevel=0'), false)
  assert.equal(pinnedFlow('?atlasflow=0'), false)
  assert.equal(pinnedFlow('?atlasflow=true'), false)
  assert.equal(pinnedFlow('?atlaslevel=2&atlasflow=1'), true)
})

test('quality: with nothing that moves in sight the view is looked at a few times a second, and a held hour keeps its pace', () => {
  // Water or a mover in the view: the next frame follows at once, as the water's always did.
  assert.equal(paceFor(true), 30)
  // Everything that moves is out of sight: at most five looks a second.
  assert.ok(paceFor(false) >= 200)
  // While anything is in sight the clock still takes at most a stride a frame. Out of sight a look
  // follows the time it took, so a slow frame does not leave a held hour behind.
  assert.ok(paceFor(false) + 2 * (1000 / 60) < stride)
})
