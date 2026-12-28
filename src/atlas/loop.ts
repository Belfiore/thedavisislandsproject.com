// The atlas's one drawing loop, with its clock. Pure: the display and the clock's timer are
// handed in, so the rules can be checked without a browser (tests/atlas-loop.test.ts).
//
// The atlas draws a frame when something asks for one, not sixty times a second. With a time of
// day there is one more thing that can ask: the minute turning on a live map at rest. The rules:
//
//   - `request()` asks for a frame. However often it is called before that frame is drawn, one
//     frame is drawn. Dragging the time slider fast is hundreds of requests and one frame.
//   - A frame may ask for the next from inside itself (the water moving, the camera easing, a
//     slow machine holding a frame back). That is still one frame waiting, never two loops.
//   - `build()` asks for a frame too, but only so that something can go on being built in it.
//     A frame asked for by `build()` alone is handed to the drawing with `wanted` false: there is
//     nothing new to show in it. On a machine that draws on the processor a drawn frame is half a
//     second in which the page can do nothing, and such a frame is then not drawn (scene.ts).
//   - The clock is read once at the start of a frame and handed to the drawing. Light, lit
//     windows, boats and lamps are all worked out from that one value.
//   - The clock's minute timer is set by a drawn frame and by nothing else, only while the clock
//     is live and the page is showing. When it fires it asks for a frame, and that frame sets the
//     next. So a live map at rest draws once a minute, and a held one not at all.
//   - Hiding the page cancels the timer. Showing it again asks for one frame, which reads the
//     real time afresh and sets the timer again.
//   - After `dispose()` nothing is drawn, asked for or timed.
//
// What src/atlas/scene.ts must do to adopt it:
//
//   1. Make one `clock()` (clock.ts) and one `atlasLoop({ paint, clock, minute })` in `start()`.
//   2. Replace every `if (!frame) frame = requestAnimationFrame(paint)` with `loop.request()`,
//      keep `fresh = true` in the scene's own `request()`, and drop the `frame` variable:
//      `loop.pending` answers what `frame` did.
//   3. Drop `frame = 0` from the top of `paint`, and give `paint` a second argument, the instant
//      to draw (`at`). Use it for everything that depends on the time; never call `clock.time()`
//      or `Date.now()` anywhere else in a frame.
//   4. In the `visibilitychange` handler call `loop.hide()` or `loop.show()`; in the scene's
//      `dispose` call `loop.dispose()` in place of `cancelAnimationFrame(frame)`. Where the scene
//      drew at once after a resize, call `loop.draw(now)`.
//   5. For the slider or a link: `clock.hold(ms)` and then the scene's
//      `request()`. For "Now": `clock.resume()` and then `request()`. Nothing else.
//   6. Add no other `requestAnimationFrame`, `setInterval` or `setTimeout` for the time of day.
import type { Clock } from './clock'

type Request = (step: (now: number) => void) => number
type Cancel = (handle: number) => void

export function atlasLoop(options: {
  /**
   * Draws a frame for the display's time `now` and the atlas's instant `at`. May call `request()`.
   * `wanted` is false when nothing but `build()` asked for the frame.
   */
  paint: (now: number, at: number, wanted: boolean) => void
  clock: Pick<Clock, 'time' | 'live' | 'arm' | 'disarm'>
  /** Told the instant when a drawn frame shows a different minute from the last: the time beside the slider. */
  minute?: (at: number) => void
  raf?: Request
  cancelRaf?: Cancel
  /** True while the page is hidden. */
  hidden?: () => boolean
}) {
  const { paint, clock, minute } = options
  const raf: Request = options.raf ?? ((step) => requestAnimationFrame(step))
  const cancelRaf: Cancel = options.cancelRaf ?? ((handle) => cancelAnimationFrame(handle))
  const hidden = options.hidden ?? (() => typeof document !== 'undefined' && document.hidden)
  let handle = 0,
    inside = false,
    again = false,
    stopped = false,
    frames = 0,
    shown = NaN,
    // Whether the frame that waits has something to show, or was asked for only to go on building.
    wanted = false
  function ask(draw: boolean) {
    if (stopped) return
    if (draw) wanted = true
    // Inside a frame the request is remembered, and the loop asks the display once the frame is done.
    if (inside) again = true
    else if (!handle) handle = raf(step)
  }
  const request = () => ask(true)
  function step(now: number) {
    handle = 0
    if (stopped) return
    const at = clock.time()
    const draw = wanted
    wanted = false
    inside = true
    again = false
    try {
      paint(now, at, draw)
    } finally {
      inside = false
    }
    frames++
    if (stopped) return
    const turned = Math.floor(at / 60000)
    if (turned !== shown) {
      shown = turned
      minute?.(at)
    }
    // Only a drawn frame sets the minute timer, and only for a live clock on a page that shows.
    if (clock.live && !hidden()) clock.arm(request)
    else clock.disarm()
    if (again && !handle) handle = raf(step)
  }
  return {
    /** Asks for a frame. Any number of calls before it is drawn give one frame. */
    request,
    /** Asks for a frame in which something goes on being built. Unless something else asks for it too, it has nothing new to show. */
    build() {
      ask(false)
    },
    /**
     * Draws a frame at once, in place of the one waiting for the display: resizing clears the
     * canvas, and it is drawn again before the browser shows it. Asked for from inside a frame,
     * it is one more request. Never a second loop.
     */
    draw(now: number) {
      if (stopped) return
      if (inside) return void (again = true)
      if (handle) cancelRaf(handle)
      handle = 0
      wanted = true
      step(now)
    },
    /** True while a frame is waiting for the display. */
    get pending() {
      return handle !== 0
    },
    /** How many frames have been drawn. */
    get frames() {
      return frames
    },
    /** The page was hidden: nothing wakes the loop until it shows again. */
    hide() {
      clock.disarm()
    },
    /** The page shows again: one frame, at the real time if the clock is live. */
    show() {
      request()
    },
    /** Stops for good: on unmount. */
    dispose() {
      stopped = true
      if (handle) cancelRaf(handle)
      handle = 0
      clock.disarm()
    },
  }
}
