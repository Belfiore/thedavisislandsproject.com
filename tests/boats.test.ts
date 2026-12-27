// The boats of the harbour as drawn: hulls lofted from a few stations and shaded as curves, a
// plainer form of each for far off, and the two things the time of day will ask of them later
// (a boat away from her berth, and her lights). Every boat is scene dressing: none is a record,
// and these tests hold the drawing to the kinds, places, sizes and colours the harbour already had.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { local, type AtlasData } from '../src/atlas/geo'
import { across, berthed, cityBoats, cityDocks, closeTo, club, craft, curve, drawnFine, fair, gangways, lampGain, lengths, marina, plansOf, shapes, thin, type Craft, type Station } from '../src/atlas/marina'
import { ashore, berths } from '../src/atlas/docks'
import { shoreField } from '../src/atlas/water'

const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
const shore = shoreField(atlas.land.map((ring) => ring.map((p) => local(p) as [number, number])))
const kinds = Object.keys(craft) as Craft[]
const sloopStations: Station[] = [[0, 0.62, 0.95], [0.18, 0.86, 0.9], [0.42, 1, 0.9], [0.66, 0.84, 0.98], [0.86, 0.46, 1.1], [1, 0.04, 1.22]]

type Form = ReturnType<(typeof craft)[Craft]['form']>
const corners = (f: Form) => f.positions.length / 3
const corner = (list: number[], i: number): [number, number, number] => [list[i * 3], list[i * 3 + 1], list[i * 3 + 2]]
const most = (f: Form, pick: (p: [number, number, number]) => number, where: (p: [number, number, number]) => boolean = () => true) => {
  let best = -Infinity
  for (let i = 0; i < corners(f); i++) {
    const p = corner(f.positions, i)
    if (where(p)) best = Math.max(best, pick(p))
  }
  return best
}

test('boats: a faired curve runs through its points and never leaves the two it runs between', () => {
  const xs = [0, 0.18, 0.42, 0.66, 0.86, 1],
    ys = [0.62, 0.86, 1, 0.84, 0.46, 0.04]
  const at = curve(xs, ys)
  xs.forEach((x, i) => assert.ok(Math.abs(at(x) - ys[i]) < 1e-12, `at ${x}`))
  for (let i = 0; i + 1 < xs.length; i++)
    for (let k = 1; k < 40; k++) {
      const y = at(xs[i] + ((xs[i + 1] - xs[i]) * k) / 40)
      assert.ok(y >= Math.min(ys[i], ys[i + 1]) - 1e-12 && y <= Math.max(ys[i], ys[i + 1]) + 1e-12, `span ${i}, step ${k}: ${y}`)
    }
  // Smooth at a station: the curve arrives and leaves at one slope, where straight runs between stations made a corner.
  const slope = (x: number, way: number) => (at(x + way * 1e-5) - at(x)) / (way * 1e-5)
  for (const x of xs.slice(1, -1)) assert.ok(Math.abs(slope(x, 1) - slope(x, -1)) < 1e-3, `a corner at ${x}`)
  // The widest station is the widest point: nothing bulges past it.
  assert.ok(Math.abs(slope(0.42, 1)) < 1e-3)
})

test('boats: a hull keeps its stations, has more sections between them close to and four from far off', () => {
  const fine = fair(sloopStations, 2)
  // Each span in two, the span at the bow in three.
  assert.equal(fine.length, (sloopStations.length - 1) * 2 + 1 + 1)
  for (const s of sloopStations) assert.ok(fine.some((f) => f[0] === s[0] && f[1] === s[1] && f[2] === s[2]), `station ${s[0]} was moved`)
  for (let i = 1; i < fine.length; i++) assert.ok(fine[i][0] > fine[i - 1][0])
  for (const [, breadth, sheer] of fine) assert.ok(breadth > 0 && breadth <= 1 && sheer > 0.85 && sheer <= 1.22)
  assert.deepEqual(fair(sloopStations, 1), sloopStations)
  const far = thin(sloopStations)
  assert.equal(far.length, 4)
  assert.deepEqual(far[0], sloopStations[0])
  assert.deepEqual(far[3], sloopStations[5])
  assert.ok(far.some((s) => s[1] === 1), 'the widest section was dropped')
  assert.deepEqual(thin(sloopStations.slice(0, 4)), sloopStations.slice(0, 4))
})

// The paint of each kind: the hull and the stripe at its boot top. Those that have several deck plans have one for each: the photograph
// shows white hulls at the docks, where they were drawn cream, and none with the red band that every cruiser had.
const paints: Record<Craft, [side: string, stripe: string] | [side: string, stripe: string][]> = {
  sloop: ['#fbfaf8', '#274a68'],
  cruiser: [['#fbfaf8', '#2c4a63'], ['#fbfaf8', '#4b565d'], ['#fbfaf8', '#8f979a']],
  runabout: [['#fbfaf7', '#27506a'], ['#fbfaf7', '#7c868a'], ['#fbfaf7', '#3b4148'], ['#fbfaf7', '#5b7d92']],
  skiff: [['#e9e6da', '#55606a'], ['#f4f3ee', '#55606a']],
  racer: ['#f5f3ed', '#1f2a33'],
  dinghy: ['#f6f4ee', '#6b7780'],
  catamaran: ['#f5f4ef', '#3a5c74'],
  tender: ['#8d969a', '#3b4348'],
  kayak: ['#ffffff', '#ffffff'],
}
/** The deck plans of a kind, and the paint of one of them. */
const plans = (kind: Craft) => Array.from({ length: plansOf[kind] ?? 1 }, (_, i) => i)
const paintOf = (kind: Craft, plan: number) => (Array.isArray(paints[kind][0]) ? paints[kind][plan] : paints[kind]) as [side: string, stripe: string]

test('boats: every kind is its recorded length and beam, stands clear of the water, and faces the way it is lit', () => {
  for (const kind of kinds) {
    const { long, beam, form } = craft[kind]
    assert.ok(long >= lengths[kind][0] - 1e-9 && long <= lengths[kind][1] + 1e-9, `${kind} is modelled outside the lengths it is drawn at`)
    for (const [plan, afloat, fine] of plans(kind).flatMap((p) => [true, false].flatMap((a) => [true, false].map((n) => [p, a, n] as const)))) {
        const f = form({ fine, afloat, plan })
        const name = `${kind} ${plan}, ${fine ? 'close to' : 'far off'}, ${afloat ? 'afloat' : 'ashore'}`
        assert.ok(f.normals && f.normals.length === f.positions.length && f.colours.length === f.positions.length, name)
        // The bow is at half the length forward and the stern at half aft, and the hull is exactly its beam.
        assert.ok(Math.abs(most(f, (p) => p[0]) - long / 2) < 1e-9, `${name}: bow at ${most(f, (p) => p[0])}`)
        let stern = false
        for (let i = 0; i < corners(f); i++) if (Math.abs(f.positions[i * 3] + long / 2) < 1e-9) stern = true
        assert.ok(stern, `${name}: no stern at half the length`)
        assert.ok(Math.abs(most(f, (p) => Math.abs(p[2]), (p) => p[1] > 0.1) * 2 - beam) < 1e-9, `${name}: ${most(f, (p) => Math.abs(p[2]), (p) => p[1] > 0.1) * 2} wide, not ${beam}`)
        for (let i = 0; i < corners(f); i++) {
          const n = corner(f.normals!, i),
            p = corner(f.positions, i)
          assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-6, `${name}: a facing of length ${Math.hypot(...n)}`)
          // Whatever looks straight up, the ring of water apart, is a deck, a sole or a roof: above the water.
          if (n[1] > 0.95 && p[1] > 0.03) assert.ok(p[1] > 0.15, `${name}: a deck at ${p[1]}`)
        }
        // A triangle's front is the side its corners face, or the scene would light it from behind.
        for (let t = 0; t < f.triangles; t++) {
          const [a, b, c] = [corner(f.positions, t * 3), corner(f.positions, t * 3 + 1), corner(f.positions, t * 3 + 2)]
          const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
            v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
          const g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
          let facing = 0
          for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) facing += g[j] * f.normals![(t * 3 + k) * 3 + j]
          assert.ok(facing >= -1e-9, `${name}: triangle ${t} is wound against its facing`)
        }
        // Ashore the bottom shows, down to 0.3 m below the waterline. Afloat and far off it is not drawn.
        const lowest = -most(f, (p) => -p[1], (p) => Math.abs(p[0]) < long * 0.3)
        if (!afloat) assert.ok(lowest <= -0.3 + 1e-9, `${name}: no bottom`)
        if (afloat && !fine) assert.ok(lowest >= 0, `${name}: a bottom drawn under the water`)
        // The paint is the paint it had.
        const [side, stripe] = paintOf(kind, plan).map((hex) => new T.Color(hex))
        const has = (c: T.Color) => {
          for (let i = 0; i < corners(f); i++) if (Math.abs(f.colours[i * 3] - c.r) < 1e-9 && Math.abs(f.colours[i * 3 + 1] - c.g) < 1e-9 && Math.abs(f.colours[i * 3 + 2] - c.b) < 1e-9) return true
          return false
        }
        assert.ok(has(side), `${name}: the hull colour is gone`)
        if (fine) assert.ok(has(stripe), `${name}: the boot stripe is gone`)
      }
  }
})

test('boats: a hull is shaded as a curve, darker toward the water, and creased where it should be', () => {
  for (const [kind, plan] of kinds.flatMap((k) => plans(k).map((p) => [k, p] as const))) {
    const f = craft[kind].form({ plan })
    const low = new T.Color(paintOf(kind, plan)[0]).multiplyScalar(0.84)
    // The lower edge of the topsides: the hull colour, darkened where it meets the water.
    const at = new Map<string, [number, number, number][]>()
    for (let i = 0; i < corners(f); i++) {
      if (Math.abs(f.colours[i * 3] - low.r) > 1e-9 || Math.abs(f.colours[i * 3 + 1] - low.g) > 1e-9 || Math.abs(f.colours[i * 3 + 2] - low.b) > 1e-9) continue
      const p = corner(f.positions, i)
      if (Math.abs(p[1] - 0.13) > 1e-9) continue
      const key = p.map((v) => v.toFixed(6)).join()
      at.set(key, [...(at.get(key) ?? []), corner(f.normals!, i)])
    }
    // One facing where two panels of a side meet: no crease along the length. The transom and the stem keep theirs.
    let shared = 0
    for (const [key, facings] of at) {
      const sides = facings.filter((n) => Math.abs(n[0]) < 0.99)
      for (const n of sides) assert.ok(n[0] * sides[0][0] + n[1] * sides[0][1] + n[2] * sides[0][2] > 0.9999, `${kind}: a crease along the side at ${key}`)
      if (sides.length > 1) shared++
      // Leaning down toward the water, as a rounded bilge does.
      for (const n of sides) assert.ok(n[1] < 0, `${kind}: the lower topside does not turn under`)
    }
    assert.ok(shared >= 8, `${kind}: ${shared} shared corners along the sides`)
  }
})

test('boats: a few hundred triangles close to, a few dozen from far off, and the same outline', () => {
  for (const [kind, plan] of kinds.flatMap((k) => plans(k).map((p) => [k, p] as const)))
    for (const afloat of [true, false]) {
      const near = craft[kind].form({ fine: true, afloat, plan }),
        far = craft[kind].form({ fine: false, afloat, plan })
      assert.ok(near.triangles >= 120 && near.triangles <= 300, `${kind} close to: ${near.triangles}`)
      assert.ok(far.triangles >= 20 && far.triangles <= 90, `${kind} far off: ${far.triangles}`)
      assert.ok(far.triangles * 3 <= near.triangles, `${kind}: ${far.triangles} far off against ${near.triangles}`)
      // Changing from one to the other moves nothing that shows from far off: the same length, beam and height.
      for (const pick of [(p: number[]) => p[0], (p: number[]) => p[1]]) assert.ok(Math.abs(most(near, pick) - most(far, pick)) < 0.02, kind)
      assert.ok(Math.abs(most(near, (p) => Math.abs(p[2]), (p) => p[1] > 0.1) - most(far, (p) => Math.abs(p[2]), (p) => p[1] > 0.1)) < 1e-9, kind)
    }
  // A keelboat's mast is still the tallest thing afloat, and a boat at a mooring carries a lamp at its head.
  const top = (f: Form) => most(f, (p) => p[1])
  assert.ok(top(craft.sloop.form()) > 13 && top(craft.racer.form()) > 9.5 && top(craft.cruiser.form()) < 4.2)
  for (const kind of ['sloop', 'racer'] as const)
    for (const fine of [true, false]) {
      const plain = craft[kind].form({ fine }),
        moored = craft[kind].form({ fine, moored: true })
      assert.equal(plain.lamps.filter((l) => l.of === 'anchor').length, 0)
      assert.equal(moored.lamps.filter((l) => l.of === 'anchor').length, 1)
      assert.ok(top(moored) > top(plain) && top(moored) < top(plain) + 0.2)
    }
  // The cabins that can show a light have their windows marked, close to and far off.
  for (const kind of ['sloop', 'cruiser'] as const) for (const fine of [true, false]) assert.ok(craft[kind].form({ fine }).lamps.some((l) => l.of === 'cabin' && l.count >= 12), kind)
})

test('boats: a cruising catamaran and a hull under its cover keep to the same limits, and the cover hides the well', () => {
  for (const [name, { form, long, beam }] of Object.entries(shapes))
    for (const afloat of [true, false]) {
      const [near, far] = [true, false].map((fine) => form({ fine, afloat }))
      assert.ok(near.triangles >= 100 && near.triangles <= 380, `${name} close to: ${near.triangles}`)
      assert.ok(far.triangles >= 20 && far.triangles <= 90 && far.triangles * 3 <= near.triangles, `${name} far off: ${far.triangles} against ${near.triangles}`)
      const reach = most(near, (p) => p[0]) + most(near, (p) => -p[0])
      assert.ok(reach >= long * 0.96 && reach < long * 1.35, `${name} is ${reach.toFixed(1)} m long`)
      assert.ok(Math.abs(most(near, (p) => Math.abs(p[2])) - beam / 2) < 0.35, `${name} is ${(most(near, (p) => Math.abs(p[2])) * 2).toFixed(1)} m wide`)
    }
  // The one with her mast up under the cover is a keelboat ashore; the other is an open boat with none.
  assert.ok(most(shapes.tented.form(), (p) => p[1]) > 7 && most(shapes.covered.form(), (p) => p[1]) < 2.4)
})

test('boats: close to or far off is decided by how large a boat stands on the screen, with a margin', () => {
  // The map: 2,400 m top to bottom at zoom 1, in a view 760 pixels tall.
  const map = new T.OrthographicCamera(-2000, 2000, 1200, -1200, 1, 9000)
  const at = (zoom: number) => {
    map.zoom = zoom
    return across(map, 760, [])
  }
  assert.ok(Math.abs(at(1) - 760 / 2400) < 1e-9)
  assert.ok(!drawnFine(at(1), true), 'the whole island draws its boats close to')
  assert.ok(!drawnFine(at(6), false))
  for (const zoom of [11, 17, 20]) assert.ok(drawnFine(at(zoom), false), `zoom ${zoom}`)
  // Between the two figures the form stays what it was: no flicker at the threshold.
  const between = (closeTo.near + closeTo.far) / 2
  assert.ok(drawnFine(between, true) && !drawnFine(between, false) && closeTo.far < closeTo.near)
  // The walk: by the boat nearest to the eye.
  const eye = new T.PerspectiveCamera(55, 1.6, 0.2, 690)
  eye.position.set(0, 2, 0)
  eye.updateMatrixWorld()
  const far = across(eye, 760, [{ x: 400, z: 0 }, { x: 900, z: 300 }]),
    near = across(eye, 760, [{ x: 400, z: 0 }, { x: 0, z: 60 }])
  assert.ok(Math.abs(far - 760 / (2 * Math.hypot(400, 2) * Math.tan((55 * Math.PI) / 360))) < 1e-9)
  assert.ok(!drawnFine(far, false) && drawnFine(near, false))
})

test('boats: the harbour is the harbour it was, in one draw, within its budget', () => {
  const docks = marina(atlas, shore)
  const boats = docks.plan.boats
  // Behind the houses lie the boats that the lidar of January 2025 saw there, each at her place, her heading and her length
  // (data/scene/docks-2026.json), and none of the seventy or so that were once made up for them.
  const at = (b: { x: number; z: number }) => `${b.x},${b.z}`
  const seen = new Map(berths.map((b) => [b.at.join(), b]))
  const pier = new Set(berthed.map(([, x, z]) => `${x},${z}`))
  const home = boats.filter((b) => seen.has(at(b)))
  assert.equal(home.length, berths.length)
  for (const b of home) assert.ok(Math.abs(b.length - seen.get(at(b))!.long) < 1e-9 && b.turn === seen.get(at(b))!.turn && (b.ashore === 'lift') === seen.get(at(b))!.raised, at(b))
  // The eight at the pier of the Mirasol lie as the same lidar has them, clear of each other: no hull runs into the next.
  const eight = boats.filter((b) => pier.has(at(b)))
  assert.equal(eight.length, 8)
  const along = (b: (typeof boats)[number], k: number) => [b.x + Math.cos(b.turn) * b.length * k, b.z - Math.sin(b.turn) * b.length * k]
  for (const [i, a] of eight.entries()) for (const b of eight.slice(i + 1)) for (const k of [-0.4, 0, 0.4]) for (const l of [-0.4, 0, 0.4]) assert.ok(Math.hypot(along(a, k)[0] - along(b, l)[0], along(a, k)[1] - along(b, l)[1]) > 2.6, `${at(a)} runs into ${at(b)}`)
  // Others stand beside a house, at the ramp's lot or along the road at the south end, each on her trailer where the photograph has her (kind `boatsAshore` of the places set right by hand).
  // Eight until the second audit of December 2026: the row of trailers by the road, drawn empty until then, bears keelboats in the photograph.
  const parked = new Set(ashore.map((b) => b.at.join()))
  assert.equal(parked.size, 35)
  const keelboats = ashore.filter((b) => b.racer)
  assert.ok(keelboats.length === 26 && boats.filter((b) => parked.has(at(b)) && b.kind === 'racer').length === 26, `${keelboats.length} keelboats on trailers by the road`)
  for (const b of boats.filter((o) => parked.has(at(o)))) assert.ok(b.ashore === 'trailer' && !b.sailing && shore.toLand(b.x, b.z) === 0, at(b))
  const rest = boats.filter((b) => !seen.has(at(b)) && !pier.has(at(b)) && !parked.has(at(b)))
  // At the yacht club and in the basin before it lie the boats that the photograph shows there, each of them once, and no other
  // (data/scene/south-end-2026.json). Until phase 7 a rule filled its slips: 42 sailboats, two rows of racing boats and none ashore along the road.
  const recorded = [...club.berths, ...club.moorings, ...club.yard, ...club.hulls]
  assert.ok(recorded.length > 240, `${recorded.length} boats read at the club and in the basin`)
  for (const b of recorded) assert.equal(boats.filter((o) => o.x === b.x && o.z === b.z && o.kind === b.kind && o.length === b.length && o.turn === b.turn).length, 1, `${b.kind} at ${at(b)}`)
  const read = new Set(recorded.map(at))
  const others = rest.filter((b) => !read.has(at(b)) && b.x > 560 && b.z > 1180)
  assert.ok(others.every((b) => b.sailing || b.ashore), `${others.length} boats at the south end that no source shows`)
  // Nor does a kayak lie on the dog beach or drift off it with nobody in her: until phase 7 a rule laid nine of them there, and the photograph has none.
  assert.ok(!others.some((b) => b.kind === 'kayak'))
  // All of them are the same boats in the same places on every visit: their number by kind, and the sums of where and how they lie.
  const count: Record<string, number> = {}
  for (const b of rest) count[b.kind] = (count[b.kind] ?? 0) + 1
  // Six of them stood on the grass by the road in 2022 and were gone by the lidar of January 2025: four racing boats, a catamaran and a kayak.
  assert.deepEqual(count, { sloop: 138, racer: 45, tender: 7, cruiser: 24, runabout: 21, kayak: 3, dinghy: 37, skiff: 20, catamaran: 4 })
  const sum = (pick: (b: (typeof boats)[number]) => number) => rest.reduce((n, b) => n + pick(b), 0)
  // Three cruisers in the City's slips are as long as the photograph has them, 15 to 17.4 m, where every one was held to 12.5: that moved the sums a little.
  for (const [got, was] of [[sum((b) => b.x), 228265.0442], [sum((b) => b.z), 366992.9379], [sum((b) => b.length), 2567.053], [sum((b) => b.tone), 150.8067], [sum((b) => b.turn), -302.1731]])
    assert.ok(Math.abs(got - was) < 1e-3, `${got} was ${was}`)
  // The boats at moorings are the ones with a buoy, and none of them is ashore or in a slip.
  const moored = boats.filter((b) => b.moored)
  assert.equal(moored.length, docks.plan.buoys.length)
  assert.ok(moored.length >= 4 && moored.every((b) => !b.ashore && (b.kind === 'sloop' || b.kind === 'racer')))
  // One mesh and one draw for every boat, close to or far off: the two forms are two runs of it.
  const fleet = docks.group.getObjectByName('fleet') as T.Mesh
  const position = fleet.geometry.getAttribute('position')
  assert.equal(docks.cost.draws, 4)
  assert.equal(position.count, (docks.cost.fleet + docks.cost.far) * 3)
  assert.deepEqual(fleet.geometry.drawRange, { start: 0, count: docks.cost.fleet * 3 })
  // There are 436 boats where there were 262, for that many were seen, and each costs what it did: some 260 triangles close to, some 53 from far off.
  // From far off all of them together still cost less than the 30,270 that were drawn at every distance before there were two forms.
  assert.ok(docks.cost.fleet < boats.length * 262, `${docks.cost.fleet} triangles of boats close to`)
  // The second audit put 26 keelboats and a covered boat ashore where the trailers had been read as empty, and took six away: 24,216 was the bound before.
  assert.ok(docks.cost.far < boats.length * 56 && docks.cost.far < 30270 * 0.85, `${docks.cost.far} of ${boats.length} triangles of boats far off, where 30,270 were drawn at every distance`)
  for (const name of ['normal', 'color']) assert.equal(fleet.geometry.getAttribute(name).count, position.count)
  // A camera is sent the boats in its view and few others: all of them over the whole island, and none over the houses inland.
  const sent = (x: number, z: number, high: number) => {
    const camera = new T.OrthographicCamera(-high, high, high, -high, 1, 2000)
    camera.position.set(x, 900, z)
    camera.lookAt(x, 0, z)
    camera.updateMatrixWorld()
    ;(fleet.onBeforeShadow as unknown as (...a: unknown[]) => void)(undefined, undefined, undefined, camera)
    const { start, count } = fleet.geometry.drawRange
    assert.ok(start >= docks.cost.fleet * 3 && start + count <= position.count && count % 3 === 0, 'a shadow is cast by the plain form')
    return count / 3
  }
  assert.equal(sent(0, 0, 3000), docks.cost.far)
  assert.equal(sent(100, -200, 40), 0)
  const one = boats[0]
  const there = sent(one.x, one.z, 40)
  assert.ok(there > 0 && there < docks.cost.far, `${there} triangles round one boat`)
  // The same material as the decks and the piles: no shader of its own.
  assert.equal(fleet.material, (docks.group.getObjectByName('decks') as T.Mesh).material)
  docks.dispose()
})

test('the City’s docks at Marjorie Park: each float, way down and boat where the aerial and the lidar have it', () => {
  const plan = marina(atlas, shore).plan
  const land = atlas.land.map((ring) => ring.map((p) => local(p) as [number, number]))
  const within = (x: number, z: number, ring: [number, number][]) => ring.reduce((hit, [ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length]
    return az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax) ? !hit : hit
  }, false)
  // Those at the public ramp, on the island's other side, have a test of their own (shore.test.ts).
  const floats = plan.decks.filter((d) => d.of === 'concrete' && d.top < 0 && d.ring[0][0] < 600)
  assert.equal(floats.length, cityDocks.runs.length + cityDocks.rests.length + cityDocks.fingers.length)
  // Both of the map's lines are drawn as floats, and no pier of planks is left beside them.
  for (const id of [281708591, 281708601]) assert.deepEqual(plan.decks.filter((d) => d.mapped === id).map((d) => d.of), ['concrete'])
  // Every finger grows out of a long float, and nothing that floats lies on the land.
  const on = (x: number, z: number) => floats.some((d) => within(x, z, d.ring))
  for (const { root, tip } of cityDocks.fingers) {
    const along = (k: number): [number, number] => [root[0] + (tip[0] - root[0]) * k, root[1] + (tip[1] - root[1]) * k]
    assert.ok(floats.filter((d) => within(...along(0.06), d.ring) || within(...along(-0.02), d.ring)).length >= 2, `the finger at ${root} touches no float`)
  }
  for (const d of floats) for (const [x, z] of d.ring) assert.ok(!land.some((ring) => within(x, z, ring)), `a float ashore at ${x}, ${z}`)
  // The two docks of the east side, which the map lacks, are there: 74 m and 48 m of them.
  for (const [x, z] of [[436, -1009], [460, -943], [457, -981.5]]) assert.ok(on(x, z), `no dock at ${x}, ${z}`)
  // Each way down starts at the seawall or on a landing over a float, and ends on a float.
  assert.equal(gangways.length, 6)
  for (const { head, foot, from, to } of gangways) {
    assert.ok(shore.toLand(...head) <= 3 || on(...head), `the way down at ${head} starts over water`)
    assert.ok(on(...foot), `the way down to ${foot} ends in the water`)
    assert.ok(from >= to - 1e-9 || Math.abs(from - to) < 0.1)
  }
  // The piles are of concrete, stand in the water and at the floats, and the pumps stand on the long dock.
  const posts = plan.piles.filter((p) => p.of === 'concrete' && p.x < 600)
  assert.equal(posts.length, cityDocks.piles.length + cityDocks.fingers.length)
  for (const p of posts) assert.ok(on(p.x, p.z) || floats.some((d) => d.ring.some((_, i) => i > 0 && toLine([p.x, p.z], d.ring[i - 1], d.ring[i]) < 1.3)), `a pile adrift at ${p.x}, ${p.z}`)
  for (const g of plan.gear.filter((g) => g.kind !== 'hoist')) assert.ok(on(g.x, g.z), `a ${g.kind} in the water`)
  // Every boat lies beside a float, with its middle over open water, and no two hulls cross.
  const hulls = cityBoats.map(([kind, x, z, turn, length]) => ({ kind, x, z, length, ux: Math.cos(turn), uz: -Math.sin(turn), wide: (craft[kind].beam * length) / craft[kind].long }))
  for (const b of hulls) {
    assert.ok(plan.boats.some((o) => o.kind === b.kind && o.x === b.x && o.z === b.z && o.length === b.length))
    assert.ok(!on(b.x, b.z), `a ${b.kind} on a dock at ${b.x}, ${b.z}`)
    assert.ok(floats.some((d) => d.ring.some((_, i) => i > 0 && toLine([b.x, b.z], d.ring[i - 1], d.ring[i]) < 5)), `a ${b.kind} adrift at ${b.x}, ${b.z}`)
    for (const o of hulls)
      if (o !== b)
        for (const k of [-0.45, -0.2, 0, 0.2, 0.4]) {
          const [px, pz] = [b.x + b.ux * b.length * k - o.x, b.z + b.uz * b.length * k - o.z]
          assert.ok(Math.abs(px * o.ux + pz * o.uz) > o.length * 0.47 || Math.abs(px * o.uz - pz * o.ux) > o.wide / 2, `the ${b.kind} at ${b.x}, ${b.z} lies over the ${o.kind} at ${o.x}, ${o.z}`)
        }
  }
})
const toLine = (p: [number, number], a: [number, number], b: [number, number]) => {
  const [u, v] = [b[0] - a[0], b[1] - a[1]]
  const k = Math.min(1, Math.max(0, ((p[0] - a[0]) * u + (p[1] - a[1]) * v) / (u * u + v * v || 1)))
  return Math.hypot(p[0] - a[0] - u * k, p[1] - a[1] - v * k)
}

/** How many triangles of a mesh have any area. */
const drawn = (position: T.BufferAttribute | T.InterleavedBufferAttribute) => {
  const a = position.array as Float32Array
  let n = 0
  for (let t = 0; t < position.count / 3; t++) {
    const o = t * 9
    const u = [a[o + 3] - a[o], a[o + 4] - a[o + 1], a[o + 5] - a[o + 2]],
      v = [a[o + 6] - a[o], a[o + 7] - a[o + 1], a[o + 8] - a[o + 2]]
    if (Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) > 1e-12) n++
  }
  return n
}

test('boats: a boat that is away leaves her berth empty, and comes back exactly as she was', () => {
  const docks = marina(atlas, shore)
  const boats = docks.plan.boats
  const fleet = docks.group.getObjectByName('fleet') as T.Mesh
  const position = fleet.geometry.getAttribute('position') as T.BufferAttribute
  const before = Float32Array.from(position.array as Float32Array)
  const all = drawn(position),
    version = position.version
  // Nothing is away until something says so.
  assert.equal(docks.away(() => false), false)
  assert.equal(position.version, version)
  // A cruiser in a slip goes out: both her forms are gone, and nothing else moves.
  const out = boats.findIndex((b) => b.kind === 'cruiser' && !b.ashore)
  // With her go the lines she lay to, at most four of two triangles each.
  const model = craft.cruiser.form({ fine: true }).triangles + craft.cruiser.form({ fine: false }).triangles
  const hers = model + 8
  assert.equal(docks.away((i) => i === out), true)
  assert.ok(position.version > version)
  // A model has a few slivers of no area of its own, so the count falls by all of her that drew.
  const left = drawn(position)
  assert.ok(all - left > model - 12 && all - left <= hers, `${all - left} triangles gone of ${hers}`)
  let moved = 0
  const now = position.array as Float32Array
  for (let i = 0; i < now.length; i++) if (now[i] !== before[i]) moved++
  assert.ok(moved > 0 && moved <= hers * 9)
  // Asking again changes nothing, and says so.
  assert.equal(docks.away((i) => i === out), false)
  // She comes back to the same corners, to the last bit.
  assert.equal(docks.away(() => false), true)
  assert.deepEqual(Float32Array.from(position.array as Float32Array), before)
  // The whole fleet away: only the trailers of the boats that were ashore are left, in both forms.
  assert.equal(docks.away(() => true), true)
  const trailers = boats.filter((b) => b.ashore === 'trailer').length
  assert.equal(drawn(position), trailers * 72 * 2)
  assert.equal(docks.away(() => false), true)
  assert.deepEqual(Float32Array.from(position.array as Float32Array), before)
  docks.dispose()
})

test('boats: the lights are off by day to the last bit, and at night only windows and masthead lamps glow', () => {
  const docks = marina(atlas, shore)
  const boats = docks.plan.boats
  const fleet = docks.group.getObjectByName('fleet') as T.Mesh
  const colour = fleet.geometry.getAttribute('color') as T.BufferAttribute
  const position = fleet.geometry.getAttribute('position') as T.BufferAttribute
  const day = Float32Array.from(colour.array as Float32Array)
  const version = colour.version
  docks.lights(0)
  assert.equal(colour.version, version)
  assert.deepEqual(Float32Array.from(colour.array as Float32Array), day)
  docks.lights(1)
  const night = Float32Array.from(colour.array as Float32Array)
  assert.ok(colour.version > version)
  const lit: number[] = []
  for (let v = 0; v < colour.count; v++) if (night[v * 3] !== day[v * 3] || night[v * 3 + 1] !== day[v * 3 + 1] || night[v * 3 + 2] !== day[v * 3 + 2]) lit.push(v)
  // A small part of the fleet, warm, and brighter than any paint: it has to read under a night's light.
  assert.ok(lit.length > 200 && lit.length < colour.count * 0.03, `${lit.length} lit corners of ${colour.count}`)
  for (const v of lit) {
    const [r, g, b] = [night[v * 3], night[v * 3 + 1], night[v * 3 + 2]]
    assert.ok(r > 1 && r <= lampGain && r >= g && g >= b, `a light of ${r}, ${g}, ${b}`)
  }
  // Every lit corner belongs to a boat afloat: a cruiser or a sloop with someone aboard, or a boat at a mooring.
  const where = position.array as Float32Array
  const mayLight = boats.filter((b) => !b.ashore && (b.moored || b.kind === 'cruiser' || b.kind === 'sloop'))
  for (const v of lit) assert.ok(mayLight.some((b) => Math.hypot(b.x - where[v * 3], b.z - where[v * 3 + 2]) < b.length), 'a light on a boat that shows none')
  // Each boat at a mooring shows hers, high up.
  for (const b of boats.filter((o) => o.moored)) assert.ok(lit.some((v) => Math.hypot(b.x - where[v * 3], b.z - where[v * 3 + 2]) < 3 && where[v * 3 + 1] > 6), 'a moored boat without a lamp')
  // Not every cabin: some of the boats in slips are dark.
  const cabins = boats.filter((b) => !b.ashore && !b.moored && (b.kind === 'cruiser' || b.kind === 'sloop'))
  /** Whether a point lies over a boat's own deck: no two boats share a berth. */
  const over = (b: (typeof boats)[number], x: number, z: number) => {
    const [dx, dz] = [x - b.x, z - b.z]
    const k = b.length / craft[b.kind].long
    return Math.abs(dx * Math.cos(b.turn) - dz * Math.sin(b.turn)) <= b.length / 2 + 0.05 && Math.abs(dx * Math.sin(b.turn) + dz * Math.cos(b.turn)) <= (craft[b.kind].beam * k) / 2 + 0.05
  }
  const aboard = cabins.filter((b) => lit.some((v) => over(b, where[v * 3], where[v * 3 + 2]) && where[v * 3 + 1] < 4))
  assert.ok(aboard.length >= 5 && aboard.length < cabins.length * 0.6, `${aboard.length} of ${cabins.length} cabins lit`)
  // Dusk is half way, and day comes back exactly.
  docks.lights(0.5)
  const dusk = colour.array as Float32Array
  for (const v of lit.slice(0, 50)) assert.ok(Math.abs(dusk[v * 3] - (day[v * 3] + night[v * 3]) / 2) < 1e-5)
  docks.lights(0)
  assert.deepEqual(Float32Array.from(colour.array as Float32Array), day)
  // Out of range is held to the range.
  docks.lights(7)
  assert.deepEqual(Float32Array.from(colour.array as Float32Array), night)
  docks.lights(-1)
  assert.deepEqual(Float32Array.from(colour.array as Float32Array), day)
  docks.dispose()
})
