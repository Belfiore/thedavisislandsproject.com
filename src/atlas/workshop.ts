// Work that would keep the page waiting, cut into steps and done between frames. Pure, so the rules can be
// checked without a browser (tests/workshop.test.ts).
//
// The houses, yards and shore of a close view take the page a second or two to make. Made inside the frame that first
// wanted them, a click or a key waited for all of it. So a frame only says what its view wants, shows what there is, and
// wakes the workshop. That works for a few milliseconds at a time in turns of its own, and between two turns the
// browser answers the reader and draws. When something is finished it asks for a frame.

/** Work that stops after each step, and gives what it made at the end. */
export type Steps<R = void> = Generator<void, R, void>

/** Does all of it at once, for a caller that has to have it now. */
export function finish<R>(steps: Steps<R>): R {
  for (;;) {
    const { done, value } = steps.next()
    if (done) return value as R
  }
}

/** What came of a step: something is `made` and can be shown, there is `more` to do, or there was nothing to do. */
export type Step = 'made' | 'more' | undefined

/** How long the workshop works before it gives the page its turn, in milliseconds: under a frame at sixty a second. */
export const slice = 12

export function workshop(options: {
  /** Takes the next step of whatever is wanted most. */
  work: () => Step
  /** Something was made: a frame is wanted. Said once a turn, however much was made in it. */
  made: () => void
  /**
   * The least time between two such frames while there is more to do, in milliseconds: none by default. A machine that
   * draws slowly would else spend on pictures of half of it the time that the other half needs.
   */
  gap?: () => number
  now?: () => number
  later?: (turn: () => void) => number
  cancel?: (handle: number) => void
}) {
  const now = options.now ?? (() => performance.now())
  const later = options.later ?? ((turn) => window.setTimeout(turn))
  const cancel = options.cancel ?? ((handle) => clearTimeout(handle))
  let handle: number | undefined,
    stopped = false,
    unseen = false,
    asked = -Infinity
  function wake() {
    if (stopped || handle !== undefined) return
    handle = later(turn)
  }
  function turn() {
    handle = undefined
    const from = now()
    let step: Step
    do {
      step = options.work()
      if (step === 'made') unseen = true
    } while (step && now() - from < slice)
    if (step) wake()
    if (!unseen || (step && now() - asked < (options.gap?.() ?? 0))) return
    unseen = false
    asked = now()
    options.made()
  }
  return {
    /** There is work, or may be. However often it is called, one turn waits. */
    wake,
    dispose() {
      stopped = true
      if (handle !== undefined) cancel(handle)
      handle = undefined
    },
  }
}
