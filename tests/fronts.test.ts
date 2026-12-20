import { test } from 'node:test'
import assert from 'node:assert/strict'
import { coloursOf, survey } from '../src/content/streetscape'
import { present } from '../src/content/village'
import { slope } from '../src/atlas/street/elements'
import { appearance } from '../src/atlas/street/looks'
import { Tools, type Model } from '../src/atlas/street/parts'
import { record, type Item } from '../src/atlas/street/record'
import { patioCover, patioCoverRecord } from '../src/atlas/street/today'

const itemsOf = (id: string, year: number): Item[] => (appearance(id, year).look?.faces ?? []).flatMap((face) => face.items)
/** Faces drawn by one element, in the wall's own frame: along the wall, out from it, up. */
const drawn = (fn: (t: Tools) => void) => {
  const model: Model = []
  const t = new Tools(model, 'test', 0, (x, y, z) => [x, y, z])
  fn(t)
  return t.part.faces
}
const points = (faces: ReturnType<typeof drawn>) => faces.flatMap(([, ...corners]) => corners.filter(Boolean) as number[][])

test('220 East: the patio cover is the plain awning the record allows, with nothing the record lacks', () => {
  const items = itemsOf('bld-0025', present)
  // No flat roof on posts: no source records posts, or a solid roof.
  assert.equal(items.filter((i) => i.kind === 'canopy').length, 0)
  assert.equal(items.filter((i) => i.kind === 'piers').length, 0)
  const cover = items.find((i) => i === patioCover)
  assert.ok(cover && cover.kind === 'slope')
  // Its colour is the survey's, as read, and its rows are real rows.
  const row = coloursOf('bld-0025')!
  assert.ok(row.awning.hex.map((h) => h.toLowerCase()).includes(cover.paint), row.awning.text)
  assert.ok(/dark canopy at 220/.test(row.awning.text))
  assert.equal(row.id, 'clr-6208')
  assert.ok(survey.furniture.some((f) => f.id === 'fur-6220' && /dark canopy/.test(f.description)))
  assert.deepEqual(patioCoverRecord.rows, ['unt-3215', 'clr-6208', 'fur-6220', 'evt-3215'])
  // It stays on the 220 front, and neither a valance nor seams are claimed for it.
  const shop = items.find((i) => i.kind === 'shop' && i.from > 80)
  assert.ok(shop && shop.kind === 'shop' && cover.from >= shop.from && cover.to <= shop.to)
  assert.ok(!cover.valance && cover.seams === 0)
  // The umbrellas the same view saw stand in the open: the cover ends short of their cloth.
  const face = appearance('bld-0025', present).look!.faces[0]
  const tables = items.flatMap((i) => (i.kind === 'tables' ? i.at : []))
  assert.equal(tables.length, 2)
  const umbrella = 1.32
  for (const [, offset] of tables) assert.ok((cover.out ?? 0.3) + cover.depth < face.wall - Math.abs(offset) - umbrella, 'the cover reaches an umbrella')
  // What is not known is said, on the building's own note and in the record of the cover.
  assert.match(appearance('bld-0025', present).survey?.note ?? '', /neither records its pitch, its reach or what holds it up/)
  assert.ok(patioCoverRecord.open.length >= 4)
})

test('220 East: no earlier year is given today’s cover, awning or valance', () => {
  for (const year of [present - 1, 2023, 2022]) {
    const items = itemsOf('bld-0025', year)
    assert.ok(items.length, `${year} has a look`)
    assert.ok(!items.includes(patioCover))
    assert.equal(items.filter((i) => i.kind === 'slope' || i.kind === 'canopy' || i.kind === 'survey').length, 0, `${year}`)
  }
  // A valance is the present survey's: no recorded look of any year carries one.
  for (const f of record) for (const look of f.looks) for (const face of look.faces) for (const i of face.items) assert.ok(i.kind !== 'slope' || i.valance === undefined, f.building)
})

test('awnings: a recorded valance hangs from the front edge, and an awning without one is drawn as before', () => {
  const plain = drawn((t) => slope(t, 0, 5, '#f2f2f0', 2.5, 0.5, 1.2, 0.3, 0))
  const hung = drawn((t) => slope(t, 0, 5, '#f2f2f0', 2.5, 0.5, 1.2, 0.3, 0, 0.34))
  // The cloth, a strip at the front, and the two ends: the same parts either way.
  assert.equal(plain.length, 9)
  assert.equal(hung.length, 9)
  const low = (faces: ReturnType<typeof drawn>) => Math.min(...points(faces).map((p) => p[2]))
  const out = (faces: ReturnType<typeof drawn>) => Math.max(...points(faces).map((p) => p[1]))
  assert.ok(Math.abs(low(plain) - (2.5 - 0.18)) < 1e-9)
  assert.ok(Math.abs(low(hung) - (2.5 - 0.34)) < 1e-9)
  // Cloth, not a beam: the valance is thinner than the plain front band.
  assert.ok(out(hung) < out(plain))
  // 218 is where the survey records a valance, with the sign on it. The sign's panel lies on the valance.
  const awning = itemsOf('bld-0025', present).find((i) => i.kind === 'slope' && i.valance)
  assert.ok(awning && awning.kind === 'slope')
  const unit = survey.frontage.find((u) => u.unit === 'unt-3214')!
  assert.match(unit.awning, /valance/)
  const sign = itemsOf('bld-0025', present).find((i) => i.kind === 'survey' && i.sign === 'sgn-6204')
  assert.ok(sign && sign.kind === 'survey')
  assert.equal(sign.height, awning.valance)
  assert.ok(Math.abs(sign.z - (awning.base - awning.valance! / 2)) < 1e-9, 'the panel is centred on the valance')
  assert.ok(sign.at! - sign.width! / 2 >= awning.from && sign.at! + sign.width! / 2 <= awning.to)
  // The panel stands a hair proud of the cloth, not a hand's width in front of it.
  const front = (awning.out ?? 0.3) + awning.depth + 0.02
  assert.ok(sign.out! + 0.06 > front && sign.out! + 0.06 - front < 0.03, `${sign.out! + 0.06} against ${front}`)
})

test('304: storefront frames follow the survey, white on the yellow units and green at 304 E', () => {
  const row = coloursOf('bld-0031')!
  assert.match(row.frame.text, /white or silver frames; green at 304 E/)
  const items = itemsOf('bld-0031', present)
  const units = items.filter((i) => i.kind === 'units')
  const shops = items.filter((i) => i.kind === 'shop')
  assert.ok(units.length === 1 && shops.length === 2)
  for (const i of units) assert.ok(i.kind === 'units' && i.trim === '#f4f4f2')
  // The green is the survey's own for the 304 E front, softened like every survey colour: the frame is the wall's colour.
  for (const i of shops) assert.ok(i.kind === 'shop' && i.trim === i.wall, `${i.kind === 'shop' && i.trim}`)
  // An earlier year keeps the frames it had.
  for (const i of itemsOf('bld-0031', present - 1)) assert.ok((i.kind !== 'units' && i.kind !== 'shop') || i.trim === undefined)
})
