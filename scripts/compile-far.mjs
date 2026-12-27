// The far shores round the island as they look from the air (data/scene/far-2026.json, which scripts/scene/far.py writes).
// Checks it, and packs it into the ignored public/far.json that the 3D atlas fetches with the port, after its first picture.
// Nothing under research/ is read or written.
//
// The packing is by column and by difference, since a run of small whole numbers is what gzip makes least of: the browser
// adds them up again (src/atlas/far-city.ts). Everything is in meters of the scene, or in halves of them.
import { readFileSync, readdirSync, writeFileSync, existsSync, rmSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { gzipSync } from 'node:zlib'

const source = 'data/scene/far-2026.json',
  target = 'public/far.json'
if (!existsSync(source)) {
  // Without it the far land is drawn plain, as it was.
  if (existsSync(target)) rmSync(target)
  console.log('compile-far: no data/scene/far-2026.json, nothing written')
  process.exit(0)
}
const text = readFileSync(source, 'utf8')
const far = JSON.parse(text)
assert.ok(text.length < 600_000, `${source} is ${Math.round(text.length / 1000)} KB: no more than 600 may be committed`)
assert.ok(!/google|streetview|folio|owner/i.test(text), 'No Google source, folio or owner may appear in the far shores')
for (const [name, by] of Object.entries(far.sources)) assert.ok(by.source && by.title && by.date && by.confidence, `${name}: needs its source, title, date and confidence`)

const LETTERS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+,-./:;<=>?@[]^_{|}'
const letter = (c) => {
  const n = LETTERS.indexOf(c)
  assert.ok(n >= 0, `no such letter as ${c}`)
  return n
}
/** How many cells a row of letters stands for, and that each is one of `many`. */
function cells(row, many) {
  let n = 0
  for (let i = 0; i < row.length; i++) {
    if (row[i] !== '~') {
      assert.ok(letter(row[i]) < many)
      n++
      continue
    }
    const end = row.indexOf('~', i + 1)
    n += parseInt(row.slice(i + 1, end), 36)
    i = end
  }
  return n
}
const sheet = (s, name) => {
  assert.ok(s.across <= 512 && s.down <= 512, `${name}: no sheet over 512 cells a side`)
  assert.equal(s.light.length, s.down)
  assert.equal(s.cast.length, s.down / 2)
  s.light.forEach((row, i) => assert.equal(cells(row, s.steps), s.across, `${name} light row ${i}`))
  s.cast.forEach((row, i) => assert.equal(cells(row, s.casts.length), s.across / 2, `${name} cast row ${i}`))
  return { ...s, light: s.light.join(''), cast: s.cast.join('') }
}
const differences = (list) => list.map((v, i) => v - (i ? list[i - 1] : 0))
const color = (c) => (assert.match(c, /^#[0-9a-f]{6}$/), c)

// The blocks: rectangles in columns, and the rest as rings.
const known = { m: 0, g: 0, s: 0, c: 0, e: 0 }
const kinds = 'gwph'
const boxes = [[], [], [], [], [], [], [], []],
  rings = []
for (const line of far.blocks) {
  const [id, how, high, tone, form, ...rest] = line.split(' ')
  assert.match(id, /^[cwr][0-9a-z]+\+?$/)
  assert.ok(how in known, `${id}: how is its height known?`)
  known[how]++
  const [tall, roof, n, kind] = [Math.round(+high * 2), letter(tone), rest.map(Number), kinds.indexOf(form[0])]
  assert.ok(tall > 3 && tall < 400 && roof < far.roofs.length && kind >= 0 && n.every(Number.isInteger), id)
  if (form[1] === 'b') [n[0], n[1], n[2], n[3], n[4], tall, roof, kind].forEach((v, k) => boxes[k].push(v))
  else {
    assert.ok(form[1] === 'r' && n.length >= 6 && n.length % 2 === 0, `${id}: a ring needs three corners`)
    rings.push([tall, roof, kind, ...n])
  }
}

// The ground: every line between two pieces once, and every piece as the lines round it, in the order they come in.
let corners = 0
for (const line of far.lines) {
  // A longer step is a tilde and two letters, or two tildes and three.
  const steps = [...line.replace(/~~[^~]{3}|~[^~]{2}/g, '0')].map(letter).length
  assert.ok(steps >= 4 && steps % 2 === 0, 'a line has whole corners, two at the least')
  corners += steps / 2
}
let next = 0
for (const face of far.ground) {
  assert.ok(face[0] in far.made && letter(face[1]) < far.tones.length && letter(face[2]) < far.tones.length, face)
  for (const run of face.slice(3).split(' ')) {
    assert.ok(run.length)
    for (let i = 0; i < run.length; i++) {
      // A tilde is the next line, and two letters one that the piece beside this had.
      if (run[i] === '~') next++
      else assert.ok(letter(run[i]) * LETTERS.length + letter(run[++i]) < next, face)
    }
  }
}
assert.equal(next, far.lines.length)
const line = (least, most) => (text) => {
  const [wide, tone, ...n] = text.split(' ').map(Number)
  assert.ok(wide >= least && wide <= most && tone < far.ribbons.length && n.length >= 4 && n.length % 2 === 0, text)
  return [wide, tone, n[0], n[1], ...n.slice(2).map((v, i) => v - n[i])]
}
const basins = far.basins.map((b) => {
  const [, how, high, x, z, long, deep, turn, bays, rows, tone] = b.match(/^([me]) ([\d.]+) (-?\d+) (-?\d+) (\d+) (\d+) (-?[\d.]+) (\d+) (\d+) (#[\da-f]{6})$/) ?? assert.fail(`basin ${b}`)
  assert.ok(how && Number(high) < 10)
  return [Math.round(Number(high) * 2), ...[x, z, long, deep, turn, bays, rows].map(Number), tone]
})
const tanks = far.tanks.map((t) => {
  const [id, how, high, tone, x, z, r] = t.split(' ')
  assert.match(id, /^[wr]\d+$/)
  assert.ok(how in known)
  return [+x, +z, +r, Math.round(+high * 2), letter(tone)]
})
const [, looks, highs] = far.trees
assert.ok(looks.length === highs.length && [...looks].every((c) => letter(c) < far.crowns.radii.length * far.greens.length * 2) && [...highs].every((c) => letter(c) < far.crowns.heights.length))

// The private docks and the boats at them. The script reads what stands over the water close to a shore, and where a boat lies at its
// dock the two are one shape to it: the dock then ran through the hull, in at the stern and out over the bow. What was traced by hand
// (`far` in data/scene/places/) takes the place of all it read there. Elsewhere such a dock is laid beside its boat, as a finger dock
// lies, and one that a boat lies across ends at the hull: which side it is on is estimated.
const folder = 'data/scene/places/'
const traced = readdirSync(folder).filter((f) => f.endsWith('.json')).sort().flatMap((f) => { const { far: own, sources } = JSON.parse(readFileSync(folder + f, 'utf8')); return own ? [{ own, sources }] : [] })
for (const { own, sources } of traced) for (const row of [...own.instead, ...own.docks, ...own.boats]) assert.ok(row.id && row.date && row.confidence && sources[row.source], `${row.id}: needs its source, date and confidence`)
const local = ([lon, lat]) => [(lon + 82.458) * 98432.57, (27.922 - lat) * 110818.18]
const holds = (ring, [x, z]) => ring.reduce((held, [ax, az], i) => { const [bx, bz] = ring[(i + 1) % ring.length]; return az > z !== bz > z && x < ax + ((bx - ax) * (z - az)) / (bz - az) ? !held : held }, false)
const instead = traced.flatMap(({ own }) => own.instead.map(({ ring }) => ring.map(local)))
/** Those lines of the script's that do not lie in a place traced by hand. `by` is how many of its numbers make a meter. */
const left = (rows, from, by) => rows.filter((row) => { const n = row.split(' ').slice(from).map((v) => Number(v) / by); return !instead.some((ring) => holds(ring, [n[0], n[1]])) })
const boats = [...left(far.boats, 0, 2), ...traced.flatMap(({ own }) => own.boats.map(({ at, long, wide, toward }) => { const [x, z] = local(at); return [x * 2, z * 2, long * 2, wide * 2, toward].map((v) => Math.round(v)).join(' ') }))]
const hulls = boats.map((b) => { const [x, z, long, wide, turn] = b.split(' ').map(Number); const t = (turn * Math.PI) / 180; return { x: x / 2, z: z / 2, long: long / 2, wide: wide / 2, u: [Math.cos(t), Math.sin(t)] } })
/** How far along a stretch from `a` to `b` it first comes within `by` meters of a hull, in shares of it, or nothing. */
const meets = ([ax, az], [bx, bz], { x, z, long, wide, u }, by = 0) => {
  for (let k = 0; k <= 60; k++) {
    const [dx, dz] = [ax + ((bx - ax) * k) / 60 - x, az + ((bz - az) * k) / 60 - z]
    if (Math.abs(dx * u[0] + dz * u[1]) < long / 2 + by && Math.abs(dz * u[0] - dx * u[1]) < wide / 2 + by) return k / 60
  }
}
let moved = 0
const beside = (row) => {
  const [wide, tone, ...n] = row.split(' ').map(Number)
  // The larger docks come from the map and not from the lidar.
  if (wide !== 1.9 || n.length !== 4) return [row]
  const [from, to] = [n.slice(0, 2), n.slice(2)]
  const hull = hulls.find((h) => meets(from, to, h, -0.2) !== undefined)
  if (!hull) return [row]
  moved++
  const run = Math.hypot(to[0] - from[0], to[1] - from[1])
  const way = [(to[0] - from[0]) / run, (to[1] - from[1]) / run]
  const side = way[0] * hull.u[0] + way[1] * hull.u[1]
  const written = (a, b) => `${wide} ${tone} ${[...a, ...b].map((v) => Math.round(v * 10) / 10).join(' ')}`
  if (Math.abs(side) > 0.77) {
    // Along the hull on the side with the more room, from a little inside the shore to three quarters of the way to the bow.
    const u = side > 0 ? hull.u : hull.u.map((v) => -v)
    const off = hull.wide / 2 + wide / 2 + 0.35
    const root = (from[0] - hull.x) * u[0] + (from[1] - hull.z) * u[1]
    const tip = Math.max(root + 4, Math.min((to[0] - hull.x) * u[0] + (to[1] - hull.z) * u[1], hull.long * 0.25))
    const lines = [1, -1].map((s) => [root - 0.8, tip].map((k) => [hull.x + u[0] * k - u[1] * off * s, hull.z + u[1] * k + u[0] * off * s]))
    const clear = lines.filter(([a, b]) => !hulls.some((h) => meets(a, b, h, wide / 2) !== undefined))
    const nearest = ([a, b]) => Math.min(...hulls.filter((h) => h !== hull).map((h) => Math.hypot((a[0] + b[0]) / 2 - h.x, (a[1] + b[1]) / 2 - h.z)))
    const best = clear.sort((p, q) => nearest(q) - nearest(p))[0]
    return best ? [written(...best)] : []
  }
  // A boat across its head: the dock ends at the hull.
  const until = Math.min(...hulls.map((h) => meets(from, to, h, 0.3) ?? 1)) * run
  return until > 1.5 ? [written(from, [from[0] + way[0] * until, from[1] + way[1] * until])] : []
}
const docks = [...left(far.docks, 2, 1).flatMap(beside), ...traced.flatMap(({ own }) => own.docks.map(({ line, width }) => `${width} 7 ${line.map(local).flat().map((v) => Math.round(v * 10) / 10).join(' ')}`))]
// The ponds. Their edges were read from the overview of a photograph in cells of eight meters, so a tree that the lidar has on the bank
// could stand well out in the water. A pond traced by hand takes the place of the script's (`ponds`, the one whose edge has the corner
// `was`). At the others the tree is what was measured the more closely, but the edge is shared with the ground beside it: there the tree
// goes to the nearest free place on the bank, no more than eight meters off, and one still farther out is left out.
const n = LETTERS.length
const steps = (text) => (text.match(/~~[^~]{3}|~[^~]{2}|[^~]/g) ?? []).map((t) => [...t.replace(/^~+/, '')].reduce((sum, c) => sum * n + letter(c), 0) - ((n ** t.replace(/^~+/, '').length) >> 1))
const lettered = (v) => {
  const size = Math.abs(v) <= n >> 1 ? 1 : Math.abs(v) <= (n * n) >> 1 ? 2 : 3
  const up = v + ((n ** size) >> 1)
  return '~'.repeat(size - 1) + Array.from({ length: size }, (_, k) => LETTERS[Math.floor(up / n ** (size - 1 - k)) % n]).join('')
}
const edges = []
for (const text of far.lines) {
  const [x, z, ...on] = steps(text)
  const from = edges.at(-1)?.[0] ?? [0, 0]
  const edge = [[from[0] + x, from[1] + z]]
  for (let i = 0; i < on.length; i += 2) edge.push([edge.at(-1)[0] + on[i], edge.at(-1)[1] + on[i + 1]])
  edges.push(edge)
}
for (const { own, sources } of traced)
  for (const pond of own.ponds ?? []) {
    assert.ok(pond.id && pond.date && pond.confidence && sources[pond.source], `${pond.id}: needs its source, date and confidence`)
    const [x, z] = local(pond.was)
    // Only a pond that lies whole in one piece of ground is a line by itself, which begins where it ends.
    const at = edges.findIndex((e) => Math.hypot(e[0][0] - x, e[0][1] - z) < 1 && Math.hypot(e.at(-1)[0] - x, e.at(-1)[1] - z) < 1)
    assert.ok(at >= 0, `${pond.id}: the script has no pond there`)
    edges[at] = [...pond.ring, pond.ring[0]].map((p) => local(p).map(Math.round))
  }
const lines = edges.map((edge, i) => edge.map(([x, z], k) => { const [a, b] = k ? edge[k - 1] : (edges[i - 1]?.[0] ?? [0, 0]); return lettered(x - a) + lettered(z - b) }).join(''))
const ponds = []
let count = 0
for (const face of far.ground) {
  const rings = face.slice(3).split(' ').map((run) => (run.match(/~|[^~]{2}/g) ?? []).flatMap((t) => (t === '~' ? edges[count++] : [...edges[count - 1 - letter(t[0]) * n - letter(t[1])]].reverse()).slice(0, -1)))
  if (face[0] === 'w') ponds.push(rings)
}
const offEdge = (ring, [x, z]) => Math.min(...ring.map(([ax, az], i) => { const [bx, bz] = ring[(i + 1) % ring.length]; const [u, v] = [bx - ax, bz - az]; const t = Math.max(0, Math.min(1, ((x - ax) * u + (z - az) * v) / (u * u + v * v || 1))); return Math.hypot(x - ax - t * u, z - az - t * v) }))
const inPond = (p) => ponds.some(([out, ...isles]) => holds(out, p) && !isles.some((r) => holds(r, p)))
const trees = []
let down = 0
for (const text of far.trees[0].split('~').filter(Boolean)) {
  down += letter(text[0])
  let x = 0
  for (const c of text.slice(1)) {
    x += letter(c)
    if (letter(c) < n - 1) trees.push({ x, down, look: far.trees[1][trees.length], high: far.trees[2][trees.length] })
  }
}
const { from } = far.crowns
const middleOf = (x, down) => [from[0] + (x + 0.5) * 2, from[1] + (down + 0.5) * 2]
const taken = new Set(trees.map((t) => `${t.x} ${t.down}`))
let [ashore, drowned] = [0, 0]
const planted = trees.filter((t) => {
  // A tree lies by chance somewhere within its cell, which is two meters across.
  const near = (p, by) => inPond(p) || ponds.some((rings) => rings.some((r) => offEdge(r, p) < by))
  if (!near(middleOf(t.x, t.down), 1)) return true
  let best
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
    const away = Math.hypot(i, j)
    if (away <= 4 && away < (best?.away ?? 9) && !taken.has(`${t.x + i} ${t.down + j}`) && !near(middleOf(t.x + i, t.down + j), 2)) best = { away, i, j }
  }
  if (!best) { drowned++; return false }
  ashore++
  t.x += best.i
  t.down += best.j
  taken.add(`${t.x} ${t.down}`)
  return true
}).sort((a, b) => a.down - b.down || a.x - b.x)
let places = ''
{
  let [row, x] = [0, 0]
  for (const [i, t] of planted.entries()) {
    if (!i || t.down !== row) {
      for (; t.down - row > n - 1; row += n - 1) places += '~' + LETTERS[n - 1]
      places += '~' + LETTERS[t.down - row]
      ;[row, x] = [t.down, 0]
    }
    for (; t.x - x >= n - 1; x += n - 1) places += LETTERS[n - 1]
    places += LETTERS[t.x - x]
    x = t.x
  }
}
const tenth = (list) => list.map((v) => Math.round(v * 10) / 10)

const out = {
  license: 'Streets, tanks and parts of the towers: OpenStreetMap contributors, ODbL. Building outlines: City of Tampa. Tones read from the aerial photographs of Hillsborough County.',
  plain: color(far.plain),
  beyond: color(far.beyond),
  wide: sheet(far.wide, 'wide'),
  coast: far.coast.map((rings) => rings.map((ring) => ring.map((v, i) => (i < 2 ? v : v - ring[i - 2])))),
  ledge: far.ledge,
  tones: far.tones.map(color),
  lines: lines.join(' '),
  ground: far.ground,
  roofs: far.roofs.map(color),
  boxes: [differences(boxes[0]), differences(boxes[1]), ...boxes.slice(2)],
  rings,
  ribbons: far.ribbons.map(color),
  streets: far.streets.map(line(4, 20)),
  bridges: far.bridges.map(line(4, 20)),
  rails: far.rails.map(line(2, 6)),
  docks: docks.map(line(1, 14)).map(tenth),
  courts: far.courts.map(line(5, 60)),
  boats: boats.map((b) => { assert.match(b, /^-?\d+ -?\d+ \d+ \d+ \d+$/); return b.split(' ').map(Number) }),
  balustrades: far.balustrades.map(line(0.2, 1)),
  tanks,
  basins,
  greens: far.greens.map(color),
  crowns: far.crowns,
  trees: [places, planted.map((t) => t.look).join(''), planted.map((t) => t.high).join('')],
}
const packed = JSON.stringify(out) + '\n'
const zipped = gzipSync(packed).length
assert.ok(zipped <= 200_000, `${target} is ${Math.round(zipped / 1000)} KB gzipped: a phone is asked for no more than 200`)
writeFileSync(target, packed)
console.log(`compile-far: ${far.blocks.length} blocks (${known.m} heights measured, ${known.g} given, ${known.c} corrected, ${known.s} by storeys, ${known.e} estimated), ${far.ground.length} pieces of ground with ${corners} corners, ${far.streets.length} streets, ${tanks.length} tanks, ${planted.length} trees (${ashore} brought ashore from ponds, ${drowned} left out), ${moved} docks taken out from under their boats, ${Math.round(zipped / 1000)} KB gzipped`)
if (process.argv[2] === '--parts') console.log(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, gzipSync(JSON.stringify(v)).length])))
