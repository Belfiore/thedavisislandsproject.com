// Paths and tracks for things that move on the map (src/atlas/paths.ts): where a thing is at a
// distance and at a time, and that the answer never depends on what was asked before.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { along, dense, fillet, nearest, offset, pathOf, place, pose, rightOf, speedAt, trackOf, type XZ } from '../src/atlas/paths'

const close = (a: number, b: number, by = 1e-3) => assert.ok(Math.abs(a - b) <= by, `${a} is not within ${by} of ${b}`)

test('the right of north is east, and the right of east is south', () => {
  assert.deepEqual(rightOf(0, -1).map((v) => v + 0), [1, 0])
  assert.deepEqual(rightOf(1, 0).map((v) => v + 0), [0, 1])
})

test('a thing on a path faces the way the path runs: east is 0 and north a quarter turn', () => {
  const east = pathOf([[0, 0], [100, 0]], 1)
  const p = place(east, 40, pose())
  close(p.x, 40)
  close(p.y, 1)
  close(p.turn, 0)
  const north = place(pathOf([[0, 0], [0, -100]]), 10, pose())
  close(north.turn, Math.PI / 2)
  close(north.z, -10)
})

test('a place on a path is held at its ends and climbs with the path', () => {
  const path = pathOf([[0, 0], [100, 0]], [0, 10])
  close(place(path, -5, pose()).x, 0)
  close(place(path, 500, pose()).x, 100)
  close(place(path, 50, pose()).y, 5)
  close(place(path, 50, pose()).slope, 0.1)
})

test('a line moved to its right keeps its distance, and a rounded corner stays between the edges', () => {
  const line: XZ[] = [[0, 0], [100, 0], [100, 100]]
  const moved = offset(line, 3)
  close(moved[0][1], 3)
  close(moved[2][0], 97)
  const round = fillet(line, 6)
  assert.ok(round.length > line.length)
  for (const [x, z] of round) assert.ok(x <= 100.001 && z >= -0.001)
  // The corner itself is cut: nothing comes within a metre of it.
  assert.ok(round.every(([x, z]) => Math.hypot(x - 100, z) > 1))
  const many = dense(line, 7)
  for (let i = 1; i < many.length; i++) assert.ok(Math.hypot(many[i][0] - many[i - 1][0], many[i][1] - many[i - 1][1]) <= 7.001)
})

test('a track starts and ends at rest, slows for a bend, and never passes its speed', () => {
  const path = pathOf(dense(fillet([[0, 0], [200, 0], [200, 200]], 6), 5))
  const track = trackOf(path, { cruise: 11, from: 0, to: 0 })
  let most = 0,
    bend = Infinity
  for (let i = 0; i < path.n; i++) {
    most = Math.max(most, track.v[i])
    if (Math.hypot(path.x[i] - 200, path.z[i]) < 6) bend = Math.min(bend, track.v[i])
  }
  assert.ok(most <= 11.0001)
  assert.ok(bend < 5, `the bend is taken at ${bend} m/s`)
  assert.ok(track.v[0] < 1 && track.v[path.n - 1] < 1)
  // Speed never changes faster than it is allowed to between two points.
  for (let i = 1; i < path.n; i++) {
    const ds = path.s[i] - path.s[i - 1]
    assert.ok(track.v[i] ** 2 <= track.v[i - 1] ** 2 + 2 * 1.3 * ds + 1e-3)
    assert.ok(track.v[i - 1] ** 2 <= track.v[i] ** 2 + 2 * 1.7 * ds + 1e-3)
  }
})

test('where a thing is on a track depends on the time alone', () => {
  const track = trackOf(pathOf(dense([[0, 0], [300, 0]], 10)), { cruise: 10, from: 0, to: 0 })
  const times = [0, 3.5, 12, 20.25, track.duration, track.duration + 9]
  const first = times.map((t) => along(track, t))
  // Asked again in another order, and after other questions, the answers are the same.
  const again = times
    .slice()
    .reverse()
    .map((t) => along(track, t))
    .reverse()
  assert.deepEqual(first, again)
  close(along(track, 0), 0)
  close(along(track, track.duration + 9), 300)
  // It only ever goes forward, and its speed is the slope of its place.
  let last = -1
  for (let t = 0; t <= track.duration; t += 0.25) {
    const d = along(track, t)
    assert.ok(d >= last)
    last = d
  }
  const t = track.duration / 2
  close((along(track, t + 0.01) - along(track, t - 0.01)) / 0.02, speedAt(track, t), 0.05)
})

test('the nearest point of a path to a place', () => {
  const path = pathOf([[0, 0], [100, 0]])
  const found = nearest(path, 30, 4)
  close(found.d, 30)
  close(found.off, 4)
})
