import type { SceneBuilding } from '../../src/content/scene'
import { grade } from '../../src/atlas/street/surround'

/**
 * The highest point measured on a building: the highest corner of its measured roof planes, or the
 * 98th percentile of its roof returns where that is all there is. The planes can stand higher: the
 * percentile leaves out a small tower, and the survey's own classes missed roofs steeper than about 40 degrees.
 */
export const crest = (b: SceneBuilding) => Math.max(b.height.top, ...(b.shape?.f ?? []).flatMap(([ring]) => ring.filter((_, i) => i % 3 === 2).map((cm) => cm / 100)))
/** The lowest its top may be drawn: at its highest measured plane, or at the surveyed eave where it has no planes. */
export const footing = (b: SceneBuilding) => {
  const planes = (b.shape?.f ?? []).flatMap(([ring]) => ring.filter((_, i) => i % 3 === 2).map((cm) => cm / 100))
  return Math.min(b.height.eave, planes.length ? Math.max(...planes) : Infinity) - 0.05
}
/** The height heights are counted from: the ground the lidar measured them above, or the floor line the plain masses stand on. */
export const datum = (b: SceneBuilding, planes = !!b.shape) => 0.76 + (planes ? grade(b) : 0.16)
