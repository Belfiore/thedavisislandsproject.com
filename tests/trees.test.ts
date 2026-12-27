// The trees on record (data/scene/trees-2026.json) against the ground they stand on: no trunk in the water, in a road, on a
// court, in a pool or in a wall, each with where it comes from, and none drawn as another sort of plant.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { islandTrees } from '../src/content/trees'
import { canopy } from '../src/content/scene'
import { formFor, forms, grove, speciesNames, type Kind } from '../src/atlas/flora'

const read = (name: string) => JSON.parse(readFileSync(`data/scene/${name}.json`, 'utf8'))
type Row = { id: string; at: [number, number]; trunk?: [number, number]; moved?: true; height: number; radius: number; base: number; kind: string; species?: string; source: string; date: string; confidence: string; named: string; sure?: number }
const survey = read('trees-2026') as { period: string; sources: Record<string, unknown>; counts: { trees: number; kind: Record<string, number>; named: Record<string, number> }; trees: Row[] }
const palms = ['sabal', 'royal', 'coconut', 'queen', 'date', 'fan', 'foxtail', 'bismarck']

/** The scene's own meters, east and south. */
const local = ([lon, lat]: number[]) => [(lon + 82.458) * 98432.57, (27.922 - lat) * 110818.18] as [number, number]
const metre = 1 / 110574
const within = ([x, y]: number[], ring: number[][]) => {
  let odd = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > y !== ring[j][1] > y && x < ((ring[j][0] - ring[i][0]) * (y - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) odd = !odd
  return odd
}
type Area = { ring: number[][]; holes?: number[][][] }
/** Which of some areas a place lies in, found by squares of about fifty meters. */
function lookup(areas: Area[]) {
  const cells = new Map<string, Area[]>()
  for (const a of areas) {
    const [xs, ys] = [0, 1].map((k) => a.ring.map((p) => p[k]))
    for (let i = Math.floor(Math.min(...xs) * 2000); i <= Math.floor(Math.max(...xs) * 2000); i++)
      for (let j = Math.floor(Math.min(...ys) * 2000); j <= Math.floor(Math.max(...ys) * 2000); j++) cells.set(i + ':' + j, [...(cells.get(i + ':' + j) ?? []), a])
  }
  return (p: number[]) => (cells.get(Math.floor(p[0] * 2000) + ':' + Math.floor(p[1] * 2000)) ?? []).some((a) => within(p, a.ring) && !(a.holes ?? []).some((h) => within(p, h)))
}
const foot = (t: Row) => t.trunk ?? t.at

test('every tree on record says where it comes from, how sure its name is, and has an id of its own', () => {
  assert.equal(survey.period, 'present')
  assert.equal(new Set(survey.trees.map((t) => t.id)).size, survey.trees.length)
  assert.equal(survey.counts.trees, survey.trees.length)
  assert.ok(survey.trees.length > 24000)
  const known = [...Object.keys(forms), ...speciesNames]
  for (const t of survey.trees) {
    assert.ok(known.includes(t.kind), `${t.id}: no form for a ${t.kind}`)
    assert.ok(t.source in survey.sources && t.named.replace('photo:', '') in survey.sources && t.date && t.confidence === 'measured', t.id)
    if (t.named === 'classifier') assert.ok(t.sure! > 0 && t.sure! <= 1, `${t.id} says how sure its kind is`)
  }
  // The rows add up to what the file says of itself.
  for (const [kind, n] of Object.entries(survey.counts.kind)) assert.equal(survey.trees.filter((t) => t.kind === kind).length, n, kind)
  // What the City's inventory names is drawn as that: its live oaks as live oaks, its laurel oaks as laurel oaks, its palms as palms.
  const listed = survey.trees.filter((t) => t.named === 'city-trees')
  assert.ok(listed.length > 400)
  for (const t of listed) {
    if (t.species?.startsWith('Quercus virginiana')) assert.equal(t.kind, 'oak', t.id)
    if (t.species?.startsWith('Quercus laurifolia')) assert.equal(t.kind, 'laurel', t.id)
    if (/^(Sabal|Roystonea|Syagrus|Phoenix|Washingtonia|Cocos)/.test(t.species ?? '')) assert.ok(palms.includes(t.kind), t.id)
  }
})

test('no trunk stands in a road, on a court, in a pool or in a building', () => {
  const streets = read('streets-2026')
  const rows = (v: Record<string, unknown>) => Object.values(v).find((x) => Array.isArray(x) && typeof x[0] === 'object') as Area[]
  const places: Record<string, Area[]> = {
    road: rows(streets.roads),
    pool: read('grounds-2026').pools,
    court: (read('fields-2026').grounds as (Area & { kind: string })[]).filter((g) => ['court', 'carpet', 'clay', 'mat', 'slab'].includes(g.kind)),
    shed: (read('outbuildings-2026').buildings as { footprint: Area }[]).map((b) => b.footprint),
    // A measured roof is wider than the outline of its house: by the eaves, and by a porch the outline leaves out.
    roof: (Object.values(read('roofs-2026').buildings) as { faces?: (Area & { kind?: string })[] }[]).flatMap((b) => (b.faces ?? []).filter((f) => f.kind !== 'parapet')),
  }
  for (const [name, areas] of Object.entries(places)) {
    assert.ok(areas.length > 10, name)
    const lies = lookup(areas)
    const bad = survey.trees.filter((t) => lies(foot(t)))
    // A few stand in a court or a light well that the plane of a roof is drawn over.
    assert.ok(bad.length <= (name === 'roof' ? 40 : 0), `in a ${name}: ${bad.slice(0, 8).map((t) => t.id)}`)
  }
})

test('no trunk stands in the water: a tree over a canal grows on its bank', () => {
  const shore = read('shore-2026').stretches as { ring: number; kind: string; line: number[][] }[]
  const round = new Map<number, number[][]>()
  for (const s of shore) round.set(s.ring, [...(round.get(s.ring) ?? []), ...s.line])
  const dry = lookup([...round.values()].map((ring) => ({ ring })))
  // Near the shore of the island itself: the far landings of the bridges have a shore of their own.
  const wet = survey.trees.filter((t) => t.kind !== 'mangrove' && !dry(foot(t)))
  const edge = [...round.values()].flat()
  const near = wet.filter((t) => edge.some((p) => Math.abs(p[0] - foot(t)[0]) < 60 * metre && Math.abs(p[1] - foot(t)[1]) < 60 * metre))
  assert.equal(near.length, 0, `${near.length} in the water: ${near.slice(0, 8).map((t) => t.id)}`)
  // And many a crown does hang over it, from a trunk that was moved to the bank.
  assert.ok(survey.trees.filter((t) => t.trunk && !dry(t.at) && dry(t.trunk)).length > 40)
})

test('a screen of areca is a wall of leaves with no gap in it, and is drawn as the clumps it is made of', () => {
  const clumps = survey.trees.filter((t) => t.kind === 'areca')
  assert.ok(clumps.length > 2000, `${clumps.length} clumps`)
  const at = clumps.map((t) => local(t.at))
  /** The clumps that touch one another from the one nearest a place, and how far they reach, end to end. */
  const wall = (from: [number, number]) => {
    const first = at.reduce((best, p, i) => (Math.hypot(p[0] - from[0], p[1] - from[1]) < Math.hypot(at[best][0] - from[0], at[best][1] - from[1]) ? i : best), 0)
    const own = new Set([first])
    for (const i of own) for (const [j, p] of at.entries()) if (!own.has(j) && Math.hypot(p[0] - at[i][0], p[1] - at[i][1]) < clumps[i].radius + clumps[j].radius) own.add(j)
    const all = [...own].map((i) => at[i])
    return Math.max(...all.flatMap((p) => all.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))))
  }
  // Five that a resident knows, each as long as the lidar shows it, from one end of a garden to the other.
  for (const [x, z, long] of [[-398, 713, 12], [-400, 739, 13], [394, 800, 40], [-109, -300, 50], [-344, -249, 18]]) assert.ok(wall([x, z]) > long, `the screen at ${x}, ${z} reaches ${wall([x, z]).toFixed(0)} m of ${long}`)
  for (const t of clumps) assert.ok(t.radius < 3.2 && t.base < 2.5, `${t.id}: ${t.radius} m wide and bare to ${t.base} m`)
})

test('what a neighbor would miss first stands where the photograph and the lidar have it', () => {
  const hand = read('places/trees').grounds as { misread: { id: string }[]; plants: { id: string; kind?: string }[]; grown: (Row & { why: string })[] }
  const out = new Set(hand.misread.map((r) => r.id)), put = new Map(hand.plants.map((r) => [r.id, r.kind]))
  const all = [...survey.trees.filter((t) => !out.has(t.id)).map((t) => ({ ...t, kind: put.get(t.id) ?? t.kind })), ...hand.grown].map((t) => ({ ...t, place: local(t.at) }))
  const near = (x: number, z: number, wide: number, deep: number, kinds: string[]) => all.filter((t) => kinds.includes(t.kind) && Math.abs(t.place[0] - x) < wide && Math.abs(t.place[1] - z) < deep)
  // The wide round crown at the corner of the Village plaza, and no feathered palm in its place.
  assert.ok(all.some((t) => !palms.includes(t.kind) && t.radius > 6 && Math.hypot(t.place[0] - 461, t.place[1] + 477) < 2))
  assert.equal(near(464, -476, 5, 5, ['date', 'queen', 'royal', 'coconut']).length, 0)
  // The date palms along a walk in the north, the two in front of the hospital, and the tall row that follows its glass canopy.
  assert.ok(near(-373, -162, 4, 13, ['date']).length >= 4)
  assert.equal(near(-170, -1721, 8, 5, ['date']).length, 2)
  assert.ok(near(-89, -1724, 6, 9, ['queen', 'royal']).length >= 4)
  // The promenade of the Marina: cabbage palms and small silver-leaved trees by turns.
  assert.ok(near(414, -1015, 16, 28, ['sabal']).length >= 6 && near(414, -1015, 16, 28, ['broadleaf']).length >= 8)
  // Two rows of slim columns, and the clipped planting of the oval island in a drive.
  assert.equal(near(285, 619, 9, 18, ['cypress']).length, 13)
  assert.ok(near(-369, 685, 3, 6, ['shrub']).length >= 8)
  // What is put right by hand says why, by what and how surely.
  for (const r of [...hand.misread, ...hand.plants, ...hand.grown] as { why?: string; source?: string; date?: string; confidence?: string }[]) assert.ok(r.why && r.source && r.date && r.confidence)
})

test('no crown is given the color of the drive or the roof that shows through it', () => {
  const light = (h: string) => [1, 3, 5].reduce((n, i) => n + parseInt(h.slice(i, i + 2), 16), 0) / 3
  for (const t of survey.trees as (Row & { tone?: string })[]) if (t.tone && t.kind !== 'bismarck') assert.ok(light(t.tone) < 187, `${t.id}: ${t.tone}`)
  // Most crowns have one of their own.
  assert.ok((survey.trees as (Row & { tone?: string })[]).filter((t) => t.tone).length > survey.trees.length * 0.6)
})

test('a tree is stood no farther from its crown than it can lean, and says so when its trunk was moved', () => {
  for (const t of survey.trees) {
    if (t.moved) assert.ok(t.trunk, t.id)
    if (!t.trunk) continue
    const [a, b] = [local(t.at), local(t.trunk)]
    const away = Math.hypot(a[0] - b[0], a[1] - b[1])
    assert.ok(away < Math.max(1.7, 1.2 * t.radius, 0.55 * t.height), `${t.id} stands ${away.toFixed(1)} m from its crown`)
  }
})

test('on the map no two kinds of a survey are one drawing, and a bed of shrubs is drawn as one bed', () => {
  const plants = grove(islandTrees)
  assert.ok(plants.length > 20000 && canopy!.trees.length > 1000)
  const drawn = new Map<Kind, Set<number>>()
  for (const p of plants) drawn.set(p.kind, (drawn.get(p.kind) ?? new Set()).add(formFor(p)))
  for (const [kind, least] of [['oak', 5], ['broadleaf', 3], ['sabal', 3], ['coconut', 2], ['shrub', 3]] as [Kind, number][]) assert.ok(drawn.get(kind)!.size >= least, `${kind}: ${[...drawn.get(kind)!]}`)
  // Palms are told from round trees by the record, and stay so.
  const [round, long] = [plants.filter((p) => p.kind === 'oak' || p.kind === 'broadleaf').length, plants.filter((p) => palms.includes(p.species ?? p.kind)).length]
  // Eight hundred of the crowns the forests were least sure of were looked at again one by one, and half of what they took for palms among
  // those were small round trees or stands of areca. So there are fewer palms than the first survey had, and more round trees.
  assert.ok(round > 9000 && long > 2500 && long < 4500, `${round} round trees and ${long} palms`)
  // Nine shrubs side by side reach into each other, and one by itself keeps the width it was measured at.
  const bed = Array.from({ length: 9 }, (_, i) => [(i % 3) * 30, Math.floor(i / 3) * 30, 18, 15, 0, 0, -1])
  const made = grove({ kinds: ['shrub'], greens: [], trees: [...bed, [900, 900, 18, 15, 0, 0, -1]] } as unknown as Parameters<typeof grove>[0])
  assert.ok(made.slice(0, 9).every((p) => p.size > 1.7 && p.size < 1.9) && made[9].size === 1.5)
})
