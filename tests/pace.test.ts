import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mayDraw, pacer, patience, type Fences } from '../src/atlas/pace'
import * as pace from '../src/atlas/pace'

/** A stand-in for the graphics card: fences that finish when the test says so, and a hand-wound clock. */
function machine() {
  const done = new Set<unknown>(),
    live = new Set<unknown>()
  let time = 0,
    flushed = 0
  const queue: (() => void)[] = []
  const gl = {
    SYNC_GPU_COMMANDS_COMPLETE: 0x9117,
    TIMEOUT_EXPIRED: 0x911b,
    fenceSync: () => {
      const sync = {}
      live.add(sync)
      return sync
    },
    clientWaitSync: (sync: unknown) => (done.has(sync) ? 0x911a : 0x911b),
    deleteSync: (sync: unknown) => void live.delete(sync),
    flush: () => void flushed++,
  } as unknown as Fences
  let landings = 0
  const p = pacer(gl, () => void landings++, () => time, (check) => void queue.push(check))
  /** One animation frame later: the queued checks run. */
  const tick = (ms: number) => {
    time += ms
    for (const check of queue.splice(0)) check()
  }
  return {
    pace: p,
    tick,
    live,
    queued: () => queue.length,
    landings: () => landings,
    flushed: () => flushed,
    /** The card finishes everything sent so far. */
    finish: () => {
      for (const sync of live) done.add(sync)
    },
  }
}

test('frame pacing: a machine with a graphics card is never held, whatever its frames cost', () => {
  assert.equal(mayDraw(false, false), true)
  assert.equal(mayDraw(false, true), true)
})

test('frame pacing: a machine drawing on the processor is sent one frame at a time, with no rest after it', () => {
  assert.equal(mayDraw(true, true), false)
  assert.equal(mayDraw(true, false), true)
  const m = machine()
  assert.equal(m.pace.inFlight, false)
  m.pace.drawn()
  assert.equal(m.pace.inFlight, true)
  assert.equal(mayDraw(true, m.pace.inFlight), false)
  // Display frames go by while the card works: the frame is still in flight.
  m.tick(16)
  m.tick(16)
  assert.equal(m.pace.inFlight, true)
  // It lands, however slow it was, and the very next frame may be sent: there is no rest.
  m.finish()
  m.tick(900)
  assert.equal(m.pace.inFlight, false)
  assert.equal(mayDraw(true, m.pace.inFlight), true)
  assert.ok(m.pace.cost! >= 900)
  assert.equal(m.landings(), 1)
})

test('frame pacing: a slow card causes no pause, however many slow frames it draws', () => {
  // Frames of 60, 300 and 2,000 ms, one after another: after each the next may go at once.
  const m = machine()
  for (const ms of [60, 60, 300, 300, 2000, 2000, 95, 95]) {
    m.pace.drawn()
    m.finish()
    m.tick(ms)
    assert.equal(m.pace.inFlight, false, `held after a frame of ${ms} ms`)
    assert.equal(mayDraw(true, m.pace.inFlight), true)
    assert.equal(mayDraw(false, m.pace.inFlight), true)
  }
  // Nothing that rested or stilled the picture is left to call.
  for (const name of ['rest', 'held', 'slowly', 'longestRest', 'quick']) assert.equal(name in pace, false, `pace.ts still exports ${name}`)
})

test('frame pacing: one frame is timed at a time, its fence is let go, and a stuck one is given up', () => {
  const m = machine()
  m.pace.drawn()
  m.pace.drawn()
  assert.equal(m.live.size, 1, 'a second fence was made while one was in flight')
  assert.equal(m.flushed(), 1)
  m.finish()
  m.tick(20)
  assert.equal(m.live.size, 0, 'the fence was not deleted')
  // A fence the card never signals is not waited for past patience.
  m.pace.drawn()
  m.tick(patience + 1)
  assert.equal(m.pace.inFlight, false)
  assert.equal(m.landings(), 2)
  // After dispose nothing is timed or polled.
  m.pace.drawn()
  m.pace.dispose()
  assert.equal(m.live.size, 0)
  m.tick(16)
  assert.equal(m.landings(), 2)
  m.pace.drawn()
  assert.equal(m.live.size, 0)
})

test('the scene paces motion by the display and by nothing else', () => {
  // The rules of the loop are checked where they can be run (atlas-loop.test.ts, quality.test.ts). This reads the scene
  // itself, so that a timer for motion, a freeze or a rest cannot come back unnoticed.
  const scene = readFileSync(new URL('../src/atlas/scene.ts', import.meta.url), 'utf8')
  // Two timers are allowed: the look taken a few times a second while everything that moves is out of sight, and the four
  // seconds a lost graphics card is given to come back before the page says so (`fail`). Neither paces motion.
  const timers = [...scene.matchAll(/(?:window\.)?setTimeout\(([^,)]*)/g)].map((m) => m[1].trim())
  assert.deepEqual(
    timers.filter((what) => what !== 'request' && what !== 'run'),
    ['drift', 'fail'],
    `timers in scene.ts: ${timers.join(', ')}`,
  )
  assert.match(scene, /glance = window\.setTimeout\(drift, lookEvery\)/)
  assert.doesNotMatch(scene, /setInterval/)
  // Nothing stills what moves because frames are slow, and nothing rests after one.
  for (const gone of ['labouring', 'paceFor', 'pace.held', 'lull', 'level.flow', 'longestRest']) assert.equal(scene.includes(gone), false, `scene.ts still has ${gone}`)
  // What follows a frame is decided in one place, and motion asks the display.
  assert.match(scene, /const next = nextFrame\(/)
  assert.match(scene, /if \(next === 'display'\) loop\.request\(\)/)
  // A machine with no card is held only to one frame in flight.
  assert.match(scene, /if \(!mayDraw\(software, pace\.inFlight\)\) \{[^}]*return loop\.request\(\)\n\s*\}/)
})
