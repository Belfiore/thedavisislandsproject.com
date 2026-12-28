/**
 * One allowance of time for everything the map builds inside a frame.
 *
 * The roofs of a square, the ground of a square, a stretch of shore and a piece of a bridge are
 * made the first time a view reaches them, and they were each given their own time inside the
 * frame that reached them: 40 ms for the ground, 24 for the shore, 8 for a bridge, a whole square
 * of roofs, and all of it more where the last frame had been slow. A drag over ground not yet seen
 * was then a row of frames of a tenth of a second.
 *
 * Now they share one allowance, and it never grows: four milliseconds, a quarter of a frame at
 * sixty a second. A builder asks `open` before each piece and says what the piece took. The first
 * piece of a frame may always be made, or a machine on which a single piece takes longer than the
 * allowance would never make any; after it nothing more is started once the time is gone, by
 * whichever builder. What is left waits for the next frame, which the builder asks for.
 *
 * Between frames is another matter. Where the browser says it has a moment to spare before the
 * next frame is due, the map goes on building in it, for no longer than the browser says the
 * moment lasts (scene.ts, `buildOn`): that allowance is the browser's, told afresh each time, and
 * takes nothing from a frame.
 */
export const allowance = 4

/**
 * What a frame may spend on building when the rest of it takes `other` milliseconds.
 *
 * Four milliseconds are a quarter of a frame, and no more than that where the rest of the frame is light: three or four
 * milliseconds over the whole island. Over a street close to, with three hundred things to draw and what was built in the
 * last frame to send to the card, the rest is ten, and four on top of it missed the display's frame time after time: a zoom
 * out over ground not yet made ran at thirty a second while it built. So the allowance is what is left of `whole`
 * milliseconds of the frame once the rest is paid for, and never under `least`: the ground is then a little longer in
 * the making, and the frames keep their time.
 */
export const allowanceFor = (other: number, most = allowance, whole = 11, least = 1) => Math.max(least, Math.min(most, whole - other))

export type Budget = {
  /** Whether another piece may be started in this frame. */
  readonly open: boolean
  /** Says that a piece was made, and how long it took, in milliseconds. */
  spend(ms: number): void
  /** Makes a piece if one may be started: true when it was made. */
  take(piece: () => void): boolean
}

export function budget(ms = allowance, now: () => number = () => performance.now()) {
  let pieces = 0,
    spent = 0,
    worst = 0,
    longest = 0,
    all = 0
  let room = ms
  const self = {
    /** A new frame: the allowance is whole again. An idle moment says how long it lasts (`most`); a frame never says. */
    begin(most = ms) {
      longest = Math.max(longest, spent)
      pieces = 0
      spent = 0
      room = most
    },
    get open() {
      return pieces === 0 || spent < room
    },
    spend(took: number) {
      pieces++
      all++
      spent += took
      if (took > worst) worst = took
    },
    take(piece: () => void) {
      if (!self.open) return false
      const from = now()
      piece()
      self.spend(now() - from)
      return true
    },
    /** What this frame has built so far, in milliseconds. */
    get spent() {
      return spent
    },
    /** For the measurements: pieces made, the longest piece, and the most one frame spent building, since the last reset. */
    get told() {
      return { pieces: all, worstPiece: worst, worstFrame: Math.max(longest, spent) }
    },
    reset() {
      all = 0
      worst = longest = 0
    },
  }
  return self
}

/** For a caller that draws once and not frame after frame (the storm replay, a still): everything is made at once. */
export const unbounded: Budget = { open: true, spend() {}, take: (piece) => (piece(), true) }
