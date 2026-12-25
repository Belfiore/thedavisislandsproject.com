// Homes that share their walls (scripts/rows.mjs, src/atlas/street/rows.ts) and the eight townhomes drawn by hand
// (src/atlas/street/townhomes.ts): each row stands as one building, with no slot between its homes, nothing opening in a
// wall two of them share, and one design from end to end.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
// @ts-expect-error: a plain ES module without types
import { byHand } from '../scripts/by-hand.mjs'
// @ts-expect-error: a plain ES module without types
import { alike, framed, joined, oneTone } from '../scripts/rows.mjs'
import { drawn } from '../src/atlas/street/models'
import { finishOf, type Face, type Model } from '../src/atlas/street/parts'
import { street, world } from '../src/atlas/street/route'
import { furnishRow } from '../src/atlas/street/rows'
import { dress, grade, island, standing } from '../src/atlas/street/surround'
import { models, rowPoint, townhomes } from '../src/atlas/street/townhomes'
import { islandBuildings } from '../src/content/island'
import { sceneBuildings, type SceneBuilding } from '../src/content/scene'
import { present } from '../src/content/village'
import { crest } from './support/crest'

type XY = [number, number]
const all: SceneBuilding[] = [...sceneBuildings, ...islandBuildings]
const looks = JSON.parse(readFileSync('data/scene/looks-2026.json', 'utf8')) as { buildings: Record<string, Record<string, { value: unknown } | null>> }
const rows = new Map<string, SceneBuilding[]>()
for (const b of all) if (b.look?.row) rows.set(b.look.group!, [...(rows.get(b.look.group!) ?? []), b])
for (const list of rows.values()) list.sort((p, q) => p.look!.row!.n - q.look!.row!.n)
const inside = ([x, y]: XY, ring: readonly XY[]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = [ring[i], ring[j]]
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit
  }
  return hit
}
/** Whether a place lies within the walls of a building: in its outside or a wing of it, and not in a court. */
const within = (p: XY, rings: readonly XY[][]) => rings.reduce((n, ring) => n + (inside(p, ring) ? 1 : 0), 0) % 2 === 1
const corners = ([, ...at]: Face) => at.filter((p) => p !== undefined) as (readonly number[])[]
const triangles = (faces: readonly Face[]) => faces.reduce((n, f) => n + corners(f).length - 2, 0)
/** What was drawn for a row, home by home. Each is drawn beside the others, so that it knows which of its walls they share. */
const scenes = new Map([...rows].filter(([, list]) => !townhomes.includes(list[0].id)).map(([name, list]) => {
  const model: Model = []
  island(model, list, present, false, true)
  return [name, list.map((b) => ({ b, mass: model.find((p) => p.name === 'Building • ' + b.id)!, extra: model.find((p) => p.name === 'Dressing • ' + b.id)! }))] as const
}))
/** The panels of a size among the faces: garage doors are 2.2 m high, front doors a hand less. */
const panels = (faces: readonly Face[], high: number, least: number, most: number) =>
  faces.filter((f) => {
    const at = corners(f)
    if (at.length !== 4) return false
    const heights = at.map((p) => p[1])
    const wide = Math.hypot(at[0][0] - at[1][0], at[0][2] - at[1][2])
    return Math.abs(Math.max(...heights) - Math.min(...heights) - high) < 0.015 && wide > least && wide < most
  }).length

test('rows built as one have a frame that runs from home to home, and the one look', () => {
  assert.ok(rows.size >= 24, `${rows.size} rows`)
  assert.ok([...rows.values()].flat().length >= 120)
  for (const [name, list] of rows) {
    assert.deepEqual(list.map((b) => b.look!.row!.n), list.map((_, i) => i), `${name}: a home is missing or counted twice`)
    for (const b of list) {
      const { of, from, to } = b.look!.row!
      assert.equal(of, list.length, name)
      const wide = Math.hypot(to[0] - from[0], to[1] - from[1]) / 10
      assert.ok(wide > 3 && wide < 40, `${b.id} is ${wide.toFixed(1)} m wide`)
    }
    for (const field of ['wall', 'trim', 'made', 'use'] as const) assert.equal(new Set(list.map((b) => b.look![field])).size, 1, `${name} differs in ${field}`)
    // And so it is drawn: a guess that gives way before the color of a roof gives way for the whole row.
    for (const tone of ['wall', 'rim'] as const) assert.equal(new Set(list.map((b) => dress(b)[tone])).size, 1, `${name} is painted in ${[...new Set(list.map((b) => dress(b)[tone]))]}`)
  }
})

test('two homes of a row stand wall to wall, with no slot between them and no overlap', () => {
  for (const [name, list] of rows)
    for (let i = 1; i < list.length; i++) {
      const [one, other] = [standing(list[i - 1]), standing(list[i])]
      let shared = 0
      for (const p of one)
        for (let k = 0; k < p.length; k++)
          for (const q of other)
            for (let j = 0; j < q.length; j++) {
              const [a, b, c, d] = [p[k], p[(k + 1) % p.length], q[j], q[(j + 1) % q.length]]
              const long = Math.hypot(b[0] - a[0], b[1] - a[1])
              if (long < 0.3) continue
              const [ux, uy] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
              const [e, f] = [c, d].map((o) => [(o[0] - a[0]) * ux + (o[1] - a[1]) * uy, (o[1] - a[1]) * ux - (o[0] - a[0]) * uy])
              if (Math.abs(e[1]) < 0.06 && Math.abs(f[1]) < 0.06 && e[0] > f[0]) shared += Math.max(0, Math.min(long, e[0]) - Math.max(0, f[0]))
            }
      assert.ok(shared > 3, `${name}: ${list[i - 1].id} and ${list[i].id} share ${shared.toFixed(1)} m of wall`)
    }
})

test('only what is recorded as attached was given shared walls', () => {
  const hand = byHand('roofs') as { buildings: Record<string, { walls?: unknown }> }
  for (const b of all) {
    if (!b.shape?.walls || hand.buildings[b.id]?.walls) continue
    assert.ok(looks.buildings[b.id]?.group?.value, `${b.id} is in no row and had its walls moved`)
  }
  // A house and the shed against it, or homes of two ages, are no row of like homes.
  assert.equal(alike([{ use: 'house', built: 1950 }, { use: 'outbuilding', built: 1950 }]), false)
  assert.equal(alike([{ use: 'townhouse', built: 1925 }, { use: 'townhouse', built: 1997 }]), false)
  assert.equal(alike([{ use: 'townhouse', built: 1980 }, { use: 'townhouse', built: 1981 }]), true)
})

test('nothing opens in a wall that two homes share', () => {
  let [seen, clear] = [0, 0]
  for (const [name, homes] of scenes)
    for (const { b, extra } of homes) {
      const own = standing(b)
      const others = homes.filter((o) => o.b !== b).map((o) => ({ rings: standing(o.b), low: o.b.height.eave }))
      for (const f of extra.faces) {
        if (finishOf(extra, f[0]) !== 'glass') continue
        const at = corners(f)
        const [lo, hi] = [Math.min(...at.map((p) => p[1])), Math.max(...at.map((p) => p[1]))]
        if (hi - lo < 0.4) continue
        const mid = street(at.reduce((n, p) => n + p[0], 0) / at.length, at.reduce((n, p) => n + p[2], 0) / at.length) as XY
        const [p, q] = [street(at[0][0], at[0][2]) as XY, street(at[1][0], at[1][2]) as XY]
        const long = Math.hypot(q[0] - p[0], q[1] - p[1])
        if (long < 0.2) continue
        // Half a metre out from the glass, which is drawn from left to right as it is seen from outside.
        const out: XY = [mid[0] + ((q[1] - p[1]) / long) * 0.55, mid[1] - ((q[0] - p[0]) / long) * 0.55]
        seen++
        if (!within(out, own)) clear++
        for (const o of others) assert.ok(!within(out, o.rings) || hi > o.low + 0.5, `${name}: a window of ${b.id} looks into the next home`)
      }
    }
  // And that the side looked at is the outside: only dormers and rooms on a roof look out over the home itself.
  assert.ok(seen > 1500 && clear > seen * 0.85, `${clear} of ${seen}`)
})

test('every home of a row has its way in, and like homes have like garages', () => {
  for (const [name, homes] of scenes) {
    const garages = homes.map(({ extra }) => panels(extra.faces, 2.2, 1.7, 5.2))
    for (const [i, { b, extra }] of homes.entries()) {
      const doors = extra.faces.filter((f) => finishOf(extra, f[0]) !== 'glass').length
      assert.ok(doors > 0 && [2.02, 2.04, 2.06, 2.08, 2.1, 2.12, 2.14, 2.16, 2.18].some((h) => panels(extra.faces, h, 0.72, 1.12)), `${b.id} has no front door`)
      assert.ok(garages[i] < 3, `${b.id} has ${garages[i]} garage doors`)
    }
    // The three rows round their courts, the two with garages behind and the two with garages before the house: one each.
    if (['row-city-665929', 'row-city-665937', 'row-city-665943', 'row-city-169196', 'row-city-238131', 'row-city-139259', 'row-city-366456'].includes(name)) assert.deepEqual(garages, garages.map(() => 1), name)
  }
})

test('the homes inside a row have the same windows, whether or not one is the mirror of the next', () => {
  const glass = ({ extra }: { extra: Model[number] }) => extra.faces.filter((f) => finishOf(extra, f[0]) === 'glass').length
  // The ends have a side to the open air and more windows for it. Rows whose homes are all of one plan are named.
  for (const name of ['row-city-169196', 'row-city-139259', 'row-city-366456', 'row-city-238131']) {
    const own = scenes.get(name)!.slice(1, -1).map(glass)
    assert.ok(Math.max(...own) - Math.min(...own) <= 3, `${name}: ${own}`)
    assert.ok(Math.min(...own) > 4, `${name}: ${own}`)
  }
})

test('the rows hold no broken corner, stay under what was measured and cost a phone little', () => {
  for (const [name, homes] of scenes)
    for (const { b, mass, extra } of homes) {
      for (const f of [...mass.faces, ...extra.faces]) for (const p of corners(f)) assert.ok(p.every(Number.isFinite), `${b.id} has a corner that is nowhere`)
      const highest = Math.max(...[...mass.faces, ...extra.faces].flatMap((f) => corners(f).map((p) => p[1])))
      // The chimneys of the row by the Village stand over its roofs as the lidar has them: up to 11.4 m. So does the pointed roof on
      // the corner of one home, up to 19.2 m, which the measured planes left out.
      assert.ok(highest < Math.max(crest(b), name === 'row-city-440650' ? 11.4 : b.id === 'city-359294' ? 19.2 : 0) + 1.3, `${b.id} rises to ${highest.toFixed(1)} of ${crest(b).toFixed(1)}`)
      const n = triangles(mass.faces) + triangles(extra.faces)
      assert.ok(n < 2600, `${b.id} is drawn in ${n} triangles`)
    }
})

test('a building in no row is left to the other rules', () => {
  const b = all.find((one) => one.look && !one.look.row)!
  assert.equal(furnishRow(undefined as never, b, [], undefined as never), undefined)
})

test('the walls of a row are laid on the line where its roofs meet', () => {
  // Two homes ten metres deep and six wide, drawn with a gap of a metre between them under a roof that runs on.
  const box = (x0: number, x1: number) => [[x0, 0], [x1, 0], [x1, 1000], [x0, 1000]]
  const home = (id: string, x0: number, x1: number, r0: number, r1: number) => ({ id, eave: 0, look: { front: 0, era: 'midcentury', use: 'townhouse' }, ring: box(x0, x1), faces: [[box(r0, r1).flatMap(([x, z]) => [x, z, 600])]] })
  const made = joined([home('one', 0, 600, 0, 650), home('other', 700, 1300, 650, 1300)], 'row-in-a-test') as Map<string, { walls: XY[][] }>
  const [one, other] = ['one', 'other'].map((id) => made.get(id)!.walls[0].map((p) => p[0]))
  assert.ok(Math.abs(Math.max(...one) - 650) <= 6, String(one))
  assert.equal(Math.max(...one), Math.min(...other))
  // Its frame runs from the left of the front, as it is seen from the street: from the east, where the front looks north.
  const members = [home('one', 0, 600, 0, 650), home('other', 700, 1300, 650, 1300)].map((m) => ({ ...m, ...made.get(m.id)! }))
  const frames = new Map(framed(members, 'row-in-a-test') as [string, { n: number; of: number; from: XY; to: XY }][])
  assert.deepEqual([frames.get('other')!.n, frames.get('one')!.n], [0, 1])
  assert.ok(frames.get('one')!.from[0] > frames.get('one')!.to[0])
})

test('roofs that differ by the noise of reading them are one color, and others keep their own', () => {
  const [a, b, c] = oneTone(['#a09a90', '#a29c93', '#5a3d30']) as (string | undefined)[]
  assert.equal(a, b)
  assert.ok(!c || c === '#5a3d30')
})

// The eight townhomes of 1997.
const row = townhomes.map((id) => all.find((b) => b.id === id)!)
const model: Model = []
for (const b of row) {
  const { wall, deck, slope, rim } = dress(b)
  drawn[b.id](model, 1, { wall, deck, tile: slope, trim: rim }, b)
}
const faces = model.flatMap((p) => p.faces)
/** A place of the scene on the row's own axes: along it from the north, out toward the street, and over the lawn. */
const back = (p: readonly number[]) => {
  const [o, u, v] = [rowPoint(0, 0, 0), rowPoint(1, 0, 0), rowPoint(0, 1, 0)]
  const d = [p[0] - o[0], p[2] - o[2]]
  return [d[0] * (u[0] - o[0]) + d[1] * (u[2] - o[2]), d[0] * (v[0] - o[0]) + d[1] * (v[2] - o[2]), p[1] - o[1]]
}
/** The corners of a home's outline as it lies under its roof, in the scene. */
const corner = (b: SceneBuilding) => standing(b)[0].map(([s, d]) => world(s, d, 0))

test('three rows have the roofs the lidar and the aerial show, home by home', () => {
  const ours = JSON.parse(readFileSync('data/scene/places/larger-buildings.json', 'utf8')) as { roofs: { buildings: Record<string, { faces: { h: number[]; kind?: string; color?: string }[]; walls?: unknown }> } }
  const roof = (id: string) => ours.roofs.buildings[id].faces
  const members = (name: string, n: number) => {
    const list = rows.get(name)!
    assert.equal(list.length, n, name)
    // Outlines given by hand would take a home out of the frame of its row.
    for (const b of list) assert.equal(ours.roofs.buildings[b.id].walls, undefined, b.id)
    return list.map((b) => b.id)
  }
  // Six homes of 2022: a level roof to each, one stair head over it, and white walls round it.
  for (const id of members('row-city-665952', 6)) {
    assert.equal(roof(id).filter((f) => !f.kind && f.h.every((h) => h === 9.9)).length, 1, id)
    assert.equal(roof(id).filter((f) => !f.kind && f.h.every((h) => h === 13.3)).length, 1, id)
    assert.ok(roof(id).filter((f) => f.kind === 'parapet').length >= 4, id)
  }
  // Five homes over the boulevard: each terrace has a floor of its own, and the third is brick red.
  const floors = members('row-city-149857', 5).map((id) => roof(id).filter((f) => !f.kind && f.h.every((h) => h === 10.3))[1].color!)
  assert.equal(new Set(floors).size, 5)
  const [red, green, blue] = [1, 3, 5].map((k) => parseInt(floors[2].slice(k, k + 2), 16))
  assert.ok(red > green * 1.4 && red > blue * 1.6, floors[2])
  // Five homes of 1976: no roof has more than its own two tones, and the first two are the darkest.
  const light = members('row-city-183006', 5).map((id) => {
    const tones = new Set(roof(id).filter((f) => !f.kind).map((f) => f.color!))
    assert.ok(tones.size <= 2, id)
    return parseInt([...tones][0].slice(1, 3), 16)
  })
  assert.ok(Math.max(light[0], light[1]) < Math.min(light[2], light[3], light[4]) - 30, light.join())
})

test('the street wall of the six homes has the windows the lidar shows, and no others', () => {
  const homes = scenes.get('row-city-665952')!
  const floor = world(0, 0, 0)[1]
  // Panes on that wall, by the plan of the row: how far along, and their foot over the ground of the home.
  const [at, u] = [[200.41, -996.79], [-0.1822, -0.9833]]
  for (const [n, { b, extra }] of homes.entries()) {
    const base = floor + grade(b)
    const wall = extra.faces.filter((f) => finishOf(extra, f[0]) === 'glass').flatMap((f) => {
      const p = corners(f).map(([x, y, z]) => [(x - at[0]) * u[0] + (z - at[1]) * u[1], (z - at[1]) * u[0] - (x - at[0]) * u[1], y - base])
      return p.every((q) => q[1] > 17.4 && q[1] < 19.2) ? [{ from: Math.min(...p.map((q) => q[0])), to: Math.max(...p.map((q) => q[0])), foot: Math.min(...p.map((q) => q[2])) }] : []
    })
    const row = (low: number, high: number) => wall.filter((q) => q.foot > low && q.foot < high)
    // A wide window on each upper floor, over three meters from end to end, and beside it a narrow one in all but the last home.
    for (const [low, high] of [[3.4, 4.05], [6.8, 7.05]]) {
      const wide = row(low, high)
      assert.ok(wide.length && Math.max(...wide.map((q) => q.to)) - Math.min(...wide.map((q) => q.from)) > 2.9, `home ${n}: no wide window from ${low} m`)
    }
    assert.equal(row(4.1, 4.5).length > 0, n < 5, `home ${n}`)
    assert.ok(row(1, 1.4).length > 0, `home ${n}: nothing on the ground floor`)
    assert.equal(row(5.7, 6.7).length, 0, `home ${n}: a window between its floors`)
  }
})

test('the corner home has its pointed roof and the arch over the drive, and the row by the park its pale strips', () => {
  const floor = world(0, 0, 0)[1]
  const [{ b, extra }] = scenes.get('row-city-220906')!.filter((one) => one.b.id === 'city-359294')
  const base = floor + grade(b)
  const slopes = extra.faces.filter((f) => finishOf(extra, f[0]) === 'metal-seam' && corners(f).some((p) => p[1] > base + 19))
  assert.equal(slopes.length, 4)
  const low = slopes.flatMap(corners).filter((p) => p[1] < base + 15.3)
  assert.ok(Math.max(...low.map((p) => p[0])) - Math.min(...low.map((p) => p[0])) < 6.5, 'the pointed roof is wider than it was measured')
  // Ten meters north-west of it the arch ends at the next row, with room for a car under it.
  const arch = extra.faces.flatMap((f) => corners(f)).filter((p) => p[0] < 197 && p[2] < -815 && p[1] > base + 5 && p[1] < base + 8.2)
  assert.ok(arch.length > 8, 'no arch')
  for (const { b: home, extra: part } of scenes.get('row-city-169196')!) assert.ok(part.faces.some((f) => f[0] === '#dbd9ce' && corners(f).every((p) => Math.abs(p[1] - floor - grade(home) - 4.21) < 0.01)), home.id)
})

test('what stands on the roof terraces stays within them', () => {
  for (const [name, level] of [['row-city-665952', 9.9], ['row-city-149857', 10.3]] as const) {
    const homes = scenes.get(name)!
    const chairs = homes.flatMap(({ b, extra }) => extra.faces.filter((f) => corners(f).every((p) => p[1] > level + 0.6 && p[1] < level + 3.1)).map((f) => ({ b, f })))
    assert.ok(chairs.length > 10, `${name}: nothing on the terraces`)
    for (const { b, f } of chairs) for (const p of corners(f)) assert.ok(p.every(Number.isFinite), b.id)
  }
})

test('the eight townhomes are drawn once, as one building under one roof', () => {
  assert.equal(row.length, 8)
  assert.ok(row.every(Boolean))
  assert.equal(new Set(model.map((p) => p.name)).size, model.length, 'a part was drawn twice')
  assert.deepEqual(model.map((p) => p.name.replace('Townhomes • ', '')).sort(), ['balconies and courts', 'front garden', 'garages', 'roof', 'walls'])
  // Each of the eight, and the garages no outline of theirs takes in, gives way to the one model.
  for (const id of [...townhomes, 'lid-+129+055']) assert.ok(models[id] && drawn[id] === models[id], id)
  for (const p of model) assert.match(p.from!.basis!, /No photograph of its walls is held/)
  const n = triangles(faces)
  assert.ok(n > 2000 && n < 40_000, `${n} triangles`)
  for (const f of faces) for (const p of corners(f)) assert.ok(p.every(Number.isFinite))
})

test('the townhomes stand on their outlines and no higher than the lidar has them', () => {
  const at = faces.flatMap((f) => corners(f).map(back))
  const [u, v, h] = [0, 1, 2].map((k) => at.map((p) => p[k]))
  assert.ok(Math.min(...u) > -2 && Math.max(...u) < 56.5, `${Math.min(...u)} to ${Math.max(...u)} along the row`)
  assert.ok(Math.min(...v) > -28 && Math.max(...v) < 9, `${Math.min(...v)} to ${Math.max(...v)} across it`)
  // The air conditioners stand on the flats, a meter high, and the survey's crest leaves out what is as small as they are.
  assert.ok(Math.max(...h) < Math.max(...row.map(crest)) + 1.2, `${Math.max(...h)} of ${Math.max(...row.map(crest))}`)
  const walls = model.find((p) => p.name.endsWith('walls'))!.faces.flatMap((f) => corners(f).map(back))
  assert.ok(Math.max(...walls.map((p) => p[2])) < Math.max(...row.map(crest)) + 0.3)
  // The outlines reach as far as the walls do at both ends, give or take the error of an outline.
  const city = row.flatMap((b) => corner(b)).map(back)
  assert.ok(Math.abs(Math.min(...city.map((p) => p[0])) - Math.min(...walls.map((p) => p[0]))) < 1.5)
  assert.ok(Math.abs(Math.max(...city.map((p) => p[0])) - Math.max(...walls.map((p) => p[0]))) < 1.5, `${Math.max(...city.map((p) => p[0]))} and ${Math.max(...walls.map((p) => p[0]))}`)
  // The two ends stand higher than the homes between them, and alike.
  const roof = model.find((p) => p.name.endsWith('roof'))!.faces.flatMap((f) => corners(f).map(back))
  const top = (from: number, to: number) => Math.max(...roof.filter((p) => p[0] > from && p[0] < to && p[1] < -1 && p[1] > -13).map((p) => p[2]))
  assert.ok(Math.abs(top(0, 6.5) - top(47.5, 54)) < 0.7, `${top(0, 6.5)} and ${top(47.5, 54)}`)
})

test('each townhome has its garage on the alley and its entry on the street', () => {
  const doors = model.find((p) => p.name.endsWith('garages'))!.faces.filter((f) => {
    const at = corners(f).map(back)
    if (at.length !== 4) return false
    const [u, h] = [at.map((p) => p[0]), at.map((p) => p[2])]
    return at.every((p) => Math.abs(p[1] - at[0][1]) < 0.02) && Math.abs(Math.max(...u) - Math.min(...u) - 4.88) < 0.03 && Math.max(...h) - Math.min(...h) > 1.9
  })
  const places = new Set(doors.map((f) => Math.round(corners(f).map(back).reduce((n, p) => n + p[0], 0) / 4)))
  assert.equal(places.size, 8, `garage doors at ${[...places]}`)
  assert.ok(doors.every((f) => back(corners(f)[0])[1] < -20), 'they are behind the courts')
  // The entries: eight doors a little under a metre wide, a metre back from the front, in pairs that mirror each other.
  const entries = model.find((p) => p.name.endsWith('walls'))!.faces.filter((f) => {
    const at = corners(f).map(back)
    const [u, h] = [at.map((p) => p[0]), at.map((p) => p[2])]
    return at.length === 4 && at.every((p) => Math.abs(p[1] - at[0][1]) < 0.01 && p[1] < -1 && p[1] > -2) && Math.abs(Math.max(...u) - Math.min(...u) - 0.96) < 0.02 && Math.max(...h) - Math.min(...h) > 2
  })
  assert.equal(entries.length, 8)
  const along = entries.map((f) => corners(f).map(back).reduce((n, p) => n + p[0], 0) / 4).sort((p, q) => p - q)
  for (const i of [1, 3, 5]) assert.ok(along[i + 1] - along[i] < along[i] - along[i - 1], `entries at ${along.map((p) => p.toFixed(1))}`)
})

test('the windows of the townhomes have bars that show, each door a lantern, and the bays end under their tile', () => {
  const walls = model.find((p) => p.name.endsWith('walls'))!
  const at = walls.faces.map((f) => ({ color: f[0], on: corners(f).map(back) }))
  // Bars a hand before the glass sink behind it unless they are drawn as metal, for the map sets matt faces back.
  const front = at.filter(({ on }) => on.every((p) => p[1] > -1.6 && p[1] < 0.4))
  const bars = front.filter(({ color, on }) => walls.finish?.[color] === 'metal' && Math.max(...on.map((p) => p[2])) - Math.min(...on.map((p) => p[2])) > 0.5)
  assert.ok(bars.length >= 24, `${bars.length} upright bars on the street front`)
  // The lanterns are the only dark iron on the front, beside the doors at the height of a head.
  const lamps = new Set(front.filter(({ color, on }) => color === '#3a3632' && on.every((p) => p[2] > 1.6 && p[2] < 3.6)).map(({ on }) => Math.round(on[0][0] / 0.8)))
  assert.ok(lamps.size >= 8, `${lamps.size} lanterns`)
  // Behind, no wall of a bay stands up through the slope of tile over it: no corner of a wall is higher than the roof there.
  const slopes = model.find((p) => p.name.endsWith('roof'))!.faces.map((f) => corners(f).map(back)).filter((on) => on.length > 3)
  const roofAt = (u: number, v: number) => {
    let high = -Infinity
    for (const on of slopes) for (const [a, b, c] of [[on[0], on[1], on[2]], [on[0], on[2], on[3]]]) {
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
      if (Math.abs(area) < 0.01) continue
      const [i, j] = [((u - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (v - a[1])) / area, ((b[0] - a[0]) * (v - a[1]) - (u - a[0]) * (b[1] - a[1])) / area]
      if (i > 0.02 && j > 0.02 && i + j < 0.98) high = Math.max(high, a[2] + (b[2] - a[2]) * i + (c[2] - a[2]) * j)
    }
    return high
  }
  const wide = at.filter(({ on }) => { const u = on.map((p) => p[0]); return Math.max(...u) - Math.min(...u) > 0.3 && on.every((p) => p[1] < -12 && p[1] > -17.5) })
  assert.ok(wide.length > 8, 'no bays')
  for (const { on } of wide) for (const [u, v, h] of on) { const roof = roofAt(u, v); assert.ok(roof === -Infinity || h < roof + 0.12, `a wall at ${u.toFixed(1)}, ${v.toFixed(1)} is ${h.toFixed(2)} m high under a roof at ${roof.toFixed(2)}`) }
})

test('the three marks before the townhomes that were read as road paint are gone', () => {
  const place = JSON.parse(readFileSync(new URL('../data/scene/places/townhomes.json', import.meta.url), 'utf8')) as { grounds: { cleared: { of: string[]; source: string; date: string; confidence: string }[] }; sources: Record<string, unknown> }
  const [row] = place.grounds.cleared.filter((r) => r.of.includes('paint'))
  assert.ok(row && row.source in place.sources && row.date && row.confidence === 'measured')
})

test('before the survey none of this is there', () => {
  for (const year of [1926, 1952, 1997]) {
    const then: Model = []
    island(then, islandBuildings.slice(0, 50), year, false, true)
    assert.equal(then.length, 0)
  }
})
