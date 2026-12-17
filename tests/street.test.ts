import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { local, type AtlasData } from '../src/atlas/geo'
import { street, world, north, south, length } from '../src/atlas/street/route'
import { stops } from '../src/atlas/street/stops'
import { record, front } from '../src/atlas/street/record'
import { facing, isFront, measured, walls } from '../src/atlas/street/outline'
import { appearance, bays, signed, viewDates, firstYear, lastYear, furnished, streetscape } from '../src/atlas/street/looks'
import { buildings, nominal } from '../src/atlas/street/fronts'
import { promenade, crossings, parking } from '../src/atlas/street/promenade'
import type { Model } from '../src/atlas/street/parts'
import { exchange } from '../src/atlas/street/exchange'
import { village, building, business, startOf, yearOf, first, present } from '../src/content/village'

const data = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
const build = (year: number) => {
  const model: Model = []
  const drawn = buildings(model, year, data.buildings)
  return { model, drawn }
}
const letters = (model: Model) => model.flatMap((p) => p.signs.map((s) => ({ ref: p.ref, text: s.text.replaceAll(' ', '') })))
const squash = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '')

test('Both East Davis endpoints and intermediate stops stay in the metric atlas frame', () => {
  assert.ok(Math.abs(length - 346) < 1)
  for (const [pt, s] of [
    [north, 0],
    [south, length],
  ] as const) {
    const [x, z] = local(pt),
      [X, , Z] = world(s, 0)
    assert.ok(Math.hypot(x - X, z - Z) < 0.001)
  }
  for (const [i, stop] of stops.entries()) {
    if (i) assert.ok(stop.s > stops[i - 1].s)
    const [x, , z] = world(stop.s, stop.offset ?? 0)
    const [s, d] = street(x, z)
    assert.ok(Math.hypot(s - stop.s, d - (stop.offset ?? 0)) < 0.001)
    if (stop.id) assert.ok(facing(stop.id))
  }
  for (const [, a, b, count] of parking) {
    assert.ok(a < b && count > 0)
    assert.ok(crossings.every((s) => s + 9 < a || s - 9 > b))
  }
})

test('the street record covers every research building, both sides, bank to Kiki’s', () => {
  assert.deepEqual(record.map((f) => f.building).sort(), village.buildings.map((b) => b.id).sort())
  const ways = new Set(data.buildings.map((b) => b.id))
  for (const f of record) {
    const b = building(f.building)!
    assert.equal(f.side, b.side === 'odd' ? 1 : -1, f.building + ' is on the wrong side')
    for (const way of f.ways) {
      assert.ok(ways.has(way), `${f.building} names an unmapped way ${way}`)
      assert.ok(isFront(way))
    }
    assert.ok(f.looks.length, f.building + ' has no dated look')
    assert.deepEqual([...f.looks].sort((x, y) => x.from.localeCompare(y.from)), f.looks, f.building + ' looks are out of order')
  }
  const stations = record.flatMap((f) => measured(f).map(([s]) => s))
  // From the bank and 201 at the north crossing to Kiki's at the south end.
  assert.ok(Math.min(...stations) < 11 && Math.max(...stations) > 326)
  assert.ok(record.some((f) => f.side === 1) && record.some((f) => f.side === -1))
})

test('every look names a dated view that research lists, or says it is undated', () => {
  const panos = new Map(village.panos.map((p) => [p.id, p.month]))
  const assets = new Map(village.assets.map((a) => [a.id, a.date]))
  for (const f of record)
    for (const look of f.looks) {
      assert.ok(look.views.length, f.building + ' look has no view')
      assert.ok(look.note.length > 20)
      assert.match(look.from, /^\d{4}(-\d{2})?$/)
      for (const view of look.views) {
        if (view.kind === 'pano') assert.equal(panos.get(view.id), view.month, `${f.building} ${view.id} capture month`)
        else if (view.kind === 'asset') assert.equal(assets.get(view.id), view.date, `${f.building} ${view.id} date`)
        else assert.equal(view.date, null)
      }
      assert.equal(look.from, viewDates(look)[0], f.building + ' starts before its first view')
      // A look resting on undated photographs is never called observed.
      if (look.views.every((v) => v.kind === 'supplied')) assert.notEqual(look.confidence.facade, 'observed')
    }
  for (const view of streetscape.views) assert.equal(panos.get(view.id), view.month)
})

test('each front sits on the measured outline and inside the surveyed height', () => {
  for (const f of record) {
    const ring = measured(f)
    const s = ring.map((p) => p[0]),
      offsets = ring.map((p) => p[1] * f.side)
    const b = building(f.building)!
    // The app frame agrees with the research measurements of the same outline.
    assert.ok(Math.abs(Math.min(...offsets) - b.measured.setback!) < 0.7, f.building + ' setback')
    assert.ok(Math.abs(Math.max(...s) - Math.min(...s) - b.measured.frontage!) < 0.6, f.building + ' frontage')
    for (const look of f.looks)
      for (const face of look.faces) {
        assert.ok(face.from < face.to)
        assert.ok(face.from >= Math.min(...s) - 0.6 && face.to <= Math.max(...s) + 0.6, `${f.building} face ${face.from} lies off the outline`)
        // A wall stands on an outline edge, or behind it where the outline includes a canopy.
        const onEdge = ring.some(([, d]) => Math.abs(d * f.side - face.wall) < 0.35)
        assert.ok(onEdge || face.wall === f.clip, `${f.building} wall at ${face.wall} m matches no measured edge`)
        for (const item of face.items)
          // Roofs may overhang the wall they sit on.
          if ('from' in item && item.kind !== 'hip') assert.ok(item.from >= face.from - 0.6 && item.to <= face.to + 0.6 && item.from < item.to, `${f.building} ${item.kind} ${item.from}`)
      }
    if (f.solid)
      for (const [u, v] of f.solid)
        assert.ok(ring.some(([x, y]) => Math.hypot(x - u, y * f.side - v) < 0.4) || Math.abs(u - 277.5) < 0.1, `${f.building} solid vertex ${u},${v}`)
    for (const [, d] of walls(f)) if (f.clip) assert.ok(d * f.side >= f.clip - 0.01)
  }
  const { model } = build(present)
  for (const f of record) {
    const survey = building(f.building)!.lidar.find((l) => l.epoch === 2025)!
    const top = Math.max(...model.filter((p) => p.ref === f.building).flatMap((p) => p.faces.flatMap(([, ...v]) => v.map((c) => c![1]))))
    // Nothing rises more than a parapet above the tallest surveyed point, or falls far short of the eave.
    assert.ok(top - 0.76 <= survey.top! + 0.75, `${f.building} model top ${(top - 0.76).toFixed(2)} over lidar ${survey.top}`)
    assert.ok(top - 0.76 >= (f.wall?.height ?? survey.edge!) - 0.1, `${f.building} model top ${(top - 0.76).toFixed(2)} under eave`)
    assert.equal(facing(f.ways[0])!.height, f.wall?.height ?? survey.edge)
  }
})

test('shop bays follow the research unit list', () => {
  const shops = front('bld-0026')!
  const row = bays(shops, shops.looks.at(-1)!)
  assert.equal(row.length, 14)
  assert.ok(Math.abs(row[0].from - 94.8) < 0.01 && Math.abs(row.at(-1)!.to - 161.8) < 0.01)
  for (const [i, bay] of row.entries()) {
    if (i) assert.ok(Math.abs(bay.from - row[i - 1].to) < 1e-9, 'bays leave no gap')
    assert.ok(Math.abs(bay.to - bay.from - bay.unit.frontage!) < 0.35, bay.unit.id + ' keeps its estimated width')
  }
  // 304: suites A to E, north to south.
  assert.deepEqual(bays(front('bld-0031')!, front('bld-0031')!.looks[0]).map((b) => b.unit.id), ['unt-0003', 'unt-0004', 'unt-3234', 'unt-3235', 'unt-0005'])
  assert.equal(bays(front('bld-0024')!, front('bld-0024')!.looks[0]).length, 3)
})

test('a year never shows a building before it is recorded, or a look before its first view', () => {
  for (let year = first; year <= present; year++) {
    const { model, drawn } = build(year)
    for (const { building: id, appearance: a } of drawn) {
      const parts = model.filter((p) => p.ref === id)
      const start = startOf(id)!.year
      if (year < start && a.shown !== 'earlier') assert.equal(parts.length, 0, `${id} drawn in ${year}`)
      if (a.shown === 'absent' || a.shown === 'unrecorded') assert.equal(parts.length, 0)
      if (a.look) {
        assert.ok(firstYear(a.look) <= year, `${id} wears a ${a.look.from} look in ${year}`)
        assert.ok(parts.some((p) => !p.ghost))
        const next = front(id)!.looks[front(id)!.looks.indexOf(a.look) + 1]
        if (next) assert.ok(year <= lastYear(a.look), `${id} carries a superseded look into ${year}`)
      } else if (parts.length) {
        // Form unknown: one see-through block of nominal height, with no facade and no lettering.
        assert.ok(parts.every((p) => p.ghost && !p.signs.length), `${id} ${year}`)
        const top = Math.max(...parts.flatMap((p) => p.faces.flatMap(([, ...v]) => v.map((c) => c![1]))))
        assert.ok(top - 0.76 <= nominal + 0.2)
      }
    }
  }
})

test('known years: 1925 empty, 1938 Bay Isle alone, 1960 plain blocks, 2026 complete', () => {
  assert.equal(build(1925).model.length, 0)
  for (const year of [1926, 1938, 1952]) {
    const { model, drawn } = build(year)
    // Only Bay Isle has a dated look. By 1952 four later buildings stand as plain blocks.
    assert.deepEqual([...new Set(model.filter((p) => !p.ghost).map((p) => p.ref))], ['bld-0005'], String(year))
    if (year < 1950) assert.ok(model.every((p) => p.ref === 'bld-0005'))
    const bay = drawn.find((d) => d.building === 'bld-0005')!.appearance
    assert.equal(bay.shown, 'observed')
    assert.equal(bay.look!.from, '1926')
    assert.equal(bay.confidence.outline, 'approximate', 'the 2026 outline only marks its position in ' + year)
  }
  assert.equal(build(1938).drawn.filter((d) => d.appearance.shown === 'absent').length, 17)
  // By 1960 Bay Isle's 1952 look is not carried on, and no other building has a dated view.
  const sixties = build(1960)
  assert.ok(sixties.model.every((p) => p.ghost))
  assert.equal(sixties.drawn.find((d) => d.building === 'bld-0005')!.appearance.shown, 'unknown')
  assert.equal(sixties.drawn.find((d) => d.building === 'bld-0030')!.appearance.shown, 'earlier')
  assert.equal(sixties.drawn.find((d) => d.building === 'bld-0033')!.appearance.shown, 'unrecorded')
  // The Village Shops changed between dated views: 2015, 2022 and 2025 are drawn, the gaps are not.
  const shops = (year: number) => appearance('bld-0026', year)
  assert.deepEqual([2014, 2015, 2018, 2022, 2023, 2025, 2026].map((y) => shops(y).shown), ['unknown', 'observed', 'unknown', 'observed', 'unknown', 'observed', 'carried'])
  assert.notEqual(shops(2015).look, shops(2025).look)
  const now = build(present)
  assert.ok(now.drawn.every((d) => d.appearance.look), 'every building is drawn for the present')
  assert.ok(now.model.every((p) => !p.ghost))
  const bank = now.drawn.find((d) => d.building === 'bld-0019')!.appearance
  assert.equal(bank.label, 'Last seen April 2022')
  assert.equal(bank.confidence.outline, 'measured')
  assert.equal(bank.height!.level, 'measured')
  assert.ok(bank.since.some((c) => c.type === 'permit: storm repair'), 'the 2025 repair after the last view is flagged')
  assert.equal(appearance('bld-0019', 2023).height!.level, 'approximate', 'a 2025 survey height is approximate for 2023')
})

test('lettering always names a research business seen here that year', () => {
  for (const f of record)
    for (const look of f.looks)
      for (const item of look.faces.flatMap((face) => face.items))
        if (item.kind === 'sign') {
          const b = business(item.business)
          assert.ok(b, item.business)
          const names = [b.name, ...b.alternates].map(squash)
          assert.ok(names.some((n) => n.includes(squash(item.text))), `“${item.text}” is not ${b.name}`)
          assert.ok(village.occupancies.some((o) => o.business === item.business && o.building === f.building))
        }
  const allowed = new Set(record.flatMap((f) => f.looks.flatMap((l) => l.faces.flatMap((face) => face.items.flatMap((i) => (i.kind === 'sign' ? [squash(i.text)] : []))))))
  for (let year = first; year <= present; year++) {
    const { model } = build(year)
    for (const { ref, text } of letters(model)) {
      // Street numbers come from the research address. Little Palm is the one name outside the catalog.
      if (/^\d+$/.test(text) || (text === 'LITTLEPALMCAFÉ' && year === present)) continue
      assert.ok(allowed.has(squash(text)), `${text} in ${year}`)
      const item = record.find((f) => f.building === ref)!.looks.flatMap((l) => l.faces.flatMap((face) => face.items)).find((i) => i.kind === 'sign' && squash(i.text) === squash(text))
      assert.ok(item && item.kind === 'sign' && signed(item.business, ref!, year), `${text} lettered in ${year} without a sighting`)
    }
  }
  const now = letters(build(present).model).map((l) => l.text)
  for (const text of ['BankOZK', 'DAVISISLANDSPHARMACY', 'KIKI', 'FARRELL’S', 'MOLLYMALONE’S']) assert.ok(now.includes(text), text)
  // Duckweed was last seen in July 2024. Its sign is not lettered for 2026.
  assert.ok(!now.includes('DUCKWEEDURBANGROCERY'))
  assert.ok(letters(build(2024).model).some((l) => l.text === 'DUCKWEEDURBANGROCERY'))
  assert.ok(letters(build(2014).model).some((l) => l.text === 'HANDY'))
})

test('the street layout is furnished only from its first dated view', () => {
  assert.equal(furnished(yearOf(streetscape.from)! - 1), false)
  const plain: Model = []
  promenade(plain, 1960)
  assert.ok(plain.every((p) => !p.signs.length))
  assert.ok(plain.length <= 2, 'roadway and pavements only')
  const full: Model = []
  promenade(full, present)
  assert.ok(full.length > 6)
  // Stop-sign lettering sits on its sign, in scene coordinates like every face.
  const signs = full.flatMap((p) => p.signs)
  assert.equal(signs.length, 4)
  const [midX, , midZ] = world(length / 2, 0)
  for (const s of signs)
    for (const [x, y, z] of s.corners) {
      assert.ok(Math.hypot(x - midX, z - midZ) < length / 2 + 15, 'stop lettering off the street')
      assert.ok(y > 3 && y < 3.6)
    }
})

test('the present model has finite surfaces and stays inside the triangle budget', () => {
  const { model } = build(present)
  promenade(model, present)
  let triangles = 0
  for (const part of model) {
    for (const [paint, a, b, c, d] of part.faces) {
      assert.match(paint, /^#[a-f0-9]{6}$/i)
      for (const p of [a, b, c, d]) if (p) assert.ok(p.every(Number.isFinite))
      triangles += d ? 2 : 1
    }
    for (const s of part.signs) assert.ok(s.corners.flat().every(Number.isFinite))
  }
  assert.ok(triangles < 260000)
  // Every building part carries its research id and a mapped way for picking.
  for (const part of model.filter((p) => p.ref)) assert.ok(front(part.ref!)!.ways.includes(part.id))
})

test('the Blender exchange carries every part, camera and each building’s provenance', () => {
  const scene = exchange(present, data.buildings)
  // scripts/east_davis.py reads these keys.
  assert.deepEqual(Object.keys(scene), ['year', 'buildings', 'parts', 'cameras'])
  assert.equal(scene.year, present)
  assert.equal(scene.buildings.length, 18)
  for (const b of scene.buildings) {
    assert.match(b.id, /^bld-\d{4}$/)
    assert.ok(b.address && b.label && b.shown)
    assert.ok(b.views.length, b.id + ' names no view')
    assert.deepEqual(Object.keys(b.confidence).sort(), ['colour', 'facade', 'height', 'outline', 'position', 'signage'])
    assert.ok(scene.parts.some((p) => p.ref === b.id), b.id + ' has no parts')
  }
  for (const p of scene.parts) assert.ok(typeof p.name === 'string' && Number.isInteger(p.id) && Array.isArray(p.faces) && Array.isArray(p.signs))
  assert.equal(scene.cameras.length, 7)
  for (const [name, position, target, lens] of scene.cameras) assert.ok(name && position.length === 3 && target.length === 3 && lens > 20)
  // A past year exports its own state: plain blocks, no modern fronts.
  const past = exchange(1975, data.buildings)
  assert.ok(past.parts.filter((p) => p.ref).every((p) => p.ghost))
  assert.ok(past.buildings.every((b) => !b.views.length && b.height === null))
})
