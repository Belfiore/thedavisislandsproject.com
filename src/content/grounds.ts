import data from './grounds.generated.json'

/** What a paved piece of ground is for, and what it is paved with (data/scene/grounds-2026.json, and grounds-by-hand-2026.json where it was traced by hand). */
export type Use = 'driveway' | 'walk' | 'patio' | 'pool-deck' | 'parking' | 'court' | 'service' | 'plaza' | 'road'
export type Paved = 'concrete' | 'paver' | 'asphalt' | 'gravel' | 'shell' | 'brick' | 'tile' | 'wood' | 'sand' | 'turf' | 'clay'
/** A flat run of [east, south] for every corner, in decimetres of the scene, open: whole ones, or to the centimetre where it was traced by hand. */
export type Flat = number[]
/** The strips that part the slabs of a piece of paving, or the bands laid across it: a colour, a width in centimetres, and the lines. */
export type Joints = { c: string; w: number; l: Flat[] }
/** A floor that rises and falls along the first of its four sides: three figures at a time, how far along, how high over the lawn and how much higher its long sides stand there, and how broad (`b`) and of what color those are. Centimeters. */
export type Wave = { p: number[]; b: number; c: string }
export type Paving = { u: Use; s: Paved; c: string; r: Flat; h?: Flat[]; wave?: Wave; j?: Joints[]; /** Where the two edges of a sidewalk that runs on over it cross it. Dressing. */ x?: Flat[]; /** 1 where it lies on a carriageway: a refuge, the tip of an island. */ o?: 1; /** The height it lies at in meters, on the airfield, over the strips the map has of the taxiways and the runways. */ y?: number; /** How far a terrace stands over the lawn on walls of its own, in centimeters. */ up?: number }
/** A planted or mulched place beside a house, and what covers the ground in it. */
export type Bed = { k: 'mulch' | 'groundcover' | 'rock' | 'sand'; c: string; r: Flat; h?: Flat[]; /** 1 where it is planted with shrubs that touch. */ p?: 1; /** How many earlier beds it lies on, a worn patch in a rough field, and what the last of those is: the one shades over into the other. */ n?: number; o?: { k: Bed['k']; c: string } }
export type Pool = {
  r: Flat
  /** The colour of the water, and of the deck round it where that was read. */
  c: string
  d?: string
  /** How far it stands over the lawn with the terrace round it, in centimeters. */
  up?: number
  /** The pale shallow shelf along its side, where that is as plain to see as the pool. */
  s?: { r: Flat; c: string }
  /** A tub that stands in it, with a rim of its own. */
  t?: { r: Flat; c: string }
  /** The screened cage over it: its outline and the height of its level middle in decimetres; for each side of the outline the height of its eave and how far in the roof has risen from there, 0 where it does not slope; the colour of its frame, the sides that hang on a house, and what most of the ground under it is paved with. */
  g?: Cage
}
export type Cage = { r: Flat; h: number; e: number[]; w: number[]; f: string; a?: number[]; c?: string; s?: Paved }
export type BarrierKind = 'fence' | 'wall' | 'hedge' | 'rail' | 'gate' | 'net' | 'backstop' | 'seawall'
export type BarrierMaterial = 'chain-link' | 'windscreen' | 'picket' | 'stucco' | 'iron' | 'wood' | 'vinyl' | 'block' | 'brick' | 'hedge' | 'balustrade' | 'rails'
export type Barrier = { k: BarrierKind; m: BarrierMaterial; /** Height and width in decimetres. */ t: number; w?: number; c?: string; /** The green of a hedge's leaves, where it was read by eye. */ g?: string; /** The coping of a wall, the band along the top of a net or a field's fence. */ e?: string; /** From which height to which a windscreen hangs, in decimetres. */ s?: [low: number, high: number]; /** How far the middle of a net hangs under its ends, in centimetres. */ y?: number; /** Its gates: where along the line the middle of each stands and how wide it is, in decimetres, and which kind it is (0 one leaf, 1 a pair, 2 one that slides, 3 a garden arch, 4 a gap, 5 a pipe); for a gate that was seen, how tall its leaf is where the fence runs on over it, and 1 where it stood open. */ o?: [at: number, wide: number, kind: number, tall?: number, ajar?: 1][]; p: Flat }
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
  marks: { c: string; p: number[]; /** The height it is painted at in meters, where that is not a street's. */ y?: number }[]
  /** The arrows painted on the lanes, as outlines. */
  arrows?: { c: string; r: Flat }[]
  paving: Paving[]
  pools: Pool[]
  /** The screened cages that stand over a terrace and no pool. */
  cages?: Cage[]
  /** The beds round the houses, in the places that were traced by hand. */
  beds?: Bed[]
  /** Ground worn bare, sand or shell, that the grass thins out into, and the paths of wheels over it: what they leave (wear.ts), how wide in centimeters, how strong. */
  worn?: { c: string; r: Flat; /** How much of its middle is bare, in hundredths, where that is not all of it. */ b?: number }[]
  tracks?: { m: 'tire' | 'polish' | 'sand' | 'dust' | 'litter' | 'oil' | 'edge' | 'leaves'; w: number; s: number; p: Flat }[]
  /** The outlines of those places. */
  traced?: Flat[]
  /** Painted lines: [east, south, east, south] in decimetres, by colour. */
  stalls: { c: string; p: Flat[] }[]
  /** The bays of the parking lots, six figures each: the middle, east and south, and the bearing its head lies at; how wide and how long it is, in decimetres; and 1 where a bar lies at its head for the wheels, 2 where it is painted for the disabled, 3 for both. */
  bays?: { p: number[] }[]
  /** The bays painted on the roofs of parking decks, six figures a line: east, south and height over the ground of either end, in decimetres. `cars` are dressing, as those in the drives, with the height they stand at last. */
  decks?: { c: string; p: number[]; cars?: number[] }[]
  /** The colour of the grass, read off the aerial a cell at a time. Cells run east and then south; `tones` is three characters each, one a channel in 64 steps from "0", or three dots where no grass was read. */
  lawns?: { west: number; north: number; size: number; across: number; down: number; tones: string; /** How much of the grass of each cell in the sun is straw or bare soil, in 64 steps from "0", or a dot where none was seen. */ dry?: string }
  /** The lawns whose grass was seen in the sun: the outline of the lot and the color that was read. */
  lots?: { c: string; r: Flat }[]
  barriers: Barrier[]
  /** Pillars that stand by themselves, five figures each: east and south, height and width in decimetres, and the bearing of a side. */
  pillars?: { c: string; p: number[] }[]
  /** Small roofs on posts over a gate: the outline and the height of the top in decimetres. */
  gateways?: { c: string; r: Flat; h: number }[]
  /** Pergolas over a patio: four corners and a height, in decimeters. */
  pergolas?: { c: string; r: Flat; h: number }[]
  /** What stands in the water: its outline, its height over the water and that of its roof, in decimetres. */
  docks?: { k: string; r: Flat; h: number; t?: number }[]
  /** Cars standing in the drives, five figures each: east and south in decimetres, the bearing of the nose, the body (0 saloon, 1 tall, 2 pickup, 3 an empty trailer for a boat) and the paint. Dressing: no source says who is at home. The last of them stand in two lots as the photograph shows them. */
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
  Partial<Pick<Grounds, 'beside' | 'gutters' | 'walks' | 'marks' | 'arrows' | 'cages' | 'beds' | 'tracks' | 'bays' | 'decks' | 'pillars' | 'gateways' | 'pergolas' | 'docks' | 'planting'>>
