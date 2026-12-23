import data from './grounds.generated.json'

/** What a paved piece of ground is for, and what it is paved with (data/scene/grounds-2026.json, and grounds-by-hand-2026.json where it was traced by hand). */
export type Use = 'driveway' | 'walk' | 'patio' | 'pool-deck' | 'parking' | 'court' | 'service' | 'plaza' | 'road'
export type Paved = 'concrete' | 'paver' | 'asphalt' | 'gravel' | 'shell' | 'brick' | 'tile' | 'wood' | 'sand' | 'turf' | 'clay'
/** A flat run of [east, south] for every corner, in decimetres of the scene, open: whole ones, or to the centimetre where it was traced by hand. */
export type Flat = number[]
/** The strips that part the slabs of a piece of paving, or the bands laid across it: a colour, a width in centimetres, and the lines. */
export type Joints = { c: string; w: number; l: Flat[] }
export type Paving = { u: Use; s: Paved; c: string; r: Flat; h?: Flat[]; j?: Joints[] }
/** A planted or mulched place beside a house, and what covers the ground in it. */
export type Bed = { k: 'mulch' | 'groundcover' | 'rock' | 'sand'; c: string; r: Flat; h?: Flat[] }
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
/** Street lamps of one make, four figures each: east and south and height in decimetres, and the bearing its arm points. */
export type Lamps = { k: 'al' | 'concrete' | 'wood' | 'globe'; p: number[] }
export type Grounds = {
  /** The carriageways, curb to curb. */
  roads: { c: string; s: Paved; r: Flat; h?: Flat[] }[]
  /** The curbs along them, as open lines, and the sidewalks with their width in decimetres. */
  kerbs: Flat[]
  walks: { w: number; c?: string; p: Flat }[]
  /** The paint on them, five figures a stroke, in centimetres: where it starts, east and south; how far it goes, east and south; how wide it is. */
  marks: { c: string; p: number[] }[]
  /** The arrows painted on the lanes, as outlines. */
  arrows?: { c: string; r: Flat }[]
  paving: Paving[]
  pools: Pool[]
  /** The beds round the houses, in the places that were traced by hand. */
  beds?: Bed[]
  /** The outlines of those places. */
  traced?: Flat[]
  /** Painted lines: [east, south, east, south] in decimetres, by colour. */
  stalls: { c: string; p: Flat[] }[]
  /** The bays painted on the roofs of parking decks, six figures a line: east, south and height over the ground of either end, in decimetres. `cars` are dressing, as those in the drives, with the height they stand at last. */
  decks?: { c: string; p: number[]; cars?: number[] }[]
  /** The colour of the grass, read off the aerial a cell at a time. Cells run east and then south; `tones` is three characters each, one a channel in 64 steps from "0", or three dots where no grass was read. */
  lawns?: { west: number; north: number; size: number; across: number; down: number; tones: string }
  barriers: Barrier[]
  /** What stands in the water: its outline, its height over the water and that of its roof, in decimetres. */
  docks?: { k: string; r: Flat; h: number; t?: number }[]
  /** Cars standing in the drives, five figures each: east and south in decimetres, the bearing of the nose, the body (0 saloon, 1 tall, 2 pickup) and the paint. Dressing: no source says who is at home. */
  cars?: number[]
  /** Beds of mulch along the fronts of houses, eight figures a strip (four corners, east and south, in decimetres), and the shrubs in them, four figures each: east, south, height and radius. Dressing: no survey shows them. The shrubs of the beds traced by hand are here too: the beds were seen, the single shrubs were not. */
  planting?: { strips: number[]; shrubs: number[] }
  lamps?: Lamps[]
  /** Utility poles, five figures each: east, south and height in decimetres, the bearing of its lines, and what it carries (1 a crossarm, 2 a transformer). */
  poles?: number[]
  /** The lines between them, seven figures each: east, south and height of either end, and how far the middle hangs, in decimetres. */
  wires?: number[]
}

/** What lies on and stands about the island's ground today. Present day only. */
export const grounds: Grounds = data as unknown as Grounds
