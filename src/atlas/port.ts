// The port beyond Davis Islands: Harbour Island and the mainland and port shores that the
// ship channel runs between, the dredged channel itself, and the cruise berths.
//
// It is today's geography and is shown for today only (nothing current is drawn for an earlier
// year). The shores and the channel are from NOAA's electronic navigational chart: the island's
// own shore stays OpenStreetMap's. `scripts/port/build.py` derives `data/port/port.json` from two
// chart cells and records what it read and when; `npm run catalog` copies it to the ignored
// `public/port.json` that the page fetches. data/port/README.md and DATA_SOURCES.md (G10) have the
// account, and the chart's warning: this is no chart, and not for navigation.
//
// Pure: no three.js. The mesh is far-shore.ts; what sails here is life/shipping.ts.
import { local, type Point } from './geo'
import type { XZ } from './paths'
import type { Bed } from './water'

/** The file as published: WGS84 [longitude, latitude] throughout. */
export type PortData = {
  license: string
  sources: Record<string, unknown>[]
  /** West, south, east, north: what was asked for, and where the shores are cut off. */
  window: [number, number, number, number]
  /** Land that is not Davis Islands: each a ring round the outside, then any rings of water inside it. */
  shores: { id: string; name?: string; rings: Point[][] }[]
  channel: {
    /** The dredged areas of the channels ships take, for checking that a ship keeps inside them: the shallowest charted depth in metres. */
    areas: { name?: string; depth?: number | null; ring: Point[] }[]
    /** Dredged water no large ship is given: Seddon and Garrison Channels. */
    barred?: { name?: string; depth?: number | null; ring: Point[] }[]
    /** The middle of the cut, from the open bay in the south to the head of Ybor Channel. */
    line: Point[]
    /** Where a ship is turned round: the dredged water of the turning basin farthest from the land and the berths. */
    swing: Point
  }
  /**
   * Where a ship lies alongside: the middle of the ship, and the way her bow points, in degrees from
   * north. A berth turns its ships at the channel's swing point unless it names its own. A berth off
   * the line (`out`) is left ahead along its wall to the first point, then across to the line at the
   * second; it is reached the same way backward.
   */
  berths: { id: string; name: string; kind: BerthKind; ship: Point; bearing: number; swing?: Point; out?: [Point, Point] }[]
  /** The cruise terminals' buildings, as plain blocks. */
  terminals?: { id: number; name?: string; ring: Point[]; height: number }[]
  /** Lit buoys and beacons along the channel. */
  marks?: { at: Point; colour: 'red' | 'green' | 'white'; height?: number }[]
  /** How the bay looks from the air, on the scene's own frame (scripts/scene/water.py). Added by the compiler. */
  water?: Bed
}

/** What lies at a berth: a cruise ship, a freighter, a tanker, or a barge with her tug. */
export type BerthKind = 'cruise' | 'freighter' | 'tanker' | 'tow'

/** The same in scene metres: x east, z south. A bearing becomes a turn about the vertical, 0 facing east and a quarter turn north. */
export type Port = {
  shores: { id: string; rings: XZ[][] }[]
  areas: XZ[][]
  barred: { name: string; ring: XZ[] }[]
  line: XZ[]
  swing: XZ
  berths: { id: string; name: string; kind: BerthKind; at: XZ; turn: number; swing: XZ; out?: [XZ, XZ] }[]
  terminals: { id: number; ring: XZ[]; height: number }[]
  marks: { at: XZ; colour: 'red' | 'green' | 'white'; height: number }[]
}

const at = (p: Point): XZ => local(p)
/** A compass bearing in degrees as the scene's turn: 0 east, a quarter turn north. */
export const turnOf = (bearing: number) => ((90 - bearing) * Math.PI) / 180

export function portScene(data: PortData): Port {
  return {
    shores: data.shores.map((s) => ({ id: s.id, rings: s.rings.map((ring) => ring.map(at)) })),
    areas: data.channel.areas.map((a) => a.ring.map(at)),
    barred: (data.channel.barred ?? []).map((a) => ({ name: a.name ?? '', ring: a.ring.map(at) })),
    line: data.channel.line.map(at),
    swing: at(data.channel.swing),
    berths: data.berths.map((b) => ({ id: b.id, name: b.name, kind: b.kind, at: at(b.ship), turn: turnOf(b.bearing), swing: at(b.swing ?? data.channel.swing), out: b.out && [at(b.out[0]), at(b.out[1])] })),
    terminals: (data.terminals ?? []).map((t) => ({ id: t.id, ring: t.ring.map(at), height: t.height })),
    // A light whose height the chart does not give is taken to stand about as high as a buoy's.
    marks: (data.marks ?? []).map((m) => ({ at: at(m.at), colour: m.colour, height: m.height ?? 3.5 })),
  }
}

/** True when a point is inside a ring (even-odd). */
export function inRing(x: number, z: number, ring: XZ[]) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i],
      [bx, bz] = ring[j]
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) inside = !inside
  }
  return inside
}
/** True when a point is on one of the far shores: inside its outer ring and in none of its waters. */
export const ashore = (h: Port, x: number, z: number) => h.shores.some((s) => inRing(x, z, s.rings[0]) && !s.rings.slice(1).some((hole) => inRing(x, z, hole)))
/** True when a point is in a dredged area of the channels ships take. */
export const dredged = (h: Port, x: number, z: number) => h.areas.some((ring) => inRing(x, z, ring))
/** True when a point is in Seddon or Garrison Channel, where no large ship goes. */
export const barred = (h: Port, x: number, z: number) => h.barred.some((a) => inRing(x, z, a.ring))

/**
 * Where the island's own boats leave the map when the far shores stand across their old way: a boat
 * bound north goes by Seddon Channel into Garrison Channel and is gone at its eastern end, short of
 * the turning basin where the ships turn. Undefined where the chart's file has no Garrison Channel.
 */
export function boatExits(h: Port): { north?: XZ } {
  const garrison = h.barred.filter((a) => a.name === 'Garrison Channel').flatMap((a) => a.ring)
  if (!garrison.length) return {}
  const east = garrison.reduce((a, b) => (b[0] > a[0] ? b : a))
  const mid: XZ = [garrison.reduce((n, p) => n + p[0], 0) / garrison.length, garrison.reduce((n, p) => n + p[1], 0) / garrison.length]
  const l = Math.hypot(mid[0] - east[0], mid[1] - east[1]) || 1
  // Back from the very end, toward the middle, by 90 m: in the channel and clear of the basin.
  return { north: [east[0] + ((mid[0] - east[0]) / l) * 90, east[1] + ((mid[1] - east[1]) / l) * 90] }
}
