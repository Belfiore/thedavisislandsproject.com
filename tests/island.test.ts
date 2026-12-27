import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { local, type AtlasData, type Point } from '../src/atlas/geo'
import { dispose, geometry } from '../src/atlas/geometry'
import { atPool } from '../src/atlas/pool'
import { isFront } from '../src/atlas/street/outline'
import { frontOfWay } from '../src/atlas/street/record'
import { above } from '../src/atlas/street/roof'
import { street } from '../src/atlas/street/route'
import type { Face, Model } from '../src/atlas/street/parts'
import { chosen, crownOf, grade, inScope, island, levels as steps, outline, replaced, selection, type XY } from '../src/atlas/street/surround'
import { islandMesh, selectedMesh, square } from '../src/atlas/street/mesh'
// @ts-expect-error: a plain ES module without types
import { byHand } from '../scripts/by-hand.mjs'
import { framed, type Frame } from '../src/atlas/flora'
import { drawn as models } from '../src/atlas/street/models'
import { slugOfWay } from '../src/atlas/landmark-ways'
import { surveyed } from '../src/content/streetscape'
import { heightWords } from '../src/content/heights'
import { present } from '../src/content/village'
import { sceneBuilding, sceneBuildings } from '../src/content/scene'
import { crest, datum, footing } from './support/crest'
import { islandBuildings, islandCounts, islandFor, islandGaps, islandRemoved, islandSources, islandWaiting, type IslandBuilding } from '../src/content/island'

const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
const raw = JSON.parse(readFileSync('data/scene/island-2026.json', 'utf8'))
const levels = ['measured', 'estimated', 'interpreted']
// What was put right by hand (data/scene/places): houses that stand on a new plan since the City drew its outlines, and
// outlines that nothing stands on: the lidar of January 2025 shows bare ground there, and the County roll has no newer building.
const hands = byHand('roofs') as unknown as { buildings: Record<string, { walls?: unknown[]; source: string | string[] }>; gone: { id: string; why: string }[]; added: { id: string; why: string; confidence: string; faces?: { kind?: string; color?: string }[] }[] }
const pulledDown = new Map(hands.gone.map((row) => [row.id, row.why]))
const earlier = [present - 1, 2022, 1985, 1952, 1926]
// Roofs that no outline has (data/scene/outbuildings-2026.json): their edge is read from the lidar itself.
const unmapped = (b: { id: string }) => b.id.startsWith('out-')
const area = (ring: XY[]) => Math.abs(ring.reduce((n, [x, y], i) => n + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0) / 2)
const inside = ([x, y]: XY, ring: XY[]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i],
      [c, e] = ring[j]
    if (b > y !== e > y && x < ((c - a) * (y - b)) / (e - b) + a) hit = !hit
  }
  return hit
}
/** How far a point lies from the line between two others. */
const away = ([x, y]: XY, [a, b]: XY, [c, d]: XY) => {
  const t = Math.min(1, Math.max(0, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1)))
  return Math.hypot(a + t * (c - a) - x, b + t * (d - b) - y)
}
/** A closed ring's middle in street metres, as the pipeline takes it: the mean of its corners. */
const middle = (ring: Point[]): XY => {
  const pts = ring.slice(0, -1).map((p) => street(...(local(p) as [number, number])))
  return [pts.reduce((n, p) => n + p[0], 0) / pts.length, pts.reduce((n, p) => n + p[1], 0) / pts.length]
}
// The Village blocks, which have their own data file: stations, then offsets (scripts/scene/lidar.py).
const village = ([s, d]: XY, slack = 0) => s >= -250 - slack && s <= 517 + slack && Math.abs(d) <= 176 + slack
const tops = (faces: Face[]) => Math.max(...faces.flatMap(([, ...corners]) => (corners as number[][]).map((c) => c[1])))
const triangles = (model: Model) => model.reduce((n, p) => n + p.faces.reduce((m, f) => m + (f.length === 5 ? 2 : 1), 0), 0)

test('the island data loads: every building has an outline, a sourced height, a roof form, a date and a confidence', () => {
  assert.ok(islandBuildings.length > 1500, `${islandBuildings.length} buildings outside the Village blocks`)
  assert.equal(new Set(islandBuildings.map((b) => b.id)).size, islandBuildings.length)
  for (const b of islandBuildings) {
    assert.match(b.id, /^((city|osm)-\d+(-\d+)?|out--?\d+--?\d+)$/, b.id)
    assert.equal(b.lod, 3, b.id)
    assert.equal(b.village, false, b.id)
    assert.ok(!b.landmark && !b.research && !b.walls, b.id + ' carries nothing that belongs to the Village')
    assert.ok(b.ring.length >= 4, b.id)
    assert.deepEqual(b.ring[0], b.ring.at(-1), b.id + ' outline is closed')
    for (const [lon, lat] of b.ring) assert.ok(lon > -82.464 && lon < -82.444 && lat > 27.906 && lat < 27.941, b.id + ' lies on the island')
    assert.ok(area(outline(b.ring)) >= 4, b.id + ' is a building, not a post')
    assert.ok(islandSources[b.outline.source], b.id + ' outline source')
    assert.ok(islandSources[b.height.source], b.id + ' height source')
    assert.ok(b.height.value > 1.5 && b.height.value < 110, `${b.id} height ${b.height.value}`)
    assert.ok(b.height.eave <= b.height.value + 0.01 && b.height.value <= b.height.top + 0.01, b.id + ' eave, median and top are in order')
    assert.ok(['flat', 'parapet', 'hip', 'gable', 'shed', 'unknown'].includes(b.roof.type), b.id)
    assert.ok(['high', 'medium', 'low'].includes(b.roof.confidence), b.id)
    assert.ok(b.storeys >= 1, b.id)
    for (const level of [b.confidence, b.outline.confidence, b.height.confidence]) assert.ok(levels.includes(level), b.id)
    assert.ok(b.outline.date && b.height.date, b.id + ' carries the date of its outline and of its height')
    assert.ok(Array.isArray(b.flags), b.id)
  }
})

test('a building on a lidar tile not yet fetched is drawn at an estimate that says so, never as if measured', () => {
  const waiting = new Set(islandWaiting)
  const drawn = new Map(islandBuildings.map((b) => [b.id, b]))
  assert.equal(waiting.size, islandWaiting.length)
  for (const id of waiting) {
    const b = drawn.get(id)
    assert.ok(b, id + ' waits for a tile and is drawn meanwhile')
    assert.notEqual(b.height.method, 'lidar-median', id)
    assert.notEqual(b.height.confidence, 'measured', id)
    assert.notEqual(b.confidence, 'measured', id)
    assert.ok(b.flags.some((f) => f.startsWith('Not yet measured')), id + ' says it is not yet measured')
  }
  for (const b of islandBuildings) {
    assert.equal(b.flags.some((f) => f.startsWith('Not yet measured')), waiting.has(b.id), b.id)
    // Where the height is only assumed there is no evidence of it at all: one plain storey.
    if (b.height.method !== 'assumed') continue
    assert.ok(waiting.has(b.id), b.id + ' is assumed only while its tile is missing')
    assert.equal(b.height.value, 3.2, b.id)
    assert.equal(b.storeys, 1, b.id)
    assert.equal(b.height.confidence, 'interpreted', b.id)
    assert.equal(b.confidence, 'interpreted', b.id)
    assert.equal(b.roof.type, 'unknown', b.id)
    assert.ok(b.flags.some((f) => f.includes('one storey assumed')), b.id)
  }
})

test('island buildings stand on the island, outside the Village blocks, and none is held by both files', () => {
  const shores = atlas.land.map((ring) => ring.slice(0, -1).map((p) => street(...(local(p) as [number, number])) as XY))
  const held = sceneBuildings.map((b) => ({ id: b.id, ring: outline(b.ring) }))
  for (const b of islandBuildings) {
    const at = middle(b.ring)
    assert.equal(sceneBuilding(b.id), undefined, b.id + ' is in the Village file too')
    // The Village file holds mapped outlines only, so a roof that no outline has is held here wherever it stands.
    if (!unmapped(b)) assert.ok(!village(at, -0.01), `${b.id} at ${at.map((v) => v.toFixed(0))} belongs to the Village file`)
    // A boathouse stands over the water, a slip's length from the shore at most.
    if (b.over === 'water') assert.ok(unmapped(b) && shores.some((shore) => shore.some((p, i) => away(at, p, shore[(i + 1) % shore.length]) < 25)), b.id + ' stands beside the shore')
    else assert.ok(shores.some((shore) => inside(at, shore)), b.id + ' stands on the island')
    for (const v of held) assert.ok(!inside(at, v.ring), `${b.id} stands inside ${v.id}`)
  }
  // And the other way: every building of the Village file is inside the Village blocks.
  for (const b of sceneBuildings) assert.ok(village(middle(b.ring), 0.01), b.id)
  const rings = islandBuildings.map((b) => outline(b.ring))
  for (const v of sceneBuildings) {
    const at = middle(v.ring)
    assert.ok(!rings.some((ring) => inside(at, ring)), v.id + ' stands inside an island building')
  }
})

/** Risen since the lidar flew, and drawn from what is on record of it: the Taneja Tower of the hospital. */
const risen = 'city-411945'
test('a building newer than the lidar stands at an estimate that says so, and there is one', () => {
  const late = islandBuildings.filter((b) => b.height.method === 'floors on record')
  assert.deepEqual(late.map((b) => b.id), [risen])
  const [tower] = late
  for (const level of [tower.confidence, tower.outline.confidence, tower.height.confidence]) assert.equal(level, 'estimated')
  assert.equal(tower.outline.source, 'tower-on-record-2026')
  assert.equal(tower.height.source, 'tower-on-record-2026')
  assert.ok(tower.flags.some((f) => f.includes('since the lidar flew')))
  assert.equal(tower.storeys, 13)
  // Its area is between the two figures published, 534,000 and 565,000 square feet, within a tenth.
  const feet = tower.area * 13 * 10.764
  assert.ok(feet > 534_000 * 0.9 && feet < 565_000 * 1.1, `${feet.toFixed(0)} sq ft`)
})

test('outlines are the City’s; an OpenStreetMap outline only fills a gap, and says so; a roof neither has is read from the lidar', () => {
  const sources: Record<string, number> = {}
  for (const b of islandBuildings) if (b.id !== risen) sources[b.outline.source] = (sources[b.outline.source] ?? 0) + 1
  assert.deepEqual(Object.keys(sources).sort(), ['city-footprints', 'osm', 'usgs-lidar-2025'])
  assert.ok(sources['city-footprints'] > 12 * sources.osm, JSON.stringify(sources))
  const boxOf = (ring: XY[]) => [Math.min(...ring.map((p) => p[0])), Math.min(...ring.map((p) => p[1])), Math.max(...ring.map((p) => p[0])), Math.max(...ring.map((p) => p[1]))]
  const city = islandBuildings.filter((b) => b.outline.source === 'city-footprints').map((b) => ({ ring: outline(b.ring), box: boxOf(outline(b.ring)) }))
  for (const b of islandBuildings) {
    assert.equal(b.id.startsWith('osm-'), b.outline.source === 'osm', b.id)
    // A house on a new plan keeps the City's id. Its walls were traced on the lidar, and its record by hand says so.
    if (!unmapped(b) && b.outline.source === 'usgs-lidar-2025') assert.ok(hands.buildings[b.id]?.walls?.length && [hands.buildings[b.id].source].flat().includes('usgs-lidar-2025'), `${b.id} was traced again`)
    else assert.equal(unmapped(b), b.outline.source === 'usgs-lidar-2025', b.id)
    if (b.outline.source !== 'osm') continue
    assert.ok(b.flags.some((f) => f.startsWith('Outline from OpenStreetMap')), b.id + ' is flagged as a gap filler')
    // With no City outline, only a roof in the lidar shows that the mapped building still stands.
    assert.ok(b.height.method === 'lidar-median' || islandWaiting.includes(b.id), b.id + ' stands in the lidar')
    assert.notEqual(b.confidence, 'measured', b.id)
    assert.equal(b.mapped, Number(b.id.slice(4)), b.id + ' takes the place of its own mapped block')
    // The City has no building here: fewer than a quarter of the points across it lie on a City outline.
    const ring = outline(b.ring)
    const [x0, y0, x1, y1] = boxOf(ring)
    const near = city.filter((c) => c.box[0] < x1 && c.box[2] > x0 && c.box[1] < y1 && c.box[3] > y0)
    let mine = 0,
      taken = 0
    for (let x = x0 + 0.25; x < x1; x += 0.5)
      for (let y = y0 + 0.25; y < y1; y += 0.5) {
        if (!inside([x, y], ring)) continue
        mine++
        if (near.some((c) => inside([x, y], c.ring))) taken++
      }
    assert.ok(mine > 0 && taken / mine < 0.25, `${b.id}: ${taken} of ${mine} points lie on a City outline`)
  }
})

test('every island height is the lidar median, or says what else it is', () => {
  let estimates = 0
  const survey = new Map(['island', 'outbuildings'].flatMap((name) => (JSON.parse(readFileSync(`data/scene/${name}-2026.json`, 'utf8')).buildings as { id: string; height: IslandBuilding['height'] }[]).map((b) => [b.id, b.height] as const)))
  for (const b of islandBuildings) {
    if (b.height.method === 'storeys-estimate') {
      estimates++
      assert.equal(b.height.confidence, 'estimated', b.id)
      assert.equal(b.height.source, 'hcpa-parcels', b.id)
      assert.equal(b.height.value, Math.round(b.storeys * 3.2 * 10) / 10, b.id)
      assert.ok(b.flags.some((f) => f.includes('County roll')), b.id)
      assert.notEqual(b.confidence, 'measured', b.id)
      assert.equal(b.roof.type, 'unknown', b.id + ' has no roof form: plain massing')
    } else if (b.height.method !== 'assumed' && b.id !== risen) {
      // What is called the median of the survey is the one on record. The middle of planes drawn by hand and the lowest returns under a tree have names of their own.
      if (b.height.method === 'lidar-median') assert.deepEqual([survey.get(b.id)?.method, survey.get(b.id)?.value], ['lidar-median', b.height.value], b.id)
      else if (b.height.method === 'lidar-lowest') assert.ok(b.flags.some((f) => f.startsWith('Under a tree')) && heightWords(b).state === 'estimated', b.id)
      else {
        assert.equal(b.height.method, 'lidar-planes', b.id)
        assert.ok(hands.added.some((one) => one.id === b.id) || hands.buildings[b.id]?.walls, `${b.id} was not drawn by hand`)
        // Neither a roof that is a default nor its height is passed off as seen.
        assert.equal(b.roof.confidence, { measured: 'high', interpreted: 'medium', estimated: 'low' }[b.height.confidence], b.id)
      }
      assert.equal(heightWords(b).note.startsWith('The middle height of the roof above the ground beside it, from'), b.height.method === 'lidar-median', b.id)
      // Measured, or marked as less: a shed whose returns are mostly leaves, or a house added by hand whose record says it is
      // not measured (its walls stood without a roof, or the lidar has only parts of it). The mark and the reason are the record's.
      if (b.height.confidence !== 'measured') {
        const row = hands.added.find((one) => one.id === b.id)
        assert.notEqual(b.confidence, 'measured', b.id)
        if (row) assert.ok(row.confidence === b.height.confidence && b.flags.includes(row.why), `${b.id} is marked as its record is`)
        else assert.ok(b.flags.some((f) => f.startsWith('Under a tree')), b.id)
      }
      assert.equal(b.height.source, 'usgs-lidar-2025', b.id)
      assert.equal(b.height.date, '2025', b.id)
    }
    // Whatever is weak is said.
    if ((b.off ?? 0) > 1) assert.ok(b.flags.some((f) => f.includes('from the roof edges')) && b.confidence !== 'measured', b.id)
    if (b.roof.confidence === 'low') assert.ok(b.flags.some((f) => f.includes('Roof form unclear')) || b.height.method !== 'lidar-median', b.id)
    if (b.confidence === 'measured') assert.ok(b.outline.source !== 'osm' && b.height.confidence === 'measured', b.id)
  }
  // Once a tile is read, an estimate is the exception: a roof the lidar could not see.
  const waiting = new Set(islandWaiting)
  const unseen = islandBuildings.filter((b) => !b.height.method.startsWith('lidar') && !waiting.has(b.id) && b.id !== risen)
  assert.ok(unseen.length < (islandBuildings.length - waiting.size) * 0.03, `${unseen.length} estimates where the lidar was read`)
  assert.ok(estimates >= unseen.length)
  for (const b of unseen) assert.ok(b.flags.some((f) => f.startsWith('No roof returns')), b.id)
  // Seen by eye against the survey: a new house whose highest wall was given for its middle, two low roofs, and two houses whose roof is a default.
  const tall = (id: string) => { const b = islandBuildings.find((one) => one.id === id)!; return [b.height.value, b.height.method, heightWords(b).title] }
  assert.deepEqual(tall('city-46835'), [5.55, 'lidar-median', 'Roof height'])
  assert.deepEqual(tall('city-440625'), [3.21, 'lidar-planes', 'Roof height'])
  for (const id of ['out--120-154', 'out--144-151']) assert.deepEqual(tall(id).slice(1), ['lidar-planes', 'Estimated height'], id)
  assert.equal(Object.values(islandCounts).reduce((a, b) => a + b, 0), islandBuildings.length)
  // They are counted as drawn: the tower on record is one of them.
  for (const key of Object.keys(islandCounts)) assert.match(key, /^((city-footprints|osm|usgs-lidar-2025) \/ (lidar-median( \(last returns\))?|lidar-planes|lidar-lowest( \(last returns\))?|storeys-estimate|assumed)|tower-on-record-2026 \/ floors on record)$/)
})

test('a roof that no outline has is added once, clear of every mapped building, and an open one stands on posts', () => {
  const added = islandBuildings.filter(unmapped)
  assert.ok(added.length > 200, `${added.length} roofs added`)
  const mapped = [...sceneBuildings, ...islandBuildings.filter((b) => !unmapped(b))].map((b) => ({ id: b.id, ring: outline(b.ring), building: b }))
  for (const b of added) {
    const at = middle(b.ring)
    // The City's outline of a house may go round the canopy before its door as well. There the canopy stands, since no roof of the house lies over it.
    for (const v of mapped) assert.ok(!inside(at, v.ring) || (b.open && !above(crownOf(v.building)?.faces ?? [], ...at)), `${b.id} stands inside ${v.id}`)
    for (const v of added) assert.ok(v === b || !inside(at, outline(v.ring)), `${b.id} stands inside ${v.id}`)
    assert.equal(b.mapped, undefined, b.id)
    assert.match(b.height.method, /^lidar-/, b.id)
    assert.ok(b.shape?.f.length, b.id + ' has measured planes')
    // One drawn by hand in more than one color keeps them: a pale rim round a gray floor.
    const colors = hands.added.find((one) => one.id === b.id)?.faces?.flatMap((f) => (f.color && f.kind !== 'pergola' ? [f.color] : [])) ?? []
    assert.deepEqual(Object.values(b.shape.dyed ?? {}).map(([color]) => color).filter((c) => colors.includes(c)), colors, b.id + ' keeps the colors it was drawn in')
    // No picture shows its walls: an open one has none, and a closed one wears those of its house, marked as a guess (outbuildings.mjs).
    assert.ok(!b.look?.wall || (!b.open && b.look.guess?.includes('wall')), b.id + ' has a wall color that no picture shows')
  }
  // On posts there is roof, soffit and post, and no wall under the edge: far fewer faces than a closed shed has.
  const open = added.filter((b) => b.open)
  assert.ok(open.length > 100, `${open.length} open roofs`)
  for (const b of open) {
    const model: Model = []
    island(model, [b], present, false)
    const names = model.map((p) => p.name)
    assert.ok(names.length === 1 && model[0].faces.length > 0, b.id)
    const low = Math.min(...model[0].faces.flatMap(([, ...corners]) => (corners as number[][]).map((c) => c[1])))
    assert.ok(low < b.height.eave - 1, b.id + ' has posts that reach down')
  }
})

test('outlines left out and roofs without an outline are listed, not drawn', () => {
  const ids = new Set(islandBuildings.map((b) => b.id))
  for (const r of islandRemoved) {
    assert.ok(r.reason.length > 20, r.id)
    assert.ok(!ids.has(r.id), r.id + ' is not drawn')
  }
  for (const g of islandGaps) assert.ok(g.area >= 30 && g.at[0] < -82.44 && g.at[1] > 27.9)
})

test('the island data file keeps no owner, folio or address', () => {
  const keys = new Set<string>()
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk)
    else if (v && typeof v === 'object')
      for (const [k, x] of Object.entries(v)) {
        keys.add(k.toLowerCase())
        walk(x)
      }
  }
  walk(raw)
  for (const banned of ['owner', 'folio', 'strap', 'pin', 'name', 'mailing', 'address']) assert.ok(![...keys].some((k) => k.includes(banned)), banned)
  assert.equal(raw.period, 'present')
})

test('every mapped block is accounted for: a measured building in its place, or the reason there is none', () => {
  const blocks = raw.blocks as { way: number; was: number; from: string; now: string | null; why?: string }[]
  const outside = atlas.buildings.filter((b) => !village(middle(b.p)))
  assert.deepEqual(blocks.map((b) => b.way).sort(), outside.map((b) => b.id).sort(), 'one row for every mapped block outside the Village blocks')
  const drawn = new Map<string, IslandBuilding | undefined>(islandBuildings.map((b) => [b.id, b]))
  let stood = 0
  for (const block of blocks) {
    const way = atlas.buildings.find((b) => b.id === block.way)!
    assert.ok(Math.abs(block.was - (way.height && way.height > 0 ? way.height : way.levels ? way.levels * 3.3 : 5)) <= 0.051, `way ${block.way} was drawn at its tag`)
    assert.ok(['height tag', 'level count', 'default'].includes(block.from))
    const mine = islandFor(block.way)
    if (block.now) {
      stood++
      // One that was pulled down since leaves bare ground, and neither it nor its mapped block is drawn.
      if (pulledDown.has(block.now)) {
        assert.ok(!drawn.has(block.now) && !mine.length && pulledDown.get(block.now)!.length > 20, `way ${block.way}: ${block.now} is gone`)
        continue
      }
      assert.ok(drawn.has(block.now) || sceneBuilding(block.now), `way ${block.way} gives way to ${block.now}`)
      if (mine.length) assert.equal(mine[0].id, block.now, `way ${block.way}`)
    } else {
      assert.ok(block.why && block.why.length > 20, `way ${block.way} has no reason`)
      assert.equal(mine.length, 0, `way ${block.way}`)
    }
  }
  assert.ok(stood > blocks.length * 0.9, `${stood} of ${blocks.length} mapped blocks have a building in their place`)
  // The join is on shared ground: a building and the block it takes the place of overlap.
  const ways = new Map(atlas.buildings.map((b) => [b.id, b]))
  for (const b of islandBuildings) {
    if (b.mapped === undefined) continue
    const way = ways.get(b.mapped)
    assert.ok(way, `${b.id} takes the place of way ${b.mapped}, which is on the map`)
    const box = (ring: Point[]) => [Math.min(...ring.map((p) => p[0])), Math.min(...ring.map((p) => p[1])), Math.max(...ring.map((p) => p[0])), Math.max(...ring.map((p) => p[1]))]
    const [a, c] = [box(b.ring), box(way.p)]
    assert.ok(a[0] < c[2] && c[0] < a[2] && a[1] < c[3] && c[1] < a[3], `${b.id} and way ${b.mapped} share ground`)
    assert.ok(islandFor(b.mapped).includes(b))
  }
  for (const way of [...new Set(islandBuildings.flatMap((b) => (b.mapped === undefined ? [] : [b.mapped])))]) {
    const list = islandFor(way)
    assert.ok(list.every((b, i) => i === 0 || list[i - 1].area >= b.area), `way ${way}: largest first`)
  }
})

test('no mapped block is drawn at its tagged height: only the pool’s forms and the Village fronts remain', () => {
  for (const b of atlas.buildings) assert.equal(replaced(b), !atPool(b.id), `way ${b.id}`)
  const { town, terrain, poolOverview, streetOverview } = geometry(atlas)
  assert.ok(poolOverview.userData.ids.every((id: number) => atPool(id) || id === 0))
  assert.ok(streetOverview.userData.ids.every(isFront))
  const ways = new Set(atlas.buildings.map((b) => b.id))
  town.traverse((mesh) => {
    if (mesh === poolOverview || mesh === streetOverview) return
    for (const id of (mesh.userData.ids ?? []) as number[]) assert.ok(!ways.has(id), `mapped way ${id} is still drawn`)
  })
  // From afar a front keeps the roof it has close to: flat and gray but for the one under tiles. They used to take a tile color by rule.
  const caps = streetOverview.geometry.getAttribute('color'),
    up = streetOverview.geometry.getAttribute('normal')
  const gray = new Set<number>(),
    red = new Set<number>()
  for (let i = 0; i < caps.count; i++) if (Math.abs(up.getY(i)) > 0.9) (caps.getX(i) > caps.getZ(i) * 2 ? red : gray).add(streetOverview.userData.ids[Math.floor(i / 3)])
  const tiled = new Set([...red].map((way) => frontOfWay(way)!.building))
  assert.ok(gray.size > 15 && tiled.size === 1, `${gray.size} gray roofs, and tile on ${[...tiled].join(', ')}`)
  dispose(town)
  dispose(terrain)
  // The Village blocks are still told apart, for the trees the lidar found there.
  assert.ok(inScope(...(local([-82.45369, 27.92647]) as [number, number])))
  assert.ok(!inScope(...(local([-82.4601, 27.9150]) as [number, number])))
})

test('undressed, island buildings are plain masses at their measured heights, each with its source', () => {
  for (const far of [true, false]) {
    const model: Model = []
    const drawn = island(model, islandBuildings, present, far)
    assert.equal(drawn.length, islandBuildings.length)
    assert.equal(model.length, islandBuildings.length)
    drawn.forEach(({ building: b, massing }, i) => {
      const part = model[i]
      assert.equal(part.name, 'Building • ' + b.id)
      assert.equal(part.id, (b as IslandBuilding).mapped ?? (b as IslandBuilding).part ?? 0, b.id + ' is picked by the mapped block it stands for, or the place it belongs to')
      assert.ok(part.from && part.from.source && part.from.date && levels.includes(part.from.confidence), b.id + ' provenance')
      assert.equal(part.signs.length, 0, b.id + ' carries no lettering')
      assert.equal(part.finish, undefined, b.id + ' carries no finish')
      // Nothing rises above the highest roof return, and the mass reaches at least the eave.
      if (massing === 'measured planes') {
        // The real roof, counted from the lawn beside it: as high as its highest measured corner and never higher.
        // One small roof has a sliver at the top that is too thin to draw, so the drawing may stop short of it. Where the reading
        // left a horn above the ridge (`settled` in street/roof.ts), the drawing stops at the height recorded for the building.
        const top = tops(part.faces) - 0.76 - grade(b)
        const corner = Math.max(...b.shape!.f.flatMap((f) => f.flatMap((ring) => ring.filter((_, k) => k % 3 === 2)))) / 100
        assert.ok(top <= corner + 0.05 && top >= Math.min(corner, b.height.top + 0.05) - 0.6, `${b.id} drawn to ${top.toFixed(2)}, highest corner ${corner}`)
        if (unmapped(b)) assert.ok(corner <= b.height.top + 0.05 && corner >= b.height.eave - 0.05, `${b.id} planes reach ${corner} of ${b.height.top}`)
      } else {
        const top = tops(part.faces) - 0.76 - 0.16
        assert.ok(top <= b.height.top + 0.05, `${b.id} drawn to ${top.toFixed(2)} of ${b.height.top}`)
        assert.ok(top >= b.height.eave - 0.05, `${b.id} drawn to ${top.toFixed(2)}, eave ${b.height.eave}`)
      }
      if (massing === 'hip' || massing === 'gable') assert.equal(b.roof.type, massing)
      // From afar a top is level, but for a tall or large block whose roof the lidar shows rising in steps.
      // The hospital's main complex alone stands wing by wing, on the wings the map records inside it.
      if (massing === 'stepped by mapped wing') assert.equal(b.id, 'city-392785')
      else if (far) assert.ok(massing === 'flat' || massing === 'flat at the median height' || (massing === 'stepped, schematic' && steps(b).length > 0), b.id + ' has a level top from afar')
      if (massing === 'stepped, schematic') assert.ok(b.roof.type !== 'hip' && b.roof.type !== 'gable' && steps(b).length > 0, b.id + ' steps without a measured level to step to')
      // Undressed they take only neutral tones: their colours come with the dressing (tests/dressing.test.ts).
      for (const [paint] of part.faces) assert.ok(['#e4ddcd', '#cdc8bc', '#a9a297', '#d6cfbf'].includes(paint), `${b.id} ${paint}`)
    })
    // The whole island from afar costs about what the mapped blocks did: some 33,000 triangles.
    // Roofs are only ever built for the squares in a close view; a building with its roof stays light.
    // Measured planes, with their edges and the walls between levels, come to some 190 a building.
    assert.ok(triangles(model) < (far ? 40000 : islandBuildings.length * 210), `${triangles(model)} triangles, ${far ? 'plain' : 'with roofs'}`)
  }
})

test('the island is drawn in squares, with roofs only on those in a close view', () => {
  const isle = islandMesh(islandBuildings)
  assert.ok(isle.squares >= 12 && isle.squares <= 60, `${isle.squares} squares`)
  assert.ok(isle.show(present))
  const plain = isle.pick
  assert.equal(plain.length, isle.squares)
  let count = 0
  for (const mesh of plain) {
    const n = mesh.geometry.getAttribute('position').count / 3
    assert.equal(n, mesh.userData.ids.length, 'one id a triangle')
    assert.ok(mesh.visible && mesh.castShadow)
    assert.equal(mesh.material, plain[0].material, 'one material serves every square')
    count += n
  }
  assert.ok(count < 40000, `${count} triangles in the far view`)
  // A click on a building finds the mapped block it stands for.
  const some = islandBuildings.filter((b) => b.mapped !== undefined && b.height.value > 3 && b.area > 80)
  for (const b of [some[0], some[Math.floor(some.length / 2)], some.at(-1)!]) {
    const ring = b.ring.slice(0, -1).map((p) => local(p))
    const x = ring.reduce((n, p) => n + p[0], 0) / ring.length,
      z = ring.reduce((n, p) => n + p[1], 0) / ring.length
    const ray = new T.Raycaster(new T.Vector3(x, 200, z), new T.Vector3(0, -1, 0))
    const hit = ray.intersectObjects(isle.pick, false)[0]
    if (!hit) continue // the middle of an L-shaped plan may lie outside it
    assert.ok(islandFor(hit.object.userData.ids[hit.faceIndex!]).length > 0, b.id)
  }
  // Close in, the squares round the view carry their roofs, and the rest keep level tops.
  const first = islandBuildings[0]
  const [x, z] = local(first.ring[0])
  const target = new T.Vector3(x, 0, z)
  isle.detail(true, target, 150)
  const near = isle.pick.filter((mesh) => !plain.includes(mesh))
  assert.ok(near.length >= 1 && near.length <= 9, `${near.length} squares with roofs`)
  for (const mesh of near) {
    mesh.geometry.computeBoundingSphere()
    const c = mesh.geometry.boundingSphere!.center
    assert.ok(Math.hypot(c.x - x, c.z - z) < 150 + square * 1.5)
  }
  assert.equal(plain.filter((mesh) => mesh.visible).length, isle.squares - near.length)
  isle.detail(false, target, 150)
  assert.deepEqual(isle.pick, plain)
  // Told what the view shows, it leaves out the squares that have no building in it, and none that have.
  const frame: Frame = { across: 60, deep: 90, bearing: 40, tilt: 50, sharp: 11 }
  let spared = 0
  for (const b of islandBuildings.filter((_, i) => i % 150 === 0)) {
    const [u, v] = local(b.ring[0])
    const about = new T.Vector3(u, 0, v)
    isle.detail(true, about, 110, true)
    const round = isle.pick.filter((mesh) => !plain.includes(mesh)).length
    isle.detail(true, about, 110, true, false, frame)
    const roofed = isle.pick.filter((mesh) => !plain.includes(mesh))
    spared += round - roofed.length
    const seen = new Set(roofed.flatMap((mesh) => [...(mesh.userData.ids as number[])]))
    for (const one of islandBuildings)
      if (one.mapped && one.ring.some((p) => framed(frame, local(p)[0] - u, local(p)[1] - v, 24))) assert.ok(seen.has(one.mapped), `${one.id} is in view and has no roof`)
  }
  assert.ok(spared > 0, `${spared} squares spared`)
  isle.detail(false, target, 150)
  // A long tour never keeps more than sixteen squares twice over, beyond those in view.
  for (const b of islandBuildings.filter((_, i) => i % 25 === 0)) {
    const [u, v] = local(b.ring[0])
    isle.detail(true, new T.Vector3(u, 0, v), 150)
  }
  assert.ok(isle.group.children.length <= isle.squares + 16 + 9, `${isle.group.children.length} meshes kept`)
  dispose(isle.group)
})

test('the selected building is its own measured mass, in the selection’s tones', () => {
  const b = islandBuildings.find((x) => x.roof.type === 'hip' && x.mapped !== undefined)!
  const model: Model = []
  selection(model, b)
  assert.equal(model.length, 1)
  for (const [paint] of model[0].faces) assert.ok(chosen.includes(paint))
  const top = tops(model[0].faces) - 0.76 - 0.16
  assert.ok(top <= b.height.top + 0.05 && top >= b.height.eave - 0.05)
  const mesh = selectedMesh(islandFor(b.mapped!))
  assert.ok(mesh.geometry.getAttribute('position').count >= 12)
  dispose(mesh)
})

test('the island’s measured buildings belong to the present day alone', () => {
  assert.ok(surveyed(present))
  assert.equal(raw.period, 'present')
  const isle = islandMesh(islandBuildings)
  assert.ok(isle.show(present) && isle.group.visible)
  assert.equal(isle.pick.length, isle.squares)
  for (const year of earlier) {
    assert.ok(!surveyed(year), String(year))
    // Nothing is drawn, nothing is shown and nothing can be clicked.
    for (const far of [true, false]) {
      const model: Model = []
      assert.deepEqual(island(model, islandBuildings, year, far), [], String(year))
      assert.equal(model.length, 0, String(year))
    }
    assert.equal(isle.show(year), false, String(year))
    assert.equal(isle.group.visible, false, String(year))
    assert.deepEqual(isle.pick, [], String(year))
  }
  assert.ok(isle.show(present))
  dispose(isle.group)
  // No measurement is dated before the survey that made it, and none is passed off as older.
  for (const b of islandBuildings) {
    // An assumed height has no date of its own: it carries its outline's.
    if (b.height.method === 'assumed') assert.equal(b.height.date, b.outline.date, b.id)
    else assert.ok(Number(b.height.date!.slice(0, 4)) >= 2025, `${b.id} height dated ${b.height.date}`)
    assert.ok(Number(b.outline.date!.slice(0, 4)) >= 2000, `${b.id} outline dated ${b.outline.date}`)
  }
})

test('a small shed the lidar could not follow has a low gray gable, and no white flat top between the trunks', () => {
  const find = (id: string) => islandBuildings.find((b) => b.id === id)!
  for (const id of ['city-338460', 'city-771916']) {
    const { shape, height } = find(id)
    assert.equal(shape?.f.length, 2, id)
    assert.deepEqual(shape.dyed?.[0], ['#6b6a66', 'shingle'], id)
    const all = shape.f.flatMap(([ring]) => ring.filter((_, i) => i % 3 === 2)).map((z) => z / 100)
    assert.ok(Math.min(...all) > height.value - 0.4 && Math.max(...all) < height.value + 0.35, `${id} keeps to the height that was measured`)
  }
  // Any other building of this kind that has no roof either is larger, is not a rectangle, or has a color someone read.
  for (const b of islandBuildings.filter((one) => one.height.method.startsWith('lidar') && !one.shape && one.ring.length === 5)) assert.ok(b.look?.roof ?? b.look?.roof2, b.id)
})

test('from afar no building stands higher than it does close by', () => {
  // The masts and crowns over a shed used to pass for its roof on the wide map.
  const height = (b: (typeof every)[number], far: boolean) => {
    const model: Model = []
    island(model, [b], present, far, true)
    return model.filter((p) => far || models[b.id] || /^(Building|Roof units)/.test(p.name)).reduce((n, p) => p.faces.reduce((m, [, ...c]) => c.reduce((k, at) => Math.max(k, at?.[1] ?? k), m), n), 0)
  }
  const every = [...sceneBuildings.filter((b) => !b.village), ...islandBuildings]
  // Close by, a few stand in the model of their neighbor and have none of their own.
  assert.deepEqual(every.filter((b) => b.shape && height(b, false) > 0 && height(b, true) > height(b, false) + 1.5).map((b) => `${b.id} ${height(b, true).toFixed(1)} from afar, ${height(b, false).toFixed(1)} close by`), [])
})

test('no roof dives into the ground', () => {
  const low = [...sceneBuildings, ...islandBuildings].filter((b) => Math.min(...(b.shape?.f ?? []).flatMap((plane) => plane.flatMap((ring) => ring.filter((_, k) => k % 3 === 2))), ...(crownOf(b)?.faces ?? []).flatMap((face) => face.rings.flat().map((p) => p[2] * 100))) < 50)
  // The one that does is the ramp of the hospital's parking deck, which runs down to the street.
  assert.deepEqual(low.map((b) => b.id), ['city-695574'])
})

test('every building on the ground of the hospital opens its record, and only what stands for its block is outlined with it', () => {
  const hospital = 28922626
  const group: Model = []
  const parts = ['city-411945', 'out--93--1722', 'out--109--1892']
  for (const id of ['city-392785', 'city-224428', 'city-322748', 'city-352625', 'city-44302', 'city-778346', ...parts]) {
    const b = islandBuildings.find((one) => one.id === id)!
    for (const far of [true, false]) {
      const model: Model = []
      island(model, [b], present, far, true)
      for (const part of model) if (part.name.endsWith(id)) assert.equal(slugOfWay(part.id), 'tampa-general-hospital', `${id} ${far ? 'from afar' : 'close by'}`)
      group.push(...model)
    }
  }
  assert.ok(group.length > 20)
  assert.deepEqual(islandBuildings.filter((b) => b.part !== undefined).map((b) => b.id).sort(), [...parts].sort())
  for (const id of parts) assert.ok(!islandFor(hospital).some((b) => b.id === id), id)
})
