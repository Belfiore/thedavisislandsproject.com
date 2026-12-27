// Scene dressing: the tones, rims, windows and rooftop plant laid over the measured masses, the
// greenery planted by rule, and the docks and boats. None of it is a record, and each test here
// holds it to that: it never moves a measured height, it says what it is, and it is the same on
// every visit.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { local, type AtlasData } from '../src/atlas/geo'
import { dispose, earth, geometry, undergrowth } from '../src/atlas/geometry'
import { chance, crown, extent, flora, framed, grove, placing, planting, shades, type Grounds, type Plant, type XY } from '../src/atlas/flora'
import { ashore, bare as lonePiles, berths, docks as measuredDocks, lifts } from '../src/atlas/docks'
import { lawn } from '../src/atlas/fences'
import { presentShore } from '../src/atlas/shore'
import { berthed, cityBoats, afloat, craft, fixed, fuelDock, harbour, lengths, club, clubBasin, shapes, marina, moorings, pierRemains, rampPiers, spines, trailerPark } from '../src/atlas/marina'
import { south as southEnd } from '../src/atlas/south-end'
import { trailers } from '../src/atlas/trailers'
import { shoreField, waterLevel } from '../src/atlas/water'
import type { Face, Model } from '../src/atlas/street/parts'
import { finishOf } from '../src/atlas/street/parts'
import { shaded } from '../src/atlas/street/house'
import { plans } from '../src/atlas/street/blocks'
import { campus, capTone, dress, glazed, island, levels, outline, pads, plain, ridgeTone, rollTone, tiers, tints, toEdge, crownOf, helipads, aired, sunlit, toned, fascia, contrast } from '../src/atlas/street/surround'
import { garages, hangars, wings } from '../src/content/landmarks'
import { planted } from '../src/atlas/street/props'
import { promenade } from '../src/atlas/street/promenade'
import { present } from '../src/content/village'
import { islandBuildings } from '../src/content/island'
import { islandTrees } from '../src/content/trees'
import { above, type Plane } from '../src/atlas/street/roof'
import { street } from '../src/atlas/street/route'
import { villaDeLeon } from '../src/atlas/street/villa-de-leon'
import { crest, datum, footing } from './support/crest'

const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
const land = atlas.land.map((ring) => ring.map((p) => local(p) as XY))
const shore = shoreField(land)
const tops = (faces: Face[]) => faces.reduce((top, [, ...corners]) => Math.max(top, ...(corners as number[][]).map((c) => c[1])), -Infinity)
const area = (ring: XY[]) => Math.abs(ring.reduce((n, [x, y], i) => n + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0) / 2)
/** How far a place lies from a side of an outline. */
const toSide = ([x, z]: XY, [ax, az]: XY, [bx, bz]: XY) => {
  const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)))
  return Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t)
}
const inside = ([x, y]: XY, ring: XY[]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i],
      [c, e] = ring[j]
    if (b > y !== e > y && x < ((c - a) * (y - b)) / (e - b) + a) hit = !hit
  }
  return hit
}
const hospital = islandBuildings.find((b) => b.id === 'city-392785')!

test('the dressing never moves a measured height, and says that it is illustrative', () => {
  const model: Model = []
  const drawn = island(model, islandBuildings, present, false, true)
  assert.equal(drawn.length, islandBuildings.length)
  const all = new Set<string>(Object.values(tints).flat())
  for (const tone of Object.values(plain)) all.add(tone)
  all.add('#f0ebdf')
  let dressed = 0
  for (const { building: b, massing } of drawn) {
    // The Villa de Leon and the others drawn by hand have models of their own, each measured in a test of its own.
    if (massing === 'by hand') continue
    assert.notEqual(b.id, villaDeLeon)
    const mass = model.find((p) => p.name === 'Building • ' + b.id)!,
      extra = model.find((p) => p.name === 'Dressing • ' + b.id)
    // The mass keeps its measured source; nothing drawn on or in it rises above the highest return.
    assert.ok(mass.from && mass.from.confidence !== 'interpreted' ? true : mass.from, b.id)
    for (const part of [mass, extra]) {
      if (!part?.faces.length) continue
      const top = tops(part.faces) - datum(b)
      // A parapet is no plane of the roof. Where one was measured by itself, it is in the building's own plan (blocks.ts).
      // One home has a corner tower under a roof steeper than any plane fitted to the lidar: its returns end at 19.2 m (rows.ts).
      const rim = Math.max(crest(b), b.id === 'city-359294' ? 19.2 : 0, ...(plans[b.id]?.walls ?? []).flatMap((w) => w.z))
      assert.ok(top <= rim + 0.05, `${part.name} drawn to ${top.toFixed(2)} of ${rim}`)
    }
    assert.ok(tops(mass.faces) - datum(b) >= footing(b), b.id + ' stands lower than it was measured')
    // Walls and roofs take the colours read for this building, and the dressing's own tones where none was read.
    const own = new Set(Object.values(dress(b)))
    own.add(ridgeTone(dress(b).slope, b.look?.cover))
    // Dark tile capped in pale mortar has the tone of its caps by itself.
    if (b.shape?.caps) own.add(capTone(b.shape.caps))
    // A slope is a shade darker or lighter than its roof by the way it faces, and a few planes were read by themselves.
    for (const f of crownOf(b)?.faces ?? []) for (const paint of [dress(b).slope, dress(b).deck]) for (const made of [undefined, 'metal-seam'] as const) own.add(toned(f, paint, made))
    // A roof with no planes is painted as one flat or one slope, in the same light.
    for (const paint of [dress(b).slope, dress(b).deck]) if (!b.shape) own.add(toned({ pitch: 0, b: 0, c: 0 } as Plane, paint))
    // The roll on a ridge between two of those has their tone, as the others have the roof's.
    for (const f of crownOf(b)?.faces ?? []) if (f.own) own.add(rollTone(f.own[0], f.own[1] ?? b.look?.cover))
    // The metal edge round a flat among slopes, the dark line beside it and the line of shade at the foot of a step (`curbs` and `raise` in street/roof.ts).
    for (const paint of [...own]) for (const by of [-0.3, -0.15, -0.1, 0.14]) own.add(shaded(paint, by))
    own.add(fascia(b, dress(b)))
    // The stair towers over the roof of the apartment tower at the bridge are salmon in the photograph from Bayshore (blocks.ts).
    if (b.id === 'city-695574') own.add('#d6ad9e')
    // Where the tones of a slope and of the flat beside it came out the same, one of them stands a few steps of blue from its own (`apartFrom` in surround.ts).
    const beside = (paint: string) => [-3, -2, -1, 1, 2, 3].some((n) => own.has(paint.slice(0, 5) + (parseInt(paint.slice(5), 16) + n).toString(16).padStart(2, '0')))
    for (const [paint] of mass.faces) assert.ok(own.has(paint) || all.has(paint) || beside(paint), `${b.id} ${paint}`)
    // A material is named only for a building whose record names one.
    if (mass.finish) assert.ok(b.look, `${b.id} is finished with nothing on record`)
    if (!extra) continue
    assert.equal(extra.from?.confidence, 'interpreted')
    // The larger blocks have walls and galleries read off the lidar, and say so. Their windows are as illustrative as any.
    if (extra.from?.source === 'Scene dressing') assert.match(extra.from.basis!, /Illustrative/)
    else assert.match(`${extra.from?.source}. ${extra.from?.basis}`, /lidar.*set as such buildings have them/, b.id)
    assert.equal(extra.signs.length, 0, 'the dressing letters nothing')
    if (extra.faces.length) dressed++
    // Windows are glass and rooftop plant is metal, and nothing else is added, but to a building with a record of how it
    // looks: that one has its doors, frames, steps and trim as well (house.ts), each marked as interpreted above.
    if (!b.look) for (const [paint] of extra.faces) assert.ok(finishOf(extra, paint) === 'glass' || finishOf(extra, paint) === 'metal', `${b.id} ${paint}`)
    if (extra.faces.some(([paint]) => finishOf(extra, paint) === 'glass')) assert.ok(glazed(b) || b.look, b.id + ' is too small for windows')
  }
  assert.ok(dressed > 150, `${dressed} buildings carry windows or plant`)
  // The undressed record is untouched by any of this: neutral tones, and no dressing parts.
  const record: Model = []
  island(record, islandBuildings.slice(0, 300), present, false)
  assert.equal(record.length, 300)
  for (const p of record) for (const [paint] of p.faces) assert.ok(Object.values(plain).includes(paint))
})

test('the dressing is the same on every visit, and varied across the island', () => {
  for (const b of islandBuildings.slice(0, 400)) assert.deepEqual(dress(b), dress(b))
  const walls = new Map<string, number>(),
    roofs = new Set<string>()
  for (const b of islandBuildings) {
    const tones = dress(b)
    walls.set(tones.wall, (walls.get(tones.wall) ?? 0) + 1)
    roofs.add(tones.slope)
    for (const tone of Object.values(tones)) assert.match(tone, /^#[0-9a-f]{6}$/)
  }
  assert.ok(walls.size >= 12 && roofs.size >= 8, `${walls.size} wall tones, ${roofs.size} roof tones`)
  // No one tone takes over: the island is not one colour.
  assert.ok(Math.max(...walls.values()) < islandBuildings.length * 0.25)
  // A colour that was read is the colour drawn. One that is only a default is quiet: brick, or a wall light and pale.
  for (const b of islandBuildings) {
    const { wall } = dress(b)
    if (b.look?.wall && (b.look.shot || !b.look.guess?.includes('wall'))) {
      assert.equal(wall, b.look.made === 'brick' ? sunlit(b.look.wall, 'other') : b.look.shot ? aired(b.look.wall) : b.look.wall, b.id)
      continue
    }
    const c = new T.Color(wall).getHSL({ h: 0, s: 0, l: 0 }, T.SRGBColorSpace)
    if (c.l > 0.55 && c.s < 0.65) continue
    // The County names the brick, and a garage takes the walls of the house it belongs to.
    assert.ok(b.look?.made === 'brick' || b.look?.use === 'outbuilding', `${b.id}: ${wall} is too strong for a default`)
  }
})

test('from afar Tampa General stands wing by wing on its six mapped wings, every level a measured figure', () => {
  assert.equal(hospital.roof.type, 'flat')
  const { eave, top, value } = hospital.height
  const deck = hospital.roof.deck!
  const city = outline(hospital.ring)
  const plan = campus(hospital)!
  assert.equal(plan.wings.length, 6)
  assert.deepEqual(plan.wings.map((w) => w.way).sort(), wings.map((w) => w.way).sort())
  // Each wing keeps its mapped outline. The map and the City do not draw the complex alike: most of
  // every wing lies in the City's outline, and what lies beyond it is where the survey itself found
  // roof beyond that outline (the building's own flag). Neither outline is moved to fit the other.
  assert.match(hospital.flags.join(' '), /roof beyond this outline/)
  let covered = 0,
    mapped = 0
  for (const w of plan.wings) {
    let own = 0,
      shared = 0
    for (let x = Math.min(...w.ring.map((p) => p[0])); x < Math.max(...w.ring.map((p) => p[0])); x += 1.5)
      for (let y = Math.min(...w.ring.map((p) => p[1])); y < Math.max(...w.ring.map((p) => p[1])); y += 1.5) {
        if (!inside([x, y], w.ring)) continue
        own++
        if (inside([x, y], city)) shared++
      }
    assert.ok(shared / own > 0.5, `${w.name}: ${((100 * shared) / own).toFixed(0)}% in the City outline`)
    assert.ok(Math.abs(own * 2.25 - area(w.ring)) < area(w.ring) * 0.03)
    covered += shared
    mapped += own
    // Its level is the deck, the median, or the foot of the tower range: never a figure of its own.
    assert.ok([deck, value, 35].includes(w.level), `${w.name} at ${w.level}`)
    assert.ok(w.level >= eave && w.level <= top)
  }
  assert.ok(covered / mapped > 0.82, `${((100 * covered) / mapped).toFixed(0)}% of the wings lie in the City outline`)
  // The two largest wings stand at the median, and one wing alone carries the towers to the measured peak.
  const crowned = plan.wings.filter((w) => w.crown.length)
  assert.equal(crowned.length, 1)
  assert.equal(crowned[0].name, 'Central Core')
  assert.ok(Math.abs(crowned[0].crown[0].top - 0.16 - top) < 0.01)
  // The crown covers what the survey's highest returns do: about 3% of the whole outline.
  const crown = area(crowned[0].crown[0].roofs[0])
  assert.ok(crown > area(city) * 0.02 && crown < area(city) * 0.04, `${crown.toFixed(0)} m² of crown`)
  for (const p of crowned[0].crown[0].roofs[0]) assert.ok(inside(p, crowned[0].ring), 'the crown overhangs its wing')
  // The front on the bay that no wing covers stands at the largest roof level, inside the City outline.
  assert.ok(plan.front && plan.frontLevel === deck)
  const host = plan.wings.find((w) => w.name === 'West/Bayshore')!
  let out = 0,
    all = 0
  for (let x = Math.min(...plan.front.map((p) => p[0])); x < Math.max(...plan.front.map((p) => p[0])); x += 2)
    for (let y = Math.min(...plan.front.map((p) => p[1])); y < Math.max(...plan.front.map((p) => p[1])); y += 2) {
      if (!inside([x, y], plan.front)) continue
      all++
      if (!inside([x, y], city) && !inside([x, y], host.ring)) out++
    }
  assert.ok(all > 1500 && out / all < 0.01, `${out} of ${all} samples of the front lie outside the complex`)
  // Drawn: from the eave to the peak, and never a single slab at the median.
  const model: Model = []
  const [drawn] = island(model, [hospital], present, true)
  assert.equal(drawn.massing, 'stepped by mapped wing')
  const heights = new Set(model[0].faces.flatMap(([, ...corners]) => (corners as number[][]).map((c) => +(c[1] - 0.76 - 0.16).toFixed(2))))
  for (const level of [eave, deck, value, 35, top]) assert.ok(heights.has(level), `nothing stands at ${level} m from afar`)
  assert.ok(Math.abs(tops(model[0].faces) - 0.76 - 0.16 - top) < 0.01)
  // Where the pads have not been measured they go on the largest wing, clear of its edge and of each other.
  const at = pads(host.ring)
  assert.equal(at.length, 2)
  for (const p of at) assert.ok(inside(p, host.ring) && toEdge(p, host.ring) > 11)
  assert.ok(Math.hypot(at[0][0] - at[1][0], at[0][1] - at[1][1]) > 25)
})

test('close to, Tampa General is drawn by hand, with the two helipads where the lidar shows them', () => {
  const model: Model = []
  const [drawn] = island(model, [hospital], present, false, true)
  assert.equal(drawn.massing, 'by hand')
  const { faces } = crownOf(hospital)!
  assert.ok(faces.length > 300, `${faces.length} planes`)
  const pad = model.find((p) => p.name === 'Helipads • ' + hospital.id)!
  assert.equal(pad.from?.confidence, 'measured')
  assert.match(pad.from!.source, /lidar/i)
  assert.match(pad.from!.basis!, /markings are illustrative/)
  assert.equal(pad.signs.length, 0)
  const at = helipads(islandBuildings)
  assert.equal(at.length, 2)
  assert.ok(Math.abs(Math.hypot(at[0][0] - at[1][0], at[0][2] - at[1][2]) - 55) < 2)
  for (const [x, y, z] of at) {
    const [s, d] = street(x, z)
    // Each is painted on a level deck of the measured roof, with nothing of the building over it.
    for (let i = 0; i < 12; i++) {
      const under = above(faces, s + 6.5 * Math.cos(i * 0.5236), d + 6.5 * Math.sin(i * 0.5236))
      assert.ok(under && under.pitch < 0.03 && Math.abs(datum(hospital) + under.high - y) < 0.35, `a pad at ${x.toFixed(0)}, ${z.toFixed(0)} hangs over an edge`)
    }
  }
  assert.ok(tops(pad.faces) < at[0][1] + 0.2)
})

test('roofs that step by the lidar summary alone: each level inside the one below', () => {
  // The buildings the survey shows rising in steps, other than the hospital's mapped wings.
  const stepped = islandBuildings.filter((b) => b.id !== hospital.id && (b.roof.type === 'flat' || b.roof.type === 'parapet') && levels(b).length >= 2)
  assert.ok(stepped.length >= 2)
  for (const b of stepped) {
    const steps = levels(b)
    assert.ok(steps.every(([h, share], i) => share > 0 && share <= 0.5 && h <= b.height.top && (i === 0 || (share < steps[i - 1][1] && h > steps[i - 1][0]))))
    const ring = outline(b.ring)
    const drawn = tiers(b, ring, (b.holes ?? []).map((h) => outline(h).reverse()))
    assert.ok(drawn.length >= 1 && drawn.length <= steps.length, b.id)
    let below = area(ring)
    drawn.forEach((tier, i) => {
      const roofs = tier.roofs.reduce((n, r) => n + area(r), 0)
      assert.ok(roofs > 4 && roofs < below + 1, `${b.id} level ${i} covers ${roofs.toFixed(0)} m² over ${below.toFixed(0)}`)
      assert.ok(tier.top > tier.base)
      for (const r of tier.roofs) for (const p of r) assert.ok(inside(p, ring) || ring.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1.5), 'a level overhangs the outline')
      for (const w of tier.walls) assert.ok(Math.abs(Math.hypot(...w.out) - 1) < 1e-6)
      below = roofs
    })
    assert.ok(drawn.at(-1)!.top - 0.16 <= b.height.top + 0.01)
    const far: Model = []
    assert.equal(island(far, [b], present, true)[0].massing, 'stepped, schematic')
  }
  // A building whose returns all lie near its deck has no steps, and a pitched roof never has.
  const level = islandBuildings.find((b) => b.roof.type === 'flat' && b.height.top - (b.roof.deck ?? b.height.value) < 1)!
  assert.deepEqual(levels(level), [])
  assert.deepEqual(tiers(level, outline(level.ring)), [])
})

test('garages show open decks and hangars show doors: neither is dressed as a stucco block', () => {
  const model: Model = []
  const named = islandBuildings.filter((b) => garages.has(b.id) || hangars.has(b.id))
  assert.equal(named.length, 13)
  // The three garages of the hospital are drawn by hand and have checks of their own (hospital.test.ts).
  for (const { building: b, massing } of island(model, named, present, false, true)) {
    if (massing === 'by hand') continue
    const tones = dress(b)
    const mass = model.find((p) => p.name === 'Building • ' + b.id)!,
      extra = model.find((p) => p.name === 'Dressing • ' + b.id)!
    // The measured height stands as it was measured.
    const flat = b.roof.type !== 'hip' && b.roof.type !== 'gable'
    if (flat && !b.shape) assert.ok(Math.abs(Math.min(...mass.faces.filter(([paint]) => paint === tones.deck).flatMap(([, ...c]) => (c as number[][]).map((v) => v[1]))) - 0.76 - 0.16 - (b.roof.deck ?? b.height.value)) < 0.01, b.id)
    assert.ok(tops(mass.faces) - datum(b) <= crest(b) + 0.05)
    if (garages.has(b.id)) {
      assert.ok((b.look?.wall && (b.look.shot ? aired(b.look.wall) : b.look.wall) === tones.wall) || tints.concrete.includes(tones.wall), b.id)
      // Open decks: dark bands in rows, a row a level, and no window glass.
      assert.ok(extra.faces.length > 60, `${b.id} has ${extra.faces.length} openings`)
      for (const [paint] of extra.faces) assert.equal(finishOf(extra, paint), 'metal')
      const rows = new Set(extra.faces.map(([, a]) => (a as number[])[1].toFixed(1)))
      assert.ok(rows.size >= 5 && rows.size <= 7, `${b.id} shows ${rows.size} decks`)
    } else {
      assert.ok((b.look?.wall && (b.look.shot ? aired(b.look.wall) : b.look.wall) === tones.wall) || tints.cladding.includes(tones.wall), b.id)
      assert.ok([b.look?.roof2, b.look?.roof].some((color) => color && sunlit(color) === tones.deck) || tints.seam.includes(tones.deck) || contrast(tones.deck, tones.slope) < 0.03, b.id)
      for (const [paint] of extra.faces) assert.equal(finishOf(extra, paint), 'metal', b.id + ' has windows')
      if (flat) assert.ok(extra.faces.length >= 6, b.id + ' has no doors')
    }
  }
})

// A small made-up town for the planting rules: two streets, a park, a pitch and a few houses on a
// rectangle of land 400 m by 500 m with water all round.
const grounds: Grounds = {
  streets: [
    { id: 1, points: [[0, 0], [300, 0]], width: 9, major: true },
    { id: 2, points: [[150, -200], [150, 200]], width: 7, major: false },
  ],
  ways: [
    { points: [[0, 0], [300, 0]], width: 9 },
    { points: [[150, -200], [150, 200]], width: 7 },
    { points: [[20, 60], [120, 60]], width: 3 },
  ],
  parks: [{ id: 3, ring: [[20, 30], [120, 30], [120, 110], [20, 110]] }],
  kept: [[[200, 40], [260, 40], [260, 90], [200, 90]]],
  buildings: Array.from({ length: 12 }, (_, i) => {
    const x = 20 + (i % 6) * 45,
      z = i < 6 ? -60 : -140
    return { id: 100 + i, ring: [[x, z], [x + 18, z], [x + 18, z + 12], [x, z + 12]] as XY[] }
  }),
  toWater: (x, z) => Math.max(0, Math.min(x + 50, 350 - x, z + 250, 250 - z)),
  surveyed: (x, z) => x > 280 && z < -100,
  modelled: (x, z) => x < 10 && z > 150,
}
const reach = (p: XY, a: XY, b: XY) => {
  const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l)) : 0
  return Math.hypot(p[0] - a[0] - t * (b[0] - a[0]), p[1] - a[1] - t * (b[1] - a[1]))
}

test('greenery is planted by rule: beside streets and houses and in parks, never on them or in the water', () => {
  const plants = planting(grounds)
  assert.deepEqual(planting(grounds), plants, 'the same on every visit')
  const count = (kind: string) => plants.filter((p) => p.kind === kind).length
  assert.ok(count('oak') >= 10 && count('sabal') + count('royal') >= 4 && count('shrub') >= 10, JSON.stringify(Object.fromEntries(['oak', 'sabal', 'royal', 'shrub', 'hedge'].map((k) => [k, count(k)]))))
  for (const p of plants) {
    const at: XY = [p.x, p.z],
      tree = p.kind === 'oak' || p.kind === 'sabal' || p.kind === 'royal'
    assert.ok(grounds.toWater(p.x, p.z) > 0, `a ${p.kind} in the water at ${at}`)
    assert.ok(!grounds.modelled(p.x, p.z), `a ${p.kind} on the modelled street`)
    for (const b of grounds.buildings) assert.ok(!inside(at, b.ring), `a ${p.kind} inside house ${b.id}`)
    for (const k of grounds.kept) assert.ok(!inside(at, k), `a ${p.kind} on the pitch`)
    // No trunk or shrub stands on a carriageway.
    for (const w of grounds.ways) assert.ok(reach(at, w.points[0], w.points[1]) >= w.width / 2, `a ${p.kind} on a road at ${at}`)
    if (tree) assert.ok(!grounds.surveyed(p.x, p.z), 'a tree planted by rule where surveyed crowns stand')
    assert.ok(p.tone >= 0 && p.tone <= 1 && Number.isFinite(p.turn))
    // Natural sizes: an oak's crown, a palm's height, a shrub's spread, a hedge's length.
    if (p.kind === 'oak') assert.ok(p.size >= 3 && p.size <= 9 && p.tall! > p.size)
    if (p.kind === 'sabal') assert.ok(p.size >= 6 && p.size <= 12)
    if (p.kind === 'royal') assert.ok(p.size >= 11 && p.size <= 18.5)
    if (p.kind === 'shrub') assert.ok(p.size >= 0.4 && p.size <= 2.5)
    if (p.kind === 'hedge') assert.ok(p.size >= 1.5 && (p.tall ?? 1) <= 2)
  }
  // Street trees line the boulevard on both sides.
  const lining = plants.filter((p) => (p.kind === 'oak' || p.kind === 'royal' || p.kind === 'sabal') && Math.abs(p.z) < 12 && p.x > 5 && p.x < 295)
  assert.ok(lining.some((p) => p.z > 0) && lining.some((p) => p.z < 0) && lining.length >= 12, `${lining.length} trees along the boulevard`)
  // Plants vary: no two oaks are alike in size, turn and tone.
  const oaks = plants.filter((p) => p.kind === 'oak')
  assert.ok(new Set(oaks.map((p) => p.size.toFixed(2))).size > oaks.length * 0.8)
  assert.ok(new Set(oaks.map((p) => p.turn.toFixed(2))).size > oaks.length * 0.8)
  assert.ok(chance(3, 4, 5) === chance(3, 4, 5) && chance(3, 4, 5) !== chance(4, 3, 5) && chance(1) >= 0 && chance(1) < 1)
})

test('a lidar crown is drawn as tall and as wide as it was found, its kind read from its shape', () => {
  assert.equal(crown(0, 0, 9, 5, 1).kind, 'oak')
  assert.equal(crown(0, 0, 9, 1.8, 1).kind, 'sabal')
  assert.equal(crown(0, 0, 16, 2, 1).kind, 'royal')
  // A low, narrow crown is a small tree, not a palm.
  assert.equal(crown(0, 0, 4, 1.5, 1).kind, 'oak')
  const oak = crown(10, 20, 11, 6, 3),
    palm = crown(10, 20, 14, 2, 4)
  // An oak's crown is as wide as measured and its height follows the lidar, within the form's limits.
  const s = new T.Vector3()
  placing(oak).decompose(new T.Vector3(), new T.Quaternion(), s)
  // A little wider one way than the other, over the ground it was measured to cover.
  assert.ok(Math.abs(s.x * s.z - 36) < 1e-6 && Math.abs(s.x - 6) < 1 && Math.abs(s.y * 1.62 - 11) < 0.5)
  placing(palm).decompose(new T.Vector3(), new T.Quaternion(), s)
  assert.ok(Math.abs(s.y - 14) < 1e-6)
  assert.deepEqual(crown(10, 20, 11, 6, 3), oak)
})

test('in a close view only the trees in the frame are detailed, and from the street the far ones are single masses', () => {
  // A grid of oaks every 20 m over a square of 1.2 km, and one 2 km away.
  const plants: Plant[] = []
  for (let x = -600; x <= 600; x += 20) for (let z = -600; z <= 600; z += 20) plants.push(crown(x, z, 10, 5, x * 7 + z))
  plants.push(crown(2000, 0, 10, 5, 1))
  // How many are detailed, plain, and single masses, whichever of its kind's models each one is.
  const count = (green: ReturnType<typeof flora>) =>
    ['near', 'far', 'dot'].map((form) => (green.group.children as T.InstancedMesh[]).filter((m) => m.visible && m.userData.form === form).reduce((n, m) => n + m.count, 0))
  const frame = { across: 60, deep: 170, bearing: 0, tilt: 50 }
  const [round, fitted] = [flora(plants), flora(plants)]
  round.detail(true, new T.Vector3(), 180, true)
  fitted.detail(true, new T.Vector3(), 180, true, frame)
  assert.ok(count(fitted)[0] < count(round)[0] * 0.75, `${count(fitted)[0]} of ${count(round)[0]} detailed`)
  // The frame turns with the view, leaves room for the shade of what stands beside it, and reaches farther down than up.
  assert.ok(framed(frame, 0, -200) && framed(frame, 0, 225) && !framed(frame, 0, -225) && !framed(frame, 120, 0) && framed(frame, 80, 0))
  assert.ok(framed({ ...frame, bearing: 90 }, 200, 0) && !framed({ ...frame, bearing: 90 }, 0, 150))
  // Nothing is asked again for a small step, and it is for a turn.
  assert.equal(fitted.detail(true, new T.Vector3(6, 0, 6), 180, true, frame), false)
  assert.ok(fitted.detail(true, new T.Vector3(6, 0, 6), 180, true, { ...frame, bearing: 20 }))
  // Where a crown is few pixels across, only some of its cards of leaves are drawn, and all of them close to.
  const drawn = (sharp: number) => {
    const green = flora(plants)
    green.detail(true, new T.Vector3(), 180, true, { ...frame, sharp })
    return Math.min(detailed(green).geometry.drawRange.count, detailed(green).geometry.index!.count)
  }
  // The detailed form is modelled when the first tree is seen that close, and comes after the plain ones.
  const detailed = (green: ReturnType<typeof flora>) => (green.group.children as T.InstancedMesh[]).find((m) => m.userData.form === 'near')!
  assert.equal(detailed(flora(plants)), undefined)
  const whole = detailed(fitted).geometry.index!.count
  assert.ok(drawn(24) === whole && drawn(9) < whole * 0.6 && drawn(9) > whole * 0.25, `${drawn(9)} of ${whole}`)
  // A tree beside the view whose shade falls into it is there for the shadow pass and not for the picture.
  const shady = flora(plants)
  shady.detail(true, new T.Vector3(), 180, true, { ...frame, sharp: 1.5, fall: [6, 0] })
  const plainOnes = (shady.group.children as T.InstancedMesh[]).filter((m) => m.userData.form === 'far' && m.userData.casts > m.count)
  assert.ok(plainOnes.length)
  for (const m of plainOnes) {
    const [pictured, at] = [m.count, new T.Matrix4()]
    m.onBeforeShadow(...([] as unknown as Parameters<typeof m.onBeforeShadow>))
    assert.equal(m.count, m.userData.casts)
    for (let i = pictured; i < m.count; i++) {
      m.getMatrixAt(i, at)
      const [x, z] = [at.elements[12], at.elements[14]]
      assert.ok(!framed(frame, x, z) && shades({ ...frame, fall: [6, 0] }, x, z, 30), `${x}, ${z}`)
    }
    m.onAfterShadow(...([] as unknown as Parameters<typeof m.onAfterShadow>))
    assert.equal(m.count, pictured)
  }
  // From the street every tree is one of three: detailed, plain, or a mass; and one far beyond the houses is none.
  const street = flora(plants)
  street.detail(true, new T.Vector3(), 240, 'street')
  const [near, far, mass] = count(street)
  assert.ok(near > 0 && far > 0 && mass > 0)
  assert.equal(near + far + mass, plants.length - 1)
  // From over the whole island a surveyed crown little over a pixel across is left out, and the rest are masses.
  const small = [crown(5, 5, 3, 1.2, 1), crown(9, 9, 4, 1.6, 2)]
  const over = (least?: number) => {
    const green = flora([...plants, ...small], 0.5, least)
    green.detail(false, new T.Vector3(), 1200, true)
    return count(green).reduce((a, b) => a + b, 0)
  }
  assert.equal(over(), plants.length + 2)
  assert.equal(over(0.0032), plants.length)
})

test('where no tree is detailed (a middle zoom, night, a slow machine) only those in the frame are drawn, each once, and small ones as masses', () => {
  const plants = grove(islandTrees)
  const trees = plants.filter((p) => p.kind !== 'shrub' && p.kind !== 'hedge')
  const green = flora(plants)
  const middle = { x: -260, z: 330 }
  const drawn = (form: string) => (green.group.children as T.InstancedMesh[]).filter((m) => m.count && m.userData.form === form && m.name !== 'shrub' && m.name !== 'hedge').reduce((n, m) => n + m.count, 0)
  const cost = () => (green.group.children as T.InstancedMesh[]).reduce((n, m) => n + (m.count ? (Math.min(m.geometry.index?.count ?? Infinity, m.geometry.drawRange.count) / 3) * m.count : 0), 0)
  // A phone at zoom 5, where most landmarks open: 844 by 390 pixels at 1.65 to one.
  const frame = { across: 111, deep: 373, bearing: 40, tilt: 50, sharp: 2.9, fall: [1, 1] as [number, number] }
  const span = Math.hypot(frame.across, frame.deep)
  green.detail(false, new T.Vector3(middle.x, 0, middle.z), span, true)
  const round = cost()
  assert.ok(green.detail(false, new T.Vector3(middle.x, 0, middle.z), span, true, frame))
  const inside = trees.filter((p) => framed(frame, p.x - middle.x, p.z - middle.z, 0))
  assert.ok(inside.length > 300)
  // Every tree in the frame is there, with some room round it to pan, and no more than that.
  const all = drawn('far') + drawn('dot')
  assert.ok(all >= inside.length && all < inside.length * 2, `${all} trees for ${inside.length} in the frame`)
  assert.equal(drawn('near'), 0)
  // 14 pixels at 2.9 to the metre: crowns under 4.8 m are masses, and wider ones, which would look like boulders, are not.
  const small = (p: Plant) => extent(p).radius * 2 * frame.sharp < 14
  assert.ok(drawn('dot') >= inside.filter(small).length && drawn('far') >= inside.filter((p) => !small(p)).length)
  // It was twice as slow to draw as after phase 2 when a whole circle of them was drawn with every leaf.
  assert.ok(cost() < round * 0.35, `${Math.round(cost())} of ${Math.round(round)}`)
  // A small pan changes nothing, and a turn does.
  assert.equal(green.detail(false, new T.Vector3(middle.x + 8, 0, middle.z), span, true, frame), false)
  assert.ok(green.detail(false, new T.Vector3(middle.x + 8, 0, middle.z), span, true, { ...frame, bearing: 60 }))
})

test('greenery is instanced: one mesh a kind and level of detail, detailed only near the view', () => {
  const plants: Plant[] = [...planting(grounds), crown(60, 150, 12, 6, 1), crown(70, 160, 15, 1.9, 2)]
  const green = flora(plants)
  const meshes = green.group.children as T.InstancedMesh[]
  // An oak is one of four models, a sabal or a shrub one of two, so that neighbours are not one tree at two sizes. Each
  // model has a mesh near and far (a planted shrub or hedge only near) and a kind of tree one more for the whole island:
  // twenty-three here at most, of which a view draws ten or fewer from afar and four over the whole island.
  assert.ok(meshes.length <= 23 && meshes.every((m) => m instanceof T.InstancedMesh && m.castShadow && !m.receiveShadow), `${meshes.length} meshes`)
  assert.equal(Object.values(green.counts).reduce((n, v) => n + v, 0), plants.length)
  const triangles = (m: T.InstancedMesh) => ((m.geometry.index ? m.geometry.index.count : m.geometry.getAttribute('position').count) / 3) * m.count
  const drawn = (kind: string) => meshes.filter((m) => m.name === kind).reduce((n, m) => n + m.count, 0)
  // From afar every tree is plain and shrubs, smaller than a pixel, are not drawn at all.
  assert.ok(green.detail(false, new T.Vector3(), 0))
  const far = meshes.reduce((n, m) => n + triangles(m), 0)
  assert.equal(drawn('oak'), green.counts.oak)
  assert.equal(drawn('shrub'), 0)
  // Close in, the plants near the middle of the view are drawn in full and every tree is still drawn once.
  assert.ok(green.detail(true, new T.Vector3(150, 0, 0), 120))
  assert.equal(drawn('oak'), green.counts.oak)
  assert.ok(drawn('shrub') > 0 && drawn('shrub') <= green.counts.shrub!)
  assert.ok(meshes.reduce((n, m) => n + triangles(m), 0) > far)
  // A small move of the view changes nothing, so no shadow is redrawn for it.
  assert.equal(green.detail(true, new T.Vector3(152, 0, 1), 120), false)
  // The map's camera sees no farther than its frame: asked to, the greenery leaves out what is well outside it,
  // and over the whole island a tree is one mass.
  assert.ok(green.detail(true, new T.Vector3(60, 0, 150), 20, true))
  const here = plants.filter((p) => p.kind === 'oak' && Math.hypot(p.x - 60, p.z - 150) < 72).length
  assert.ok(drawn('oak') >= here && drawn('oak') < green.counts.oak!, `${drawn('oak')} oaks drawn, ${here} in reach`)
  assert.equal(green.detail(true, new T.Vector3(61, 0, 150), 20, true), false)
  assert.ok(green.detail(false, new T.Vector3(), 2000, true))
  assert.equal(drawn('oak'), green.counts.oak)
  assert.ok(meshes.reduce((n, m) => n + triangles(m), 0) < far / 2, 'the view of the whole island is the cheapest')
  // Measured, a detailed oak is 836 to 900 triangles, a plain one 138 to 154, and one mass 16: ten of crown and,
  // since the crowns were seen floating at the plainest picture level, six of trunk, which the whole island leaves out. The crown had twenty
  // until the island got 13,000 more plants, and at the few pixels it is seen at ten look the same. A plain oak costs twice
  // what it did (72) on purpose: from afar it was a smooth lump, and now it is boughs of leaves over a dark body, which is
  // what most visitors see. Over the 24,766 surveyed plants the costliest view that draws trees plainly is 1.39 million
  // triangles (0.62 million with the old forms), the costliest with near trees 1.09 million, and the whole island 0.26.
  const oaks = meshes.filter((m) => m.name === 'oak').sort((a, b) => +(a.userData.form === 'dot') - +(b.userData.form === 'dot')).map((m) => ({ near: m.geometry.getAttribute('position').count / 3 > 300, cost: (m.geometry.index ? m.geometry.index.count : m.geometry.getAttribute('position').count) / 3 }))
  const massOak = oaks.pop()!.cost
  const [near, plainOak] = [true, false].map((close) => Math.max(...oaks.filter((o) => o.near === close).map((o) => o.cost)))
  assert.ok(near > 300 && near <= 900 && plainOak > 20 && plainOak <= 160 && massOak === 16, `${near}, ${plainOak} and ${massOak} triangles an oak`)
  let gone = 0
  for (const m of meshes) m.geometry.addEventListener('dispose', () => gone++)
  green.dispose()
  assert.equal(gone, meshes.length, 'every geometry is let go on leaving the map')
})

test('the island is planted within a budget, with lawns and asphalt under it, and no tree is planted by rule', () => {
  const { town, terrain } = geometry(atlas)
  const greenery = undergrowth(atlas, shore)
  const { oak = 0, sabal = 0, royal = 0, shrub = 0, hedge = 0 } = greenery.counts
  // Every tree comes from the lidar (tests/looks.test.ts). The rule is left the shrubs and hedges it cannot tell.
  assert.equal(oak + sabal + royal, 0)
  assert.ok(shrub > 2000 && shrub < 9000 && hedge > 50, JSON.stringify(greenery.counts))
  const meshes = greenery.group.children as T.InstancedMesh[]
  const cost = () => meshes.reduce((n, m) => n + ((m.geometry.index ? m.geometry.index.count : m.geometry.getAttribute('position').count) / 3) * m.count, 0)
  greenery.detail(false, new T.Vector3(), 0)
  assert.ok(cost() < 300000, `${cost()} triangles of greenery over the whole island`)
  greenery.detail(true, new T.Vector3(0, 0, 0), 300)
  assert.ok(cost() < 900000, `${cost()} triangles of greenery in a close view`)
  // The surveyed street trees of the Village are the street model's own: none is planted over them by rule.
  assert.ok(planted().length > 50)
  assert.notEqual(earth.grass, earth.asphalt)
  greenery.dispose()
  dispose(town)
  dispose(terrain)
})

test('docks and boats: every boat floats clear of the shore and of its neighbours, the same on every visit', () => {
  const docks = marina(atlas, shore)
  const { decks, piles, boats, buoys, gear } = docks.plan
  assert.ok(boats.length > 380 && boats.length < 480, `${boats.length} boats`)
  assert.ok(decks.length > 100 && piles.length > 300 && buoys.length >= 3)
  // Every pier and dock the map records is drawn.
  const piers = [...atlas.areas.filter((a) => a.kind === 'pier'), ...atlas.lines.filter((l) => l.kind === 'pier')]
  const mapped = piers.map((p) => p.id)
  assert.ok(mapped.length >= 8)
  // Of the two beside the old seaplane ramp the aerial of 2023 shows bare piles in the water, and two lengths of deck on the south one.
  const [bare, broken] = rampPiers
  for (const id of mapped) if (id !== bare) assert.ok(decks.some((d) => d.mapped === id), `mapped pier ${id} is not drawn`)
  assert.ok(!decks.some((d) => d.mapped === bare) && decks.filter((d) => d.mapped === broken).length === 2)
  const outlines = rampPiers.map((id) => atlas.areas.find((a) => a.id === id)!.p.map(local) as XY[])
  for (const [x, z] of pierRemains.piles) {
    assert.ok(piles.some((p) => p.x === x && p.z === z))
    const off = Math.min(...outlines.flatMap((ring) => ring.slice(1).map(([bx, bz], i) => {
          const [ax, az] = ring[i]
          const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)))
          return Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az))
        })))
    assert.ok(off < 1.6, `a pile at ${x}, ${z} stands ${off.toFixed(1)} m from the pier it was part of`)
  }
  const privately = new Set(measuredDocks.map((d) => d.ring[0].join()))
  for (const d of decks) {
    assert.ok(d.ring.length >= 3 && (d.of === 'timber' || d.of === 'concrete'))
    // Fixed piers stand at one level, floats ride at another, and gangways slope between the two.
    // The private docks behind the houses have each the height the lidar gave it, from a float up to a step over the lawn.
    const [low, high] = privately.has(d.ring[0].join()) ? [waterLevel + 0.3, lawn + 0.121] : [afloat - 0.01, fixed + 0.01]
    assert.ok(d.top >= low && d.top <= high, `a deck at ${d.top}`)
  }
  for (const p of piles) assert.ok(p.top > waterLevel + 0.5 && p.top < 4)
  const kinds = new Set(boats.map((b) => b.kind))
  assert.deepEqual([...kinds].sort(), ['catamaran', 'cruiser', 'dinghy', 'kayak', 'racer', 'runabout', 'skiff', 'sloop', 'tender'])
  // What lies at the yacht club and in the basin before it was read off the photograph of December 2022, a row a boat.
  const recorded = new Set([...club.berths, ...club.moorings, ...club.yard, ...club.hulls].map((b) => `${b.x},${b.z}`))
  const read = (b: { x: number; z: number }) => recorded.has(`${b.x},${b.z}`)
  const onLand = (x: number, z: number) => land.some((ring) => inside([x, z], ring))
  for (const b of boats) {
    // In the water, with at least a couple of metres between its middle and any land. A boat
    // ashore is on its trailer, its dolly or the sand, and on the land.
    // One on a lift hangs in it over the water, behind a house.
    // One at the club that was read afloat is held to the shore of today as well: a tender there lies with her bow on the bank.
    if (read(b) && !b.ashore) assert.ok(!presentShore.some((ring) => inside([b.x, b.z], ring)), `a ${b.kind} aground at ${b.x.toFixed(0)}, ${b.z.toFixed(0)}`)
    else if (b.ashore === 'lift') assert.ok(!presentShore.some((ring) => inside([b.x, b.z], ring)) && lifts.some((l) => Math.hypot(l.at[0] - b.x, l.at[1] - b.z) < 2.6), `a ${b.kind} hangs in no lift at ${b.x.toFixed(0)}, ${b.z.toFixed(0)}`)
    else if (b.ashore) assert.ok(onLand(b.x, b.z), `a ${b.kind} ashore in the water at ${b.x.toFixed(0)}, ${b.z.toFixed(0)}`)
    else {
      // One behind a house was seen in January 2025, so it is held to the shore of today: the older outline runs under the ketch
      // that lies along the mangroves at -138, -878. One tied up along a seawall lies half her width from it.
      const seen = berths.find((l) => l.at[0] === b.x && l.at[1] === b.z)
      const off = seen ? Math.min(...presentShore.map((ring) => (inside([b.x, b.z], ring) ? 0 : Math.min(...ring.map((p, i) => toSide([b.x, b.z], p, ring[(i + 1) % ring.length])))))) : shore.toLand(b.x, b.z)
      assert.ok(off >= (seen ? Math.min(2, seen.wide / 2 - 0.3) : 2), `a ${b.kind} aground at ${b.x.toFixed(0)}, ${b.z.toFixed(0)}`)
      assert.ok(seen || !onLand(b.x, b.z))
    }
    assert.ok(!b.sailing || (b.kind === 'dinghy' && !b.ashore), 'only a dinghy afloat is under sail')
    const [low, high] = lengths[b.kind]
    // The boats at the pier of the Mirasol have the length the lidar gives them. A big open boat there is up to 12 m long.
    // So have those behind the houses, from 4 m up.
    // Those of the club were measured on the photograph, bow to stern: from a pram's tender of 2.4 m to a cruising boat of 15.5 m.
    if (read(b)) assert.ok(b.length >= 2.3 && b.length <= 15.6, `${b.kind} ${b.length}`)
    if (read(b)) continue
    const home = berths.some((l) => l.at[0] === b.x && l.at[1] === b.z)
    // Those in the City's slips have the length the lidar gave them, the longest a motor yacht of 17.4 m.
    // One on its trailer in a yard has the length of its hull on the photograph, from 4 m up to 6.6, and a keelboat by the road at the south end up to 7.4.
    const yard = ashore.some((l) => l.at[0] === b.x && l.at[1] === b.z)
    const city = cityBoats.some(([, x, z]) => x === b.x && z === b.z)
    const most = berthed.some(([, x, z]) => x === b.x && z === b.z) ? 12 : home ? 14.5 : yard ? (b.kind === 'racer' ? 7.4 : 6.6) : city ? Math.max(high, 17.4) : high
    assert.ok(b.length >= (home || yard ? 4 : Math.min(low, 5.5)) && b.length <= most && b.tone >= 0 && b.tone <= 1, `${b.kind} ${b.length}`)
  }
  // No two boats lie in one berth. Prams on their dollies stand closer than boats afloat do.
  // So do the keelboats in the club's yard: side by side on trailers, 3 m apart in the aerial, each a little over 2 m wide.
  // Two on twin lifts behind a house hang as close: the lidar has them 3.2 m apart, neither more than 2.5 m wide.
  const parked = (b: (typeof boats)[number]) => b.ashore === 'trailer'
  const small = (b: (typeof boats)[number]) => b.ashore === 'dolly' || b.kind === 'kayak'
  // Where the boats were read one by one the photograph has them as close as they lie, some within a hand of each other: there no hull
  // may run into another by more than a fifth of the narrower one's beam. The dinghies on the grass by the road stand nose to tail, a
  // bow over the next one's stern, and may by a third. A hull is a line down her middle with half her beam on either side.
  const hull = (b: (typeof boats)[number]) => {
    const like = b.form ? shapes[b.form] : craft[b.kind]
    const beam = (like.beam * b.length) / like.long,
      half = Math.max(0, b.length - beam) / 2
    return { beam, line: [-half, 0, half].map((k): XY => [b.x + Math.cos(b.turn) * k, b.z - Math.sin(b.turn) * k]) }
  }
  const between = (a: XY[], b: XY[]) => Math.min(...a.map((p) => toSide(p, b[0], b[2])), ...b.map((p) => toSide(p, a[0], a[2])))
  for (let i = 0; i < boats.length; i++)
    for (let j = i + 1; j < boats.length; j++)
      if (read(boats[i]) || read(boats[j])) {
        if (Math.hypot(boats[i].x - boats[j].x, boats[i].z - boats[j].z) > 16) continue
        const [a, b] = [hull(boats[i]), hull(boats[j])]
        const gap = between(a.line, b.line) - (a.beam + b.beam) / 2
        assert.ok(gap > (boats[i].ashore === 'dolly' && boats[j].ashore === 'dolly' ? -0.34 : -0.2) * Math.min(a.beam, b.beam), `the ${boats[i].kind} at ${boats[i].x.toFixed(1)}, ${boats[i].z.toFixed(1)} runs ${(-gap).toFixed(2)} m into the ${boats[j].kind} at ${boats[j].x.toFixed(1)}, ${boats[j].z.toFixed(1)}`)
      } else assert.ok(Math.hypot(boats[i].x - boats[j].x, boats[i].z - boats[j].z) > (small(boats[i]) && small(boats[j]) ? 1.5 : parked(boats[i]) && parked(boats[j]) ? 2.8 : boats[i].ashore === 'lift' && boats[j].ashore === 'lift' ? 3 : 3.4), `boats ${i} and ${j} overlap`)
  const near = (x: number, z: number, r: number) => boats.filter((b) => Math.hypot(b.x - x, b.z - z) < r)
  const share = (list: typeof boats, of: string[]) => list.filter((b) => of.includes(b.kind)).length / list.length
  // Slips stand only along the piers the map draws: each run of slips lies on its mapped pier.
  const toPier = ([x, z]: XY, id: number) => {
    const pier = piers.find((p) => p.id === id)!
    const pts = pier.p.map(local) as XY[]
    let best = Infinity
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]]
      const l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2
      const t = l2 ? Math.min(1, Math.max(0, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l2)) : 0
      best = Math.min(best, Math.hypot(x - a[0] - t * (b[0] - a[0]), z - a[1] - t * (b[1] - a[1])))
    }
    return best
  }
  for (const s of spines) {
    for (const p of s.line) assert.ok(toPier(p, s.pier) < 4, `${s.name} leaves its mapped pier by ${toPier(p, s.pier).toFixed(1)} m`)
    assert.ok(near((s.line[0][0] + s.line[1][0]) / 2, (s.line[0][1] + s.line[1][1]) / 2, 120).length >= 6, s.name)
  }
  for (const p of fuelDock.line) assert.ok(toPier(p, fuelDock.pier) < 1)
  // Marjorie Park Marina: the two mapped piers carry about the 32 monthly slips on record, most
  // of them filled, and the boats are power first: cruisers and centre consoles, some sailing cruisers.
  const city = near(380, -935, 75)
  assert.ok(city.length >= 22 && city.length <= 34, `${city.length} boats at the City marina`)
  assert.equal(spines.filter((s) => s.fleet === 'marina').reduce((n, s) => n + 2 * s.berths!, 0), 32)
  assert.ok(share(city, ['cruiser', 'runabout']) > 0.6 && share(city, ['sloop']) > 0.08, 'the City marina is not cruiser-forward')
  assert.ok(city.every((b) => ['cruiser', 'runabout', 'sloop'].includes(b.kind)))
  assert.deepEqual(gear.filter((g) => g.kind !== 'hoist').map((g) => g.kind).sort(), ['pump', 'pump', 'pumpout'])
  // The yacht club: sail everywhere. Keelboats in the slips of its three long docks, racing boats with their masts up on trailers
  // round the yard and along the road, prams on the grass, and three hoists on the quay.
  const yacht = boats.filter((b) => b.x > 590 && b.x < 990 && b.z > 1395 && b.z < 1625)
  // 240 at the most until the second audit, which found keelboats on the trailers by the road that were read as empty.
  assert.ok(yacht.length >= 200 && yacht.length <= 260, `${yacht.length} boats at the club`)
  assert.ok(share(yacht, ['sloop', 'racer', 'dinghy', 'catamaran']) > 0.8, 'the club is not sail-first')
  assert.ok(yacht.filter((b) => b.kind === 'racer' && b.ashore === 'trailer').length >= 30, 'no dry-sail yard')
  assert.ok(yacht.filter((b) => b.kind === 'sloop' && !b.ashore).length >= 90, 'empty slips')
  assert.ok(boats.filter((b) => b.sailing).length >= 3)
  const hoists = gear.filter((g) => g.kind === 'hoist')
  assert.equal(hoists.length, 3)
  // Each stands on its raised block of concrete at the edge of the quay, near enough to the water for its arm to reach out over it. In the
  // photograph the arms were swung in. The shore of the map runs a hand inside the quay there (tests/south-end.test.ts), so the block is asked.
  assert.deepEqual(hoists.map((h) => [h.x, h.z]), club.hoists.map((h) => h.foot))
  for (const { foot, arm } of club.hoists) assert.ok(southEnd.quay.blocks.some(({ ring }) => inside(foot, ring)) && shore.toWater(...foot) < Math.hypot(arm[0] - foot[0], arm[1] - foot[1]), `a hoist at ${foot}`)
  // The club's docks, their fingers and the piles of the berths stand in its basin and not on the land.
  for (const { root, tip } of club.fingers) for (const [x, z] of [root, tip]) assert.ok(x > clubBasin.west && x < clubBasin.east && z > clubBasin.north && z < clubBasin.south && !presentShore.some((ring) => inside([x, z], ring)), `a finger at ${x}, ${z}`)
  for (const [x, z] of club.piles) assert.ok(!presentShore.some((ring) => inside([x, z], ring)), `a pile ashore at ${x}, ${z}`)
  // The Seaplane Basin: the boats that lay at moorings in the photograph, each sailing boat to her buoy (its old ramp is part of
  // the shore, tests/shore.test.ts), and rigs in the trailer park (tests/south.test.ts). No slips.
  const moored = boats.filter((b) => b.moored)
  assert.ok(moored.length >= 20 && moored.length <= 30, `${moored.length} boats at moorings`)
  assert.ok(moored.every((b) => !b.ashore && b.x > moorings.west && b.x < moorings.east && b.z > moorings.north && b.z < moorings.south))
  assert.equal(buoys.length, moored.length)
  assert.equal(boats.filter((b) => b.ashore === 'trailer' && b.x > trailerPark.west && b.x < trailerPark.east && b.z > trailerPark.north && b.z < trailerPark.south).length, trailers.filter((t) => t.carries === 'boat').length)
  // Three kayaks lay among the boats that were read, and none on the beach. A fourth lay by the road until the lidar of January 2025 showed bare grass there.
  assert.equal(boats.filter((b) => b.kind === 'kayak').length, 3)
  // Sailboats carry masts: the tallest things afloat are the keelboats.
  const high = (kind: keyof typeof craft) => {
    const f = craft[kind].form()
    return Math.max(...Array.from({ length: f.positions.length / 3 }, (_, i) => f.positions[i * 3 + 1]))
  }
  assert.ok(high('sloop') > 8 && high('sloop') > high('cruiser') * 2 && high('racer') > 8 && high('skiff') < 2 && high('kayak') < 1)
  // The same harbour every time.
  const again = harbour(
    land,
    shore,
    [...atlas.areas.filter((a) => a.kind === 'pier').map((a) => ({ id: a.id, ring: a.p.map(local) as XY[] })), ...atlas.lines.filter((l) => l.kind === 'pier').map((l) => ({ id: l.id, line: l.p.map(local) as XY[] }))],
    atlas.buildings.map((b): XY => {
      const p = b.p.map(local)
      return [p.reduce((n, q) => n + q[0], 0) / p.length, p.reduce((n, q) => n + q[1], 0) / p.length]
    }),
    { blocks: atlas.buildings.map((b) => b.p.map(local) as XY[]), ways: atlas.lines.filter((l) => l.kind !== 'pier').map((l) => l.p.map(local) as XY[]) },
    { docks: measuredDocks, berths, bare: lonePiles, ashore },
  )
  assert.deepEqual(again.boats, boats)
  // Batched: the decks with the ramp and the gear, the piles, every boat in one mesh, and the buoys.
  let calls = 0,
    gone = 0
  docks.group.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    calls++
    o.geometry.addEventListener('dispose', () => gone++)
  })
  assert.equal(calls, 4)
  assert.equal(docks.cost.draws, 4)
  // The boats that were seen, behind the houses and at the club, are 456 where 262 were once made up (tests/boats.test.ts). The second
  // audit found 26 keelboats on trailers that were read as empty, and drew the lines the boats in the berths lie to: 116,000 was the bound before.
  assert.ok(docks.cost.fleet < 121000, `${docks.cost.fleet} triangles of boats`)
  docks.dispose()
  assert.equal(gone, calls)
})

test('the street’s own trees and lamps are crafted within the triangle budget', () => {
  const model: Model = []
  promenade(model, present)
  const triangles = (faces: Face[]) => faces.reduce((n, f) => n + f.length - 3, 0)
  const oak = model.find((p) => p.name === 'Broadleaf tree • large crown')!,
    small = model.find((p) => p.name === 'Broadleaf tree • small crown')!,
    palm = model.find((p) => p.name === 'Palm')!
  assert.ok(triangles(oak.faces) > 2500 && triangles(oak.faces) < 5200 && triangles(small.faces) < triangles(oak.faces) * 0.6)
  assert.ok(triangles(palm.faces) > 500 && triangles(palm.faces) < 1400)
  // An oak has a trunk, limbs, dark hearts to its leaf clusters and leaves in five greens, lighter above.
  const greens = new Set(oak.faces.map(([paint]) => paint))
  assert.ok(greens.size >= 12, `${greens.size} tones in an oak`)
  const leaves = oak.faces.filter(([paint]) => ['#3d5932', '#4c6935', '#607b3c', '#6f8b43', '#80954b'].includes(paint))
  const mean = (paint: string) => {
    const mine = leaves.filter(([p]) => p === paint)
    return mine.reduce((n, [, a]) => n + a[1], 0) / mine.length
  }
  assert.ok(mean('#80954b') > mean('#3d5932') + 0.8 && mean('#607b3c') > mean('#3d5932') && mean('#80954b') > mean('#607b3c'), 'the light leaves are not above the dark ones')
  // A palm's leaves hang below its head as well as rising above it.
  const head = Math.max(...palm.faces.filter(([paint]) => paint === '#8a7558').flatMap(([, ...c]) => (c as number[][]).map((q) => q[1])))
  const fronds = palm.faces.filter(([paint]) => ['#657530', '#536b37', '#718541', '#889744'].includes(paint)).flatMap(([, ...c]) => (c as number[][]).map((q) => q[1]))
  assert.ok(Math.max(...fronds) > head + 0.8 && Math.min(...fronds) < head - 0.8)
  // Lanterns: a base, a shaft, an arm and a glass bowl.
  const lamp = model.find((p) => /^Street light/.test(p.name) && p.faces.length > 150)
  assert.ok(lamp && lamp.faces.some(([paint]) => paint === '#f1e4b8'))
  // Stop signs: a red face inside a white border on one plane, metal behind, and the word.
  const signs = model.find((p) => p.name === 'Racks, lamps and signs')!
  assert.equal(signs.signs.filter((s) => s.text === 'STOP').length, 4)
  // Each STOP word sits on its own red face (AUDIT: it once rendered about 600 m away).
  const red = signs.faces.filter(([paint]) => paint === '#b4392b').flatMap(([, ...c]) => c as number[][])
  for (const word of signs.signs.filter((s) => s.text === 'STOP')) {
    const mid = [0, 1, 2].map((k) => word.corners.reduce((n, c) => n + c[k], 0) / word.corners.length)
    const near = Math.min(...red.map((q) => Math.hypot(q[0] - mid[0], q[1] - mid[1], q[2] - mid[2])))
    assert.ok(near < 0.6, `a STOP word lies ${near.toFixed(1)} m from the nearest red face`)
  }
  assert.ok(signs.faces.filter(([paint]) => paint === '#b4392b').length === 32 && signs.faces.some(([paint]) => finishOf(signs, paint) === 'metal'))
})
