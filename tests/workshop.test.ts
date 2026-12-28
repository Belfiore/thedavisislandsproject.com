import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { shares, type Lamp } from '../src/atlas/lamps'
import { within } from '../src/atlas/life/roads'
import { islandMesh } from '../src/atlas/street/mesh'
import { finish, slice, workshop, type Step, type Steps } from '../src/atlas/workshop'
import { islandBuildings } from '../src/content/island'

/** A workshop with a clock of its own, where each step takes `cost` milliseconds. */
function bench(steps: Step[], cost: number, gap?: () => number) {
  let clock = 0,
    done = 0,
    shown = 0,
    handle = 0
  const turns = new Map<number, () => void>()
  const shop = workshop({
    work: () => {
      const step = steps[done]
      if (step) {
        done++
        clock += cost
      }
      return step
    },
    made: () => shown++,
    gap,
    now: () => clock,
    later: (turn) => (turns.set(++handle, turn), handle),
    cancel: (h) => void turns.delete(h),
  })
  return {
    shop,
    turns,
    /** Runs the turn that waits, and says how long it kept the page. */
    turn() {
      const [[h, run]] = turns
      turns.delete(h)
      const from = clock
      run()
      return clock - from
    },
    get done() {
      return done
    },
    get shown() {
      return shown
    },
  }
}

test('the page gets its turn after every few milliseconds of work, however much there is', () => {
  const b = bench(Array<Step>(100).fill('more').concat('made'), 3)
  b.shop.wake()
  b.shop.wake()
  assert.equal(b.turns.size, 1, 'one turn waits however often it is woken')
  assert.equal(b.done, 0, 'nothing is made in the call that wakes it')
  let turns = 0
  while (b.turns.size) {
    assert.ok(b.turn() < slice + 3, 'a turn ends with the step that takes it past its time')
    assert.ok(b.turns.size <= 1)
    turns++
  }
  assert.equal(b.done, 101)
  assert.ok(turns >= Math.floor((101 * 3) / (slice + 3)), `${turns} turns`)
  assert.equal(b.shown, 1)
})

test('a frame is asked for once a turn, and a workshop with nothing to do sleeps', () => {
  const b = bench(['made', 'made', 'made'], 1)
  b.shop.wake()
  b.turn()
  assert.equal(b.shown, 1)
  assert.equal(b.turns.size, 0)
  b.shop.wake()
  b.turn()
  assert.equal(b.shown, 1, 'nothing was made, so nothing is drawn')
  b.shop.wake()
  b.shop.dispose()
  assert.equal(b.turns.size, 0)
  b.shop.wake()
  assert.equal(b.turns.size, 0, 'and it is not woken once the map is gone')
})

test('a machine that draws slowly is shown what was made now and then, and always all of it at the end', () => {
  const steps = Array.from({ length: 200 }, (_, i): Step => (i % 5 === 4 ? 'made' : 'more'))
  const [quick, slow] = [bench(steps, 10), bench(steps, 10, () => 500)]
  for (const b of [quick, slow]) {
    b.shop.wake()
    while (b.turns.size) b.turn()
    assert.equal(b.done, 200)
  }
  assert.equal(quick.shown, 40)
  assert.ok(slow.shown <= 6, `${slow.shown} frames in two seconds`)
  // The last thing made is never left unseen, however lately a frame was asked for.
  const last = bench(['made', 'more', 'more', 'made'], 20, () => 1e6)
  last.shop.wake()
  while (last.turns.size) last.turn()
  assert.equal(last.shown, 2)
})

test('finish does every step and gives what was made', () => {
  function* count(): Steps<number> {
    let n = 0
    for (; n < 5; n++) yield
    return n
  }
  assert.equal(finish(count()), 5)
})

test('a close view only says which roofs it wants: they are built between frames, and are the same roofs', () => {
  const some = islandBuildings.slice(0, 60)
  const [between, atOnce] = [islandMesh(some, true), islandMesh(some, true)]
  const all = { at: new T.Vector3(), reach: 1e5 }
  const sum = (group: T.Object3D) => {
    const out: number[] = []
    group.traverse((o) => {
      const p = (o as T.Mesh).geometry?.getAttribute?.('position')
      if (p) out.push(p.count, (p.array as Float32Array).reduce((a, b) => a + b, 0))
    })
    return out
  }
  const before = sum(between.group)
  assert.equal(between.detail(true, all.at, all.reach, 'later'), true, 'it says that squares wait')
  assert.deepEqual(sum(between.group), before, 'and has built none of them')
  let made = 0,
    steps = 0
  for (let step = between.work(); step; step = between.work()) {
    steps++
    if (step === 'made') made++
  }
  assert.ok(made > 0 && steps > made * 5, `${steps} steps for ${made} squares`)
  assert.equal(between.detail(true, all.at, all.reach, 'later'), false)
  atOnce.detail(true, all.at, all.reach, true)
  // The squares come in the order of their distance or of the list: the same ones all the same.
  const sorted = (list: number[]) => [...list].sort((a, b) => a - b)
  assert.deepEqual(sorted(sum(between.group)), sorted(sum(atOnce.group)))
})

test('a place is in or out of a shore as it was when every edge was asked', () => {
  // A ring with a bay in it, corners on the lines between the bands, and a second ring apart from it.
  const rings: [number, number][][] = [
    [[0, 0], [40, 0], [40, 30], [25, 30], [20, 10], [15, 30], [0, 30]],
    [[60, -20], [80, -5], [60, 10]],
  ]
  const slow = (x: number, z: number) =>
    rings.some((ring) => ring.reduce((hit, [ax, az], i) => {
      const [bx, bz] = ring[(i + ring.length - 1) % ring.length]
      return az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax) ? !hit : hit
    }, false))
  const quick = within(rings)
  for (let x = -5; x <= 85; x += 1.25) for (let z = -25; z <= 35; z += 1.25) assert.equal(quick(x, z), slow(x, z), `${x}, ${z}`)
})

test('lamps share the ground as they did when each was held against all', () => {
  const lamps = Array.from({ length: 300 }, (_, i): Lamp => {
    const at = (n: number) => ((i * 7919 * n) % 997) / 4
    return { id: String(i), form: 'cobra', head: [0, 0, 0], pool: [at(3) - 120, i % 9 ? 0 : 3, at(5) - 120], reach: i % 11 ? 8 + (i % 7) : 0 }
  })
  const over = (a: Lamp, b: Lamp) => (Math.abs(a.pool[1] - b.pool[1]) > 1.5 ? 0 : Math.max(0, 1 - ((a.pool[0] - b.pool[0]) ** 2 + (a.pool[2] - b.pool[2]) ** 2) / b.reach ** 2) ** 2)
  assert.deepEqual(shares(lamps), lamps.map((a) => (a.reach ? 1 / lamps.reduce((sum, b) => sum + (b === a ? 1 : b.reach ? over(a, b) : 0), 0) : 0)))
})
