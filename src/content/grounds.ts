import data from './grounds.generated.json'

/** What a paved piece of ground is for, and what it is paved with (data/scene/grounds-2026.json, and grounds-by-hand-2026.json where it was traced by hand). */
export type Use = 'driveway' | 'walk' | 'patio' | 'pool-deck' | 'parking' | 'court' | 'service' | 'plaza' | 'road'
export type Paved = 'concrete' | 'paver' | 'asphalt' | 'gravel' | 'shell' | 'brick' | 'tile' | 'wood' | 'sand' | 'turf' | 'clay'
/** A flat run of [east, south] for every corner, in decimetres of the scene, open: whole ones, or to the centimetre where it was traced by hand. */
export type Flat = number[]
/** The strips that part the slabs of a piece of paving, or the bands laid across it: a colour, a width in centimetres, and the lines. */
export type Joints = { c: string; w: number; l: Flat[] }
export type Paving = { u: Use; s: Paved; c: string; r: Flat; h?: Flat[]; j?: Joints[]; /** Where the two edges of a sidewalk that runs on over it cross it. Dressing. */ x?: Flat[]; /** 1 where it lies on a carriageway: a refuge, the tip of an island. */ o?: 1 }
/** A planted or mulched place beside a house, and what covers the ground in it. */
export type Bed = { k: 'mulch' | 'groundcover' | 'rock' | 'sand'; c: string; r: Flat; h?: Flat[]; /** 1 where it is planted with shrubs that touch. */ p?: 1; /** How many earlier beds it lies on, a worn patch in a rough field, and what the last of those is: the one shades over into the other. */ n?: number; o?: { k: Bed['k']; c: string } }
export type Pool = {
  r: Flat
  /** The colour of the water, and of the deck round it where that was read. */
  c: string
  d?: string
  /** The pale shallow shelf along its side, where that is as plain to see as the pool. */
  s?: { r: Flat; c: string }
  /** The screened cage over it: its outline and its height in decimetres, and what most of the ground under it is paved with. */
  g?: { r: Flat; h: number; c?: string; s?: Paved }
}
export type BarrierKind = 'fence' | 'wall' | 'hedge' | 'rail' | 'gate' | 'net' | 'backstop' | 'seawall'
export type BarrierMaterial = 'chain-link' | 'windscreen' | 'picket' | 'stucco' | 'iron' | 'wood' | 'vinyl' | 'block' | 'brick' | 'hedge' | 'balustrade'
export type Barrier = { k: BarrierKind; m: BarrierMaterial; /** Height and width in decimetres. */ t: number; w?: number; c?: string; /** The green of a hedge's leaves, where it was read by eye. */ g?: string; p: Flat }
/** Street lamps of one make, four figures each: east and south and height in decimetres, and the bearing its arm points. */
export type Lamps = { k: 'al' | 'concrete' | 'wood' | 'globe'; p: number[] }
export type Grounds = {
  /** The carriageways, curb to curb. */
  roads: { c: string; s: Paved; r: Flat; h?: Flat[]; /** 1 where the tone was read again by eye, and is not evened with the rest. */ o?: 1 }[]
  /** The curbs along them, as open lines, and the sidewalks with their width in decimetres. */
  kerbs: Flat[]
  /** For each curb the place in `roads` of the street that lies on its right, or -1. */
  beside?: number[]
  /** The flat bands of concrete along a street where they were traced, past the driveways too: the width in centimetres. */
  gutters?: { c: string; w: number; p: Flat }[]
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
  /** Pillars that stand by themselves, five figures each: east and south, height and width in decimetres, and the bearing of a side. */
  pillars?: { c: string; p: number[] }[]
  /** Small roofs on posts over a gate: the outline and the height of the top in decimetres. */
  gateways?: { c: string; r: Flat; h: number }[]
  /** What stands in the water: its outline, its height over the water and that of its roof, in decimetres. */
  docks?: { k: string; r: Flat; h: number; t?: number }[]
  /** Cars standing in the drives, five figures each: east and south in decimetres, the bearing of the nose, the body (0 saloon, 1 tall, 2 pickup) and the paint. Dressing: no source says who is at home. The last of them stand in two lots as the photograph shows them. */
  cars?: number[]
  /** Beds of mulch along the fronts of houses, eight figures a strip (four corners, east and south, in decimetres), and the shrubs in them, five figures each: east, south, height and radius, and which kind of shrub. Dressing: no survey shows them. The shrubs of the beds traced by hand are here too: the beds were seen, the single shrubs were not. */
  planting?: { strips: number[]; shrubs: number[] }
  lamps?: Lamps[]
  /** Utility poles, five figures each: east, south and height in decimetres, the bearing of its lines, and what it carries (1 a crossarm, 2 a transformer). */
  poles?: number[]
  /** The lines between them, seven figures each: east, south and height of either end, and how far the middle hangs, in decimetres. */
  wires?: number[]
}

/** What lies on and stands about the island's ground today. Present day only. */
export const grounds: Grounds = data as unknown as Grounds

/** The overview the map loads first, and one square of the close ground. */
export type GroundOverview = Grounds & { tiles: string[]; hold: Flat[] }
export type GroundTile = Pick<Grounds, 'kerbs' | 'paving' | 'pools' | 'stalls' | 'barriers'> &
  Partial<Pick<Grounds, 'beside' | 'gutters' | 'walks' | 'marks' | 'arrows' | 'beds' | 'decks' | 'pillars' | 'gateways' | 'docks' | 'cars' | 'planting'>>
