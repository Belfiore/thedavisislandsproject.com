// The lot build-out: whether each of today's lots held a building in seven dated aerial readings,
// 1938-39 to 1995 (compiled by scripts/compile-buildout.mjs from the research's lot-buildout.csv).
//
// A reading is shown as it is in the calendar years its photographs were flown. In a year between two
// readings the lots are shown as the earlier one saw them, labelled with its date, and the lots the
// next reading first shows built are hatched as "built by" that reading: when, between the two, is not
// known. After the last reading (1995) it is carried, labelled, until today, which has measured
// buildings instead. Before the first (November 1938) no lot is drawn. Nothing is interpolated and no
// building's shape is drawn: a reading says only whether a lot held a building.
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

/**
 * Which reading the lots of a year are drawn from: the reading of that year; between two readings,
 * the earlier (`at`) with the later (`next`) hatched; after the last, the last, carried. Null before
 * the first reading. Today (2026) is not asked: it has measured buildings.
 */
export type LotSpan = { at: number; next: number; kind: 'reading' | 'between' | 'after' }
export function lotSpanAt(year: number): LotSpan | null {
  const exact = lotIndexAt(year)
  if (exact >= 0) return { at: exact, next: -1, kind: 'reading' }
  let at = -1
  lotSnapshots.forEach((s, i) => {
    if (s.years.at(-1)! < year) at = i
  })
  if (at < 0) return null
  const next = lotSnapshots.findIndex((s) => s.years[0] > year)
  return next < 0 ? { at, next: -1, kind: 'after' } : { at, next, kind: 'between' }
}

/** Between a reading and the next: the lots built at the first, and those the next first shows built. */
export type LotStep = { from: string; to: string; kept: number; gained: number }
export const lotSteps = data.between as LotStep[]
export const lotStep = (at: number) => lotSteps[at] ?? null

/**
 * Research's counts from the Tampa city directories, 1931 to 1961, as Kite-Powell tabulated them.
 * Secondary and unverified: they count listed addresses, not standing buildings, and are never mixed
 * with the lot readings.
 */
export type DirectoryCount = { year: number; count: string; claims: string[]; sources: string[] }
export const directoryCounts = data.directories as DirectoryCount[]
/** The directory counts published by the end of a year, oldest first. */
export const directoryCountsBy = (year: number) => directoryCounts.filter((d) => d.year <= year)

/** Of today's lots with a footprint of their own, how many may have been built: built to built plus unclear. */
export const builtRange = ({ built, unclear }: LotCounts) => [built, built + unclear] as const
export const lotTotal = ({ built, vacant, unclear }: LotCounts) => built + vacant + unclear
