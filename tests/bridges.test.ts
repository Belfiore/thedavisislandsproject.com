// The bridges as they are drawn: their roads where the survey has them, the way under them as open as it is, no gap where a ramp
// parts from one, and no more of it than a phone can carry. Reads public/bridges.json, which `npm run catalog` compiles.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { bridgeMesh, deckLamps, near } from '../src/atlas/bridges'
import { deckAt, type Bridges, type Deck } from '../src/content/bridges'
import type { Frame } from '../src/atlas/flora'

const data = JSON.parse(readFileSync('public/bridges.json', 'utf8')) as Bridges
const deckOf = (id: string) => data.decks.find((d) => d.id === id)!
/** Mean high water, from which a clearance is measured. */
const highWater = -0.65

type Three = number[]
/** Every triangle under an object once, though its patches share one set of corners. */
function trianglesOf(root: T.Object3D) {
  const seen = new Set<unknown>(),
    out: Three[] = []
  root.traverse((o) => {
    const at = (o as T.Mesh).geometry?.getAttribute('position')
    if (!at || seen.has(at)) return
    seen.add(at)
    for (let i = 0; i < at.count; i += 3) out.push([0, 1, 2].flatMap((k) => [at.getX(i + k), at.getY(i + k), at.getZ(i + k)]))
  })
  return out
}
/** Those that are seen from above: the underside of a slab hides no hole in the road over it. */
const facingUp = (triangles: Three[]) => triangles.filter(([ax, , az, bx, , bz, cx, , cz]) => (bz - az) * (cx - ax) - (bx - ax) * (cz - az) > 1e-7)
/** The heights of all that is drawn at a place, the highest first. */
function heights(triangles: Three[]) {
  const size = 3
  const cells = new Map<string, Three[]>()
  for (const t of triangles) {
    const [xs, zs] = [[t[0], t[3], t[6]], [t[2], t[5], t[8]]]
    for (let a = Math.floor(Math.min(...xs) / size); a <= Math.floor(Math.max(...xs) / size); a++)
      for (let b = Math.floor(Math.min(...zs) / size); b <= Math.floor(Math.max(...zs) / size); b++) {
        const key = `${a},${b}`
        const held = cells.get(key)
        if (held) held.push(t)
        else cells.set(key, [t])
      }
  }
  return (x: number, z: number) => {
    const out: number[] = []
    for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of cells.get(`${Math.floor(x / size)},${Math.floor(z / size)}`) ?? []) {
      const whole = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
      if (Math.abs(whole) < 1e-9) continue
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / whole,
        v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / whole
      if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6) out.push(u * ay + v * by + (1 - u - v) * cy)
    }
    return out.sort((a, b) => b - a)
  }
}
const across = (r: Deck['rows'][number], d: number): [number, number] => [r[1] + r[4] * d, r[3] + r[5] * d]
const closest = (ys: number[], to: number) => ys.reduce((best, y) => (Math.abs(y - to) < Math.abs(best - to) ? y : best), Infinity)

const partsOf = (of: ReturnType<typeof bridgeMesh>) => ['Bridges from afar', 'Bridges close to'].map((name) => of.group.children.find((o) => o.name === name)!)
/** All of them, the close form too. */
const bridges = bridgeMesh(data)
while (bridges.prepare());
const [far, close] = partsOf(bridges)
const [plain, whole] = [trianglesOf(far), trianglesOf(close)]
const forms = [
  { name: 'from afar', at: heights(plain), top: heights(facingUp(plain)), off: 0.15, slack: 0.35 },
  { name: 'close to', at: heights(whole), top: heights(facingUp(whole)), off: 0.05, slack: 0 },
]
/** Whether there is road at a place, or, for a form that is only shown at under three pixels to the meter, within a pixel of it. */
const covered = (top: (typeof forms)[number]['top'], x: number, z: number, level: number, slack: number) =>
  (slack ? [[0, 0], [slack, 0], [-slack, 0], [0, slack], [0, -slack]] : [[0, 0]]).some(([i, j]) => Math.abs(closest(top(x + i, z + j), level) - level) < 0.75)
const middle = new T.Vector3(-430, 0, -1720)
const over = (sharp: number, half = 100): Frame => ({ across: half, deep: half, bearing: 0, tilt: 30, sharp })

test('from afar only the plain form is shown, and the close one once all of it is made', () => {
  const bridges = bridgeMesh(data)
  const [far, close] = partsOf(bridges)
  assert.equal(bridges.group.name, 'Bridges')
  assert.equal(bridges.detail(undefined, middle), false)
  assert.equal(bridges.detail(over(30), middle), false, 'the close form is not shown half made')
  assert.ok(far.visible && !close.visible)
  const before = bridges.triangles
  let calls = 1
  while (bridges.prepare()) assert.ok(++calls < 1000, 'it comes to an end')
  assert.ok(calls > 20, 'it is made in small pieces')
  assert.equal(bridges.prepare(), false)
  assert.ok(bridges.triangles > before)

  assert.equal(bridges.detail(over(near * 0.9), middle), false)
  assert.ok(far.visible && !close.visible)
  assert.equal(bridges.detail(over(near * 1.1), middle), true, 'a change is told')
  assert.ok(!far.visible && close.visible)
  assert.equal(bridges.detail(over(30), middle), false, 'and told once')
  // A close look at the far end of the island has none of them in it.
  assert.equal(bridges.detail(over(1, 60), new T.Vector3(900, 0, 1600)), false)
  assert.equal(bridges.detail(over(1, 900), middle), true)
  assert.ok(far.visible && !close.visible)
  bridges.dispose()
})

test('the bridges over the canals are found where they are, on the map and on foot', () => {
  const bridges = bridgeMesh(data)
  const [far, close] = partsOf(bridges)
  const [inland, canal] = [new T.Vector3(400, 1.7, 1300), new T.Vector3()]
  // They lie two kilometers from the ones to Bayshore, and a visit may well begin there.
  for (const id of ['bridge-davis-canal', 'bridge-riviera-canal']) {
    const [, x, y, z] = deckOf(id).rows[Math.floor(deckOf(id).rows.length / 2)]
    canal.set(x, y + 1.7, z)
    assert.ok(canal.distanceTo(middle) > 1800 && bridges.reaches(canal, 5))
    while (bridges.prepare());
    assert.equal(bridges.detail(undefined, canal), true, 'on foot, beside it')
    assert.ok(close.visible)
    assert.equal(bridges.detail(undefined, inland), true, 'and away from it')
    assert.ok(far.visible && !close.visible && !bridges.reaches(inland, 250))
    assert.equal(bridges.detail(over(12, 40), canal), true, 'on the map')
    assert.equal(bridges.detail(over(1, 900), canal), true)
  }
  bridges.dispose()
})

test('they are no more than a phone can carry', () => {
  let draws = 0
  far.traverse((o) => void (draws += (o as T.Mesh).isMesh ? 1 : 0))
  assert.ok(draws <= 2, `${draws} draws`)
  assert.ok(plain.length < 9000, `${plain.length} triangles from afar`)
  assert.ok(whole.length < 90000, `${whole.length} close to`)
  assert.equal(bridges.triangles, plain.length + whole.length)
  assert.ok(bridges.patches.length > 0 && bridges.patches.every((p) => typeof p.userData.thin === 'function'))
  // The metal rails are thinner than what the sun's map can hold (patches.ts); all that is of concrete throws a shadow.
  for (const o of [far, ...bridges.patches.flatMap((p) => p.children)]) assert.ok(o.receiveShadow && (o.castShadow || /Rails/.test(o.name)))
})

test('every corner is a number, and nothing goes down past the bed of the bay', () => {
  for (const t of [...plain, ...whole]) {
    assert.ok(t.every(Number.isFinite))
    assert.ok(Math.min(t[1], t[4], t[7]) > -5)
  }
  bridges.group.traverse((o) => {
    const normals = (o as T.Mesh).geometry?.getAttribute('normal')
    for (let i = 0; normals && i < normals.count; i += 97) assert.ok(Math.hypot(normals.getX(i), normals.getY(i), normals.getZ(i)) > 0.9)
  })
})

test('the road lies where it was measured, from kerb to kerb', () => {
  // Beside a ramp's nose the reading at the kerb was taken off the nose, and the drawn road keeps to an ordinary fall instead.
  const noses: Record<string, [number, number]> = { 'bridge-south': [223, 236], 'bridge-north': [186, 197] }
  for (const { name, top, off } of forms)
    for (const deck of data.decks)
      for (const r of deck.rows.slice(1, -1)) {
        // At its foot on the island a road goes in under the street that is drawn there.
        if (!r[12] && r[2] < 0.85) continue
        const [from, to] = noses[deck.id] ?? [0, 0]
        const beside = r[0] > from && r[0] < to
        for (const [d, y] of [[0, r[2]], [r[7] / 2, (r[2] + r[10]) / 2], [r[8] / 2, (r[2] + r[11]) / 2]]) {
          const found = closest(top(...across(r, d)), y)
          assert.ok(Math.abs(found - y) < (beside ? 0.2 : off), `${name}, ${deck.id} at ${r[0]}, ${d.toFixed(1)} across: ${found.toFixed(2)} for ${y.toFixed(2)}`)
        }
      }
})

test('the way under the two channel spans is as high as it is', () => {
  for (const [id, from, to] of [['bridge-south', 311.6, 332.4], ['bridge-north', 202.3, 214.1]] as const) {
    const deck = deckOf(id)
    const [least, most] = deck.clearance.channel!
    for (const { name, at } of forms) {
      let low = Infinity
      for (const r of deck.rows.filter((r) => r[0] > from && r[0] < to))
        for (let d = r[7]; d <= r[8]; d += 0.25) {
          const under = at(...across(r, d)).at(-1)!
          // The piers at its ends go down into the water.
          if (under > highWater) low = Math.min(low, under - highWater)
        }
      assert.ok(low > least - 0.1 && low < most + 0.1, `${id} ${name}: ${low.toFixed(2)} m, measured ${least} to ${most}`)
    }
  }
})

test('no gap is left where a ramp parts from a bridge', () => {
  const joins: [main: string, ramp: string, end: 'start' | 'finish'][] = [
    ['bridge-south', 'bridge-south-ramp-bayshore', 'finish'],
    ['bridge-south', 'bridge-south-ramp-hospital', 'start'],
    ['bridge-north', 'bridge-north-ramp-bayshore', 'start'],
  ]
  for (const [main, ramp, end] of joins) {
    const [deck, by] = [deckOf(main), deckOf(ramp)]
    const mouth = by.rows.at(end === 'start' ? 0 : -1)!
    // From the middle of the ramp's mouth back over the main road, on a grid as fine as a hand. The two roads part at the mouth itself.
    const back = end === 'start' ? -1 : 1
    const middleOf = deck.rows.reduce((best, r) => (Math.hypot(r[1] - mouth[1], r[3] - mouth[3]) < Math.hypot(best[1] - mouth[1], best[3] - mouth[3]) ? r : best))
    for (const { name, top, slack } of forms)
      for (let s = 0.6; s < 14; s += 0.17)
        for (let k = 0; k <= 1; k += 0.02) {
          const [x, z] = [mouth[1] + (middleOf[1] - mouth[1]) * k + mouth[5] * back * s, mouth[3] + (middleOf[3] - mouth[3]) * k - mouth[4] * back * s]
          const level = deckAt(deck, x, z, 9) ?? middleOf[2]
          assert.ok(covered(top, x, z, level, slack), `${main} at ${ramp}, ${name}: nothing at ${x.toFixed(1)}, ${z.toFixed(1)}`)
        }
  }
})

test('no road has a hole in it, and its sides come down to the ground', () => {
  // From kerb to kerb, a hand at a time. The lines of the kerbs are drawn smoother than they were read, so the last two hands are left out.
  for (const { name, top, slack } of forms)
    for (const deck of data.decks)
      for (let i = 1; i + 2 < deck.rows.length; i++) {
        const [a, b] = [deck.rows[i], deck.rows[i + 1]]
        if (!a[12] && Math.min(a[2], b[2]) < 0.85) continue
        for (let t = 0.03; t < 1; t += 0.094) {
          const mix = (n: number) => (a[n] as number) + ((b[n] as number) - (a[n] as number)) * t
          for (let d = mix(7) + 0.2; d < mix(8) - 0.19; d += 0.12) {
            const [x, z] = [mix(1) + mix(4) * d, mix(3) + mix(5) * d]
            assert.ok(covered(top, x, z, mix(2), slack), `${deck.id} ${name} at ${(a[0] + t * (b[0] - a[0])).toFixed(1)}: nothing ${d.toFixed(2)} across`)
          }
        }
      }
  // On an embankment something stands at either edge that goes down into the ground.
  for (const deck of data.decks)
    for (const r of deck.rows) {
      if (r[12] || r[2] < 1.2) continue
      for (const [d, ground] of [[r[6], r[13] ?? 0.5], [r[9], r[14] ?? 0.5]]) {
        // Beside the ramp's lane the survey has the edge of the road too far in (its rows from 163.6 to 193.6).
        if (deck.id === 'bridge-north' && d > 0 && r[0] > 163 && r[0] < 194) continue
        const [x, z] = across(r, d)
        const side = whole.some((t) => Math.min(t[1], t[4], t[7]) < ground - 0.05 && Math.min(t[0], t[3], t[6]) < x + 2 && Math.max(t[0], t[3], t[6]) > x - 2 && Math.min(t[2], t[5], t[8]) < z + 2 && Math.max(t[2], t[5], t[8]) > z - 2)
        assert.ok(side, `${deck.id} at ${r[0]} stands on nothing`)
      }
    }
})

test('between the road and its parapet nothing is left open', () => {
  const { top } = forms[1]
  let parapets = 0
  for (const deck of data.decks)
    for (let i = 1; i + 2 < deck.rows.length; i++) {
      const [a, b] = [deck.rows[i], deck.rows[i + 1]]
      if (!a[12] || !b[12]) continue
      for (const t of [0.1, 0.4, 0.7])
        for (const way of [-1, 1]) {
          const mix = (n: number) => (a[n] as number) + ((b[n] as number) - (a[n] as number)) * t
          const kerb = way * mix(way < 0 ? 7 : 8)
          // Outward from near the kerb: an open place with a parapet behind it is a hole, one with nothing behind it the edge.
          let open = 0
          for (let d = kerb - 0.4; d < kerb + 3; d += 0.04) {
            const [x, z] = [mix(1) + mix(4) * d * way, mix(3) + mix(5) * d * way]
            const y = top(x, z)[0] ?? -Infinity
            if (y < mix(2) - 0.8) {
              open ||= d
              if (d - open > 0.4) break
            } else if (y > mix(2) + 0.45) {
              // Where a ramp swings away the parapet behind the opening is that of the other bridge.
              if (open && data.decks.some((o) => o !== deck && deckAt(o, x, z, 1.2) !== undefined)) break
              parapets++
              assert.equal(open, 0, `${deck.id} at ${mix(0).toFixed(1)}: open ${(open * way).toFixed(2)} across`)
              break
            }
          }
        }
    }
  assert.ok(parapets > 1500, `${parapets} looked at`)
})

test('every lamp of the bridges lights its own deck', () => {
  assert.equal(bridges.lamps.length, data.decks.reduce((n, d) => n + d.lamps.length, 0))
  assert.deepEqual(bridges.lamps, deckLamps(data.decks))
  for (const { head, pool, reach } of bridges.lamps) {
    const levels = data.decks.flatMap((d) => deckAt(d, pool[0], pool[2], 2) ?? [])
    assert.ok(levels.some((y) => Math.abs(y - pool[1]) < 0.4), `a pool at ${pool.map((v) => v.toFixed(1))}`)
    assert.ok(head[1] > pool[1] + 4 && reach > 3 && reach < 14)
  }
})

test('without the ground of the landing they are drawn all the same', () => {
  const alone = bridgeMesh({ ...data, landing: null })
  while (alone.prepare());
  assert.ok(alone.triangles > 9000)
  alone.dispose()
})
