import { clamp } from '@/atlas/sky'
import type { XY } from '@/atlas/water'

// The lots with a demolition permit, the building drawn on each today, and the day on which it goes (storm-scene.ts).

export const inRing = (x: number, z: number, ring: XY[]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i],
      [bx, bz] = ring[j]
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) hit = !hit
  }
  return hit
}
export const nearRing = (x: number, z: number, ring: XY[]) => {
  let best = Infinity
  for (let i = 1; i < ring.length; i++) {
    const [ax, az] = ring[i - 1],
      [bx, bz] = ring[i]
    const dx = bx - ax,
      dz = bz - az
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t))
  }
  return best
}

/** A building of today: its outline on the map, and the box round it. */
export type Footprint = { id: string; ring: XY[]; west: number; east: number; north: number; south: number }

/** Each lot with the building that stands on it: the one whose outline the lot's point lies in, or else the nearest within 18 m of it. */
export function onLots<F extends Footprint>(lots: readonly (readonly [x: number, z: number, issued: number, rebuild: number])[], footprints: F[]) {
  return lots.map(([x, z, issued, rebuild]) => {
    let on = footprints.find((f) => x >= f.west && x <= f.east && z >= f.north && z <= f.south && inRing(x, z, f.ring))
    if (!on) {
      let best = 18
      for (const f of footprints) {
        if (x < f.west - 18 || x > f.east + 18 || z < f.north - 18 || z > f.south + 18) continue
        const far = nearRing(x, z, f.ring)
        if (far < best) {
          best = far
          on = f
        }
      }
    }
    return { x, z, issued, rebuild, on }
  })
}

/**
 * The day on which each of those buildings goes, by its id: the first, where two permits fell on one building. The atlas
 * writes it on every corner it draws of that building and of no other (street/mesh.ts, `Gone`). Told by the distance to
 * the outline, as it was before, eaves and wings that reach past the outline stayed up and corners of the next house went.
 */
export function torndown(lots: { issued: number; on?: { id: string } }[]) {
  const days = new Map<string, number>()
  for (const { issued, on } of lots) if (on) days.set(on.id, Math.min(issued, days.get(on.id) ?? Infinity))
  return (id: string) => days.get(id)
}
