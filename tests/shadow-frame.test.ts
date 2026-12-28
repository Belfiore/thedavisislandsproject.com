import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { afoot, coarsest, covers, extentAfoot, extentFor, margin, serves, stepped, stride, type Cast, type Trodden } from '../src/atlas/shadow-frame'

test('shadow map: the half-width moves in steps and a moving view is given room', () => {
  // Three steps to a doubling, never narrower than asked.
  for (const wanted of [43, 100, 257, 1000, 3300]) {
    const s = stepped(wanted)
    assert.ok(s >= wanted && s < wanted * 1.2600001, `${wanted} is drawn ${s} wide`)
    assert.equal(stepped(s), s)
  }
  assert.equal(stepped(1024), 1024)
  // At rest the map is as tight as it always was; in motion it is wider by the margin, to the step.
  assert.equal(extentFor(400, false), stepped(432))
  assert.equal(extentFor(400, true), stepped(432 * margin))
  assert.ok(extentFor(400, true) / extentFor(400, false) >= margin / 1.26)
  // The whole island is as wide as the map ever gets at rest.
  assert.equal(extentFor(9000, false), stepped(3300))
})

test('shadow map: a kept map serves the frames of a drag, and is drawn again when the view leaves it', () => {
  const span = 400
  const drawn: Cast = { across: 1000, upward: -200, extent: extentFor(span, true) }
  assert.equal(covers(undefined, 0, 0, span), false)
  assert.equal(covers({ ...drawn, extent: 0 }, 1000, -200, span), false)
  // Standing still, and a drag of a few metres a frame, are covered.
  assert.equal(covers(drawn, 1000, -200, span), true)
  let frames = 0
  for (let x = 1000; covers(drawn, x, -200, span); x += 6) frames++
  assert.ok(frames > 30, `a drag of 6 m a frame is served for ${frames} frames by one map`)
  // The view may not run off any side of it.
  const room = drawn.extent - span * 1.08
  assert.equal(covers(drawn, 1000 + room - 1, -200, span), true)
  assert.equal(covers(drawn, 1000 + room + 1, -200, span), false)
  assert.equal(covers(drawn, 1000, -200 - room - 1, span), false)
  // Zooming out past the map draws it again; so does zooming in until its shadows would be coarse.
  assert.equal(covers(drawn, 1000, -200, span * 2), false)
  assert.equal(covers(drawn, 1000, -200, span / 2), true)
  assert.equal(covers(drawn, 1000, -200, span / 8), false)
  assert.ok(drawn.extent > stepped((span / 8) * 1.08) * coarsest)
  // A tight map, as drawn at rest, covers only the view it was drawn for.
  const tight: Cast = { across: 0, upward: 0, extent: extentFor(span, false) }
  assert.equal(covers(tight, 0, 0, span), true)
  assert.equal(covers(tight, tight.extent, 0, span), false)
})

test('shadow map: on the street it is kept for a walk and a look round, and drawn tight again at rest', () => {
  // At rest it is as wide as it always was, and while the eye moves wider by its room.
  assert.equal(extentAfoot(false), afoot)
  assert.equal(afoot, 43)
  assert.equal(extentAfoot(true), afoot + stride)
  assert.equal(serves(undefined, 0, 0, true), false)
  // Walking at a brisk pace, 4 m a second at sixty frames a second: one map serves more than two seconds of frames.
  const drawn: Trodden = { x: 100, z: 50, extent: extentAfoot(true) }
  let frames = 0
  for (let x = 100; serves(drawn, x, 50, true); x += 4 / 60) frames++
  assert.ok(frames > 120 && frames < 200, `a walk is served for ${frames} frames by one map`)
  // A look round swings the point the map is drawn round on a circle of 13 m: a turn of forty degrees is served.
  const turned = (degrees: number) => [100 + 13 * (Math.cos((degrees * Math.PI) / 180) - 1), 50 + 13 * Math.sin((degrees * Math.PI) / 180)] as const
  assert.equal(serves(drawn, ...turned(40), true), true)
  assert.equal(serves(drawn, ...turned(60), true), false)
  // Where the eye comes to rest the wide map does not serve: the picture at rest has the tight one, as before.
  assert.equal(serves(drawn, 100, 50, false), false)
  // A tight one serves the same point again, and no other.
  const tight: Trodden = { x: 100, z: 50, extent: afoot }
  assert.equal(serves(tight, 100, 50, false), true)
  assert.equal(serves(tight, 100.5, 50, false), false)
  assert.equal(serves(tight, 100.5, 50, true), false)
})

test('shadow map: a frame that only waits for something to be built, or follows the walker, does not ask for the shadows again', () => {
  const scene = readFileSync(new URL('../src/atlas/scene.ts', import.meta.url), 'utf8')
  // What waits to be built asks for a frame to go on in (`pending`, which marks nothing as changed), and each builder
  // says when what casts has changed.
  assert.match(scene, /if \(town\.visible && yard\?\.waiting\) pending\(\)/)
  assert.match(scene, /if \(town\.visible && shore\?\.waiting\) pending\(\)/)
  assert.match(scene, /if \(more\) pending\(\)/)
  assert.match(scene, /function pending\(\) \{\n\s*unbuilt = true\n\s*loop\.build\(\)\n\s*\}/)
  assert.match(scene, /if \(walk && walker\.moving\) loop\.request\(\)/)
  assert.doesNotMatch(scene, /streetCamera\(canvas, request,/)
  // The street's map is no longer drawn in every frame of a walk.
  assert.doesNotMatch(scene, /const kept = !walk &&/)
  assert.match(scene, /serves\(trodden, aim\.x, aim\.z, striding\)/)
})
