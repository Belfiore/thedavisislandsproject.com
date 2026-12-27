import { test } from 'node:test'
import assert from 'node:assert/strict'
import { levels, lookEvery, lowest, nextFrame, plainest, startFor, startLevel, tierOf, pinnedFlow, pinnedLevel } from '../src/atlas/quality'
import { governor } from '../src/atlas/governor'
import { stride } from '../src/atlas/life/schedule'

test('the ladder only ever takes away as it goes down', () => {
  for (let i = 1; i < levels.length; i++) {
    const a = levels[i - 1],
      b = levels[i]
    assert.ok(b.pixelRatio <= a.pixelRatio && b.megapixels <= a.megapixels && b.shadow <= a.shadow && b.life <= a.life)
    for (const key of ['leaves', 'grain', 'occlusion', 'movingShadows'] as const) assert.ok(a[key] || !b[key], `${key} comes back at level ${i}`)
  }
  // The best is everything, at the pixel ratio the atlas has always capped at.
  assert.equal(levels[0].pixelRatio, 1.65)
  assert.ok(levels[0].leaves && levels[0].grain && levels[0].occlusion && levels[0].movingShadows)
  // The first four are the ladder the atlas had; the fourth was its least: plain trees, no grain, no shading of the street.
  assert.deepEqual(levels.slice(0, 4).map((l) => [l.pixelRatio, l.shadow, l.leaves, l.grain, l.occlusion]), [
    [1.65, 2048, true, true, true],
    [1.65, 2048, true, true, false],
    [1.3, 1024, true, false, false],
    [1, 1024, false, false, false],
  ])
  // There are levels under it now, for a machine that cannot hold it at sixty frames a second.
  assert.ok(lowest > plainest)
  assert.ok(levels[lowest].megapixels < levels[plainest].megapixels && !levels[lowest].movingShadows)
  // No level stills the water or what moves on the map: a slow machine gets a plainer picture, not a still one.
  for (const level of levels) assert.equal('flow' in level, false)
})

test('a card with no graphics hardware starts at the plainest of the old levels, a discrete card at the best', () => {
  assert.equal(startLevel('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)'), plainest)
  assert.equal(startLevel('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)'), 0)
  assert.equal(startLevel('ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)'), 1)
  assert.equal(startLevel('Apple GPU', true), 1)
  assert.equal(startLevel('Mali-G78'), 1)
  assert.equal(startFor(tierOf('')), 1)
})

test('the atlas is governed by the frame time of what moves: a steady 25 ms does not keep the best picture, and 95 ms does not either', () => {
  // The old ladder stepped down only past 70 to 100 ms a frame: at a steady 95 ms it kept the best level for good.
  for (const ms of [25, 95]) {
    const g = governor({ levels: levels.length, start: 0 })
    let spent = 0
    while (g.changes.length === 0 && spent < 3000) {
      g.sample(ms, 'camera')
      spent += ms
    }
    assert.ok(spent <= 500, `${ms} ms frames: the first step came after ${spent} ms`)
    // And on to the least, if nothing helps sooner.
    for (let i = 0; i < 200 && g.level < lowest; i++) g.sample(ms, 'camera')
    assert.ok(g.level > 0, `${ms} ms frames left the level at 0`)
  }
})

test('a pinned level never moves', () => {
  const g = governor({ levels: levels.length, start: 0, pinned: true })
  for (let i = 0; i < 50; i++) g.sample(200, 'camera')
  assert.equal(g.level, 0)
  assert.equal(g.changes.length, 0)
  assert.equal(governor({ levels: levels.length, start: 9, pinned: true }).level, lowest)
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

test('quality: the address that once kept things moving on a slow machine is still read, and nothing is stilled without it', () => {
  assert.equal(pinnedFlow(''), false)
  assert.equal(pinnedFlow('?atlaslevel=0'), false)
  assert.equal(pinnedFlow('?atlasflow=0'), false)
  assert.equal(pinnedFlow('?atlasflow=true'), false)
  assert.equal(pinnedFlow('?atlaslevel=2&atlasflow=1'), true)
})

test('quality: what moves is drawn on the display\'s next frame, never on a timer; out of sight the view is looked at a few times a second', () => {
  // Water or a mover in the view: the display's next frame, whatever else is true. Not a number of milliseconds.
  assert.equal(nextFrame({ moving: true, about: true }), 'display')
  assert.equal(nextFrame({ moving: true, about: false }), 'display')
  // Everything that moves is out of sight: a look, at most five times a second.
  assert.equal(nextFrame({ moving: false, about: true }), 'look')
  assert.ok(lookEvery >= 200)
  // Nothing moves at all: the picture stands.
  assert.equal(nextFrame({ moving: false, about: false }), 'rest')
  // While anything is in sight the clock still takes at most a stride a frame. Out of sight a look
  // follows the time it took, so a slow frame does not leave a held hour behind.
  assert.ok(lookEvery + 2 * (1000 / 60) < stride)
})
