// The trucks that bring boats to the ramp (src/atlas/life/rigs.ts): each drives, turns, backs down and parks as a truck with a
// trailer does, and runs into nothing and nobody on its way. Seven of them take turns and are gone through whole, four times a second.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { standing } from '../scripts/standing'
import type { AtlasData } from '../src/atlas/geo'
import { lanes, replaced, rig, slot, standRig, stood, turns, under, waiting, waits, type Day, type Stood } from '../src/atlas/life/rigs'
import { census } from '../src/atlas/life/schedule'
import { streetLife } from '../src/atlas/life/traffic'
import { trailers } from '../src/atlas/trailers'
import { waterLevel } from '../src/atlas/water'
import type { Bridges } from '../src/content/bridges'

const read = <V>(file: string) => JSON.parse(readFileSync(file, 'utf8')) as V
const streets = streetLife(read<AtlasData>('public/atlas.json'), undefined, read<Bridges>('public/bridges.json'))
const days: Day[] = turns.map((_, turn) => streets.boats!.days(turn))
const step = 0.25
const wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2))
/** A body on the ground: its middle, the way it faces, and half its length and width. */
type Box = [x: number, z: number, c: number, s: number, long: number, wide: number]
const apart = (a: Box, b: Box, room: number) => {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]]
  if (dx * dx + dz * dz > 100) return true
  for (const [ux, uz] of [[a[2], a[3]], [-a[3], a[2]], [b[2], b[3]], [-b[3], b[2]]]) {
    const reach = (p: Box) => Math.abs(p[2] * ux + p[3] * uz) * p[4] + Math.abs(-p[3] * ux + p[2] * uz) * p[5]
    if (Math.abs(dx * ux + dz * uz) >= reach(a) + reach(b) + room) return true
  }
  return false
}
const S = stood()
const boxes = (day: Day, age: number): [Box, Box] => boxesOf(standRig(day, age, S))
const boxesOf = (S: Stood): [Box, Box] => {
  const [c, s, d, e] = [Math.cos(S.truck), Math.sin(S.truck), Math.cos(S.trailer), Math.sin(S.trailer)]
  const m = (rig.nose - rig.tail) / 2,
    k = (rig.tongue - rig.end) / 2
  return [
    [S.x + c * m, S.z + s * m, c, s, (rig.nose + rig.tail) / 2, rig.half],
    [S.ax + d * k, S.az + e * k, d, e, (rig.tongue + rig.end) / 2, rig.wide],
  ]
}

test('a rig never jumps, its trailer’s wheels never slip sideways, and it never folds up at the hitch', () => {
  let backed = 0
  let worst = 0
  days.forEach((day, turn) => {
    const from = turns[turn].wait
    let was: { x: number; z: number; ax: number; az: number; truck: number; trailer: number } | undefined
    for (let age = from; age <= day.gone; age += step) {
      standRig(day, age, S)
      const at = `rig ${turn} at ${age} s, ${S.x.toFixed(1)}, ${S.z.toFixed(1)}`
      const hitch = Math.abs(wrap(S.truck - S.trailer))
      assert.ok(hitch < Math.PI / 3, `${at}: ${((hitch * 180) / Math.PI).toFixed(0)} degrees at the hitch`)
      if (was) {
        // No faster than a truck with a trailer goes on these roads, over the ground and round about itself.
        const far = Math.hypot(S.x - was.x, S.z - was.z),
          behind = Math.hypot(S.ax - was.ax, S.az - was.az)
        assert.ok(far <= 11.2 * step && behind <= 11.6 * step, `${at}: ${far.toFixed(2)} and ${behind.toFixed(2)} m in ${step} s`)
        assert.ok(Math.abs(wrap(S.truck - was.truck)) < 0.16 && Math.abs(wrap(S.trailer - was.trailer)) < 0.16, `${at}: it swings round`)
        // The wheels of the trailer roll the way it lies: what they move by across it is next to nothing.
        const mean = was.trailer + wrap(S.trailer - was.trailer) / 2
        const slip = Math.abs(-(S.ax - was.ax) * Math.sin(mean) + (S.az - was.az) * Math.cos(mean))
        worst = Math.max(worst, slip)
        assert.ok(slip < 0.05, `${at}: the trailer slips ${slip.toFixed(3)} m to one side`)
        if (S.back) backed += far
      }
      was = { x: S.x, z: S.z, ax: S.ax, az: S.az, truck: S.truck, trailer: S.trailer }
    }
  })
  // They back down the ramp: one lane's length, twice for those that come for their boat again.
  assert.ok(backed > 7 * 12, `${backed.toFixed(0)} m astern, the worst slip ${worst.toFixed(3)} m`)
})

test('it backs down one of the two lanes until the trailer is in the water, and stands on the ground wherever it is', () => {
  days.forEach((day, turn) => {
    const launch = day.parts[1]
    standRig(day, launch.at + launch.haul.track.duration + 2, S)
    const lane = lanes[0]
    assert.ok(S.still && Math.hypot(S.ax - lane.stop[0], S.az - lane.stop[1]) < 9, `rig ${turn} stands ${Math.hypot(S.ax - lane.stop[0], S.az - lane.stop[1]).toFixed(1)} m from the foot of its lane`)
    assert.ok(S.ay < waterLevel + 0.1, `its trailer is at ${S.ay.toFixed(2)} and the water at ${waterLevel}`)
    assert.ok(S.y > waterLevel - 0.2 && S.y + Math.sin(S.pitch) * rig.base > waterLevel, `the truck stands in the water: its rear wheels at ${S.y.toFixed(2)}`)
    // The trailer points up the lane, square to the water.
    assert.ok(Math.abs(wrap(S.trailer - Math.atan2(-lane.d[1], -lane.d[0]))) < 0.06, 'it lies across its lane')
    // In its stall it stands clear of the way.
    standRig(day, day.parts[2].at + day.parts[2].haul.track.duration + 5, S)
    assert.ok(S.still)
    assert.ok(Math.abs(S.y - under(S.x, S.z)) < 0.03 && Math.abs(S.ay - under(S.ax, S.az)) < 0.03)
  })
})

test('it runs into no parked car, no post, no tree and none of the trailers that stand in the lot', () => {
  const still = standing()
  const others = trailers.map((t): Box => {
    const l = Math.hypot(t.hitch[0] - t.end[0], t.hitch[1] - t.end[1])
    return [(t.hitch[0] + t.end[0]) / 2, (t.hitch[1] + t.end[1]) / 2, (t.hitch[0] - t.end[0]) / l, (t.hitch[1] - t.end[1]) / l, l / 2, 1.1]
  })
  assert.ok(still.cars.length > 1000 && others.length > 3)
  days.forEach((day, turn) => {
    for (let age = turns[turn].wait; age <= day.gone; age += step * 2)
      boxes(day, age).forEach((b, k) => {
        const { room, thing } = still.near(b[0], b[1], b[2], b[3], b[4], b[4], b[5])
        assert.ok(room > 0, `the ${k ? 'trailer' : 'truck'} of rig ${turn} is ${(-room).toFixed(2)} m into a ${thing?.what} at ${b[0].toFixed(1)}, ${b[1].toFixed(1)}, ${age} s on its way`)
        for (const o of others) assert.ok(apart(b, o, 0), `rig ${turn} is in a trailer that stands at ${o[0].toFixed(0)}, ${o[1].toFixed(0)}`)
      })
  })
})

test('no rig meets another, whichever are there, nor one of the four that stand where the photograph has them', () => {
  const long = slot * turns.length
  const four = waits.map(boxesOf)
  // All seven at a time of their round, each also as it is when it was there before.
  for (let now = 0; now < long; now += 1) {
    const here: { turn: number; two: [Box, Box] }[] = []
    days.forEach((day, turn) => {
      for (const again of [0, 1, 2]) {
        const age = now + again * long - turn * slot
        if (age >= turns[turn].wait && age <= day.gone) here.push({ turn, two: boxes(day, age) })
      }
    })
    for (const { turn, two } of here) for (const [i, w] of four.entries()) for (const a of two) for (const b of w) assert.ok(apart(a, b, 0.05), `rig ${turn} meets ${waiting[i].id} at ${a[0].toFixed(0)}, ${a[1].toFixed(0)}, ${now} s`)
    for (let i = 0; i < here.length; i++)
      for (let k = 0; k < i; k++) for (const a of here[i].two) for (const b of here[k].two) assert.ok(apart(a, b, 0.05), `rigs ${here[i].turn} and ${here[k].turn} meet at ${a[0].toFixed(0)}, ${a[1].toFixed(0)}, ${now} s`)
  }
})

test('they come by day, some leave with the boat on and some without her, and by night only the two of the row are left', () => {
  const at = (time: string) => {
    const list = census(100)
    streets.streams.find((s) => s.name === 'trucks and boats at the ramp')!.each(Date.parse(time), list)
    return list.items.slice(0, list.n).map((s) => ({ model: s.model, x: s.x, z: s.z, id: s.id, still: s.still, lights: s.lights, fade: s.fade }))
  }
  // Four stand there, two of them with a boat on, and others come and go.
  const noon = at('2026-12-19T12:30:00-05:00')
  assert.ok(noon.length >= 16, `${noon.length}`)
  assert.ok(noon.filter((s) => s.model === 'runabout-dry').length >= 2)
  const night = at('2026-12-20T03:00:00-05:00')
  assert.deepEqual(night.map((s) => s.model).sort(), ['pickup', 'pickup', 'trailer', 'trailer'])
  assert.ok(night.every((s) => s.still))
  // They stand with their lights off, as the parked cars beside them do.
  assert.ok(night.every((s) => !s.lights))
  // Nobody is there or gone at once: in a tenth of a second a fade goes no farther than a step of its two seconds.
  const steps = (from: string, seconds: number) => {
    let last = new Map<string, number>()
    for (let t = 0; t <= seconds; t += 0.1) {
      const now = new Map(at(new Date(Date.parse(from) + t * 1000).toISOString()).filter((s) => s.model !== 'runabout-dry' && s.model !== 'skiff-dry').map((s) => [s.model + s.id, s.fade] as const))
      if (t > 0) for (const key of new Set([...last.keys(), ...now.keys()])) assert.ok(Math.abs((now.get(key) ?? 0) - (last.get(key) ?? 0)) < 0.2, `${key} goes from ${last.get(key)} to ${now.get(key)} at ${t.toFixed(1)} s after ${from}`)
      last = now
    }
  }
  for (const from of ['2026-12-19T07:12:58-05:00', '2026-12-19T07:54:58-05:00', '2026-12-19T16:35:55-05:00', '2026-12-19T17:35:55-05:00']) steps(from, 7)
  // One of each of the seven turns comes and goes within a round.
  steps('2026-12-19T12:00:00-05:00', slot * turns.length)
  assert.ok(days.some((d) => d.on < Infinity) && days.some((d) => d.on === Infinity))
})

test('the rigs of the photograph that are not drawn with the lot are the five drawn here, each hitched and in its place', () => {
  // Nothing of the photograph is left out and nothing stands there twice.
  const rows = (read<{ trailers: { id: string; hitch: number[]; end: number[]; moves?: boolean }[] }>('data/scene/trailers-2026.json').trailers).filter((t) => t.moves)
  assert.deepEqual(rows.map((t) => t.id).sort(), [...replaced, ...waiting.map((w) => w.id)].sort())
  const local = ([lon, lat]: number[]) => [(lon + 82.458) * 98432.57, (27.922 - lat) * 110818.18]
  for (const [i, w] of waiting.entries()) {
    const row = rows.find((t) => t.id === w.id)!
    const s = waits[i]
    // The ball under the coupling, the coupling where the photograph has it, and the trailer lying the way it lay.
    const ball = [s.x - Math.cos(s.truck) * rig.ball, s.z - Math.sin(s.truck) * rig.ball],
      hitch = local(row.hitch),
      end = local(row.end)
    assert.ok(Math.hypot(ball[0] - hitch[0], ball[1] - hitch[1]) < 0.12, `${w.id} is hitched ${Math.hypot(ball[0] - hitch[0], ball[1] - hitch[1]).toFixed(2)} m off`)
    assert.ok(Math.hypot(s.ax + Math.cos(s.trailer) * rig.tongue - ball[0], s.az + Math.sin(s.trailer) * rig.tongue - ball[1]) < 0.02, w.id)
    assert.ok(Math.abs(wrap(s.trailer - Math.atan2(hitch[1] - end[1], hitch[0] - end[0]))) < 0.06, w.id)
    assert.ok(Math.abs(wrap(s.truck - s.trailer)) < 0.5, `${w.id} is folded at the hitch`)
    // The room it stands in is its own.
    for (const [k, other] of waits.entries()) if (k < i) for (const a of boxesOf(s)) for (const b of boxesOf(other)) assert.ok(apart(a, b, 0.05), `${w.id} and ${waiting[k].id}`)
  }
})
