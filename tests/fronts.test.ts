import { test } from 'node:test'
import assert from 'node:assert/strict'
import { coloursOf, survey } from '../src/content/streetscape'
import { present } from '../src/content/village'
import { slope } from '../src/atlas/street/elements'
import { appearance } from '../src/atlas/street/looks'
import { buildings, shopLamps, shops } from '../src/atlas/street/fronts'
import { finishOf, Tools, type Face, type Model } from '../src/atlas/street/parts'
import { record, type Item } from '../src/atlas/street/record'
import { street } from '../src/atlas/street/route'
import { patioCoverRecord, umbrellas } from '../src/atlas/street/today'

const itemsOf = (id: string, year: number): Item[] => (appearance(id, year).look?.faces ?? []).flatMap((face) => face.items)
const now: Model = []
buildings(now, present)
/** Every part of a building as it stands today. */
const todayAt = (id: string) => now.filter((p) => p.ref === id)
/** The corners of faces as metres along the street, out from its middle on either side, and over the walk. */
const corners = (faces: Face[]) => faces.flatMap(([, ...points]) => points.filter(Boolean).map((p) => { const [s, d] = street(p![0], p![2]); return [s, Math.abs(d), p![1] - 0.92] }))
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
/** How light a paint is, 0 to 255. */
const dusk = (hex: string) => rgb(hex).reduce((n, v) => n + v, 0) / 3
const light = (hex: string) => dusk(hex) > 225
/** Faces drawn by one element, in the wall's own frame: along the wall, out from it, up. */
const drawn = (fn: (t: Tools) => void) => {
  const model: Model = []
  const t = new Tools(model, 'test', 0, (x, y, z) => [x, y, z])
  fn(t)
  return t.part.faces
}
const points = (faces: ReturnType<typeof drawn>) => faces.flatMap(([, ...corners]) => corners.filter(Boolean) as number[][])

test('220 East: the dark canopy stands over the south side of the patio, on the left as one faces the building, where the aerial and the lidar have it', () => {
  const parts = todayAt('bld-0025')
  const canopy = parts.find((p) => p.name === 'Dark canopy over the patio')!
  assert.ok(canopy, 'the canopy is not drawn')
  const { along, out, height } = patioCoverRecord.measured
  const cloth = canopy.faces.filter(([paint]) => dusk(paint) < 100 && dusk(paint) > 60).map((face) => corners([face]))
  const at = cloth.flat()
  // Its place: the even side of the street has its left hand to the south, where the stations are higher.
  assert.ok(Math.min(...at.map((p) => p[0])) >= along[0] - 1 && Math.max(...at.map((p) => p[0])) <= along[1] + 0.05)
  assert.ok(Math.abs(Math.min(...at.map((p) => p[1])) - out[0]) < 0.1 && Math.abs(Math.max(...at.map((p) => p[1])) - out[1]) < 0.1)
  const middle = (shops['bld-0025'].masses[0].s[0] + shops['bld-0025'].masses[0].s[1]) / 2
  assert.ok(along[0] > middle + 10, 'it is on the right-hand side')
  // Its height, and that it rises toward the wall of 230.
  const high = (s: number) => Math.max(...at.filter((p) => Math.abs(p[0] - s) < 0.1).map((p) => p[2]))
  assert.ok(Math.abs(high(along[0]) - height[0]) < 0.12 && Math.abs(high(along[1]) - height[1]) < 0.12, `${high(along[0])} to ${high(along[1])}`)
  // Posts that reach the ground, at the edge of the cloth and not under the tables.
  const steel = corners(canopy.faces.filter(([paint]) => paint === '#34373a'))
  assert.ok(steel.some((p) => p[2] < 0.05), 'nothing holds it up')
  // Its rows are real rows, the owner's word is kept, and what is not known is said.
  assert.match(coloursOf('bld-0025')!.awning.text, /dark canopy at 220/)
  assert.ok(survey.furniture.some((f) => f.id === 'fur-6220' && /dark canopy/.test(f.description)))
  assert.deepEqual(patioCoverRecord.rows, ['unt-3215', 'clr-6208', 'fur-6220', 'evt-3215'])
  assert.match(patioCoverRecord.told, /^owner, /)
  assert.ok(patioCoverRecord.open.length >= 3)
  assert.match(appearance('bld-0025', present).survey?.note ?? '', /dark fabric canopy hung with string lights.*Its posts are estimated/)
  // The wall that stood here before was a wing the City's outline draws under the cloth. There is no wall there.
  const walls = corners(parts.filter((p) => / walls$/.test(p.name)).flatMap((p) => p.faces))
  assert.ok(walls.every((p) => p[1] > 26.5), 'a wall stands in the patio')
})

test('220 East: its string lights hang under and along the canopy and are lit after dark, and its tables stand clear of the cloth', () => {
  const parts = todayAt('bld-0025')
  const strings = parts.find((p) => p.name === 'String lights')!
  const bulbs = strings.faces.filter(([paint]) => strings.finish?.[paint] === 'glass')
  assert.ok(bulbs.length / 6 >= 40, `${bulbs.length / 6} bulbs`)
  const { along, out, height } = patioCoverRecord.measured
  for (const [s, o, z] of corners(bulbs)) assert.ok(s > along[0] - 0.3 && s < along[1] + 0.2 && o > out[0] - 0.3 && o < out[1] && z > 1.95 && z < height[1], `a bulb hangs at ${s.toFixed(1)}, ${o.toFixed(1)}, ${z.toFixed(1)}`)
  // Each bulb is told to the lamps, with a pool of light for the patio.
  const near = shopLamps.filter((l) => l.size && street(l.at[0], l.at[2])[1] < 0 && street(l.at[0], l.at[2])[1] > -26 && street(l.at[0], l.at[2])[0] > 88 && street(l.at[0], l.at[2])[0] < 94)
  assert.equal(near.length, bulbs.length / 6)
  assert.equal(near.filter((l) => l.pool).length, 1)
  // The red and the teal umbrella of the survey stand over tables of the open patio.
  const seats = parts.filter((p) => p.name === 'Outdoor seating')
  for (const cloth of umbrellas['bld-0025'].cloths) {
    const shade = corners(seats.flatMap((p) => p.faces.filter(([paint]) => paint === cloth)))
    assert.ok(shade.length, cloth + ' is missing')
    assert.ok(Math.max(...shade.map((p) => p[0])) < along[0] - 1, 'an umbrella runs into the canopy')
  }
})

test('220 East: no earlier year is given today’s canopy, awning or valance', () => {
  for (const year of [present - 1, 2023, 2022]) {
    const items = itemsOf('bld-0025', year)
    assert.ok(items.length, `${year} has a look`)
    assert.equal(items.filter((i) => i.kind === 'slope' || i.kind === 'canopy' || i.kind === 'survey').length, 0, `${year}`)
    const model: Model = []
    buildings(model, year)
    assert.ok(!model.some((p) => /canopy over the patio|String lights|^Roof • /.test(p.name)), `${year}`)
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
  // 218 is where the survey records a valance, with the sign on it. The sign's panel lies on the valance, a hair proud of it.
  assert.match(survey.frontage.find((u) => u.unit === 'unt-3214')!.awning, /valance/)
  const parts = todayAt('bld-0025')
  const cloth = corners(parts.find((p) => p.name === 'White awning')!.faces.filter(([paint]) => paint === '#f2f2f0'))
  const front = Math.min(...cloth.map((p) => p[1]))
  const valance = cloth.filter((p) => p[1] < front + 0.03).map((p) => p[2])
  const panel = corners(parts.find((p) => p.name === 'Sign • sgn-6204')!.faces)
  assert.ok(Math.min(...panel.map((p) => p[2])) > Math.min(...valance) - 0.03 && Math.max(...panel.map((p) => p[2])) < Math.max(...valance) + 0.03, 'the panel is not on the valance')
  assert.ok(Math.min(...panel.map((p) => p[0])) >= Math.min(...cloth.map((p) => p[0])) && Math.max(...panel.map((p) => p[0])) <= Math.max(...cloth.map((p) => p[0])))
  const proud = front - Math.min(...panel.map((p) => p[1]))
  assert.ok(proud > 0 && proud < 0.06, `the panel stands ${proud.toFixed(3)} m before the cloth`)
})

test('304: storefront frames follow the survey, white on the yellow units and green at 304 E', () => {
  const row = coloursOf('bld-0031')!
  assert.match(row.frame.text, /white or silver frames; green at 304 E/)
  // The frames round the glass of the street front, by where along it they stand. The green front begins at the lane, 256.
  const frames = todayAt('bld-0031')
    .filter((p) => /elevation|304 E/.test(p.name))
    .flatMap((p) => p.faces.filter(([paint]) => finishOf(p, paint) !== 'glass'))
  const along = (from: number, to: number) => new Set(frames.filter((f) => corners([f]).every(([s, , z]) => s > from && s < to && z < 3)).map(([paint]) => paint))
  assert.ok([...along(225, 250)].some((c) => light(c)), 'the yellow units have no white frames')
  const green = [...along(250, 263)].filter((c) => { const [r, g, b] = rgb(c); return g > r + 20 && g > b + 20 })
  assert.ok(green.length, 'the front of 304 E is not green')
  // An earlier year keeps the frames it had.
  for (const i of itemsOf('bld-0031', present - 1)) assert.ok((i.kind !== 'units' && i.kind !== 'shop') || i.trim === undefined)
})
