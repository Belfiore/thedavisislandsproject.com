import { test } from 'node:test'
import { crest, datum, footing } from './support/crest'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { local, centre, type AtlasData } from '../src/atlas/geo'
import { street, length } from '../src/atlas/street/route'
import { record } from '../src/atlas/street/record'
import { measured, met } from '../src/atlas/street/outline'
import type { Face, Model } from '../src/atlas/street/parts'
import { crownOf, box, inScope, inset, levels as steps, mass, outline, replaced, smooth, surroundings, type XY } from '../src/atlas/street/surround'
import { Tools } from '../src/atlas/street/parts'
import { exchange } from '../src/atlas/street/exchange'
import { survey, surveyed } from '../src/content/streetscape'
import { partyWalls, present, unitsOf } from '../src/content/village'
import {
  canopy,
  lowConfidence,
  parkingSpaces,
  sceneBuilding,
  sceneBuildings,
  sceneCounts,
  sceneGaps,
  sceneRemoved,
  sceneSources,
  streetSection,
  surroundings as around,
  type SceneBuilding,
} from '../src/content/scene'

const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
const raw = JSON.parse(readFileSync('data/scene/buildings-2026.json', 'utf8'))
const levels = ['measured', 'estimated', 'interpreted']
const tops = (faces: Face[]) => Math.max(...faces.flatMap(([, ...corners]) => (corners as number[][]).map((c) => c[1])))
const area = (ring: XY[]) => Math.abs(ring.reduce((n, [x, y], i) => n + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0) / 2)

test('the scene data loads: every building has an outline, a sourced height, a roof form and a confidence', () => {
  assert.ok(sceneBuildings.length > 200)
  assert.equal(new Set(sceneBuildings.map((b) => b.id)).size, sceneBuildings.length)
  for (const b of sceneBuildings) {
    assert.ok(b.ring.length >= 4, b.id)
    assert.deepEqual(b.ring[0], b.ring.at(-1), b.id + ' outline is closed')
    for (const [lon, lat] of b.ring) assert.ok(lon > -82.46 && lon < -82.445 && lat > 27.92 && lat < 27.935, b.id + ' lies on the island')
    assert.ok(area(outline(b.ring)) >= 4, b.id + ' is a building, not a post')
    assert.ok(sceneSources[b.outline.source], b.id + ' outline source')
    assert.ok(sceneSources[b.height.source], b.id + ' height source')
    assert.ok(b.height.value > 1.5 && b.height.value < 40, `${b.id} height ${b.height.value}`)
    assert.ok(b.height.eave <= b.height.value + 0.01 && b.height.value <= b.height.top + 0.01, b.id + ' eave, median and top are in order')
    assert.ok(['lidar-median', 'storeys-estimate'].includes(b.height.method), b.id)
    assert.ok(['flat', 'parapet', 'hip', 'gable', 'shed', 'unknown'].includes(b.roof.type), b.id)
    assert.ok(['high', 'medium', 'low'].includes(b.roof.confidence), b.id)
    assert.ok(b.storeys >= 1 && b.storeys <= 6, b.id)
    for (const level of [b.confidence, b.outline.confidence, b.height.confidence]) assert.ok(levels.includes(level), b.id)
    assert.ok(b.outline.date || b.height.date, b.id + ' carries a date')
  }
})

test('every building stands inside the covered area, and none is listed twice under another source', () => {
  for (const b of sceneBuildings) {
    const ring = outline(b.ring)
    const s = ring.reduce((n, p) => n + p[0], 0) / ring.length,
      d = ring.reduce((n, p) => n + p[1], 0) / ring.length
    assert.ok(s >= -250.5 && s <= 517.5 && Math.abs(d) <= 176.5, `${b.id} at ${s.toFixed(0)}, ${d.toFixed(0)}`)
  }
  // A building from OpenStreetMap or traced from lidar fills a gap: hardly any of it lies in a City outline. One is cut in two by the City's
  // outline of the church it leans on: the low roof with the straight edge, half of which that outline has.
  const halved = 'lid-+088-154'
  const city = sceneBuildings.filter((b) => b.outline.source === 'city-footprints' || b.outline.source === 'research-village-footprints').map((b) => outline(b.ring))
  const inside = ([x, y]: XY, ring: XY[]) => {
    let hit = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [a, b2] = ring[i],
        [c, e] = ring[j]
      if (b2 > y !== e > y && x < ((c - a) * (y - b2)) / (e - b2) + a) hit = !hit
    }
    return hit
  }
  for (const b of sceneBuildings.filter((x) => x.outline.source === 'osm' || x.outline.source === 'usgs-lidar-2025')) {
    const ring = outline(b.ring)
    const [xs, ys] = [0, 1].map((k) => ring.map((p) => p[k]))
    const own: XY[] = []
    for (let x = Math.min(...xs) + 0.25; x < Math.max(...xs); x += 0.5) for (let y = Math.min(...ys) + 0.25; y < Math.max(...ys); y += 0.5) if (inside([x, y], ring)) own.push([x, y])
    const taken = own.filter((p) => city.some((r) => inside(p, r))).length / own.length
    assert.ok(taken < (b.id === halved ? 0.55 : 0.2), `${b.id}: ${(taken * 100).toFixed(0)} % of it lies in a City outline`)
    assert.ok(b.flags.length > 0, b.id + ' is flagged as a gap filler')
    assert.notEqual(b.confidence, 'measured', b.id)
  }
})

test('the Village buildings join the research records: outline, units and lidar height', () => {
  const research = JSON.parse(readFileSync('research/datasets/architecture/village-footprints-city-2026.geojson', 'utf8'))
  const heights = readFileSync('research/datasets/architecture/village-lidar-heights.csv', 'utf8').trim().split('\n')
  const head = heights[0].split(',')
  // Some columns are quoted prose with commas of their own.
  const cells = (line: string) => [...line.matchAll(/("([^"]|"")*"|[^,]*)(,|$)/g)].map((m) => m[1].replace(/^"|"$/g, ''))
  const rows = heights.slice(1).map((line) => Object.fromEntries(cells(line).map((v, i) => [head[i], v])))
  const village = sceneBuildings.filter((b) => b.village)
  assert.equal(village.length, 18)
  assert.deepEqual(village.map((b) => b.id).sort(), record.map((f) => f.building).sort())
  for (const b of village) {
    assert.equal(b.lod, 0)
    assert.equal(b.research?.building, b.id)
    assert.deepEqual(b.research?.units, unitsOf(b.id).map((u) => u.id).sort(), b.id + ' units')
    const source = research.features.find((f: { properties: { building_ref: string } }) => f.properties.building_ref === b.id)
    // The outline is the City's, exactly as the research file has it. Closed walls never alter it.
    assert.deepEqual(b.ring, source.geometry.coordinates[0].map(([x, y]: number[]) => [Math.round(x * 1e7) / 1e7, Math.round(y * 1e7) / 1e7]), b.id + ' outline')
    assert.equal(b.outline.source, 'research-village-footprints')
    const row = rows.find((r) => r.building_ref === b.id && r.lidar_epoch === '2025')!
    assert.equal(b.height.value, Number(row.roof_p50_m), b.id + ' height is the research median')
    assert.equal(b.height.source, 'research-village-lidar')
    assert.equal(b.height.method, 'lidar-median')
    assert.equal(b.height.confidence, 'measured')
    assert.equal(b.storeys, Number(row.storey_estimate))
  }
})

test('every height comes from lidar, or is a storey estimate that says so', () => {
  const methods: Record<string, number> = {}
  for (const b of sceneBuildings) {
    methods[b.height.method] = (methods[b.height.method] ?? 0) + 1
    if (b.height.method === 'storeys-estimate') {
      assert.equal(b.height.confidence, 'estimated', b.id)
      assert.equal(b.height.source, 'hcpa-parcels', b.id)
      assert.equal(b.height.value, Math.round(b.storeys * 3.2 * 10) / 10, b.id)
      assert.ok(b.flags.some((f) => f.includes('County roll')), b.id)
      assert.notEqual(b.confidence, 'measured', b.id)
    } else assert.equal(b.height.confidence, 'measured', b.id)
  }
  assert.ok(methods['lidar-median'] >= sceneBuildings.length - 3, 'Almost every height is measured')
  assert.equal(Object.values(sceneCounts).reduce((a, b) => a + b, 0), sceneBuildings.length)
  // Whatever is weak is said: a flagged building is never passed off as measured throughout.
  for (const b of lowConfidence) assert.ok(b.flags.length || b.confidence !== 'measured' || b.roof.confidence === 'low', b.id)
  for (const b of sceneBuildings) if ((b.off ?? 0) > 1) assert.ok(b.flags.some((f) => f.includes('from the roof edges')), b.id + ' is listed as off its roof')
})

test('outlines left out and roofs without an outline are listed, not drawn', () => {
  for (const r of sceneRemoved) {
    assert.ok(r.reason.length > 20, r.id)
    assert.equal(sceneBuilding(r.id), undefined, r.id + ' is not in the scene')
  }
  for (const g of sceneGaps) assert.ok(g.area >= 30 && g.area < 400)
})

test('the data file keeps no owner, folio or private address', () => {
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
  for (const banned of ['owner', 'folio', 'strap', 'pin', 'name', 'mailing']) assert.ok(![...keys].some((k) => k.includes(banned)), banned)
  // Only the Village's commercial buildings carry an address, as the research catalog already does.
  for (const b of raw.buildings) assert.equal('address' in b, b.village, b.id)
})

test('closed walls are marked interpreted, and the City outline stays as drawn', () => {
  const closed = sceneBuildings.flatMap((b) => (b.walls ?? []).filter((w) => w.closed).map((w) => [b.id, w.with].sort().join('|')))
  assert.deepEqual([...new Set(closed)].sort(), partyWalls.map((w) => [w.a, w.b].sort().join('|')).sort())
  for (const b of sceneBuildings)
    for (const w of b.walls ?? []) {
      assert.match(w.research, /^adj-\d+$/)
      assert.equal(w.confidence, w.closed ? 'interpreted' : null, `${b.id} to ${w.with}`)
      assert.equal(w.closed, w.status === 'touching')
    }
  // Where a wall is closed the drawn wall moves to the lot line, while the data keeps the City corner.
  let moved = 0
  for (const f of record) {
    const b = sceneBuilding(f.building)!
    const city = outline(b.ring)
    const drawn = measured(f)
    assert.ok(Math.abs(area(city) - area(drawn)) < 0.5, f.building + ' is measured from the same outline as the data')
    const { ring, shared } = met(f)
    if (shared.length) {
      assert.ok(b.walls?.some((w) => w.closed), f.building)
      if (ring.some(([s, d], i) => Math.hypot(s - drawn[i][0], d - drawn[i][1]) > 0.05)) moved++
    }
  }
  assert.ok(moved >= 10, `${moved} buildings have a wall moved to the lot line`)
})

test('the roof helpers hold: insets stay inside, boxes fit, smoothing keeps the area', () => {
  const l: XY[] = [[0, 0], [12, 0], [12, 5], [5, 5], [5, 11], [0, 11]]
  const inner = inset(l, 1)!
  assert.ok(inner && area(inner) < area(l))
  assert.equal(inset(l, 4), undefined, 'An inset wider than the wings folds over and is refused')
  const r = box([[0, 0], [10, 0], [10, 4], [0, 4]])!
  assert.ok(Math.abs(r.l - 10) < 1e-9 && Math.abs(r.w - 4) < 1e-9 && Math.abs(r.fill - 1) < 1e-9)
  const jog: XY[] = [[0, 0], [6, 0], [6, 0.3], [10, 0.3], [10, 6], [0, 6]]
  const plain = smooth(jog, 0.9)
  assert.ok(plain.length < jog.length && Math.abs(area(plain) - area(jog)) < 2)
})

test('the blocks around the Village are plain masses at their measured heights, each with its source', () => {
  const model: Model = []
  const drawn = surroundings(model)
  assert.equal(drawn.length, around.length)
  const parts = model.filter((p) => p.name.startsWith('Building • '))
  assert.equal(parts.length, around.length)
  for (const { building: b, massing } of drawn) {
    const part = parts.find((p) => p.name === 'Building • ' + b.id)!
    assert.ok(part.from && part.from.source && part.from.date && levels.includes(part.from.confidence), b.id + ' provenance')
    assert.equal(part.signs.length, 0, b.id + ' carries no lettering')
    // Nothing rises above the highest roof return, and the mass reaches at least the eave.
    const top = tops(part.faces) - datum(b)
    assert.ok(top <= crest(b) + 0.05, `${b.id} drawn to ${top.toFixed(2)} of ${crest(b)}`)
    assert.ok(top >= footing(b), `${b.id} drawn to ${top.toFixed(2)}, eave ${b.height.eave}`)
    if (massing === 'hip' || massing === 'gable') assert.equal(b.roof.type, massing)
    // A flat roof is drawn flat, or in steps where the lidar's levels stand clear of its deck.
    if (b.roof.type === 'flat') assert.ok(massing === 'flat' || massing === 'measured planes' || (massing === 'stepped, schematic' && steps(b).length > 0), b.id + ' ' + massing)
    // Only neutral tones: nothing is known of these buildings' colours.
    for (const [paint] of part.faces) assert.ok(['#e4ddcd', '#cdc8bc', '#a9a297', '#d6cfbf'].includes(paint), `${b.id} ${paint}`)
  }
  const triangles = parts.reduce((n, p) => n + p.faces.reduce((m, f) => m + (f.length === 5 ? 2 : 1), 0), 0)
  assert.ok(triangles < 30000, `${triangles} triangles around the Village`)
  // Tree crowns are a few prototypes copied by the hundred.
  const copies = model.filter((p) => p.instances)
  assert.ok(copies.length <= 4)
  assert.equal(copies.filter((p) => p.name.startsWith('Tree crown')).reduce((n, p) => n + p.instances!.length, 0), canopy!.trees.length)
  for (const p of copies) for (const i of p.instances!) assert.ok(i.from.source && i.from.date === '2025' && levels.includes(i.from.confidence))
})

test('the pool landmark keeps its own model, and its buildings are not drawn a second time', () => {
  const pool = sceneBuildings.filter((b) => b.landmark)
  assert.ok(pool.length >= 2 && pool.every((b) => b.landmark === 'roy-jenkins-pool' && !b.village))
  for (const b of pool) assert.ok(!around.includes(b))
  for (const way of [775139314, 775139316, 775139317]) assert.ok(!replaced(atlas.buildings.find((b) => b.id === way)!))
  assert.equal(around.length, sceneBuildings.length - 18 - pool.length)
})

test('a tree from the lidar stands on the boulevard only where the street survey has none', () => {
  // Whole decimetres of the scene's own frame. The street's trees between the shopfronts are the survey's. It left out five oaks of the
  // parking lots, which the lidar and the photograph both show.
  let missed = 0
  for (const [east, south, height, radius] of canopy!.trees) {
    const [s, d] = street(east / 10, south / 10)
    if (Math.abs(d) < 18 && s >= -8 && s <= length + 8) {
      missed++
      const near = Math.min(...survey.trees.map((t) => Math.hypot(...local(t.at).map((v, i) => v - [east, south][i] / 10))))
      assert.ok(height >= 60 && near >= Math.max(2, radius * 0.08), `crown at ${s.toFixed(0)}, ${d.toFixed(0)}, ${near.toFixed(1)} m from the survey's`)
    }
    // The smallest are the clipped beds, from 0.3 m up, and hedges a person can look over.
    assert.ok(height >= 3 && height < 350 && radius >= 2 && radius <= 160, `a crown ${height / 10} m tall and ${radius / 10} m in radius`)
  }
  assert.equal(missed, 5)
})

test('mapped blocks give way to the scene data: inside the covered area to this file, beyond it to the island file', () => {
  const gone = atlas.buildings.filter((b) => replaced(b))
  // Every mapped block but the pool's three forms. The island beyond the covered area is in tests/island.test.ts.
  assert.equal(gone.length, atlas.buildings.length - 3)
  const here = gone.filter((b) => inScope(...(local(centre(b)) as [number, number])))
  assert.ok(here.length > 150, `${here.length} mapped blocks replaced inside the covered area`)
  for (const b of here) {
    const [s, d] = street(...(local(centre(b)) as [number, number]))
    assert.ok(s > -300 && s < 570 && Math.abs(d) < 230, `way ${b.id} at ${s.toFixed(0)}, ${d.toFixed(0)}`)
  }
  assert.ok(inScope(...(local([-82.45369, 27.92647]) as [number, number])))
})

test('the surroundings belong to the present day alone', () => {
  assert.ok(surveyed(present))
  const today = exchange(present, atlas.buildings)
  assert.equal(today.around.length, around.length)
  assert.ok(today.parts.some((p) => p.name.startsWith('Building • ')))
  for (const year of [present - 1, 2022, 1985, 1926]) {
    assert.ok(!surveyed(year))
    const then = exchange(year, atlas.buildings)
    assert.equal(then.around.length, 0, String(year))
    assert.ok(!then.parts.some((p) => p.name.startsWith('Building • ') || p.name.startsWith('Tree crown')), String(year))
  }
})

test('the parking spaces and the street section carry their sources', () => {
  assert.ok(parkingSpaces.length > 100)
  for (const p of parkingSpaces) {
    assert.ok(sceneSources[p.source] && p.date && p.confidence === 'measured', p.id)
    assert.ok(['open', 'disabled'].includes(p.type))
  }
  assert.ok(streetSection && streetSection.stations.length > 50)
  for (const row of streetSection!.stations)
    for (const side of [row.west, row.east])
      if (side) {
        assert.ok(Math.abs(side.gutter) >= 6 && Math.abs(side.gutter) <= 11, `gutter at station ${row.s}`)
        if (side.kerb !== null) assert.ok(Math.abs(side.kerb) >= Math.abs(side.gutter) && Math.abs(side.kerb) <= Math.abs(side.gutter) + 8.01)
      }
})

test('a pitched roof never stands in for a flat one', () => {
  // Without measured planes a flat roof is one level at its measured deck.
  const flat = { ...(around.find((b) => b.roof.type === 'flat') as SceneBuilding), shape: undefined }
  const model: Model = []
  const t = new Tools(model, 'test')
  assert.equal(mass(t, flat), 'flat')
  const top = tops(t.part.faces) - 0.76 - 0.16
  assert.ok(Math.abs(top - (flat.roof.deck ?? flat.height.value)) < 0.01)
  // With them it is drawn as it was measured, and a survey that calls a roof flat has planes that lie flat.
  const seen = around.filter((b) => b.roof.type === 'flat' && b.shape)
  assert.ok(seen.length > 20)
  let level = 0
  for (const b of seen) {
    const part = new Tools(model, 'test ' + b.id)
    assert.equal(mass(part, b), 'measured planes')
    if (crownOf(b)!.faces.filter((f) => f.pitch < 0.12).length >= crownOf(b)!.faces.length / 2) level++
  }
  assert.ok(level > seen.length * 0.8, `${level} of ${seen.length} flat roofs lie flat`)
})
