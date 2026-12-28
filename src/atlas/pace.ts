// Timing frames on the graphics card, with a fence: a marker the card signals when it has
// finished everything sent before it.
//
// The scene uses it for two things. The first is to know when its first picture has really been
// drawn, so that what is made ready behind it (surfaces, leaves, the street) waits for it. The
// second is for a machine with no graphics card, which draws on the processor: there every frame
// sent is queued ahead of the page itself, so the scene sends one at a time. While one is in
// flight the next waits for it, and is sent on the first display frame after it lands, with no
// rest added. A machine with a card is never held to that: its frames are paced by the display.
//
// Nothing here stills the picture or rests after a slow frame, as it once did. A slow machine is
// given less to draw (governor.ts), never fewer frames than it can draw.

/** A frame still unfinished after this long is no longer waited for. */
export const patience = 10000

/** The part of WebGL the pacer uses. */
export type Fences = Pick<WebGL2RenderingContext, 'fenceSync' | 'clientWaitSync' | 'deleteSync' | 'flush' | 'SYNC_GPU_COMMANDS_COMPLETE' | 'TIMEOUT_EXPIRED'>

/**
 * Times frames with a fence. One frame is timed at a time, and it is polled once per animation
 * frame. `landed` is called each time a timed frame finishes.
 */
export function pacer(
  gl: Fences,
  landed: () => void = () => {},
  now: () => number = () => performance.now(),
  later: (check: () => void) => void = (check) => requestAnimationFrame(check),
) {
  let gone = false,
    cost: number | undefined
  let flight: { sync: WebGLSync; since: number } | undefined
  function check() {
    if (!flight || gone) return
    const age = now() - flight.since
    if (gl.clientWaitSync(flight.sync, 0, 0) === gl.TIMEOUT_EXPIRED && age < patience) return later(check)
    gl.deleteSync(flight.sync)
    cost = age
    flight = undefined
    landed()
  }
  return {
    /** True while a timed frame is still on the card. */
    get inFlight() {
      return !!flight
    },
    /** Call when a frame's commands have been sent. */
    drawn() {
      if (flight || gone) return
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      if (!sync) return
      flight = { sync, since: now() }
      gl.flush()
      later(check)
    },
    /** The card's time for the last timed frame, in milliseconds, once one has landed. */
    get cost() {
      return cost
    },
    dispose() {
      gone = true
      if (flight) gl.deleteSync(flight.sync)
      flight = undefined
    },
  }
}

/**
 * Whether a frame may be sent now. A machine drawing on the processor sends one frame at a time;
 * any other is never held. There is no rest: the frame after one that landed goes at once.
 */
export const mayDraw = (software: boolean, inFlight: boolean) => !software || !inFlight
