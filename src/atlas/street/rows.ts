// The doors, windows, garages and balconies of an attached row that was built as one.
//
// One builder put up all the homes of such a row to one plan, so they share one design. It is set out once, for the first
// home, and every other repeats it at the same places or is its mirror image (scripts/rows.mjs reads which off the
// roofs). Nothing opens in a wall two homes share. What the row has to go by is on record: its age, its storeys, its
// garages, balconies and where its drives and walks come in (data/scene/looks-2026.json, the ground's record). How the
// windows lie between those is in no source. They are laid out on an even beat, as rows of their age are, and marked as
// estimated.
import type { SceneBuilding } from '../../content/scene'
import { balcony, shaded, Side, styleOf, type Fitting, type Stretch } from './house'
import { casing, doors, flight, hood, Openings, pane, panes, post, railing, reveal, rollup, slab, type Rollup } from './masonry'
import { street } from './route'
import type { Tools } from './parts'

type XY = [number, number]
type Face = { s: Side; low: number; high: number; /** The wall in the frame of the home: from and to along its front, and how far it stands ahead. */ k0: number; k1: number; ahead: number; taken: [number, number, number, number][]; shut: boolean; way: 'front' | 'back' | 'side' }
type Kind = 'window' | 'small' | 'slider' | 'balcony' | 'door' | 'garage'
/** An opening of the design: the middle of it along the first home as a share of its width, its size, and its foot over its floor. */
type Item = { kind: Kind; at: number; wide: number; high: number; foot: number; level: number }

const white = '#f7f4ec',
  black = '#2f3436',
  bronze = '#4b443d',
  sheer = '#cfcabd'
/** The least wall left standing between an opening and the end of its wall, in metres. */
const pier = 0.28

/**
 * What was read of one row beyond the general record, the same for each of its homes. Heights are metres above the ground.
 */
type Known = {
  /** The height of each floor. */
  floors?: number[]
  /** A chimney in the middle of the front, from the ground to over the roof: its width, how far it stands out, its top. */
  chimney?: { wide: number; out: number; top: number }
  /** A balcony along the whole front at one floor, on both sides of the chimney. */
  shelf?: { level: number; out: number }
  /** Decks along the whole back: the height and depth of each, between walls that carry the party walls on past the house. */
  decks?: { at: [height: number, out: number][]; out: number; top: number }
  /**
   * Where the middle of the garage's door (`bay`, `leaf` metres wide where that is known) and of the front door lie along
   * the first home, from its left end. Under a `lobby` the front door is in the low roof beside a garage that stands
   * before the house, across a small court; the two homes at the ends of such a row have no way in between two garages
   * and are entered from the side, so many metres (`side`) behind the garages' front.
   */
  plan?: { bay: number; door: number; leaf?: number; lobby?: boolean; side?: number }
  /** A flat ledge round the block at the height of its roof, and how far it stands out. */
  ledge?: { z: number; out: number }
  /**
   * What stands on the roof terraces, by the home counted from the left: boxes on the row's own plan, which begins at a place of the scene and
   * runs along `u`, with v square to it on the right.
   */
  kit?: { at: XY; u: XY; things: { home: number; box: [u0: number, v0: number, u1: number, v1: number]; z: XY; tone: string }[] }
  /** A garage stands before each home, under one roof with the next one's: its door is in the end of that wing, and the front door in the house beside it. */
  wing?: boolean
}
/** 22 homes in three rows by one builder: each two share a garage before them, and between the garages the walks go in. */
const courts: Known = { floors: [0.15, 2.65], plan: { bay: 0.62, door: 0.12, lobby: true, side: 11 } }
/** Eleven homes in two rows whose walks come in from the front, beside a bay each two share, and whose garages are behind. */
const garagesBehind: Known = { floors: [0.15, 3], plan: { bay: 0.3, door: 0.78, leaf: 2.6 } }
/** The same homes, in a row that begins with the other half of a pair. */
const garagesBehindTurned: Known = { ...garagesBehind, plan: { bay: 0.7, door: 0.22, leaf: 2.6 } }
/** Nine homes in two rows across the street from those: a garage for two cars before each, and the walk between two garages. */
const garagesBefore: Known = { floors: [0.15, 3.1], plan: { bay: 0.4, door: 0.86, leaf: 4.9 } }
/** A table with four chairs round it, and its umbrella where it has one, on a terrace `z` meters up. */
const table = (home: number, u: number, v: number, z: number, tone: string, shade?: string): NonNullable<Known['kit']>['things'] => [
  { home, box: [u - 0.5, v - 0.5, u + 0.5, v + 0.5], z: [z + 0.68, z + 0.74], tone },
  { home, box: [u - 0.05, v - 0.05, u + 0.05, v + 0.05], z: [z, z + (shade ? 2.3 : 0.68)], tone },
  ...([[-0.95, 0], [0.95, 0], [0, -0.95], [0, 0.95]] as const).map(([p, q]) => ({ home, box: [u + p - 0.23, v + q - 0.23, u + p + 0.23, v + q + 0.23] as [number, number, number, number], z: [z + 0.1, z + 0.5] as XY, tone })),
  ...(shade ? [{ home, box: [u - 1.05, v - 1.05, u + 1.05, v + 1.05] as [number, number, number, number], z: [z + 2.15, z + 2.3] as XY, tone: shade }] : []),
]
const thing = (home: number, u: number, v: number, long: number, deep: number, z: number, high: number, tone: string) => ({ home, box: [u - long / 2, v - deep / 2, u + long / 2, v + deep / 2] as [number, number, number, number], z: [z, z + high] as XY, tone })
const known: Record<string, Known> = {
  // Four rows of the middle of the century. From the air the drives run up to the ends of the wings.
  'row-city-108916': { wing: true },
  'row-city-134510': { wing: true },
  'row-city-183006': { wing: true },
  'row-city-263475': { wing: true },
  // Rows whose walls go up past the flat roof as a rim, or have rooms standing on it. The County's record has the number of
  // floors and the lidar the height of the flat roof or of the eave: the floors lie evenly under that.
  // What stands on the terraces of these two is what the aerial of December 2022 shows there, at the heights such things have.
  'row-city-149857': {
    floors: [0.15, 3.45, 6.75],
    kit: {
      at: [187.83, -814.77],
      u: [-0.5592, -0.829],
      things: [
        ...table(0, 3.7, 12, 10.3, '#8d8478'),
        ...table(1, 11.2, 11.8, 10.3, '#5b534a', '#6f665b'),
        thing(1, 15.2, 12.3, 1.3, 2, 10.3, 0.45, '#8f8678'),
        thing(2, 18.6, 12.8, 1.2, 0.8, 10.3, 0.6, '#4a423b'),
        thing(2, 22.8, 11.9, 0.7, 1.2, 10.3, 0.5, '#4a423b'),
        thing(3, 24.5, 11.6, 0.9, 2.2, 10.3, 0.5, '#8b8172'),
        thing(3, 25.4, 13.1, 0.8, 0.8, 10.3, 0.5, '#d8d2c4'),
        thing(3, 30.2, 12, 0.7, 1.6, 10.3, 0.5, '#8b8172'),
        thing(4, 32.6, 12.2, 0.8, 2.4, 10.3, 0.55, '#3f3a33'),
        thing(4, 34.6, 11.5, 2.2, 0.8, 10.3, 0.55, '#3f3a33'),
        thing(4, 34.6, 13.3, 2.2, 0.8, 10.3, 0.55, '#3f3a33'),
        thing(4, 34.7, 12.4, 1.1, 0.6, 10.3, 0.35, '#8a7c5f'),
        thing(4, 37.4, 12.4, 0.8, 2.6, 10.3, 0.55, '#3f3a33'),
      ],
    },
  },
  'row-city-665952': {
    floors: [0.15, 3.4, 6.65],
    kit: {
      at: [200.41, -996.79],
      u: [-0.1822, -0.9833],
      things: [
        ...table(0, 4.6, 2.9, 9.9, '#6b6963', '#8d8b83'),
        ...table(0, 5.6, 14.8, 9.9, '#6b5a4a'),
        thing(0, 1.4, 6.6, 0.6, 1.2, 9.9, 0.45, '#a38f6e'),
        thing(1, 10.7, 16.2, 1.3, 0.7, 9.9, 0.5, '#4c4b49'),
        thing(1, 13, 14.7, 0.8, 2.4, 9.9, 0.55, '#b9b2a3'),
        // The last home but one has two frames of white bars with a couch under each, a pair of deck chairs and a seat round a table.
        ...([[28, 1.6], [30.7, 1.4]] as const).flatMap(([u, v]) => [...([[-1, -0.9], [1, -0.9], [-1, 0.9], [1, 0.9]] as const).map(([p, q]) => thing(4, u + p, v + q, 0.09, 0.09, 9.9, 2.2, '#efeee8')), ...([-0.9, 0.9] as const).map((q) => thing(4, u, v + q, 2.1, 0.09, 12, 0.1, '#efeee8')), ...([-1, 1] as const).map((p) => thing(4, u + p, v, 0.09, 1.8, 12, 0.1, '#efeee8'))]),
        thing(4, 28, 1.7, 1.5, 1.2, 9.9, 0.45, '#cfc5b2'),
        thing(4, 29, 4.5, 0.75, 1.9, 9.9, 0.35, '#ebe6da'),
        thing(4, 30, 4.7, 0.75, 1.9, 9.9, 0.35, '#ebe6da'),
        thing(4, 27.9, 15.4, 0.9, 2.3, 9.9, 0.7, '#a2906f'),
        thing(4, 30.2, 14.3, 0.8, 0.8, 9.9, 0.5, '#55534e'),
        thing(4, 32.4, 15.3, 0.8, 2.5, 9.9, 0.55, '#e2ddd0'),
        thing(4, 31.3, 17.2, 2.4, 0.7, 9.9, 0.55, '#e2ddd0'),
      ],
    },
  },
  'row-city-220906': { floors: [0.15, 3.8, 7.4] },
  'row-city-196394': { floors: [0.15, 3.8, 7.4] },
  'row-city-653262': { floors: [0.15, 3.6, 7.1] },
  'row-city-653270': { floors: [0.15, 3.6, 7] },
  'row-lid-+035-065': { floors: [0.15, 3.6, 7] },
  'row-lid-+033-147': { floors: [0.15, 3.15, 6.15, 9.35] },
  'row-osm-522962779': { floors: [0.15, 3.5, 6.85, 10.35], ledge: { z: 10.2, out: 0.8 } },
  // Read off the lidar of January 2025 seen from the front and from behind: the returns off the slabs lie in lines, and
  // those off the chimneys and the party walls in blocks. The photograph from the air shows the same from above.
  'row-city-440650': { floors: [0.15, 2.9, 5.6], chimney: { wide: 2.6, out: 0.95, top: 11 }, shelf: { level: 2, out: 0.95 }, decks: { at: [[2.9, 2.6], [5.7, 1.6]], out: 3.1, top: 8 } },
  'row-city-169196': garagesBehind,
  'row-city-238131': garagesBehindTurned,
  'row-city-139259': garagesBefore,
  'row-city-366456': garagesBefore,
  'row-city-665929': courts,
  'row-city-665937': courts,
  'row-city-665943': courts,
}

/** A number from 0 to 1 fixed by a row and what is asked about it: every home of the row gets the same. */
const dice = (id: string) => {
  let seed = 2166136261
  for (let i = 0; i < id.length; i++) seed = Math.imul(seed ^ id.charCodeAt(i), 16777619)
  return (salt: number) => {
    let h = Math.imul(seed ^ Math.imul(salt + 1, 374761393), 1274126177)
    h = Math.imul(h ^ (h >>> 15), 2246822519)
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296
  }
}

/** Pieces of one wall that lie in a line, cut where the roof over them changes by less than a parapet's height, as the one wall they are. */
function joinedUp(list: Stretch[]): Stretch[] {
  const out = list.map((w) => ({ ...w }))
  for (let again = true; again; ) {
    again = false
    for (let i = 0; i < out.length && !again; i++)
      for (let j = 0; j < out.length && !again; j++) {
        const [p, q] = [out[i], out[j]]
        if (i === j || Math.hypot(p.b[0] - q.a[0], p.b[1] - q.a[1]) > 0.12 || Math.abs(p.high - q.high) > 1.3 || Math.abs(p.low - q.low) > 0.5) continue
        const [ux, uy, vx, vy] = [p.b[0] - p.a[0], p.b[1] - p.a[1], q.b[0] - q.a[0], q.b[1] - q.a[1]]
        const [u, v] = [Math.hypot(ux, uy), Math.hypot(vx, vy)]
        if (ux * vx + uy * vy < 0 || Math.abs(ux * vy - uy * vx) / Math.max(u, v, 0.01) > 0.05) continue
        out[i] = { a: p.a, b: q.b, low: Math.max(p.low, q.low), high: Math.min(p.high, q.high) }
        out.splice(j, 1)
        again = true
      }
  }
  return out
}

/** Fits one home of a row, or says nothing where the building is in no row of like homes. */
export function furnishRow(t: Tools, b: SceneBuilding, stretches: Stretch[], f: Fitting): { windows: number; doors: number; garages: number; balconies: number } | undefined {
  const place = b.look?.row
  if (!place || !b.look) return
  const look = b.look,
    style = styleOf(b),
    roll = dice(b.look.group ?? b.id)
  const pick = <V,>(list: V[], salt: number) => list[Math.floor(roll(salt) * list.length)]
  const counts = { windows: 0, doors: 0, garages: 0, balconies: 0 }

  // The frame of the home: along its front from the left, and out of it toward the street. Where the home stands back to
  // back with the one before it, the wall there is the one they share, and it faces the other way.
  const ends = [place.from, place.to].map(([x, z]) => street(x / 10, z / 10) as XY)
  const open = (way: number) =>
    stretches.reduce((n, { a, b, low }) => {
      const [x, y] = [b[0] - a[0], b[1] - a[1]]
      const long = Math.hypot(x, y)
      const facing = ((x * (ends[1][0] - ends[0][0]) + y * (ends[1][1] - ends[0][1])) * way) / (long * Math.hypot(ends[1][0] - ends[0][0], ends[1][1] - ends[0][1]))
      return low > f.ground + 1 || facing < 0.7 || f.against?.([(a[0] + b[0]) / 2 + (y / long) * 0.9, (a[1] + b[1]) / 2 - (x / long) * 0.9]) ? n : n + long
    }, 0)
  const [from, to] = open(1) < 1.5 && open(-1) > 3 ? [ends[1], ends[0]] : ends
  const wide = Math.hypot(to[0] - from[0], to[1] - from[1])
  const u: XY = [(to[0] - from[0]) / wide, (to[1] - from[1]) / wide],
    n: XY = [u[1], -u[0]]
  const beats = Math.max(1, Math.round(wide / (style.pace * 1.04))),
    beat = (i: number) => (i + 0.5) / beats
  const along = (p: readonly number[]) => (p[0] - from[0]) * u[0] + (p[1] - from[1]) * u[1],
    ahead = (p: readonly number[]) => (p[0] - from[0]) * n[0] + (p[1] - from[1]) * n[1]
  const faces = [...joinedUp(stretches), ...joinedUp(f.upper ?? [])]
    .filter((w) => w.high - w.low > 1.35 && Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) > 0.9)
    .map((w): Face => {
      const s = new Side(t, w.a, w.b)
      const facing = s.out[0] * n[0] + s.out[1] * n[1]
      const beside = (k: number) => s.at(s.long * k, 0, 0.9)
      const shut = !!f.against && [0.15, 0.5, 0.85].filter((k) => f.against!([beside(k)[0], beside(k)[1]])).length >= 2
      const [p, q] = [along(w.a), along(w.b)]
      return { s, low: w.low, high: w.high, k0: Math.min(p, q), k1: Math.max(p, q), ahead: ahead(s.at(s.long / 2, 0)), taken: [], shut, way: facing > 0.7 ? 'front' : facing < -0.7 ? 'back' : 'side' }
    })
    .filter((w) => !w.shut)
  const cuts = new Openings(t.model.find((one) => one.name === 'Building • ' + b.id), f.wall)

  // The floors: as many as the eaves of the row leave room for, at one height through all its homes.
  const eave = (place.eave ?? 0) / 10 || Math.max(3, ...faces.filter((w) => w.way === 'front').map((w) => w.high - f.ground))
  const rise = Math.min(style.rise, 0.3)
  const read = known[look.group ?? ''] ?? {}
  const storeys = read.floors?.length ?? Math.max(1, Math.round((eave - rise + 0.25) / 3.05))
  const each = Math.min(3.5, (eave - rise + 0.1) / storeys)
  const floor = f.ground + (read.floors?.[0] ?? rise)
  /** The height of a floor. */
  const stand = (level: number) => (read.floors ? f.ground + read.floors[level] : floor + level * each)
  const frame = look.trim && !look.guess?.includes('trim') && style.border > 0.08 ? look.trim : pick(style.frame, 1)
  const paint = { door: pick(style.doors, 11), garage: style.garage === 'glazed' ? black : pick([white, white, '#ece3d0', '#dcd3c2'], 7), rail: frame === black || frame === bronze || look.built! > 1999 ? black : white, step: '#cfc8ba' }
  const arched = roll(70) < style.arched * 1.4

  /** How far ahead the foremost wall of the home stands. */
  const most = Math.max(...faces.map((w) => w.ahead), 0)
  /** Whether a place on a wall has the next home right before it. A wall may be shared for only a part of its length. */
  const blind = (s: Side, m: number) =>
    [0.25, 0.75].some((out) => {
      const [x, y] = s.at(m, 0, out)
      return !!f.against?.([x, y])
    })
  const clear = (w: Face, l: number, r: number, lo: number, hi: number, jamb = pier) => l > jamb && r < w.s.long - jamb && lo > w.low - 0.06 && hi < w.high - 0.12 && !w.taken.some(([p, q, y, z]) => l < q + 0.2 && r > p - 0.2 && lo < z + 0.1 && hi > y - 0.1) && ![l, r].some((m) => blind(w.s, m))
  /** The wall that stands before a place on another wall of the same side, and how far, if any does. */
  const before = (w: Face, k: number, z: number) =>
    faces.reduce((n, o) => {
      const step = o.way === w.way ? (w.way === 'front' ? o.ahead - w.ahead : w.ahead - o.ahead) : 0
      return step > 0.12 && o.k0 < k && o.k1 > k && o.high > z && o.low < z ? Math.max(n, step) : n
    }, 0)

  /**
   * Puts one opening of the design in the wall its place falls in. Where a corner of that wall is in the way it goes a
   * little to one side, or is a little narrower, or into the wall that steps back beside it.
   */
  function put(item: Item, way: 'front' | 'back') {
    const k = (place!.over ? 1 - item.at : item.at) * wide
    const base = item.kind === 'garage' ? f.ground - 0.02 : stand(item.level)
    const foot = base + item.foot
    const reach = item.kind === 'garage' ? 3.6 : item.kind === 'door' ? 3 : Math.min(1.7, (wide / beats) * 0.55)
    let best: { w: Face; m: number; size: number; lo: number; cost: number } | undefined
    for (const w of faces) {
      if (w.way !== way || w.k1 < k - reach || w.k0 > k + reach) continue
      // Under an eave that comes down a little lower than the windows would reach they hang lower, all along the row alike.
      const drop = item.kind === 'window' || item.kind === 'small' ? Math.min(0.5, Math.max(0, Math.ceil((foot + item.high - w.high + 0.14) * 4) / 4)) : 0
      const [lo, hi] = [foot - drop, foot - drop + item.high]
      const m0 = (w.s.at(0, 0)[0] - from[0]) * u[0] + (w.s.at(0, 0)[1] - from[1]) * u[1]
      const turn = way === 'front' ? 1 : -1
      // The low roof beside a garage is hardly wider than the door under it, nor is the wall at the end of a walk between two.
      const tight = item.kind === 'door' && w.s.long < 2.6 && w.ahead < most - 3
      const lobby = tight && !!read.plan?.lobby && w.high - w.low < 3.4
      // A garage door fills the end of a narrow wing, and where two cars will not go side by side there is a door for one.
      const jamb = tight ? 0.14 : item.kind === 'garage' && w.s.long < 3.2 ? 0.12 : pier
      for (const size of tight ? [0.9] : item.kind === 'garage' ? [1, 0.85, item.wide > 4 ? 0.53 : 0.78] : item.kind === 'door' || item.kind === 'small' ? [1] : [1, 0.85, 0.7]) {
        const half = (item.wide * size) / 2
        if (w.s.long < half * 2 + jamb * 2 + 0.02 || half * 2 < 0.55) continue
        const [first, last] = [half + jamb + 0.01, w.s.long - half - jamb - 0.01]
        const want = Math.max(first, Math.min(last, (k - m0) * turn))
        // Beside what is there already, on the nearer side of it.
        for (const m of [want, ...w.taken.flatMap(([p, q]) => [p - 0.22 - half, q + 0.22 + half])]) {
          if (m < first || m > last) continue
          const at = m0 + m * turn
          const off = Math.abs(at - k)
          if (off > reach || !clear(w, m - half, m + half, lo, hi, jamb)) continue
          const hidden = before(w, at, (lo + hi) / 2)
          // Behind a garage that stands by itself, across a court, is the front of the house. Behind a step is nothing.
          if (hidden && (hidden < 2 || item.level > 0 || item.kind === 'garage')) continue
          // A garage by itself has its one door, and no window beside it.
          if (item.kind !== 'garage' && item.kind !== 'door' && item.level === 0 && w.high - w.low < 4.2 && storeys > 1 && w.taken.length) continue
          // The door is in the house rather than in the low wing with the garage, and never in a garage that stands by itself.
          const low = item.kind === 'door' && storeys > 1 && w.high - w.low < 4.2
          if (read.wing && item.level === 0 && (item.kind === 'garage' ? w.ahead < most - 1.5 : item.kind === 'door' && w.ahead > most - 1.5)) continue
          if (low && place!.cars && !lobby) continue
          const cost = off + (1 - size) * 2 + (hidden ? 1.5 : 0) + (low && !lobby ? 2 : 0) + (read.plan?.lobby && item.kind === 'door' && !lobby ? 3 : 0)
          if (!best || cost < best.cost) best = { w, m, size, lo, cost }
        }
      }
    }
    if (!best) return false
    set(item, best.w, best.m, item.wide * best.size, best.lo, item.high)
    return true
  }
  function set(item: Pick<Item, 'kind' | 'level'>, w: Face, m: number, wide: number, z: number, high: number) {
    const s = w.s,
      { kind, level } = item
    const [l, r] = [m - wide / 2, m + wide / 2]
    const deep = kind === 'door' ? 0.32 : kind === 'garage' ? 0.22 : 0.11
    const round = arched && kind === 'window' && level === storeys - 1 && wide < 1.7 && z + high + wide * 0.5 < w.high - 0.2 ? wide * 0.42 : 0
    // The wall over a porch roof stands a hand before the one under it. An opening cut in it would show the other behind the glass.
    const doubled = faces.some((o) => o !== w && o.way === w.way && w.way !== 'side' && o.high > z && o.low < z && o.k0 < w.k1 - 0.5 && o.k1 > w.k0 + 0.5 && Math.abs(o.ahead - w.ahead) < 0.4)
    const cut = !doubled && cuts.cut(s, l, r, z, z + high, round)
    const off = cuts.off(s) ?? 0
    const d = cut ? off - deep : off + 0.03
    w.taken.push([l - (kind === 'balcony' ? 0.4 : 0), r + (kind === 'balcony' ? 0.4 : 0), z - (kind === 'balcony' ? 0.2 : 0), z + high + round])
    if (kind === 'garage') {
      rollup(s, m, z, wide, high, d, style.garage as Rollup, paint.garage)
      if (cut) reveal(s, m, z, wide, high, d, f.wall)
      casing(s, l, r, z, z + high, 0.1, shaded(frame, -0.04), off + 0.025)
      return void counts.garages++
    }
    if (kind === 'door') {
      doors(s, m, z, wide, high, d, { kind: style.garage === 'glazed' ? 'glass' : 'panel', leaf: paint.door, frame })
      if (cut) reveal(s, m, z, wide, high, d, f.wall)
      casing(s, l, r, z, z + high, 0.11, frame, off + 0.03)
      if (z - f.ground > 0.12) flight(s, l - 0.25, r + 0.25, f.ground, z - 0.02, paint.step, 0.9)
      // A small roof over the step, where the wall goes on above it.
      if (w.high > z + high + 1.1 && !before(w, along(s.at(m, 0)), z + high)) hood(s, l - 0.4, r + 0.4, z + high + 0.22, off + 0.85, 0.36, { roof: f.roof, edge: frame })
      return void counts.doors++
    }
    const glazing = { frame, border: Math.min(0.08, Math.max(0.05, style.border)) }
    if (kind === 'slider' || kind === 'balcony') {
      pane(s, m, z, wide, high, d, { ...glazing, leaves: wide > 2.4 ? 3 : 2, tone: panes.room, sky: 0.28, ...(roll(33 + level) < 0.4 ? { drapes: sheer } : {}) })
      if (cut) reveal(s, m, z, wide, high, d, f.wall)
      counts.windows++
      if (kind === 'slider') return
      balcony(s, m, z - 0.04, wide + 0.8, 1.3, { slab: shaded(f.wall, 0.1), rail: paint.rail }, style.garage === 'glazed')
      return void counts.balconies++
    }
    const small = kind === 'small'
    pane(s, m, z, wide, high, d, { ...glazing, leaves: small ? 1 : wide > style.size[0] * 1.3 ? 2 * Math.max(1, style.panes[0] - 1) : Math.max(1, Math.min(2, style.panes[0])), rows: small ? 1 : style.panes[1], sky: 0.3, arch: round, tone: panes.room, ...(roll(50 + level) < 0.3 ? { blind: [sheer, 0.35] as [string, number] } : {}) })
    if (cut) reveal(s, m, z, wide, high, d, f.wall, { color: shaded(frame, -0.05), out: off + 0.07 })
    if (style.border > 0.08) casing(s, l, r, z, z + high, style.border * 0.85, frame, off + 0.025, round)
    counts.windows++
  }

  built()
  /** What was read of this row and stands out from its walls. */
  function built() {
    const main = (way: 'front' | 'back') => faces.filter((w) => w.way === way && w.low < f.ground + 1).sort((p, q) => q.s.long - p.s.long)[0] as Face | undefined
    const [front, back] = [main('front'), main('back')]
    if (front && read.chimney) {
      const { wide: size, out, top } = read.chimney
      const [l, r] = [(front.s.long - size) / 2, (front.s.long + size) / 2],
        crest = f.ground + top
      front.s.block(f.wall, l, r, f.ground - 0.4, crest, out)
      // Over the roof it is seen from behind as well. A lid with a pot stands on it.
      const over = f.ground + eave - 1
      t.quad(f.wall, front.s.at(l, over, -0.6), front.s.at(r, over, -0.6), front.s.at(r, crest, -0.6), front.s.at(l, crest, -0.6))
      for (const m of [l, r]) t.quad(f.wall, front.s.at(m, over, -0.6), front.s.at(m, over), front.s.at(m, crest), front.s.at(m, crest, -0.6))
      t.quad(f.wall, front.s.at(l, crest, -0.6), front.s.at(r, crest, -0.6), front.s.at(r, crest), front.s.at(l, crest))
      const mid = (out - 0.6) / 2
      // The flue is dark, and no glass: a window's tone would be lit at night.
      t.quad('#3b3632', front.s.at(l + 0.3, crest + 0.02, mid - 0.45), front.s.at(r - 0.3, crest + 0.02, mid - 0.45), front.s.at(r - 0.3, crest + 0.02, mid + 0.45), front.s.at(l + 0.3, crest + 0.02, mid + 0.45))
      const [x, y] = front.s.at(front.s.long / 2, 0, mid)
      t.box('#b98d6c', x, y, crest, 0.36, 0.36, 0.32)
      front.taken.push([l + 0.1, r - 0.1, f.ground - 1, crest])
      if (read.shelf) {
        const z = stand(read.shelf.level) - 0.02,
          far = read.shelf.out
        for (const [p, q] of [[0, l], [r, front.s.long]] as const) {
          slab(front.s, p, q, z - 0.18, z, far, shaded(f.wall, 0.12), '#cfc8ba')
          railing(front.s, [p, far - 0.04], [q, far - 0.04], z, paint.rail)
          if (q === l && place!.n === 0) railing(front.s, [p, 0], [p, far - 0.04], z, paint.rail)
          if (p === r && place!.n === place!.of - 1) railing(front.s, [q, 0], [q, far - 0.04], z, paint.rail)
        }
      }
    }
    if (read.ledge)
      for (const w of faces) {
        if (w.low > f.ground + 1 || Math.abs(w.high - f.ground - read.ledge.z) > 1.8 || w.s.long < 1) continue
        const z = f.ground + read.ledge.z
        slab(w.s, 0, w.s.long, z - 0.22, z, read.ledge.out, shaded(f.wall, 0.06), shaded(f.wall, 0.06))
      }
    for (const one of read.kit?.things ?? []) {
      if (one.home !== place!.n) continue
      const { at, u: [ux, uz] } = read.kit!
      const on = (p: number, q: number) => street(at[0] + ux * p - uz * q, at[1] + uz * p + ux * q) as XY
      const [u0, v0, u1, v1] = one.box
      const ring = [on(u0, v0), on(u1, v0), on(u1, v1), on(u0, v1)]
      const area = ring.reduce((k, p, i) => k + p[0] * ring[(i + 1) % 4][1] - ring[(i + 1) % 4][0] * p[1], 0)
      t.slab(one.tone, area < 0 ? ring.reverse() : ring, f.ground + one.z[0], f.ground + one.z[1])
    }
    if (back && read.decks) {
      const { at, out, top } = read.decks
      const s = back.s
      for (const [height, far] of at) {
        slab(s, 0, s.long, f.ground + height - 0.2, f.ground + height, far, shaded(f.wall, 0.08), '#bdb6a8')
        railing(s, [0.12, far - 0.06], [s.long - 0.12, far - 0.06], f.ground + height, paint.rail)
      }
      // Seen from behind the first home of the row is at the right.
      for (const m of place!.n === place!.of - 1 ? [0.12, s.long - 0.12] : [s.long - 0.12]) post(s, m, out / 2, 0.24, out, f.ground - 0.3, f.ground + top, f.wall, frame)
    }
  }
  const cars = place.cars ?? (look.garage?.attached ? look.garage.cars : 0)
  const garaged: 'front' | 'back' | undefined = cars ? (place.back ? 'back' : 'front') : undefined
  const entry = 'front'
  const tall = Math.min(2.15, each - 0.5)
  for (const way of ['front', 'back'] as const) {
    const doored = way === entry
    let bay: { at: number; half: number } | undefined
    if (garaged === way) {
      // A door for two cars where the home is wide enough for it and for whatever else stands on that side.
      const walls = faces.filter((w) => w.way === way && w.low < f.ground + 1).map((w) => w.s.long).sort((p, q) => q - p)
      const roomy = !doored || walls[0] > 7.2 || walls[1] > 1.8
      const size = read.plan?.leaf ?? (cars >= 2 && roomy && !read.wing && wide > (doored ? 7.4 : 5.6) ? 4.9 : 2.6)
      const least = (size / 2 + 0.45) / wide
      // Two homes that are mirrored have their garages together, or their doors: a garage lies at one end of its home.
      const side = place.bay ?? (roll(5) < 0.5 ? 0.3 : 0.7)
      const wing = read.wing ? faces.filter((w) => w.way === way && w.low < f.ground + 1).sort((p, q) => q.ahead - p.ahead)[0] : undefined
      const at = wing ? (place.over ? 1 - (wing.k0 + wing.k1) / 2 / wide : (wing.k0 + wing.k1) / 2 / wide) : read.plan ? read.plan.bay : size > wide - 2.4 && !doored ? 0.5 : side < 0.42 ? least : side > 0.58 ? 1 - least : doored ? (roll(6) < 0.5 ? least : 1 - least) : 0.5
      // Two homes share a wing with a door for each. Where their outlines give nearly all of it to the one, it has both doors.
      if (wing && wing.s.long > 6) {
        for (const m of [wing.s.long * 0.27, wing.s.long * 0.73]) set({ kind: 'garage', level: 0 }, wing, m, size, f.ground - 0.02, 2.2)
        bay = { at, half: wing.s.long / 2 / wide }
      } else if (put({ kind: 'garage', at, wide: size, high: 2.2, foot: 0, level: 0 }, way)) bay = { at, half: size / 2 / wide }
    }
    let gate: number | undefined
    if (doored) {
      // The door stands where the walks come in, and beside a garage in what the garage leaves free.
      const free = bay ? (bay.at < 0.5 ? (bay.at + bay.half + 1) / 2 : (bay.at - bay.half) / 2) : undefined
      const sided = read.plan ? read.plan.door : place.door !== undefined && (free === undefined || Math.abs(place.door - bay!.at) > bay!.half + 0.6 / wide) ? place.door : undefined
      const want = Math.max(0.85 / wide, Math.min(1 - 0.85 / wide, sided ?? free ?? (roll(8) < 0.5 ? Math.max(0.17, 1.1 / wide) : 1 - Math.max(0.17, 1.1 / wide))))
      if (read.plan?.side && (place.n === 0 || place.n === place.of - 1)) {
        const w = faces.find((one) => one.way === 'side' && [ahead(one.s.at(0, 0)), ahead(one.s.at(one.s.long, 0))].sort((p, q) => p - q).every((v, k) => (k ? v > most - read.plan!.side! + 0.9 : v < most - read.plan!.side! - 0.9)))
        if (w) {
          const m = Math.abs(most - read.plan.side - ahead(w.s.at(0, 0)))
          set({ kind: 'door', level: 0 }, w, m, 1.02, floor, 2.12)
          gate = 9
        }
      }
      gate ??= [want, want + 0.6 / wide, want - 0.6 / wide, 1 - want, 0.5, 0.35, 0.65].find((at) => put({ kind: 'door', at, wide: 1.02, high: 2.12, foot: 0, level: 0 }, way))
      if (gate === undefined && read.wing) {
        // Where the wing is as wide as the home the way in is round its side, close to the house.
        const [w] = faces.filter((one) => one.way === 'side' && one.low < f.ground + 1 && one.s.long > 2.6 && one.ahead > most - 6 && one.ahead < most).sort((p, q) => q.s.long - p.s.long)
        if (w) set({ kind: 'door', level: 0 }, w, ahead(w.s.at(0, 0)) < ahead(w.s.at(w.s.long, 0)) ? 1.1 : w.s.long - 1.1, 1.02, floor, Math.min(2.12, w.high - floor - 0.14)), (gate = 9)
      }
    }
    // The ground floor: a wide window to the street and glass doors to the garden, beside whatever is there already.
    for (let i = 0; i < beats; i++) {
      const at = beat(i)
      if ((bay && Math.abs(at - bay.at) < bay.half + 0.5 / wide) || (gate !== undefined && Math.abs(at - gate) < 1.1 / wide)) continue
      const size = Math.min(wide / beats - 0.7, way === 'back' ? 2.4 : style.size[0] * 1.35)
      if (way === 'back' && !(i % 3)) put({ kind: 'slider', at, wide: size, high: tall, foot: 0.03, level: 0 }, way) || put({ kind: 'window', at, wide: Math.min(size, style.size[0]), high: Math.min(style.size[1], tall - 0.5), foot: 0.8, level: 0 }, way)
      else put({ kind: 'window', at, wide: size, high: Math.min(style.size[1] * 1.05, tall - style.sill + 0.1), foot: style.sill, level: 0 }, way)
    }
    for (let level = 1; level < storeys; level++)
      for (let i = 0; i < beats; i++) {
        const at = beat(i)
        // Which beat has the balcony is one choice for the row, and the same on every floor.
        const open = look.balconies && !(way === 'front' ? read.shelf : read.decks) && i % 2 === (roll(21) < 0.5 || beats < 2 ? 0 : 1)
        if (way === 'front' ? read.shelf?.level === level : read.decks) {
          // Glass doors on to the balcony or the deck that runs along the whole home.
          if (put({ kind: 'slider', at, wide: way === 'front' ? 1.4 : 2.3, high: 2.1, foot: 0.05, level }, way)) continue
        }
        const size = Math.min(wide / beats - 0.8, open ? 2.3 : style.size[0])
        if (open && size > 1.3 && put({ kind: 'balcony', at, wide: size, high: tall, foot: 0.05, level }, way)) continue
        // A bathroom's window beside the bedroom's at the back.
        if (way === 'back' && i % 2 === 1 && put({ kind: 'small', at, wide: 0.75, high: 0.9, foot: 1.15, level }, way)) continue
        put({ kind: 'window', at, wide: size, high: Math.min(style.size[1], tall - style.sill + 0.12), foot: style.sill, level }, way)
      }
  }
  // The walls to the side, open to the air at the two ends of the row and round its courts: a few windows, counted from the
  // front, so that both ends have them alike.
  for (const w of faces) {
    if (w.way !== 'side' || w.s.long < 2.2) continue
    const [a, z] = [ahead(w.s.at(0, 0)), ahead(w.s.at(w.s.long, 0))]
    for (let level = 0; level < storeys; level++) {
      const base = stand(level)
      for (let i = 0; i < 12; i++) {
        const deep = most - 2.4 - i * 3.7
        if (deep > Math.max(a, z) || deep < Math.min(a, z)) continue
        const m = Math.abs(deep - a)
        const small = (i + level) % 2 === 1
        const [width, high, foot] = small ? [0.75, 0.9, 1.15] : [Math.min(1.1, style.size[0]), Math.min(style.size[1], tall - style.sill + 0.12), style.sill]
        if (clear(w, m - width / 2, m + width / 2, base + foot, base + foot + high)) set({ kind: small ? 'small' : 'window', level }, w, m, width, base + foot, high)
      }
    }
  }
  // A dormer has one window, as wide as its face leaves room for, and a room on a flat roof opens on it with glass doors.
  for (const w of faces) {
    if (w.way === 'side' || w.low < stand(storeys - 1) + 1.6 || w.s.long < 1.5 || w.s.long > 7) continue
    const room = w.high - w.low > 2.6
    const high = room ? 2.1 : Math.min(1.3, w.high - w.low - 0.72)
    const [width, z] = [Math.min(2.2, w.s.long - 0.9), w.low + (room ? 0.12 : 0.45)]
    if (high > 0.55 && clear(w, (w.s.long - width) / 2, (w.s.long + width) / 2, z, z + high)) set({ kind: room ? 'slider' : 'window', level: storeys }, w, w.s.long / 2, width, z, high)
  }
  cuts.done()
  return counts
}
