import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { local, type AtlasData } from '../src/atlas/geo'
import { street, world, north, south, length } from '../src/atlas/street/route'
import { stops } from '../src/atlas/street/stops'
import { record, front } from '../src/atlas/street/record'
import { closedFrom, facing, isFront, measured, met, meetAt, reach, walls } from '../src/atlas/street/outline'
import { appearance, bays, signed, viewDates, firstYear, lastYear, furnished, streetscape } from '../src/atlas/street/looks'
import { buildings, nominal, shops } from '../src/atlas/street/fronts'
import { promenade, crossings, parking } from '../src/atlas/street/promenade'
import type { Model, Part } from '../src/atlas/street/parts'
import { planted, lane, young, lanternHeight, confidenceOf } from '../src/atlas/street/props'
import { survey, surveyed, surveySign } from '../src/content/streetscape'
import { inSurvey, placed, readable, soft, surveyedBuildings, undrawn, wording } from '../src/atlas/street/today'
import { exchange } from '../src/atlas/street/exchange'
import { village, building, business, partyWalls, openWalls, presenceIn, startOf, yearOf, first, present } from '../src/content/village'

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
    // Plant on the roof is small against the roof, so it stands above the roof's 98th percentile: it is checked on its own.
    const top = Math.max(...model.filter((p) => p.ref === f.building && p.name !== 'Rooftop units').flatMap((p) => p.faces.flatMap(([, ...v]) => v.map((c) => c![1]))))
    // Nothing rises more than a parapet above the tallest surveyed point. The survey's top is a 98th percentile, so a chimney,
    // a tower or a stepped front is not in it: a shop that has one gives the height the lidar itself has there as its `peak`.
    const peak = Math.max(survey.top! + 0.75, shops[f.building].peak ?? 0)
    assert.ok(peak <= survey.top! + 2.5, `${f.building} claims a peak of ${peak} m`)
    assert.ok(top - 0.76 <= peak, `${f.building} model top ${(top - 0.76).toFixed(2)} over lidar ${peak}`)
    // It does not fall far short of the eave either, which is measured from the ground beside the building.
    assert.ok(top - 0.76 >= (f.wall?.height ?? survey.edge!) - 0.15, `${f.building} model top ${(top - 0.76).toFixed(2)} under eave`)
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
        // The present look may carry the street survey, so looks are matched by their first view.
        const looks = front(id)!.looks
        const next = looks[looks.findIndex((l) => l.from === a.look!.from) + 1]
        if (next) assert.ok(year <= lastYear(a.look), `${id} carries a superseded look into ${year}`)
        // The survey is laid over the present look only.
        assert.equal(!!a.survey, year === present && surveyedBuildings.includes(id), `${id} ${year}`)
        if (year < present) assert.ok(looks.includes(a.look), `${id} wears an altered look in ${year}`)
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
    // Survey signs are their own parts and are checked in the survey test. They exist only today.
    const surveySigns = model.filter((p) => p.name.startsWith('Sign • '))
    assert.equal(surveySigns.length > 0, year === present, 'survey signs in ' + year)
    for (const { ref, text } of letters(model.filter((p) => !surveySigns.includes(p)))) {
      // Street numbers come from the research address. Two names are outside the catalog: Little Palm, and the name of the
      // house on the wall at the corner of the Bay Isle court, which is no business and stands in the photographs of 2006 and 2007.
      if (/^\d+$/.test(text) || (text === 'LITTLEPALMCAFÉ' && year === present)) continue
      if (ref === 'bld-0005' && year === present && ['BAYISLANDS', 'PLAZA', 'CIRCA1925'].includes(text)) continue
      assert.ok(allowed.has(squash(text)), `${text} in ${year}`)
      const item = record.find((f) => f.building === ref)!.looks.flatMap((l) => l.faces.flatMap((face) => face.items)).find((i) => i.kind === 'sign' && squash(i.text) === squash(text))
      assert.ok(item && item.kind === 'sign' && signed(item.business, ref!, year), `${text} lettered in ${year} without a sighting`)
    }
  }
  const now = letters(build(present).model).map((l) => squash(l.text))
  for (const text of ['bankozk', 'davisislands', 'pharmacy', 'kiki', 'farrells', 'mollymalones']) assert.ok(now.includes(text), text)
  // Duckweed is on the gable in the July 2024 survey view, inside the two years the survey is taken as the present.
  assert.ok(now.includes('duckweed'))
  // The record's own Duckweed sign is still held back: for 2025 it has no dated sighting.
  assert.ok(!letters(build(2025).model).some((l) => l.text === 'DUCKWEEDURBANGROCERY'))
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
  // Repeated props are drawn once and placed many times. What reaches the screen stays in budget too.
  const onScreen = model.reduce((n, p) => n + p.faces.reduce((k, f) => k + f.length - 3, 0) * (p.instances ? p.instances.length : 1), 0)
  assert.ok(onScreen < 300000, 'too many triangles on screen: ' + onScreen)
  // Every building part carries its research id and a mapped way for picking.
  for (const part of model.filter((p) => p.ref)) assert.ok(front(part.ref!)!.ways.includes(part.id))
})

test('the Blender exchange carries every part, camera and each building’s provenance', () => {
  const scene = exchange(present, data.buildings)
  // scripts/east_davis.py reads these keys.
  assert.deepEqual(Object.keys(scene), ['year', 'around', 'buildings', 'parts', 'cameras'])
  assert.equal(scene.year, present)
  assert.equal(scene.buildings.length, 18)
  for (const b of scene.buildings) {
    assert.match(b.id, /^bld-\d{4}$/)
    assert.ok(b.address && b.label && b.shown)
    assert.ok(b.views.length, b.id + ' names no view')
    assert.deepEqual(Object.keys(b.confidence).sort(), ['colour', 'facade', 'height', 'outline', 'position', 'signage'])
    assert.ok(scene.parts.some((p) => p.ref === b.id), b.id + ' has no parts')
    // A wall moved to the parcel line travels with the building, marked as an interpretation.
    assert.deepEqual(b.shared, appearance(b.id, present).shared)
    for (const w of b.shared) assert.equal(w.evidence, 'interpretation')
  }
  for (const p of scene.parts) assert.ok(typeof p.name === 'string' && Number.isInteger(p.id) && Array.isArray(p.faces) && Array.isArray(p.signs))
  assert.equal(scene.cameras.length, 10)
  // One view from each end of the boulevard, looking along it, and one from the air over the Village.
  const along = (name: string) => {
    const [, from, to] = scene.cameras.find((c) => c[0] === name)!
    return [street(from[0], from[2]), street(to[0], to[2]), from[1] - 0.76] as const
  }
  const [north, toSouth, northEye] = along('From the north end')
  const [south, toNorth, southEye] = along('From the south end')
  // Each stands on the brick crossing at its end of the Village blocks.
  assert.ok(north[0] < 9.5 && toSouth[0] > 100 && Math.abs(north[1]) < 3 && northEye < 2)
  assert.ok(south[0] > 337.1 && toNorth[0] < 246 && Math.abs(south[1]) < 3 && southEye < 2)
  const [above, down, high] = along('Over the Village')
  assert.ok(high > 100 && down[0] > 100 && down[0] < 250 && Math.abs(down[1]) < 10 && Math.hypot(above[0] - down[0], above[1] - down[1]) < 300)
  for (const [name, position, target, lens] of scene.cameras) assert.ok(name && position.length === 3 && target.length === 3 && lens > 20)
  // A past year exports its own state: plain blocks, no modern fronts.
  const past = exchange(1975, data.buildings)
  assert.ok(past.parts.filter((p) => p.ref).every((p) => p.ghost))
  assert.ok(past.buildings.every((b) => !b.views.length && b.height === null))
  assert.ok(past.buildings.every((b) => b.shared.length === 0))
  assert.equal(scene.buildings.filter((b) => b.shared.length).length, 11)
})

test('shared walls: neighbours meet on the parcel line, and the city outline is kept', () => {
  // The nine pairs the street survey found touching, by address. Each is tied to its survey row.
  const address = (id: string) => building(id)!.address.replace(' E Davis Blvd', '')
  assert.deepEqual(
    partyWalls.map((w) => address(w.a) + '/' + address(w.b)).sort(),
    ['202/210', '205/211', '210/212', '211/215', '212/218', '218/230', '230/232', '232/234', '234/238'],
  )
  for (const w of partyWalls) assert.match(w.survey ?? '', /^adj-62\d\d$/)
  // Real gaps stay open. So does 215/219: the owner's note says it touches, the survey could not
  // confirm it, and the disagreement is kept instead of being settled by the model.
  assert.deepEqual(
    openWalls.map((w) => [address(w.a) + '/' + address(w.b), w.status, w.disputed]),
    [
      ['201/205', 'gap', false],
      ['215/219', 'unclear', true],
      ['302/304', 'gap', false],
      ['311/337', 'gap', false],
      ['304/340', 'gap', false],
    ],
  )
  for (const w of openWalls)
    for (const id of [w.a, w.b]) {
      assert.ok(!met(front(id)!).shared.some((x) => x.with === (id === w.a ? w.b : w.a)), `${w.a}/${w.b} must stay apart`)
    }
  const span = (ring: number[][]) => [Math.min(...ring.map((p) => p[0])), Math.max(...ring.map((p) => p[0]))]
  for (const w of partyWalls) {
    assert.equal(w.evidence, 'interpretation')
    assert.ok(village.sources.some((s) => s.id === w.sources[0]), 'parcel source is cited')
    const [a, b] = [front(w.a)!, front(w.b)!]
    // The city outlines leave a slot between the pair. Research measured it; the model must not hide it.
    const slot = span(measured(b))[0] - span(measured(a))[1]
    assert.ok(slot > 0.3 && slot < 2.7, `${w.a}/${w.b} city outlines are ${slot.toFixed(2)} m apart`)
    // Set on the parcel line, the facing corners of both buildings lie on that one line: no slot, no overlap.
    const [[s1, d1], [s2, d2]] = w.line.map((c) => street(...local(c)))
    const line = (d: number) => s1 + ((s2 - s1) * (d - d1)) / (d2 - d1)
    const [ma, mb] = [met(a), met(b)]
    const on = (ring: number[][]) => ring.filter(([s, d]) => Math.abs(s - line(d)) < 1e-6)
    assert.ok(on(ma.ring).length >= 2 && on(mb.ring).length >= 2, `${w.a}/${w.b} both walls stand on the line`)
    assert.equal(on(measured(a)).length + on(measured(b)).length, 0, 'the city outlines were not already on it')
    // No corner of either building is left across the line from its own side.
    for (const [s, d] of ma.ring) assert.ok(s <= line(d) + 1e-6, `${w.a} crosses the line it shares with ${w.b}`)
    for (const [s, d] of mb.ring) assert.ok(s >= line(d) - 1e-6, `${w.b} crosses the line it shares with ${w.a}`)
    // Nothing moves farther than the stated reach, and each building records what was done to it.
    for (const [f, m, other] of [[a, ma, w.b], [b, mb, w.a]] as const) {
      const note = m.shared.find((x) => x.with === other)!
      assert.ok(note.moved > 0 && note.moved <= reach, `${f.building} moved ${note.moved} m`)
      assert.equal(note.evidence, 'interpretation')
      assert.equal(note.dataset, 'village-parcels-hcpa-2026.geojson')
      measured(f).forEach((c, i) => assert.ok(Math.abs(m.ring[i][0] - c[0]) <= reach && m.ring[i][1] === c[1]))
      assert.ok(appearance(f.building, present).shared.some((x) => x.with === other))
    }
  }
  // Street fronts that end at a shared wall end on the same line.
  for (const [north, south] of [['bld-0028', 'bld-0029'], ['bld-0020', 'bld-0022'], ['bld-0021', 'bld-0023']]) {
    const [a, b] = [front(north)!, front(south)!]
    const end = Math.max(...a.looks.at(-1)!.faces.map((f) => meetAt(a, f.to, f.wall)))
    const start = Math.min(...b.looks.at(-1)!.faces.map((f) => meetAt(b, f.from, f.wall)))
    assert.ok(Math.abs(end - start) < 0.06, `${north}/${south} fronts ${end.toFixed(2)} and ${start.toFixed(2)}`)
  }
  // 234 and 238 meet at the rear only. The open patio between their street fronts stays open.
  const oggi = front('bld-0029')!, bayIsle = front('bld-0005')!
  assert.equal(meetAt(oggi, 129.8, 19.6), 129.8)
  assert.equal(meetAt(bayIsle, 136.8, 17), 136.8)
  // The city outline in the record is untouched. Asked for without a year, the walls are the city's.
  for (const f of record) {
    assert.deepEqual(measured(f), building(f.building)!.outline.ring.slice(0, -1).map((c) => street(...local(c as [number, number]))))
    if (!f.solid && !f.clip) assert.deepEqual(walls(f), measured(f))
  }
  // Buildings with no listed neighbour keep the city outline exactly.
  for (const id of ['bld-0018', 'bld-0030', 'bld-0031', 'bld-0032', 'bld-0033', 'bld-0034']) {
    assert.deepEqual(met(front(id)!).shared, [])
    assert.deepEqual(walls(front(id)!, present), walls(front(id)!))
  }
})

test('shared walls: each closes from the year of its earliest dated evidence, and in no earlier year', () => {
  const address = (id: string) => building(id)!.address.replace(' E Davis Blvd', '')
  // What dates each pair: the month of a street view, or the lidar survey flown in January 2025.
  assert.deepEqual(
    partyWalls.map((w) => [address(w.a) + '/' + address(w.b), w.since, w.seenBy]),
    [
      ['202/210', '2022-04', 'street view'],
      ['210/212', '2022-04', 'street view'],
      ['212/218', '2022-04', 'street view'],
      ['218/230', '2022-04', 'street view'],
      ['230/232', '2022-04', 'street view'],
      ['232/234', '2025-01', 'lidar'],
      ['234/238', '2025-01', 'lidar'],
      ['205/211', '2025-01', 'lidar'],
      ['211/215', '2025-01', 'lidar'],
    ],
  )
  // The lidar date is the survey's own, and a street view is never dated later than research gives it.
  const flown = [...new Set(village.buildings.flatMap((b) => b.lidar.filter((l) => l.epoch === 2025).map((l) => l.asOf)))]
  assert.deepEqual(flown, ['2025-01'])
  for (const w of partyWalls) {
    assert.ok(w.since <= w.asOf, `${w.a}/${w.b} is dated after its own survey row`)
    if (w.seenBy === 'street view') assert.equal(w.since, w.asOf)
    else assert.equal(w.since, flown[0])
  }
  const years = [1960, 2015, 2021, 2022, 2023, 2024, 2025, present]
  for (const w of partyWalls) {
    const from = closedFrom(w)
    assert.equal(from, yearOf(w.since))
    const [[s1, d1], [s2, d2]] = w.line.map((c) => street(...local(c)))
    const line = (d: number) => s1 + ((s2 - s1) * (d - d1)) / (d2 - d1)
    for (const year of years) {
      const closed = year >= from
      for (const [id, other] of [[w.a, w.b], [w.b, w.a]]) {
        const f = front(id)!
        const label = `${id} beside ${other} in ${year}`
        // The rule, the appearance the interface reads and the drawn outline all agree.
        assert.equal(met(f, year).shared.some((x) => x.with === other), closed, label)
        assert.equal(appearance(id, year).shared.some((x) => x.with === other), closed, label)
        const onLine = met(f, year).ring.filter(([s, d]) => Math.abs(s - line(d)) < 1e-6).length
        assert.ok(closed ? onLine >= 2 : onLine === 0, label + ': ' + onLine + ' corners on the parcel line')
        for (const x of appearance(id, year).shared) {
          assert.equal(x.evidence, 'interpretation')
          assert.ok(yearOf(x.since)! <= year, label + ' uses evidence dated after the year shown')
        }
      }
    }
  }
  // Before the first dated evidence every building keeps the city outline, whatever is known today.
  for (const f of record)
    for (const year of [1960, 2015, 2021]) {
      assert.deepEqual(appearance(f.building, year).shared, [], `${f.building} in ${year}`)
      assert.deepEqual(walls(f, year), walls(f), `${f.building} in ${year}`)
    }
  // Six buildings have a closed wall from 2022, and eleven from 2025.
  const closedIn = (year: number) => record.filter((f) => appearance(f.building, year).shared.length).length
  assert.deepEqual(years.map(closedIn), [0, 0, 0, 6, 6, 6, 11, 11])

  // The drawn walls follow: 232 meets 230 from 2022 and 234 only from 2025.
  const ends = (id: string, year: number) => {
    const parts: Model = []
    buildings(parts, year, data.buildings)
    const stations = parts
      .filter((p) => p.ref === id && / (walls|form unknown)$/.test(p.name))
      .flatMap((p) => p.faces.flatMap((f) => (f.slice(1) as number[][]).map((c) => street(c[0], c[2])[0])))
    return [Math.min(...stations), Math.max(...stations)]
  }
  const pharmacy = (year: number) => ends('bld-0028', year)
  assert.ok(pharmacy(2021)[0] - pharmacy(2022)[0] > 0.3, 'the north wall of 232 reaches 230 from 2022')
  assert.ok(Math.abs(pharmacy(2022)[1] - pharmacy(2021)[1]) < 1e-6 && Math.abs(pharmacy(2024)[1] - pharmacy(2021)[1]) < 1e-6, 'its south wall stays put until 2025')
  assert.ok(pharmacy(2025)[1] - pharmacy(2024)[1] > 0.3, 'the south wall of 232 reaches 234 from 2025')
  // Today's walls are laid out on the lidar, which has this row about a meter north of the City's outline of 2025.
  pharmacy(present).forEach((end, i) => assert.ok(Math.abs(end - pharmacy(2025)[i]) < 1.6, `the walls of 232 end at ${end.toFixed(2)} today`))
  // 205 has no dated view of its own in 2025, so it is a plain block; its block still meets 211.
  assert.equal(appearance('bld-0020', 2025).shown, 'unknown')
  assert.deepEqual(appearance('bld-0020', 2025).shared.map((x) => x.with), ['bld-0022'])
  assert.ok(ends('bld-0020', 2025)[1] - ends('bld-0020', 2024)[1] > 0.3)
  // Both are drawn with ruled edges about 0.08 m proud of the wall, so the two meet within twice that.
  assert.ok(ends('bld-0022', 2024)[0] - ends('bld-0020', 2024)[1] > 0.7, 'the city outlines of 205 and 211 stand apart in 2024')
  assert.ok(Math.abs(ends('bld-0022', 2025)[0] - ends('bld-0020', 2025)[1]) < 0.2, '205 and 211 meet in 2025')
  // An exported earlier year carries its own dated walls, not the present ones.
  assert.equal(exchange(2023, data.buildings).buildings.filter((b) => b.shared.length).length, 6)
  assert.equal(exchange(2021, data.buildings).buildings.filter((b) => b.shared.length).length, 0)
})

test('the present street keeps the detail of the first street study', () => {
  const parts: Model = []
  buildings(parts, present, data.buildings)
  promenade(parts, present)
  const named = (name: RegExp) => parts.filter((p) => name.test(p.name))
  const triangles = (list: typeof parts) => list.reduce((n, p) => n + p.faces.reduce((k, f) => k + f.length - 3, 0), 0)
  // Every roof has the edge the lidar shows: a parapet that stands over the deck, or a metal edge flush with it.
  for (const f of record) {
    const shell = parts.find((p) => p.ref === f.building && / walls$/.test(p.name))!
    const { masses, ground } = shops[f.building]
    const heights = new Set(shell.faces.flatMap((face) => (face.slice(1) as number[][]).map((c) => (c[1] - 0.92 + ground).toFixed(2))))
    for (const m of masses) {
      assert.ok(heights.has(m.top[0].toFixed(2)), `${f.building} has no deck at ${m.top[0]} m`)
      for (const up of Object.values(m.up ?? {}).flat()) assert.ok(up > Math.min(...m.top) && heights.has((up + 0.03).toFixed(2)), `${f.building} has no parapet cap at ${up} m`)
    }
  }
  // Outdoor tables stand where the first study had them: 205–209, 210, 212, 218, the Village Shops, Oggi and Bay Isle.
  const seated = new Set(named(/^Outdoor seating$/).map((p) => p.ref))
  for (const id of ['bld-0020', 'bld-0021', 'bld-0023', 'bld-0025', 'bld-0026', 'bld-0029', 'bld-0005']) assert.ok(seated.has(id), id + ' has no tables')
  // The Oggi name stands in front of the shop wall, and 340 carries its number.
  const lettering = parts.flatMap((p) => p.signs.map((s) => ({ text: s.text, ref: p.ref, out: Math.abs(street(s.corners[0][0], s.corners[0][2])[1]) })))
  const sign = lettering.find((s) => s.text === 'OGGI')!
  assert.equal(sign.ref, 'bld-0029')
  assert.ok(shops['bld-0029'].walls[0] - sign.out > 0.02, 'the Oggi sign is hidden behind the shop wall')
  assert.ok(lettering.some((s) => s.text === '340' && s.ref === 'bld-0034'))
  // Street trees are as full as before the quality pass thinned them.
  const placed = (list: typeof parts) => list.reduce((n, p) => n + triangles([p]) * (p.instances ? p.instances.length : 1), 0)
  assert.ok(placed(named(/planting|tree|oak/i)) > 100000, 'street trees are thin')
  // None of this reaches a year before the looks were seen.
  const past: Model = []
  buildings(past, 2010, data.buildings)
  assert.equal(past.filter((p) => p.name === 'Outdoor seating').length, 0)
  assert.equal(past.flatMap((p) => p.signs).length, 0)
})


test('today\'s trees and street lights stand where the street survey puts them', () => {
  const model: Model = []
  promenade(model, present)
  // Trees are instances of three prototypes. Other repeated things (pickets, bulbs, bollards) are furniture.
  const prototypes = model.filter((p) => p.instances && !p.name.includes('fur-'))
  const copies = prototypes.flatMap((p) => p.instances!.map((i) => ({ part: p, ...i })))
  const trees = planted()
  // Every surveyed tree is accounted for: drawn once, or left out with a reason.
  assert.equal(trees.length, survey.trees.length)
  assert.equal(copies.length, trees.filter((t) => t.drawn).length)
  assert.equal(new Set(copies.map((c) => c.from.source)).size, copies.length)
  for (const t of trees) if (!t.drawn) assert.ok(t.note, t.tree.id + ' is left out without a reason')
  const outlines = record.map((f) => walls(f, present))
  const inside = (p: number[], ring: number[][]) => ring.reduce((hit, [a, b], i) => {
    const [e, f] = ring[(i + ring.length - 1) % ring.length]
    return b > p[1] !== f > p[1] && p[0] < ((e - a) * (p[1] - b)) / (f - b) + a ? !hit : hit
  }, false)
  for (const c of copies) {
    const row = survey.trees.find((t) => t.id === c.from.source)!
    const [x, , z] = c.at
    const [s, d] = street(x, z)
    // A copy stands within 2 m of the surveyed crown peak, never in a travel lane or inside a building.
    const [x0, z0] = local(row.at)
    assert.ok(Math.hypot(x - x0, z - z0) <= 2.001, row.id + ' moved too far')
    assert.ok(Math.abs(d) >= lane - 0.001, row.id + ' stands in a travel lane')
    assert.ok(!outlines.some((ring) => inside([s, d], ring)), row.id + ' stands inside a building')
    // Palms and broadleaf trees are separate prototypes.
    assert.equal(/^Palm/.test(c.part.name), row.kind === 'palm', row.id)
    // Size comes from lidar where it was measured. The scale keeps the prototype upright.
    assert.ok(c.scale.every((k) => k > 0.2 && k < 6), row.id + ' has an odd scale')
    assert.match(c.from.confidence, /^(measured|estimated|interpreted)$/)
    assert.ok(c.from.refs!.length && c.from.refs!.every((id) => survey.sources.some((src) => src.id === id)), row.id + ' cites nothing')
  }
  // The drawn height of each copy is the lidar height: check the tallest palm and a young inventory tree.
  const top = (p: Part) => Math.max(...p.faces.flatMap((f) => (f.slice(1) as number[][]).map((c) => c[1])))
  for (const c of copies) {
    const t = trees.find((x) => x.tree.id === c.from.source)!
    assert.ok(Math.abs(top(c.part) * c.scale[1] - t.height) < 0.01, t.tree.id + ' is drawn at the wrong height')
    if (t.tree.height == null) assert.equal(t.height, young.height)
  }
  // Lights: one part per survey row, at its surveyed height, in the form a dated view shows.
  const lights = model.filter((p) => /^Street light • lgt-/.test(p.name))
  assert.equal(lights.length, survey.lights.length)
  for (const l of survey.lights) {
    const part = lights.find((p) => p.from!.source === l.id)!
    assert.ok(Math.abs(top(part) - 0.76 - (l.height ?? lanternHeight)) < 0.35, l.id + ' is the wrong height')
    // A lidar candidate without a view is a plain pole and says so.
    assert.equal(part.from!.confidence, l.form === 'unverified' ? 'interpreted' : confidenceOf(l.evidence))
    if (l.form === 'unverified') assert.ok(part.faces.length <= 16, l.id + ' is drawn with detail nobody saw')
  }
  assert.ok(survey.lights.filter((l) => l.form !== 'unverified').length >= 4)
})

test('the street survey never reaches an earlier year', () => {
  assert.ok(surveyed(present))
  for (const year of [1926, 1975, 2010, 2022, 2025]) {
    assert.ok(!surveyed(year))
    const model: Model = []
    promenade(model, year)
    assert.equal(model.filter((p) => p.instances || p.from).length, 0, 'survey props drawn in ' + year)
  }
  // The years with dated views keep the first study's planting, read by eye.
  const before: Model = []
  promenade(before, 2024)
  assert.ok(before.some((p) => /planting/i.test(p.name) && p.faces.length > 1000))
  const today: Model = []
  promenade(today, present)
  assert.ok(!today.some((p) => p.name === 'Street planting'), 'by-eye planting mixed with the survey')
})

test('every surveyed sign is drawn, or left out for a stated reason, and letters only what was read', () => {
  const { model } = build(present)
  const parts = model.filter((p) => p.name.startsWith('Sign • '))
  const drawn = new Set<string>()
  for (const f of record) {
    const dated = f.looks.filter((l) => firstYear(l) <= present).at(-1)!
    for (const { item, wording: state } of placed(f.building, dated)) {
      const row = surveySign(item.sign)
      assert.ok(row, item.sign + ' is not a survey row')
      assert.equal(row.building, f.building, item.sign + ' is placed on the wrong building')
      drawn.add(item.sign)
      // Words come from the survey text, read in full, or are the name of the business it matched.
      for (const line of item.lines) assert.ok(inSurvey(line, item), `“${line}” was not read on ${item.sign}`)
      // A part exists for the sign and carries its source, date and confidence.
      const mine = parts.filter((p) => p.from!.source === item.sign && p.ref === f.building)
      assert.ok(mine.length, item.sign + ' has no part')
      for (const p of mine) {
        assert.match(p.from!.date, /^20\d\d-\d\d$/)
        assert.match(p.from!.confidence, /^(measured|estimated|interpreted)$/)
        assert.ok(p.from!.basis && p.from!.refs!.length)
      }
      const words = mine.flatMap((p) => p.signs.map((s) => s.text))
      // A panel left plain carries no words at all.
      if (!state.lettered) assert.ok(!item.lines.some((l) => words.includes(l)), item.sign + ' is lettered against the rule')
      else for (const line of item.lines) assert.ok(words.includes(line), `${item.sign} is missing “${line}”`)
    }
  }
  // Nothing is lettered that is not a placed line.
  for (const p of parts) for (const s of p.signs) assert.ok(inSurvey(s.text, { kind: 'survey', sign: p.from!.source, lines: [], z: 0, ink: '', business: businessFor(p.from!.source) }), s.text)
  // All 42 survey rows are accounted for.
  for (const row of survey.signs) assert.ok(drawn.has(row.id) !== !!undrawn[row.id], row.id + ' is neither drawn nor explained')
  assert.equal(drawn.size + Object.keys(undrawn).length, survey.signs.length)
  // The part of a name that was not read is never completed.
  assert.equal(readable('[...]RIJOUF RUST & PYLE PA').trim(), 'RUST & PYLE PA')
  assert.equal(readable('Island B[...] (script)').replace(/\s+/g, ' ').trim(), 'Island (script)')
  assert.ok(!inSurvey('Island Bistro', { kind: 'survey', sign: 'sgn-6213', lines: [], z: 0, ink: '' }))
  assert.ok(!inSurvey('Thai Island', { kind: 'survey', sign: 'sgn-6204', lines: [], z: 0, ink: '' }))
  // Words last seen in April 2022 with no later record stay off: the 218 awning and the 201 fascia.
  const state = (sign: string) => wording(placedAll().find((x) => x.item.sign === sign && x.item.lines.length)!.item)
  assert.equal(state('sgn-6204').lettered, false)
  assert.equal(state('sgn-6216').lettered, false)
  // A 2022 reading is lettered when the catalog still has the business here: the bank.
  assert.equal(state('sgn-6201').lettered, true)
  // Survey colours are muted, never brightened.
  assert.equal(soft('#808080'), '#808080')
  assert.notEqual(soft('#ff0000'), '#ff0000')
})
function placedAll() {
  return record.flatMap((f) => placed(f.building, f.looks.filter((l) => firstYear(l) <= present).at(-1)!))
}
function businessFor(sign: string) {
  return placedAll().find((x) => x.item.sign === sign && x.item.business)?.item.business
}

test('every Village business recorded for today has a sign or a stated gap', () => {
  const { model } = build(present)
  const words = model.flatMap((p) => p.signs.map((s) => ({ ref: p.ref, text: squash(s.text) })))
  const missing: string[] = []
  for (const o of village.occupancies) {
    const b = business(o.business)!
    const p = presenceIn(o, present)
    if (!p || p.presence !== 'definite' || !front(o.building)) continue
    const names = [b.name, ...b.alternates].map(squash)
    const here = words.filter((w) => w.ref === o.building)
    if (!here.some((w) => w.text.length > 3 && names.some((n) => n.includes(w.text) || w.text.includes(n)))) missing.push(`${o.building} ${b.name}`)
  }
  // Known gaps: a business the catalog has today whose sign no dated view or survey row shows.
  assert.deepEqual(missing.sort(), signGaps.slice().sort())
})
// The catalog calls 304 A “The Anchor Bar”. Both signs read “Anchor Tavern” (research conflict cfl-6207), and are drawn as read.
const signGaps: string[] = ['bld-0031 The Anchor Bar']
