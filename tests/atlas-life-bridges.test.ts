// What moves over the measured bridges, along Bayshore and under the two spans over the channel
// (src/atlas/life): everything stands on the surface it is on, comes and goes only at the far ends,
// keeps to its own part of the road, and does not run into what crosses its way. Reads
// public/bridges.json and public/port.json, which `npm run catalog` compiles.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { deckAt, type Bridges, type Deck } from '../src/content/bridges'
import { instantOf } from '../src/atlas/clock'
import { farRings } from '../src/atlas/far-shore'
import { local, type AtlasData } from '../src/atlas/geo'
import { room } from '../src/atlas/life'
import { boat } from '../src/atlas/life/models'
import { driven, gates, network, reach, travelled } from '../src/atlas/life/roads'
import { census, SECOND, type Seen, type Stream } from '../src/atlas/life/schedule'
import { streetLife } from '../src/atlas/life/traffic'
import { headroom, tall, underBridges, underEvery, waterLife } from '../src/atlas/life/waterways'
import { craft, harbour, type XY } from '../src/atlas/marina'
import { boatExits, portScene } from '../src/atlas/port'
import { shoreField, waterLevel } from '../src/atlas/water'

const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
const bridges = JSON.parse(readFileSync('public/bridges.json', 'utf8')) as Bridges
const streets = streetLife(atlas, undefined, bridges)
const at = (month: number, day: number, hour: number, minute = 0) => instantOf({ year: 2026, month, day, hour, minute })
/** The hours most is about: a Monday's two peaks, and a Saturday's morning and afternoon. */
const busy = [at(12, 21, 7), at(12, 21, 17), at(12, 19, 8), at(12, 19, 15)]
const HOUR = 3600 * SECOND
const list = census(1200)
const stream = (name: string) => streets.streams.find((s) => s.name === name)!
const from = (streams: Stream[], sim: number): Seen[] => {
  list.clear()
  for (const s of streams) s.each(sim, list)
  return list.items.slice(0, list.n)
}
const cars = ['cars arriving', 'cars leaving', 'cars along Bayshore'].map(stream)
const afoot = stream('people on the bay walk'),
  wheels = stream('cyclists along Bayshore')
const deck = (id: string) => bridges.decks.find((d) => d.id === id)!
const [south, north] = [deck('bridge-south'), deck('bridge-north')]

/** The deck's height at a place, asked only where the place is near the deck at all. */
const boxes = new Map(
  bridges.decks.map((d) => {
    const xs = d.rows.map((r) => r[1]),
      zs = d.rows.map((r) => r[3])
    return [d, [Math.min(...xs) - 9, Math.max(...xs) + 9, Math.min(...zs) - 9, Math.max(...zs) + 9]]
  }),
)
const heightOn = (d: Deck, x: number, z: number) => {
  const [west, east, top, foot] = boxes.get(d)!
  return x < west || x > east || z < top || z > foot ? undefined : deckAt(d, x, z, 0)
}
/** How far a place is across a deck, along with the row it is at: negative to the left of the middle. */
const across = (d: Deck, x: number, z: number) => {
  const row = d.rows.reduce((m, r) => (Math.hypot(r[1] - x, r[3] - z) < Math.hypot(m[1] - x, m[3] - z) ? r : m))
  return { row, off: (x - row[1]) * row[4] + (z - row[3]) * row[5], on: Math.abs((x - row[1]) * row[5] - (z - row[3]) * row[4]) < 2 }
}
/** The height of a carriageway of the boulevard at a place, as deckAt() has a deck's: undefined off its edges. */
const boulevardAt = (x: number, z: number): number | undefined => {
  if (z > -1400) return undefined
  for (const { rows } of bridges.bayshore.carriageways)
    for (let i = 0; i + 1 < rows.length; i++) {
      const a = rows[i],
        b = rows[i + 1]
      if (Math.abs(x - a[1]) > 14 || Math.abs(z - a[3]) > 14) continue
      const dx = b[1] - a[1],
        dz = b[3] - a[3]
      const t = ((x - a[1]) * dx + (z - a[3]) * dz) / (dx * dx + dz * dz)
      if (t < 0 || t > 1) continue
      const mix = (k: number) => (a[k] as number) + ((b[k] as number) - (a[k] as number)) * t
      const off = (x - mix(1)) * mix(4) + (z - mix(3)) * mix(5)
      if (off < mix(6) || off > mix(7)) continue
      return off < 0 ? mix(2) + (mix(8) - mix(2)) * Math.min(1, off / Math.min(-0.5, mix(6))) : mix(2) + (mix(9) - mix(2)) * Math.min(1, off / Math.max(0.5, mix(7)))
    }
  return undefined
}
/** The measured road under a car: the uppermost where one lies over another, no higher than the car itself could be on. */
const roadAt = (s: Seen) => {
  const found = [...bridges.decks.map((d) => heightOn(d, s.x, s.z)), boulevardAt(s.x, s.z)].filter((y): y is number => y !== undefined && Math.abs(y - s.y) < 2)
  return found.length ? Math.max(...found) : undefined
}
const land = atlas.land.map((ring) => ring.map((p) => local(p) as XY))
const shore = shoreField(land)
const joint = (name: string) => {
  const j = streets.net.named.get(name)!
  return [streets.net.x[j], streets.net.z[j]] as const
}
/** The far ends of the map, where those who come and go do so. */
const far = [...bridges.gates.on, ...bridges.gates.off, 'walk-south-west', 'walk-downtown'].map(joint)
const toFar = (s: { x: number; z: number }) => Math.min(...far.map(([x, z]) => Math.hypot(s.x - x, s.z - z)))
/** Off the island: over the water, and on Bayshore beyond it. */
const abroad = (s: { x: number; z: number }) => shore.toLand(s.x, s.z) > 2

/** Half the length and half the breadth of what is on the road. */
const halves = (s: Seen): [number, number] => (s.model === 'pickup' ? [2.8, 0.95] : s.model === 'cyclist' ? [0.85, 0.3] : s.small ? [0.25, 0.25] : [2.3, 0.9])
/** Whether two of them stand in the same place: their outlines, turned as each is, have no gap between them. */
const touch = (a: Seen, b: Seen) => {
  const dx = b.x - a.x,
    dz = b.z - a.z
  if (Math.abs(a.y - b.y) > 1.5 || Math.hypot(dx, dz) > 6) return false
  const [A, B] = [halves(a), halves(b)]
  for (const turn of [a.turn, b.turn])
    for (const [ux, uz] of [
      [Math.cos(turn), -Math.sin(turn)],
      [Math.sin(turn), Math.cos(turn)],
    ]) {
      const reach = (s: Seen, [long, wide]: [number, number]) => Math.abs(Math.cos(s.turn) * ux - Math.sin(s.turn) * uz) * long + Math.abs(Math.sin(s.turn) * ux + Math.cos(s.turn) * uz) * wide
      if (Math.abs(dx * ux + dz * uz) >= reach(a, A) + reach(b, B)) return false
    }
  return true
}

test('the bridges join the streets, and the map ends beyond them', () => {
  const net = network(atlas, travelled, 90, undefined, bridges)
  // The far side's own junctions: three to come in by and three to leave by.
  const gate = gates(net)
  const named = (list: string[]) => list.map((name) => net.named.get(name)).sort()
  assert.deepEqual(gate.on.slice().sort(), named(bridges.gates.on))
  assert.deepEqual(gate.off.slice().sort(), named(bridges.gates.off))
  // From each way on to the island by a bridge a car reaches the streets and the hospital, and from there each way off.
  const isDriven = (e: { kind: string }) => (driven as string[]).includes(e.kind)
  const home = net.x.reduce((best, x, j) => (Math.hypot(x - 140, net.z[j] + 700) < Math.hypot(net.x[best] - 140, net.z[best] + 700) && net.at[j].some((i) => net.edges[i].kind === 'residential') ? j : best), 0)
  for (const name of ['hyde-park', 'south-west']) assert.ok(Number.isFinite(reach(net, net.named.get(name)!, true, isDriven).cost[home]), `no way from ${name}`)
  for (const name of ['plant', 'downtown']) assert.ok(Number.isFinite(reach(net, net.named.get(name)!, false, isDriven).cost[home]), `no way to ${name}`)
  // Nobody comes in by the way out, and the other carriageway of the boulevard never leads to the island.
  for (const name of ['plant', 'downtown', 'south-west-back', 'downtown-back']) assert.ok(!Number.isFinite(reach(net, net.named.get(name)!, true, isDriven).cost[home]), `${name} leads in`)
  // The flat stubs they take the place of are gone, and without the bridges they are there as before.
  const before = network(atlas, travelled)
  const lines = atlas.lines.filter((l) => bridges.instead.includes(l.id))
  assert.ok(lines.length >= 4)
  for (const l of lines) {
    const on = (n: typeof net) => l.p.slice(0, -1).filter((p, i) => {
      const [a, b] = [local(p), local(l.p[i + 1])]
      const [x, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      return Math.hypot(a[0] - b[0], a[1] - b[1]) > 12 && n.edges.some((e) => !e.across && e.line.some((q, k) => k > 0 && Math.abs(Math.hypot(q[0] - x, q[1] - z) + Math.hypot(e.line[k - 1][0] - x, e.line[k - 1][1] - z) - Math.hypot(q[0] - e.line[k - 1][0], q[1] - e.line[k - 1][1])) < 0.01))
    }).length
    assert.equal(on(net), 0, `way ${l.id} is still there`)
  }
  for (const name of ['plant', 'hyde-park', 'join']) assert.ok(!before.named.has(name))
  assert.ok(before.edges.every((e) => !e.over && !e.y && !e.across))
})

test('a car stands on the road under it, leans with it, and casts its shadow on it', () => {
  let on = 0,
    off = 0,
    sloped = 0
  const wrong: string[] = []
  for (const hour of busy)
    for (let t = 0; t < HOUR; t += 12 * SECOND)
      for (const s of from(cars, hour + t)) {
        const y = roadAt(s)
        if (y === undefined) {
          // Between two decks where they fork, the survey has neither road for a few meters.
          if (abroad(s)) off++
          continue
        }
        on++
        const above = s.y - y
        // The survey has a step of 22 cm where the ramp from Bayshore meets the south bridge. No wheel climbs that: there the cars are eased over it.
        const step = Math.hypot(s.x + 497, s.z + 1690) < 9
        if (above < -0.02 || above > 0.06) wrong.push(`${s.x.toFixed(0)},${s.z.toFixed(0)} ${above.toFixed(3)}`)
        assert.ok(Math.abs(above) < 0.16, `a car is ${above.toFixed(2)} m off the road at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}`)
        // Its shadow lies on the road too, and not on the water: laid flat, clear of the slope under it.
        assert.ok(s.floor > y - 0.05 && s.floor < y + 0.36, `a shadow is ${(s.floor - y).toFixed(2)} m off the road at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}`)
        const [ahead, behind] = [2.5, -2.5].map((d) => roadAt({ ...s, x: s.x + Math.cos(s.turn) * d, z: s.z - Math.sin(s.turn) * d }))
        if (step || ahead === undefined || behind === undefined || Math.abs(ahead - behind) < 0.15) continue
        sloped++
        assert.ok(Math.abs(Math.tan(s.pitch) - (ahead - behind) / 5) < 0.045, `a car leans ${Math.tan(s.pitch).toFixed(3)} on a slope of ${((ahead - behind) / 5).toFixed(3)} at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}`)
      }
  assert.ok(on > 20000 && sloped > 2000, `${on} on a measured road, ${sloped} on a slope`)
  assert.ok(wrong.length < on * 0.003, `${wrong.length} of ${on}: ${wrong.slice(0, 5).join(' | ')}`)
  assert.ok(off < on * 0.05, `${off} of ${on + off} off every measured road`)
})

test('nothing comes or goes over the water', () => {
  let coming = 0
  for (const hour of busy)
    for (let t = 0; t < HOUR; t += 3 * SECOND)
      for (const s of from([...cars, afoot, wheels], hour + t)) {
        if (s.fade >= 1 || !abroad(s)) continue
        coming++
        assert.ok(toFar(s) < 45, `${s.sort} fades ${toFar(s).toFixed(0)} m from a far end, at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}`)
      }
  assert.ok(coming > 500)
})

test('no car on the way across comes over a kerb or past the edge of its road', () => {
  const forks = ['bridge-south-ramp-hospital', 'bridge-north-ramp-bayshore'].map((id) => [deck(id).rows[0][1], deck(id).rows[0][3]])
  const merge = deck('bridge-south-ramp-bayshore').rows.at(-1)!
  // Where a wheel came on a kerb, and how often.
  const tight = new Map<string, number>()
  let looked = 0
  for (const hour of busy)
    for (let t = 0; t < 0.4 * HOUR; t += 5 * SECOND)
      for (const s of from(cars, hour + t)) {
        // The way across, to the island's shore: beyond it the atlas's own streets narrow to one lane.
        if (s.x > -215 || boulevardAt(s.x, s.z) !== undefined) continue
        const on = bridges.decks.filter((d) => Math.abs((heightOn(d, s.x, s.z) ?? 99) - s.y) < 0.6).map((d) => across(d, s.x, s.z)).filter((c) => c.on)
        if (!on.length) continue
        looked++
        // Half a car is 0.9 m. Between two roads where one leaves the other, either has room for it.
        // Where a ramp leaves a bridge the survey ends the bridge's edge a step before the ramp's begins.
        if (forks.some(([x, z]) => Math.hypot(s.x - x, s.z - z) < 18)) continue
        assert.ok(on.some(({ row, off }) => off > row[6] + 0.6 && off < row[9] - 0.6), `a car is at ${on.map(({ row, off }) => `${off.toFixed(1)} of ${row[6]} to ${row[9]}`).join(' and ')}, at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}`)
        const place = `${Math.round(s.x / 10) * 10}, ${Math.round(s.z / 10) * 10}`
        // Where the ramp from Bayshore comes in, the two roads are one sheet of concrete, and its kerb is measured only from farther on.
        if (Math.hypot(s.x - merge[1], s.z - merge[3]) < 32) continue
        if (on.every(({ row, off }) => off < row[7] + 0.7 || off > row[8] - 0.7)) tight.set(place, (tight.get(place) ?? 0) + 1)
      }
  assert.ok(looked > 4000, `${looked}`)
  const all = [...tight.values()].reduce((a, b) => a + b, 0)
  assert.ok(all < 0.01 * looked, `${all} of ${looked} have a wheel on the kerb: ${[...tight].map(([k, n]) => `${k} x${n}`).join('; ')}`)
})

test('both lanes are used, on the bridges and on the boulevard', () => {
  const lanes = new Map<string, [number, number]>()
  const count = (key: string, right: boolean) => {
    const n = lanes.get(key) ?? [0, 0]
    n[right ? 1 : 0]++
    lanes.set(key, n)
  }
  for (let t = 0; t < HOUR; t += 5 * SECOND)
    for (const s of from(cars, busy[1] + t)) {
      for (const d of [south, north]) {
        const y = heightOn(d, s.x, s.z)
        if (y === undefined || Math.abs(y - s.y) > 1) continue
        const { row, off } = across(d, s.x, s.z)
        // In the straight part over the water: with the whole of its width between the kerbs.
        if (d === south ? row[0] < 300 || row[0] > 380 : row[0] < 230 || row[0] > 340) continue
        assert.ok(off - 0.85 > row[7] && off + 0.85 < row[8], `a car is ${off.toFixed(1)} m across ${d.id}, whose kerbs are at ${row[7]} and ${row[8]}`)
        count(d.id, off > (row[7] + row[8]) / 2)
      }
      for (const c of s.x < -180 || s.z < -1720 ? bridges.bayshore.carriageways : []) {
        const row = c.rows.reduce((m, r) => (Math.hypot(r[1] - s.x, r[3] - s.z) < Math.hypot(m[1] - s.x, m[3] - s.z) ? r : m))
        const off = (s.x - row[1]) * row[4] + (s.z - row[3]) * row[5]
        if (Math.abs(row[2] - s.y) < 1 && off > row[6] && off < row[7]) count(c.id, off > (row[6] + row[7]) / 2)
      }
    }
  for (const key of ['bridge-south', 'bridge-north', 'bayshore-north', 'bayshore-south']) {
    const [left, right] = lanes.get(key)!
    assert.ok(left > 0.2 * (left + right) && right > 0.2 * (left + right), `${key}: ${left} in the left-hand lane, ${right} in the right-hand one`)
  }
})

test('cars that meet at a ramp do not run into each other, nor into anyone who crosses its foot', () => {
  const near = ['merge', 'leave', 'join'].map(joint)
  let pairs = 0,
    crossing = 0
  for (const hour of busy)
    for (let t = 0; t < HOUR / 3; t += SECOND) {
      const all = from([...cars, afoot, wheels], hour + t).filter((s) => s.fade > 0.3 && abroad(s))
      const road = all.filter((s) => s.sort === 'car'),
        walk = all.filter((s) => s.sort !== 'car' && s.model !== 'dog')
      for (let i = 0; i < road.length; i++) {
        if (near.some(([x, z]) => Math.hypot(road[i].x - x, road[i].z - z) < 70))
          for (let j = 0; j < road.length; j++) {
            if (i === j) continue
            pairs++
            assert.ok(!touch(road[i], road[j]), `two cars in one place at ${road[i].x.toFixed(0)}, ${road[i].z.toFixed(0)}, ${t / 1000} s`)
          }
        for (const one of walk) {
          crossing++
          assert.ok(!touch(road[i], one), `a car and a ${one.sort} in one place at ${one.x.toFixed(0)}, ${one.z.toFixed(0)}, ${t / 1000} s`)
        }
      }
    }
  assert.ok(pairs > 20000 && crossing > 100000, `${pairs}, ${crossing}`)
})

test('people and bicycles go over by the north bridge’s walks, and nobody by the south bridge', () => {
  const others = ['people on foot', 'cyclists', 'golf carts', 'cars about the island'].map(stream)
  const steep = [south, deck('bridge-south-ramp-bayshore'), deck('bridge-south-ramp-hospital')]
  let over = 0,
    along2 = 0,
    ridden = 0
  for (const hour of busy)
    for (let t = 0; t < HOUR; t += 10 * SECOND) {
      for (const s of from([afoot, wheels, ...others], hour + t)) {
        // Over a deck or under it with room for his head, and never in it.
        for (const d of bridges.decks) {
          const y = heightOn(d, s.x, s.z)
          assert.ok(y === undefined || s.y > y - 0.25 || s.y < y - 1.9, `a ${s.sort} is ${(y! - s.y).toFixed(2)} m down in ${d.id} at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}`)
        }
        for (const d of steep) {
          const y = heightOn(d, s.x, s.z)
          if (y === undefined || Math.abs(y - s.y) > 1.2) continue
          const { row, on } = across(d, s.x, s.z)
          assert.ok(!on || !row[12], `a ${s.sort} is on ${d.id} at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}`)
        }
        for (const d of [north, deck('bridge-north-ramp-bayshore')]) {
          const y = heightOn(d, s.x, s.z)
          if (y === undefined || Math.abs(y - s.y) > 1.2) continue
          const { row, off, on } = across(d, s.x, s.z)
          if (!on || !row[12]) continue
          over++
          assert.ok(['walker', 'jogger', 'dog-walker', 'cyclist'].includes(s.sort), `a ${s.sort} is on the north bridge`)
          assert.ok(off < row[7] + 0.05 || off > row[8] - 0.05, `a ${s.sort} is ${off.toFixed(1)} m across ${d.id}, between the kerbs at ${row[7]} and ${row[8]}`)
          // Up on the walk beside the road, wherever the bridge has one. Past its end the western walk goes down under the ramp.
          if ((off < 0 ? row[7] - row[6] : row[9] - row[8]) > 1.5) assert.ok(s.y > y - 0.05 && s.y < y + 0.45, `a ${s.sort} is ${(s.y - y).toFixed(2)} m over the road beside it, at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}`)
        }
      }
      for (const s of from([afoot], hour + t)) if (abroad(s)) along2++
      for (const s of from([wheels], hour + t)) if (abroad(s)) ridden++
    }
  assert.ok(over > 300 && along2 > 3000 && ridden > 1000, `${over} over the bridge, ${along2} along the bay, ${ridden} on bicycles`)
})

test('the way along the bay goes by the paths of the landing, over the painted crossings and round the walls', () => {
  const g = bridges.landing!.ground
  /** The measured ground, by the nearest cell. */
  const ground = (x: number, z: number) => g.y[Math.floor((z - g.north) / g.size) * g.across + Math.floor((x - g.west) / g.size)]
  const near = (line: number[], step: number, x: number, z: number) => {
    let least = Infinity
    for (let i = 0; i + 2 * step <= line.length; i += step) {
      const [ax, az, bx, bz] = [line[i], line[i + step - 1], line[i + step], line[i + 2 * step - 1]]
      const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)))
      least = Math.min(least, Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z))
    }
    return least
  }
  const crossings = bridges.decks.flatMap((d) => d.crossings.map((c) => ({ d, c, least: Infinity })))
  assert.ok(crossings.length >= 2)
  let looked = 0
  for (const e of streets.net.edges) {
    if (!e.name?.startsWith('bay-walk')) continue
    for (let i = 1; i < e.line.length; i++) {
      const [a, b] = [e.line[i - 1], e.line[i]]
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))
      for (let k = 0; k < n; k++) {
        const spot = { x: a[0] + ((b[0] - a[0]) * k) / n, y: e.y![i - 1] + ((e.y![i] - e.y![i - 1]) * k) / n, z: a[1] + ((b[1] - a[1]) * k) / n }
        e.over!(spot)
        looked++
        for (const w of bridges.bayshore.balustrade) assert.ok(near(w.foot, 3, spot.x, spot.z) > w.width / 2 + 0.3, `${e.name} runs into a wall at ${spot.x.toFixed(0)}, ${spot.z.toFixed(0)}`)
        const under = [ground(spot.x, spot.z), ...bridges.decks.map((d) => heightOn(d, spot.x, spot.z))].filter((y): y is number => y !== undefined && y !== null)
        assert.ok(!under.length || under.some((y) => Math.abs(y - spot.y) < 0.4), `${e.name} is at ${spot.y.toFixed(2)} at ${spot.x.toFixed(0)}, ${spot.z.toFixed(0)}, where the ground is at ${under.map((y) => y.toFixed(2))}`)
        for (const x of crossings) x.least = Math.min(x.least, Math.hypot((x.c.line[0] + x.c.line[2]) / 2 - spot.x, (x.c.line[1] + x.c.line[3]) / 2 - spot.z))
      }
    }
  }
  assert.ok(looked > 1200, `${looked}`)
  for (const { d, least } of crossings) assert.ok(least < 1, `the walk passes ${least.toFixed(1)} m from the crossing of ${d.id}`)
})

test('the bay walk is fuller in the morning and toward evening than at midday', () => {
  const count = (hour: number) => {
    let n = 0
    for (let day = 14; day < 19; day++) for (let t = 0; t < HOUR; t += 60 * SECOND) n += from([afoot], at(12, day, hour) + t).filter((s) => s.model === 'person').length
    return n
  }
  const [morning, noon, evening, night] = [7, 12, 17, 2].map(count)
  assert.ok(morning > 1.4 * noon && evening > 1.1 * noon && night < 0.35 * noon, `${morning}, ${noon}, ${evening}, ${night}`)
})

// The water as the scene makes it (scene.ts): the island's harbour, and the far shores round it with the landing's own.
const water = (() => {
  const port = portScene(JSON.parse(readFileSync('public/port.json', 'utf8')))
  const rings = atlas.buildings.map((b) => b.p.map(local) as XY[])
  const nearby = (p: XY) => p[0] > 540 && p[1] > 1150
  const plan = harbour(
    land,
    shore,
    [...atlas.areas.filter((a) => a.kind === 'pier').map((a) => ({ id: a.id, ring: a.p.map(local) as XY[] })), ...atlas.lines.filter((l) => l.kind === 'pier').map((l) => ({ id: l.id, line: l.p.map(local) as XY[] }))],
    rings.map((p): XY => [p.reduce((n, q) => n + q[0], 0) / p.length, p.reduce((n, q) => n + q[1], 0) / p.length]),
    { blocks: rings.filter((ring) => nearby(ring[0])), ways: atlas.lines.filter((l) => l.kind !== 'pier' && l.p.some((q) => nearby(local(q) as XY))).map((l) => l.p.map(local) as XY[]) },
  )
  const flat = (ring: number[]) => Array.from({ length: ring.length / 2 }, (_, i): XY => [ring[i * 2], ring[i * 2 + 1]])
  const coasts = bridges.landing ? [...farRings(port, bridges.landing).flat(), ...bridges.landing.region.map(flat)] : port.shores.flatMap((s) => s.rings)
  const field = shoreField(coasts)
  const beyond = { field, exits: boatExits(port), ships: port.line }
  return { field, life: waterLife(land, shore, plan, beyond, bridges), without: waterLife(land, shore, plan, beyond), nearShore: waterLife(land, shore, plan, undefined, bridges) }
})()
const under = water.life.streams.find((s) => s.name === 'boats under the bridges')!

test('small motor boats go under both bridges, down the middle of the span and slowly, and nothing taller does', () => {
  assert.ok(under)
  // Without the measured bridges, or without the far shores to steer by, no boat goes under.
  for (const other of [water.without, water.nearShore]) assert.ok(!other.streams.some((s) => s.name === 'boats under the bridges') && !other.under)
  // How high each stands is what is drawn.
  for (const kind of Object.keys(tall) as (keyof typeof tall)[]) {
    const { positions } = boat(kind)
    let top = 0
    for (let i = 1; i < positions.length; i += 3) top = Math.max(top, positions[i])
    assert.ok(Math.abs(top - tall[kind]!) < 0.02, `the ${kind} is drawn ${top.toFixed(2)} m high`)
  }
  const way = underBridges(bridges, [bridges.passages.find((p) => p.id === 'bridge-south')!, bridges.passages.find((p) => p.id === 'bridge-north')!])
  // The ramp beside the north bridge is lower than the bridge's own span.
  assert.ok(way.room > 2.5 && way.room <= Math.min(...bridges.passages.map((p) => p.clear - waterLevel)))
  const spans = bridges.passages.map((p) => ({ ...p, through: 0 }))
  const piers = bridges.decks.flatMap((d) => d.piers.map((p) => p.line))
  const toPier = (x: number, z: number) =>
    Math.min(
      ...piers.map(([ax, az, bx, bz]) => {
        const l2 = (bx - ax) ** 2 + (bz - az) ** 2
        const t = l2 ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2)) : 0
        return Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t)
      }),
    )
  const seen = new Map<number, { spans: Set<string>; z: number }>()
  let bothWays = 0
  const day = at(12, 19, 0)
  for (let t = 8 * HOUR; t < 18 * HOUR; t += 2 * SECOND) {
    let between = 0
    for (const s of from([under], day + t)) {
      assert.ok(s.model === 'runabout' || s.model === 'skiff', `a ${s.model} goes under`)
      assert.ok(tall[s.model]! * s.size + headroom <= way.room + 1e-6)
      assert.ok(water.field.toLand(s.x, s.z) > 12 && shore.toLand(s.x, s.z) > 12, `a boat is ashore at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}`)
      const close = spans.find((p) => Math.hypot(s.x - p.at[0], s.z - p.at[1]) < 14)
      const beam = (craft[s.model].beam * s.size) / 2
      if (Math.hypot(s.x - way.middle[0], s.z - way.middle[1]) < 75) {
        between++
        assert.ok(toPier(s.x, s.z) > beam + 2, `a boat is ${toPier(s.x, s.z).toFixed(1)} m from a pier`)
      }
      if (!close) continue
      assert.ok(s.speed <= 2.2, `a boat goes under at ${s.speed.toFixed(1)} m/s`)
      assert.equal(s.fade, 1)
      // Drawn at her true size, however far off the view: larger, she would come up through the deck.
      assert.equal(s.grow, 0)
      const one = seen.get(s.id) ?? { spans: new Set<string>(), z: s.z }
      if (!seen.has(s.id)) seen.set(s.id, one)
      one.spans.add(close.id)
      if (one.spans.size === 2 && s.z > one.z) bothWays |= 1
      if (one.spans.size === 2 && s.z < one.z) bothWays |= 2
    }
    assert.ok(between <= 1, 'two boats are between the piers at once')
  }
  assert.ok(seen.size > 40, `${seen.size} boats in the day`)
  assert.equal(bothWays, 3)
  assert.ok([...seen.values()].every((one) => one.spans.size === 2))
  // Nothing else on the water comes near either span: no sail, no cabin cruiser, no boat of another timetable.
  const rest = water.life.streams.filter((s) => s !== under)
  for (let t = 6 * HOUR; t < 20 * HOUR; t += 30 * SECOND) for (const s of from(rest, day + t)) assert.ok(spans.every((p) => Math.hypot(s.x - p.at[0], s.z - p.at[1]) > 60), `a ${s.model} is at a bridge`)
  assert.ok(underEvery >= 120 * SECOND)
})

test('there is room for everything on the bridges’ side at its busiest too', () => {
  // As the same test for the streets alone (atlas-life-traffic.test.ts), with Bayshore's traffic and the boats.
  const most: Record<string, number> = {}
  let all = 0
  for (const day of [at(12, 21, 0), at(12, 19, 0), instantOf({ year: 2026, month: 7, day: 16, hour: 0, minute: 0 })])
    for (const [a, b] of [
      [6.5, 8.5],
      [12.5, 19],
    ])
      for (let t = a * HOUR; t < b * HOUR; t += 45 * SECOND) {
        const now: Record<string, number> = {}
        const about = from([...streets.streams, ...water.life.streams], day + t)
        all = Math.max(all, about.length)
        for (const s of about) now[s.model] = (now[s.model] ?? 0) + 1
        for (const k in now) most[k] = Math.max(most[k] ?? 0, now[k])
      }
  const short = Object.keys(most).filter((k) => most[k] >= room[k as keyof typeof room]).map((k) => `${k}: ${most[k]} at once, room for ${room[k as keyof typeof room]}`)
  assert.deepEqual(short, [])
  // The list a frame fills has 2200 places, for these, for those who stay at a place, and for what flies and the ships.
  assert.ok(all < 1100, `${all} at once`)
})

test('the same time gives the same bridges, whatever was asked before', () => {
  const picture = (sim: number) => from([...cars, afoot, wheels, under], sim).map((s) => [s.id, s.model, s.x, s.y, s.z, s.turn, s.pitch, s.fade, s.speed, s.floor])
  const sim = busy[1] + 13 * 60 * SECOND + 370
  const first = picture(sim)
  assert.ok(first.length > 100)
  // Later, earlier, on another day, and a second island made afresh that was never asked anything else.
  for (const other of [sim + 40, sim - 40, sim + HOUR, sim - 5 * HOUR, busy[2]]) picture(other)
  assert.deepEqual(picture(sim), first)
  const fresh = streetLife(atlas, undefined, bridges)
  const again = from(['cars arriving', 'cars leaving', 'cars along Bayshore', 'people on the bay walk', 'cyclists along Bayshore'].map((name) => fresh.streams.find((s) => s.name === name)!), sim).map((s) => [s.id, s.x, s.y, s.z])
  assert.deepEqual(again, first.slice(0, again.length).map((s) => [s[0], s[2], s[3], s[4]]))
})
