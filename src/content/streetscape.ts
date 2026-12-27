// The present-day street survey, compiled from research/datasets/streetscape.
// Every row is a dated observation of the street as it stands today. None of it may be shown for
// an earlier year (research ADR-3202): use `surveyed(year)` before drawing anything from here.
import data from './streetscape.generated.json'
import { present, type EvidenceClass } from './village'

/** Where and when a row was seen. A panorama is a reference to look at, never an image to use. */
type Seen = { pano: string | null; month: string | null; sources: string[] }
type LonLat = [number, number]

export type SurveyWall = Seen & {
  id: string
  a: string
  b: string
  status: 'touching' | 'gap' | 'unclear'
  cityGap: number | null
  roofShare: number | null
  groundShare: number | null
  toLotLine: [number | null, number | null]
  evidence: EvidenceClass
}
export type SurveySign = Seen & {
  id: string
  unit: string
  building: string
  address: string
  /** Exactly what could be read. Square brackets mark letters that were not legible. */
  read: string
  legibility: string
  kind: string
  position: string
  width: number | null
  height: number | null
  colours: string
  hex: string[]
  occupancy: string | null
  evidence: EvidenceClass
}
export type SurveyTree = {
  id: string
  at: LonLat
  kind: 'palm' | 'broadleaf' | 'unclear'
  species: string
  speciesEvidence: EvidenceClass
  height: number | null
  crown: number | null
  heightRange: string | null
  position: 'lidar' | 'inventory'
  sources: string[]
  /** What it was seen on, where a picture put right what the survey made of its shape. */
  seen?: { source: string; date: string; confidence: string }
}
export type SurveyLight = Seen & {
  id: string
  at: LonLat
  form: 'lantern' | 'cobra' | 'shaft' | 'unverified'
  style: string
  colour: string | null
  height: number | null
  evidence: EvidenceClass
}
type Finish = { text: string; hex: string[] }
export type SurveyColours = Seen & {
  id: string
  building: string
  facade: Finish
  trim: Finish
  awning: Finish
  roof: Finish
  frame: Finish
  evidence: EvidenceClass
}
export type SurveyFrontage = Seen & {
  unit: string
  building: string
  address: string
  width: number | null
  storeys: number | null
  doors: string
  bays: string
  awning: string
  evidence: EvidenceClass
}
export type SurveyItem = Seen & {
  id: string
  category: string
  description: string
  side: string
  at: LonLat | null
  /** Metres along the City centreline, in the survey's own stations. */
  station: [number, number] | null
  count: number | null
  evidence: EvidenceClass
}
export type Streetscape = {
  period: 'present'
  surveyed: { from: string; to: string; lidar: string }
  walls: SurveyWall[]
  signs: SurveySign[]
  trees: SurveyTree[]
  lights: SurveyLight[]
  colours: SurveyColours[]
  frontage: SurveyFrontage[]
  furniture: SurveyItem[]
  sources: { id: string; title: string; href: string | null; creator: string; repository: string }[]
}

export const survey = data as unknown as Streetscape

/** The survey describes the present street. It answers for no other year. */
export const surveyed = (year: number) => year === present

const index = <T, K extends string>(rows: T[], key: (row: T) => K) => {
  const map = new Map<K, T[]>()
  for (const row of rows) map.set(key(row), [...(map.get(key(row)) ?? []), row])
  return map
}
const signsBy = index(survey.signs, (s) => s.building)
const frontageBy = index(survey.frontage, (f) => f.building)
const coloursBy = new Map(survey.colours.map((c) => [c.building, c]))
const signById = new Map(survey.signs.map((s) => [s.id, s]))
const sourceById = new Map(survey.sources.map((s) => [s.id, s]))

export const signsOf = (building: string) => signsBy.get(building) ?? []
export const frontageOf = (building: string) => frontageBy.get(building) ?? []
export const coloursOf = (building: string) => coloursBy.get(building)
export const surveySign = (id: string) => signById.get(id)
export const surveySource = (id: string) => sourceById.get(id)

/**
 * The words of a sign that were read in full. A part in square brackets was not legible, so the
 * word it belongs to is dropped: a name is never completed by guessing.
 */
export function legible(read: string) {
  return read
    .split('/')
    .map((line) =>
      line
        .replace(/\([^)]*\)/g, ' ')
        .split(/\s+/)
        .filter((word) => word && !/[[\]]/.test(word))
        .join(' ')
        .trim(),
    )
    .filter(Boolean)
}
