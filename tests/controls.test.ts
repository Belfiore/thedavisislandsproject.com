import { test } from 'node:test'
import assert from 'node:assert/strict'
import { approach, bearing, between, clampPose, glide, ground, keys, metresPerPixel, orbit, pan, settled, strayed, tiltRange, wrap, zoomAbout, type Limits, type Pose } from '../src/atlas/controls'
import { pitchRange, zoomRange } from '../src/atlas/street/camera'

const limits: Limits = { zoom: [0.45, 64], tilt: tiltRange, bounds: [-2000, 2000, -3000, 3000] }
const pose: Pose = { x: 100, z: -200, y: 0, zoom: 2, turn: 0.6, tilt: 0.9 }
const height = 800
/** The ground under a pixel, `px` right of and `py` below the middle of the view. */
const under = (p: Pose, px: number, py: number) => {
  const k = metresPerPixel(p, height)
  const [east, south] = ground(p, px * k, -py * k)
  return [p.x + east, p.z + south]
}
const close = (a: number[], b: number[], by = 1e-6) => a.every((v, i) => Math.abs(v - b[i]) < by)

test('the map camera never leaves its limits, goes under the ground or flips over', () => {
  // The steepest tilt stays above the ground, and the shallowest is short of straight down.
  assert.ok(tiltRange[0] > 0 && tiltRange[1] < Math.PI / 2 - 0.15)
  const wild = clampPose({ x: 9e4, z: -9e4, y: 500, zoom: 1e6, turn: 40, tilt: 3 }, limits)
  assert.deepEqual([wild.x, wild.z, wild.y, wild.zoom, wild.tilt], [2000, -3000, 80, 64, tiltRange[1]])
  // Every bearing is allowed: a turn is never clamped.
  assert.equal(wild.turn, 40)
  const low = clampPose({ ...pose, zoom: 0, tilt: -1, y: -5 }, limits)
  assert.deepEqual([low.zoom, low.tilt, low.y], [0.45, tiltRange[0], 0])
  // On the street the walker cannot look past straight up or down, or zoom out of range.
  assert.ok(pitchRange[0] > -Math.PI / 2 && pitchRange[1] < Math.PI / 2 && zoomRange[0] > 0 && zoomRange[0] < zoomRange[1])
})

test('dragging moves the map with the pointer, at any turn and tilt', () => {
  for (const turn of [0, 0.6, 2.4, -1.9])
    for (const tilt of [0.2, 0.9, 1.3]) {
      const from = { ...pose, turn, tilt }
      const held = under(from, 120, -60)
      const to = pan(from, 75, 40, height)
      // What was under the pointer is still under it after the pointer has moved.
      assert.ok(close(under(to, 120 + 75, -60 + 40), held), `turn ${turn}, tilt ${tilt}`)
      assert.equal(to.zoom, from.zoom)
      assert.equal(to.turn, from.turn)
    }
  // With north up, dragging right carries the view west and dragging down carries it north.
  const north = { ...pose, turn: 0 }
  assert.ok(pan(north, 50, 0, height).x < north.x && pan(north, 0, 50, height).z < north.z)
})

test('the wheel zooms toward the pointer, and stops at the limits', () => {
  for (const [px, py] of [
    [0, 0],
    [300, -150],
    [-420, 260],
  ]) {
    const held = under(pose, px, py)
    for (const factor of [1.25, 0.6, 7]) {
      const to = zoomAbout(pose, factor, px, py, height, limits)
      assert.ok(Math.abs(to.zoom - pose.zoom * factor) < 1e-9)
      assert.ok(close(under(to, px, py), held), `factor ${factor} at ${px}, ${py}`)
    }
    // At the limit the zoom stops, and the ground under the pointer still does not slide.
    const most = zoomAbout(pose, 1e4, px, py, height, limits)
    assert.equal(most.zoom, limits.zoom[1])
    assert.ok(close(under(most, px, py), held))
    assert.equal(zoomAbout(pose, 1e-6, px, py, height, limits).zoom, limits.zoom[0])
  }
})

test('turning, tilting and the compass agree', () => {
  assert.equal(bearing({ ...pose, turn: 0 }), 0)
  assert.ok(Math.abs(bearing({ ...pose, turn: -Math.PI / 2 }) - 90) < 1e-9)
  assert.ok(Math.abs(bearing({ ...pose, turn: Math.PI / 2 }) - 270) < 1e-9)
  // A drag to the right turns the view one way, to the left the other; a drag down lifts the view toward overhead.
  const right = orbit(pose, 100, 0, height),
    left = orbit(pose, -100, 0, height)
  assert.ok(right.turn < pose.turn && left.turn > pose.turn && right.tilt === pose.tilt)
  assert.ok(orbit(pose, 0, 100, height).tilt < pose.tilt)
  // However far the drag, the tilt that is kept is inside the range.
  for (const dy of [-5000, 5000]) {
    const { tilt } = clampPose(orbit(pose, 0, dy, height), limits)
    assert.ok(tilt >= tiltRange[0] && tilt <= tiltRange[1])
  }
  assert.ok(Math.abs(wrap(3 * Math.PI) - Math.PI) < 1e-9 || Math.abs(wrap(3 * Math.PI) + Math.PI) < 1e-9)
  assert.ok(Math.abs(wrap(0.3 + 4 * Math.PI) - 0.3) < 1e-9)
})

test('the camera eases to its goal, the same at any frame rate, and turns the short way round', () => {
  const goal: Pose = { x: 900, z: 400, y: 0, zoom: 12, turn: -3, tilt: 0.4 }
  const start: Pose = { ...pose, turn: 3 }
  // One step of 40 ms is two of 20 ms.
  const one = approach(start, goal, 0.04),
    two = approach(approach(start, goal, 0.02), goal, 0.02)
  assert.ok(close([one.x, one.z, one.zoom, one.turn, one.tilt], [two.x, two.z, two.zoom, two.turn, two.tilt], 1e-9))
  // From 3 to -3 radians the short way is on through half a turn, not back through north.
  assert.ok(one.turn > start.turn)
  let now = start
  let steps = 0
  while (!settled(now, goal, height) && steps < 600) {
    const next = approach(now, goal, 1 / 60)
    // Every step is closer than the last: no overshoot, no jump.
    assert.ok(Math.hypot(next.x - goal.x, next.z - goal.z) <= Math.hypot(now.x - goal.x, now.z - goal.z))
    assert.ok(Math.abs(Math.log(next.zoom / goal.zoom)) <= Math.abs(Math.log(now.zoom / goal.zoom)))
    now = next
    steps++
  }
  assert.ok(steps > 10 && steps < 240, `${steps} frames to settle`)
  assert.ok(Math.abs(wrap(now.turn - goal.turn)) < 0.002)
  // A flight passes through the middle of both views.
  const mid = between(start, goal, 0.5)
  assert.ok(close([mid.x, mid.z], [(start.x + goal.x) / 2, (start.z + goal.z) / 2]))
  assert.ok(Math.abs(mid.zoom - Math.sqrt(start.zoom * goal.zoom)) < 1e-9)
  assert.deepEqual(between(start, goal, 0), start)
})

test('the keys glide the map: W A S D and the arrows move it, Q E turn, R F tilt, + - zoom', () => {
  const north: Pose = { ...pose, turn: 0 }
  for (const [up, down, left, right] of [
    ['w', 's', 'a', 'd'],
    ['arrowup', 'arrowdown', 'arrowleft', 'arrowright'],
  ]) {
    assert.ok(glide(north, [up], 0.1).z < north.z && glide(north, [down], 0.1).z > north.z)
    assert.ok(glide(north, [left], 0.1).x < north.x && glide(north, [right], 0.1).x > north.x)
    // Opposite keys cancel.
    assert.deepEqual(glide(north, [up, down, left, right], 0.1), north)
  }
  // The keys follow the screen, not the compass: turned a quarter, up on the screen is no longer north.
  const turned = glide({ ...north, turn: Math.PI / 2 }, ['w'], 0.1)
  assert.ok(Math.abs(turned.z - north.z) < 1e-6 && Math.abs(turned.x - north.x) > 1)
  // Shift is faster, and a closer view moves fewer metres.
  const step = (p: Pose, fast = false) => Math.abs(glide(p, ['d'], 0.1, fast).x - p.x)
  assert.ok(step(north, true) > step(north) * 2 && step({ ...north, zoom: 20 }) < step(north) / 5)
  assert.ok(glide(north, ['q'], 0.1).turn !== north.turn && glide(north, ['q', 'e'], 0.1).turn === north.turn)
  assert.ok(glide(north, ['r'], 0.1).tilt > north.tilt && glide(north, ['f'], 0.1).tilt < north.tilt)
  assert.ok(glide(north, ['+'], 0.1).zoom > north.zoom && glide(north, ['-'], 0.1).zoom < north.zoom)
  // A key with no meaning does nothing.
  assert.deepEqual(glide(north, ['x', 'tab'], 0.1), north)
  assert.ok(Object.keys(keys).length >= 16)
})

test('a view is only taken as moved when the reader moved it, not when the map changed its shape', () => {
  const chosen: Pose = { x: 285.6, y: 0, z: -66.6, zoom: 0.754, turn: -1, tilt: 0.97 }
  assert.ok(!strayed(chosen, { ...chosen }, limits))
  // A smaller map has other limits: the opening view is held to them, and that is nobody's doing.
  const small: Limits = { ...limits, zoom: [0.9, 64] }
  assert.ok(!strayed(chosen, clampPose(chosen, small), small))
  assert.ok(strayed(chosen, { ...chosen, zoom: 4.8 }, limits))
  assert.ok(strayed(chosen, { ...chosen, turn: -0.9 }, limits))
  assert.ok(strayed(chosen, { ...chosen, x: 330 }, limits))
})
