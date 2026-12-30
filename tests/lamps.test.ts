// The share of its light that each street lamp keeps where the pools of several lie over one another (src/atlas/lamps.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shares, type Lamp } from '../src/atlas/lamps'

/** The same rule held against every other lamp, not only those near by. */
const byAll = (lamps: Lamp[]) =>
  lamps.map((a) => {
    if (!a.reach) return 0
    let sum = 0
    for (const b of lamps) {
      if (b === a) sum += 1
      else if (b.reach && Math.abs(a.pool[1] - b.pool[1]) <= 1.5) sum += Math.max(0, 1 - ((a.pool[0] - b.pool[0]) ** 2 + (a.pool[2] - b.pool[2]) ** 2) / b.reach ** 2) ** 2
    }
    return 1 / sum
  })

test('a lamp shares its light with those near it as it would if every lamp were asked', () => {
  let seed = 7
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  // On both sides of the origin, on the ground and on a deck, some with no light on the ground at all.
  const lamps: Lamp[] = Array.from({ length: 900 }, (_, i) => {
    const at: [number, number, number] = [(next() - 0.5) * 700, next() < 0.8 ? 0.7 : 6, (next() - 0.5) * 900]
    return { id: String(i), form: 'cobra', head: at, pool: at, reach: next() < 0.1 ? 0 : 8 + next() * 20 }
  })
  const [near, all] = [shares(lamps), byAll(lamps)]
  assert.deepEqual(near, all)
  assert.ok(near.filter((s) => s > 0 && s < 0.9).length > 100)
  assert.deepEqual(shares([]), [])
})
