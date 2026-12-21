// Frame pacing for machines that draw slowly: no graphics card, or a weak one.
// On such a machine every frame the scene sends is queued ahead of the page itself, so a slider
// or a key waits behind the drawing. Here the scene times its frames, and once two in a row are
// slow it sends one at a time with a rest after each. A fast machine is never held back, and one
// slow frame (the first of a view, while shapes and shaders are prepared) changes nothing.
// How much is drawn in a frame is decided elsewhere, from the same timings (quality.ts).

/** A frame the graphics card finishes within this is quick: ten a second or better. */
export const quick = 100
/** The longest rest after a slow frame, in milliseconds. */
export const longestRest = 1500
/** A frame still unfinished after this long is no longer waited for. */
export const patience = 10000

const last = (costs: number[]) => costs[costs.length - 1]
/** True when the last two timed frames were both slow. One slow frame alone is not a slow machine. */
export const slowly = (recent: number[]) => recent.length >= 2 && recent.slice(-2).every((cost) => cost > quick)
/** The rest after a frame: none for a quick one, then twice the time it ran over, up to the longest rest. */
export const rest = (cost: number) => Math.min(longestRest, 2 * Math.max(0, cost - quick))
/**
 * Whether the next frame must wait. Only a machine that draws slowly waits: for the frame in
 * flight to finish, and then for a rest, so the page and its controls get the card in between.
 */
export function held(recent: number[], inFlight: boolean, sinceFinished: number) {
  if (!slowly(recent)) return false
  return inFlight || sinceFinished < rest(last(recent))
}
/** The part of WebGL the pacer uses. */
export type Fences = Pick<WebGL2RenderingContext, 'fenceSync' | 'clientWaitSync' | 'deleteSync' | 'flush' | 'SYNC_GPU_COMMANDS_COMPLETE' | 'TIMEOUT_EXPIRED'>

/**
 * Times frames with a fence: a marker the graphics card signals when it has finished everything
 * sent before it. One frame is timed at a time, and it is polled once per animation frame.
 * `landed` is called each time a timed frame finishes.
 */
export function pacer(
  gl: Fences,
  landed: () => void = () => {},
  now: () => number = () => performance.now(),
  later: (check: () => void) => void = (check) => requestAnimationFrame(check),
  /** True never holds a frame back: for measuring a level of the picture on a machine too slow for it. */
  free = false,
) {
  // The costs of the last two frames, in milliseconds.
  const recent: number[] = []
  let finished = 0,
    gone = false
  let flight: { sync: WebGLSync; since: number } | undefined
  function check() {
    if (!flight || gone) return
    const age = now() - flight.since
    if (gl.clientWaitSync(flight.sync, 0, 0) === gl.TIMEOUT_EXPIRED && age < patience) return later(check)
    gl.deleteSync(flight.sync)
    recent.push(age)
    if (recent.length > 2) recent.shift()
    finished = now()
    flight = undefined
    landed()
  }
  return {
    /** True while the next frame should wait. */
    held: () => !free && held(recent, !!flight, now() - finished),
    /** Call when a frame's commands have been sent. */
    drawn() {
      if (flight || gone) return
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      if (!sync) return
      flight = { sync, since: now() }
      gl.flush()
      later(check)
    },
    /** The costs of the last two timed frames, in milliseconds. */
    recent: () => [...recent],
    dispose() {
      gone = true
      if (flight) gl.deleteSync(flight.sync)
      flight = undefined
    },
  }
}
