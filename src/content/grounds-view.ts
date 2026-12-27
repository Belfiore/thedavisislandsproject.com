// The ground the map draws: an overview for a view from afar, and one square of 250 m when a
// close view reaches it. The overview is a module, so it travels gzipped with the rest of the
// scene. The whole record stays in grounds.ts for the tests.
import overview from './grounds-overview.generated.json'
import type { GroundOverview, GroundTile } from './grounds'

export const groundsOverview = overview as unknown as GroundOverview

const held = new Map<string, Promise<GroundTile>>()

/** One square of the close ground, fetched once and kept. */
export function loadGroundTile(key: string) {
  const had = held.get(key)
  if (had) return had
  const next = fetch('/grounds/' + key + '.json').then((r) => {
    if (!r.ok) throw Error('A square of the ground did not load')
    return r.json() as Promise<GroundTile>
  })
  held.set(key, next)
  next.catch(() => held.delete(key))
  return next
}

/** Starts fetching the squares round a point, so a close opening view does not wait on the first frame. */
export function prefetchGroundTiles(x: number, z: number, reach = 4) {
  const i0 = Math.floor(x / 250),
    j0 = Math.floor(z / 250)
  for (const key of groundsOverview.tiles) {
    const [i, j] = key.split('_').map(Number)
    if (Math.abs(i - i0) <= reach && Math.abs(j - j0) <= reach) loadGroundTile(key)
  }
}
