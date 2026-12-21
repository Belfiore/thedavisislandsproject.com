import { test } from 'node:test'
import assert from 'node:assert/strict'
import { atlasLoop } from '../src/atlas/loop'
import { afterTheMinute, clock, instantOf, nextMinute, wallOf, type Wall } from '../src/atlas/clock'

// The atlas's one drawing loop and its clock, against a simulated display and simulated timers.
// Modelled on the storm replay's loop test (tests/storm-theatre.test.ts): the measure is how
// many frames the display is asked for, and it must never be more than one at a time.

const wall = (year: number, month: number, day: number, hour = 0, minute = 0): Wall => ({ year, month, day, hour, minute })

/** A display, a page and its timers, all wound by hand. */
function page(start: number) {
  let time = start,
    ids = 0,
    hidden = false
  const waiting = new Map<number, (now: number) => void>()
  const timeouts = new Map<number, { fn: () => void; due: number }>()
  let asked = 0,
    timersMade = 0
  const fire = (until: number) => {
    for (;;) {
      const next = [...timeouts.entries()].filter(([, t]) => t.due <= until).sort((a, b) => a[1].due - b[1].due)[0]
      if (!next) break
      timeouts.delete(next[0])
      time = Math.max(time, next[1].due)
      next[1].fn()
    }
    time = until
  }
  return {
    now: () => time,
    later: (fn: () => void, ms: number) => {
      timersMade++
      timeouts.set(++ids, { fn, due: time + ms })
      return ids
    },
    cancel: (handle: unknown) => void timeouts.delete(handle as number),
    raf: (step: (now: number) => void) => {
      asked++
      waiting.set(++ids, step)
      return ids
    },
    cancelRaf: (handle: number) => void waiting.delete(handle),
    hidden: () => hidden,
    hide: () => (hidden = true),
    unhide: () => (hidden = false),
    /** One display frame, 16 ms on: runs what waits, and returns how many callbacks ran. A hidden page shows no frames. */
    frame() {
      fire(time + 16)
      if (hidden) return 0
      const batch = [...waiting.values()]
      waiting.clear()
      for (const step of batch) step(time)
      return batch.length
    },
    /** Time passes with no display frame due: only timers fire. */
    pass(ms: number) {
      fire(time + ms)
    },
    get waiting() {
      return waiting.size
    },
    get timers() {
      return timeouts.size
    },
    get asked() {
      return asked
    },
    get timersMade() {
      return timersMade
    },
  }
}

/** A scene reduced to what matters here: it records the instant of every frame it draws. */
function scene(start = instantOf(wall(2026, 12, 20, 9, 14)) + 20000) {
  const p = page(start)
  const c = clock(p)
  const drawn: number[] = []
  const minutes: number[] = []
  let inside: (() => void) | undefined
  const loop = atlasLoop({
    paint: (_now, at) => {
      drawn.push(at)
      inside?.()
    },
    clock: c,
    minute: (at) => minutes.push(at),
    raf: p.raf,
    cancelRaf: p.cancelRaf,
    hidden: p.hidden,
  })
  return { p, c, loop, drawn, minutes, during: (fn?: () => void) => (inside = fn) }
}

test('the atlas loop: any number of requests before a frame give one frame', () => {
  const { p, loop, drawn } = scene()
  assert.equal(loop.pending, false)
  assert.equal(p.waiting, 0, 'nothing is asked of the display until something asks')
  for (let i = 0; i < 500; i++) loop.request()
  assert.equal(p.waiting, 1)
  assert.equal(p.asked, 1)
  assert.equal(loop.pending, true)
  assert.equal(p.frame(), 1)
  assert.equal(drawn.length, 1)
  assert.equal(loop.pending, false)
  // At rest the display is not asked again.
  for (let i = 0; i < 10; i++) assert.equal(p.frame(), 0)
  assert.equal(drawn.length, 1)
  assert.equal(loop.frames, 1)
})

test('the atlas loop: a frame that asks for the next, however often, is still one loop', () => {
  const { p, loop, drawn, during } = scene()
  // The water moving, the camera easing and a held frame each ask from inside the frame; here all at once.
  let moving = 60
  during(() => {
    if (moving-- > 0) for (let i = 0; i < 7; i++) loop.request()
  })
  loop.request()
  for (let i = 0; i < 60; i++) {
    assert.equal(p.frame(), 1, `frame ${i}`)
    assert.ok(p.waiting <= 1)
  }
  assert.equal(drawn.length, 60)
  // Requests from outside while one waits add nothing either.
  for (let i = 0; i < 20; i++) loop.request()
  assert.equal(p.waiting, 1)
  assert.equal(p.frame(), 1)
  // The motion is over: the loop rests.
  assert.equal(p.frame(), 0)
  assert.equal(p.waiting, 0)
  assert.equal(p.asked, drawn.length, 'the display was asked exactly once for each frame drawn')
})

test('the atlas loop: a frame drawn at once takes the place of the one waiting', () => {
  const { p, loop, drawn, during } = scene()
  // A resize clears the canvas: the scene draws at once, with or without a frame already asked for.
  loop.draw(1000)
  assert.equal(drawn.length, 1)
  assert.equal(p.waiting, 0)
  loop.request()
  assert.equal(p.waiting, 1)
  loop.draw(1016)
  assert.equal(drawn.length, 2)
  assert.equal(p.waiting, 0, 'the frame that was waiting is not drawn as well')
  assert.equal(p.frame(), 0)
  assert.equal(drawn.length, 2)
  // Asked for from inside a frame, it is one more frame, not a frame within a frame.
  let once = true
  during(() => {
    if (!once) return
    once = false
    loop.draw(1032)
    loop.draw(1032)
  })
  loop.request()
  assert.equal(p.frame(), 1)
  assert.equal(drawn.length, 3)
  assert.equal(p.waiting, 1)
  assert.equal(p.frame(), 1)
  assert.equal(drawn.length, 4)
  assert.equal(p.frame(), 0)
  // After dispose it draws nothing.
  loop.dispose()
  loop.draw(2000)
  assert.equal(drawn.length, 4)
})

test('the atlas loop: scrubbing fast draws one frame, at the last time chosen', () => {
  const { p, c, loop, drawn, minutes } = scene()
  loop.request()
  p.frame()
  const day = wall(2026, 12, 19)
  // A fast drag: 300 slider values between two display frames.
  for (let i = 0; i < 300; i++) {
    c.hold(instantOf({ ...day, hour: Math.floor((i * 4) / 60), minute: (i * 4) % 60 }))
    loop.request()
  }
  assert.equal(p.waiting, 1)
  assert.equal(p.frame(), 1)
  assert.equal(drawn.length, 2)
  assert.equal(drawn[1], instantOf({ ...day, hour: 19, minute: 56 }), 'the frame shows the last value, and none between')
  assert.equal(c.live, false)
  // A long drag, a value a frame: a frame each, never a second loop.
  for (let i = 0; i < 240; i++) {
    c.hold(instantOf({ ...day, hour: 0, minute: 0 }) + i * 300000)
    loop.request()
    loop.request()
    assert.equal(p.frame(), 1)
  }
  assert.equal(drawn.length, 242)
  assert.equal(p.waiting, 0)
  // Scrubbing backward is as good as forward: the same time gives the same instant to draw.
  c.hold(drawn[1])
  loop.request()
  p.frame()
  assert.equal(drawn.at(-1), drawn[1])
  // The words beside the slider were told each minute shown, once.
  assert.equal(new Set(minutes.map((at) => Math.floor(at / 60000))).size, minutes.length - 1, 'only the return to an earlier minute repeats one')
  // Held, nothing wakes the loop: no timer was left behind by any of it.
  assert.equal(p.timers, 0)
  p.pass(3600000)
  assert.equal(p.waiting, 0)
  assert.equal(drawn.length, 243)
})

test('the atlas loop: a live map at rest is drawn once a minute by one timer, set only by a drawn frame', () => {
  const start = instantOf(wall(2026, 12, 20, 9, 14)) + 20000
  const { p, c, loop, drawn, minutes } = scene(start)
  assert.equal(p.timers, 0, 'nothing is timed before the first frame')
  loop.request()
  assert.equal(p.timers, 0, 'asking for a frame sets no timer')
  p.frame()
  assert.equal(p.timers, 1, 'the drawn frame set the one timer')
  assert.equal(c.armed, true)
  assert.equal(drawn.length, 1)
  assert.equal(drawn[0], start + 16, 'the frame read the real time')
  // The rest of the minute: no frames, one timer.
  p.pass(nextMinute(start) - p.now() - 1)
  assert.equal(p.waiting, 0)
  assert.equal(p.timers, 1)
  // The minute turns: the timer asks for a frame and is spent. Only the frame sets the next.
  p.pass(1 + afterTheMinute)
  assert.equal(p.waiting, 1)
  assert.equal(p.timers, 0)
  assert.equal(c.armed, false)
  p.frame()
  assert.equal(drawn.length, 2)
  assert.equal(wallOf(drawn[1]).minute, 15, 'and it shows the new minute')
  assert.equal(p.timers, 1)
  // Ten minutes at rest: ten frames, never more than one timer or one frame waiting.
  for (let i = 0; i < 10 * 3750; i++) {
    p.frame()
    assert.ok(p.timers <= 1 && p.waiting <= 1)
  }
  assert.equal(drawn.length, 12)
  assert.deepEqual(
    drawn.slice(1).map((at) => wallOf(at).minute),
    [15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25],
  )
  assert.equal(minutes.length, 12, 'the time shown was told once for each minute')
  assert.equal(p.timersMade, 12, 'one timer a minute')
})

test('the atlas loop: a scene that draws every frame keeps one timer and tells the time once a minute', () => {
  const start = instantOf(wall(2026, 6, 21, 15, 0)) + 500
  const { p, loop, drawn, minutes, during } = scene(start)
  // The water is moving: every frame asks for the next.
  during(() => loop.request())
  loop.request()
  // Three minutes of frames at 16 ms.
  for (let i = 0; i < 11250; i++) {
    assert.equal(p.frame(), 1)
    assert.ok(p.timers <= 1)
  }
  assert.equal(drawn.length, 11250)
  // The frames did not set a timer each: one for each minute that began.
  assert.equal(p.timersMade, 4)
  assert.equal(minutes.length, 4, 'the displayed time changed at most once a minute')
  assert.deepEqual(
    minutes.map((at) => wallOf(at).minute),
    [0, 1, 2, 3],
  )
})

test('the atlas loop: switching between a chosen time and "Now"', () => {
  const start = instantOf(wall(2026, 12, 20, 9, 14)) + 20000
  const { p, c, loop, drawn } = scene(start)
  loop.request()
  p.frame()
  assert.equal(p.timers, 1)
  // A chosen time: the timer is cancelled at once, and the frame sets none.
  const chosen = instantOf(wall(2026, 12, 19, 19, 0))
  c.hold(chosen)
  loop.request()
  assert.equal(p.timers, 0)
  p.frame()
  assert.equal(drawn.at(-1), chosen)
  assert.equal(p.timers, 0)
  p.pass(600000)
  assert.equal(p.waiting, 0, 'a held map is not woken')
  assert.equal(drawn.length, 2)
  // "Now": one frame at the real time, and the timer is set again by that frame.
  c.resume()
  loop.request()
  assert.equal(p.timers, 0, 'not by the button')
  p.frame()
  assert.equal(drawn.at(-1), p.now())
  assert.equal(p.timers, 1)
  // Back and forth quickly, many times between frames: one frame, and the last mode wins.
  for (let i = 0; i < 100; i++) {
    c.hold(chosen + i * 60000)
    loop.request()
    c.resume()
    loop.request()
  }
  assert.equal(p.waiting, 1)
  assert.equal(p.timers, 0, 'holding cancelled the timer, and nothing but a frame sets it')
  p.frame()
  assert.equal(drawn.at(-1), p.now())
  assert.equal(p.timers, 1)
  for (let i = 0; i < 100; i++) {
    c.resume()
    loop.request()
    c.hold(chosen + i * 60000)
    loop.request()
  }
  p.frame()
  assert.equal(drawn.at(-1), chosen + 99 * 60000)
  assert.equal(p.timers, 0)
})

test('the atlas loop: a hidden page is not woken, and showing it draws once at the real time', () => {
  const start = instantOf(wall(2026, 12, 20, 9, 14)) + 20000
  const { p, c, loop, drawn } = scene(start)
  loop.request()
  p.frame()
  assert.equal(p.timers, 1)
  // The page is hidden: the timer is cancelled.
  p.hide()
  loop.hide()
  assert.equal(p.timers, 0)
  assert.equal(c.armed, false)
  // Forty minutes hidden: nothing drawn, nothing timed.
  for (let i = 0; i < 1000; i++) p.frame()
  p.pass(40 * 60000)
  assert.equal(drawn.length, 1)
  assert.equal(p.timers, 0)
  assert.equal(p.waiting, 0)
  // Something asks for a frame while hidden (a late answer from the network): it waits, and sets no timer.
  loop.request()
  loop.request()
  assert.equal(p.waiting, 1)
  p.frame()
  assert.equal(drawn.length, 1)
  assert.equal(p.timers, 0)
  // Shown again: one frame, at the time it is now, and the timer runs again.
  p.unhide()
  loop.show()
  loop.show()
  assert.equal(p.waiting, 1)
  assert.equal(p.frame(), 1)
  assert.equal(drawn.length, 2)
  assert.equal(drawn[1], p.now())
  assert.ok(drawn[1] - drawn[0] > 40 * 60000)
  assert.equal(p.timers, 1)
  // A frame during which the page is hidden (the display's last, as it goes) sets no timer.
  const late = scene(start)
  late.during(() => late.p.hide())
  late.loop.request()
  late.p.frame()
  assert.equal(late.drawn.length, 1)
  assert.equal(late.p.timers, 0, 'hidden by the time the frame ended: no timer')
  // A held clock comes back to the same held time.
  const held = scene(start)
  const chosen = instantOf(wall(2026, 12, 19, 21, 0))
  held.c.hold(chosen)
  held.loop.request()
  held.p.frame()
  held.p.hide()
  held.loop.hide()
  held.p.pass(3600000)
  held.p.unhide()
  held.loop.show()
  held.p.frame()
  assert.deepEqual(held.drawn, [chosen, chosen])
  assert.equal(held.p.timers, 0)
})

test('the atlas loop: after dispose nothing is drawn, asked for or timed', () => {
  const { p, c, loop, drawn } = scene()
  loop.request()
  p.frame()
  assert.equal(p.timers, 1)
  loop.request()
  assert.equal(p.waiting, 1)
  loop.dispose()
  assert.equal(p.waiting, 0, 'the waiting frame is cancelled')
  assert.equal(p.timers, 0, 'and the timer')
  loop.request()
  loop.show()
  c.resume()
  for (let i = 0; i < 10; i++) p.frame()
  p.pass(600000)
  assert.equal(drawn.length, 1)
  assert.equal(p.waiting, 0)
  assert.equal(p.timers, 0)
  // Disposed from inside a frame (the scene fails as it draws): that frame is the last.
  const dying = scene()
  dying.during(() => {
    dying.loop.request()
    dying.loop.dispose()
  })
  dying.loop.request()
  dying.p.frame()
  for (let i = 0; i < 10; i++) dying.p.frame()
  dying.p.pass(600000)
  assert.equal(dying.drawn.length, 1)
  assert.equal(dying.p.waiting, 0)
  assert.equal(dying.p.timers, 0)
})

test('the atlas loop: a frame that throws does not end the loop or fork it', () => {
  const { p, loop, drawn, during } = scene()
  let fail = true
  during(() => {
    if (fail) throw new Error('lost context')
  })
  loop.request()
  assert.throws(() => p.frame(), /lost context/)
  assert.equal(drawn.length, 1)
  assert.equal(loop.pending, false)
  fail = false
  loop.request()
  loop.request()
  assert.equal(p.waiting, 1)
  assert.equal(p.frame(), 1)
  assert.equal(drawn.length, 2)
})
