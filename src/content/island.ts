// The present-day buildings of Davis Islands outside the Village blocks: the City's outline, or
// OpenStreetMap's where the City has none, at the height the 2025 lidar measured. Compiled from
// data/scene/island-2026.json by scripts/compile-scene.mjs.
//
// Present day only (research ADR-3202). Use `surveyed(year)` before drawing anything from here.
// The file is large, so the atlas fetches this module apart from its first page.
import data from './island.generated.json'
import type { Point, SceneBuilding, SceneSource } from './scene'

/** A building beyond the Village blocks: level 3, drawn as a plain mass under its measured roof. */
export type IslandBuilding = SceneBuilding & {
  lod: 3
  village: false
  /** The OpenStreetMap way this building takes the place of on the island map, when there is one. */
  mapped?: number
  /** The way of the place it belongs to, for one that takes the place of no mapped block: a click on it opens that place. */
  part?: number
}

const island = data as unknown as {
  period: 'present'
  built: string | null
  scope: { about: string } | null
  sources: Record<string, SceneSource>
  counts: Record<string, number>
  buildings: Omit<IslandBuilding, 'lod' | 'village'>[]
  removed: { id: string; source: string; ref: string | null; area: number; reason: string }[]
  gaps: { at: Point; area: number }[]
  waiting: string[]
}

export const islandBuilt = island.built
export const islandScope = island.scope
export const islandSources = island.sources
/** Buildings by outline source and height method. */
export const islandCounts = island.counts
/** Every building on the island outside the Village blocks. */
export const islandBuildings: IslandBuilding[] = island.buildings.map((b) => ({ ...b, lod: 3, village: false }) as IslandBuilding)
/** Outlines a source has but that were left out, and why. */
export const islandRemoved = island.removed
/** Roofs the lidar shows that no outline source has. They are not drawn. */
export const islandGaps = island.gaps
/** Outlines on a lidar tile that has not been fetched. They are not drawn until it has. */
export const islandWaiting = island.waiting

const byWay = new Map<number, IslandBuilding[]>()
for (const b of islandBuildings) if (b.mapped !== undefined) byWay.set(b.mapped, [...(byWay.get(b.mapped) ?? []), b])
/** The measured buildings that stand where a mapped OpenStreetMap block was drawn, largest first. */
export const islandFor = (way: number) => [...(byWay.get(way) ?? [])].sort((a, b) => b.area - a.area)
