// Nobody who moves on the streets passes through anybody else, those who sit at the tables among them, or through a parked car, a tree,
// a post, a fence or a wall, and everybody stands on the ground. The whole of one round of the plan (src/atlas/life/planner.ts) is gone through at its busiest.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { standing } from '../scripts/standing'
import type { AtlasData } from '../src/atlas/geo'
import { round } from '../src/atlas/life/demand'
import { gathering, type PeoplePlaces } from '../src/atlas/life/places'
import { bodies, graph, type Plan } from '../src/atlas/life/planned'
import { standingId } from '../src/atlas/life/rigs'
import { flat } from '../src/atlas/life/roads'
import { census, type Seen } from '../src/atlas/life/schedule'
import { tracksOf } from '../src/atlas/life/tracks'
import { streetLife } from '../src/atlas/life/traffic'
import { parked, stalls } from '../src/atlas/life/village'
import { keyOf, waysOf } from '../src/atlas/life/ways'
import { going, ride } from '../src/atlas/paths'
import { length as villageLength, street } from '../src/atlas/street/route'
import { deckAt, type Bridges } from '../src/content/bridges'

const read = <V>(file: string) => JSON.parse(readFileSync(file, 'utf8')) as V
const bridges = read<Bridges>('public/bridges.json')
const streets = streetLife(read<AtlasData>('public/atlas.json'), undefined, bridges)
const plan = read<Plan>('src/content/traffic.generated.json')
const still = standing()
const list = census(2000)
const about = (sim: number) => {
  list.clear()
  for (const stream of streets.streams) stream.each(sim, list)
  return list.items.slice(0, list.n)
}
/** Half the length and the width of what is drawn, and how far its middle is ahead of the place it stands at. */
const body = (s: Seen): [number, number, number] => {
  switch (s.model) {
    case 'pickup':
      return [2.8, 0.95, 0]
    case 'saloon':
    case 'tall':
      return [2.35, 0.9, 0]
    case 'cart':
      return [1.2, 0.6, 0]
    case 'trailer':
      return [3.2, 1.1, 1.75]
    case 'cyclist':
      return [0.85, 0.25, 0]
    case 'stroller':
      return [0.45, 0.25, 0]
    case 'dog':
      return [0.35, 0.1, 0]
    case 'person':
    case 'child':
      return [0.16, 0.22, 0]
    default:
      return [2.8, 1, 0]
  }
}
const touch = (a: Seen, b: Seen) => {
  if (Math.abs(a.y - b.y) > 1.5) return false
  const [A, B] = [body(a), body(b)]
  const dx = b.x + Math.cos(b.turn) * B[2] - a.x - Math.cos(a.turn) * A[2],
    dz = b.z - Math.sin(b.turn) * B[2] - a.z + Math.sin(a.turn) * A[2]
  for (const turn of [a.turn, b.turn])
    for (const [ux, uz] of [[Math.cos(turn), -Math.sin(turn)], [Math.sin(turn), Math.cos(turn)]]) {
      const reach = (s: Seen, [l, w]: number[]) => Math.abs(Math.cos(s.turn) * ux - Math.sin(s.turn) * uz) * l + Math.abs(Math.sin(s.turn) * ux + Math.cos(s.turn) * uz) * w
      if (Math.abs(dx * ux + dz * uz) >= reach(a, A) + reach(b, B)) return false
    }
  return true
}
const from = Date.parse('2026-12-19T17:15:00-05:00')

test('nobody passes through anybody else, nor through anything that stands on the ground', () => {
  const met: string[] = [],
    struck: string[] = [],
    lifted: string[] = []
  let looks = 0
  for (let t = 0; t < round; t++) {
    const seen = about(from + t * 1000).filter((s) => s.fade > 0.25 && s.sort !== 'boat')
    looks += seen.length
    const squares = new Map<string, Seen[]>()
    for (const s of seen) {
      const key = `${Math.floor(s.x / 8)},${Math.floor(s.z / 8)}`
      squares.set(key, [...(squares.get(key) ?? []), s])
    }
    for (const s of seen) {
      const [i, j] = [Math.floor(s.x / 8), Math.floor(s.z / 8)]
      for (let u = -1; u <= 1; u++)
        for (let v = -1; v <= 1; v++)
          // Those who go together have one number, and walk shoulder to shoulder.
          for (const o of squares.get(`${i + u},${j + v}`) ?? []) if (o.id > s.id && touch(s, o)) met.push(`${s.sort} and ${o.sort} at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}, ${t} s`)
      // The rigs that stand at the ramp are among the things that stand on the ground, and would be found in themselves.
      if (t % 2 || s.model.endsWith('-dry') || (s.id >= standingId && s.id < standingId + 8)) continue
      const [long, wide, ahead] = body(s)
      const [c, n] = [Math.cos(s.turn), -Math.sin(s.turn)]
      const { room, thing } = still.near(s.x + c * ahead, s.z + n * ahead, c, n, long, long, wide)
      if (room < -0.05) struck.push(`${s.sort} (${s.model}) ${(-room).toFixed(2)} m into a ${thing!.what} at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}`)
      // On the flat of the island everything stands a hand's breadth at the most over what is drawn there; the Village and the bridges have heights of their own.
      const [station, off] = street(s.x, s.z)
      if (s.model === 'trailer' || s.id >= 9e6 || (station > -30 && station < villageLength + 30 && Math.abs(off) < 40) || bridges.decks.some((d) => deckAt(d, s.x, s.z, 45) !== undefined)) continue
      if (s.z > -1300 && Math.abs(s.y - flat) > 0.03) lifted.push(`${s.sort} at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}: ${s.y.toFixed(2)}`)
    }
  }
  assert.ok(looks > 300 * round, `${looks} looked at`)
  // Two may graze in a bend between two seconds of the plan: at the most one look in a hundred thousand finds it.
  assert.ok(met.length <= looks / 1e5, `${met.length} meetings: ${met.slice(0, 8).join('; ')}`)
  assert.ok(struck.length <= 2, `${struck.length} run into something: ${struck.slice(0, 8).join('; ')}`)
  assert.deepEqual(lifted.slice(0, 8), [])
})

test('nobody walks or rides through those who sit, stand and play in their places', () => {
  const places = gathering(read<PeoplePlaces>('data/scene/people-places.json'))
  const met: string[] = []
  let looks = 0
  for (let t = 0; t < round; t += 3) {
    const sim = Date.parse('2026-12-19T12:35:00-05:00') + t * 1000
    const there: { x: number; y: number; z: number }[] = []
    places.each(sim, { x: 400, z: 0, reach: 1e5, share: 1 }, { person: (p) => p.fade > 0.25 && there.push({ x: p.x, y: p.y, z: p.z }), dog: () => {}, ball: () => {} })
    looks += there.length
    for (const s of about(sim)) if (s.fade > 0.25 && s.sort !== 'boat') for (const p of there) if (Math.abs(p.x - s.x) < 0.35 && Math.abs(p.z - s.z) < 0.35 && Math.abs(p.y - s.y) < 1 && Math.hypot(p.x - s.x, p.z - s.z) < 0.35) met.push(`${s.sort} at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}, ${t} s`)
  }
  assert.ok(looks > 100 * (round / 3), `${looks} looked at`)
  assert.deepEqual(met.slice(0, 8), [])
})

test('a space of the Village that is free for a car has nothing in it, and one that is not has something', () => {
  // Where this fails and nothing else does, the plan is older than what it must keep clear of: see `parts` in scripts/compile-traffic.ts.
  const { pickup } = bodies
  const free = new Set(plan.spaces)
  stalls().forEach((stall, i) => {
    const [x, z] = parked(stall, 2 * pickup.front)
    const { room, thing } = still.near(x, z, Math.cos(stall.turn), -Math.sin(stall.turn), pickup.front, pickup.back, pickup.half)
    assert.equal(free.has(i), room > 0.05, `space ${i} has ${room.toFixed(2)} m of room beside ${thing ? 'a ' + thing.what : 'nothing'}`)
  })
})

test('no car or cart turns on the spot: at the most 65 degrees in any two meters of its way', () => {
  const net = graph(read<AtlasData>('public/atlas.json'), undefined, bridges)
  const tracks = tracksOf(net, waysOf(net.edges, plan.ways))
  const edges = plan.edges.map((key) => net.edges.find((e) => keyOf(e) === key))
  const at = going()
  let ways = 0
  for (const line of plan.lines) {
    if (!['in', 'out', 'car', 'cart'].includes(line.k)) continue
    const track = tracks.make(line, edges)!
    ways++
    // Ten times a second, as it is drawn.
    const seen: [d: number, turn: number][] = []
    for (let t = 0; t <= track.duration; t += 0.1) {
      ride(track, t, at, 3)
      seen.push([at.d, at.turn])
      while (at.d - seen[0][0] > 2) seen.shift()
      const by = Math.abs(at.turn - seen[0][1]) % (Math.PI * 2)
      const degrees = (Math.min(by, Math.PI * 2 - by) * 180) / Math.PI
      assert.ok(degrees < 65, `${line.k}: ${degrees.toFixed(0)} degrees at ${at.x.toFixed(0)}, ${at.z.toFixed(0)}`)
    }
  }
  assert.ok(ways > 300, `${ways} ways`)
})

test('there are at least twice the people on foot and three times the cyclists there were before phase 7', () => {
  // What the map had at commit 87bbe7f, counted in the same way: the mean of five moments, about a minute apart.
  const before = [
    ['2026-12-19T08:00', 108, 19],
    ['2026-12-19T12:30', 54, 7],
    ['2026-12-19T17:30', 68, 13],
    ['2026-12-22T08:00', 110, 17],
    ['2026-12-22T12:30', 52, 9],
    ['2026-12-22T17:30', 71, 13],
  ] as const
  for (const [time, foot, cycle] of before) {
    let people = 0,
      riding = 0
    for (let m = -2; m <= 2; m++)
      for (const s of about(Date.parse(time + ':00-05:00') + m * 61000)) {
        if (s.model === 'person' || s.model === 'child') people += 0.2
        if (s.model === 'cyclist') riding += 0.2
      }
    assert.ok(people >= foot * 2 && riding >= cycle * 3, `${time}: ${people.toFixed(1)} on foot, ${riding.toFixed(1)} on bicycles`)
  }
  // Late at night it stays quiet.
  assert.ok(about(Date.parse('2026-12-19T23:00:00-05:00')).filter((s) => s.model === 'person').length < 30)
})

test('people go together, with dogs, strollers and children, and no two of a party stand in one place', () => {
  const kinds = new Set<string>()
  let pairs = 0
  for (const time of ['2026-12-19T08:00', '2026-12-19T12:30', '2026-12-19T17:30']) {
    const seen = about(Date.parse(time + ':00-05:00'))
    const parties = new Map<number, Seen[]>()
    for (const s of seen) if (['person', 'child', 'dog', 'stroller'].includes(s.model)) parties.set(s.id, [...(parties.get(s.id) ?? []), s])
    for (const party of parties.values()) {
      for (const s of party) kinds.add(s.model)
      const people = party.filter((s) => s.model === 'person' || s.model === 'child')
      if (people.length > 1) pairs++
      for (const a of people) for (const b of people) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.35 && Math.hypot(a.x - b.x, a.z - b.z) < 9, `${Math.hypot(a.x - b.x, a.z - b.z).toFixed(2)} m apart`)
    }
  }
  assert.deepEqual([...kinds].sort(), ['child', 'dog', 'person', 'stroller'])
  assert.ok(pairs > 30, `${pairs} go with somebody`)
})
