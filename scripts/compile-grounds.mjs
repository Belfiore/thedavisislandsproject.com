// Turns the survey of the ground (data/scene/grounds-2026.json, barriers-2026.json, streets-2026.json, wires-2026.json) into the
// small file the map draws from: places in whole decimetres of the scene, no provenance. The two places traced by hand
// (grounds-by-hand-2026.json) and those finished since (places/, by-hand.mjs) replace what the script read there, and keep whole centimetres.
// The provenance is checked here and stays in the source files.
//
//   node scripts/compile-grounds.mjs
import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { ShapeUtils, Vector2 } from 'three'
import { box, chance, filed, inside } from './parked.mjs'
import { planted } from './planted.mjs'
import { bedded } from './bedded.mjs'
import { fenced } from './fenced.mjs'
import { bushes as low, trunksOf } from './trunks.mjs'
import { byHand as drawnByHand } from './by-hand.mjs'

const read = (name) => (existsSync('data/scene/' + name) ? JSON.parse(readFileSync('data/scene/' + name, 'utf8')) : undefined)
const [ground, fences, streets, lines26, byHand] = [read('grounds-2026.json'), read('barriers-2026.json'), read('streets-2026.json'), read('wires-2026.json'), drawnByHand('grounds')]
const levels = new Set(['measured', 'estimated', 'interpreted'])
/** Decimetres east and south of the scene's origin [-82.458, 27.922]: whole ones, or tenths of one (`fine` 10) where a curve was traced by hand. */
const flat = (line, fine = 1) => {
  const out = []
  for (const [lon, lat] of line) {
    const [x, z] = [Math.round((lon + 82.458) * 984325.7 * fine) / fine, Math.round((27.922 - lat) * 1108181.8 * fine) / fine]
    if (out.length < 2 || out.at(-2) !== x || out.at(-1) !== z) out.push(x, z)
  }
  return out
}
/** A ring without the repeated corner some sources close it with. */
const ring = (line, fine = 1) => {
  const out = flat(line, fine)
  while (out.length > 6 && out[0] === out.at(-2) && out[1] === out.at(-1)) out.splice(-2)
  return out
}
const vouched = (row, what) => {
  // A default was read nowhere, so it has no date, and it may only be called estimated.
  const known = row.source === 'default' ? row.confidence === 'estimated' : row.source && row.date && levels.has(row.confidence)
  assert.ok(known, `${what} ${row.id ?? ''} says where it comes from, when, and how sure it is`)
  return row
}
const hex = (value, what) => (assert.match(value, /^#[0-9a-f]{6}$/i, what), value.toLowerCase())
// Rows that a look at the photographs has shown to be something else, or that a building's own model draws.
const misread = new Set((byHand?.misread ?? []).map((row) => (assert.ok(row.why, `${row.id} says why it is left out`), vouched(row, 'left out').id)))
const own = (kind) => (byHand?.[kind] ?? []).map((row) => vouched(row, kind))
for (const file of [ground, fences, byHand]) for (const [kind, list] of Object.entries(file ?? {})) if (Array.isArray(list) && kind !== 'misread') file[kind] = list.filter((row) => !misread.has(row.id))
// The small roofs of outbuildings-2026.json: what stands on their outlines or fills them is the same thing read a second time.
const roofs = (read('outbuildings-2026.json')?.buildings ?? []).map((b) => ({ r: ring(b.footprint.ring) }))
/** How far a place lies from the outline of a roof in metres, and nothing inside it. */
const beyond = (r, x, z) => {
  if (inside(r, x, z)) return 0
  let near = Infinity
  for (let i = 0; i < r.length; i += 2) {
    const [ax, az, dx, dz] = [r[i], r[i + 1], r[(i + 2) % r.length] - r[i], r[(i + 3) % r.length] - r[i + 1]]
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
    near = Math.min(near, Math.hypot(x - ax - dx * t, z - az - dz * t) / 10)
  }
  return near
}
/** A hedge or a wall as tall as an eave, most of it along the edge of a small roof, is that edge. A chain-link fence there may be a dugout's. */
const eave = (row) => {
  if (row.height < 1.9 || !['hedge', 'wall'].includes(row.kind) && row.material !== 'wood') return false
  const p = flat(row.line)
  const places = []
  for (let i = 0; i + 3 < p.length; i += 2) for (let k = 0; k <= 8; k++) places.push([p[i] + ((p[i + 2] - p[i]) * k) / 8, p[i + 1] + ((p[i + 3] - p[i + 1]) * k) / 8])
  return places.length > 0 && roofs.some(({ r }) => Math.hypot(r[0] - p[0], r[1] - p[1]) < 800 && places.filter((at) => beyond(r, ...at) < 0.7).length >= places.length * 0.6)
}
// Where the ground was traced by hand, what the script read is left out: every row whose middle lies in an area.
const areas = (byHand?.areas ?? []).map((a) => ring(a.ring))
const middle = (r) => {
  let [n, x, z] = [0, 0, 0]
  for (let i = 0; i < r.length; i += 2) {
    const [a, b, c, d] = [r[i], r[i + 1], r[(i + 2) % r.length], r[(i + 3) % r.length]]
    n += a * d - c * b
    x += (a + c) * (a * d - c * b)
    z += (b + d) * (a * d - c * b)
  }
  return n ? [x / 3 / n, z / 3 / n] : [r[0], r[1]]
}
const traced = (r) => areas.some((a) => inside(a, ...(r.length > 4 ? middle(r) : [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2])))
// The rows of the streets have no names: what a place shows to be wrong there is left out by the outline of the place and
// the lists it is `of`, a line where its middle lies in it.
const struck = own('cleared').map((row) => (assert.ok(row.why && row.of.length, `${row.id} says what is left out there, and why`), { id: row.id, of: new Set(row.of), r: ring(row.ring, 10), hits: 0 }))
const stands = (name, line) => !struck.some((place) => place.of.has(name) && inside(place.r, ...(line.length > 4 && name === 'arrows' ? middle(line) : along(line))) && ++place.hits)
// Bayshore, where the bridges land, has ground of its own height (landing-2026.json, drawn by bayshore.ts): what the survey of
// the streets read there would lie through it a second time, flat.
const landing = (read('landing-2026.json')?.region ?? []).map((r) => ring(r.ring ?? r))
const across = (x, z) => landing.some((r) => inside(r, x, z))
let overBay = 0
/** Whether a row of the streets lies on this side of the water, by its middle. */
const here = (row) => !across(...(row.ring ? middle(ring(row.ring)) : along(flat(row.line, 10)))) || (overBay++, false)
/**
 * A line or an outline that a script read, with its curves drawn round. The scripts keep a corner every few meters, and near by a
 * curb or a drive showed its facets. Where the line turns the same way by 8 to 55 degrees at both ends of a side, the side is a piece
 * of an arc, and gets the points of it: every corner that was read stays where it is, so what met there still meets.
 * `facets` has each as it was read.
 */
const facets = new Map()
const rounded = (r, closed = true, only) => {
  const n = r.length / 2
  if (n < 4) return r
  const at = (i) => [r[((i + n) % n) * 2], r[((i + n) % n) * 2 + 1]]
  const turn = (i) => {
    if (!closed && (i <= 0 || i >= n - 1)) return 0
    const [a, b, c] = [at(i - 1), at(i), at(i + 1)]
    const v = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])
    return Math.atan2(Math.sin(v), Math.cos(v))
  }
  const bends = Array.from({ length: n }, (_, i) => turn(i))
  const out = []
  for (let i = 0; i < n; i++) {
    const [a, b] = [at(i), at(i + 1)]
    out.push(...a)
    if (!closed && i === n - 1) break
    if (only && !only.has(i)) continue
    const [p, q] = [bends[i], bends[(i + 1) % n]]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (p * q <= 0 || Math.min(Math.abs(p), Math.abs(q)) < 0.14 || Math.max(Math.abs(p), Math.abs(q)) > 0.96 || long > 110) continue
    const rise = (long / 2) * Math.tan((p + q) / 8)
    if (Math.abs(rise) < 0.7) continue
    const [ux, uz] = [(b[1] - a[1]) / long, (a[0] - b[0]) / long]
    for (const [t, high] of Math.abs(rise) > 1.4 ? [[0.25, 0.75], [0.5, 1], [0.75, 0.75]] : [[0.5, 1]]) out.push(Math.round(a[0] + (b[0] - a[0]) * t + ux * rise * high), Math.round(a[1] + (b[1] - a[1]) * t + uz * rise * high))
  }
  facets.set(out, r)
  return out
}
/**
 * An outline that a hand traced keeps its corners, for a corner cut off at a slant is one that somebody saw. Only where four or more
 * corners follow one another that turn the same way by 8 to 55 degrees, a hundred in all, with sides of much the same length, did the
 * hand go round a curve with too few points, and there the points of the arc are set in between.
 */
const curved = (r) => {
  const n = r.length / 2
  const at = (i) => [r[((i + n) % n) * 2], r[((i + n) % n) * 2 + 1]]
  const side = (i) => Math.hypot(at(i + 1)[0] - at(i)[0], at(i + 1)[1] - at(i)[1])
  const bend = (i) => {
    const [a, b, c] = [at(i - 1), at(i), at(i + 1)]
    const v = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])
    return Math.atan2(Math.sin(v), Math.cos(v))
  }
  const bends = Array.from({ length: n }, (_, i) => bend(i))
  const only = new Set()
  for (let i = 0; i < n; i++) {
    const run = [i]
    for (let k = i + 1; k < i + n; k++) {
      const [v, w, long] = [bends[(k - 1) % n], bends[k % n], side(k - 1)]
      if (v * w <= 0 || Math.min(Math.abs(v), Math.abs(w)) < 0.14 || Math.max(Math.abs(v), Math.abs(w)) > 0.96 || long < 4 || long > 70) break
      if (run.length > 1 && Math.max(long / side(k - 2), side(k - 2) / long) > 2.2) break
      run.push(k)
    }
    if (run.length < 4 || Math.abs(run.reduce((sum, k) => sum + bends[k % n], 0)) < 1.75) continue
    for (const k of run.slice(0, -1)) only.add(k % n)
  }
  return only.size ? rounded(r, true, only) : r
}
/** The uses whose edges are laid in curves. The terraces round pools have their corners cut at a slant on purpose. */
const swept = new Set(['driveway', 'walk', 'sidewalk', 'service', 'parking', 'plaza', 'road'])
/** The place half way along a line of [x, z] pairs run together. */
const along = (p) => {
  const steps = []
  for (let i = 0; i + 3 < p.length; i += 2) steps.push(Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]))
  let left = steps.reduce((n, v) => n + v, 0) / 2
  for (const [k, long] of steps.entries()) {
    if (left <= long && long) return [0, 1].map((n) => p[k * 2 + n] + ((p[k * 2 + 2 + n] - p[k * 2 + n]) * left) / long)
    left -= long
  }
  return [p[0], p[1]]
}
/** The rows of one kind, each with how fine its places are: the script's outside the areas, and those traced by hand. */
const both = (kind, place = 'ring') => [...(ground?.[kind] ?? []).filter((row) => !traced(place === 'at' ? [...flat([row.at]), ...flat([row.at])] : ring(row[place]))).map((row) => [row, 1]), ...(byHand?.[kind] ?? []).map((row) => [row, 10])]
// What is planted in the middle of a piece of the script's paving, by the name of the piece.
const isles = Object.groupBy(own('islands'), (row) => row.in)
for (const name of Object.keys(isles)) assert.ok(ground.paving.some((row) => row.id === name), `${name} is in no file`)
// A piece of paving whose tone or covering was read again by eye, where nothing else about it was traced.
const relaid = new Map(own('relaid').map((row) => [row.in, (assert.ok(row.why, `${row.id} says why`), vouched(row, 'relaid'), row)]))
for (const name of relaid.keys()) assert.ok([...ground.paving, ...own('paving')].some((row) => row.id === name), `${name} is in no file`)
// A piece that was traced anew takes the place of the script's own that it names, wherever those reach.
const replaced = new Map(own('paving').flatMap((row) => (row.instead ?? []).map((name) => [name, row.id])))
for (const [name, by] of replaced) assert.ok(ground.paving.some((row) => row.id === name), `${by} stands instead of ${name}, which is in no file`)
// A terrace that stands over the lawn on walls of its own, with the pool in it: how high, by the lidar on it and beside it.
const raised = new Map(own('raised').flatMap((row) => (assert.ok(row.why && row.of?.length && row.up >= 0.4 && row.up < 2.5, `${row.id} says what stands how high, and why`), row.of.map((name) => [name, Math.round(row.up * 100)]))))
// One of them has a floor that rises and falls along its first side: meters along it, how high, and how much higher its long sides stand.
const waves = new Map(own('raised').filter((row) => row.wave).map((row) => [row.of[0], { b: Math.round(row.bank * 100), c: hex(row.sides, row.id), p: row.wave.flatMap((at) => (assert.equal(at.length, 3, `${row.id} gives each step whole`), at.map((v) => Math.round(v * 100)))) }]))
for (const name of raised.keys()) assert.ok([...ground.paving, ...own('paving'), ...ground.pools, ...own('pools')].some((row) => row.id === name), `${name}, which is raised, is in no file`)
// The airfield, read by itself (scripts/scene/airfield.py): no other row of the script's is kept there.
const airfield = read('airfield-2026.json')
// It was then traced by eye, runway, paint and all (airport-2026.json), and is drawn from that by its own module
// (src/atlas/airport-ground.ts). The machine's rows still say here what is paved, but are not drawn a second time.
const fieldDrawn = read('airport-2026.json') !== undefined
const field = airfield && ring(airfield.outline)
/** The heights its pieces lie at in meters: over the strips that the map has of the taxiways and the runways, under their paint. */
const aloft = { field: 0.706, runway: 0.885, paint: 0.7135 }
/** No paving here is green but the paint of the bicycle lanes: under a tree or a screen it was read with the light that comes through. It keeps its lightness, and concrete at least that of plain concrete in the shade, in the gray that the rest has. */
const unleafed = (c, row) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
  if (row.over || row.surface === 'turf' || row.use === 'court' || g < r - 1 || g - b <= 22) return c
  const light = Math.max(row.surface === 'concrete' ? 150 : 0, 0.3 * r + 0.59 * g + 0.11 * b) / 176
  return '#' + [184, 175, 159].map((v) => Math.min(255, Math.round(v * light)).toString(16).padStart(2, '0')).join('')
}
/** The names of the pieces that a script read, and of those that a hand traced. */
const [named, byEye] = [new Map(), new Map()]
const paving = both('paving').flatMap(([row, fine]) => {
  vouched(row, 'paving')
  if (fine === 1 && replaced.has(row.id)) return []
  const r = ring(row.ring, fine)
  if (fine === 1 && field && r.length >= 6 && inside(field, ...middle(r))) return []
  if (r.length < 6) return []
  const shape = fine === 1 ? rounded(r) : swept.has(row.use) && !waves.has(row.id) ? curved(r) : r
  // A bed that was traced takes the place of the gaps the script left where it lies.
  const isle = (isles[row.id] ?? []).map((one) => ring(one.ring, 10))
  const holes = [...(row.holes ?? []).map((h) => (fine === 1 ? rounded(ring(h, fine)) : swept.has(row.use) ? curved(ring(h, fine)) : ring(h, fine))).filter((h) => h.length >= 6 && !isle.some((one) => inside(one, ...middle(h)))), ...isle]
  // The strips between its slabs, and the bands laid across it: the width in whole centimetres.
  const joints = [row.joints ?? []].flat().map((j) => ({ c: hex(j.color, row.id), w: Math.round(j.width * 100), l: j.lines.map((l) => flat(l, 10)).filter((l) => l.length >= 4) })).filter(({ w, l }) => w > 0 && l.length)
  const again = relaid.get(row.id)
  const piece = { u: row.use, s: again?.surface ?? row.surface, c: unleafed(hex(again?.color ?? row.color, row.id), { ...row, surface: again?.surface ?? row.surface }), r: shape, ...(row.over ? { o: 1 } : {}), ...(raised.has(row.id) ? { up: raised.get(row.id) } : {}), ...(waves.has(row.id) ? { wave: waves.get(row.id) } : {}), ...(holes.length ? { h: holes } : {}), ...(joints.length ? { j: joints } : {}) }
  ;(fine === 1 ? named : byEye).set(piece, row.id)
  return [piece]
})
for (const row of airfield?.paving ?? []) {
  vouched(row, 'airfield')
  assert.ok(row.lies in aloft, `${row.id} lies nowhere known`)
  paving.push({ u: row.use, s: row.surface, c: hex(row.color, row.id), r: ring(row.ring, 10), y: aloft[row.lies], ...(row.holes ? { h: row.holes.map((h) => ring(h, 10)).filter((h) => h.length >= 6) } : {}) })
}
// The cages over pools, each looked at and measured again (scripts/scene/cages.py), found by where they stand. What was read as a pool and is none, a roof or a hedge, is left out.
const frames = read('cages-2026.json')
const cages = [...(frames?.cages ?? []), ...own('cages')].map((row) => (vouched(row, 'cage'), assert.equal(row.sides.length, ring(row.ring, 10).length / 2, 'a cage says how each of its sides rises'), { r: ring(row.ring, 10), h: Math.round(row.top * 100) / 10, e: row.sides.map(([eave]) => Math.round(eave * 100) / 10), w: row.sides.map(([, run]) => Math.round(run * 10)), f: hex(row.frame, 'cage') }))
const dry = (frames?.none ?? []).filter((row) => (vouched(row, 'cage'), assert.ok(row.why), row.dry)).map((row) => flat([row.at], 10))
// A pool whose outline was measured again as the hole its water leaves in the lidar (scripts/scene/basins.py) takes that one.
const basins = new Map((read('basins-2026.json')?.basins ?? []).map((row) => [row.pool, vouched(row, 'basin').ring]))
let filled = 0
const pools = both('pools').flatMap(([row, fine]) => {
  vouched(row, 'pool')
  const again = fine === 1 && basins.get(row.id)
  const r = again ? ring(again, 10) : ring(row.ring, fine)
  if (r.length < 6) return []
  if (dry.some(([x, z]) => inside(r, x, z))) return (filled++, [])
  // Two pools under one cage: it is drawn with the first.
  const over = cages.find((one) => !one.met && inside(one.r, ...middle(r)))
  if (over) over.met = true
  const pool = { r, c: hex(row.deep, row.id), ...(raised.has(row.id) ? { up: raised.get(row.id) } : {}), ...(row.shelf ? { s: { r: ring(row.shelf.ring, fine), c: hex(row.shelf.color, row.id) } } : {}), ...(row.tub ? { t: { r: ring(row.tub.ring, fine), c: hex(row.tub.color, row.id) } } : {}), ...(row.deck ? { d: hex(row.deck, row.id) } : {}), ...(over ? { g: { r: over.r, h: over.h, e: over.e, w: over.w, f: over.f } } : {}) }
  if (fine !== 1) byEye.set(pool, row.id)
  return [pool]
})
// The script cut a hole in each deck where it saw water, and the pool was measured again afterward (basins-2026.json) or traced
// anew, so the old hole no longer fits and a crescent of lawn shows between the straight pool and its own deck. The water lies
// above the deck in any case: where a pool fills a hole the deck runs on under it. A hole much larger than its pool is a bed.
const spread = (r) => Math.abs(r.reduce((n, v, i) => n + (i % 2 ? 0 : v * r[(i + 3) % r.length] - r[(i + 2) % r.length] * r[i + 1]), 0)) / 200
let closed = 0
{
  const by = filed(pools, (p) => p.r)
  for (const piece of paving) {
    if (!piece.h || !named.has(piece)) continue
    const left = piece.h.filter((h) => !by(...middle(h)).some(({ r }) => (inside(h, ...middle(r)) || inside(r, ...middle(h))) && spread(h) < 1.7 * spread(r)))
    closed += piece.h.length - left.length
    if (left.length) piece.h = left
    else delete piece.h
  }
}
// A cage over a terrace or a tub, with no pool on the list under it, stands for itself.
const bare = cages.filter((one) => !one.met).map(({ r, h, e, w, f }) => ({ r, h, e, w, f }))
const caged = [...pools.flatMap((p) => p.g ?? []), ...bare]
const lines = new Map()
for (const [row, fine] of both('stalls', 'line')) {
  if (fine === 1 && !stands('stalls', flat(row.line))) continue
  const c = hex(row.color ?? '#f1efe6', 'stall')
  const p = flat(row.line, fine)
  if (p.length === 4) lines.set(c, [...(lines.get(c) ?? []), fine === 1 ? p : Object.assign(p, { traced: true })])
}
/** The bays painted on the roofs of parking decks: where a line runs and how high it lies at either end, in tenths of a decimetre. Between two level ones a car may stand, as dressing. */
const decks = (byHand?.decks ?? []).map((row) => {
  vouched(row, 'deck')
  const p = []
  const held = []
  row.bays.forEach((bay, i) => {
    const [x0, z0, x1, z1] = flat(bay.line, 10)
    p.push(x0, z0, Math.round(bay.up[0] * 100) / 10, x1, z1, Math.round(bay.up[1] * 100) / 10)
    const next = row.bays[i + 1]
    if (next?.row !== bay.row || next.up[0] !== bay.up[1] || bay.up[0] !== bay.up[1]) return
    const [x2, z2, x3, z3] = flat(next.line, 10)
    const [x, z] = [(x0 + x1 + x2 + x3) / 4, (z0 + z1 + z2 + z3) / 4].map(Math.round)
    if (chance(x, z, 21) > 0.4) return
    held.push(x, z, Math.round((Math.atan2(x1 - x0, z0 - z1) * 180) / Math.PI + (chance(x, z, 22) < 0.8 ? 180 : 0) + 360) % 360, Math.floor(chance(x, z, 23) * 2.4), Math.floor(chance(x, z, 24) * 100), Math.round(bay.up[0] * 10))
  })
  return { c: hex(row.color, row.id), p, ...(held.length ? { cars: held } : {}) }
})
/** The planted and mulched places round the houses, where they were traced. */
const beds = (byHand?.beds ?? []).flatMap((row) => {
  vouched(row, 'bed')
  // A bed is let swing out where that leaves it clear of the paving beside it.
  const [traced, swung] = [ring(row.ring, 10), curved(ring(row.ring, 10))]
  const r = swung.length > traced.length && paving.some((p) => swung.some((v, i) => i % 2 === 0 && inside(p.r, v, swung[i + 1]) && !(p.h ?? []).some((h) => inside(h, v, swung[i + 1])))) ? traced : swung
  const holes = (row.holes ?? []).map((h) => ring(h, 10)).filter((h) => h.length >= 6)
  if (r.length < 6) return []
  const bed = { k: row.cover, c: hex(row.color, row.id), r, ...(holes.length ? { h: holes } : {}), plants: row.plants }
  byEye.set(bed, row.id)
  return [bed]
})
// A worn patch in a rough field is a bed on a bed, and each lies a hair over those before it.
beds.forEach((bed, i) => {
  const n = beds.slice(0, i).filter(({ r, h = [] }) => inside(r, ...middle(bed.r)) && !h.some((hole) => inside(hole, ...middle(bed.r))))
  if (n.length) Object.assign(bed, { n: Math.min(3, n.length), o: { k: n.at(-1).k, c: n.at(-1).c } })
})
/** Ground worn bare, sand or shell, that has no edge: the grass thins out into it. `bare` is how much of its middle no grass is left on. */
const worn = both('worn').map(([row, fine]) => {
  vouched(row, 'worn')
  const patch = { c: hex(row.color, row.id), r: ring(row.ring, 10), ...(row.bare < 1 ? { b: Math.round(row.bare * 100) } : {}) }
  if (fine !== 1) byEye.set(patch, row.id)
  return patch
})
/** Where the same wheels run again and again over such ground: how wide in centimeters, what they leave (wear.ts) and how much of it. */
const tracks = own('tracks').map((row) => ({ m: row.mark, w: Math.round(row.width * 100), s: row.strong, p: flat(row.line, 10) }))
// Where a place was traced anew the script's own pieces were cut back to its line (scripts/scene/mend.py). After the scripts have run again they are not.
for (const place of own('cuts')) {
  const r = ring(place.ring, 10)
  /** Whether a place lies farther in than the hair by which two edges that meet may miss each other. */
  const within = (x, z) => [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]].every(([a, b]) => inside(r, x + a, z + b))
  if (place.of.includes('paving'))
    for (const row of ground?.paving ?? []) {
      const p = ring(row.ring)
      for (let i = 0; i < p.length; i += 2) assert.ok(!within(p[i], p[i + 1]), `${row.id} lies in ${place.id}: run scripts/scene/mend.py`)
    }
}
/** Fences whose make was read again by eye, by the shadow they throw: the line and the height stay the lidar's. */
const remade = new Map(own('remade').map((row) => [vouched(row, 'made otherwise').id, row]))
for (const row of fences?.barriers ?? []) if (remade.has(row.id)) Object.assign(row, { kind: remade.get(row.id).kind ?? row.kind, material: remade.get(row.id).material, ...(remade.get(row.id).width ? { width: remade.get(row.id).width } : {}) })
for (const id of remade.keys()) assert.ok(fences?.barriers.some((row) => row.id === id), `${id} is a barrier of the survey`)
const barriers = [...(fences?.barriers ?? []).map((row) => [row, 1]), ...own('barriers').map((row) => [row, 10])].flatMap(([row, fine]) => {
  vouched(row, 'barrier')
  const p = flat(row.line, fine)
  if (p.length < 4 || (fine === 1 && eave(row))) return []
  return [{ k: row.kind, m: row.material, ...(row.kind === 'gate' ? { gate: { opens: row.opens, tall: row.leaf, ajar: row.open } } : {}), ...(fine === 1 && !row.note ? { read: row.colorFrom !== 'default' } : {}), t: Math.max(row.stands ? 2 : 3, Math.round(row.height * 10)), ...(row.stands ? { wet: true } : {}), ...(row.width >= 0.12 ? { w: Math.round(row.width * 10) } : {}), ...(row.color ? { c: hex(row.color, row.id) } : {}), ...(row.kind === 'hedge' && row.leaves ? { g: hex(row.leaves, row.id) } : {}), ...(row.cap ? { e: hex(row.cap, row.id) } : {}), ...(row.screen ? { s: row.screen.map((v) => Math.round(v * 10)) } : {}), ...(row.middle ? { y: Math.round((row.height - row.middle) * 100) } : {}), p }]
})
/** The single white posts of a gateway, five figures each: east and south, height and width in decimetres, and the bearing of a side. The tones stand apart. */
const pillars = Object.entries(Object.groupBy(own('pillars'), (row) => hex(row.color, row.id))).map(([c, list]) => ({ c, p: list.flatMap((row) => [...flat([row.at], 10), Math.round(row.height * 10), Math.round(row.width * 10), Math.round(row.turn ?? 0)]) }))
/** Small roofs on posts over a gate: the outline, the height of the top and the color. */
const pergolas = own('pergolas').map((row) => ({ c: hex(row.color, row.id), r: ring(row.ring, 10), h: Math.round(row.height * 10) }))
const lychgates = own('gateways').map((row) => ({ c: hex(row.color, row.id), r: ring(row.ring, 10), h: Math.round(row.height * 10) }))
/** The rows of a list of the streets, whose provenance stands once at its head or in every row. */
const rows = (name) => {
  const list = streets?.[name]
  if (!list) return []
  const all = Array.isArray(list) ? list : list.rows
  for (const row of all) vouched({ source: list.source, date: list.date, confidence: list.confidence, ...row }, name)
  return [...all.filter((row) => here(row) && (name === 'arrows' ? stands(name, ring(row.ring, 10)) : !row.line || stands(name, flat(row.line, 10)))), ...own(name)]
}
// The tone of a street where it was read again by eye, by a place on the piece it is the tone of.
const tones = own('tones').map((row) => ({ id: row.id, at: flat([row.at]), c: hex(row.color, row.id) }))
const built = ['scene', 'island'].flatMap((name) => JSON.parse(readFileSync(`src/content/${name}.generated.json`, 'utf8')).buildings.map((b) => ({ ...b.look, id: b.id, open: b.open, ring: ring(b.ring), first: name === 'scene' })))
const houses = built.map((b) => b.ring)
const nearHouse = filed(houses, (r) => r)
/** Whether a corner of a piece lies at or in a house. */
const housesClose = (x, z, corners) => nearHouse(x, z).some((r) => corners.some(([a, b]) => beyond(r, a, b) < 0.5))
// The streets: the carriageway as outlines, and the curbs and sidewalks along it as lines.
const roads = rows('roads').flatMap((row) => {
  const r = rounded(ring(row.ring))
  const holes = (row.holes ?? []).map((r) => rounded(ring(r))).filter((h) => h.length >= 6)
  const read = tones.find(({ at }) => inside(r, ...at) && !holes.some((h) => inside(h, ...at)))
  // A tone read by eye helped out while the streets were read with the shade on them. Where the street has been seen in the sun since, that counts.
  const eye = row.tone === 'sunlit' ? undefined : read?.c
  if (r.length < 6) return []
  const road = { c: eye ?? hex(row.color ?? '#8f8a80', 'road'), ...(read ? { o: 1 } : {}), s: row.surface ?? 'asphalt', r, ...(holes.length ? { h: holes } : {}) }
  if (byHand?.roads?.includes(row)) byEye.set(road, row.id)
  return [road]
})
for (const { id, at } of tones) assert.ok(roads.some(({ o, r }) => o && inside(r, ...at)), `${id} lies on a street`)
const kerbs = rows('kerbs').map((row) => (row.id ? flat(row.line, 10) : rounded(flat(row.line), false))).filter((p) => p.length >= 4)
/** The flat bands of concrete along a street, where they were traced: they run on past a driveway, where a curb is dropped. */
const gutters = own('gutters').map((row) => ({ c: hex(row.color, row.id), w: Math.round(row.width * 100), p: flat(row.line, 10) }))
// The shared path round the airfield is of asphalt, which has no slabs and no joints between them.
const walks = [...rows('sidewalks'), ...rows('paths')].map((row) => ({ w: Math.round((row.width ?? 1.5) * 10), ...(row.color ? { c: row.surface === 'asphalt' && row.color === '#d1cdbf' ? '#c3beaf' : hex(row.color, 'path') } : {}), ...(row.surface === 'asphalt' ? { s: 'asphalt' } : {}), p: row.id ? flat(row.line, 10) : rounded(flat(row.line), false) })).filter(({ p }) => p.length >= 4)
/** How far a place lies from a line of [x, z] pairs run together, in decimetres, and the nearest place on it. */
const nearest = (p, x, z, closed = false) => {
  let best = { far: Infinity, x: p[0], z: p[1], turn: 0 }
  for (let i = 0; i + (closed ? 1 : 3) < p.length; i += 2) {
    const [ax, az, dx, dz] = [p[i], p[i + 1], p[(i + 2) % p.length] - p[i], p[(i + 3) % p.length] - p[i + 1]]
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
    const far = Math.hypot(x - ax - dx * t, z - az - dz * t)
    if (far < best.far) best = { far, x: ax + dx * t, z: az + dz * t, turn: Math.atan2(dz, dx) }
  }
  return best
}
// The path round the airfield is in the list of the sidewalks in pieces, and in that of the paths as one line: two slabs in one
// place, that showed through each other in steps. A walk that lies along a longer one for most of its way is left out.
{
  const steps = ({ p }) => {
    const out = []
    for (let i = 0; i + 3 < p.length; i += 2) {
      const [dx, dz] = [p[i + 2] - p[i], p[i + 3] - p[i + 1]]
      const n = Math.max(1, Math.round(Math.hypot(dx, dz) / 10))
      for (let k = 0; k < n; k++) out.push([p[i] + (dx * (k + 0.5)) / n, p[i + 1] + (dz * (k + 0.5)) / n, Math.atan2(dz, dx)])
    }
    return out
  }
  const all = walks.map((walk) => ({ walk, at: steps(walk) })).sort((a, b) => b.at.length - a.at.length)
  const cells = new Map()
  const key = (x, z) => Math.floor(x / 40) * 65536 + Math.floor(z / 40)
  const twice = new Set()
  for (const { walk, at } of all) {
    const under = at.filter(([x, z, turn]) => [-40, 0, 40].some((a) => [-40, 0, 40].some((b) => (cells.get(key(x + a, z + b)) ?? []).some(([u, v, t, w]) => Math.hypot(u - x, v - z) < 0.22 * (w + walk.w) + 4 && Math.abs(Math.sin(t - turn)) < 0.35))))
    if (under.length > at.length * 0.7) {
      twice.add(walk)
      continue
    }
    for (const [x, z, turn] of at) cells.set(key(x, z), [...(cells.get(key(x, z)) ?? []), [x, z, turn, walk.w]])
  }
  walks.splice(0, walks.length, ...walks.filter((walk) => !twice.has(walk)))
  console.log(`Walks · ${twice.size} read twice and laid once`)
}
/** The outline drawn tight round some places, as a cord would lie. */
const hull = (places) => {
  const all = [...places].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const side = (list) => {
    const out = []
    for (const p of list) {
      while (out.length > 1 && (out.at(-1)[0] - out.at(-2)[0]) * (p[1] - out.at(-2)[1]) - (out.at(-1)[1] - out.at(-2)[1]) * (p[0] - out.at(-2)[0]) <= 0) out.pop()
      out.push(p)
    }
    return out.slice(0, -1)
  }
  return [...side(all), ...side(all.reverse())]
}
// What the script read of a drive or a court often ended in a point: a thin strip along a wall, a curb or the edge of the shade, that
// is no paving anyone would know. Where such a tongue is narrower than 0.7 m from there to its tip and longer than 1.6 m, it is cut off at that
// neck. A walk is narrow by itself, and what was traced by hand stands as it was drawn.
const trimmed = (r, holes = []) => {
  for (let again = 0; again < 8; again++) {
    const n = r.length / 2
    // The outline with a place at least every half meter, and how far each lies along it.
    const at = []
    let run = 0
    for (let i = 0; i < n; i++) {
      const [x, z, u, v] = [r[i * 2], r[i * 2 + 1], r[((i + 1) % n) * 2], r[((i + 1) % n) * 2 + 1]]
      const long = Math.hypot(u - x, v - z)
      const steps = Math.max(1, Math.ceil(long / 5))
      for (let k = 0; k < steps; k++) at.push([x + ((u - x) * k) / steps, z + ((v - z) * k) / steps, run + (long * k) / steps, k ? -1 : i])
      run += long
    }
    if (at.length > 1600) return r
    let best
    for (let i = 0; i < at.length; i++)
      for (let j = i + 2; j < at.length; j++) {
        const [a, b] = [at[i], at[j]]
        if (Math.abs(a[0] - b[0]) >= 7 || Math.abs(a[1] - b[1]) >= 7 || Math.hypot(a[0] - b[0], a[1] - b[1]) >= 7) continue
        const round = b[2] - a[2]
        const short = Math.min(round, run - round)
        if (short < 34 || (best && short <= best.short)) continue
        const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
        if (!inside(r, ...mid)) continue
        const outer = round <= run - round
        const tip = (outer ? at.slice(i, j + 1) : [...at.slice(j), ...at.slice(0, i + 1)]).flatMap(([x, z]) => [x, z])
        const left = [...(outer ? [...at.slice(j), ...at.slice(0, i + 1)] : at.slice(i, j + 1))]
        const area = spread(tip) * 100
        if (area > (short / 2) * 5.5 || spread(left.flatMap(([x, z]) => [x, z])) * 100 < area * 2 || holes.some((h) => inside(tip, h[0], h[1]))) continue
        best = { short, left }
      }
    if (!best) return r
    // The corners that were read, and the two places of the cut.
    r = best.left.filter(([, , , corner], i) => corner >= 0 || i === 0 || i === best.left.length - 1).flatMap(([x, z]) => [Math.round(x), Math.round(z)])
  }
  return r
}
{
  let points = 0
  for (const one of paving) {
    if (!named.has(one) || one.o || one.u === 'walk' || one.r.length < 8) continue
    const r = trimmed(one.r, one.h)
    if (r === one.r || r.length < 6) continue
    if (facets.has(one.r)) facets.set(r, trimmed(facets.get(one.r), one.h))
    one.r = r
    points++
  }
  console.log(`Points · ${points} pieces of paving lost a thin tongue`)
}
// Where the sun showed paving and the map had a lawn (scripts/scene/gaps.py) the piece has the form of what was seen of it, a blot.
// On the verge such a blot is the short walk or the ramp from the sidewalk to the curb, and those are slabs with straight sides:
// it is laid as one, as wide as it covers. A small piece that meets nothing at all is no paving that anyone would know there, whichever script read it.
{
  const byWalk = filed(walks, ({ p }) => p)
  const byRoad = filed(roads, ({ r }) => r)
  const byPool = filed(pools, ({ r }) => r)
  const gone = new Set()
  let [straight, loose, along] = [0, 0, 0]
  const others = filed(paving, ({ r }) => r)
  // A piece of the script's that is a stretch of a walk seen a second time lay over that walk with its own tone and a ragged edge.
  for (const one of paving) {
    if (!named.has(one) || one.o || !['walk', 'patio', 'plaza', 'service'].includes(one.u)) continue
    const [x0, z0, x1, z1] = box(one.r)
    if (Math.max(x1 - x0, z1 - z0) > 900) continue
    const step = Math.max(4, Math.sqrt((x1 - x0) * (z1 - z0)) / 14)
    let [all, on] = [0, 0]
    for (let x = x0 + step / 2; x < x1; x += step) for (let z = z0 + step / 2; z < z1; z += step) if (inside(one.r, x, z)) (all++, byWalk(x, z).some((w) => nearest(w.p, x, z).far < w.w / 2) && on++)
    if (all && on > all * 0.72) gone.add(one), along++
  }
  for (const one of paving) {
    if (gone.has(one) || !named.has(one) || one.o || one.h) continue
    const gap = named.get(one).startsWith('gap-')
    const { r } = one
    const covers = (Math.abs(r.reduce((n, v, i) => n + (i % 2 ? 0 : v * r[(i + 3) % r.length] - r[(i + 2) % r.length] * r[i + 1]), 0)) / 2) / 100
    if (covers > 30) continue
    const [x, z] = middle(r)
    const corners = Array.from({ length: r.length / 2 }, (_, i) => [r[i * 2], r[i * 2 + 1]])
    const reach = (line, closed) => Math.min(...corners.map(([a, b]) => nearest(line, a, b, closed).far))
    const walk = byWalk(x, z).map((w) => ({ w, on: nearest(w.p, x, z) })).sort((a, b) => a.on.far - b.on.far)[0]
    const road = byRoad(x, z).map((o) => ({ o, on: nearest(o.r, x, z, true) })).sort((a, b) => a.on.far - b.on.far)[0]
    const meets = { walk: walk && reach(walk.w.p) < walk.w.w / 2 + 6, road: road && reach(road.o.r, true) < 7 }
    const beside = others(x, z).some((o) => o !== one && (inside(o.r, x, z) || reach(o.r, true) < 5 || corners.some(([a, b]) => inside(o.r, a, b))))
    if (gap && meets.walk && meets.road && !beside) {
      const [dx, dz] = [road.on.x - walk.on.x, road.on.z - walk.on.z]
      const long = Math.hypot(dx, dz)
      // The line from the walk to the curb has to pass through the piece: at a corner the two nearest places may lie the same way.
      const by = Math.abs((x - walk.on.x) * dz - (z - walk.on.z) * dx) / (long || 1)
      const square = Math.abs(Math.sin(road.on.turn - Math.atan2(dz, dx)))
      if (long > 8 && long < 90 && by < 5 && square > 0.8) {
        const open = Math.max(6, long - walk.w.w / 2)
        const wide = Math.max(10, Math.min(60, (covers * 100) / open))
        const [ux, uz, a, b] = [dx / long, dz / long, walk.w.w / 2 - 2, long + 3]
        const at = (along, side) => [Math.round((walk.on.x + ux * along - (uz * wide * side) / 2) * 10) / 10, Math.round((walk.on.z + uz * along + (ux * wide * side) / 2) * 10) / 10]
        Object.assign(one, { r: [...at(a, -1), ...at(b, -1), ...at(b, 1), ...at(a, 1)], u: 'walk', s: 'concrete' })
        straight++
        continue
      }
    }
    // A slab of four corners is one, a bench's or a pump's; so is a long narrow piece, which is a walk.
    // Whatever else the script read is a scrap only where it meets nothing at all, no house either, and is a blot of a few square meters, a stretch
    // of a walk that begins and ends in the lawn, or has the form of a star: a terrace by itself in a garden is a plain slab or a round one.
    if (gap ? covers < 15 && corners.length > 4 && !beside && !(meets.walk && meets.road) : covers < 25 && corners.length > 4 && !beside && !meets.walk && !meets.road) {
      const reachOf = Math.max(...corners.map(([a, b]) => Math.hypot(a - x, b - z))) / 5
      const lost = !gap && one.u === 'walk' && covers < 10
      if (!lost && reachOf * reachOf > covers * (one.u === 'walk' || meets.walk || meets.road ? 2.6 : 6)) continue
      if (housesClose(x, z, corners)) continue
      if (!gap && (nearHouse(x, z).some((h) => corners.some(([a, b]) => beyond(h, a, b) < 0.8)) || byPool(x, z).some((p) => reach(p.r, true) < 8) || (covers > 5 && !lost && covers > spread(hull(corners).flat()) * 0.76))) continue
      gone.add(one)
      loose++
    }
  }
  paving.splice(0, paving.length, ...paving.filter((one) => !gone.has(one)))
  console.log(`Verges · ${straight} short walks to the curb laid straight, ${loose} loose blots and ${along} pieces of a walk over itself left out`)
}
/** Yellow road paint after years in this sun: the middle of 340 strokes on the photograph is a faded cream, not the orange it is when new. It is a quarter lighter than the street it lies on, or it is lost there. */
const yellow = '#e6d28a'
/** The least a yellow line is wide, in meters: six inches, as the rule has it and as the photograph shows it. The reading gave most of them less. */
const sixInches = 0.15
// The arrows on the lanes, as outlines to fill: tenths of a decimetre, for their heads are a hand wide.
const arrows = rows('arrows').map((row) => {
  assert.ok(['left', 'right', 'ahead', 'bicycle'].includes(row.turn), `unknown arrow ${row.turn}`)
  return { c: row.color === 'yellow' ? yellow : '#ece9df', r: ring(row.ring, 10) }
}).filter(({ r }) => r.length >= 6)
// The paint is finer than a decimetre: whole centimetres, as steps from each line's first end.
if (airfield) vouched(airfield.paint, 'paint of the airfield')
// The words on the lanes and the rider of a bicycle lane: the script that read the strokes of the streets off the photograph
// made two or three loose bars of a letter. A row says what stands there, where and which way it is read, and the strokes are
// drawn here: in a box one wide and one high, its foot toward the driver who reads it.
const glyphs = {
  A: '0,0 .5,1 1,0|.22,.36 .78,.36', B: '0,0 0,1 .9,.85 .9,.62 0,.52 1,.38 1,.14 0,0', D: '0,0 0,1 1,.75 1,.25 0,0', E: '1,1 0,1 0,0 1,0|0,.5 .8,.5', G: '1,.84 .5,1 0,.85 0,.15 .5,0 1,.14 1,.46 .56,.46', H: '0,0 0,1|1,0 1,1|0,.5 1,.5', I: '.5,0 .5,1',
  L: '0,1 0,0 1,0', M: '0,0 0,1 .5,.4 1,1 1,0', N: '0,0 0,1 1,0 1,1', O: '0,.15 0,.85 .5,1 1,.85 1,.15 .5,0 0,.15', P: '0,0 0,1 1,.88 1,.58 0,.46', R: '0,0 0,1 1,.88 1,.6 0,.5|.42,.52 1,0', S: '1,1 0,.92 0,.58 1,.42 1,.08 0,0', T: '0,1 1,1|.5,1 .5,0', V: '0,1 .5,0 1,1',
  W: '0,1 .25,0 .5,.8 .75,0 1,1', Y: '0,1 .5,.5 1,1|.5,.5 .5,0', 0: '0,.12 0,.88 .5,1 1,.88 1,.12 .5,0 0,.12', 3: '0,1 1,.9 1,.6 .3,.52 1,.44 1,.1 0,0',
  // The rider: two wheels, the frame, the bars and the saddle.
  bicycle: '.24,.02 .44,.14 .44,.3 .24,.42 .04,.3 .04,.14 .24,.02|.76,.02 .96,.14 .96,.3 .76,.42 .56,.3 .56,.14 .76,.02|.24,.22 .38,.62 .72,.62 .5,.22 .24,.22|.5,.22 .34,.8|.18,.8 .46,.8|.76,.22 .68,.9 .92,.9',
}
const strokesOf = Object.fromEntries(Object.entries(glyphs).map(([k, all]) => [k, all.split('|').map((line) => line.split(' ').map((p) => p.split(',').map(Number)))]))
/** The strokes of a word or a sign in centimeters: where each begins, how far it runs and how wide it is. */
const lettered = (row) => {
  const [x, z] = [(row.at[0] + 82.458) * 9843257, (27.922 - row.at[1]) * 11081818]
  const [ux, uz] = [Math.sin((row.up * Math.PI) / 180), -Math.cos((row.up * Math.PI) / 180)]
  const signs = row.sign ? [row.sign] : [...row.text]
  const [each, thick] = [row.width / signs.length, row.stroke ?? 0.17]
  const wide = (row.sign ? each : each * 0.76) - thick
  return signs.flatMap((sign, i) => {
    assert.ok(strokesOf[sign], `${row.id}: a road has no such letter here: ${sign}`)
    const left = -row.width / 2 + each * i + (each - wide) / 2
    const on = ([a, b]) => { const [e, f] = [(left + a * wide) * 100, (b - 0.5) * (row.height - thick) * 100]; return [Math.round(x - uz * e + ux * f), Math.round(z + ux * e + uz * f)] }
    return strokesOf[sign].flatMap((line) => line.slice(1).flatMap((p, k) => { const [[a, b], [c, d]] = [on(line[k]), on(p)]; return [a, b, c - a, d - b, Math.round(thick * 100)] }))
  })
}
const words = own('words').flatMap((row) => (assert.ok(!row.text !== !row.sign, `${row.id} is a word or a sign`), lettered(row)))
// Lines were read tile by tile, and where two tiles meet a stroke is there twice, a hand's breadth or less beside itself, which
// makes a thick place in a thin line. So do the reflectors on a yellow line, that were read as short wide bars along it. A stroke
// that has others beside it all the way is left out.
const strokes = (() => {
  const all = rows('paint')
  const ends = all.map((row) => { const [[a, b], [c, d]] = [flat([row.line[0]], 100), flat([row.line.at(-1)], 100)]; const long = Math.hypot(c - a, d - b); return { row, a, b, u: (c - a) / (long || 1), v: (d - b) / (long || 1), long } })
  const cells = new Map()
  const cell = (x, z) => Math.floor(x / 40) * 65536 + Math.floor(z / 40)
  const kept = new Set()
  let twice = 0
  for (const one of ends.sort((p, q) => Number(Boolean(q.row.id)) - Number(Boolean(p.row.id)) || q.long - p.long)) {
    const { row, a, b, u, v, long } = one
    const steps = Math.max(2, Math.ceil(long / 2.5))
    const stud = row.color === 'yellow' && row.width >= 0.3 && long < 16
    const near = (x, z, other) => other.row.color === row.color && Math.abs(other.u * v - other.v * u) < (stud ? 0.6 : 0.12) && Math.abs((x - other.a) * other.v - (z - other.b) * other.u) < (stud && other.row.width < 0.3 ? 3 : row.color === 'yellow' ? 2 : 1.2) && (x - other.a) * other.u + (z - other.b) * other.v > -1.2 && (x - other.a) * other.u + (z - other.b) * other.v < other.long + 1.2
    const at = Array.from({ length: steps + 1 }, (_, i) => [a + (u * long * i) / steps, b + (v * long * i) / steps])
    if (!row.id && at.filter(([x, z]) => (cells.get(cell(x, z)) ?? []).some((other) => near(x, z, other))).length >= at.length * 0.86) {
      twice++
      continue
    }
    kept.add(row)
    const seen = new Set()
    for (let m = -10; m < long + 10; m += 5) for (const s of [-6, 6]) seen.add(cell(a + u * m - v * s, b + v * m + u * s))
    for (const k of seen) cells.set(k, [...(cells.get(k) ?? []), one])
  }
  console.log(`Paint · ${twice} strokes that were read twice laid once`)
  return all.filter((row) => kept.has(row))
})()
const marks = [...Object.entries(Object.groupBy(strokes, (row) => row.color)), ...Object.entries(Object.groupBy(airfield?.paint.rows ?? [], (row) => row.color)).map((of) => [...of, aloft.paint])].map(([color, strokes, y]) => ({
  c: color === 'yellow' ? yellow : '#ece9df',
  ...(y ? { y } : {}),
  p: strokes.flatMap((row) => {
    const [[a, b], [c, d]] = row.line
    const [x, z] = [Math.round((a + 82.458) * 9843257), Math.round((27.922 - b) * 11081818)]
    return [x, z, Math.round((c + 82.458) * 9843257) - x, Math.round((27.922 - d) * 11081818) - z, Math.round((color === 'yellow' ? Math.max(sixInches, row.width) : row.width) * 100)]
  }),
}))
// A thin yellow line runs down the middle of the shared path, on both sides of the field: it is plain on the photograph for the whole way.
const pathLine = walks.filter((walk) => walk.s && walk.w >= 24 && walk.p.length > 100).flatMap(({ p }) => Array.from({ length: p.length / 2 - 1 }, (_, i) => [p[i * 2] * 10, p[i * 2 + 1] * 10, (p[i * 2 + 2] - p[i * 2]) * 10, (p[i * 2 + 3] - p[i * 2 + 1]) * 10, 10]).flat())
if (pathLine.length) marks.push({ c: '#d2c18a', y: 0.62, p: pathLine })
if (words.length) marks.find((of) => of.c === '#ece9df' && !of.y).p.push(...words)

/** Twice the area of a flat ring, positive where it runs clockwise as the map is seen from above. */
const twice = (r) => {
  let n = 0
  for (let i = 0; i < r.length; i += 2) n += r[i] * r[(i + 3) % r.length] - r[(i + 2) % r.length] * r[i + 1]
  return n
}
// An outline that crosses itself is cut into the wrong triangles, and one such sheet hides a whole block.
// So the triangles of every outline are added up here and must come to its own area.
const sound = ({ r, h = [] }) => {
  const points = (f) => Array.from({ length: f.length / 2 }, (_, i) => new Vector2(f[i * 2], f[i * 2 + 1]))
  const all = [r, ...h].flatMap(points)
  const cut = ShapeUtils.triangulateShape(points(r), h.map(points)).reduce((n, [i, j, k]) => n + Math.abs((all[j].x - all[i].x) * (all[k].y - all[i].y) - (all[k].x - all[i].x) * (all[j].y - all[i].y)), 0)
  const own = Math.abs(twice(r)) - h.reduce((n, hole) => n + Math.abs(twice(hole)), 0)
  return own > 0 && Math.abs(cut - own) <= own * 0.02 + 40
}
const kept = (list, what) => {
  // Where a curve drawn round runs into another part of the same outline, the outline stays as it was read.
  for (const one of list) if ((facets.has(one.r) || one.h?.some((h) => facets.has(h))) && !sound(one)) Object.assign(one, { r: facets.get(one.r) ?? one.r }, one.h ? { h: one.h.map((h) => facets.get(h) ?? h) } : {})
  const good = list.filter(sound)
  if (process.env.WHICH) for (const one of list) if (!good.includes(one)) console.log('  crosses itself:', what, one.u ?? one.k, one.c, one.y, one.r.slice(0, 2).map((v) => v / 10), Math.abs(twice(one.r)) / 200, JSON.stringify(one.h ?? []))
  // One that was traced by hand is there to be seen, and is put right in its own row.
  const spoiled = list.filter((one) => byEye.has(one) && !good.includes(one)).map((one) => byEye.get(one))
  assert.equal(spoiled.length, 0, `${spoiled.join(', ')}: an outline that crosses itself or a hole in it`)
  if (good.length < list.length) console.log(`  ${list.length - good.length} of ${list.length} ${what} left out: their outlines cross themselves`)
  assert.ok(good.length >= list.length * 0.98, `nearly every outline of the ${what} is whole`)
  return good
}
// The lawns: each lot's own grass, as a raster of 8 m cells that the map reads smoothly. Three
// characters a cell, one a channel in 64 steps from "0", and three dots where no grass was read.
const lawnsOf = (list) => {
  const size = 8
  const lots = list.filter((row) => !row.turf).map((row) => (vouched(row, 'lawn'), { r: ring(row.ring), c: [1, 3, 5].map((i) => parseInt(hex(row.color, 'lawn').slice(i, i + 2), 16)) })).filter(({ r }) => r.length >= 6)
  if (!lots.length) return undefined
  const [xs, zs] = [0, 1].map((k) => lots.flatMap(({ r }) => r.filter((_, i) => i % 2 === k)))
  const [west, north] = [xs, zs].map((v) => Math.floor(v.reduce((a, b) => Math.min(a, b)) / 10 / size) * size)
  const [across, down] = [xs, zs].map((v, k) => Math.ceil((v.reduce((a, b) => Math.max(a, b)) / 10 - [west, north][k]) / size) + 1)
  const sum = new Float64Array(across * down * 4)
  for (const { r, c } of lots) {
    const [x, z] = [0, 1].map((k) => r.filter((_, i) => i % 2 === k).map((v) => (v / 10 - [west, north][k]) / size))
    for (let j = Math.floor(Math.min(...z)); j <= Math.max(...z); j++)
      for (let i = Math.floor(Math.min(...x)); i <= Math.max(...x); i++)
        // Four places in the cell, so that a narrow lot is met and a border cell is the mean of its lots.
        for (const [u, v] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
          let inside = false
          for (let a = 0, b = x.length - 1; a < x.length; b = a++) if (z[a] > j + v !== z[b] > j + v && i + u < ((x[b] - x[a]) * (j + v - z[a])) / (z[b] - z[a]) + x[a]) inside = !inside
          if (inside) [...c, 1].forEach((n, k) => (sum[(j * across + i) * 4 + k] += n))
        }
  }
  let tones = ''
  for (let n = 0; n < across * down; n++) tones += sum[n * 4 + 3] ? [0, 1, 2].map((k) => String.fromCharCode(48 + Math.min(63, Math.round(sum[n * 4 + k] / sum[n * 4 + 3] / 4)))).join('') : '...'
  // How much of the grass of each cell is straw or bare, cell by cell as the photograph shows it.
  const { cover } = ground
  let dry = ''
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) dry += cover?.rows[Math.floor((north + (j + 0.5) * size - cover.north) / cover.size)]?.[Math.floor((west + (i + 0.5) * size - cover.west) / cover.size)] ?? '.'
  return { west, north, size, across, down, tones, ...(cover ? { dry } : {}) }
}
const lawns = lawnsOf(ground?.lawns ?? [])
/** The lawns whose grass lay in the sun in one of the two photographs: these have a tone of their own up to the line of their lot. */
const lots = (ground?.lawns ?? []).filter((row) => row.tone === 'sunlit').map((row) => ({ c: hex(row.color, 'lawn'), r: ring(row.ring) })).filter(sound)
for (const row of (ground?.lawns ?? []).filter((r) => r.turf && !traced(ring(r.ring)))) paving.push({ u: 'patio', s: 'turf', c: hex(row.color, 'turf'), r: ring(row.ring) })
// The street lamps, the utility poles and the lines between them.
const dm = (v) => Math.round(v * 10)
// Many a pole was read by its top or by the lamp on its arm, which lean out over the street, so that it stood in the
// carriageway. Its foot is behind the curb: at the nearest place that is on no street, and half a metre farther on.
const streetsNear = filed(roads, (r) => r.r)
const inStreet = (x, z) => streetsNear(x, z).some(({ r, h = [] }) => inside(r, x, z) && !h.some((hole) => inside(hole, x, z)))
const shifts = own('moved').map((row) => ({ at: flat([row.from], 10), to: flat([row.to], 10) }))
const footOf = ([x, z]) => {
  const known = shifts.find(({ at }) => Math.hypot(at[0] - x, at[1] - z) < 15)
  if (known) return known.to
  if (!inStreet(x, z)) return
  for (let r = 1; r <= 75; r++)
    for (let k = 0; k < 24; k++) {
      const [c, s] = [Math.cos((k * Math.PI) / 12), Math.sin((k * Math.PI) / 12)]
      if (!inStreet(x + c * r, z + s * r) && !inStreet(x + c * (r + 5), z + s * (r + 5))) return [x + c * (r + 5), z + s * (r + 5)].map(Math.round)
    }
}
const moved = []
for (const row of [...(lines26?.poles ?? []), ...(lines26?.lamps ?? [])]) {
  const at = flat([row.at])
  const to = !moved.some((m) => Math.hypot(m.at[0] - at[0], m.at[1] - at[1]) < 3) && footOf(at)
  if (to) moved.push({ at, to })
}
/** Where a pole, a lamp or the end of a line is drawn. */
const foot = (place) => {
  const at = flat([place])
  return moved.find((m) => Math.hypot(m.at[0] - at[0], m.at[1] - at[1]) < 15)?.to ?? at
}
/** The way the arm of a lamp points: over the street, so toward the place it was read at where its pole was moved from there. */
const armOf = ({ at, arm }) => {
  const [[x0, z0], [x1, z1]] = [flat([at]), foot(at)]
  const [dx, dz] = [x0 - x1, z0 - z1]
  const a = (arm * Math.PI) / 180
  return Math.round(dx * Math.sin(a) - dz * Math.cos(a) >= 0 ? arm : (Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360
}
// Two readings of one lamp, of which only one was measured or neither: no two stand within eight meters of each other on one side of a street.
const posts = (lines26?.lamps ?? []).filter((row, i, all) => {
  const [x, z] = flat([row.at])
  const twin = all.find((other, k) => other !== row && Math.hypot(flat([other.at])[0] - x, flat([other.at])[1] - z) < 78 && (row.confidence === other.confidence ? k < i : row.confidence !== 'measured'))
  return !twin || row.confidence === 'measured'
})
const lamps = Object.entries(Object.groupBy(posts, (row) => vouched(row, 'lamp').kind)).map(([k, list]) => ({ k, p: list.flatMap((row) => [...foot(row.at), dm(row.height), armOf(row)]) }))
// The pole of a lamp that was read twice goes with it, unless a line hangs on it.
const gonePoles = new Set((lines26?.poles ?? []).filter((row) => row.confidence !== 'measured' && (lines26.lamps ?? []).some((lamp) => !posts.includes(lamp) && Math.hypot(...flat([lamp.at]).map((v, i) => v - flat([row.at])[i])) < 6) && !(lines26.spans ?? []).some((span) => [span.line[0], span.line.at(-1)].some((end) => Math.hypot(...flat([end]).map((v, i) => v - flat([row.at])[i])) < 12))))
const poles = (lines26?.poles ?? []).filter((row) => !gonePoles.has(row)).flatMap((row) => (vouched(row, 'pole'), [...foot(row.at), dm(row.height), Math.round(row.turn), (row.crossarm ? 1 : 0) + (row.transformer ? 2 : 0)]))
console.log(`Lamps · ${(lines26?.lamps ?? []).length - posts.length} read twice and stood once, ${(lines26?.poles ?? []).length - poles.length / 5} of them with a pole of its own`)
const wires = (lines26?.spans ?? []).flatMap((row) => (vouched(row, 'line'), [...foot(row.line[0]), dm(row.heights[0]), ...foot(row.line[1]), dm(row.heights[1]), dm(row.sag)]))

// Where a drive, a walk or a terrace ends at a house it runs on under its wall. An outline is the edge of the roof, and the
// wall stands up to 0.8 m inside it: a drive that ended at the outline, or a little short of it, left a strip of grass
// before the garage door. The end is drawn out along the sides it has, so that neither its width nor its line changes.
const housesNear = nearHouse
const under = 11
/** How far a place is out from the nearest wall of a house (less than nothing within), and the way in, or nothing where none is near. */
const wallAt = (x, z, reach) => {
  let best
  for (const r of housesNear(x, z)) {
    const way = Math.sign(twice(r)) || 1
    let near
    for (let i = 0; i < r.length; i += 2) {
      const [ax, az, dx, dz] = [r[i], r[i + 1], r[(i + 2) % r.length] - r[i], r[(i + 3) % r.length] - r[i + 1]]
      const long = Math.hypot(dx, dz)
      if (long < 4) continue
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / long / long))
      const far = Math.hypot(x - ax - dx * t, z - az - dz * t)
      if (!near || far < near.far) near = { far, n: [(-dz / long) * way, (dx / long) * way] }
    }
    if (!near) continue
    const d = inside(r, x, z) ? -near.far : near.far
    if (d <= reach && d > -under && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, n: near.n }
  }
  return best
}
/** Whether an outline that was drawn out at the corners `done` runs over a bed that was traced there, or over a square meter in the open of other paving than its own. */
const pavingNear = filed(paving.filter((p) => !p.o), (p) => p.r)
const runsOver = (one, drawn, done) => {
  const { r } = one
  const near = ([x0, z0, x1, z1]) => [...done].some((i) => drawn[i * 2] > x0 - 30 && drawn[i * 2] < x1 + 30 && drawn[i * 2 + 1] > z0 - 30 && drawn[i * 2 + 1] < z1 + 30)
  const added = (x, z) => inside(drawn, x, z) && !inside(r, x, z)
  for (const b of beds) {
    const [x0, z0, x1, z1] = box(b.r)
    if (near([x0, z0, x1, z1])) for (let x = x0 + 1; x < x1; x += 2) for (let z = z0 + 1; z < z1; z += 2) if (inside(b.r, x, z) && added(x, z)) return true
  }
  const corners = [...done].map((i) => [drawn[i * 2], drawn[i * 2 + 1]])
  const [x0, z0, x1, z1] = [Math.min, Math.max].flatMap((most) => [0, 1].map((k) => most(...corners.map((c) => c[k])) + (most === Math.min ? -30 : 30)))
  let laid = 0
  for (let x = x0; x < x1; x += 2)
    for (let z = z0; z < z1; z += 2)
      if (added(x, z) && pavingNear(x, z).some((p) => p !== one && inside(p.r, x, z) && !p.h?.some((h) => inside(h, x, z))) && !housesNear(x, z).some((h) => inside(h, x, z)) && ++laid > 25) return true
  return false
}
/** The outline of a piece with its corners near a wall drawn out under it, and which corners those are. */
const drawnUnder = (one, found) => {
  const { r } = one
  const count = r.length / 2
  const out = [...r],
    done = new Set()
  /** The way a side runs that comes to corner `i` from the one side or the other: from a corner far enough back to tell. */
  const coming = (i, step) => {
    for (let k = 1; k < count; k++) {
      const j = (((i + step * k) % count) + count) % count
      const [dx, dz] = [r[i * 2] - r[j * 2], r[i * 2 + 1] - r[j * 2 + 1]]
      const long = Math.hypot(dx, dz)
      if (long > 5) return [dx / long, dz / long]
    }
    return [0, 0]
  }
  found.forEach((wall, i) => {
    if (!wall) return
    const [c, s, square] = [coming(i, -1), coming(i, 1)].map(([c, s]) => [c, s, c * wall.n[0] + s * wall.n[1]]).sort((a, b) => b[2] - a[2])[0]
    // A side that runs along the wall is left where it is, and so is one that comes from afar at a slant.
    if (square < (wall.d > 8 ? 0.9 : 0.6)) return
    const by = (under + wall.d) / square
    out[i * 2] += c * by
    out[i * 2 + 1] += s * by
    done.add(i)
  })
  // What lies between two corners that were drawn out goes with them.
  for (let round = 0; round < 4 && done.size; round++)
    found.forEach((wall, i) => {
      if (!wall || done.has(i) || wall.d > 8 || !done.has((i + 1) % count) && !done.has((i + count - 1) % count)) return
      const [a, b] = [coming(i, -1), coming(i, 1)]
      if (Math.max(Math.abs(a[0] * wall.n[0] + a[1] * wall.n[1]), Math.abs(b[0] * wall.n[0] + b[1] * wall.n[1])) > 0.5) return
      out[i * 2] += wall.n[0] * (under + wall.d)
      out[i * 2 + 1] += wall.n[1] * (under + wall.d)
      done.add(i)
    })
  const drawn = out.map((v, i) => (done.has(i >> 1) ? Math.round(v * 10) / 10 : v))
  const [was, now] = [Math.abs(twice(r)), Math.abs(twice(drawn))]
  return done.size && now >= was && now <= was * 1.6 && sound({ ...one, r: drawn }) && !runsOver(one, drawn, done) ? { drawn, done } : undefined
}
let drawnOut = 0
for (const one of paving) {
  if (!['driveway', 'walk', 'patio', 'pool-deck', 'service'].includes(one.u) || one.o) continue
  const { r } = one
  // The points of an arc that was drawn round (`curved`), and the corners it begins and ends at, reach for no wall: each found it by itself, one came to lie past the next, and the outline folded over.
  const own = byEye.has(one) && facets.get(r)
  const hand = own && new Set(own.flatMap((v, i) => (i % 2 ? [] : [`${v},${own[i + 1]}`])))
  const added = (i) => hand && !hand.has(`${r.at((i * 2) % r.length)},${r.at((i * 2 + 1) % r.length)}`)
  const found = Array.from({ length: r.length / 2 }, (_, i) => (added(i - 1) || added(i) || added(i + 1) ? undefined : wallAt(r[i * 2], r[i * 2 + 1], one.u === 'driveway' ? 20 : 8)))
  if (!found.some(Boolean)) continue
  // Where a corner reached for a wall across what lies between, the neighbor's drive or a bed, only those that nearly meet theirs are drawn out.
  const under = drawnUnder(one, found) ?? drawnUnder(one, found.map((wall) => (wall?.d <= 6 ? wall : undefined)))
  if (!under) continue
  one.r = under.drawn
  drawnOut += under.done.size
}
// Two pieces that meet were read apart, and between many of them a crack was left as wide as a hand, where the lawn showed as a
// dark crooked line. The side of the lower piece is drawn out over the crack until it reaches the other, or the road.
let cracks = 0
{
  const [widest, step] = [3.5, 3]
  const low = ['patio', 'pool-deck', 'court', 'plaza', 'service', 'parking', 'driveway', 'walk']
  const level = (p) => (p.u === undefined ? 9 : low.indexOf(p.u))
  const others = filed([...paving.filter((p) => !p.o && p.y === undefined && p.s !== 'turf'), ...roads], ({ r }) => r)
  const covers = (p, x, z) => inside(p.r, x, z) && !p.h?.some((h) => inside(h, x, z))
  for (const one of paving.filter((p) => !p.o && p.y === undefined && p.s !== 'turf').sort((a, b) => level(a) - level(b))) {
    const { r } = one
    const way = Math.sign(twice(r)) || 1
    const out = []
    let done = 0
    for (let i = 0; i < r.length; i += 2) {
      const [ax, az, dx, dz] = [r[i], r[i + 1], r[(i + 2) % r.length] - r[i], r[(i + 3) % r.length] - r[i + 1]]
      out.push(ax, az)
      const long = Math.hypot(dx, dz)
      if (long < 2 * step) continue
      const [ux, uz, nx, nz] = [dx / long, dz / long, (dz / long) * way, (-dx / long) * way]
      const many = Math.round(long / step)
      // How wide the crack is at each place along the side, or nothing where there is none.
      const wide = Array.from({ length: many + 1 }, (_, k) => {
        const t = Math.min(long - 0.4, Math.max(0.4, (long * k) / many))
        const [x, z] = [ax + ux * t, az + uz * t]
        const near = others(x, z).filter((p) => p !== one)
        for (let d = 0.4; near.length && d <= widest; d += 0.4) if (near.some((p) => covers(p, x + nx * d, z + nz * d))) return d
        return 0
      })
      for (let k = 0; k <= many; k++) {
        if (wide[k] <= 0.4) continue
        const from = k
        while (k < many && wide[k + 1] > 0) k++
        if (k - from < 2) continue
        const at = (n) => [ax + (dx * n) / many, az + (dz * n) / many]
        const [[bx, bz], [cx, cz]] = [at(from), at(k)]
        out.push(bx, bz, bx + nx * (wide[from] + 0.3), bz + nz * (wide[from] + 0.3), cx + nx * (wide[k] + 0.3), cz + nz * (wide[k] + 0.3), cx, cz)
        done++
      }
    }
    if (!done) continue
    const drawn = out.map((v) => Math.round(v * 10) / 10).filter((v, i, all) => { const j = i - (i % 2); return !j || all[j] !== all[j - 2] || all[j + 1] !== all[j - 1] })
    if (!sound({ ...one, r: drawn })) continue
    one.r = drawn
    cracks += done
  }
}
// A cage hangs on its house: a side that runs along the edge of a roof is drawn up to it, and has no screen of its own there.
let leant = 0
for (const g of caged) {
  const n = g.r.length / 2
  const near = (x, z) => wallAt(x, z, 10)
  const on = Array.from({ length: n }, (_, i) => {
    const [ax, az, bx, bz] = [g.r[i * 2], g.r[i * 2 + 1], g.r[((i + 1) % n) * 2], g.r[((i + 1) % n) * 2 + 1]]
    return Math.hypot(bx - ax, bz - az) > 8 && [0.2, 0.5, 0.8].filter((k) => near(ax + (bx - ax) * k, az + (bz - az) * k)).length > 1
  })
  const drawn = g.r.map((v, k) => {
    const i = k >> 1
    if (!on[i] && !on[(i + n - 1) % n]) return v
    const wall = near(g.r[i * 2], g.r[i * 2 + 1])
    return wall && wall.d > 0 ? Math.round((v + wall.n[k % 2] * (wall.d + 1)) * 10) / 10 : v
  })
  if (sound({ r: drawn }) && Math.abs(twice(drawn)) >= Math.abs(twice(g.r)) * 0.97) g.r = drawn
  if (on.some(Boolean)) {
    g.a = on.flatMap((yes, i) => (yes ? [i] : []))
    leant++
  }
}
// A cage stands on its deck, and the deck reaches its foot on every side: what lies under the most of it lies under all of it.
for (const g of caged) {
  const [x0, z0, x1, z1] = g.r.reduce(([a, b, c, d], v, i) => (i % 2 ? [a, Math.min(b, v), c, Math.max(d, v)] : [Math.min(a, v), b, Math.max(c, v), d]), [Infinity, Infinity, -Infinity, -Infinity])
  const decks = paving.filter((p) => ['pool-deck', 'patio'].includes(p.u) && p.r.some((v, i) => !(i % 2) && v > x0 - 100 && v < x1 + 100 && p.r[i + 1] > z0 - 100 && p.r[i + 1] < z1 + 100))
  const hits = new Map()
  for (let x = x0; x < x1; x += 5) for (let z = z0; z < z1; z += 5) if (inside(g.r, x, z)) for (const p of decks) if (inside(p.r, x, z)) hits.set(p, (hits.get(p) ?? 0) + 1)
  const deck = [...hits].sort((a, b) => b[1] - a[1])[0]?.[0]
  if (deck) Object.assign(g, { c: deck.c, s: deck.s })
}
/** The cars that stood in the lots when the photograph was taken: where, how they lay, and about what they were. */
const stood = own('cars').flatMap((row) => [...flat([row.at]), row.bearing, ['saloon', 'tall', 'pickup', 'trailer'].indexOf(row.body), row.paint])
assert.ok(stood.every((v) => v !== -1), 'a car of an unknown body')
const compiled = (name) => JSON.parse(readFileSync(`src/content/${name}.generated.json`, 'utf8'))
const village = compiled('scene').canopy ?? { kinds: [], trees: [] }
const groves = [compiled('trees'), village]
const trees26 = groves.flatMap((grove) => grove.trees)
const trunks = groves.flatMap(trunksOf)
// The fences, walls and hedges among all that: cut at the houses, the pools, the streets and the trunks, with a gate where a drive or a walk passes (fenced.mjs).
// A tree whose leaves reach the ground shows no trunk.
const set = fenced({ rows: barriers, houses: built.filter((b) => !b.open).map((b) => ({ r: b.ring, wall: b.wall })), pools, cages: bare, roads, drives: paving.filter((p) => p.u === 'driveway' && !p.o).map((p) => p.r), walks: paving.filter((p) => p.u === 'walk' && !p.o).map((p) => p.r), paths: walks, trunks: trunks.filter((t) => t.base >= 4).map(({ x, z, r }) => [x, z, r]) })
barriers.splice(0, barriers.length, ...set.rows)
// Every other car that stood on the island: by the lidar, in January 2025, and in the marked lots by the photograph (scripts/scene/lots.py).
// One that a hand has set stands in its place, and none stands in a house whose outline was traced since.
const bodies = ['saloon', 'tall', 'pickup']
const housesAt = nearHouse
// A lawn stops short at a lot's line where a household mows up to it. The open grass of the parks, the shore and the airfield, whose
// lines are only on paper, runs on into what is beside it: it keeps the smooth tones of the raster.
const kempt = lots.filter(({ r }) => {
  const [x0, z0, x1, z1] = box(r)
  const near = new Set()
  for (let x = x0; x <= x1 + 200; x += 200) for (let z = z0; z <= z1 + 200; z += 200) for (const h of housesAt(Math.min(x, x1), Math.min(z, z1))) near.add(h)
  return [...near].some((h) => inside(r, h.reduce((n, v, i) => n + (i % 2 ? 0 : v), 0) / (h.length / 2), h.reduce((n, v, i) => n + (i % 2 ? v : 0), 0) / (h.length / 2)))
})
// The middle of each lies on something paved or a hand's breadth beside it: the few read farther out on a lawn are too unsure to stand there.
const hardAt = filed([...paving.map((p) => p.r), ...roads.map((r) => r.r)], (r) => r)
const onHard = (x, z) => [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6], [4, 4], [-4, 4], [4, -4], [-4, -4]].some(([a, b]) => hardAt(x + a, z + b).some((r) => inside(r, x + a, z + b)))
const cars = (ground?.cars ?? []).flatMap((row) => {
  vouched(row, 'car')
  const [x, z] = flat([row.at])
  for (let i = 0; i < stood.length; i += 5) if (Math.hypot(stood[i] - x, stood[i + 1] - z) < 35) return []
  if (housesAt(x, z).some((r) => inside(r, x, z)) || traced([x, z, x, z]) || !onHard(x, z)) return []
  return [[x, z, row.bearing, bodies.indexOf(row.body), row.paint]]
})
// Both are the lidar's, the car to a foot and the tree by its crown, whose trunk may stand two meters to one side (trunks.mjs), so the two can
// lie in one place. A car that a trunk would come up through is drawn as much as 1.6 m farther along its bay, or 1 m to one side, and else not at all.
// A bush on a car is that car, taken for one, and the map leaves it out (clearOf in src/atlas/flora.ts), but for those that come with the Village.
const trunkAt = filed([...trunks.filter((t) => t.base), ...village.trees.filter((t) => t[4] && low.has(village.kinds[t[5]])).map(([x, z]) => ({ x, z }))], ({ x, z }) => [x - 30, z - 30, x + 30, z + 30])
const struckAt = (x, z, bearing) => {
  const [c, s] = [Math.cos(((bearing - 90) * Math.PI) / 180), Math.sin(((bearing - 90) * Math.PI) / 180)]
  return trunkAt(x, z).some((t) => Math.abs((t.x - x) * c + (t.z - z) * s) < 25 && Math.abs((t.z - z) * c - (t.x - x) * s) < 11)
}
let [nudged, unplaced] = [0, 0]
for (const car of cars) {
  const [x, z, bearing] = car
  if (!struckAt(x, z, bearing)) continue
  const [c, s] = [Math.cos(((bearing - 90) * Math.PI) / 180), Math.sin(((bearing - 90) * Math.PI) / 180)]
  const free = [[4, 0], [-4, 0], [0, 4], [0, -4], [8, 0], [-8, 0], [0, 7], [0, -7], [12, 0], [-12, 0], [0, 10], [0, -10], [16, 0], [-16, 0]]
    .map(([a, b]) => [Math.round(x + a * c - b * s), Math.round(z + a * s + b * c)])
    .find(([u, v]) => !struckAt(u, v, bearing) && onHard(u, v) && !housesAt(u, v).some((r) => inside(r, u, v)) && !cars.some((o) => o !== car && !o.gone && Math.hypot(o[0] - u, o[1] - v) < 24))
  if (free) [car[0], car[1]] = (nudged++, free)
  else (car.gone = true), unplaced++
}
const parked = cars.filter((car) => !car.gone).flat()
console.log(`Cars · ${parked.length / 5} where they stood, ${nudged} of them moved clear of a trunk, ${unplaced} left out for one`)
assert.ok(parked.every((v) => v !== -1), 'a car of an unknown body')
// None lies on the grass: a line read off the roof of a deck, a crown's width beside it, is none of the ground's.
for (const [c, all] of lines) lines.set(c, all.filter((p) => p.traced || onHard(Math.round((p[0] + p[2]) / 2), Math.round((p[1] + p[3]) / 2))))
/** The bays of the lots: the middle, the bearing of the head, the width and the length, and 1 for a bar at the head, 2 for the disabled. */
const bays = both('bays', 'at').flatMap(([row, fine]) => (vouched(row, 'bay'), (fine === 1 && !stands('bays', [...flat([row.at]), ...flat([row.at])])) || !onHard(...flat([row.at])) ? [] : [...flat([row.at]), row.bearing, dm(row.width), dm(row.length), (row.bar ? 1 : 0) + (row.disabled ? 2 : 0)]))

// The beds along the fronts of the houses: dressing too, laid only where nothing else is known to be. The two places
// finished by hand have theirs as they were traced.
// Where the lidar found nothing growing along a wall (scripts/scene/fronts.py), none is laid.
const bareFronts = JSON.parse(readFileSync('data/scene/bare-fronts-2026.json', 'utf8')).bare.map((row) => (vouched(row, 'bare front'), ring(row.ring)))
const planting = planted({ houses: built.filter((b) => !b.group && !traced(b.ring)), paved: [...paving.map((p) => p.r), ...roads.map((r) => r.r)], others: houses, trees: trees26, kept: [...[...pools, ...beds].map((p) => p.r), ...bareFronts] })

// A house at the edge of a traced place keeps its default beds only outside it.
planting.strips = planting.strips.filter((s) => !traced(s))
planting.shrubs = planting.shrubs.filter(([x, z]) => !areas.some((a) => inside(a, x, z)))
const bushes = bedded({ beds, houses, trees: [...trees26.filter((t) => t[2] < 25), ...trunks.filter((t) => t.high >= 25).map(({ x, z, high }) => [x, z, high])] })

// Each curb is turned so that its street lies on its right, and keeps which street that is: the leaves and the sand that
// gather there are drawn on that side, over that street's own tone.
const streetList = kept(roads, 'carriageways')
const streetsAt = filed(streetList.map((road, n) => ({ ...road, n })), (r) => r.r)
const streetAt = (x, z) => streetsAt(x, z).find(({ r, h = [] }) => inside(r, x, z) && !h.some((hole) => inside(hole, x, z)))?.n
const beside = kerbs.map((p, k) => {
  const votes = new Map()
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [dx, dz] = [p[i + 2] - p[i], p[i + 3] - p[i + 1]]
    const long = Math.hypot(dx, dz)
    if (!long) continue
    for (const t of [0.2, 0.5, 0.8])
      for (const side of [-1, 1]) {
        const n = streetAt(p[i] + dx * t - (dz / long) * side * 5, p[i + 1] + dz * t + (dx / long) * side * 5)
        if (n !== undefined) votes.set(n * side + (side > 0 ? 1 : -1), (votes.get(n * side + (side > 0 ? 1 : -1)) ?? 0) + long)
      }
  }
  const best = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0]
  if (best === undefined) return -1
  if (best < 0) kerbs[k] = p.flatMap((_, i) => (i % 2 ? [] : [p[p.length - i - 2], p[p.length - i - 1]]))
  return Math.abs(best) - 1
})
// Where a sidewalk runs on over a drive of concrete it is one slab with it, and only the joints on either side of it show.
const slim = (line, by) => {
  const [[ax, az], [bx, bz]] = [line[0], line.at(-1)]
  const long = Math.hypot(bx - ax, bz - az) || 1
  const off = line.map(([x, z]) => Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / long)
  const at = off.indexOf(Math.max(...off))
  return off[at] <= by ? [line[0], line.at(-1)] : [...slim(line.slice(0, at + 1), by), ...slim(line.slice(at), by).slice(1)]
}
const aprons = filed(paving.filter((p) => ['driveway', 'service', 'parking'].includes(p.u) && p.s === 'concrete' && !p.o), (p) => p.r)
let crossings = 0
for (const { w, p } of walks)
  for (const side of [-1, 1]) {
    const edge = []
    for (let i = 0; i < p.length; i += 2) {
      const [a, b] = [Math.max(0, i - 2), Math.min(p.length - 2, i + 2)]
      const [dx, dz] = [p[b] - p[a], p[b + 1] - p[a + 1]]
      const long = Math.hypot(dx, dz) || 1
      edge.push([p[i] - ((dz / long) * w * side) / 2, p[i + 1] + ((dx / long) * w * side) / 2])
    }
    let run, over
    const end = () => {
      if (run?.length > 1) {
        const line = slim(run, 0.6).flat().map((v) => Math.round(v * 10) / 10)
        if (Math.hypot(line[0] - line.at(-2), line[1] - line.at(-1)) > 10) (over.x ??= []).push(line), crossings++
      }
      run = over = undefined
    }
    for (let i = 0; i + 1 < edge.length; i++) {
      const [[ax, az], [bx, bz]] = [edge[i], edge[i + 1]]
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az)))
      for (let k = 0; k <= n; k++) {
        const at = [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]
        const under = over && inside(over.r, ...at) && !over.h?.some((h) => inside(h, ...at)) ? over : aprons(...at).find((d) => inside(d.r, ...at) && !d.h?.some((h) => inside(h, ...at)))
        if (under !== over) end()
        if (under) (run ??= []).push(at), (over = under)
      }
    }
    end()
  }

for (const { id, hits } of struck) assert.ok(hits, `${id} leaves something out`)

const out = {
  roads: streetList,
  kerbs,
  beside,
  ...(gutters.length ? { gutters } : {}),
  walks,
  marks: fieldDrawn ? marks.filter((m) => m.y !== aloft.paint) : marks,
  arrows,
  paving: kept(fieldDrawn ? paving.filter((p) => p.y === undefined) : paving, 'pieces of paving'),
  pools: kept(pools, 'pools'),
  ...(bare.length ? { cages: bare } : {}),
  stalls: [...lines].map(([c, p]) => ({ c, p })),
  ...(bays.length ? { bays: [{ p: bays }] } : {}),
  ...(decks.length ? { decks } : {}),
  ...(lawns ? { lawns, lots: kempt } : {}),
  barriers,
  ...(pillars.length ? { pillars } : {}),
  ...(lychgates.length ? { gateways: lychgates } : {}),
  ...(pergolas.length ? { pergolas } : {}),
  cars: [...parked, ...stood],
  ...(worn.length ? { worn: kept(worn, 'worn places') } : {}),
  ...(tracks.length ? { tracks } : {}),
  beds: kept(beds, 'beds').map(({ plants, ...bed }) => ({ ...bed, ...(!['none', 'sparse'].includes(plants) && bed.k !== 'rock' ? { p: 1 } : {}) })),
  planting: { strips: planting.strips.flat(), shrubs: [...planting.shrubs, ...bushes].flat() },
  traced: areas,
  lamps,
  poles,
  wires,
}
writeFileSync('src/content/grounds.generated.json', JSON.stringify(out) + '\n')
// The few pools beside the houses round the Village by themselves. Those houses are built for the first view, before the rest of this has arrived, and their back steps give way to a pool.
const villagePools = out.pools.map((p) => p.r).filter((r) => built.some((b) => b.first && r.some((_, i) => i % 2 === 0 && beyond(b.ring, r[i], r[i + 1]) < 12)))
writeFileSync('src/content/village-pools.generated.json', JSON.stringify(villagePools) + '\n')
console.log(`Grounds · ${out.roads.length} carriageways · ${kerbs.length} curbs · ${walks.length} sidewalks · ${marks.reduce((n, m) => n + m.p.length / 5, 0)} painted strokes · ${arrows.length} arrows · ${out.paving.length} pieces of paving · ${out.pools.length} pools, ${out.pools.filter((p) => p.g).length} caged · ${barriers.length} fences, walls and hedges · ${(parked.length + stood.length) / 5} cars that stood there · ${bays.length / 6} bays in lots`)
console.log(`Bayshore · ${overBay} pieces of road, curb, walk and paint left to its own ground`)
console.log(`Joints · ${crossings} edges of a sidewalk over a drive of concrete · ${beside.filter((n) => n >= 0).length} of ${kerbs.length} curbs beside a street`)
console.log(`Beds · ${planting.strips.length} strips along the fronts of houses, ${planting.shrubs.length} shrubs in them`)
if (areas.length) console.log(`By hand · ${areas.length} places · ${byHand.paving.length} pieces of paving, ${byHand.pools.length} pools, ${byHand.stalls.length} painted lines, ${decks.reduce((n, d) => n + d.p.length / 6, 0)} more on the roof of a parking deck · ${beds.length} beds with ${bushes.length} shrubs`)
console.log(`Set right · ${closed} old holes for a pool closed in a deck · ${drawnOut} corners of paving drawn out under a wall · ${cracks} cracks between two pieces closed · ${leant} cages drawn up to one · ${moved.length} poles moved behind the curb · ${struck.length} places cleared of misread paint and curbs · ${pillars.reduce((n, l) => n + l.p.length / 5, 0)} pillars · ${stood.length / 5} cars seen in the lots`)
console.log(`Fences · ${set.counts.gates} gates and ${set.counts.gaps} gaps where a drive or a walk passes · ${set.counts.drawnOut} ends drawn out to a house, ${set.counts.joined} to another fence · ${set.counts.cut} cut, ${set.counts.trunks} of them at a trunk, ${set.counts.dropped} stubs left out · ${set.counts.aside} set beside the walk they were read on`)
console.log(`Lines · ${lamps.reduce((n, l) => n + l.p.length / 4, 0)} street lamps · ${poles.length / 5} utility poles · ${wires.length / 7} spans`)
