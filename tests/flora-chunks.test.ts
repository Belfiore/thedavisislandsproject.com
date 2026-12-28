import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as T from 'three'
import { chunks, crown, flora, framed, reachOf, shades, type Frame, type Plant } from '../src/atlas/flora'

// The plants a view draws are chosen again many times a second while the map is dragged. They are
// kept by chunk of ground, so that a close view asks only the plants it can reach, and chosen in
// lists that are kept, so that a drag makes no new ones. Neither may change what is drawn.

/** A number from 0 to 1 that depends only on `i`: the same plants and the same views every run. */
const chance = (i: number) => {
  const x = Math.sin(i * 12.9898 + 4.1414) * 43758.5453
  return x - Math.floor(x)
}
const kinds: [string, number, number, number][] = [
  ['oak', 10.4, 4.2, 3.3],
  ['royal', 16, 2.4, 11],
  ['sabal', 8, 1.6, 5],
  ['shrub', 1.4, 0.9, 0],
  ['broadleaf', 9, 3.5, 3],
]
/** A town of plants, a kilometre and a half across: twelve chunks a side. */
const town = (count: number): Plant[] =>
  Array.from({ length: count }, (_, i) => {
    const [kind, tall, wide, base] = kinds[i % kinds.length]
    return crown(-750 + 1500 * chance(i), -750 + 1500 * chance(i + 0.5), tall * (0.7 + 0.6 * chance(i + 0.25)), wide, i, kind, base)
  })

/** What a greenery draws, mesh by mesh: how many, how many cast, and the plants in the order they are sent. */
function picture(green: ReturnType<typeof flora>) {
  return (green.group.children as T.InstancedMesh[])
    .filter((m) => m.isInstancedMesh)
    .map((m) => {
      const n = Math.max(m.count, (m.userData.casts as number | undefined) ?? 0)
      return { name: m.name, visible: m.visible, count: m.count, casts: m.userData.casts ?? null, sent: Array.from((m.instanceMatrix.array as Float32Array).subarray(0, n * 16)).join() }
    })
}

test('framed and shades answer as they always did, whatever frame was asked about before', () => {
  const plainly = ({ across, deep, bearing, tilt }: Frame, dx: number, dz: number, spare = 24) => {
    const turn = (bearing * Math.PI) / 180
    const side = dx * Math.cos(turn) + dz * Math.sin(turn),
      away = dx * Math.sin(turn) - dz * Math.cos(turn)
    const lean = Math.min(120, 24 * Math.tan((Math.min(85, tilt) * Math.PI) / 180))
    return Math.abs(side) < across * 1.05 + spare && away < deep * 1.05 + spare && away > -deep * 1.05 - spare - lean
  }
  for (let i = 0; i < 4000; i++) {
    // Two frames in turn: the turn of the last one asked about must never serve the next.
    const frame: Frame = { across: 40 + 600 * chance(i), deep: 30 + 400 * chance(i + 0.1), bearing: i % 2 ? 360 * chance(i + 0.2) : 30, tilt: i % 3 ? 80 * chance(i + 0.3) : 55, fall: [3 * chance(i + 0.4) - 1.5, 3 * chance(i + 0.6) - 1.5] }
    const [dx, dz] = [2400 * chance(i + 0.7) - 1200, 2400 * chance(i + 0.8) - 1200]
    const spare = i % 4 ? 24 : 60
    assert.equal(framed(frame, dx, dz, spare), plainly(frame, dx, dz, spare))
    const tall = 30 * chance(i + 0.9)
    const [east, south] = frame.fall!
    assert.equal(shades(frame, dx, dz, tall, spare), [0, 0.5, 1].some((k) => plainly(frame, dx + east * tall * k, dz + south * tall * k, spare)))
  }
})

test('nothing that is in a view, or throws its shadow into it, stands farther off than the view is said to reach', () => {
  let inside = 0
  for (let i = 0; i < 20000; i++) {
    const frame: Frame = { across: 40 + 500 * chance(i), deep: 30 + 300 * chance(i + 0.1), bearing: 360 * chance(i + 0.2), tilt: 85 * chance(i + 0.3), fall: [8 * chance(i + 0.4) - 4, 8 * chance(i + 0.6) - 4] }
    const [dx, dz] = [3000 * chance(i + 0.7) - 1500, 3000 * chance(i + 0.8) - 1500]
    const tall = 30 * chance(i + 0.9)
    const spare = 24 + 60 * chance(i + 0.95)
    if (!shades(frame, dx, dz, tall, spare)) continue
    inside++
    assert.ok(Math.hypot(dx, dz) <= reachOf(frame, tall, spare), JSON.stringify({ frame, dx, dz, tall }))
  }
  assert.ok(inside > 500, `${inside} of the plants tried were in their view`)
})

test('plants kept by chunk are drawn as they were when every plant was asked: the same ones, in the same order', () => {
  const plants = town(1400)
  const [whole, byChunk] = [flora(plants), flora(plants)]
  let views = 0,
    partial = 0
  for (let i = 0; i < 60; i++) {
    const centre = new T.Vector3(-700 + 1400 * chance(i * 3), 0, -700 + 1400 * chance(i * 3 + 1))
    const zoom = [1, 2.5, 5, 9, 16][i % 5]
    const high = 2400 / zoom
    // The sun at different heights: its shadows reach into the view from different sides.
    const frame: Frame = { across: high * 0.75, deep: high / 2, bearing: 360 * chance(i * 3 + 2), tilt: [0, 35, 60][i % 3], sharp: 900 / high, fall: [4 * chance(i + 0.4) - 2, 4 * chance(i + 0.6) - 2] }
    const radius = Math.hypot(frame.across, frame.deep)
    for (const on of [false, true]) {
      chunks.on = false
      const a = whole.detail(on, centre, radius, true, frame)
      chunks.on = true
      const b = byChunk.detail(on, centre, radius, true, frame)
      assert.equal(a, b)
      const [was, is] = [picture(whole), picture(byChunk)]
      assert.deepEqual(is, was, `view ${i}, zoom ${zoom}, detail ${on}`)
      views++
      const drawn = is.reduce((n, m) => n + m.count, 0)
      if (drawn > 0 && drawn < plants.length) partial++
    }
  }
  // Most of these views show a part of the town: the chunks had something to leave out.
  assert.ok(views === 120 && partial > 60, `${partial} of ${views} views drew some of the plants and not all`)
  // And from the street, where no frame is told, every plant is still asked.
  chunks.on = false
  whole.detail(true, new T.Vector3(40, 0, 10), 240, 'street')
  chunks.on = true
  byChunk.detail(true, new T.Vector3(40, 0, 10), 240, 'street')
  assert.deepEqual(picture(byChunk), picture(whole))
  whole.dispose()
  byChunk.dispose()
})

test('choosing the plants for a view makes no list of its own', () => {
  const source = readFileSync(new URL('../src/atlas/flora.ts', import.meta.url), 'utf8')
  const fill = source.slice(source.indexOf('  function fill('), source.indexOf('  /** The form each plant had when an eye in the air'))
  assert.ok(fill.length > 500)
  // No array, map or set is made in it: it works in the lists the set keeps (`workOf`).
  assert.doesNotMatch(fill, /\.filter\(|\.map\(|new Map\(|new Set\(|\[\.\.\./)
  assert.match(fill, /const work = workOf\(set\)/)
})
