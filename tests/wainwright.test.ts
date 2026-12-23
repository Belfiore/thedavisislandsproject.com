// Helen Wainwright on the 1926 map: only that year, a place that is a pure function of time, a
// circuit that stays in the water, and a caption that claims neither an exact route nor a day.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { landAt } from '../src/content/island-state'
import { local } from '../src/atlas/geo'
import { pose } from '../src/atlas/paths'
type Geography = { outlines: { id: string; polygons?: [number, number][][][] }[] }
import {
  lap,
  offing,
  swimAt,
  swimCaption,
  swimCircuit,
  swimClear,
  swimLandIds,
  swimShown,
  swimYear,
} from '../src/atlas/wainwright'
import type { XY } from '../src/atlas/water'

const fixture = JSON.parse(readFileSync(new URL('./fixtures/wainwright-island.json', import.meta.url), 'utf8')) as {
  rings: XY[][]
}

test('she is drawn only in the 1926 view, and only while Island Stories are on', () => {
  assert.equal(swimYear, 1926)
  assert.equal(swimShown(1926), true)
  assert.equal(swimShown(1926, false), false)
  for (const year of [1921, 1925, 1927, 1928, 1950, 2026]) assert.equal(swimShown(year), false, String(year))
})

test('the caption claims neither a surveyed course nor the day of the swim, and has no em dash', () => {
  assert.match(swimCaption, /illustration/i)
  assert.match(swimCaption, /no surveyed course/)
  assert.match(swimCaption, /paper's, not the swim's/)
  assert.doesNotMatch(swimCaption, /April 26|26 April|ten miles|four hours/)
  assert.doesNotMatch(swimCaption, /—/)
})

test('her place is a pure function of time, and one lap returns her to the start', () => {
  const path = swimCircuit(fixture.rings)!
  assert.ok(path.length > 800)
  const a = swimAt(path, 0, pose())
  const b = swimAt(path, 0, pose())
  assert.deepEqual([a.x, a.z, a.turn], [b.x, b.z, b.turn])
  const later = swimAt(path, 12_000, pose())
  assert.ok(Math.hypot(later.x - a.x, later.z - a.z) > 20)
  const again = swimAt(path, 12_000, pose())
  assert.deepEqual([later.x, later.z], [again.x, again.z])
  const home = swimAt(path, lap, pose())
  assert.ok(Math.hypot(home.x - a.x, home.z - a.z) < 0.05)
  const back = swimAt(path, -5_000, pose())
  const same = swimAt(path, lap - 5_000, pose())
  assert.ok(Math.hypot(back.x - same.x, back.z - same.z) < 0.05)
})

test('the illustrative circuit stays in the water round a square island', () => {
  const path = swimCircuit(fixture.rings)!
  assert.equal(swimClear(path, fixture.rings, offing - 12), true)
  const start = swimAt(path, 0, pose())
  assert.ok(Math.hypot(start.x, start.z) > 200)
})

test('the 1926 map has land to swim around, and that land is the dredging view', () => {
  const land = landAt(1926)
  assert.ok(land)
  assert.equal(land!.status, 'dredging')
  const ids = swimLandIds(land!)
  assert.ok(ids.includes(land!.solid.id))
  assert.ok(land!.making.every((m) => ids.includes(m.id)))
  assert.ok(!ids.includes(land!.plan?.id ?? ''))
})

test('on the 1926 land the illustrative circuit stays in the water', () => {
  const land = landAt(1926)!
  const geography = JSON.parse(readFileSync(new URL('../public/geography.json', import.meta.url), 'utf8')) as Geography
  const ids = new Set(swimLandIds(land))
  const rings = geography.outlines
    .filter((o) => ids.has(o.id))
    .flatMap((o) => (o.polygons ?? []).flatMap((polygon) => polygon.map((ring) => ring.map(local) as XY[])))
  const path = swimCircuit(rings)
  assert.ok(path && path.length > 2000, 'the circuit is long enough to go round the drawn islands')
  assert.equal(swimClear(path!, rings), true)
  assert.equal(swimClear(path!, rings, 30), true)
  const a = swimAt(path!, 0, pose())
  const b = swimAt(path!, 20_000, pose())
  assert.ok(Math.hypot(b.x - a.x, b.z - a.z) > 30)
})
