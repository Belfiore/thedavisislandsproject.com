import * as T from 'three'
import { clamp } from '@/atlas/sky'
import type { XY } from '@/atlas/water'

// The day on which each corner of a house goes, for the lots with a demolition permit (storm-scene.ts).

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

/** A building on a permitted lot: its outline, the box round it, and the day its permit was issued. */
export type Marked = { ring: XY[]; west: number; east: number; north: number; south: number; issued: number }
/** The eaves and steps of a house reach so far over its outline, in meters. */
const over = 2.6

/**
 * Gives a mesh the day on which each of its corners goes, or -1. The atlas cuts the houses of a square into many
 * patches that all share the corners of the whole square (patches.ts), so the days are worked out once for the
 * corners and shared in the same way: made for each patch they filled half a gigabyte.
 */
export function dater(marked: Marked[]) {
  const known = new WeakMap<object, T.BufferAttribute>()
  return (geometry: T.BufferGeometry) => {
    const position = geometry.getAttribute('position') as T.BufferAttribute | undefined
    if (!position || geometry.getAttribute('aGone')) return false
    let days = known.get(position)
    if (!days) {
      const gone = new Float32Array(position.count).fill(-1)
      const box = new T.Box3().setFromBufferAttribute(position)
      const reachable = marked.filter((f) => f.east > box.min.x - over && f.west < box.max.x + over && f.south > box.min.z - over && f.north < box.max.z + over)
      if (reachable.length)
        for (let i = 0; i < position.count; i++) {
          const x = position.getX(i),
            z = position.getZ(i)
          for (const f of reachable) {
            if (x < f.west - over || x > f.east + over || z < f.north - over || z > f.south + over) continue
            if (inRing(x, z, f.ring) || nearRing(x, z, f.ring) < over) {
              gone[i] = f.issued
              break
            }
          }
        }
      known.set(position, (days = new T.BufferAttribute(gone, 1)))
    }
    geometry.setAttribute('aGone', days)
    return true
  }
}
