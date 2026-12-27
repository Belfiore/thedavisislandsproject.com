// The five waterfront landmarks of /explore, compiled from research batch 93xx by
// scripts/compile-landmarks.mjs. Facts and dates are research's verified claims. Photographs are
// never copied: each is shown from its repository's own address, with its credit and licence.
import data from './landmarks.generated.json'

export type Point = [longitude: number, latitude: number]
export type Licence = { name: string; href: string }
export type LandmarkPhoto = {
  asset_id: string
  title: string
  year: number
  /** "16 November 1926" */
  date: string
  sort: string
  credit: string
  licence: Licence
  /** The repository's record page, verified by research. */
  href: string
  /** The picture, served by its repository. */
  image: string
  /** `verified`: the address research checked. `derived`: the library's own rendition of the verified record. */
  preview: 'verified' | 'derived'
  verified_on: string
}
/** A building the 2025 lidar measured, in metres above the ground beside it. */
export type Measured = { id: string; way: number; label: string; median: number; eave: number; top: number; roof: string; garage?: boolean }
/** One mapped wing of the hospital's main complex and the level it is drawn at. */
export type Wing = { way: number; name: string; area: number; level: number; crown: number | null; basis: string; ring: Point[] }
export type Runway = {
  way: number
  designator: string
  former: string
  ends: [string, string]
  length_ft: number
  width_ft: number
  length_m: number
  width_m: number
  surface: string
  magnetic: [number, number]
  /** Feet of displaced threshold at each end, in the order of `ends`. */
  displaced_ft: [number, number]
}
export type Milestone = { date: string; year: number; text: string }
export type Source = { id: string; title: string; publisher: string; url: string | null }
export type LandmarkId = import('../atlas/landmarks').LandmarkId
export type Landmark = {
  id: LandmarkId
  name: string
  /** The name on the preset strip. */
  short: string
  kind: string
  address: string
  point: Point
  refs: string[]
  /** The site's own place record, where there is one. */
  place?: string
  summary: string
  facts: [label: string, value: string][]
  milestones: Milestone[]
  cautions: string[]
  media: LandmarkPhoto[]
  sources: Source[]
  also: string[]
  scene: { buildings: Measured[]; wings?: Wing[]; helipads?: number; piers?: number[]; runways?: Runway[] }
}
export type Framing = {
  id: string
  name: string
  address: string
  place?: string
  summary: string
  media: LandmarkPhoto[]
  scene: { buildings?: Measured[]; areas?: number[] }
}
const record = data as unknown as { asOf: string; batch: string; landmarks: Landmark[]; framing: Framing[] }

export const landmarks = record.landmarks
export const framing = record.framing
export const landmarksAsOf = record.asOf
const byId = new Map<string, Landmark>(landmarks.map((l) => [l.id, l]))
export const landmark = (id: string | null | undefined) => (id ? byId.get(id) : undefined)
export const framingOf = (l: Landmark) => l.also.flatMap((id) => framing.find((f) => f.id === id) ?? [])
const find = (id: LandmarkId) => byId.get(id)!
export const hospital = find('tgh')
export const airfield = find('airport')

/** The landmark a measured building belongs to, by its scene id ("city-392785"). */
const ofBuilding = new Map<string, Landmark>(landmarks.flatMap((l) => l.scene.buildings.map((b) => [b.id, l] as const)))
export const landmarkOfBuilding = (id: string) => ofBuilding.get(id)
/** The landmark a mapped feature belongs to: a wing, pier or runway, by its OpenStreetMap way. */
const ofWay = new Map<number, Landmark>(
  landmarks.flatMap((l) => [
    ...(l.scene.wings ?? []).map((w) => [w.way, l] as const),
    ...(l.scene.piers ?? []).map((w) => [w, l] as const),
    ...(l.scene.runways ?? []).map((r) => [r.way, l] as const),
    ...l.scene.buildings.map((b) => [b.way, l] as const),
    // What frames a landmark opens it too: the courts and clubhouses along its shore. The pool keeps its own record.
    ...framingOf(l)
      .filter((f) => !f.place)
      .flatMap((f) => [...(f.scene.areas ?? []), ...(f.scene.buildings ?? []).map((b) => b.way)].map((w) => [w, l] as const)),
  ]),
)
export const landmarkOfWay = (way: number) => ofWay.get(way)
/** The measured buildings drawn as something other than a stucco block. */
export const garages = new Set(hospital.scene.buildings.filter((b) => b.garage).map((b) => b.id))
/** Hangars of the airfield. The terminal, city-318208, is on the landmark's list and is not a hangar. */
export const hangars = new Set(airfield.scene.buildings.filter((b) => b.id !== 'city-318208').map((b) => b.id))
export const wings = hospital.scene.wings ?? []
export const mainComplex = hospital.scene.buildings[0]
export const runways = airfield.scene.runways ?? []
export const courts = new Set(framing.flatMap((f) => (f.id === 'tennis' ? (f.scene.areas ?? []) : [])))
