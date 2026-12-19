// The storm replay's one drawing loop.
//
// The scene draws a frame from a display-frame callback and asks for the next one while the weather
// is playing, the camera is moving, or something has asked for a few frames more ("poke"). Anything
// may poke, including the drawing itself: a flash of lightning asks for frames to show its glow,
// and a change of quality redraws at the new size.
//
// Earlier the drawing cleared its handle on entry, so a poke from inside a frame asked the browser
// for a second callback, and the end of the frame asked for a third. From then on two loops ran
// side by side, and every later poke from inside a frame doubled them again. A single flash of
// lightning lasts a dozen frames, so the picture went from one draw a display frame to thousands,
// and the page stopped answering. Here a poke from inside a frame only asks for more frames; the
// loop itself asks the browser for the next one, once.

type Request = (step: (now: number) => void) => number
type Cancel = (handle: number) => void

export function frameLoop(
  /** Draws a frame. Returns true while it needs the next frame regardless of pokes. */
  draw: (now: number) => boolean,
  /** Called when the loop stops for want of anything to draw. */
  idle: () => void = () => {},
  request: Request = (step) => requestAnimationFrame(step),
  cancel: Cancel = (handle) => cancelAnimationFrame(handle),
) {
  let handle = 0
  let inside = false
  let wanted = 0
  let stopped = false
  function step(now: number) {
    handle = 0
    if (stopped) return
    inside = true
    let more = false
    try {
      more = draw(now)
    } finally {
      inside = false
    }
    if (wanted > 0) wanted--
    if (stopped) return
    if (more || wanted > 0) handle = request(step)
    else idle()
  }
  return {
    /** Asks for at least `frames` more frames. Safe to call from inside a frame. */
    poke(frames = 2) {
      if (stopped) return
      wanted = Math.max(wanted, frames)
      if (!handle && !inside) handle = request(step)
    },
    /** True while a frame is waiting for the display. */
    get pending() {
      return handle !== 0
    },
    /** Stops for good. */
    stop() {
      stopped = true
      if (handle) cancel(handle)
      handle = 0
    },
  }
}
