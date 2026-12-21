// Ships in the port (src/atlas/life/shipping.ts) and the port they sail in (src/atlas/port.ts):
// the chart's channel, a turn in the basin and nowhere else, never Seddon or Garrison Channel,
// hulls clear of the land and of one another, the cruise hours the brief gives, a cruise ship's
// tug and police boat with her all the way, and the island's own boats and aircraft kept clear of
// the ships once the far shores are drawn.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { instantOf, wallOf } from '../src/atlas/clock'
import { local, type AtlasData } from '../src/atlas/geo'
import { harbour, type XY } from '../src/atlas/marina'
import { enlarge, room } from '../src/atlas/life/index'
import { airLife } from '../src/atlas/life/airways'
import { shipSize } from '../src/atlas/life/models'
import { census, type Model } from '../src/atlas/life/schedule'
import { portHours, shipLife } from '../src/atlas/life/shipping'
import { waterLife } from '../src/atlas/life/waterways'
import { helipads } from '../src/atlas/street/surround'
import { islandBuildings } from '../src/content/island'
import { nearest, pathOf, place, pose } from '../src/atlas/paths'
import { ashore, barred, boatExits, dredged, portScene, type Port, type PortData } from '../src/atlas/port'
import { shoreField } from '../src/atlas/water'

const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
const port = portScene(JSON.parse(readFileSync('data/port/port.json', 'utf8')) as PortData)
const straight = portScene(JSON.parse(readFileSync('tests/fixtures/port-straight.json', 'utf8')) as PortData)
const land = atlas.land.map((ring) => ring.map((p) => local(p) as XY))
const island = shoreField(land)
const at = (year: number, month: number, day: number, hour: number, minute = 0) => instantOf({ year, month, day, hour, minute })
const size = shipSize as Record<string, { long: number; beam: number }>
const big = new Set(['liner', 'freighter', 'tanker', 'barge'])

type Hull = { model: string; id: number; x: number; z: number; turn: number; speed: number; fade: number; still: boolean; grow: number; ahead: number; own: boolean }
const list = census(64)
const afloat = (life: ReturnType<typeof shipLife>, sim: number): Hull[] => {
  list.clear()
  for (const stream of life.streams) stream.each(sim, list)
  return list.items
    .slice(0, list.n)
    .filter((s) => s.fade > 0.05)
    .map((s) => ({ model: s.model, id: s.id, x: s.x, z: s.z, turn: s.turn, speed: s.speed, fade: s.fade, still: s.still, grow: s.grow, ahead: s.ahead, own: s.own }))
}
/**
 * A hull as the far view draws it at its largest: as many times her size as a ship may be drawn, as
 * far as she takes it, and an escort as many times its own as it may be, where it is.
 */
const largest = (s: Hull): Hull & { by: number } => {
  const ship = 1 + (enlarge.ship.most - 1) * s.grow
  const by = s.own ? 1 + ((enlarge.escort.most[s.model as Model] ?? 1) - 1) * s.grow : ship
  return {
    ...s,
    x: s.x + Math.cos(s.turn) * s.ahead * (ship - 1),
    z: s.z - Math.sin(s.turn) * s.ahead * (ship - 1),
    by,
  }
}
/** The hull's corners and the middles of its sides and ends. */
const outline = (s: Hull, by = 1): XY[] => {
  const long = size[s.model].long * by,
    beam = size[s.model].beam * by
  const fx = Math.cos(s.turn),
    fz = -Math.sin(s.turn),
    rx = Math.sin(s.turn),
    rz = Math.cos(s.turn)
  return [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
  ].map(([a, b]): XY => [s.x + (fx * a * long) / 2 + (rx * b * beam) / 2, s.z + (fz * a * long) / 2 + (rz * b * beam) / 2])
}
/** A hull as a line down its middle and half its beam either side. */
const capsule = (s: Hull, by = 1) => {
  const long = size[s.model].long * by,
    beam = size[s.model].beam * by
  const half = (long - beam) / 2
  const fx = Math.cos(s.turn),
    fz = -Math.sin(s.turn)
  return { a: [s.x + fx * half, s.z + fz * half] as XY, b: [s.x - fx * half, s.z - fz * half] as XY, r: beam / 2 }
}
const toSegment = (p: XY, a: XY, b: XY) => {
  const l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2
  const t = l2 ? Math.min(1, Math.max(0, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l2)) : 0
  return Math.hypot(p[0] - a[0] - (b[0] - a[0]) * t, p[1] - a[1] - (b[1] - a[1]) * t)
}
const between = (h: ReturnType<typeof capsule>, k: ReturnType<typeof capsule>) =>
  Math.min(toSegment(h.a, k.a, k.b), toSegment(h.b, k.a, k.b), toSegment(k.a, h.a, h.b), toSegment(k.b, h.a, h.b)) - h.r - k.r
/**
 * The call a vessel is part of: a cruise ship with her tug (8 on) and police boat (11 on), and a
 * barge (1 on) with the tug that pushes her, go as one and are not counted against each other.
 */
const callOf = (s: Hull) => {
  const k = s.id % 16
  return s.id - k + (k >= 11 ? k - 11 : k >= 8 ? k - 8 : s.model === 'barge' ? k - 1 : k)
}
const together = (s: Hull, t: Hull) => callOf(s) === callOf(t)
const compass = (turn: number) => (((90 - (turn * 180) / Math.PI) % 360) + 360) % 360
const apart = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360
  return d > 180 ? 360 - d : d
}

/** Checks a week of a port's ships, a sample every `every` seconds. */
function week(h: Port, from: number, days: number, every: number) {
  const life = shipLife(h)
  const edge = { ...place(life.main, 0, pose(), 0) }
  const found = { ashore: 0, island: 0, barred: 0, outside: 0, closest: Infinity, most: {} as Record<string, number>, samples: 0, first: '', large: 0, largeFirst: '', largeClosest: Infinity, escorted: 0, escortGap: Infinity, escortLarge: Infinity, grown: 0, closestFirst: '', largePair: '' }
  for (let t = from; t < from + days * 86400000; t += every * 1000) {
    const ships = afloat(life, t)
    const counts: Record<string, number> = {}
    for (const s of ships) {
      counts[s.model] = (counts[s.model] ?? 0) + 1
      for (const [x, z] of outline(s)) {
        if (ashore(h, x, z)) found.ashore++
        if (h === port && island.toLand(x, z) <= 0) found.island++
        if (barred(h, x, z)) found.barred++
      }
      // Under way, a ship's middle is in the dredged channel: only beside her quay is it outside it.
      if (big.has(s.model) && !h.berths.some((b) => Math.hypot(b.at[0] - s.x, b.at[1] - s.z) < 100) && !dredged(h, s.x, s.z)) {
        found.outside++
        found.first ||= `${s.model} at ${Math.round(s.x)}, ${Math.round(s.z)}`
      }
    }
    for (const [model, n] of Object.entries(counts)) found.most[model] = Math.max(found.most[model] ?? 0, n)
    for (let i = 0; i < ships.length; i++)
      for (let j = i + 1; j < ships.length; j++)
        if (!together(ships[i], ships[j])) {
          const gap = between(capsule(ships[i]), capsule(ships[j]))
          if (gap < found.closest) {
            found.closest = gap
            found.closestFirst = `${ships[i].model} and ${ships[j].model} at ${Math.round(ships[i].x)}, ${Math.round(ships[i].z)} on ${new Date(t).toISOString()}`
          }
        }
    // Drawn at the largest the far view draws a ship, out in the cut: still on the water and clear of the others.
    const drawn = ships.map(largest)
    for (const s of drawn) {
      if (s.grow <= 0) continue
      found.grown++
      for (const [x, z] of outline(s, s.by))
        if (ashore(h, x, z) || (h === port && island.toLand(x, z) <= 0) || barred(h, x, z)) {
          found.large++
          found.largeFirst ||= `${s.model} drawn ${s.by.toFixed(2)} times at ${Math.round(s.x)}, ${Math.round(s.z)}`
        }
    }
    // A cruise ship under way has her tug and her police boat with her, as much there as she is, and drawn larger
    // as she is; only by the map's edge, ahead of her going off it or astern of her coming on, may one be fading.
    for (const s of ships) {
      if (s.model !== 'liner' || s.still) continue
      const party = ships.filter((t) => t !== s && together(s, t))
      const tug = party.find((t) => t.model === 'tug'),
        police = party.find((t) => t.model === 'police')
      const byEdge = Math.hypot(s.x - edge.x, s.z - edge.z) < 450
      for (const t of [tug, police]) if (t ? t.grow !== s.grow || t.fade > s.fade + 0.01 || (!byEdge && Math.abs(t.fade - s.fade) > 0.01) : !byEdge) found.escorted++
      // Kept off her and apart from each other, never through her, at true size and drawn at their largest.
      for (const t of party) {
        found.escortGap = Math.min(found.escortGap, between(capsule(s), capsule(t)))
        const a = largest(s),
          b = largest(t)
        if (s.grow > 0) found.escortLarge = Math.min(found.escortLarge, between(capsule(a, a.by), capsule(b, b.by)))
      }
      if (tug && police) found.escortGap = Math.min(found.escortGap, between(capsule(tug), capsule(police)))
    }
    for (let i = 0; i < drawn.length; i++)
      for (let j = i + 1; j < drawn.length; j++)
        if ((drawn[i].grow > 0 || drawn[j].grow > 0) && !together(drawn[i], drawn[j])) {
          const gap = between(capsule(drawn[i], drawn[i].by), capsule(drawn[j], drawn[j].by))
          if (gap < found.largeClosest) {
            found.largeClosest = gap
            found.largePair = `${drawn[i].model} and ${drawn[j].model} at ${Math.round(drawn[i].x)}, ${Math.round(drawn[i].z)}`
          }
        }
    found.samples++
  }
  return found
}

test('the line ships keep to runs in the dredged channel, clear of the land, and never in Seddon or Garrison Channel', () => {
  const life = shipLife(port)
  const P = pose()
  const far = shoreField(port.shores.flatMap((s) => s.rings))
  let out = 0,
    shut = 0,
    least = Infinity
  // From just inside the window's southern edge, where the chart's areas are cut off.
  for (let d = 5; d <= life.main.length; d += 10) {
    place(life.main, d, P, 0)
    if (!dredged(port, P.x, P.z)) out++
    if (barred(port, P.x, P.z)) shut++
    least = Math.min(least, far.toLand(P.x, P.z), island.toLand(P.x, P.z))
  }
  assert.equal(out, 0, 'every point of the line is in a dredged area')
  assert.equal(shut, 0, 'no point of the line is in Seddon or Garrison Channel')
  assert.ok(least >= 35, `the line keeps ${least.toFixed(0)} m from the land at the least`)
  assert.ok(life.main.length > 6000, 'the line runs from the open bay to the head of Ybor Channel')
  assert.deepEqual(
    port.barred.map((b) => b.name),
    ['Seddon Channel', 'Seddon Channel Turning Basin', 'Garrison Channel'],
  )
})

test('through a week every ship keeps off the land and out of Seddon and Garrison Channels, and clear of the others', () => {
  const found = week(port, at(2026, 12, 14, 0), 7, 15)
  assert.equal(found.ashore, 0, 'no hull is over the far shores')
  assert.equal(found.island, 0, 'no hull is over Davis Islands')
  assert.equal(found.barred, 0, 'no hull is in Seddon or Garrison Channel')
  assert.equal(found.outside, 0, `under way, every ship is in the dredged channel (${found.first})`)
  assert.ok(found.closest >= 20, `the hulls of two ships come ${found.closest.toFixed(1)} m apart at the least (${found.closestFirst})`)
  for (const [model, n] of Object.entries(found.most)) assert.ok(n <= room[model as Model], `${n} of ${model} at once, room for ${room[model as Model]}`)
  assert.ok((found.most.liner ?? 0) >= 3, 'three cruise ships lie in port together on the busiest days')
  // The far view's enlargement: taken out in the cut, and there the cut has room for it.
  assert.ok(found.grown > 1000, 'ships are drawn larger out in the cut')
  assert.equal(found.large, 0, `drawn at the largest, no hull reaches the land or Seddon or Garrison Channel (${found.largeFirst})`)
  assert.ok(found.largeClosest >= 10, `drawn at the largest, two ships come ${found.largeClosest.toFixed(1)} m apart at the least (${found.largePair})`)
  assert.equal(found.escorted, 0, 'under way, a cruise ship always has her tug and police boat with her, there as much as she is and drawn larger as she is')
  assert.ok(found.escortGap >= 3, `her escort keeps ${found.escortGap.toFixed(1)} m from her and from each other at the least`)
  assert.ok(found.escortLarge >= 10, `drawn at their largest out in the cut, her escort keeps ${found.escortLarge.toFixed(1)} m from her at the least`)
})

test("a cruise ship's escort moves between alongside and her line smoothly, and never through her or each other", () => {
  const life = shipLife(port)
  const day = Math.floor(at(2026, 12, 21, 12) / 86400000)
  const calls = life.callsOn(day).filter((c) => c.kind === 'cruise')
  const found = { fastest: 0, fastestAt: '', gap: Infinity, gapAt: '', large: Infinity, ashore: 0, ashoreAt: '', lined: 0, alongside: 0 }
  for (const call of calls) {
    const last = new Map<string, Hull>()
    for (const [from, to] of [
      [call.enter, call.alongside],
      [call.cast, call.gone],
    ])
      for (let t = from; t < to; t += 1000) {
        const party = afloat(life, t).filter((s) => callOf(s) === call.id)
        const liner = party.find((s) => s.model === 'liner')
        if (!liner) continue
        for (const s of party) {
          if (s === liner) continue
          // No faster over the water than a tug or a police launch goes, and so never from one place to another at a jump.
          const before = last.get(s.model)
          if (before && before.fade > 0.2 && s.fade > 0.2) {
            const speed = Math.hypot(s.x - before.x, s.z - before.z)
            if (speed > found.fastest) {
              found.fastest = speed
              found.fastestAt = `${s.model} at ${Math.round(s.x)}, ${Math.round(s.z)} on ${new Date(t).toISOString()}`
            }
          }
          last.set(s.model, s)
          const gap = between(capsule(liner), capsule(s))
          if (gap < found.gap) {
            found.gap = gap
            found.gapAt = `${s.model} on ${new Date(t).toISOString()}`
          }
          const a = largest(liner),
            b = largest(s)
          if (liner.grow > 0) found.large = Math.min(found.large, between(capsule(a, a.by), capsule(b, b.by)))
          for (const [x, z] of outline(b, b.by))
            if (ashore(port, x, z) || island.toLand(x, z) <= 0 || barred(port, x, z)) {
              found.ashore++
              found.ashoreAt ||= `${s.model} drawn ${b.by.toFixed(2)} times at ${Math.round(b.x)}, ${Math.round(b.z)}`
            }
          if (Math.abs(Math.cos(s.turn) * (s.x - liner.x) - Math.sin(s.turn) * (s.z - liner.z)) > 250) found.lined++
          else found.alongside++
        }
        const tug = party.find((s) => s.model === 'tug'),
          police = party.find((s) => s.model === 'police')
        if (tug && police) found.gap = Math.min(found.gap, between(capsule(tug), capsule(police)))
      }
  }
  assert.ok(calls.length >= 1, 'a cruise ship calls that day')
  assert.ok(found.lined > 1000 && found.alongside > 1000, `out in the cut on her line and in the harbour alongside (${found.lined} and ${found.alongside} seconds)`)
  assert.ok(found.fastest <= 7.5, `an escort moves ${found.fastest.toFixed(1)} m in a second at the most (${found.fastestAt})`)
  assert.ok(found.gap >= 3, `her escort keeps ${found.gap.toFixed(1)} m from her and from each other at the least (${found.gapAt})`)
  assert.ok(found.large >= 10, `drawn at their largest out in the cut, her escort keeps ${found.large.toFixed(1)} m from her at the least`)
  assert.equal(found.ashore, 0, `drawn at their largest, her escort is always on the water (${found.ashoreAt})`)
})

test('cruise ships come in early in the morning and sail in the afternoon, at least one every day', () => {
  const life = shipLife(port)
  for (let day = 14; day <= 27; day++) {
    const number = Math.floor(Date.UTC(2026, 11, day) / 86400000)
    const calls = life.callsOn(number).filter((c) => c.kind === 'cruise')
    const weekday = new Date(Date.UTC(2026, 11, day)).getUTCDay()
    assert.equal(calls.length, portHours.calls[weekday], `December ${day}: as many cruise ships as the day's calls`)
    assert.ok(calls.length >= 1, `December ${day}: a cruise ship calls`)
    for (const c of calls) {
      const alongside = wallOf(c.alongside),
        cast = wallOf(c.cast),
        enter = wallOf(c.enter)
      const minutes = (w: { hour: number; minute: number }) => w.hour * 60 + w.minute
      assert.ok(minutes(alongside) >= 6 * 60 && minutes(alongside) <= 7 * 60 + 30, `alongside about 7 AM, at ${alongside.hour}:${alongside.minute}`)
      assert.ok(minutes(enter) >= 5 * 60 && minutes(enter) < minutes(alongside), `comes onto the map before dawn's first light at the earliest, at ${enter.hour}:${enter.minute}`)
      assert.ok(minutes(cast) >= 15 * 60 && minutes(cast) <= 16 * 60, `casts off between 3 and 4 PM, at ${cast.hour}:${cast.minute}`)
      assert.equal(cast.day, alongside.day, 'a cruise ship sails the day she comes')
    }
  }
  // Every weekday from half past three to four a cruise ship is under way, leaving.
  for (let day = 14; day <= 18; day++) {
    let moving = 0
    for (let minute = 30; minute <= 60; minute += 2) moving = Math.max(moving, afloat(life, at(2026, 12, day, 15, minute)).filter((s) => s.model === 'liner' && s.speed > 0.2).length)
    assert.ok(moving >= 1, `December ${day}: a cruise ship is under way between 3:30 and 4 PM`)
  }
})

test('a ship is turned in the basin and nowhere else, goes stern first up to a berth beyond it, and lies bow out', () => {
  const life = shipLife(straight)
  const basin = straight.swing
  const main = pathOf(straight.line)
  const cruise = straight.berths.findIndex((b) => b.kind === 'cruise'),
    freighter = straight.berths.findIndex((b) => b.kind === 'freighter')
  // A day with both: the freighter calls on even days.
  const day = [20800, 20801].find((n) => life.callsOn(n).some((c) => c.kind === 'freighter'))!
  const calls = life.callsOn(day).filter((c) => c.berth === cruise || c.berth === freighter)
  assert.ok(calls.some((c) => c.berth === cruise) && calls.some((c) => c.berth === freighter), 'both berths are called at')
  for (const call of calls) {
    const berth = straight.berths[call.berth]
    let stern = 0,
      wrong = 0,
      crossways = 0,
      sharp = 0
    let last: number | undefined
    for (let t = call.enter; t < call.gone; t += 5000) {
      const s = life.fix(call, t)
      const fromBasin = Math.hypot(s.x - basin[0], s.z - basin[1])
      const fromBerth = Math.hypot(s.x - berth.at[0], s.z - berth.at[1])
      const { off } = nearest(main, s.x, s.z)
      // Away from the basin she is never crossways to the channel, and never comes round faster than two degrees a second.
      if (fromBasin > 150 && Math.min(apart(compass(s.turn), 0), apart(compass(s.turn), 180)) > 30) crossways++
      if (last !== undefined && fromBasin > 60 && apart(compass(s.turn), compass(last)) > 10) sharp++
      last = s.turn
      // Where she comes off the line for the basin, 420 m short of it and 464 m from its middle here, she is already turning.
      if (s.speed < 0.3 || off > 3 || fromBerth < 60 || fromBasin < 520) continue
      // On the line, a ship points up or down it: north of the basin before she is alongside, stern first (her bow south).
      const bearing = compass(s.turn)
      const north = s.z < basin[1] - 60,
        south = s.z > basin[1] + 60
      const inbound = t < call.alongside
      if (Math.min(apart(bearing, 0), apart(bearing, 180)) > 12) wrong++
      if (north && inbound) stern += apart(bearing, 180) < 12 ? 1 : 0
      if (south && inbound && call.berth === cruise) assert.ok(apart(bearing, 0) < 12, 'she comes up the cut bow first')
      if (!inbound) assert.ok(apart(bearing, 180) < 12, 'she leaves down the cut bow first')
    }
    assert.equal(wrong, 0, `${berth.id}: on the line she points along it`)
    assert.equal(crossways, 0, `${berth.id}: she is turned round only in the basin`)
    assert.equal(sharp, 0, `${berth.id}: elsewhere her heading changes gently`)
    if (call.berth === cruise) assert.ok(stern > 10, 'beyond the basin she goes stern first to her berth')
    const alongside = life.fix(call, (call.alongside + call.cast) / 2)
    assert.ok(Math.hypot(alongside.x - berth.at[0], alongside.z - berth.at[1]) < 0.5, 'alongside, she lies at her berth')
    assert.ok(apart(compass(alongside.turn), 180) < 0.5, 'and with her bow as her berth lies: out, down the cut')
  }
  const found = week(straight, at(2026, 12, 14, 0), 2, 10)
  assert.equal(found.ashore + found.barred + found.outside, 0, 'in the straight channel too no hull touches the land or the side channel')
})

test('a ship is where the time puts her, whatever was asked before', () => {
  const a = shipLife(port),
    b = shipLife(port)
  const times = Array.from({ length: 40 }, (_, i) => at(2026, 12, 19, 5) + i * 17 * 60000)
  const forward = times.map((t) => afloat(a, t))
  const backward = times
    .slice()
    .reverse()
    .map((t) => afloat(b, t))
    .reverse()
  assert.deepEqual(forward, backward)
  assert.ok(forward.some((ships) => ships.some((s) => s.model === 'liner' && !s.still)), 'some of those times a cruise ship is under way')
})

test('with the far shores drawn, the island’s boats keep off them and clear of the ships', () => {
  const rings = atlas.buildings.map((b) => b.p.map(local) as XY[])
  const nearby = (p: XY) => p[0] > 540 && p[1] > 1150
  const plan = harbour(
    land,
    island,
    [...atlas.areas.filter((a) => a.kind === 'pier').map((a) => ({ id: a.id, ring: a.p.map(local) as XY[] })), ...atlas.lines.filter((l) => l.kind === 'pier').map((l) => ({ id: l.id, line: l.p.map(local) as XY[] }))],
    rings.map((p): XY => [p.reduce((n, q) => n + q[0], 0) / p.length, p.reduce((n, q) => n + q[1], 0) / p.length]),
    { blocks: rings.filter((ring) => nearby(ring[0])), ways: atlas.lines.filter((l) => l.kind !== 'pier' && l.p.some((q) => nearby(local(q) as XY))).map((l) => l.p.map(local) as XY[]) },
  )
  const water = waterLife(land, island, plan, { field: shoreField(port.shores.flatMap((s) => s.rings)), exits: boatExits(port), ships: port.line })
  const ships = shipLife(port)
  const boats = census(960)
  let ashoreN = 0,
    least = Infinity,
    seen = 0
  // A Saturday: three cruise ships, and the most boats about.
  for (let t = at(2026, 12, 19, 5); t < at(2026, 12, 19, 21); t += 30000) {
    boats.clear()
    for (const stream of water.streams) stream.each(t, boats)
    const hulls = afloat(ships, t).map((s) => capsule(s))
    for (let i = 0; i < boats.n; i++) {
      const s = boats.items[i]
      if (s.fade < 0.05) continue
      seen++
      if (ashore(port, s.x, s.z)) ashoreN++
      for (const h of hulls) least = Math.min(least, toSegment([s.x, s.z], h.a, h.b) - h.r)
    }
  }
  assert.ok(seen > 1000, 'boats are about')
  assert.equal(ashoreN, 0, 'no boat is over the far shores')
  assert.ok(least >= 5, `a boat comes ${least.toFixed(1)} m from a ship's side at the least`)
  assert.ok(water.lane.every(([x, z]) => !ashore(port, x, z)), 'the lane is in the water')
  assert.ok(water.crossing.every(([x, z]) => !ashore(port, x, z)), 'the water taxi keeps to the water')
})

test('no aircraft flies low over the ship channel', () => {
  const air = airLife(atlas, () => 0.72, () => helipads(islandBuildings))
  const main = pathOf(port.line)
  const sky = census(60)
  let least = Infinity
  for (let t = at(2026, 12, 19, 0); t < at(2026, 12, 21, 0); t += 2000) {
    sky.clear()
    for (const stream of air.streams) stream.each(t, sky)
    for (let i = 0; i < sky.n; i++) {
      const s = sky.items[i]
      if (s.fade < 0.2 || s.model === 'rotor') continue
      if (nearest(main, s.x, s.z).off <= 60) least = Math.min(least, s.y)
    }
  }
  // The tallest ship's funnel stands 52 m above the water.
  assert.ok(least >= 65, `the lowest aircraft over the channel is ${least.toFixed(0)} m up`)
})
