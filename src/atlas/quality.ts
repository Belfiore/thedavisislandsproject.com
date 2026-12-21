// How much the atlas draws, and how it decides. Pure, so it can be checked without a GPU.
//
// The atlas draws a frame when something changes, not sixty times a second, so its measure is
// the time the graphics card takes over a frame (pace.ts times each with a fence), not the time
// between display frames as in the storm replay. The picture starts at a level chosen from the
// card's name, and the governor moves it: two frames in a row slower than the level allows, and
// it steps down; a dozen quick ones in a row, and it tries the level above. A step up that proves
// too slow is undone and that level is left alone for twice as long each time, so the picture
// does not flap. The first frames after a change are not counted: shaders and buffers are being
// prepared, and that is not the card's speed.
//
// This takes the place of three separate fallbacks the scene had: plain trees after two slow
// close frames, no shading of the street's corners until a plain frame was quick, and still
// water on a labouring machine. Holding a slow machine to one frame at a time stays in pace.ts.
import { tierOf, type Tier } from '../components/storms/storm-quality'

export { cardName, tierOf, type Tier } from '../components/storms/storm-quality'

export type Level = {
  /** The most device pixels drawn for each CSS pixel. */
  pixelRatio: number
  /** The sun's shadow map on a wide screen, in texels a side. A narrow screen never draws more than 1024. */
  shadow: 1024 | 2048
  /** Trees near the eye as crowns of leaves (true), or every tree as a plain mass. */
  leaves: boolean
  /** Grain, weathering and courses on walls, roofs and ground. */
  grain: boolean
  /** The walk's shading of corners and recesses, on a screen wide enough to carry it. */
  occlusion: boolean
  /** The water moves. */
  flow: boolean
  /** Two frames in a row slower than this, in milliseconds, and the level is left for the one below. */
  leave: number
}

/** From the best (0) to the least. */
export const levels: Level[] = [
  { pixelRatio: 1.65, shadow: 2048, leaves: true, grain: true, occlusion: true, flow: true, leave: 100 },
  { pixelRatio: 1.65, shadow: 2048, leaves: true, grain: true, occlusion: false, flow: true, leave: 70 },
  { pixelRatio: 1.3, shadow: 1024, leaves: true, grain: false, occlusion: false, flow: true, leave: 70 },
  { pixelRatio: 1, shadow: 1024, leaves: false, grain: false, occlusion: false, flow: false, leave: Infinity },
]
export const lowest = levels.length - 1

/** Where to start for a kind of card. A phone's card is asked for everything but the street's shading, which it is too narrow to show. */
export function startFor(tier: Tier) {
  return tier === 'software' ? lowest : tier === 'discrete' ? 0 : 1
}
/** The level to start at for a WebGL renderer name. */
export const startLevel = (renderer: string, touch = false) => startFor(tierOf(renderer, touch))

/**
 * The level a page address asks to be held at, or undefined: `?atlaslevel=0` to `3`. For measuring
 * one level on a machine that would not choose it; nothing in the atlas links to it.
 */
export function pinnedLevel(search: string) {
  const asked = new URLSearchParams(search).get('atlaslevel')
  if (asked === null || !/^[0-9]$/.test(asked)) return undefined
  return Math.min(lowest, Number(asked))
}

/**
 * True when a page address asks for the water and map life to be kept moving however slowly the
 * machine draws: `?atlasflow=1`. For checking the rules of motion on a machine with no graphics
 * card, where two slow frames would otherwise still everything; nothing in the atlas links to it.
 */
export const pinnedFlow = (search: string) => new URLSearchParams(search).get('atlasflow') === '1'

/**
 * How long after a frame the next is asked for while things may move, in milliseconds. With water
 * or a mover in the view the picture is moving, and the next frame follows at once. With map life
 * on and everything that moves out of sight, nothing in the picture changes: the view is looked
 * at again a few times a second, so that what comes into it is met at the edge and not found in
 * the middle. The slow look is shorter than the longest step the movers' clock takes in a frame
 * (schedule.ts), so a held hour's replay keeps its pace.
 */
export const paceFor = (inSight: boolean) => (inSight ? 30 : 200)

export const defaults = {
  /** A frame the card finishes within this is quick: there is room for more. */
  quick: 34,
  /** How many quick frames in a row before the level above is tried. */
  calm: 12,
  /** Frames not counted after a change of level, or at the start. */
  settle: 2,
  /** A frame slower than this many times the level's allowance steps down two levels at once. */
  far: 3,
  /** The longest a level that failed is left alone, in frames. */
  longestWait: 2000,
}

export type Governor = ReturnType<typeof governor>

/**
 * Says what level to draw at. `sample` is given the card's time for a frame drawn at the current
 * level and returns the level for the next. `pinned` holds one level whatever the frames cost,
 * for measuring it.
 */
export function governor(start: number, pinned = false, options: Partial<typeof defaults> = {}) {
  const o = { ...defaults, ...options }
  let level = Math.min(lowest, Math.max(0, Math.round(start)))
  let slow = 0,
    quick = 0,
    settle = o.settle,
    frames = 0
  /** The level a step up came from, while that step is still on trial. */
  let trial: number | undefined
  const barred = levels.map(() => 0),
    waits = levels.map(() => o.calm * 4)
  const changes: { at: number; from: number; to: number; why: string }[] = []
  function move(to: number, why: string) {
    changes.push({ at: frames, from: level, to, why })
    if (changes.length > 40) changes.shift()
    level = to
    slow = quick = 0
    settle = o.settle
  }
  return {
    get level() {
      return level
    },
    get settings() {
      return levels[level]
    },
    get pinned() {
      return pinned
    },
    get changes() {
      return changes.slice()
    },
    /**
     * True while quick frames are being counted toward a step up. The atlas draws only when
     * something changes, so a view at rest would never be tried at the level above: while this
     * is true the scene draws on, a dozen frames at most.
     */
    get rising() {
      return !pinned && level > 0 && settle + quick > 0 && slow === 0 && frames >= barred[level - 1]
    },
    /** A frame drawn at the current level took `ms` on the card. */
    sample(ms: number) {
      frames++
      if (pinned || !(ms >= 0)) return level
      if (settle > 0) {
        settle--
        return level
      }
      const allowed = levels[level].leave
      if (ms > allowed) {
        quick = 0
        if (++slow < 2) return level
        if (trial !== undefined) {
          // The better level was too much: back down, and leave it alone for longer next time.
          waits[level] = Math.min(o.longestWait, waits[level] * 2)
          barred[level] = frames + waits[level]
          const back = trial
          trial = undefined
          move(back, 'a step up was too slow')
        } else move(Math.min(lowest, level + (ms > allowed * o.far ? 2 : 1)), `frames at ${Math.round(ms)} ms`)
      } else if (ms < o.quick) {
        slow = 0
        if (++quick >= o.calm) {
          // Enough quick frames to call a step up a success, and to try the next.
          trial = undefined
          if (level > 0 && frames >= barred[level - 1]) {
            const from = level
            move(level - 1, `frames at ${Math.round(ms)} ms`)
            trial = from
          } else quick = 0
        }
      } else {
        slow = 0
        quick = 0
        // Neither slow nor quick: the level suits the card. A step up that got here has held.
        trial = undefined
      }
      return level
    },
  }
}
