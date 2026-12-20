import { test } from 'node:test'
import assert from 'node:assert/strict'
import { held, longestRest, pacer, patience, quick, rest, slowly, type Fences } from '../src/atlas/pace'

/** A stand-in for the graphics card: fences that finish when the test says so, and a hand-wound clock. */
function machine(free = false) {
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
  const pace = pacer(gl, () => void landings++, () => time, (check) => void queue.push(check), free)
  /** One animation frame later: the queued checks run. */
  const tick = (ms: number) => {
    time += ms
    for (const check of queue.splice(0)) check()
  }
  return {
    pace,
    tick,
    live,
    landings: () => landings,
    flushed: () => flushed,
    /** Draws a frame that the card finishes after `ms`. */
    frame(ms: number) {
      pace.drawn()
      const mine = [...live]
      time += ms
      for (const sync of mine) done.add(sync)
      for (const check of queue.splice(0)) check()
    },
  }
}

test('frame pacing: the rules for resting', () => {
  // A quick frame earns no rest. A slow one rests for twice the time it ran over, up to a limit.
  assert.equal(rest(16), 0)
  assert.equal(rest(quick), 0)
  assert.equal(rest(quick + 50), 100)
  assert.equal(rest(600), 1000)
  assert.equal(rest(5000), longestRest)
  // One slow frame is not a slow machine: the first frame of a view is slow everywhere.
  assert.equal(slowly([]), false)
  assert.equal(slowly([900]), false)
  assert.equal(slowly([900, 12]), false)
  assert.equal(slowly([12, 900]), false)
  assert.equal(slowly([900, 700]), true)
  assert.equal(slowly([12, 900, 700]), true)
  assert.equal(slowly([900, 700, 12]), false)
  // A fast machine is never held, even with a frame in flight.
  assert.equal(held([12, 14], true, 0), false)
  assert.equal(held([900], true, 0), false)
  // A slow one waits for the frame in flight, then for the rest.
  assert.equal(held([900, 600], true, 5000), true)
  assert.equal(held([900, 600], false, 999), true)
  assert.equal(held([900, 600], false, 1000), false)
})

test('frame pacing: a fast machine is never held', () => {
  const m = machine()
  assert.equal(m.pace.held(), false)
  assert.deepEqual(m.pace.recent(), [], 'nothing is timed yet')
  // The first frame prepares shapes and shaders, so it is slow even here.
  m.frame(420)
  assert.equal(m.pace.held(), false)
  m.frame(12)
  assert.deepEqual(m.pace.recent(), [420, 12])
  // A slow frame among quick ones (a new part of the map being prepared) holds nothing either.
  m.frame(380)
  assert.equal(m.pace.held(), false)
  for (let i = 0; i < 30; i++) {
    m.frame(18)
    assert.equal(m.pace.held(), false)
  }
  assert.deepEqual(m.pace.recent(), [18, 18])
  assert.equal(m.landings(), 33)
  assert.equal(m.live.size, 0, 'every fence is deleted')
})

test('frame pacing: a machine with no graphics card draws one frame at a time', () => {
  const m = machine()
  m.frame(1500)
  assert.equal(m.pace.held(), false, 'one slow frame alone changes nothing')
  // The second slow frame: now the machine is known to be slow.
  m.pace.drawn()
  assert.equal(m.pace.held(), false)
  m.tick(700)
  assert.equal(m.pace.held(), false, 'still in flight, and not yet known to be slow')
  m.frame(700)
  assert.deepEqual(m.pace.recent(), [1500, 1400])
  // After a slow frame the next one waits for the rest, then is let through.
  assert.equal(m.pace.held(), true)
  m.tick(longestRest - 1)
  assert.equal(m.pace.held(), true)
  m.tick(1)
  assert.equal(m.pace.held(), false)
  // While that frame is in flight, nothing else is sent.
  m.pace.drawn()
  assert.equal(m.live.size, 1)
  m.tick(400)
  assert.equal(m.pace.held(), true)
  m.pace.drawn()
  assert.equal(m.live.size, 1, 'one frame is timed at a time')
  m.frame(900)
  assert.deepEqual(m.pace.recent(), [1400, 1300])
  assert.equal(m.pace.held(), true)
  // If the machine speeds up (a lighter view), it is let go at once.
  m.tick(longestRest)
  m.frame(20)
  assert.equal(m.pace.held(), false)
})

test('frame pacing: a level held for measuring is never made to wait, and a stuck frame is not waited for forever', () => {
  // ?atlaslevel pins a level so it can be timed on a machine too slow for it: every frame is sent.
  const free = machine(true)
  free.frame(900)
  free.frame(800)
  assert.deepEqual(free.pace.recent(), [900, 800])
  assert.equal(free.pace.held(), false)
  free.pace.drawn()
  assert.equal(free.pace.held(), false, 'even with a frame in flight')
  // The same frames on a machine left to itself are held.
  const usual = machine()
  usual.frame(900)
  usual.frame(800)
  assert.equal(usual.pace.held(), true)

  // A fence that never signals is given up after the stated patience.
  const stuck = machine()
  stuck.pace.drawn()
  stuck.tick(patience - 1)
  assert.equal(stuck.live.size, 1)
  assert.equal(stuck.landings(), 0)
  stuck.tick(1)
  assert.equal(stuck.live.size, 0)
  assert.equal(stuck.landings(), 1)
  assert.equal(stuck.flushed(), 1, 'the frame is flushed to the card when its timing starts')
  // After the scene is destroyed nothing more is timed.
  const closed = machine()
  closed.pace.drawn()
  closed.pace.dispose()
  assert.equal(closed.live.size, 0)
  closed.pace.drawn()
  closed.tick(50)
  assert.equal(closed.live.size, 0)
  assert.equal(closed.landings(), 0)
})
