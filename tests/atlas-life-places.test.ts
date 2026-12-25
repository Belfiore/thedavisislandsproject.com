// The people in their places (src/atlas/life/places.ts): that the record says where each place was
// read off, that nobody is there who could not be, by the hour and by the ground, and that a rally,
// a practice and a dog's run go on without a jump.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { instantOf } from '../src/atlas/clock'
import { sunAt } from '../src/atlas/sky'
import type { Look } from '../src/atlas/life'
import { rampDocks } from '../src/atlas/marina'
import { presentShore } from '../src/atlas/shore'
import { actNames, bridge, closet, dogPoses, forms, hubOf, outfitNames, poses } from '../src/atlas/life/bodies'
import { gathering, nearFrom, peopleInPlaces, room, session, spotActs, type Ground, type PeoplePlaces, type Someone } from '../src/atlas/life/places'

const data = JSON.parse(readFileSync('data/scene/people-places.json', 'utf8')) as PeoplePlaces
const measured = (file: string) => JSON.parse(readFileSync(`data/scene/${file}.json`, 'utf8'))
const X = (lon: number) => (lon + 82.458) * 98432.57,
  Z = (lat: number) => (27.922 - lat) * 110818.18
const flat = ([lon, lat]: number[]): [number, number] => [X(lon), Z(lat)]
/** Saturday, December 19, 2026, and the Tuesday after, at an hour. The sun sets at 17:36. */
const saturday = (hour: number, minute = 0) => instantOf({ year: 2026, month: 12, day: 19, hour, minute })
const tuesday = (hour: number, minute = 0) => instantOf({ year: 2026, month: 12, day: 22, hour, minute })
const all = gathering(data)
const everywhere = { x: 400, z: 0, reach: 1e5, share: 1 }

type Seen = { people: Someone[]; dogs: { act: string; x: number; y: number; z: number }[]; balls: { kind: number; x: number; y: number; z: number }[] }
function seen(from: { each: typeof all.each }, sim: number, view = everywhere): Seen {
  const s: Seen = { people: [], dogs: [], balls: [] }
  from.each(sim, view, {
    person: (p) => s.people.push({ ...p }),
    dog: (act, _, x, y, z) => s.dogs.push({ act, x, y, z }),
    ball: (kind, x, y, z) => s.balls.push({ kind, x, y, z }),
  })
  return s
}
const only = (keep: (g: Ground) => boolean) => gathering({ ...data, spots: [], grounds: data.grounds.filter(keep) })
const inside = (x: number, z: number, ring: [number, number][]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i],
      [bx, bz] = ring[j]
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) hit = !hit
  }
  return hit
}
const off = (x: number, z: number, ring: [number, number][]) =>
  Math.min(
    ...ring.map(([ax, az], i) => {
      const [bx, bz] = ring[(i + 1) % ring.length]
      const [dx, dz] = [bx - ax, bz - az]
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
      return Math.hypot(ax + dx * t - x, az + dz * t - z)
    }),
  )

test('every place says what it was read off, when and how surely, and is a place the atlas can fill', () => {
  const rows = [...data.spots, ...data.grounds]
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length)
  assert.ok(data.spots.length > 500 && data.grounds.length >= 25)
  for (const r of rows) {
    assert.ok(data.sources[r.source], `${r.id} has no source`)
    assert.match(r.date, /^20\d\d-\d\d/, r.id)
    assert.ok(['measured', 'interpreted', 'estimated'].includes(r.confidence), r.id)
  }
  for (const key in data.sources) assert.ok(rows.some((r) => r.source === key), `nothing is from ${key}`)
  for (const s of data.spots) {
    assert.ok(spotActs.includes(s.do), `${s.id}: nothing is known of "${s.do}"`)
    assert.ok(s.faces >= 0 && s.faces < 360, s.id)
    const [x, z] = flat(s.at)
    assert.ok(x > -700 && x < 1400 && z > -2300 && z < 1800, `${s.id} is off the island`)
    // The feet are on the ground, a dock, a deck or a terrace; those in the water have it over them.
    assert.ok(s.high >= -1.5 && s.high < 4.2, `${s.id} at ${s.high}`)
    // A lifeguard's chair is the one seat that is higher than a bar stool.
    if (s.seat !== undefined) assert.ok(s.seat > 0.25 && s.seat < (s.do === 'watchtower' ? 1.9 : 1.35), `${s.id} sits at ${s.seat}`)
  }
  // Nobody was seen in a garden or at a car: those places were chosen, and say so.
  for (const s of data.spots) if (s.place === 'garden' || s.place === 'drive') assert.equal(s.confidence, 'estimated', s.id)
  // The record names no house and no person: only places everyone may go to, a garden and a drive.
  assert.deepEqual([...new Set(data.spots.map((s) => s.place))].sort(), ['dog-beach', 'dog-run', 'drive', 'field', 'garden', 'marina', 'playground', 'point', 'pool', 'ramp', 'ramp-park', 'shore', 'tennis', 'village', 'yacht-club'])
})

test('whoever stands by the water stands on a dock or on the land, and nobody in a garden stands on a car', () => {
  // The public docks are mapped apart from the ones behind the houses: as grounds and as piers, some of them only by their middle line, and the boat ramp’s floats where they are drawn.
  const docks = [
    ...(measured('docks-2026').docks as { ring?: number[][] }[]).filter((d) => d.ring).map((d) => d.ring!),
    ...(measured('grounds-2026').docks as { ring?: number[][] }[]).filter((d) => d.ring).map((d) => d.ring!),
  ].map((r) => r.map(flat))
  const piers = (measured('features-2026').features as { kind: string; at: number[][] }[]).filter((f) => f.kind === 'pier').map((f) => f.at.map(flat))
  // Today’s shore, as it is drawn: the atlas’s own outline is an older one and lies meters farther out in places.
  const land = presentShore as [number, number][][]
  assert.ok(land.length > 0)
  const pools = (measured('features-2026').features as { kind: string; at: number[][] }[]).filter((f) => f.kind === 'pool').map((f) => f.at.map(flat))
  const bathers = data.spots.filter((s) => s.do === 'wade')
  assert.ok(bathers.length >= 8)
  for (const s of data.spots) {
    const [x, z] = flat(s.at)
    if (s.do === 'wade') {
      assert.ok(pools.some((r) => inside(x, z, r) && off(x, z, r) > 0.3), `${s.id} is in no pool`)
      continue
    }
    if (s.high > 0.45 || s.high < -0.8) continue
    // What is lower than the lawns is a dock, or the slope of a beach.
    const docked = docks.some((r) => inside(x, z, r) || off(x, z, r) < 0.3) || piers.some((r) => inside(x, z, r) || off(x, z, r) < 1.8) || rampDocks.floats.some((f) => off(x, z, [f.a, f.b]) < f.wide / 2)
    assert.ok(docked || (s.do === 'castle' && land.some((r) => off(x, z, r) < 12)), `${s.id} stands over water`)
  }
  // Whoever fishes has water before him within a cast, and nothing of the land or the dock beyond it.
  const dry = (x: number, z: number) => land.some((r) => inside(x, z, r)) || docks.some((r) => inside(x, z, r)) || rampDocks.floats.some((f) => off(x, z, [f.a, f.b]) < f.wide / 2)
  const anglers = data.spots.filter((s) => s.do === 'fish')
  assert.ok(anglers.length >= 5)
  const onto = anglers.filter((s) => {
    const [x, z] = flat(s.at)
    const b = (s.faces * Math.PI) / 180
    return dry(x + Math.sin(b) * 5, z - Math.cos(b) * 5)
  })
  assert.deepEqual(onto.map((s) => s.id), [], 'someone casts on dry land')
  const cars = (measured('grounds-2026').cars as { at: number[] }[]).map((c) => flat(c.at))
  for (const s of data.spots.filter((s) => s.place === 'garden' || s.place === 'drive')) {
    const [x, z] = flat(s.at)
    const near = Math.min(...cars.map(([cx, cz]) => Math.hypot(cx - x, cz - z)))
    assert.ok(near > 1.2, `${s.id} stands in a car`)
    if (s.place === 'drive') assert.ok(near < 3.4, `${s.id} is by no car`)
  }
})

test('the courts, the plates and the bases are the measured ones', () => {
  const fields = measured('fields-2026')
  const courts = (fields.grounds as { id: string; ring: number[][] }[]).filter((g) => g.id.startsWith('fld-tennis-court-'))
  for (const g of data.grounds.filter((g) => g.kind === 'tennis')) {
    const [x, z] = flat(g.marks.middle)
    const near = courts.map((c) => c.ring.map(flat)).find((r) => inside(x, z, r))
    assert.ok(near, g.id)
    const [mx, mz] = [0, 1].map((i) => near.reduce((sum, p) => sum + p[i], 0) / near.length)
    assert.ok(Math.hypot(mx - x, mz - z) < 0.1, `${g.id} is not over the net`)
  }
  const marks = (fields.things as { id: string; kind: string; at?: number[] }[]).filter((t) => t.at && ['plate', 'base', 'rubber', 'hoop'].includes(t.kind)).map((t) => flat(t.at!))
  for (const g of data.grounds.filter((g) => g.kind === 'field' || g.kind === 'hoop'))
    for (const [name, at] of Object.entries(g.marks)) {
      // The small field has no rubber that shows: its pitcher stands halfway to second.
      if (g.id === 'field-small' && name === 'rubber') continue
      const [x, z] = flat(at)
      assert.ok(Math.min(...marks.map(([a, b]) => Math.hypot(a - x, b - z))) < 0.15, `${g.id} ${name}`)
    }
})

test('people come and go with the hour and the day, and after dark there are none but under lamps and at the tables', () => {
  // The dead of night: nobody at all.
  for (const [h, m] of [[23, 0], [24, 30], [27, 0], [29, 45]]) assert.equal(seen(all, saturday(0) + (h * 60 + m) * 60000).people.length, 0, `${h}:${m}`)
  const morning = seen(all, saturday(10, 30)),
    noon = seen(all, saturday(12, 30)),
    weekday = seen(all, tuesday(10, 30))
  assert.ok(morning.people.length > 200 && noon.people.length > 200)
  assert.ok(weekday.people.length < morning.people.length * 0.8, 'a Tuesday morning is quieter than a Saturday’s')
  assert.ok(morning.dogs.length >= 4 && morning.balls.length >= 4)
  // Half past seven, two hours after sunset.
  const evening = saturday(19, 30)
  assert.ok(sunAt(evening).elevation < -12)
  const lit = new Set([...data.spots.filter((s) => s.lamps || s.place === 'village'), ...data.grounds.filter((g) => g.lamps || g.kind === 'service')].map((s) => s.id))
  const dark = { ...data, spots: data.spots.filter((s) => !lit.has(s.id)), grounds: data.grounds.filter((g) => !lit.has(g.id)) }
  assert.ok(dark.spots.length > 200)
  assert.equal(seen(gathering(dark), evening).people.length, 0)
  assert.ok(seen(all, evening).people.length > 60)
  // Lamps reach the courts, the fields, and the tables under the porches of the yacht club and round its pool, and nothing else that is recorded.
  for (const s of data.spots) if (s.lamps) assert.ok(s.place === 'tennis' || s.place === 'field' || (s.place === 'yacht-club' && s.high > 0.4), s.id)
  // The lamps go out at ten, and the last have gone by then, on every day of a week.
  const played = data.grounds.filter((g) => g.lamps)
  assert.ok(played.length >= 13)
  for (let day = 0; day < 7; day++) for (const g of played) assert.equal(session(g, saturday(22) + day * 86400000).fade, 0, g.id)
  // Through a week every court and field is used, and at most hours one of the courts stands empty.
  for (const g of played) assert.ok(Array.from({ length: 7 * 14 }, (_, i) => session(g, saturday(8) + Math.floor(i / 14) * 86400000 + (i % 14) * 3600000).fade > 0).some(Boolean), `${g.id} is never used`)
  const courts = data.grounds.filter((g) => g.kind === 'tennis')
  const used = Array.from({ length: 14 }, (_, i) => courts.filter((g) => session(g, saturday(8 + i)).fade > 0).length)
  assert.ok(used.filter((n) => n < courts.length).length >= 10 && Math.max(...used) >= 5, used.join(' '))
})

test('nobody is there or gone from one moment to the next: whoever comes or goes takes his time over it', () => {
  /** The greatest step in a quarter of a second, looked for where a value has changed since four seconds before. */
  const steepest = (value: (at: number) => number, from: number, seconds: number, much: number) => {
    let [most, last] = [0, value(from)]
    for (let t = 4; t <= seconds; t += 4) {
      const now = value(from + t * 1000)
      if (Math.abs(now - last) > much) for (let k = 0; k < 16; k++) most = Math.max(most, Math.abs(value(from + (t - 4 + (k + 1) / 4) * 1000) - value(from + (t - 4 + k / 4) * 1000)))
      last = now
    }
    return most
  }
  // The hours in which places open, fill, empty and close.
  for (const day of [saturday, tuesday])
    for (const [from, minutes] of [[6.5, 90], [13.5, 90], [21.5, 45]])
      for (const g of data.grounds) {
        const step = steepest((at) => session(g, at).fade, day(0) + from * 3600000, minutes * 60, 0.3)
        assert.ok(step < 0.25, `${g.id}: ${step.toFixed(2)} in a quarter of a second after ${from} h`)
      }
  // And those who stay at a spot, one place at a time.
  for (const place of ['pool', 'village', 'field', 'waterside'])
    for (const spot of data.spots.filter((s) => s.place === place).slice(0, 12)) {
      const one = gathering({ ...data, spots: [spot], grounds: data.grounds.filter((g) => g.kind === 'field') })
      const [x, z] = flat(spot.at)
      const there = (at: number) => {
        let sum = 0
        one.each(at, { x, z, reach: 0.5, share: 1 }, { person: (p) => void (Math.hypot(p.x - x, p.z - z) < 0.5 && (sum += p.fade)), dog() {}, ball() {} })
        return sum
      }
      const step = steepest(there, saturday(9, 30), 3600, 0.3)
      assert.ok(step < 0.45, `${spot.id}: ${step.toFixed(2)} in a quarter of a second`)
    }
})

test('the same moment is the same whatever was looked at before', () => {
  const [one, two] = [gathering(data), gathering(data)]
  const sim = saturday(18, 40)
  for (const t of [saturday(7), saturday(15), saturday(18, 39)]) seen(one, t)
  const strip = (s: Seen) => s.people.map((p) => [p.act, p.look, p.x.toFixed(4), p.z.toFixed(4), p.phase.toFixed(4)].join())
  assert.deepEqual(strip(seen(one, sim)), strip(seen(two, sim)))
})

test('at tennis two or four play, each on his own side, and the ball goes over the net from racket to racket', () => {
  for (const g of data.grounds.filter((g) => g.kind === 'tennis')) {
    const [cx, cz] = flat(g.marks.middle)
    const b = (g.faces! * Math.PI) / 180
    const along = (p: { x: number; z: number }) => (p.x - cx) * Math.sin(b) - (p.z - cz) * Math.cos(b),
      across = (p: { x: number; z: number }) => (p.x - cx) * Math.cos(b) + (p.z - cz) * Math.sin(b)
    const court = only((o) => o.id === g.id)
    // A session in the afternoon, whichever comes first.
    let start = saturday(8)
    while (session(g, start).fade < 1 || session(g, start + 80000).fade < 1) start += 300000
    let last: { x: number; y: number; z: number } | undefined,
      over = 0,
      sides: number[] = []
    for (let t = 0; t < 75; t += 0.05) {
      const { people, balls } = seen(court, start + t * 1000)
      assert.ok(people.length === 2 || people.length === 4)
      if (!sides.length) sides = people.map((p) => Math.sign(along(p)))
      assert.equal(sides.reduce((a, s) => a + s, 0), 0, 'as many on the one side as on the other')
      people.forEach((p, i) => {
        assert.equal(Math.sign(along(p)), sides[i], `${g.id}: someone went through the net`)
        assert.ok(Math.abs(along(p)) > 1.6 && Math.abs(along(p)) < 16.4 && Math.abs(across(p)) < 8, `${g.id}: off the court at ${along(p).toFixed(1)}, ${across(p).toFixed(1)}`)
        assert.equal(p.y, g.high)
      })
      const ball = balls[0]
      if (ball && last && Math.sign(along(ball)) !== Math.sign(along(last)) && Math.abs(along(ball) - along(last)) < 4) {
        over++
        assert.ok(Math.min(ball.y, last.y) > g.high + 0.93, `${g.id}: the ball went through the net at ${ball.y}`)
      }
      if (ball) assert.ok(ball.y > g.high && Math.abs(along(ball)) < 18)
      last = ball
    }
    assert.ok(over >= 6, `${g.id}: over the net ${over} times`)
  }
})

test('nobody jumps, spins or outruns a sprinter, and a dog runs as a dog does', () => {
  const step = 1 / 30
  for (const g of data.grounds) {
    const one = only((o) => o.id === g.id)
    let start = saturday(9)
    const seconds = g.kind === 'service' || g.kind === 'dogs' ? 110 : 50
    for (let k = 0; k < 160 && (session(g, start).fade < 1 || session(g, start + seconds * 1000).fade < 1); k++) start += 300000
    let last: Seen | undefined
    for (let t = 0; t < seconds; t += step) {
      const now = seen(one, start + t * 1000)
      if (last && last.people.length === now.people.length)
        now.people.forEach((p, i) => {
          const q = last!.people[i]
          const gone = Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z)
          assert.ok(gone < 8 * step + 0.02, `${g.id}: ${q.act} to ${p.act} went ${gone.toFixed(2)} m in a frame`)
          const turned = Math.abs(Math.atan2(Math.sin(p.turn - q.turn), Math.cos(p.turn - q.turn)))
          assert.ok(turned < 14 * step + 0.05, `${g.id}: ${q.act} to ${p.act} turned ${turned.toFixed(2)} in a frame`)
        })
      if (last && last.dogs.length === now.dogs.length)
        now.dogs.forEach((p, i) => assert.ok(Math.hypot(p.x - last!.dogs[i].x, p.z - last!.dogs[i].z) < 8 * step, `${g.id}: a dog jumped`))
      last = now
    }
    assert.ok(last!.people.length > 0 || g.kind === 'playground', `${g.id} was never used`)
  }
})

test('dogs keep to the beach and the runs, clear of those who brought them', () => {
  for (const g of data.grounds.filter((g) => g.kind === 'dogs')) {
    const ways = g.ways!.map(flat),
      owners = Object.values(g.marks).map(flat)
    const reach = [...ways, ...owners]
    const one = only((o) => o.id === g.id)
    for (let k = 0; k < 600; k++) {
      const { dogs } = seen(one, saturday(8) + k * 41300)
      for (const d of dogs) {
        assert.ok(Math.min(...reach.map(([x, z]) => Math.hypot(x - d.x, z - d.z))) < 6.5, `${g.id}: a dog ran off to ${d.x.toFixed(0)}, ${d.z.toFixed(0)}`)
        assert.ok(Math.min(...owners.map(([x, z]) => Math.hypot(x - d.x, z - d.z))) > 0.35, `${g.id}: a dog ran through someone`)
        assert.equal(d.y, g.high)
      }
    }
  }
})

test('there is a stance for everything anyone does, in one table a card can hold', () => {
  const table = poses(),
    dogs = dogPoses()
  assert.ok(table.rows <= 2048 && dogs.rows <= 2048)
  for (let h = 7; h < 22; h++)
    for (const at of [saturday(h, 20), tuesday(h, 20)]) {
      const now = seen(all, at)
      for (const p of now.people) {
        assert.ok(table.first[p.act], `no stance for ${p.act}`)
        assert.ok(p.phase >= 0 && Number.isFinite(p.phase + p.x + p.y + p.z + p.turn + p.size + p.girth), p.act)
        assert.ok(p.look >= 0 && p.look < closetRows, p.act)
        assert.ok(p.size > 0.5 && p.size < 1.12, `someone is ${(p.size * 1.76).toFixed(2)} m tall`)
        assert.ok(p.fade > 0 && p.fade <= 1)
      }
      for (const d of now.dogs) assert.ok(dogs.first[d.act], `no stance for a dog’s ${d.act}`)
      assert.ok(now.people.length <= room * 2)
    }
  // From any one thing to any other of the same person there is a way that does not jump.
  for (const act of ['forehand', 'backhand', 'serve', 'scoop', 'throw', 'shoot', 'pass', 'shuffle']) assert.equal(hubOf(act), 'ready')
  assert.deepEqual(bridge('stand', 'walk'), { act: 'stand>walk', back: false })
  assert.deepEqual(bridge('walk', 'stand'), { act: 'stand>walk', back: true })
  assert.ok(actNames().length > 50 && outfitNames.length > 25)
})
const closetRows = closet().rows

test('they are drawn only near, in one batch, and in few faces from far off', () => {
  const [near, far, speck] = forms.map((f) => f().triangles)
  assert.ok(near < 1800 && far < 450 && speck < 40, `${near}, ${far}, ${speck}`)
  const crowd = peopleInPlaces()
  const look = (scale: number, x: number, z: number, reach: number): Look => ({ scale, dark: 0, sun: new T.Vector3(0.3, 0.8, 0.5), shade: 0.4, share: 1, arrive: 1, x, z, reach })
  const noon = saturday(12, 30)
  // Too far off to make anyone out: nothing is made and nothing drawn.
  assert.equal(crowd.update(noon, look(nearFrom - 0.1, 435, -530, 400)), 0)
  assert.deepEqual(crowd.cost(), { triangles: 0, draws: 0 })
  // The Village and the courts from a few heights: how many, in how many draws and faces, their shadows and what they brought among them.
  for (const [name, scale, x, z, reach, draws, faces] of [['Village at zoom 14', 5.3, 435, -530, 200, 6, 16000], ['Village at zoom 40', 15, 435, -540, 60, 6, 66000], ['courts at zoom 40', 15, 256, -1240, 60, 6, 40000], ['pool at zoom 64', 24, 322, -808, 40, 10, 160000]] as const) {
    const n = crowd.update(noon, look(scale, x, z, reach))
    const { triangles, draws: made } = crowd.cost()
    assert.ok(n > 8 && n <= room, `${name}: ${n}`)
    assert.ok(made <= draws && triangles < faces, `${name}: ${triangles} faces in ${made} draws`)
  }
  crowd.clear()
  assert.equal(crowd.cost().triangles, 0)
  crowd.dispose()
  // Nowhere, on the busiest days, do more stand in one view than the batch holds.
  for (let h = 8; h < 21; h++)
    for (const [x, z] of [[435, -530], [480, -770], [250, -1260], [680, 1570], [1090, 1410], [330, -805]]) assert.ok(all.each(saturday(h, 10), { x, z, reach: 240, share: 1 }, { person: () => {}, dog: () => {}, ball: () => {} }) <= room)
})

test('whoever sits high has a chair under him, whoever bathes has water round him, and what is brought lies by whoever brought it', () => {
  // The tall chairs round the pool each have a guard at the hour when it is full, in the shade of their umbrellas.
  const guards = data.spots.filter((s) => s.do === 'watchtower')
  assert.ok(guards.length >= 3 && guards.every((s) => s.place === 'pool' && s.covered && s.seat! > 1.4))
  for (const [i, a] of guards.entries()) for (const b of guards.slice(0, i)) assert.ok(Math.hypot(flat(a.at)[0] - flat(b.at)[0], flat(a.at)[1] - flat(b.at)[1]) > 6)
  const things: { kind: string; x: number; z: number }[] = []
  let wet = 0
  for (let k = 0; k < 12; k++) {
    const here: Someone[] = []
    things.length = 0
    all.each(saturday(11) + k * 1500000, everywhere, { person: (p) => here.push({ ...p }), dog: () => {}, ball: () => {}, thing: (kind, x, _, z) => things.push({ kind, x, z }) })
    // Who is in a pool stands or lies in the water: its face is over his feet and under the top of his head.
    for (const p of here.filter((p) => Number.isFinite(p.water))) {
      wet++
      assert.ok(p.water >= p.y - 0.4 && p.water < p.y + 1.76 * p.size, `${p.act} at ${p.y.toFixed(2)} in water at ${p.water.toFixed(2)}`)
    }
    for (const t of things) assert.ok(Math.min(...here.map((p) => Math.hypot(p.x - t.x, p.z - t.z))) < 2.6, `a ${t.kind} lies by nobody at ${t.x.toFixed(0)}, ${t.z.toFixed(0)}`)
  }
  assert.ok(wet > 60 && things.length > 8, `${wet} in the water and ${things.length} things`)
})

test('of a Saturday evening the yacht club has its tables taken, each with a lamp, and at midnight it has none', () => {
  const round = { x: X(-82.4511), z: Z(27.9079), reach: 60, share: 1 }
  const at = (sim: number) => {
    const n = { people: 0, lamps: 0, light: 0 }
    all.each(sim, round, { person: () => n.people++, dog: () => {}, ball: () => {}, light: () => n.lamps++, glow: () => n.light++ })
    return n
  }
  const evening = at(saturday(19, 30))
  assert.ok(evening.people >= 20 && evening.lamps >= 10 && evening.light >= 8, JSON.stringify(evening))
  assert.equal(at(saturday(12)).lamps + at(saturday(12)).light, 0)
  assert.equal(at(saturday(24, 30)).people, 0)
  for (const g of data.glows ?? []) assert.ok(g.long < 30 && data.sources[g.source] && g.confidence === 'estimated', g.id)
})
