// The lot build-out: whether each of today's lots held a building in seven dated aerial readings,
// 1938-39 to 1995 (compiled by scripts/compile-buildout.mjs from the research's lot-buildout.csv).
//
// A reading is shown only for the calendar years its photographs were flown. Nothing is carried
// between readings or interpolated: in a year with no reading, the year panel names the nearest ones.
import data from './buildout.generated.json'

export type LotCounts = { built: number; vacant: number; unclear: number; notRead: number }
export type LotSnapshot = {
  id: string
  years: number[]
  when: string
  image: string
  asset: string
  start: string
  counts: LotCounts
  claim: { id: string; value: string; evidence_class: string; source_refs: string[] }
  /** Disagreements the research keeps open about this reading, in its own words. */
  conflicts: { id: string; title: string; status: string }[]
  registration_m: number
  control_points: number
  agreement: number
}
export type BuildoutSource = { id: string; title: string; date: string; creator: string; href: string; rights: string; note: string }

export const lotSnapshots = data.snapshots as LotSnapshot[]
export const buildoutSources = data.sources as BuildoutSource[]
/** The first year of each reading, for the timeline's record stops. */
export const lotYears = lotSnapshots.map((s) => s.years[0])

/** The index of the reading flown in a year, or -1. */
export const lotIndexAt = (year: number) => lotSnapshots.findIndex((s) => s.years.includes(year))
export const lotsAt = (year: number): LotSnapshot | null => lotSnapshots[lotIndexAt(year)] ?? null

/** The nearest readings before and after a year with none. */
export function nearestLots(year: number) {
  return {
    before: lotSnapshots.filter((s) => s.years.at(-1)! < year).at(-1) ?? null,
    after: lotSnapshots.find((s) => s.years[0] > year) ?? null,
  }
}

/** Of today's lots with a footprint of their own, how many may have been built: built to built plus unclear. */
export const builtRange = ({ built, unclear }: LotCounts) => [built, built + unclear] as const
export const lotTotal = ({ built, vacant, unclear }: LotCounts) => built + vacant + unclear
