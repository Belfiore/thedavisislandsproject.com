// Where the trunk of a tree stands, for the compile steps. The rows of trees.generated.json and scene.generated.json have a tree at the middle of
// its crown, with the step from there to its foot at their end where the lidar saw the trunk apart. The map stands a trunk no farther out than a
// tree of its height leans, and leans a round-headed one a little of itself (placing in src/atlas/flora.ts). The same is worked out here, and
// tests/fences.test.ts holds the two together. Lengths are decimeters.

/** What has no trunk of its own. */
export const bushes = new Set(['shrub', 'areca', 'paradise', 'bougainvillea', 'sago'])
const palms = new Set(['queen', 'royal', 'sabal', 'fan', 'date', 'coconut', 'bismarck', 'foxtail'])
const conifers = new Set(['pine', 'cypress', 'casuarina', 'norfolk'])
/** Drawn as an oak, as every broad-leaved tree with a crown ten meters wide is. */
const oaken = (kind, radius) => kind === 'oak' || kind === 'laurel' || (kind === 'broadleaf' && radius > 48)
/** The map's own chance (src/atlas/flora.ts), which is not that of parked.mjs. */
const chance = (a, b, c) => {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 2147483647)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
/**
 * The trunks of a list of trees, each with its foot, how thick it is from its middle, how high the tree is and how high its lowest leaves
 * hang. A shrub has none.
 */
export function trunksOf({ kinds, trees }) {
  return trees.flatMap(([x, z, height, radius, base, n, , east = 0, south = 0]) => {
    const kind = kinds[n] ?? 'oak'
    if (bushes.has(kind)) return []
    const slender = palms.has(kind) || conifers.has(kind)
    const high = palms.has(kind) ? height : Math.min(radius * 14, Math.max(radius * 0.5, height))
    const at = { x, z, r: slender ? 1.8 : 1 + radius * 0.035, high, base }
    if (kind === 'mangrove') return [at]
    if (east || south) {
      const share = Math.min(1, ((slender ? 0.32 : 0.5) * high) / Math.hypot(east, south))
      return [{ ...at, x: x + east * share, z: z + south * share }]
    }
    if (slender) return [at]
    const lean = 0.7 * high * (0.03 + 0.09 * chance(x, z, 31)) * (oaken(kind, radius) ? 1 : 0.5)
    const toward = chance(x, z, 32) * Math.PI * 2
    return [{ ...at, x: x - Math.cos(toward) * lean, z: z - Math.sin(toward) * lean }]
  })
}
