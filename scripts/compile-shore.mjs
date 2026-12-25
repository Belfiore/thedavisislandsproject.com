// The shore of today's island (data/scene/shore-2026.json, read by scripts/scene/shore.py), checked and packed small for the
// 3D map: src/content/shore.generated.json, which the map holds from its first picture, because the land itself is drawn on it.
//
// The record gives the edge of the open water and how far inland of it the level ground begins. Here each place on a bank, a
// beach or a slope of rock is given the point at its top as well, straight inland of it, and where a bank turns so tightly that
// the tops would cross, or come nearer to another part of the shore, they are drawn in until they do not.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { byHand } from './by-hand.mjs'

const source = 'data/scene/shore-2026.json'
const target = 'src/content/shore.generated.json'
const kinds = ['seawall', 'riprap', 'mangrove', 'beach', 'bank', 'ramp']
const rocks = ['brown', 'gray', 'pale', 'rubble', 'cobble']
if (!existsSync(source)) {
  // Without the record the map draws today's island on the old outline, as it did.
  writeFileSync(target, 'null\n')
  console.log(`compile-shore: no ${source}`)
  process.exit(0)
}
const shore = JSON.parse(readFileSync(source, 'utf8'))
const xz = ([lon, lat]) => {
  assert.ok(lon > -82.47 && lon < -82.44 && lat > 27.9 && lat < 27.945, `${lon}, ${lat} is not on Davis Islands`)
  return [(lon + 82.458) * 98432.57, (27.922 - lat) * 110818.18]
}
const levels = new Set(['measured', 'interpreted', 'estimated'])
const vouched = (row, what) => {
  assert.ok(/^src-\d+$/.test(row.source ?? ''), `${what}: no source`)
  assert.match(row.date ?? '', /^\d{4}(-\d{2}){0,2}$/, `${what}: no date`)
  assert.ok(levels.has(row.confidence), `${what}: confidence is ${row.confidence}`)
}

// What was put right by hand since (data/scene/places/): a piece of a stretch drawn again (`shoreLines`), rock that lies by itself
// (`shoreRocks`) and beds of seagrass (`shoreWeeds`).
const hand = byHand('grounds')
const seenByHand = (row) => {
  assert.ok(row.id && row.why && row.source && /^\d{4}(-\d{2}){0,2}$/.test(row.date ?? '') && levels.has(row.confidence), `${row.id}: a shore put right by hand says from what, when, how sure and why`)
  return row
}
const apart = (a, b) => Math.hypot(...[0, 1].map((k) => xz(a)[k] - xz(b)[k]))
for (const row of (hand?.shoreLines ?? []).map(seenByHand)) {
  const k = shore.stretches.findIndex((s) => s.id === row.stretch)
  assert.ok(k >= 0, `${row.id}: no stretch ${row.stretch}`)
  const s = shore.stretches[k]
  const at = (p) => s.line.reduce((best, q, i) => (apart(p, q) < apart(p, s.line[best]) ? i : best), 0)
  // The new line takes the place of the old one from the point nearest its first to the point nearest its last, or to the end of the stretch, which its neighbor then follows.
  const [from, to] = [at(row.line[0]), row.ends ? s.line.length - 1 : at(row.line.at(-1))]
  assert.ok(to > from, `${row.id}: runs against its stretch`)
  // What the shore is made of is right or wrong for the whole of a stretch, and what was read of the old kind goes with it.
  if (row.kind) {
    assert.ok(kinds.includes(row.kind) && row.crest > 0 && from === 0 && to === s.line.length - 1, `${row.id}: another kind of shore is given with its height, for a whole stretch`)
    for (const field of ['width', 'sand', 'berm', 'top', 'rock']) delete s[field]
    Object.assign(s, { kind: row.kind, crest: row.crest })
  }
  const like = row.line.map((p, i) => (i ? (i === row.line.length - 1 ? to : at(p)) : from))
  const put = (list, fresh) => list && [...list.slice(0, from), ...fresh, ...list.slice(to + 1)]
  if (row.top) s.top ??= s.line.map(() => null)
  s.width = put(s.width, like.map((i, n) => row.width?.[n] ?? s.width?.[i]))
  s.sand = put(s.sand, like.map((i, n) => row.sand?.[n] ?? s.sand?.[i]))
  s.berm = put(s.berm, like.map((i) => s.berm?.[i]))
  s.top = put(s.top, like.map((_, n) => row.top?.[n] ?? null))
  s.line = put(s.line, row.line)
  if (row.ends) {
    const next = shore.stretches[k + 1]
    assert.ok(next && next.ring === s.ring && !next.top, `${row.id}: nothing goes on from its end`)
    // The neighbor begins at the new corner, without the places that now lie behind it.
    const keep = next.line.findIndex((q, i) => i && apart(q, row.line.at(-1)) > 1 && apart(q, next.line.at(-1)) < apart(row.line.at(-1), next.line.at(-1)))
    for (const list of ['width', 'sand', 'berm']) if (next[list]) next[list] = [next[list][0], ...next[list].slice(keep)]
    next.line = [row.line.at(-1), ...next.line.slice(keep)]
  }
}

// The stretches of each ring joined into one line: each begins where the one before it ends.
const rings = []
for (const s of shore.stretches) {
  vouched(s, s.id)
  assert.ok(kinds.includes(s.kind), `${s.id}: no such shore as ${s.kind}`)
  assert.ok(!s.rock || rocks.includes(s.rock), `${s.id}: no such rock as ${s.rock}`)
  for (const list of [s.width, s.sand, s.berm, s.top]) assert.ok(!list || list.length === s.line.length, `${s.id}: a reading for each place of its line`)
  const ring = (rings[s.ring] ??= { points: [], stretches: [] })
  const line = s.line.map(xz)
  const last = ring.end
  assert.ok(!last || Math.hypot(last[0] - line[0][0], last[1] - line[0][1]) < 0.03, `${s.id}: does not begin where the last stretch ends`)
  ring.stretches.push({ ...s, at: ring.points.length, count: line.length })
  ring.points.push(...line.slice(0, -1))
  ring.end = line.at(-1)
}

const inside = (x, z, ring) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i],
      [bx, bz] = ring[j]
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) hit = !hit
  }
  return hit
}
const off = (x, z, [ax, az], [bx, bz]) => {
  const dx = bx - ax,
    dz = bz - az
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(ax + dx * t - x, az + dz * t - z)
}
const dm = (v) => Math.round(v * 10)
const out = []
for (const [r, ring] of rings.entries()) {
  const { points, stretches } = ring
  const n = points.length
  assert.ok(Math.hypot(ring.end[0] - points[0][0], ring.end[1] - points[0][1]) < 0.03, `shore ${r}: not closed`)
  const area = points.reduce((sum, [x, z], i) => sum + x * points[(i + 1) % n][1] - points[(i + 1) % n][0] * z, 0) / 2
  assert.ok(area > 0, `shore ${r}: not clockwise`)
  // Straight inland at each place: between the ways of the two sides that meet there.
  const inland = points.map(([x, z], i) => {
    const [a, b] = [points[(i + n - 1) % n], points[(i + 1) % n]]
    const [u, v] = [
      [x - a[0], z - a[1]],
      [b[0] - x, b[1] - z],
    ].map(([dx, dz]) => [dx / (Math.hypot(dx, dz) || 1), dz / (Math.hypot(dx, dz) || 1)])
    const [tx, tz] = [u[0] + v[0], u[1] + v[1]]
    const long = Math.hypot(tx, tz) || 1
    return [-tz / long, tx / long]
  })
  // A ramp is one flat slab, and all of it goes up the same way.
  for (const s of stretches)
    if (s.kind === 'ramp') {
      const [a, b] = [points[s.at], points[(s.at + s.count - 1) % n]]
      const long = Math.hypot(b[0] - a[0], b[1] - a[1])
      for (let k = 0; k < s.count; k++) inland[(s.at + k) % n] = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long]
    }
  const clear = (x, z, i, reach) => {
    // Only what lies within reach along the ring or across a spit can come nearer than the place itself.
    for (let k = 0; k < n; k++) {
      const a = points[k],
        b = points[(k + 1) % n]
      if (Math.min(a[0], b[0]) - reach > x || Math.max(a[0], b[0]) + reach < x || Math.min(a[1], b[1]) - reach > z || Math.max(a[1], b[1]) + reach < z) continue
      if (off(x, z, a, b) < reach) return false
    }
    return inside(x, z, points)
  }
  out.push({
    p: points.map(([x, z]) => [Math.round(x * 100), Math.round(z * 100)]).flatMap(([x, z], i, all) => (i ? [x - all[i - 1][0], z - all[i - 1][1]] : [x, z])),
    s: stretches.map((s) => {
      const row = { k: kinds.indexOf(s.kind), a: s.at, n: s.count, h: dm(s.crest) }
      if (s.width) {
        const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1]
        const level = middle(s.width)
        // A bank of earth has no edge of its own at its top, and the width read for it leaps from place to place: the fall of it is evened.
        const calm = s.kind === 'bank' ? s.width.map((_, k) => middle(s.width.slice(Math.max(0, k - 2), k + 3))).map((_, k, all) => all.slice(Math.max(0, k - 1), k + 2)).map((near) => Math.min(6, near.reduce((sum, w) => sum + w, 0) / near.length)) : s.width
        const wide = calm.map((w, k) => {
          const i = (s.at + k) % n
          if (s.kind === 'ramp') return level
          let most = w
          for (; most > 0.7; most -= 0.4) if (clear(points[i][0] + inland[i][0] * most, points[i][1] + inland[i][1] * most, i, most * 0.86)) break
          return Math.max(0.7, most)
        })
        row.q = wide.flatMap((w, k) => {
          const i = (s.at + k) % n
          // Where the top of the bank was drawn by hand it is where it was drawn.
          if (s.top?.[k]) return xz(s.top[k]).map((v, c) => dm(v - points[i][c]))
          return [dm(inland[i][0] * w), dm(inland[i][1] * w)]
        })
      }
      if (s.sand) row.d = s.sand.map(dm)
      if (s.berm) row.b = s.berm.map(dm)
      if (s.rock) row.r = rocks.indexOf(s.rock)
      if (s.strip) row.t = dm(s.strip)
      if (s.apron) row.o = dm(s.apron)
      if (s.foot) row.f = Math.round(s.foot * 100)
      if (s.shallows) row.w = bottom(s, points)
      if (s.caps?.length) row.c = s.caps.map(([at, wide, tone]) => [at, dm(wide), tone.slice(1)])
      return row
    }),
  })
}
/**
 * What shows through the water off a stretch: the places it was read from, evenly along the stretch, each with the way out to sea,
 * and the readings as they are, a character for each distance.
 */
function bottom({ id, at, count, shallows }, points) {
  vouched(shallows, `${id}, its shallows`)
  const n = points.length
  const [sand, weed, light] = [shallows.sand, shallows.weed, shallows.light].map((all) => all.split(' '))
  const many = sand.length
  for (const list of [sand, weed, light]) assert.ok(list.length === many && list.every((row, i) => (row === '-' ? sand[i] === '-' : /^[0-9.]{10}$/.test(row))), `${id}: ten readings at each of its places, or none`)
  const line = Array.from({ length: count }, (_, k) => points[(at + k) % n])
  const run = [0]
  for (let k = 1; k < count; k++) run.push(run[k - 1] + Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]))
  const whole = run.at(-1)
  // A place so far along the stretch, or, past its ends, along the shore beyond.
  const along = (d) => {
    let k = 0
    if (d < 0 || d > whole) {
      let [i, left] = d < 0 ? [at, -d] : [at + count - 1, d - whole]
      const by = d < 0 ? n - 1 : 1
      for (;;) {
        const [a, b] = [points[i % n], points[(i + by) % n]]
        const long = Math.hypot(b[0] - a[0], b[1] - a[1])
        if (long >= left) return [a[0] + ((b[0] - a[0]) * left) / long, a[1] + ((b[1] - a[1]) * left) / long]
        left -= long
        i = (i + by) % n
      }
    }
    while (k + 2 < count && run[k + 1] < d) k++
    const t = (d - run[k]) / (run[k + 1] - run[k])
    return [line[k][0] + (line[k + 1][0] - line[k][0]) * t, line[k][1] + (line[k + 1][1] - line[k][1]) * t]
  }
  const places = Array.from({ length: many }, (_, i) => {
    const d = (whole * i) / (many - 1)
    const [p, a, b] = [along(d), along(d - 6), along(d + 6)]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [dm(p[0]), dm(p[1]), Math.round((100 * (b[1] - a[1])) / long), Math.round((-100 * (b[0] - a[0])) / long)]
  })
  // Each part by itself, from the first place where something shows to the last before nothing does.
  const parts = []
  for (let i = 0; i < many; i++) {
    if (sand[i] === '-') continue
    if (!i || sand[i - 1] === '-') parts.push([])
    parts.at(-1).push(i)
  }
  return {
    c: shallows.tone.slice(1),
    r: parts.filter((part) => part.length > 1).map((part) => ({
      p: part.flatMap((k, i) => (i ? [places[k][0] - places[k - 1][0], places[k][1] - places[k - 1][1], places[k][2], places[k][3]] : places[k])),
      s: part.map((k) => sand[k]).join(''),
      w: part.map((k) => weed[k]).join(''),
      l: part.map((k) => light[k]).join(''),
    })),
  }
}
// Where a hand found a wall in what was read as mangroves, the clumps in the water before it were the leaves of the trees behind it.
const walled = new Set((hand?.shoreLines ?? []).filter((row) => row.kind && row.kind !== 'mangrove').map((row) => row.stretch))
const thicket = shore.thicket.filter((clump) => {
  const [x, z] = xz(clump)
  let [best, id] = [Infinity, '']
  if (walled.size)
    for (const s of shore.stretches) {
      const line = s.line.map(xz)
      for (let i = 1; i < line.length; i++) {
        const d = off(x, z, line[i - 1], line[i])
        if (d < best) [best, id] = [d, s.id]
      }
    }
  return !walled.has(id)
})
const flat = (points) => points.map(xz).flatMap(([x, z]) => [dm(x), dm(z)])
const known = (rows, what) =>
  (rows ?? []).map((row, i) => {
    vouched(row, `${what} ${i + 1}`)
    return row
  })
// A band of bare ground read as one sheet, that a second look has in pieces with grass and shrubs between them: `of` is a place in the sheet.
const broken = (hand?.shoreWashed ?? []).map(seenByHand)
for (const by of broken) assert.ok(by.rings.length && shore.washed.some((row) => inside(...xz(by.of), row.ring.map(xz))), `${by.id} lies on ground that was read as washed`)
const packed = {
  rings: out,
  // Bare ground whose edge is lost in the grass, and the floor under the mangroves at the head of a canal: the outline and the color.
  washed: [...known(shore.washed, 'washed ground').filter((row) => !broken.some((by) => inside(...xz(by.of), row.ring.map(xz)))), ...known(shore.mud, 'mud'), ...broken].flatMap((row) => (row.rings ?? [row.ring]).map((r) => ({ p: flat(r), c: row.tone.slice(1) }))),
  // Lawn mown up to the wall, where no low shrub stands.
  mown: known(shore.mown, 'mown lawn').map((row) => flat(row.ring)),
  // The cap of a wall that goes on over land.
  ledges: known(shore.ledges, 'ledge').map((row) => ({ p: flat(row.line), w: dm(row.width) })),
  // Places in what is no paving, and what is paved there: its outline, its color and what it is made of.
  unpaved: known(shore.unpaved, 'unpaved').flatMap((row) => flat(row.at)),
  poured: known(shore.poured, 'poured').map((row) => ({ p: flat(row.ring), c: row.tone.slice(1), s: row.made })),
  rocks: [...known(shore.rocks, 'rocks'), ...(hand?.shoreRocks ?? []).map(seenByHand)].map((row) => ({ p: flat(row.ring), h: dm(row.height), r: rocks.indexOf(row.rock) })),
  // Seagrass on the bottom off the shore, by the outline of each bed.
  meadows: (hand?.shoreWeeds ?? []).map(seenByHand).map((row) => flat(row.ring)),
  // A drain by its line and its width, a fence by its line and its height, and a slab behind the strip by where on the shore it begins and ends.
  pipes: known(shore.pipes, 'pipe').map((row) => ({ p: flat(row.line), w: dm(row.width) })),
  fences: known(shore.fences, 'fence').map((row) => ({ p: flat(row.line), h: dm(row.height) })),
  pads: known(shore.pads, 'pad').map((row) => flat(row.line)),
  slabs: known(shore.slabs, 'slab').map((row) => ({ p: flat(row.ring), j: row.joints })),
  // The beach grass: where each clump stands, how far it spreads and how high.
  oats: known(shore.oats, 'beach grass').flatMap((row) => row.clumps.flatMap(([lon, lat, wide, high]) => [...xz([lon, lat]).map(dm), dm(wide), dm(high)])),
  // Each clump by its way from the one before it: x, z and height.
  thicket: thicket.map(([lon, lat, high]) => [...xz([lon, lat]).map(dm), dm(high)]).flatMap(([x, z, h], i, all) => (i ? [x - all[i - 1][0], z - all[i - 1][1], h] : [x, z, h])),
}
writeFileSync(target, JSON.stringify(packed) + '\n')
const long = (s) => s.line.reduce((sum, p, i) => (i ? sum + Math.hypot(...[0, 1].map((k) => xz(p)[k] - xz(s.line[i - 1])[k])) : 0), 0)
const by = {}
for (const s of shore.stretches) by[s.kind] = (by[s.kind] ?? 0) + long(s)
console.log(`Shore · ${out.map((r) => r.p.length / 2).join(' and ')} places · ${Object.entries(by).map(([k, m]) => `${Math.round(m)} m ${k}`).join(' · ')} · ${thicket.length} clumps of thicket`)
