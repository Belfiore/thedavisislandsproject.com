// What the second audit put right in the water, on the shore, at the docks and in the yards (data/scene/places/audit-green.json).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import record from '../data/scene/places/audit-green.json'
import shore from '../src/content/shore.generated.json'
import grounds from '../src/content/grounds.generated.json'
import { ashore, bare, gone } from '../src/atlas/docks'
import { clearOf, crown, formFor, forms } from '../src/atlas/flora'
import { presentShore } from '../src/atlas/shore'
import { seen, type XY } from '../src/atlas/water'

const within = ([x, z]: XY, ring: XY[]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[ax, az], [bx, bz]] = [ring[i], ring[j]]
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) hit = !hit
  }
  return hit
}
const land = (p: XY) => presentShore.some((ring) => within(p, ring as XY[]))

test('whatever was put there by hand says where it comes from, when, and how sure it is, and has an id of its own', () => {
  const { misread, docksMisread, ...drawn } = record.grounds
  const ids = new Set<string>()
  for (const [list, rows] of Object.entries(drawn))
    for (const row of rows as { id: string; source: string; date: string; confidence: string }[]) {
      assert.ok(row.source in record.sources && /^\d{4}-\d\d$/.test(row.date) && ['measured', 'interpreted', 'estimated'].includes(row.confidence), `${list} ${row.id}`)
      assert.ok(!ids.has(list + row.id), `${list} ${row.id} twice`)
      ids.add(list + row.id)
    }
  // What is left out is left out for a reason, and once.
  for (const row of [...misread, ...docksMisread]) assert.ok(row.why.length > 10, row.id)
  assert.equal(new Set(misread.map((r) => r.id)).size, misread.length)
})

test('piles that stand by themselves stand in the water, boats on trailers stand on land, and seagrass grows off the shore', () => {
  assert.ok(bare.length > 200 && ashore.length === record.grounds.boatsAshore.length)
  const dry = bare.filter((p) => land([p.x, p.z]))
  assert.ok(dry.length <= bare.length * 0.02, `${dry.length} piles on land: ${dry.map((p) => [p.x, p.z])}`)
  for (const boat of ashore) assert.ok(land(boat.at), `${boat.at}`)
  assert.equal(shore.meadows.length, record.grounds.shoreWeeds.length)
  for (const flat of shore.meadows) assert.ok(!land([flat[0] / 10, flat[1] / 10]), `${flat[0]}, ${flat[1]}`)
})

test('the pines on the bank by the ramp are Australian pines, with a crown of their own', () => {
  const pine = crown(1206, 1324, 12, 3.5, 2, 'casuarina', 1.5, '#8c9870')
  assert.equal(pine.kind, 'conifer')
  assert.ok(forms.conifer.models[formFor(pine)])
  for (const other of ['norfolk', 'cypress', 'pine']) assert.notEqual(formFor(crown(1206, 1324, 12, 3.5, 2, other, 1.5)), formFor(pine), other)
})

test('the water has the colors of the photograph: olive in the basin, grey blue in the open bay, near black in the dredged channel', () => {
  const [shallow, coast, deep, channel, basin] = [seen.shallow, seen.coast, seen.deep, seen.channel, seen.basin].map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)))
  for (const [, g, b] of [shallow, coast, basin]) assert.ok(g > b)
  // The open bay is a little bluer than green in both winters' photographs (#5b7a7e and #3b585e, 300 m off the west shore).
  assert.ok(deep[2] > deep[1] && deep[2] < deep[1] * 1.2 && deep[0] > deep[2] * 0.4)
  const sum = (c: number[]) => c[0] + c[1] + c[2]
  assert.ok(sum(shallow) > sum(coast) && sum(deep) > sum(channel))
})

test('no bush grows in a pool or through a parked car, and a palm that leans over a pool has its foot on the deck', () => {
  const pool = [0, 0, 80, 0, 80, 40, 0, 40]
  const car = [200, 20, 90, 0, 0]
  const plant = (kind: 'shrub' | 'royal', x: number, z: number, size = 1.5) => ({ kind, x, z, size, height: 2, turn: 0 }) as unknown as Parameters<typeof clearOf>[0][number]
  assert.equal(clearOf([plant('shrub', 4, 2)], [pool], []).length, 0, 'a bush in the water')
  assert.equal(clearOf([plant('shrub', 20.5, 2)], [], car).length, 0, 'a bush in a car')
  const [clipped] = clearOf([plant('shrub', 4, -0.5)], [pool], [])
  assert.ok(clipped.size < 1.5 && clipped.size >= 0.4, `${clipped.size}`)
  const [palm] = clearOf([plant('royal', 4, 1)], [pool], [])
  assert.ok(palm.x === 4 && palm.z === 1 && palm.foot![1] < -1 && Math.abs(palm.foot![0]) < 0.01, 'the crown stays where the lidar has it, and the trunk stands beside the water')
  const [far] = clearOf([plant('shrub', 40, 40)], [pool], car)
  assert.equal(far.size, 1.5)
})

test('a deck runs on under the pool that lies in it, with no hole of an older reading beside it', () => {
  const flat = (r: number[]) => r.flatMap((_, i) => (i % 2 ? [] : [[r[i], r[i + 1]] as XY]))
  const size = (r: number[]) => Math.abs(flat(r).reduce((n, [x, z], i, all) => n + x * all[(i + 1) % all.length][1] - all[(i + 1) % all.length][0] * z, 0)) / 2
  const middle = (r: number[]): XY => [0, 1].map((k) => flat(r).reduce((n, p) => n + p[k], 0) / (r.length / 2)) as XY
  const pools = grounds.pools as { r: number[] }[]
  // Only paving drawn by hand may still part round its pool: there one hand drew the two.
  const holes = (grounds.paving as { h?: number[][] }[]).flatMap((p) => p.h ?? [])
  const cut = holes.filter((h) => pools.some(({ r }) => within(middle(r), flat(h)) && size(h) < 1.7 * size(r)))
  assert.ok(cut.length < 60, `${cut.length} of ${holes.length} holes in a deck have a pool in them`)
})

test('where the lidar shows the grass bare or other boats, those of the older photograph are gone', () => {
  assert.ok(record.grounds.yardsCleared.length > 0)
  assert.ok(gone([861.1, 1612.9]) && gone([953.5, 1583.8]), 'the catamaran and a racing boat by the road')
  assert.ok(!gone([755, 1612]) && !gone([740, 1440]), 'the club keeps its boats')
})

test('a sheet of washed ground that a second look had in pieces is drawn in those pieces', () => {
  for (const by of record.grounds.shoreWashed) {
    assert.ok(by.rings.length > 1 && by.why.length > 10, by.id)
    assert.ok((shore.washed as unknown[]).length > by.rings.length)
  }
})
