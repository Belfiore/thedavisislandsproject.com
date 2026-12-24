// The bridges, the canal crossings and the Bayshore landing. Reads data/scene/bridges-2026.json and, where it is
// there, data/scene/landing-2026.json, checks them, and writes the ignored public/bridges.json that the atlas
// fetches after its first picture. Everything in it is in the scene's own metres: x east, y up, z south.
//
// Two changes of height are made here and nowhere else:
//
//   - The scene's water lies at y = -0.9 and stands for NAVD88 zero, so a height h is drawn at y = h - 0.9.
//   - The scene draws the island flat, its streets at y = 0.63. A bridge that comes down on the island is let
//     down (or up) to that along its approach, so its measured deck is untouched and its foot meets the street.
//     The two canal bridges stand between two such feet and are moved whole.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'

const source = 'data/scene/bridges-2026.json',
  shore = 'data/scene/landing-2026.json',
  out = 'public/bridges.json'
if (!existsSync(source)) {
  console.log('compile-bridges: no ' + source + ', nothing written')
  process.exit(0)
}
const found = JSON.parse(readFileSync(source, 'utf8'))
const landing = existsSync(shore) ? JSON.parse(readFileSync(shore, 'utf8')) : null
const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8'))
const levels = ['measured', 'interpreted', 'estimated']
const water = -0.9,
  street = 0.63
const r2 = (n) => Math.round(n * 100) / 100
const at = ([lon, lat], what = 'a point') => {
  assert.ok(lon > -82.48 && lon < -82.43 && lat > 27.9 && lat < 27.95, `${what}: not a [longitude, latitude] near the bridges`)
  return [r2((lon + 82.458) * 98432.57), r2((27.922 - lat) * 110818.18)]
}
const up = (navd88) => r2(navd88 + water)
const flat = (line, what) => line.flatMap((p) => at(p, what))
const known = (row, what) => {
  assert.ok(row.source && found.sources[row.source], `${what}: no source`)
  assert.ok(levels.includes(row.confidence), `${what}: no confidence`)
}
const between = (xs, ys, x) => {
  if (x <= xs[0]) return ys[0]
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + ((ys[i] - ys[i - 1]) * (x - xs[i - 1])) / (xs[i] - xs[i - 1] || 1)
  return ys.at(-1)
}
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))

/** Which ends of a bridge come down on the island. */
const feet = { 'bridge-south': [false, true], 'bridge-south-ramp-hospital': [false, true], 'bridge-north': [true, false], 'bridge-davis-canal': [true, true], 'bridge-riviera-canal': [true, true] }
const canals = new Set(['bridge-davis-canal', 'bridge-riviera-canal'])

const decks = found.bridges.map((b) => {
  known(b, b.id)
  const rows = b.stations.map((s) => {
    known(s, `${b.id} at ${s.s}`)
    const [x, z] = at(s.at, b.id)
    const turn = (s.bearing * Math.PI) / 180
    return { s: s.s, x, z, h: s.height_navd88 + water, rx: Math.cos(turn), rz: Math.sin(turn), offsets: s.offsets, gutters: s.gutters_navd88.map((v) => v + water), deck: s.on === 'deck', beside: s.beside_navd88 ?? null }
  })
  const [first, last] = [rows[0].s, rows.at(-1).s]
  const [a, z] = feet[b.id] ?? [false, false]
  const [atStart, atEnd] = [a ? street - rows[0].h : 0, z ? street - rows.at(-1).h : 0]
  /** How far the measured height is moved at a place along the bridge, to meet the flat island. */
  const shift = canals.has(b.id) ? (s) => between([first, last], [atStart, atEnd], s) : (s) => between([first, b.deck.from, b.deck.to, last], [atStart, 0, 0, atEnd], s)
  const nearest = ([x, z]) => rows.reduce((m, r) => ((r.x - x) ** 2 + (r.z - z) ** 2 < (m.x - x) ** 2 + (m.z - z) ** 2 ? r : m), rows[0])
  const over = (p) => shift(nearest(p).s)
  const ashore = (s) => (canals.has(b.id) ? true : s < b.deck.from ? !!a : s > b.deck.to ? !!z : false)
  const depths = b.deck.depths ?? [{ from: -Infinity, to: Infinity, depth: b.deck.depth }]
  const piers = [...b.abutments.map((p) => ({ ...p, end: true })), ...b.piers].map((p) => {
    known(p, p.id)
    return { id: p.id, s: r2(p.s), line: flat(p.line, p.id), deck: r2(p.deck_navd88 + water + shift(p.s)), kind: p.end ? 'abutment' : (p.support ?? 'cap'), sure: p.confidence }
  })
  const lifted = (line, tops) => line.flatMap((p, i) => { const [x, z] = at(p); return [x, r2(tops[i] + water + over([x, z])), z] })
  return {
    id: b.id,
    name: b.name,
    kind: b.kind,
    way: b.oneway ?? null,
    crosses: b.crosses,
    joins: b.joins ?? null,
    from: b.deck.from,
    to: b.deck.to,
    surface: b.deck.surface,
    color: b.deck.color,
    kerb: { left: b.kerb?.left ?? 0.2, right: b.kerb?.right ?? 0.2 },
    // One row a station: how far along; where the middle line is and how high the road is on it; the way to the right
    // of travel; the left edge, left kerb, right kerb and right edge in metres across; the road's height at the two
    // kerbs; how deep the structure is there (0 where the road lies on the ground); and the height of the ground
    // beside it on the left and on the right, null where it is not known or is the scene's own flat island.
    rows: rows.map((r) => {
      const c = shift(r.s)
      const deep = r.deck ? (depths.find((d) => r.s >= d.from && r.s <= d.to)?.depth ?? b.deck.depth) : 0
      const land = (h) => (h == null || h === 0 || ashore(r.s) ? null : up(h))
      return [r2(r.s), r.x, r2(r.h + c), r.z, Math.round(r.rx * 1e4) / 1e4, Math.round(r.rz * 1e4) / 1e4, ...r.offsets.map(r2), r2(r.gutters[0] + c), r2(r.gutters[1] + c), deep, land(r.beside?.[0]), land(r.beside?.[1])]
    }),
    walks: b.walks.map((w, i) => {
      known(w, `${b.id} walk ${i}`)
      // A walk stands its own step over the road beside the kerb.
      const tops = w.navd88 ?? w.inner.map((p) => { const r = nearest(at(p)); return r.gutters[w.side === 'left' ? 0 : 1] - water + w.over_road })
      return { side: w.side, width: w.width, inner: lifted(w.inner, tops), ...(w.outer ? { outer: lifted(w.outer, tops) } : {}) }
    }),
    rails: b.rail.map((r) => {
      known(r, r.id)
      return { id: r.id, kind: r.kind, side: r.side, width: r.width, height: r.height, solid: r.solid ?? r.height, posts: r.posts ?? null, color: r.color, top: lifted(r.line, r.top_navd88) }
    }),
    joints: b.joints.map((j) => flat(j.line)),
    lines: b.lanes.lines.map((l) => ({ kind: l.kind, color: l.color, width: l.width, double: l.double ?? null, dash: l.dash ?? null, line: flat(l.line, l.id) })),
    crossings: (b.crossings ?? []).map((c) => ({ line: flat(c.line, c.id), width: c.width })),
    island: b.island ? { ring: flat(b.island.ring), height: b.island.height } : null,
    piers,
    supports: b.supports ?? {},
    lamps: b.lamps.map((l) => {
      known(l, l.id)
      const p = at(l.at, l.id)
      return { id: l.id, at: p, base: r2(l.base_navd88 + water + (l.s != null ? shift(l.s) : over(p))), height: l.height ?? 9.2, head: l.head ? at(l.head) : null, sure: l.confidence }
    }),
    signs: (b.signs ?? []).map((s) => {
      const line = s.line.map((p) => at(p, s.id))
      const c = over(line[0])
      return { id: s.id, kind: s.kind, line: line.flat(), road: r2(nearest(line[0]).h + c), under: s.under ?? 5.5, top: s.top ?? 7 }
    }),
    cushions: (b.cushions ?? []).map((c) => ({ line: flat(c.line), width: c.width, height: c.height })),
    clearance: { highest: r2(b.clearance.highest_m), ...(b.clearance.channel ? { channel: b.clearance.channel.clear_m, code: b.clearance.channel.city_code_ft } : {}) },
  }
})
const deck = (id) => decks.find((d) => d.id === id)
assert.equal(new Set(decks.map((d) => d.id)).size, decks.length, 'Two bridges share an id')
for (const d of decks) {
  assert.ok(d.rows.length > 3, `${d.id}: too short`)
  for (let i = 1; i < d.rows.length; i++) assert.ok(Math.abs(d.rows[i][2] - d.rows[i - 1][2]) < 0.6, `${d.id}: the road jumps at ${d.rows[i][0]} m`)
}

const footways = found.footways.map((f) => {
  known(f, f.id)
  const heights = f.navd88 ?? f.ground_navd88
  const step = (ring, h) => ring.flatMap((p) => { const [x, z] = at(p); return [x, up(h), z] })
  return {
    id: f.id,
    name: f.name,
    kind: f.kind,
    width: f.width,
    wall: f.wall ?? null,
    line: f.line.flatMap((p, i) => { const [x, z] = at(p, f.id); return [x, up(heights[i]), z] }),
    ...(f.roof_navd88 ? { roof: f.roof_navd88.map(up) } : {}),
    stairs: (f.stairs ?? []).map((s) => ({ flights: s.flights.map((l) => ({ ring: flat(l.ring), top: up(l.top_navd88), bottom: up(l.bottom_navd88), steps: l.steps })), landing: step(s.landing.ring, s.landing.navd88) })),
  }
})

// ---------------------------------------------------------------- Bayshore
const bay = found.bayshore
for (const [name, rows] of Object.entries(bay)) rows.forEach((r) => name === 'carriageways' || known(r, `${name} ${r.id}`))
const tall = (line, navd88) => line.flatMap((p, i) => { const [x, z] = at(p); return [x, up(Array.isArray(navd88) ? navd88[i] : navd88), z] })
/** Leaves only high up over the middle of a street, with nothing under them: the arm and the wires of a signal, which the lidar can not tell from a small crown. */
const streets = (landing?.paved ?? []).filter((p) => p.kind === 'street').map((p) => p.ring.map((q) => at(q)))
function hangs(t) {
  if (t.named || t.base < 0.45 * t.height) return false
  const [x, z] = at(t.at)
  return streets.some((ring) => {
    let inside = false
    ring.forEach(([ax, az], i) => {
      const [bx, bz] = ring[(i + 1) % ring.length]
      if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside
    })
    return inside
  })
}
const bayshore = {
  carriageways: bay.carriageways.map((c) => ({
    id: c.id,
    way: c.oneway,
    lanes: c.lanes,
    surface: c.surface,
    // As the rows of a bridge, without the structure: along, x, y, z, right x, right z, left edge, right edge, heights
    // of the two gutters, and 1 where a side is open (a junction, a driveway) and has no kerb.
    rows: c.stations.map((s) => {
      known(s, c.id)
      const [x, z] = at(s.at)
      const turn = (s.bearing * Math.PI) / 180
      return [r2(s.s), x, up(s.height_navd88), z, Math.round(Math.cos(turn) * 1e4) / 1e4, Math.round(Math.sin(turn) * 1e4) / 1e4, ...s.offsets.map(r2), ...s.gutters_navd88.map(up), s.open[0] ? 1 : 0, s.open[1] ? 1 : 0]
    }),
  })),
  kerbs: bay.kerbs.map((k) => ({ side: k.side, height: k.height, line: tall(k.line, k.navd88) })),
  lines: bay.lines.map((l) => ({ kind: l.kind, color: l.color, width: l.width, double: l.double ?? null, dash: l.dash ?? null, line: flat(l.line, l.id) })),
  crossings: bay.crossings.map((c) => ({ line: flat(c.line), width: c.width })),
  median: bay.median.map((m) => ({ kind: m.kind, height: m.height, y: up(m.navd88), ring: flat(m.ring) })),
  narrow: bay.narrow.map((m) => ({ width: m.width, height: m.height, line: tall(m.line, m.navd88) })),
  planting: bay.planting.map((p) => ({ kind: p.kind, width: p.width, height: p.height, color: p.color, line: flat(p.line) })),
  marks: bay.marks.map((m) => ({ kind: m.kind, way: m.way ?? null, text: m.text ?? null, color: m.color, at: at(m.at), bearing: m.bearing, length: m.length })),
  islands: bay.islands.map((i) => ({ kind: i.kind, height: i.height, ring: flat(i.ring) })),
  mouths: bay.streets.map((s) => ({ name: s.name, surface: s.surface, y: up(s.navd88), line: flat(s.mouth) })),
  walks: bay.walk.map((w) => ({ width: w.width, color: w.color, outer: tall(w.line, w.navd88), inner: tall(w.inner, w.navd88) })),
  platforms: bay.platforms.map((p) => ({ y: up(p.navd88), ring: flat(p.ring) })),
  balustrade: bay.balustrade.map((b) => ({ kind: b.kind, height: b.height, width: b.width, color: b.color ?? '#dcd5c6', balusters: b.balusters ?? null, panel: b.panel ?? null, post: b.post ?? null, foot: tall(b.line, b.foot_navd88) })),
  furniture: bay.furniture.map((f) => ({ kind: f.kind, bearing: f.bearing ?? null, ...(f.at ? { at: at(f.at) } : { line: flat(f.line) }), length: f.length ?? null, width: f.width ?? null })),
  signals: bay.signals.map((s) => ({ kind: s.kind, at: at(s.at), base: up(s.base_navd88), height: s.height, line: s.line ? flat(s.line) : null })),
  lamps: bay.lamps.map((l) => ({ id: l.id, at: at(l.at), base: up(l.base_navd88), height: l.height ?? 9, head: l.head ? at(l.head) : null, wood: /wood|WD/i.test(l.pole ?? ''), sure: l.confidence })),
  // A building the outlines still have and the lidar of 2025 finds bare ground under is gone.
  massing: bay.massing.filter((m) => !landing?.cleared?.some((c) => c.id === m.id)).map((m) => ({ id: m.id, base: up(m.ground_navd88), color: m.color, blocks: m.blocks.map((b) => ({ ring: flat(b.ring), top: b.top, ...(b.color && b.color !== m.color ? { color: b.color } : {}) })) })),
  trees: bay.trees.filter((t) => !hangs(t)).map((t) => ({ at: at(t.at), base: up(t.ground_navd88), height: t.height, radius: t.radius, leaves: t.base, kind: t.kind })),
}
assert.ok(!JSON.stringify(found).match(/owner|folio/i), 'No owner or folio belongs in the bridge file')

// ---------------------------------------------------------------- the way across, for what moves
//
// The atlas's own streets stop out over the water. These carry them on: each stretch is a carriageway driven one way
// from its first point to its last, with the height of the road at every point. A name with a comma in it is a point
// of public/atlas.json, as src/atlas/life/roads.ts writes its junctions; any other is a place on the far side.
const main = (id, from, to, offset = () => 0, step = 5) => {
  const rows = deck(id).rows
  const back = to < from
  const [lo, hi] = back ? [to, from] : [from, to]
  const pts = []
  for (let s = lo; ; s += step) {
    const m = Math.min(s, hi)
    const i = Math.max(1, rows.findIndex((r) => r[0] >= m))
    const [a, b] = [rows[i - 1], rows[i] ?? rows.at(-1)]
    const t = Math.min(1, Math.max(0, (m - a[0]) / (b[0] - a[0] || 1)))
    const mix = (k) => a[k] + (b[k] - a[k]) * t
    const d = offset(m)
    pts.push([r2(mix(1) + mix(4) * d), r2(mix(2)), r2(mix(3) + mix(5) * d)])
    if (m >= hi) break
  }
  return back ? pts.reverse() : pts
}
const along = (rows, from, to) => rows.filter((r) => r[0] >= from && r[0] <= to).map((r) => [r[1], r[2], r[3]])
const junctions = new Map()
for (const l of atlas.lines) for (const p of l.p) junctions.set(p.map((n) => n.toFixed(7)).join(','), at2(p))
function at2([lon, lat]) {
  return [(lon + 82.458) * 98432.57, (27.922 - lat) * 110818.18]
}
const endOf = (way, last) => {
  const p = atlas.lines.find((l) => l.id === way).p
  return (last ? p.at(-1) : p[0]).map((n) => n.toFixed(7)).join(',')
}
const [north, south] = bayshore.carriageways.map((c) => c.rows)
const offsetOn = (id, p) => {
  const r = deck(id).rows.reduce((m, q) => (Math.hypot(q[1] - p[0], q[3] - p[2]) < Math.hypot(m[1] - p[0], m[3] - p[2]) ? q : m))
  return { s: r[0], d: (p[0] - r[1]) * r[4] + (p[2] - r[3]) * r[5] }
}
const rampIn = deck('bridge-south-ramp-bayshore').rows,
  rampOut = deck('bridge-north-ramp-bayshore').rows,
  toHospital = deck('bridge-south-ramp-hospital').rows
const joined = offsetOn('bridge-south', [rampIn.at(-1)[1], 0, rampIn.at(-1)[3]]),
  parted = offsetOn('bridge-south', [toHospital[0][1], 0, toHospital[0][3]]),
  forked = offsetOn('bridge-north', [rampOut[0][1], 0, rampOut[0][3]])
const island = { south: endOf(106945323, true), north: endOf(545294721, true) }
const islandAt = (key) => deck('bridge-south') && junctions.get(key)
const sOf = (id, key) => offsetOn(id, [islandAt(key)[0], 0, islandAt(key)[1]]).s
// The nearest point of the island's own streets to where the hospital ramp comes down.
const ward = (() => {
  const end = toHospital.at(-1)
  const drivenKinds = new Set(['residential', 'unclassified', 'tertiary', 'service'])
  let best = [Infinity]
  for (const l of atlas.lines) if (drivenKinds.has(l.kind)) for (const p of l.p) { const [x, z] = at2(p); const d = Math.hypot(x - end[1], z - end[3]); if (d < best[0]) best = [d, p.map((n) => n.toFixed(7)).join(','), l.id] }
  return { key: best[1], off: best[0], way: best[2] }
})()
const nearRow = (rows, x, z) => rows.reduce((m, r) => (Math.hypot(r[1] - x, r[3] - z) < Math.hypot(m[1] - x, m[3] - z) ? r : m))
const leave = nearRow(north, rampIn[0][1], rampIn[0][3])[0],
  join = nearRow(north, rampOut.at(-1)[1], rampOut.at(-1)[3])[0]
const merge = Math.min(joined.s + 62, 312),
  part = parted.s - 45
const roads = [
  { id: 'hyde-park', from: 'hyde-park', to: 'merge', deck: 'bridge-south', kind: 'tertiary', line: main('bridge-south', deck('bridge-south').rows[0][0], merge) },
  { id: 'on-ramp', from: 'leave', to: 'merge', deck: 'bridge-south-ramp-bayshore', kind: 'unclassified', line: [...rampIn.map((r) => [r[1], r[2], r[3]]), ...main('bridge-south', joined.s + 4, merge, (s) => joined.d * (1 - ease((s - joined.s) / (merge - joined.s))))] },
  { id: 'south-bridge', from: 'merge', to: 'part', deck: 'bridge-south', kind: 'tertiary', line: main('bridge-south', merge, part) },
  { id: 'south-landing', from: 'part', to: island.south, deck: 'bridge-south', kind: 'tertiary', line: main('bridge-south', part, sOf('bridge-south', island.south)) },
  { id: 'hospital-ramp', from: 'part', to: ward.key, deck: 'bridge-south-ramp-hospital', kind: 'unclassified', line: [...main('bridge-south', part, parted.s - 4, (s) => parted.d * ease((s - part) / (parted.s - part))), ...toHospital.map((r) => [r[1], r[2], r[3]])] },
  { id: 'north-bridge', from: island.north, to: 'plant', deck: 'bridge-north', kind: 'tertiary', line: main('bridge-north', sOf('bridge-north', island.north), deck('bridge-north').rows.at(-1)[0]) },
  { id: 'off-ramp', from: island.north, to: 'join', deck: 'bridge-north-ramp-bayshore', kind: 'unclassified', line: [...main('bridge-north', sOf('bridge-north', island.north), forked.s - 4, (s) => forked.d * ease((s - sOf('bridge-north', island.north)) / (forked.s - sOf('bridge-north', island.north)))), ...rampOut.map((r) => [r[1], r[2], r[3]])] },
  { id: 'boulevard-in', from: 'south-west', to: 'leave', kind: 'tertiary', line: along(north, 0, leave) },
  { id: 'boulevard-between', from: 'leave', to: 'join', kind: 'tertiary', line: along(north, leave, join) },
  { id: 'boulevard-out', from: 'join', to: 'downtown', kind: 'tertiary', line: along(north, join, Infinity) },
  { id: 'boulevard-back', from: 'downtown-back', to: 'south-west-back', kind: 'tertiary', line: along(south, 0, Infinity) },
]
/** The ends of the far side, where what drives comes in to the picture and leaves it. */
const gates = { on: ['hyde-park', 'south-west', 'downtown-back'], off: ['plant', 'downtown', 'south-west-back'] }
for (const r of roads) {
  assert.ok(r.line.length > 1, `${r.id}: no line`)
  for (let i = 1; i < r.line.length; i++) assert.ok(Math.hypot(r.line[i][0] - r.line[i - 1][0], r.line[i][2] - r.line[i - 1][2]) < 24, `${r.id}: a gap of more than 24 m at ${r.line[i]}`)
}

// On foot and by bicycle: the bay walk and the ways up to the north bridge. Both ways along each.
const path = (flatLine) => { const out = []; for (let i = 0; i < flatLine.length; i += 3) out.push(flatLine.slice(i, i + 3)); return out }
const middle = (w) => path(w.inner).map((p, i) => { const q = w.outer ? path(w.outer)[i] : p; return [r2((p[0] + q[0]) / 2), p[1], r2((p[2] + q[2]) / 2)] })
const [walkWest, walkMid, walkEast] = bayshore.walks.map(middle)
const under = path(footways.find((f) => f.id === 'walk-under-flyover').line)
const [leftWalk] = deck('bridge-north').walks.filter((w) => w.side === 'left').map(middle)
const rampWalk = deck('bridge-north-ramp-bayshore').walks.filter((w) => w.side === 'right').map((w) => (w.outer ? middle(w) : path(w.inner).map((p) => p)))[0]
const footAt = (way, last) => ({ key: endOf(way, last), at: junctions.get(endOf(way, last)) })
const upTo = (line, p) => { let k = 0; line.forEach((q, i) => { if (Math.hypot(q[0] - p[0], q[2] - p[1]) < Math.hypot(line[k][0] - p[0], line[k][2] - p[1])) k = i }); return k }
/** A junction of the island's paths, at the height of the walk that sets out from it. */
const stood = (p, line) => [r2(p[0]), line[upTo(line, p)][1], r2(p[1])]
const west = footAt(545294719, false),
  east = [footAt(1308297788, false), footAt(1308297788, true)].reduce((a, b) => (a.at[0] > b.at[0] ? a : b))
const walks = [
  { id: 'bay-walk-west', from: 'walk-south-west', to: 'ramp-crossing', line: [...walkWest, ...walkMid.slice(0, 1)] },
  { id: 'bay-walk-middle', from: 'ramp-crossing', to: 'under-flyover', line: walkMid },
  { id: 'bay-walk-landing', from: 'under-flyover', to: 'ramp-foot', line: [walkMid.at(-1), ...rampWalk.slice(-1)] },
  { id: 'bay-walk-east', from: 'ramp-foot', to: 'walk-downtown', line: [rampWalk.at(-1), ...walkEast] },
  { id: 'bridge-walk-west', from: west.key, to: 'under-flyover', line: [stood(west.at, leftWalk), ...leftWalk.slice(upTo(leftWalk, west.at) + 1, upTo(leftWalk, [under[0][0], under[0][2]])), ...under, walkMid.at(-1)] },
  { id: 'bridge-walk-east', from: east.key, to: 'ramp-foot', line: [stood(east.at, rampWalk), ...rampWalk.slice(upTo(rampWalk, east.at))] },
]
for (const w of walks) for (let i = 1; i < w.line.length; i++) assert.ok(Math.hypot(w.line[i][0] - w.line[i - 1][0], w.line[i][2] - w.line[i - 1][2]) < 80, `${w.id}: a gap at ${w.line[i]}`)

/** The atlas's streets that lie on a deck or its approach, and the paths beside them: what goes along one is drawn at the deck's height. */
const lifts = {}
for (const l of atlas.lines) {
  if (l.kind === 'pier' || l.kind === 'taxiway') continue
  const p = l.p.map(at2)
  if (p.length < 2) continue
  const afoot = ['footway', 'cycleway', 'path'].includes(l.kind)
  for (const d of decks) {
    let on = 0,
      whole = 0
    for (let i = 1; i < p.length; i++) {
      const len = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])
      const m = [(p[i][0] + p[i - 1][0]) / 2, (p[i][1] + p[i - 1][1]) / 2]
      const r = nearRow(d.rows, ...m)
      const cross = Math.abs((m[0] - r[1]) * r[4] + (m[1] - r[3]) * r[5]),
        ahead = Math.abs((m[0] - r[1]) * -r[5] * -1 + (m[1] - r[3]) * -r[4])
      const turned = Math.abs(((p[i][0] - p[i - 1][0]) * r[4] + (p[i][1] - p[i - 1][1]) * r[5]) / (len || 1))
      whole += len
      if (cross < (afoot ? 12 : 4) && ahead < 6 && turned < 0.35) on += len
    }
    if (on > whole * 0.5) lifts[l.id] = d.id
  }
}
/** The atlas's own lines these take the place of: the stubs that end over the water. */
const instead = [106945323, 23981484, 27495536, 545294719, 1308297788]

/** Where a small boat goes under: the middle of the span, the way through it, half its width and the underside. */
const passages = ['bridge-south', 'bridge-north'].map((id) => {
  const c = found.bridges.find((b) => b.id === id).clearance.channel
  const d = deck(id)
  const mid = d.rows.reduce((m, r) => (Math.abs(r[0] - (c.from + c.to) / 2) < Math.abs(m[0] - (c.from + c.to) / 2) ? r : m))
  return { id, at: [mid[1], mid[3]], through: [mid[4], mid[5]], half: r2((c.to - c.from) / 2), clear: up(c.clear_m[0] + found.bridges[0].clearance.mean_high_water_navd88) }
})

writeFileSync(out, JSON.stringify({ built: found.built, counts: found.counts, decks, footways, bayshore, roads, gates, walks, lifts, instead, passages, landing: landing ? shape(landing) : null }) + '\n')
/** The ground of the landing, as scripts/scene/landing.py measured it. */
function shape(l) {
  const { west, north, size, across, down } = l.ground
  assert.equal(l.ground.navd88.length, across * down, 'The ground of the landing is not a whole grid')
  const [x0, z0] = at([west, north])
  return {
    region: l.region.map((r) => flat(r)),
    mainland: l.mainland.map((r) => flat2(r)),
    ground: { west: x0, north: z0, size, across, down, y: l.ground.navd88.map((h) => (h == null ? null : up(h / 10))), tones: l.ground.tones },
    paved: l.paved.map((p) => ({ surface: p.surface, color: p.color, ring: flat(p.ring), ...(p.holes?.length ? { holes: p.holes.map((h) => flat(h)) } : {}) })),
    ledges: (l.ledge ?? []).map((p) => ({ y: up(p.navd88), ring: flat(p.ring) })),
    // White paint off the boulevard: the stalls of the parking court, and the crossings at the corner by the bridge.
    paint: (l.paint ?? []).map((p) => (known(p, p.what), { kind: 'edge', color: 'white', width: p.width, double: null, dash: null, line: flat(p.line) })),
    crossings: (l.crossings ?? []).map((p) => (known(p, p.what), { line: flat(p.line), width: p.width })),
  }
}
function flat2(ring) {
  return ring.flatMap((p) => at2(p).map(r2))
}
console.log(`compile-bridges: ${decks.length} decks, ${roads.length} stretches of road and ${walks.length} of walk across, ${bayshore.massing.length} buildings behind Bayshore, the hospital ramp ends ${ward.off.toFixed(1)} m from way ${ward.way}, ${Object.keys(lifts).length} island ways lifted${landing ? '' : ', no ground for the landing yet'}`)
