// The bridges to Bayshore, the two canal bridges and the landing on Bayshore Boulevard, as
// scripts/compile-bridges.mjs writes them to public/bridges.json: everything in the scene's metres,
// x east, y up and z south, at the scene's own heights (its water, y = -0.9, stands for NAVD88 zero).
// Present day only. Where each figure comes from is in data/scene/bridges-2026.json.

/** A run of [x, z] or of [x, y, z], as flat numbers. */
export type Plan = number[]
export type Line3 = number[]

/**
 * One station of a bridge, every 2.5 m along it: how far along (s); the middle of the road (x, y, z);
 * the way to the right of travel (rx, rz); the left edge, left kerb, right kerb and right edge in metres
 * across, negative to the left; the road's height at the left and the right kerb; how deep the structure
 * is there, 0 where the road lies on the ground; and the height of the ground on the left and the right,
 * null where it is not known or is the scene's own flat island.
 */
export type DeckRow = [s: number, x: number, y: number, z: number, rx: number, rz: number, leftEdge: number, leftKerb: number, rightKerb: number, rightEdge: number, leftY: number, rightY: number, depth: number, leftGround: number | null, rightGround: number | null]
export type Paint = { kind: string; color: string; width: number; /** The gap between the two strokes of a double line. */ double: number | null; /** Metres painted and metres left bare, beginning with a stroke. */ dash: [number, number] | null; line: Plan }
export type Pier = { id: string; s: number; /** Its two ends across the bridge. */ line: Plan; /** The road's height over it. */ deck: number; kind: 'abutment' | 'cap' | 'piles' | 'wall'; sure: string }
export type Rail = { id: string; kind: 'parapet' | 'rail'; side: 'left' | 'right'; width: number; height: number; /** How much of the height is solid concrete: a metal rail on posts stands on the rest. */ solid: number; posts: number | null; color: string; /** Its top edge, along the middle of it. */ top: Line3 }
export type Deck = {
  id: string
  name: string
  kind: 'bridge' | 'ramp'
  /** The one way it is driven, or null where it is driven both ways. The rows run the way it is driven. */
  way: 'to-island' | 'to-mainland' | null
  crosses: string
  /** The bridge a ramp runs into or leaves. */
  joins: string | null
  /** Where the structure begins and ends along it. Outside that the road lies on an embankment or on the ground. */
  from: number
  to: number
  surface: 'concrete' | 'asphalt'
  color: string
  kerb: { left: number; right: number }
  rows: DeckRow[]
  /** The edges of a walk: the one at the kerb, and the outer one where it was measured (else `width` from it). */
  walks: { side: 'left' | 'right'; width: number; inner: Line3; outer?: Line3 }[]
  rails: Rail[]
  /** The joints across the deck. */
  joints: Plan[]
  lines: Paint[]
  crossings: { line: Plan; width: number }[]
  island: { ring: Plan; height: number } | null
  piers: Pier[]
  /** What each kind of support measures. */
  supports: Partial<Record<'cap' | 'piles' | 'wall', Record<string, unknown>>>
  lamps: { id: string; at: Plan; base: number; height: number; /** Where its light hangs, over the road. */ head: Plan | null; sure: string }[]
  /** A gantry or a mast across the road: from one foot to the other end, the road under it, and the underside and top of its signs over the road. */
  signs: { id: string; kind: string; line: Plan; road: number; under: number; top: number }[]
  cushions: { line: Plan; width: number; height: number }[]
  clearance: { highest: number; channel?: [number, number]; code?: number }
}
export type Footway = {
  id: string
  name: string
  kind: 'footbridge' | 'walk under a bridge' | 'covered walk'
  width: number
  wall: { side: 'left' | 'right'; height: number } | null
  line: Line3
  /** For a covered walk, the height of its roof at each point. */
  roof?: number[]
  stairs: { flights: { /** Its top edge, then its bottom edge. */ ring: Plan; top: number; bottom: number; steps: number }[]; landing: Line3 }[]
}
/** One station of a carriageway of Bayshore: as a deck's row, with the left and right edge, the heights of the two gutters, and 1 where a side is open and has no kerb. */
export type RoadRow = [s: number, x: number, y: number, z: number, rx: number, rz: number, left: number, right: number, leftY: number, rightY: number, leftOpen: 0 | 1, rightOpen: 0 | 1]
export type Bayshore = {
  carriageways: { id: 'bayshore-north' | 'bayshore-south'; way: string; lanes: number; surface: string; rows: RoadRow[] }[]
  kerbs: { side: 'left' | 'right'; height: number; line: Line3 }[]
  lines: Paint[]
  crossings: { line: Plan; width: number }[]
  median: { kind: 'planted' | 'path' | 'concrete' | 'painted'; height: number; y: number; ring: Plan }[]
  narrow: { width: number; height: number; line: Line3 }[]
  planting: { kind: 'bed' | 'hedge' | 'gravel'; width: number; height: number; color: string; line: Plan }[]
  marks: { kind: 'arrow' | 'word'; way: string | null; text: string | null; color: string; at: Plan; bearing: number; length: number }[]
  islands: { kind: 'concrete' | 'planted'; height: number; ring: Plan }[]
  /** The mouths of the side streets. */
  mouths: { name: string; surface: string; y: number; line: Plan }[]
  walks: { width: number; color: string; outer: Line3; inner: Line3 }[]
  platforms: { y: number; ring: Plan }[]
  balustrade: { kind: 'balustrade' | 'pipe rail'; height: number; width: number; color: string; /** Metres from one baluster to the next, from one post to the next, and the width of a post. */ balusters: number | null; panel: number | null; post: number | null; foot: Line3 }[]
  furniture: { kind: string; bearing: number | null; at?: Plan; line?: Plan; length: number | null; width: number | null }[]
  signals: { kind: string; at: Plan; base: number; height: number; line: Plan | null }[]
  lamps: { id: string; at: Plan; base: number; height: number; head: Plan | null; wood: boolean; sure: string }[]
  /** The buildings behind the boulevard, as plain blocks: the tops are over their own ground. */
  massing: { id: string; base: number; color: string; blocks: { ring: Plan; top: number; /** Of its roof, where it is not the building's. */ color?: string }[] }[]
  trees: { at: Plan; base: number; height: number; radius: number; /** The height of the lowest leaves. */ leaves: number; kind: string }[]
}
/** The ground of the landing. */
export type Landing = {
  /** The land that is drawn from the lidar: outside it the far shore is the plain land of the port file. */
  region: Plan[]
  /** The mainland of the port file with that cut out of it, and without the tongue its chart draws under the north bridge. */
  mainland: Plan[]
  /** Heights and tones, a cell at a time, east and then south. `tones` is three characters a cell, one a channel in 64 steps from "0", or three dots where no ground was seen. */
  ground: { west: number; north: number; size: number; across: number; down: number; y: (number | null)[]; tones: string }
  /** The side streets, car parks and drives behind the boulevard. */
  paved: { surface: 'asphalt' | 'concrete' | 'brick'; color: string; ring: Plan; holes?: Plan[] }[]
  /** The strip of concrete by the water at the foot of the balustrade. */
  ledges: { y: number; ring: Plan }[]
  /** White paint off the boulevard, and the crossings there. */
  paint: Paint[]
  crossings: { line: Plan; width: number }[]
}
/** A stretch of carriageway driven one way, from its first point to its last. */
export type Stretch = { id: string; /** The junctions at its ends: one with a comma in it is a point of the atlas's own streets (life/roads.ts), "longitude,latitude" to seven places. */ from: string; to: string; deck?: string; kind: 'tertiary' | 'unclassified'; line: [x: number, y: number, z: number][] }
/** A stretch that is walked and ridden, both ways. */
export type WalkStretch = { id: string; from: string; to: string; line: [x: number, y: number, z: number][] }
export type Bridges = {
  built: string
  decks: Deck[]
  footways: Footway[]
  bayshore: Bayshore
  roads: Stretch[]
  /** Where what drives comes in to the picture on the far side, and leaves it. */
  gates: { on: string[]; off: string[] }
  walks: WalkStretch[]
  /** The atlas's own ways that lie on a deck or beside its road, and which: what goes along one is drawn at the deck's height. */
  lifts: Record<string, string>
  /** The atlas's own ways the stretches above take the place of. */
  instead: number[]
  /** Where a small boat goes under: the middle of the span, the way through it, half its width, and the height of the underside. */
  passages: { id: string; at: Plan; through: Plan; half: number; clear: number }[]
  landing: Landing | null
}

/** The road's height at a place on a deck: on its nearest stretch, with its fall to the kerbs. Undefined off its ends or more than `reach` metres outside its edges. */
export function deckAt(deck: Deck, x: number, z: number, reach = 1): number | undefined {
  const { rows } = deck
  let best = Infinity,
    found: number | undefined
  for (let i = 0; i + 1 < rows.length; i++) {
    const a = rows[i],
      b = rows[i + 1]
    const dx = b[1] - a[1],
      dz = b[3] - a[3]
    const t = Math.min(1, Math.max(0, ((x - a[1]) * dx + (z - a[3]) * dz) / (dx * dx + dz * dz || 1)))
    const off = Math.hypot(x - a[1] - dx * t, z - a[3] - dz * t)
    if (off >= best) continue
    best = off
    const mix = (k: number) => (a[k] as number) + ((b[k] as number) - (a[k] as number)) * t
    const across = (x - mix(1)) * mix(4) + (z - mix(3)) * mix(5)
    const along = Math.abs((x - mix(1)) * mix(5) - (z - mix(3)) * mix(4))
    if (across < mix(6) - reach || across > mix(9) + reach || along > reach + 1) {
      found = undefined
      continue
    }
    const y = mix(2)
    found = across < 0 ? y + (mix(10) - y) * Math.min(1, across / Math.min(-0.5, mix(7))) : y + (mix(11) - y) * Math.min(1, across / Math.max(0.5, mix(8)))
  }
  return found
}
