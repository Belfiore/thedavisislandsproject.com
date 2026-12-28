import { street } from './route'
import type { XY } from './masonry'

// Where the pools of the yards are, so that the steps at a back door end short of the water and no machine stands in it.
// The doors are estimated and the pools are read off the photograph, so it is the steps that give way.
const size = 12
const cells = new Map<string, XY[][]>()
let held: number[][] = [],
  told = 0
/** Takes in the pools, as outlines in decimeters of the scene, east and south in turn (src/content/grounds.ts). Those of an earlier call are let go. */
export function basins(outlines: number[][]) {
  held = outlines
  told++
  cells.clear()
  for (const flat of outlines) {
    const ring = Array.from({ length: flat.length / 2 }, (_, i) => street(flat[i * 2] / 10, flat[i * 2 + 1] / 10) as XY)
    const [low, high] = [Math.min, Math.max].map((pick) => [0, 1].map((k) => Math.floor(pick(...ring.map((p) => p[k])) / size)))
    for (let i = low[0]; i <= high[0]; i++) for (let j = low[1]; j <= high[1]; j++) cells.set(`${i}:${j}`, [...(cells.get(`${i}:${j}`) ?? []), ring])
  }
}
/**
 * The pools last taken in, and how often they have been: the roofs worked out away from the page (roofs.worker.ts) are
 * made by a copy of this file that was told nothing, so the page passes them on, once for each time they change.
 */
export const basinsHeld = () => ({ told, outlines: held })
/** True where a point, in street meters, lies in a pool. */
export function inBasin([x, y]: XY) {
  return (cells.get(`${Math.floor(x / size)}:${Math.floor(y / size)}`) ?? []).some((ring) => {
    let is = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > y !== ring[j][1] > y && x < ((ring[j][0] - ring[i][0]) * (y - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) is = !is
    return is
  })
}
