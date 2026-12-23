// Helen Wainwright on the 1926 map: a swimmer drawn around the islands, and nothing more.
//
// The owner decided on 21 December 2026 that she appears only in the 1926 view, as a swimmer, once
// the map's moving life was in. The newspaper report of the swim gives no surveyed course
// (clm-8264), and the date on that report is the paper's, not the day of the swim. The figure
// follows an illustrative circuit in the water round the land the 1926 map draws. It is not her
// route, and the caption does not give a day.
//
// Where she is depends only on a time, in milliseconds. Nothing is stepped from one frame to the
// next. Pure: no three.js and no clock of its own.
import { dense, fillet, pathOf, place, pose, type Path, type Pose, type XZ } from './paths'
import { shoreField, waterLevel, type XY } from './water'

/** The only year she is drawn. */
export const swimYear = 1926
export const swimSlug = 'helen-wainwright'
/** How far off the drawn land the illustrative circuit keeps, in metres. */
export const offing = 90
/** How long one lap of the illustration takes, in milliseconds. A viewing pace, not her reported time. */
export const lap = 80_000
/** Drawn length of the figure, in metres, before the far view enlarges her. */
export const figureLong = 2.4

/**
 * The caption on the map. The approved Explore plan left no recorded wording, so this is written
 * from her Island Story and from clm-8264: no exact route, and no day of the swim.
 */
export const swimCaption =
  'Helen Wainwright, drawn swimming around the islands. An illustration: the newspaper report gives no surveyed course, and its date is the paper\'s, not the swim\'s.'

export const swimShown = (year: number, stories = true) => year === swimYear && stories

/** The land the 1926 map draws as the islands: the natural islands, and the fill hatched as being made. */
export function swimLandIds(land: { solid: { id: string }; making: { id: string }[] }) {
  return [land.solid.id, ...land.making.map((m) => m.id)]
}

const centreOf = (rings: XY[][]): XZ => {
  let x = 0,
    z = 0,
    n = 0
  for (const ring of rings)
    for (const p of ring) {
      x += p[0]
      z += p[1]
      n++
    }
  return n ? [x / n, z / n] : [0, 0]
}

/**
 * An illustrative circuit in the water round the drawn land. For each bearing, a point is taken
 * `offing` metres outside the outermost land on that ray. The result is not a surveyed course.
 */
export function swimCircuit(rings: XY[][], keep = offing): Path | undefined {
  if (!rings.length) return undefined
  const field = shoreField(rings)
  const [cx, cz] = centreOf(rings)
  const reach = 2800
  const step = 6
  const points: XZ[] = []
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2
    const dx = Math.cos(a),
      dz = Math.sin(a)
    let found: XZ | undefined
    for (let r = reach; r >= 0; r -= step) {
      const x = cx + dx * r,
        z = cz + dz * r
      if (field.toLand(x, z) >= keep) found = [x, z]
      else if (found) break
    }
    if (found) points.push(found)
  }
  if (points.length < 8) return undefined
  // Rounding a corner can bring the line closer to land. Push any such point back out to the offing.
  const rounded = dense(fillet(points, 40), 12)
  const kept = rounded.map(([x, z]) => {
    if (field.toLand(x, z) >= keep) return [x, z] as XZ
    const dx = x - cx,
      dz = z - cz
    const span = Math.hypot(dx, dz) || 1
    for (let r = span; r <= span + 240; r += 4) {
      const px = cx + (dx / span) * r,
        pz = cz + (dz / span) * r
      if (field.toLand(px, pz) >= keep) return [px, pz] as XZ
    }
    return [x, z] as XZ
  })
  kept.push(kept[0])
  return pathOf(kept, waterLevel + 0.35)
}

/** Where she is at `ms` milliseconds of the illustration, and which way she faces. A pure function of that time. */
export function swimAt(path: Path, ms: number, out: Pose = pose()): Pose {
  const length = path.length || 1
  const d = ((((ms % lap) + lap) % lap) / lap) * length
  return place(path, d, out, 8)
}

/** True when every sampled place of the circuit is in the water, at least `least` metres from land. */
export function swimClear(path: Path, rings: XY[][], least = offing - 12) {
  const field = shoreField(rings)
  for (let d = 0; d < path.length; d += 20) {
    const p = place(path, d, pose())
    if (field.toLand(p.x, p.z) < least) return false
  }
  return true
}
