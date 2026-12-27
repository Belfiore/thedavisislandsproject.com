// What a building looks like today, and the trees round it: the readings in data/scene behind the
// roofs, the colours and the crowns. A detail counts as real only where it says where it was read
// and how sure that is; the rest is a default and has to say so.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
// @ts-expect-error: a plain ES module without types
import { byHand as drawnByHand } from '../scripts/by-hand.mjs'
import { local, type Point } from '../src/atlas/geo'
import type { RoofShape } from '../src/content/scene'
import { sceneBuildings } from '../src/content/scene'
import { islandBuildings } from '../src/content/island'
import { islandTrees } from '../src/content/trees'
import { above, eaveDepth, edges, enclosure, heightAt, nearest, planes, profile, raise } from '../src/atlas/street/roof'
import { Tools, type Face, type Model } from '../src/atlas/street/parts'
import { street, world } from '../src/atlas/street/route'
import { sunlit } from '../src/atlas/street/surround'

type Field = { value: unknown; source: string; date?: string | null; confidence: string; note?: string }
type File = { sources: Record<string, { title: string; rights: string }>; buildings: Record<string, Record<string, Field | null>> }
const read = <T>(name: string): T | null => (existsSync(`data/scene/${name}`) ? (JSON.parse(readFileSync(`data/scene/${name}`, 'utf8')) as T) : null)
const looks = read<File>('looks-2026.json')!
// The first file of what was read by hand and those of the places finished since, as one.
const byHand = drawnByHand('looks') as unknown as File
// Tones read again plane by plane in the sun, and outlines the lidar of 2025 shows nothing standing on (data/scene/places).
const roofsByHand = drawnByHand('roofs') as unknown as { toned: { id: string; slopes?: string; flats?: string }[]; gone: { id: string; why: string; source: string | string[] }[] }
const retoned = new Map(roofsByHand.toned.map((row) => [row.id, row]))
const pulledDown = new Map(roofsByHand.gone.map((row) => [row.id, row]))
const streetColors = read<{ sources: Record<string, { title: string }>; buildings: Record<string, { wallColor: string; trimColor?: string; confidence: string; source: string; date: string }> }>('wall-colors-street-2026.json')!
const levels = ['measured', 'interpreted', 'estimated']
const all = [...sceneBuildings, ...islandBuildings]

/** A gabled box ten metres by eight, its ridge along the long side: walls at 3 m, ridge at 5 m. */
const corner: Point = [-82.4605, 27.9195]
const gable: RoofShape = {
  f: [
    [[0, 0, 300, 1000, 0, 300, 1000, 400, 500, 0, 400, 500]],
    [[0, 400, 500, 1000, 400, 500, 1000, 800, 300, 0, 800, 300]],
  ],
}
const [x0, z0] = local(corner)
const at = (x: number, z: number) => street(x0 + x, z0 + z) as [number, number]
const ground = [at(0, 0), at(10, 0), at(10, 8), at(0, 8)]
const near = (a: number, b: number, off = 0.03) => assert.ok(Math.abs(a - b) <= off, `${a} is not ${b}`)

test('a measured roof is read back as the planes it was measured as', () => {
  const { faces, units } = planes(gable, corner)
  assert.equal(faces.length, 2)
  assert.equal(units.length, 0)
  for (const f of faces) near(f.pitch, 0.5, 0.01)
  near(heightAt(above(faces, ...at(5, 1))!, ...at(5, 1)), 3.5)
  near(heightAt(above(faces, ...at(5, 7))!, ...at(5, 7)), 3.5)
  assert.equal(above(faces, ...at(5, 12)), undefined, 'nothing stands over the garden')
})

test('the walls rise to the plane over them, and the gable follows its slope', () => {
  const { faces } = planes(gable, corner)
  const side = profile(faces, at(0, 0.02), at(10, 0.02), 3)
  assert.equal(side.length, 1, 'one plane over the wall is one piece of wall')
  near(side[0].za, 3, 0.05)
  const end = profile(faces, at(0.02, 0), at(0.02, 8), 3)
  assert.equal(end.length, 2, 'the end wall is cut under the ridge')
  near(end[0].zb, 5)
  near(end[1].za, 5)
  near(end[0].za, 3)
  // A wall no plane reaches keeps the height it was given.
  assert.deepEqual(profile(faces, at(20, 0), at(24, 0), 2.7).map((r) => r.za), [2.7])
})

test('planes that meet leave no wall between them, and an open edge is an eave', () => {
  const { faces } = planes(gable, corner)
  const found = edges(faces)
  assert.equal(found.filter((e) => e.low).length, 0, 'the ridge is no step')
  assert.equal(found.length, 6, 'two eaves and four verges')
  // A higher block beside a lower one has a wall down to it.
  const step = planes({ f: [[[0, 0, 600, 500, 0, 600, 500, 500, 600, 0, 500, 600]], [[500, 0, 300, 1000, 0, 300, 1000, 500, 300, 500, 500, 300]]] }, corner)
  const walls = edges(step.faces).filter((e) => e.low)
  assert.equal(walls.length, 1)
  near(walls[0].low![0], 3)
  near(walls[0].a[2], 6)
})

test('no wall is raised round ground that has no roof on it', () => {
  const { faces } = planes(gable, corner)
  const round = (runs: readonly { a: [number, number]; b: [number, number] }[]) => runs.reduce((n, r) => n + Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]), 0)
  near(round(enclosure(faces, [ground], 3)), 36, 0.1)
  // The outline takes in a court six metres deep past the end of the house: the end wall stays under the roof's end.
  near(round(enclosure(faces, [[at(0, 0), at(16, 0), at(16, 8), at(0, 8)]], 3)), 36, 0.1)
  // A wall a little outside the roof is only an eave cut short. It comes in under the edge, or it would stand open at its top.
  const beside = enclosure(faces, [[at(0, 0), at(10.4, 0), at(10.4, 8), at(0, 8)]], 3)
  near(round(beside), 36, 0.1)
  for (const r of beside) for (const p of [r.a, r.b]) assert.ok(above(faces, ...p) || nearest(faces, ...p).far < 0.02, `a wall at ${p} has no roof over it`)
})

test('a narrow flat between two slopes is their ridge, and a wide one keeps its own covering', () => {
  // A hip roof ten metres by eight whose top is cut off level, first a metre wide and then four.
  const topped = (y0: number, y1: number) =>
    planes(
      {
        f: [
          [[0, 0, 300, 1000, 0, 300, 1000, y0, 500, 0, y0, 500]],
          [[0, y0, 500, 1000, y0, 500, 1000, y1, 500, 0, y1, 500]],
          [[0, y1, 500, 1000, y1, 500, 1000, 800, 300, 0, 800, 300]],
        ],
      },
      corner,
    ).faces[1]
  assert.ok(topped(350, 450).pitch < 0.01 && topped(350, 450).sloped, 'a ridge a metre wide is laid like the slopes')
  assert.ok(!topped(200, 600).sloped && topped(200, 600).ringed, 'a flat four metres wide is a deck, with slopes round it')
})

test('the screen over a pool is measured and is not drawn as a roof', () => {
  const roofs = read<{ buildings: Record<string, { faces?: { kind?: string }[] }> }>('roofs-2026.json')!
  const marked = Object.entries(roofs.buildings).filter(([, r]) => r.faces?.some((f) => f.kind === 'screen'))
  assert.ok(marked.length >= 20, `${marked.length} buildings with a screen`)
  // More of them were found under the planes of the roofs when the fences were read (cages-2026.json), with what is left of the roof beside each.
  const under = read<{ roofs: Record<string, { left?: unknown[] }[]> }>('cages-2026.json')!.roofs
  // A roof put right by hand has the planes it was given there, and they are checked with their place.
  const redrawn = new Set(readdirSync('data/scene/places').flatMap((file) => Object.keys(read<{ roofs?: { buildings?: object } }>(`places/${file}`)!.roofs?.buildings ?? {})))
  for (const [id, r] of marked) {
    if (redrawn.has(id)) continue
    const more = under[id] ?? []
    assert.equal(all.find((b) => b.id === id)!.shape?.f.length ?? 0, r.faces!.filter((f) => f.kind !== 'screen').length - more.length + more.reduce((n, s) => n + (s.left?.length ?? 0), 0), id)
  }
})

test('a roof is shown as bright as the ground it stands on, white as white and tile as tile', () => {
  const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(sunlit(c).slice(i, i + 2), 16))
  const [asphalt, white, tile] = [rgb('#737069'), rgb('#e5e2db'), rgb('#80695f')]
  assert.ok(Math.min(...white) > 225 && Math.max(...white) - Math.min(...white) < 14, `a white membrane comes out ${white}`)
  assert.ok(tile[0] > 150 && tile[0] - tile[2] > 25, `a barrel tile comes out ${tile}`)
  // The map's streets are drawn #a09d94: old asphalt on a roof has to sit beside them.
  assert.ok(Math.abs(asphalt[0] - 0xa0) < 22, `asphalt comes out ${asphalt}`)
})

test('a raised roof stands on its own walls and never above what was measured', () => {
  const model: Model = []
  raise(new Tools(model, 'test'), planes(gable, corner), [ground], { wall: '#ffffff', slope: '#884433', deck: '#cccccc', trim: '#eeeeee' }, 0, 0.5, 3)
  const faces = model.flatMap((p) => p.faces) as Face[]
  const heights = faces.flatMap(([, ...c]) => (c as unknown as number[][]).map((p) => p[1]))
  const top = world(...at(5, 4), 0.5 + 5)[1]
  near(Math.max(...heights), top, 0.03)
  const colors = new Set(faces.map((f) => f[0]))
  assert.ok(colors.has('#884433') && !colors.has('#cccccc'), 'a slope is laid in the covering of the slopes')
  assert.ok(eaveDepth > 0 && eaveDepth < 0.4)
})

test('every reading of a building has a source, a level and a value of its kind', () => {
  // A house that was pulled down since it was read keeps its reading in the record, and says there why it is off the map.
  const onMap = new Set(all.map((b) => b.id))
  for (const [id, row] of pulledDown) assert.ok(!onMap.has(id) && row.why && row.source, `${id} is gone and still on the map, or gives no reason`)
  const known = new Set([...onMap, ...pulledDown.keys()])
  for (const [name, file] of [['looks', looks], ['by hand', byHand]] as const) {
    for (const [id, look] of Object.entries(file.buildings)) {
      assert.ok(known.has(id), `${name}: ${id} is no building on the map`)
      for (const [field, f] of Object.entries(look)) {
        if (!f || typeof f !== 'object' || !('value' in f) || f.value == null) continue
        assert.ok(file.sources[f.source], `${name} ${id}: ${field} names no known source (${f.source})`)
        assert.ok(levels.includes(f.confidence), `${name} ${id}: ${field} has no level`)
        if (/^(wall|trim|roof|roof2)$/.test(field)) assert.match(String(f.value), /^#[0-9a-f]{6}$/, `${name} ${id}: ${field}`)
      }
    }
    for (const [id, s] of Object.entries(file.sources)) assert.ok(s.title && s.rights, `${name}: source ${id} states no title or rights`)
  }
})

test('a default is marked as one, all the way to the map', () => {
  const readings = (id: string) => ({ ...looks.buildings[id], ...byHand.buildings[id] })
  const near = (one: string, other: string) => [1, 3, 5].every((i) => Math.abs(parseInt(one.slice(i, i + 2), 16) - parseInt(other.slice(i, i + 2), 16)) <= 28)
  for (const b of all) {
    const read = readings(b.id)
    // The homes of a row that was built as one have one paint, the one most of them were read or guessed in, and roofs
    // that differ by no more than the noise of reading them have one color. That color was read on one of the row.
    if (b.look?.row) {
      const mates = all.filter((o) => o.look?.group === b.look!.group)
      for (const field of ['wall', 'trim'] as const) if (b.look[field]) assert.ok(mates.some((o) => readings(o.id)[field]?.value && near(readings(o.id)[field]!.value as string, b.look![field]!)), `${b.id}: ${field} was read on no home of its row`)
      for (const field of ['wall', 'trim'] as const) assert.equal(new Set(mates.map((o) => o.look![field])).size, 1, `${b.look.group}: its homes differ in ${field}`)
      for (const field of ['roof', 'roof2'] as const) {
        const f = read[field]
        if (retoned.get(b.id)?.slopes === b.look.roof) continue
        if (f?.value != null) assert.ok((['roof', 'roof2'] as const).some((k) => b.look![k] && near(b.look![k]!, f.value as string)), `${b.id}: ${field} did not reach the map`)
      }
      continue
    }
    for (const field of ['wall', 'trim'] as const) {
      const f = read[field]
      if (!f || f.value == null) continue
      // A wing whose walls were taken from the main building on its lot has the walls that one has on the map: a picture of it may have been read since.
      const main = field === 'wall' && f.source === 'default' && f.note === 'as the main building on its lot' && b.look?.group ? all.filter((o) => o.look?.group === b.look!.group).reduce((a, o) => (o.area > a.area ? o : a)) : undefined
      // A shed, a garage or a pool house whose walls are only a guess wears those of a house on the map (outbuildings.mjs, held by walls.test.ts).
      const shed = field === 'wall' && f.confidence === 'estimated' && b.look?.use === 'outbuilding' && !b.open && all.some((o) => o !== b && o.look?.use !== 'outbuilding' && o.look?.wall === b.look!.wall && Math.hypot(o.ring[0][0] - b.ring[0][0], o.ring[0][1] - b.ring[0][1]) < 0.0008)
      if (!shed) assert.equal(b.look?.[field], main && main !== b ? main.look?.wall : f.value, `${b.id}: ${field} reached the map changed`)
      assert.equal(b.look?.guess?.includes(field) ?? false, f.confidence === 'estimated', `${b.id}: ${field} does not say whether it is a guess`)
    }
    // The data names the larger part of a roof first, the map its pitched part: the same colours either way round.
    for (const field of ['roof', 'roof2'] as const) {
      const f = read[field]
      if (!f || f.value == null) continue
      // A tone read again on its slopes or its flats stands in the place of the first reading of that part.
      const again = retoned.get(b.id)
      const as = (['roof', 'roof2'] as const).filter((k) => b.look?.[k] === f.value)
      if (!as.length && ((again?.slopes && b.look?.roof === again.slopes) || (again?.flats && b.look?.roof2 === again.flats))) continue
      assert.ok(as.length, `${b.id}: ${field} did not reach the map`)
      assert.ok(as.some((k) => (b.look?.guess?.includes(k) ?? false) === (f.confidence === 'estimated')), `${b.id}: ${field} does not say whether it is a guess`)
    }
  }
})

test('the pitched part of a roof is laid in a covering for slopes, and the flat part in one for flats', () => {
  const pitched = ['barrel-tile', 'flat-tile', 'shingle', 'metal-seam', 'slate'],
    flat = ['membrane', 'gravel', 'concrete']
  for (const b of all) {
    if (b.look?.cover) assert.ok(pitched.includes(b.look.cover), `${b.id}: a slope laid in ${b.look.cover}`)
    if (b.look?.cover2) assert.ok(flat.includes(b.look.cover2), `${b.id}: a flat roof laid in ${b.look.cover2}`)
  }
  // The Palace of Florence: white flats with orange tile on the arcade, not the other way about.
  const palace = all.find((b) => b.id === 'city-772075')!.look!
  assert.equal(palace.cover, 'barrel-tile')
  assert.equal(palace.cover2, 'membrane')
})

test('no roof is darker than any roof can be: a shadow is not a colour', () => {
  const lit = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const dark = all.flatMap((b) => [b.look?.roof, b.look?.roof2].filter((c) => c && lit(c) < 0.025).map((c) => `${b.id} ${c}`))
  assert.deepEqual(dark, [])
})

test('the trees stand on the island as the lidar found them, each of a known kind', () => {
  const trees = read<{ sources: object; trees: { id: string; height: number; radius: number; base: number; kind: string; source: string; confidence: string }[] }>('trees-2026.json')!
  assert.equal(new Set(trees.trees.map((t) => t.id)).size, trees.trees.length, 'tree ids repeat')
  for (const t of trees.trees) {
    // A clipped bed is no higher than a foot.
    assert.ok(t.height >= (t.kind === 'shrub' ? 0.3 : 0.5) && t.height < 45, `${t.id}: ${t.height} m tall`)
    assert.ok(t.radius > 0.2 && t.radius < 20 && t.base >= 0 && t.base < t.height, `${t.id}: not a tree`)
    assert.ok(t.source in trees.sources && levels.includes(t.confidence), `${t.id}: no provenance`)
  }
  assert.ok(islandTrees.trees.length > 10000)
})

test('Street View wall colors fill defaults and leave a higher reading alone', () => {
  assert.equal(Object.keys(streetColors.buildings).length, 1404)
  for (const id of ['city-134427', 'city-355762', 'city-370071', 'city-43088']) {
    assert.equal(streetColors.buildings[id], undefined, `${id}: a user-contributed photosphere stayed in the sample`)
    assert.equal(looks.buildings[id]?.wall?.source, 'default', `${id}: a left-out sample still colors the wall`)
  }
  assert.equal(streetColors.sources['street-view-2026'].title, 'Google Street View, December 2026')
  let applied = 0
  for (const [id, sample] of Object.entries(streetColors.buildings)) {
    assert.match(sample.wallColor, /^#[0-9a-f]{6}$/)
    assert.ok(['high', 'medium', 'low'].includes(sample.confidence), id)
    assert.equal(sample.source, 'Google Street View, December 2026')
    const wall = looks.buildings[id]?.wall
    const hand = byHand.buildings[id]?.wall
    if (hand) {
      const drawn = all.find((b) => b.id === id)
      assert.equal(drawn?.look?.wall, hand.value, `${id}: a hand-authored wall was overwritten`)
      continue
    }
    if (wall?.source === 'village-survey' || wall?.source?.startsWith('photo:') || wall?.source === 'naip-2023' || wall?.source === 'county-aerial-2023') continue
    // Airport buildings without a hand reading keep their default: the sample is held back.
    if (['city-244640', 'city-336607', 'city-192496', 'city-330361', 'city-76403', 'city-273281', 'city-176190', 'city-354037', 'city-270861', 'city-159443', 'city-318208', 'city-355762', 'osm-522955264'].includes(id)) {
      assert.equal(wall?.source, 'default', `${id}: airport wall changed`)
      continue
    }
    assert.equal(wall?.source, 'street-view-2026', `${id}: sampled wall did not reach looks-2026`)
    assert.equal(wall?.value, sample.wallColor, id)
    applied++
  }
  // The rest have a wall read by hand off a photograph (data/scene/places), and one from the air. Five of those came with
  // the second audit: three new houses, one of them in two halves, whose pictures are older than they are, and one with white walls in the aerial.
  assert.equal(applied, 1382, `${applied} sampled walls applied`)
  assert.equal(looks.buildings['osm-522963576']!.wall!.value, '#cd949d')
  assert.equal(byHand.buildings['osm-522963576']!.wall!.value, '#cd949d')
  for (const id of ['city-51680', 'city-374119', 'city-187107', 'city-388606', 'city-21645', 'city-83776', 'city-238060', 'city-244095']) {
    assert.equal(byHand.buildings[id]!.wall!.value, '#ccc4b6', id)
    assert.equal(byHand.buildings[id]!.trim!.value, '#f0eee9', id)
    const drawn = all.find((b) => b.id === id)!
    assert.equal(drawn.look?.wall, '#ccc4b6', id)
    assert.equal(drawn.look?.trim, '#f0eee9', id)
    assert.ok(drawn.shape?.walls?.length, `${id}: walls not closed onto the party line`)
  }
})

test('nothing private is published with the readings', () => {
  for (const name of ['looks-2026.json', 'looks-by-hand-2026.json', 'wall-colors-street-2026.json', 'trees-2026.json', 'features-2026.json', 'roofs-2026.json', 'grounds-2026.json', 'barriers-2026.json']) {
    if (!existsSync(`data/scene/${name}`)) continue
    const text = readFileSync(`data/scene/${name}`, 'utf8')
    assert.doesNotMatch(text, /"(owner|folio|address|addr|phone|email)"\s*:/i, `${name} holds a private field`)
    assert.doesNotMatch(text, /\b1978\d{4,}\b.*folio|folio\W+\d{6}/i, `${name} holds a folio`)
  }
})
