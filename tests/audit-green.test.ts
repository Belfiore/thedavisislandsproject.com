// What the second audit put right in the water, on the shore, at the docks and in the yards (data/scene/places/audit-green.json).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import record from '../data/scene/places/audit-green.json'
import shore from '../src/content/shore.generated.json'
import { ashore, bare } from '../src/atlas/docks'
import { crown, formFor, forms } from '../src/atlas/flora'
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
