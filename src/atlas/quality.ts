// How much the atlas draws. Pure, so it can be checked without a GPU.
//
// The picture starts at a level chosen from the card's name. From there the governor that the map
// shares with the storm replay moves it (governor.ts), by the real time between frames while
// something moves: first the share of pixels drawn, then the level. The scene never waits on a
// slow card. What a slow card gets is a plainer picture, drawn as often as it can draw one.
//
// The first four levels are the atlas's own from before; the two under them are for machines
// that could not hold the fourth: fewer pixels, a smaller shadow map, and shadows that stand
// while the camera moves and are drawn again where it comes to rest.
import { tierOf, type Tier } from '../components/storms/storm-quality'

export { cardName, tierOf, type Tier } from '../components/storms/storm-quality'

export type Level = {
  /** The most device pixels drawn for each CSS pixel. */
  pixelRatio: number
  /** The most pixels drawn in all, in millions: a large window on a dense screen is held by this, not by the ratio. */
  megapixels: number
  /** The sun's shadow map on a wide screen, in texels a side. A narrow screen never draws more than 1024. */
  shadow: 512 | 1024 | 2048
  /** Trees near the eye as crowns of leaves (true), or every tree as a plain mass. */
  leaves: boolean
  /** Grain, weathering and courses on walls, roofs and ground. */
  grain: boolean
  /** The walk's shading of corners and recesses, on a screen wide enough to carry it, where the eye is at rest. */
  occlusion: boolean
  /** The share of what moves on the map that is drawn. */
  life: number
  /** The shadows follow the map while it is dragged (true), or stand until it comes to rest. */
  movingShadows: boolean
}

/** From the best (0) to the least. */
export const levels: Level[] = [
  { pixelRatio: 1.65, megapixels: 8.3, shadow: 2048, leaves: true, grain: true, occlusion: true, life: 1, movingShadows: true },
  { pixelRatio: 1.65, megapixels: 8.3, shadow: 2048, leaves: true, grain: true, occlusion: false, life: 0.85, movingShadows: true },
  { pixelRatio: 1.3, megapixels: 5, shadow: 1024, leaves: true, grain: false, occlusion: false, life: 0.65, movingShadows: true },
  { pixelRatio: 1, megapixels: 3, shadow: 1024, leaves: false, grain: false, occlusion: false, life: 0.5, movingShadows: true },
  { pixelRatio: 1, megapixels: 2, shadow: 1024, leaves: false, grain: false, occlusion: false, life: 0.4, movingShadows: false },
  { pixelRatio: 0.8, megapixels: 1.3, shadow: 512, leaves: false, grain: false, occlusion: false, life: 0.3, movingShadows: false },
]
export const lowest = levels.length - 1
/** The level a machine with no graphics card starts at: the atlas's least before there were levels under it. */
export const plainest = 3

/** Where to start for a kind of card. A phone's card is asked for everything but the street's shading, which it is too narrow to show. */
export function startFor(tier: Tier) {
  return tier === 'software' ? plainest : tier === 'discrete' ? 0 : 1
}
/** The level to start at for a WebGL renderer name. */
export const startLevel = (renderer: string, touch = false) => startFor(tierOf(renderer, touch))

/**
 * The level a page address asks to be held at, or undefined: `?atlaslevel=0` to `5`. For measuring
 * one level on a machine that would not choose it; nothing in the atlas links to it.
 */
export function pinnedLevel(search: string) {
  const asked = new URLSearchParams(search).get('atlaslevel')
  if (asked === null || !/^[0-9]$/.test(asked)) return undefined
  return Math.min(lowest, Number(asked))
}

/**
 * `?atlasflow=1` draws the water and map life moving on a machine with no graphics card, where
 * the scene holds them still as it does for reduced motion (scene.ts, `calm`). It is for checking
 * the rules of motion on such a machine. Nothing in the atlas links to it.
 */
export const pinnedFlow = (search: string) => new URLSearchParams(search).get('atlasflow') === '1'

/** What a drawn frame asks for next. */
export type Next =
  /** The next display frame: something that moves is in the picture. */
  | 'display'
  /** A look at the view a few times a second: things move, but none of them is in sight. */
  | 'look'
  /** Nothing: the picture stands until something changes. */
  | 'rest'

/** How long after a frame the view is looked at again while everything that moves is out of sight, in milliseconds. */
export const lookEvery = 200

/**
 * What follows a frame. With water or a mover in the view the picture is moving, and the next
 * frame is the display's next: motion is never paced by a timer, and never held back for a slow
 * card. With map life on and everything that moves out of sight, nothing in the picture changes:
 * the view is looked at again a few times a second, so that what comes into it is met at the
 * edge and not found in the middle. Out of sight the movers' clock follows the time a look took,
 * so a slow frame does not leave a held hour behind.
 */
export function nextFrame(now: { moving: boolean; about: boolean }): Next {
  return now.moving ? 'display' : now.about ? 'look' : 'rest'
}
