// The far shores round the island as they look from the air (data/scene/far-2026.json, which scripts/scene/far.py writes).
// Checks it, and packs it into the ignored public/far.json that the 3D atlas fetches with the port, after its first picture.
// Nothing under research/ is read or written.
//
// The packing is by column and by difference, since a run of small whole numbers is what gzip makes least of: the browser
// adds them up again (src/atlas/far-city.ts). Everything is in meters of the scene, or in halves of them.
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs'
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
assert.ok(far.boats.every((b) => /^-?\d+ -?\d+ \d+ \d+ \d+$/.test(b)))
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
const [places, looks, highs] = far.trees
assert.ok(looks.length === highs.length && [...looks].every((c) => letter(c) < far.crowns.radii.length * far.greens.length * 2) && [...highs].every((c) => letter(c) < far.crowns.heights.length))

const out = {
  license: 'Streets, tanks and parts of the towers: OpenStreetMap contributors, ODbL. Building outlines: City of Tampa. Tones read from the aerial photographs of Hillsborough County.',
  plain: color(far.plain),
  beyond: color(far.beyond),
  wide: sheet(far.wide, 'wide'),
  coast: far.coast.map((rings) => rings.map((ring) => ring.map((v, i) => (i < 2 ? v : v - ring[i - 2])))),
  ledge: far.ledge,
  tones: far.tones.map(color),
  lines: far.lines.join(' '),
  ground: far.ground,
  roofs: far.roofs.map(color),
  boxes: [differences(boxes[0]), differences(boxes[1]), ...boxes.slice(2)],
  rings,
  ribbons: far.ribbons.map(color),
  streets: far.streets.map(line(4, 20)),
  bridges: far.bridges.map(line(4, 20)),
  rails: far.rails.map(line(2, 6)),
  docks: far.docks.map(line(1, 14)),
  courts: far.courts.map(line(5, 60)),
  boats: far.boats.map((b) => b.split(' ').map(Number)),
  balustrades: far.balustrades.map(line(0.2, 1)),
  tanks,
  basins,
  greens: far.greens.map(color),
  crowns: far.crowns,
  trees: [places, looks, highs],
}
const packed = JSON.stringify(out) + '\n'
const zipped = gzipSync(packed).length
assert.ok(zipped <= 200_000, `${target} is ${Math.round(zipped / 1000)} KB gzipped: a phone is asked for no more than 200`)
writeFileSync(target, packed)
console.log(`compile-far: ${far.blocks.length} blocks (${known.m} heights measured, ${known.g} given, ${known.c} corrected, ${known.s} by storeys, ${known.e} estimated), ${far.ground.length} pieces of ground with ${corners} corners, ${far.streets.length} streets, ${tanks.length} tanks, ${looks.length} trees, ${Math.round(zipped / 1000)} KB gzipped`)
if (process.argv[2] === '--parts') console.log(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, gzipSync(JSON.stringify(v)).length])))
