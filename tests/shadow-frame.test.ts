import { test } from 'node:test'
import assert from 'node:assert/strict'
import { coarsest, covers, extentFor, margin, stepped, type Cast } from '../src/atlas/shadow-frame'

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
