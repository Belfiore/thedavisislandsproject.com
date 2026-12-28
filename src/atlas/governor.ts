// How much the map and the storm replay draw while they move: one governor for both. Pure, so
// its rules can be checked without a graphics card (tests/governor.test.ts).
//
// The measure is the real time between two frames while something is moving, as the display
// hands them out. It is not the card's own time for a frame, which the browser hides or reports
// late, and not an average over seconds. The aim is the display's own rate, and never less than
// sixty frames a second.
//
// Two things can be given up, in this order:
//
//   the scale    the share of the picture's pixels drawn, each way: 1, then 0.85, 0.72, 0.6 and
//                0.5. It is cheap to change and nobody counts pixels in a picture that is moving.
//                While the reader moves the camera it may go all the way down. While only the
//                scene moves (water, weather) it stops at 0.72. A picture in which nothing moves
//                is always drawn in full, so a view at rest looks as it did.
//   the level    what the scene draws at all: shadows, leaves, grain. Each scene has its own
//                ladder. A level is left only when the scale is already at its least and frames
//                are still slower than sixty a second. Chasing a faster display costs pixels,
//                never the picture.
//
// Frames slower than the aim for a quarter of a second are a step down; frames far too slow, in
// half that time and two steps of the scale at once. So a slow card is answered within half a
// second, and it is answered by drawing less: nothing here ever holds a frame back.
//
// A step up is a trial. After a second and a half of frames on time the scale is tried one step
// better; with the scale whole, after four seconds, the level above. A trial that proves too slow
// is undone at once and that step is left alone for twice as long each time, so the picture does
// not flap. The level is tried again only while the camera's own scale is whole: a machine that
// needs plain trees to be dragged keeps them at rest, and they do not come and go.
//
// Drawing less is given back when it bought nothing. A display held to thirty frames a second,
// or a page whose script is the slow part, runs no faster at half the pixels: the scale is put
// back where it was, then the level, and neither is tried again until frames change.

/** What is moving in a frame: the reader's camera, or only the scene itself. */
export type Motion = 'camera' | 'ambient'

/** The shares of the picture's pixels, each way, from whole to least. */
export const scales = [1, 0.85, 0.72, 0.6, 0.5]

export const defaults = {
  /** The longest a frame may take: sixty a second. A faster display shortens it for the camera. */
  target: 1000 / 60,
  /** The fastest display aimed at, in milliseconds a frame. */
  fastest: 1000 / 165,
  /** Frames slower than the aim by this are slow: 20 ms at sixty a second. */
  slack: 1.2,
  /** Frames within this of the aim are on time. */
  calm: 1.1,
  /** How many of the latest frames are averaged. */
  window: 6,
  /** How long frames run slow before a step down, in ms of animation. */
  downAfter: 250,
  /** Frames slower than this many times the aim step down in half the time, two steps of the scale. */
  haste: 2.5,
  /** Frames not counted after a change: the new size settles. */
  settle: 2,
  /** How long frames run on time before the scale is tried a step better. */
  upAfter: 1500,
  /** And before the level above is tried. */
  levelUpAfter: 4000,
  /** How long a step up is on trial. */
  judge: 700,
  /** How long frames run slow on a trial before it is undone. */
  failAfter: 120,
  /** The longest a step that failed is left alone. */
  longestWait: 60000,
  /** Drawing less helped if frames got at least this much quicker. */
  helped: 0.92,
  /** The least scale while only the scene moves, as an index into `scales`. */
  ambientFloor: 2,
  /** A gap longer than this is the picture at rest, not a frame. */
  gap: 250,
}

export type Governor = ReturnType<typeof governor>

/**
 * Says what to draw. `sample` is given the milliseconds between two frames of unbroken motion and
 * what was moving. `levels` is how many levels the scene has; 0 is the best. `pinned` holds the
 * start level and the whole scale whatever the frames cost, for measuring it.
 */
export function governor(options: { levels: number; start: number; pinned?: boolean } & Partial<typeof defaults>) {
  const o = { ...defaults, ...options }
  const lowest = o.levels - 1
  let level = Math.min(lowest, Math.max(0, Math.round(o.start)))
  const step = { camera: 0, ambient: 0 }
  const recent = new Float64Array(o.window)
  let count = 0,
    at = 0,
    slowFor = 0,
    calmFor = 0,
    settle = 0,
    clock = 0
  // The display's own rate: told by the scene, which times a few empty frames (measureDisplay), or else
  // taken from the quickest fifth of the frames seen lately.
  const seen = new Float64Array(120)
  let seenCount = 0,
    seenAt = 0,
    display = o.target,
    told: number | undefined
  /** What last lowered the level: a level given up for the camera is not tried again while only the scene moves. */
  let loweredBy: Motion | undefined
  const aimFor = (motion: Motion) => (motion === 'camera' ? Math.min(o.target, Math.max(o.fastest, told ?? display)) : o.target)
  /** A step up still on trial: what was stepped, and what it was before. */
  let trial: { what: 'scale' | 'level'; motion: Motion; from: number; at: number } | undefined
  const bar = () => ({ until: 0, wait: o.upAfter * 2 })
  const bars = {
    camera: scales.map(bar),
    ambient: scales.map(bar),
    level: Array.from({ length: o.levels }, () => ({ until: 0, wait: o.levelUpAfter * 2 })),
  }
  /** A run of steps down, to tell at its end whether they bought anything. */
  let descent: { scale: number; mean: number; level: number; levelMean?: number } | undefined
  /** The frame time at which less was last found to buy nothing. */
  const futile: { camera?: number; ambient?: number; level?: number } = {}
  const changes: { at: number; what: string; from: number; to: number; why: string }[] = []
  const mean = () => {
    let sum = 0
    for (let i = 0; i < count; i++) sum += recent[i]
    return count ? sum / count : 0
  }
  function changed(what: string, from: number, to: number, why: string) {
    changes.push({ at: Math.round(clock), what, from, to, why })
    if (changes.length > 60) changes.shift()
    count = at = 0
    slowFor = calmFor = 0
    settle = o.settle
  }
  function rescale(motion: Motion, to: number, why: string) {
    const from = step[motion]
    step[motion] = to
    // The camera never draws more than the scene at rest does.
    if (step.camera < step.ambient) step.camera = step.ambient
    changed(motion, from, to, why)
  }
  function relevel(to: number, why: string) {
    const from = level
    level = to
    changed('level', from, to, why)
  }
  function undo(why: string) {
    const t = trial!
    trial = undefined
    const list = t.what === 'level' ? bars.level : bars[t.motion]
    const tried = t.what === 'level' ? level : step[t.motion]
    list[tried].wait = Math.min(o.longestWait, list[tried].wait * 2)
    list[tried].until = clock + list[tried].wait
    if (t.what === 'level') relevel(t.from, why)
    else rescale(t.motion, t.from, why)
  }
  function down(motion: Motion, ms: number, haste: boolean) {
    descent ??= { scale: step[motion], mean: ms, level }
    const floor = motion === 'camera' ? scales.length - 1 : o.ambientFloor
    if (futile[motion] === undefined && step[motion] < floor) return rescale(motion, Math.min(floor, step[motion] + (haste ? 2 : 1)), `frames at ${Math.round(ms)} ms`)
    if (futile[motion] === undefined && descent.levelMean === undefined && step[motion] > descent.scale && ms > descent.mean * o.helped) {
      // The least scale ran no faster than the scale this began at: the pixels are not what is slow.
      futile[motion] = ms
      descent.levelMean = ms
      return rescale(motion, descent.scale, 'fewer pixels did not help')
    }
    descent.levelMean ??= ms
    // Short only of a display faster than sixty a second: pixels are all that is given up for that.
    if (ms <= o.target * o.slack) return void (slowFor = 0)
    if (futile.level === undefined && level < lowest) {
      loweredBy = motion
      return relevel(Math.min(lowest, level + (haste ? 2 : 1)), `frames at ${Math.round(ms)} ms`)
    }
    if (futile.level === undefined && level > descent.level && ms > descent.levelMean * o.helped) {
      futile.level = ms
      return relevel(descent.level, 'a plainer picture did not help')
    }
    slowFor = 0
  }
  return {
    get level() {
      return level
    },
    /** The share of the picture's pixels to draw, each way, for what is moving now. A picture at rest is whole. */
    scale(motion: Motion | 'still') {
      return motion === 'still' ? 1 : scales[step[motion]]
    },
    get pinned() {
      return !!o.pinned
    },
    get changes() {
      return changes.slice()
    },
    /** The frame time aimed at for a motion, in milliseconds. */
    aim: aimFor,
    /** Tells the governor the display's own frame time, in milliseconds (measureDisplay). */
    display(ms: number) {
      if (ms > 0) told = ms
    },
    /** The mean of the latest frames, in milliseconds. */
    get mean() {
      return mean()
    },
    /** The animation time seen, in milliseconds. */
    get time() {
      return clock
    },
    /**
     * A frame of unbroken motion came `ms` after the one before it. Returns true when the level or
     * a scale changed, so the scene can size and dress the picture again.
     */
    sample(ms: number, motion: Motion) {
      if (o.pinned || !(ms > 0)) return false
      if (ms > o.gap) {
        // The motion stopped and began again: what was counted before says nothing of now.
        count = at = 0
        slowFor = 0
        return false
      }
      clock += ms
      seen[seenAt] = ms
      seenAt = (seenAt + 1) % seen.length
      seenCount = Math.min(seenCount + 1, seen.length)
      if (seenCount >= 30 && seenAt % 20 === 0) display = Array.from(seen.subarray(0, seenCount)).sort((a, b) => a - b)[Math.floor(seenCount * 0.2)]
      if (settle > 0) {
        settle--
        return false
      }
      recent[at] = Math.min(ms, 100)
      at = (at + 1) % recent.length
      count = Math.min(count + 1, recent.length)
      if (count < 2) return false
      const before = changes.length
      const now = mean()
      const aim = aimFor(motion)
      // One slow frame among frames on time is a hitch, not a slow machine: two of the latest must be slow.
      let over = 0,
        overFor = 0
      for (let i = 0; i < count; i++)
        if (recent[i] > aim * o.slack) {
          over++
          overFor += recent[i]
        }
      for (const key of ['camera', 'ambient', 'level'] as const) {
        const was = futile[key]
        // Frames have changed since less was found to buy nothing: it may buy something now.
        if (was !== undefined && (now > was * 1.3 || now < was * 0.75)) delete futile[key]
      }
      if (now > aim * o.slack && over >= 2) {
        calmFor = 0
        // The frames that were already slow when this was first seen count too: slowness is measured in time, not in frames.
        slowFor = slowFor ? slowFor + Math.min(ms, 100) : overFor
        if (trial) {
          if (slowFor >= o.failAfter) undo('a step up was too slow')
        } else {
          const haste = now > aim * o.haste
          if (slowFor >= (haste ? o.downAfter / 2 : o.downAfter)) down(motion, now, haste)
        }
      } else if (now < aim * o.calm) {
        slowFor = 0
        calmFor += ms
        descent = undefined
        if (trial && clock - trial.at > o.judge) trial = undefined
        if (!trial) {
          const best = motion === 'camera' ? step.ambient : 0
          if (step[motion] > best) {
            const to = step[motion] - 1
            if (calmFor >= o.upAfter && clock >= bars[motion][to].until) {
              trial = { what: 'scale', motion, from: step[motion], at: clock }
              rescale(motion, to, 'frames on time')
            }
          } else if (level > 0 && step.camera === 0 && (motion === 'camera' || loweredBy !== 'camera') && calmFor >= o.levelUpAfter && clock >= bars.level[level - 1].until) {
            trial = { what: 'level', motion, from: level, at: clock }
            relevel(level - 1, 'frames on time')
          }
        }
      } else {
        slowFor = Math.max(0, slowFor - ms)
        calmFor = 0
      }
      return changes.length !== before
    },
  }
}

/**
 * The device pixels to draw for each CSS pixel: no more than the screen has or the level allows,
 * and of that the scale's share. So it was before there was a governor, and so a picture whose
 * view is at rest still has it, in a window of any size. Only while the view itself is `turning`
 * (dragged, zoomed, turned, flown) is a large window on a dense screen held to the level's count
 * of pixels as well.
 */
export function ratioFor(width: number, height: number, device: number, limit: { pixelRatio: number; megapixels: number }, scale = 1, turning = false) {
  const sharp = Math.min(device, limit.pixelRatio) * scale
  return Math.max(0.35, turning ? Math.min(sharp, Math.sqrt((limit.megapixels * 1e6) / Math.max(1, width * height))) : sharp)
}

/**
 * Finds the display's own frame time from a couple of dozen of its frames with nothing drawn in
 * them, and hands it to `done`: the quickest fifth, so that a busy page does not make the display
 * look slow. The governor cannot learn a fast display from frames that are themselves late.
 *
 * It asks for a second and no more. A page that has not been given two dozen frames in that time is
 * too busy for its frames to say anything of the display: the measuring stops there, `done` is not
 * called, and the governor keeps the rate it assumed. On software rendering, where a frame is a
 * quarter of a second, this would otherwise ask for frames of its own for seven seconds beside the
 * loop's.
 */
export function measureDisplay(
  done: (ms: number) => void,
  raf: (step: (now: number) => void) => unknown = (step) => requestAnimationFrame(step),
  frames = 24,
  most = 1000,
) {
  const gaps: number[] = []
  let first = 0
  let last = 0
  const step = (now: number) => {
    first ||= now
    if (last && now > last) gaps.push(now - last)
    last = now
    if (gaps.length >= frames) return done(gaps.sort((a, b) => a - b)[Math.floor(gaps.length * 0.2)])
    if (now - first < most) raf(step)
  }
  raf(step)
}
