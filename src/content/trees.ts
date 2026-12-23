// Every tree the 2025 lidar found on Davis Islands, away from the Village: where it stands, how tall and how
// wide it is, and what kind it is where that is known. Compiled from data/scene/trees-2026.json by
// scripts/compile-scene.mjs. The trees around the Village come with the scene data (scene.ts, `canopy`).
//
// Present day only (research ADR-3202). Use `surveyed(year)` before drawing anything from here.
// The atlas fetches it with the island's buildings, apart from its first page.
import data from './trees.generated.json'
import type { Grove, SceneSource } from './scene'

const trees = data as unknown as Grove & { period: 'present'; date: string | null; sources: Record<string, SceneSource>; counts: Record<string, unknown> }
export const islandTrees: Grove = trees
export const treeSources = trees.sources
export const treeCounts = trees.counts
