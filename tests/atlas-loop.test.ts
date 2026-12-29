import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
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

test('the atlas loop: a frame asked for only to go on building is not one to be drawn, and any other request makes it one', () => {
  const p = page(instantOf(wall(2026, 12, 20, 9, 14)) + 20000)
  const said: boolean[] = []
  let inside: (() => void) | undefined
  const loop = atlasLoop({
    paint: (_now, _at, wanted) => {
      said.push(wanted)
      inside?.()
    },
    clock: clock(p),
    raf: p.raf,
    cancelRaf: p.cancelRaf,
    hidden: p.hidden,
  })
  // Building alone: one frame waits, with nothing new to show in it.
  for (let i = 0; i < 5; i++) loop.build()
  assert.equal(p.waiting, 1)
  p.frame()
  assert.deepEqual(said, [false])
  // Building, and something to show: drawn.
  loop.build()
  loop.request()
  loop.build()
  p.frame()
  assert.deepEqual(said, [false, true])
  // Asked for from inside a frame: each kind is remembered for the frame after, and not past it.
  inside = () => loop.build()
  loop.request()
  p.frame()
  inside = () => loop.request()
  p.frame()
  inside = undefined
  p.frame()
  assert.deepEqual(said, [false, true, true, false, true])
  // A frame drawn at once, as after a resize, is always one to be drawn.
  loop.build()
  loop.draw(0)
  assert.equal(said.at(-1), true)
  assert.equal(p.waiting, 0)
  // The minute's own frame is one to be drawn.
  p.pass(61000)
  p.frame()
  assert.equal(said.at(-1), true)
})

test('the scene does not draw, on a processor, a frame that only goes on building', () => {
  const scene = readFileSync(new URL('../src/atlas/scene.ts', import.meta.url), 'utf8')
  // The frame is told why it was asked for, and one that has nothing to show is only built in.
  assert.match(scene, /function paint\(time: number, at: number, wanted: boolean\)/)
  assert.match(scene, /if \(software && landed && \(!wanted \|\| \(unbuilt && !urgent && !hand && time - free < spell\)\)\) \{/)
  assert.match(scene, /const spell = 1000\n/)
  // Every builder that still waits asks for a frame to build in, never for one to be drawn.
  const picture = scene.slice(scene.indexOf('function picture('), scene.indexOf("perf?.part('light and shadow')"))
  for (const waits of ['around.waiting', 'isle.detail(', 'yard?.waiting) ', 'shore?.waiting) ']) {
    const from = picture.indexOf(waits)
    assert.ok(from > 0, waits)
    assert.match(picture.slice(from, picture.indexOf('\n', from)), /pending\(\)$/, waits + ' asks for a frame to be drawn')
  }
  // What is finished or put off is drawn when nothing more waits, or that long after the last picture.
  assert.match(scene, /if \(\(fresh \|\| owed\) && \(!unbuilt \|\| time - free >= spell\)\) loop\.request\(\)/)
  // With a card every frame is drawn, as it was: nothing here is for a machine that has one.
  assert.doesNotMatch(scene.slice(scene.indexOf('function paint('), scene.indexOf('function picture(')), /if \(landed && /)
})

test('map life is not made while the hand moves the view', () => {
  const scene = readFileSync(new URL('../src/atlas/scene.ts', import.meta.url), 'utf8')
  // A step that waits does so for as long as the hand is on the view, not for three seconds. The hand is on the view
  // while the view moves, and for a moment after every press, notch of the wheel and key, whether or not the view moved
  // for it: the end of a zoom is a notch that moves nothing, and a step begun there took the frames of the way back.
  assert.match(
    scene,
    /const handsOff = \(step: \{ began: number; waits: boolean \}, now = performance\.now\(\)\) => \(now - movedAt < linger \|\| now - heldAt < holdFor\) && \(step\.waits \|\| now - step\.began < 3000\)/,
  )
  assert.match(scene, /const holdFor = 400\n/)
  assert.match(scene, /function idle\(run: \(\) => void, heavy = false, waits = heavy\) \{/)
  // The making of map life waits, and is still given a frame's time: only a heavy step is kept out of a frame.
  assert.match(scene, /if \(made\.warm\(hours\.time\(\)\)\) return void \(making = idle\(ready, false, true\)\)/)
  assert.match(scene, /if \(entry\[1\]\.heavy && !software\) continue/)
})

test('with no graphics card what moves by itself is held still, by the card’s name and not by how frames go', () => {
  const scene = readFileSync(new URL('../src/atlas/scene.ts', import.meta.url), 'utf8')
  // One rule for reduced motion and for a machine that draws on its processor, unless the address asks for motion.
  assert.match(scene, /const calm = \(\) => reduced\.matches \|\| \(software && !options\.flow\)\n/)
  // What a machine is, it is from its card's name, before the first frame: no frame time can still a card.
  assert.match(scene, /const software = tier === 'software'\n/)
  assert.doesNotMatch(scene, /labouring|let software\b|software = (?!tier === 'software')/)
  // The water, map life and the swimmer all go by it.
  assert.match(scene, /function afloat\(\) \{\n    if \(!view \|\| view\.walk \|\| calm\(\) \|\| document\.hidden \|\| !seen\) return false/)
  assert.match(scene, /const astir = \(\) => stirring && !!view && !view\.walk && !calm\(\) && !document\.hidden && seen/)
  assert.match(scene, /const swimming = \(\) => swimWanted\(\) && lively && !calm\(\) && !document\.hidden && seen/)
  assert.match(scene, /const moving = !calm\(\) && !document\.hidden && seen/)
  // What the reader moves is eased as before on such a machine: only reduced motion makes the camera jump.
  assert.match(scene, /controls\.step\(time, reduced\.matches\)/)
  assert.match(scene, /walker\.pose\(width, height, time, reduced\.matches\)/)
})

test('a scene that is destroyed gives its graphics context up, the map only once its canvas has left the page', () => {
  const scene = readFileSync(new URL('../src/atlas/scene.ts', import.meta.url), 'utf8')
  const storm = readFileSync(new URL('../src/components/storms/storm-scene.ts', import.meta.url), 'utf8')
  // A browser allows a page only so many contexts, and one that is merely dropped keeps its drawing buffer until the
  // next collection. The map lets its context go last of all, after what it made is disposed of. A canvas still on
  // the page keeps it, since a context once lost cannot draw on that canvas again (tests/browser/map-leave.spec.ts).
  assert.match(scene, /if \(!canvas\.isConnected\) renderer\.forceContextLoss\(\)\n\s*renderer\.dispose\(\)\n\s*\},/)
  assert.equal(scene.match(/forceContextLoss\(\)/g)?.length, 1)
  // The storm replay makes a new canvas for every attempt, and lets go at once.
  assert.match(storm, /renderer\.forceContextLoss\(\)\n\s*renderer\.dispose\(\)/)
})
