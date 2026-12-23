import data from './grounds.generated.json'

/** What a paved piece of ground is for, and what it is paved with (data/scene/grounds-2026.json). */
export type Use = 'driveway' | 'walk' | 'patio' | 'pool-deck' | 'parking' | 'court' | 'service' | 'plaza' | 'road'
export type Paved = 'concrete' | 'paver' | 'asphalt' | 'gravel' | 'shell' | 'brick' | 'tile' | 'wood' | 'sand' | 'turf' | 'clay'
/** A flat run of [east, south] for every corner, in whole decimetres of the scene, open. */
export type Flat = number[]
export type Paving = { u: Use; s: Paved; c: string; r: Flat; h?: Flat[] }
export type Pool = {
  r: Flat
  /** The colour of the water, and of the deck round it where that was read. */
  c: string
  d?: string
  /** The screened cage over it: its outline and its height in decimetres. */
  g?: { r: Flat; h: number }
}
export type BarrierKind = 'fence' | 'wall' | 'hedge' | 'rail' | 'gate' | 'net' | 'backstop' | 'seawall'
export type BarrierMaterial = 'chain-link' | 'windscreen' | 'picket' | 'stucco' | 'iron' | 'wood' | 'vinyl' | 'block' | 'hedge' | 'balustrade'
export type Barrier = { k: BarrierKind; m: BarrierMaterial; /** Height and width in decimetres. */ t: number; w?: number; c?: string; p: Flat }
export type Grounds = {
  /** The carriageways, curb to curb. */
  roads: { c: string; s: Paved; r: Flat; h?: Flat[] }[]
  /** The curbs along them, as open lines, and the sidewalks with their width in decimetres. */
  kerbs: Flat[]
  walks: { w: number; c?: string; p: Flat }[]
  /** The paint on them, five figures a stroke, in centimetres: where it starts, east and south; how far it goes, east and south; how wide it is. */
  marks: { c: string; p: number[] }[]
  paving: Paving[]
  pools: Pool[]
  /** Painted lines: [east, south, east, south] in decimetres, by colour. */
  stalls: { c: string; p: Flat[] }[]
  /** The colour of the grass, read off the aerial a cell at a time. Cells run east and then south; `tones` is six hex figures each, or six dots where no grass was read. */
  lawns?: { west: number; north: number; size: number; across: number; down: number; tones: string }
  barriers: Barrier[]
}

/** What lies on and stands about the island's ground today. Present day only. */
export const grounds: Grounds = data as unknown as Grounds
