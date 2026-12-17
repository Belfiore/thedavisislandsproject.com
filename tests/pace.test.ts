import { test } from 'node:test'
import assert from 'node:assert/strict'
import { givesUp, held, longestRest, mayShade, pacer, patience, quick, rest, slowly, tooSlowToShade, type Fences } from '../src/atlas/pace'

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
  const pace = pacer(gl, () => void landings++, () => time, (check) => void queue.push(check))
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
    frame(ms: number, shading = false) {
      pace.drawn(shading)
      const mine = [...live]
      time += ms
      for (const sync of mine) done.add(sync)
      for (const check of queue.splice(0)) check()
    },
  }
}

test('frame pacing: the rules for resting and for shading', () => {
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
  // The shading is tried only after a quick plain frame, and one slow first frame does not rule it out.
  assert.equal(mayShade([], false), false)
  assert.equal(mayShade([900], false), false)
  assert.equal(mayShade([900, 14], false), true)
  assert.equal(mayShade([14, 900], false), true)
  assert.equal(mayShade([900, 700], false), false)
  assert.equal(mayShade([14, 12], true), false)
  // It is given up after two slow shaded frames in a row, not after one.
  assert.equal(givesUp([tooSlowToShade + 1]), false)
  assert.equal(givesUp([900, 30]), false)
  assert.equal(givesUp([30, 900]), false)
  assert.equal(givesUp([900, 800]), true)
})

test('frame pacing: a fast machine is never held and gets its shading', () => {
  const m = machine()
  assert.equal(m.pace.held(), false)
  assert.equal(m.pace.mayShade(), false, 'nothing is timed yet')
  assert.equal(m.pace.unsure(), true)
  // The first frame prepares shapes and shaders, so it is slow even here.
  m.frame(420)
  assert.equal(m.pace.held(), false)
  assert.equal(m.pace.mayShade(), false)
  assert.equal(m.pace.unsure(), true, 'a second plain frame is timed before deciding')
  m.frame(12)
  assert.equal(m.pace.mayShade(), true)
  assert.equal(m.pace.unsure(), false)
  // The first shaded frame is slow too. One slow shaded frame keeps the shading.
  m.frame(380, true)
  assert.equal(m.pace.mayShade(), true)
  assert.equal(m.pace.held(), false)
  for (let i = 0; i < 30; i++) {
    m.frame(18, true)
    assert.equal(m.pace.held(), false)
    assert.equal(m.pace.mayShade(), true)
  }
  assert.deepEqual(m.pace.recent(), [18, 18])
  assert.equal(m.landings(), 33)
  assert.equal(m.live.size, 0, 'every fence is deleted')
})

test('frame pacing: a machine with no graphics card draws one frame at a time and is never shaded', () => {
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
  assert.equal(m.pace.mayShade(), false)
  assert.equal(m.pace.unsure(), false, 'two plain frames have been timed, so no more are drawn just to time them')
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

test('frame pacing: shading that is too slow is dropped for the visit, and a stuck frame is not waited for forever', () => {
  const m = machine()
  m.frame(300)
  m.frame(40)
  assert.equal(m.pace.mayShade(), true)
  m.frame(600, true)
  assert.equal(m.pace.mayShade(), true)
  m.frame(550, true)
  assert.equal(m.pace.mayShade(), false, 'two slow shaded frames in a row')
  // Quick plain frames afterwards do not bring it back.
  for (let i = 0; i < 5; i++) m.frame(30)
  assert.equal(m.pace.mayShade(), false)
  assert.equal(m.pace.held(), false)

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
