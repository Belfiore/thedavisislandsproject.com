// Life on the water: boats that leave their berths and come home, boats passing in the channel,
// the water taxi off the northern tip, boats at anchor off the beach toward sunset, and the yacht
// club's race fleets in the windows the owner's brief gives.
//
// AN ILLUSTRATION, NOT A LOG. No boat here is a real boat and no passage a recorded one. A boat
// that leaves a berth is the boat the marina draws there (marina.ts): `boatTrip` (day-rhythm.ts)
// says when she leaves and when she is home, the same numbers that empty and fill her berth, so
// she is never at her dock and under way at once.
//
// Where a boat may go is worked out from the atlas's own shore, docks and berths: a lane round
// the island well off the shore, and for every berth the way out to it that keeps clear of the
// land, the decks and the other boats. Once the far shores are known (port.ts: Harbour Island,
// the mainland and the port), they are land too: where the far bank is nearer than the lane's
// offing, as all down Seddon Channel, the lane keeps to the middle of the water, and a way off
// the map that would run ashore follows the water instead.
//
// The two bridges to Bayshore are low. Where they are measured (public/bridges.json), one span of each is
// a way through for a boat that fits under it, and some of the small motor boats that pass the island take
// it. A boat with a mast never does, nor one that would not clear the lowest beam on the way.
//
// Pure: no three.js and no clock of its own.
import type { Bridges } from '@/content/bridges'
import { wallOf } from '../clock'
import { activity, boatTrip, presence, threshold } from '../day-rhythm'
import { craft, type Boat, type Craft, type Harbour } from '../marina'
import { along, dense, fillet, nearest, offset, pathOf, place, pose, speedAt, trackOf, when, type Track, type XZ } from '../paths'
import { sunAt } from '../sky'
import { waterLevel, type ShoreField } from '../water'
import { ends, MINUTE, SECOND, timetable, weighted, type Census, type Model, type Seen, type Sort, type Stream, type Trip } from './schedule'

/** How fast each kind of boat goes in open water, in metres a second, and near the docks. Illustrative. */
export const knots: Record<Craft, number> = { runabout: 7.5, skiff: 6.5, cruiser: 5.5, tender: 3.5, sloop: 3.1, racer: 3.4, dinghy: 2.6, catamaran: 3.6, kayak: 1.4 }
export const idle = 2.1
/**
 * How high the small motor boats stand above the water they float on, in meters, to the top of a roof or a
 * windscreen (models.ts draws them, and tests/atlas-life-bridges.test.ts measures the drawings against this).
 * Only these pass under a bridge, and only at a size that leaves `headroom` below the lowest beam. The map
 * draws no tide, so the room under the beams is always the same.
 */
export const tall: Partial<Record<Craft, number>> = { runabout: 2.75, skiff: 0.9 }
export const headroom = 0.4
/** How often a boat is offered the way under the bridges. Illustrative, like the rest that pass: no count was read. */
export const underEvery = 150 * SECOND
/** How far off the shore the lane round the island runs, in metres, and how far on the Seddon Channel side. */
export const offing = { open: 170, channel: 100 }
/**
 * How full the places for passing boats are at a time: some through the daylight, more at the
 * weekend, and more in the hours the island's own boats go out and come home. A plausible
 * assumption, like the rest of the water's traffic: no count of boats was read. The daylight's
 * share was 0.11 on a weekday and 0.2 at the weekend until 2026-12-21, when the owner asked for
 * more going on round the island.
 */
export function passingLevel(ms: number) {
  const day = smooth(-3, 6, sunAt(ms).elevation)
  const weekday = wallOf(ms).weekday
  return Math.min(0.9, (weekday === 0 || weekday === 6 ? 0.42 : 0.28) * day + 0.5 * activity('boat', ms))
}
/** How often a passing boat is offered a place. Twenty seconds since 2026-12-21, when the owner asked for more going on round the island; forty-five before. */
export const passEvery = 20 * SECOND
/** The race course: the compass bearing from the near mark to the far one, and how far apart they are, in metres. Illustrative. */
export const race = { bearing: 245, long: 880 }
/** The middle the lane is measured round, in scene metres. */
const middle: XZ = [400, -170]
/** Compass bearings from the middle: where boats leave the map, and the sector the bridges stand in, which the lane does not cross. */
export const exits = { north: 8, south: 172, west: 245 }
const spanned: [number, number] = [328, 342]
const cell = 6
const fine = 144

type RGB = [number, number, number]
const tint = (tone: number): RGB => [0.93 + 0.07 * tone, 0.93 + 0.06 * tone, 0.9 + 0.1 * (1 - tone)]
const modelOf = (kind: Craft, sailing: boolean): Model | undefined =>
  kind === 'catamaran' ? undefined : kind === 'sloop' ? (sailing ? 'sloop-sail' : 'sloop') : kind === 'racer' ? (sailing ? 'racer-sail' : 'racer') : kind
const sortOf = (kind: Craft): Sort => (kind === 'kayak' ? 'kayak' : kind === 'sloop' || kind === 'racer' || kind === 'dinghy' ? 'sailboat' : 'boat')
const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}
/** From one heading to another the short way round. */
const swing = (from: number, to: number, share: number) => {
  let by = (to - from) % (2 * Math.PI)
  if (by > Math.PI) by -= 2 * Math.PI
  if (by < -Math.PI) by += 2 * Math.PI
  return from + by * share
}

/** The yacht club's race windows on a day, as the owner's brief of 2026-12-20 gives them: minutes of the island's clock. */
export function raceWindow(ms: number): { from: number; to: number; night: boolean } | undefined {
  const wall = wallOf(ms)
  const date = wall.year * 10000 + wall.month * 100 + wall.day
  // Thursday evening fleets in the summer series: in 2026, April 16 to October 8.
  if (wall.weekday === 4 && date >= 20260416 && date <= 20261008) return { from: 18 * 60 + 15, to: 20 * 60, night: false }
  // The Full Moon series: the four dates the brief gives, about the 7 PM first warning.
  if ([20261217, 20270121, 20270218, 20270318].includes(date)) return { from: 18 * 60 + 50, to: 20 * 60 + 40, night: true }
  // An occasional Sunday afternoon fleet: which Sundays is the atlas's own choice, about one in three.
  if (wall.weekday === 0 && threshold(Math.floor(date), 555) < 0.34) return { from: 13 * 60, to: 15 * 60 + 45, night: false }
  return undefined
}

/** The water taxi's hours, as the owner's brief gives them: Monday to Thursday 11:30 AM to 6:30 PM, Friday to Sunday to 9:30 PM. */
export function taxiRuns(ms: number): boolean {
  const wall = wallOf(ms)
  const minutes = wall.hour * 60 + wall.minute
  const late = wall.weekday === 0 || wall.weekday >= 5
  return minutes >= 11 * 60 + 30 && minutes < (late ? 21 : 18) * 60 + 30
}

/**
 * The far shores, as boats need them: how far any point is from them, where a way off the map
 * that runs ashore goes instead, and the line the ships keep to, which the lane keeps clear of.
 */
export type FarWater = { field: ShoreField; exits?: Partial<Record<keyof typeof exits, XZ>>; ships?: XZ[] }
/**
 * How much room the lane leaves, in metres, where the far shores or the ships stand within its
 * offing: at so many metres out from it (the passing boats keep 26 m to either side of it, and a
 * sailing boat's circuit comes back 45 m out), how far from the far shore and from the ships'
 * line (half a liner's beam is 16 m), and the least offing the lane is brought in to. The atlas's
 * own choice.
 */
export const keepOff = {
  at: [
    { out: -26, shore: 22, ships: 32 },
    { out: 0, shore: 55, ships: 60 },
    { out: 26, shore: 35, ships: 44 },
    { out: 45, shore: 22, ships: 32 },
  ],
  least: 45,
}

/**
 * The way under the two bridges, from the open bay to the channel: down the middle of each span, and
 * straight for a boat's length or more before it and after. With it the least room there is on that way
 * between the water and a beam, as wide as a boat is, under every deck that crosses it: the ramp beside
 * the north bridge is lower than the bridge.
 */
export function underBridges({ decks }: Pick<Bridges, 'decks'>, [south, north]: [Bridges['passages'][number], Bridges['passages'][number]]): { line: XZ[]; middle: XZ; room: number } {
  const through = (s: Bridges['passages'][number], before: number, after: number): XZ[] => {
    // The way through is given either way about: from the bay to the channel is north here, where z falls.
    const way = s.through[1] < 0 ? 1 : -1
    return [-before, after].map((d): XZ => [s.at[0] + s.through[0] * way * d, s.at[1] + s.through[1] * way * d])
  }
  const line = [...through(south, 45, 26), ...through(north, 24, 40)]
  let room = Infinity
  for (const s of [south, north])
    for (let d = -24; d <= 24; d++)
      for (const side of [-1.5, 0, 1.5]) {
        const x = s.at[0] + s.through[0] * d - s.through[1] * side,
          z = s.at[1] + s.through[1] * d + s.through[0] * side
        for (const deck of decks) {
          let near = deck.rows[0]
          for (const r of deck.rows) if ((r[1] - x) ** 2 + (r[3] - z) ** 2 < (near[1] - x) ** 2 + (near[3] - z) ** 2) near = r
          const [, cx, , cz, rx, rz, left, , , right, leftY, rightY, depth] = near
          const across = (x - cx) * rx + (z - cz) * rz
          if (!depth || across < left || across > right || Math.abs((x - cx) * rz - (z - cz) * rx) > 1.6) continue
          room = Math.min(room, Math.min(leftY, rightY) - depth - waterLevel)
        }
      }
  return { line, middle: [(line[1][0] + line[2][0]) / 2, (line[1][1] + line[2][1]) / 2], room }
}

/**
 * Everything that moves on the water, as streams. `land` is the shore's outline, `shore` the
 * distance field made from it, and `plan` the harbour the marina draws. `far` is the land beyond
 * the island, when it is drawn: without it the boats are laid out as they were before it was.
 * `bridges` are the measured bridges, whose channel spans small boats go through. It asks for the
 * far shores as well: without either, no boat goes under a bridge.
 */
export function waterLife(land: XZ[][], shore: ShoreField, plan: Harbour, far?: FarWater, bridges?: Pick<Bridges, 'passages' | 'decks'>) {
  /** Metres to the nearest land, the island's or the far shores'. */
  const toLand = far ? (x: number, z: number) => Math.min(shore.toLand(x, z), far.field.toLand(x, z)) : shore.toLand
  // ------------------------------------------------------------------------------------------
  // The chart: a grid of the water near the island, and what stands in it.
  // ------------------------------------------------------------------------------------------
  let west = Infinity,
    east = -Infinity,
    north = Infinity,
    south = -Infinity
  for (const ring of land)
    for (const [x, z] of ring) {
      west = Math.min(west, x)
      east = Math.max(east, x)
      north = Math.min(north, z)
      south = Math.max(south, z)
    }
  const margin = 330
  west -= margin
  north -= margin
  const wide = Math.ceil((east + margin - west) / cell),
    high = Math.ceil((south + margin - north) / cell)
  const col = (x: number) => Math.floor((x - west) / cell),
    row = (z: number) => Math.floor((z - north) / cell)
  const at = (x: number, z: number) => {
    const c = col(x),
      r = row(z)
    return c < 0 || r < 0 || c >= wide || r >= high ? -1 : r * wide + c
  }
  const xOf = (i: number) => west + ((i % wide) + 0.5) * cell,
    zOf = (i: number) => north + (Math.floor(i / wide) + 0.5) * cell
  // 0 open water, 1 a berth with a boat in it, 2 land, shallows or a deck.
  const block = new Uint8Array(wide * high)
  const clear = new Float32Array(wide * high)
  for (let i = 0; i < block.length; i++) {
    clear[i] = toLand(xOf(i), zOf(i))
    if (clear[i] < 2.5) block[i] = 2
  }
  const inRing = (x: number, z: number, ring: XZ[]) => {
    let hit = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, az] = ring[i],
        [bx, bz] = ring[j]
      if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) hit = !hit
    }
    return hit
  }
  const toRing = (x: number, z: number, ring: XZ[]) => {
    let least = Infinity
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, az] = ring[j],
        [bx, bz] = ring[i]
      const l2 = (bx - ax) ** 2 + (bz - az) ** 2
      const t = l2 ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2)) : 0
      least = Math.min(least, Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t))
    }
    return least
  }
  for (const deck of plan.decks) {
    const xs = deck.ring.map((p) => p[0]),
      zs = deck.ring.map((p) => p[1])
    for (let r = row(Math.min(...zs) - 4); r <= row(Math.max(...zs) + 4); r++)
      for (let c = col(Math.min(...xs) - 4); c <= col(Math.max(...xs) + 4); c++) {
        if (c < 0 || r < 0 || c >= wide || r >= high) continue
        const i = r * wide + c
        if (block[i] < 2 && (inRing(xOf(i), zOf(i), deck.ring) || toRing(xOf(i), zOf(i), deck.ring) < 3.2)) block[i] = 2
      }
  }
  const afloat = (b: Boat) => !b.ashore
  plan.boats.forEach((b) => {
    if (!afloat(b)) return
    const reach = Math.max(2.5, b.length * 0.5)
    for (let r = row(b.z - reach); r <= row(b.z + reach); r++)
      for (let c = col(b.x - reach); c <= col(b.x + reach); c++) {
        if (c < 0 || r < 0 || c >= wide || r >= high) continue
        const i = r * wide + c
        if (!block[i] && Math.hypot(xOf(i) - b.x, zOf(i) - b.z) <= reach) block[i] = 1
      }
  })

  // ------------------------------------------------------------------------------------------
  // The lane round the island.
  // ------------------------------------------------------------------------------------------
  const bearing = (k: number) => (k * 360) / fine
  const way = (degrees: number): XZ => [Math.sin((degrees * Math.PI) / 180), -Math.cos((degrees * Math.PI) / 180)]
  const reachOf = (degrees: number) => offing.open - (offing.open - offing.channel) * smooth(-10, 10, degrees) * (1 - smooth(60, 85, degrees))
  /** Where a ray from the middle first comes within `off` metres of the island, from far out. */
  const radiusAt = (k: number, off: number) => {
    const [dx, dz] = way(bearing(k))
    let r = 2700
    while (r > 0 && shore.toLand(middle[0] + dx * r, middle[1] + dz * r) > off) r -= cell
    return r + cell
  }
  const settled = (offs: number[]) => {
    let rs = offs.map((off, k) => radiusAt(k, off))
    for (let pass = 0; pass < 3; pass++) rs = rs.map((r, k) => (rs[(k + fine - 1) % fine] + 2 * r + rs[(k + 1) % fine]) / 4)
    return rs
  }
  const offs = Array.from({ length: fine }, (_, k) => reachOf(bearing(k)))
  let radii = settled(offs)
  /** The points of the lane with no room even at its least offing: a sailing boat's circuit turns short of them. */
  const cramped = new Uint8Array(fine)
  if (far) {
    // Where the far shores or the ships' line stand within the offing, as down Seddon Channel and
    // along the port, the lane is brought nearer the island there, a few metres at a time, until it
    // leaves them room; elsewhere it is where it was before they were drawn.
    const ships = far.ships ?? []
    const toShips = (x: number, z: number) => {
      let least = Infinity
      for (let i = 1; i < ships.length; i++) {
        const [ax, az] = ships[i - 1],
          [bx, bz] = ships[i]
        const l2 = (bx - ax) ** 2 + (bz - az) ** 2
        const t = l2 ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2)) : 0
        least = Math.min(least, Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t))
      }
      return least
    }
    // How far out along each ray the ships' line is crossed: the lane stays on the island's side of it.
    const crossing = Array.from({ length: fine }, (_, k) => {
      const [dx, dz] = way(bearing(k))
      let first = Infinity
      for (let i = 1; i < ships.length; i++) {
        const [ax, az] = ships[i - 1],
          [bx, bz] = ships[i]
        const ex = bx - ax,
          ez = bz - az
        const det = dx * -ez + ex * dz
        if (Math.abs(det) < 1e-9) continue
        const ox = ax - middle[0],
          oz = az - middle[1]
        const t = (ox * -ez + ex * oz) / det,
          u = (dx * oz - dz * ox) / det
        if (t > 0 && u >= 0 && u <= 1) first = Math.min(first, t)
      }
      return first
    })
    // A point of the lane has room where it, the points out to either side of it, and the ways
    // half across to its neighbours' do.
    const roomy = (k: number) => {
      const point = (i: number, out: number): XZ => {
        const j = (i + fine) % fine
        const [dx, dz] = way(bearing(j))
        return [middle[0] + dx * (radii[j] + out), middle[1] + dz * (radii[j] + out)]
      }
      if (radii[k] + 45 + 32 >= crossing[k]) return false
      return keepOff.at.every(({ out, shore: room, ships: wide }) => {
        const here = point(k, out)
        return [point(k - 1, out), here, point(k + 1, out)].every((p, n) => {
          const q: XZ = n === 1 ? here : [(p[0] + here[0]) / 2, (p[1] + here[1]) / 2]
          return far.field.toLand(q[0], q[1]) >= room && toShips(q[0], q[1]) >= wide
        })
      })
    }
    for (let round = 0; round < 40; round++) {
      let closer = false
      for (let k = 0; k < fine; k++)
        if (!roomy(k) && offs[k] > keepOff.least) {
          offs[k] = Math.max(keepOff.least, offs[k] - 8)
          closer = true
        }
      if (!closer) break
      radii = settled(offs)
    }
    for (let k = 0; k < fine; k++) cramped[k] = roomy(k) ? 0 : 1
  }
  const laneAt = (k: number, out = 0): XZ => {
    const i = ((k % fine) + fine) % fine
    const [dx, dz] = way(bearing(i))
    return [middle[0] + dx * (radii[i] + out), middle[1] + dz * (radii[i] + out)]
  }
  const indexOf = (degrees: number) => Math.round((degrees / 360) * fine) % fine
  const barred = (k: number) => {
    const b = bearing(((k % fine) + fine) % fine)
    return b > spanned[0] && b < spanned[1]
  }
  /** The lane from one of its points to another, the way that does not pass the bridges: the indices in order. */
  const arc = (from: number, to: number): number[] => {
    // A boat that begins beside the bridges leaves them behind her: she never passes under them.
    const beside = barred(from)
    const walk = (step: number) => {
      if (beside && step > 0 !== bearing(((from % fine) + fine) % fine) >= (spanned[0] + spanned[1]) / 2) return undefined
      const out: number[] = []
      let clear = !beside
      for (let k = ((from % fine) + fine) % fine; ; k = (k + step + fine) % fine) {
        if (!barred(k)) clear = true
        else if (clear) return undefined
        out.push(k)
        if (k === to) return out
        if (out.length > fine) return undefined
      }
    }
    const a = walk(1),
      b = walk(-1)
    return !a ? (b ?? [from]) : !b ? a : a.length <= b.length ? a : b
  }

  // ------------------------------------------------------------------------------------------
  // The way from every stretch of water to the lane: a flood inward from it.
  // ------------------------------------------------------------------------------------------
  const cost = new Float32Array(wide * high).fill(Infinity)
  {
    const heap: number[] = []
    const keys = cost
    const push = (i: number) => {
      heap.push(i)
      let n = heap.length - 1
      while (n > 0) {
        const up = (n - 1) >> 1
        if (keys[heap[up]] <= keys[heap[n]]) break
        ;[heap[up], heap[n]] = [heap[n], heap[up]]
        n = up
      }
    }
    const pop = () => {
      const top = heap[0]
      const last = heap.pop()!
      if (heap.length) {
        heap[0] = last
        let n = 0
        for (;;) {
          const l = n * 2 + 1,
            r = l + 1
          let least = n
          if (l < heap.length && keys[heap[l]] < keys[heap[least]]) least = l
          if (r < heap.length && keys[heap[r]] < keys[heap[least]]) least = r
          if (least === n) break
          ;[heap[least], heap[n]] = [heap[n], heap[least]]
          n = least
        }
      }
      return top
    }
    for (let k = 0; k < fine; k++) {
      // The lane drawn onto the grid, a cell at a time.
      const a = laneAt(k),
        b = laneAt(k + 1)
      const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (cell / 2))
      for (let s = 0; s <= steps; s++) {
        const i = at(a[0] + ((b[0] - a[0]) * s) / steps, a[1] + ((b[1] - a[1]) * s) / steps)
        if (i >= 0 && !block[i] && cost[i] !== 0) {
          cost[i] = 0
          push(i)
        }
      }
    }
    const done = new Uint8Array(wide * high)
    while (heap.length) {
      const i = pop()
      if (done[i]) continue
      done[i] = 1
      const c = i % wide,
        r = Math.floor(i / wide)
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue
          const nc = c + dc,
            nr = r + dr
          if (nc < 0 || nr < 0 || nc >= wide || nr >= high) continue
          const j = nr * wide + nc
          if (block[j] || done[j]) continue
          // A boat keeps to the middle of a fairway: water close under a wall counts for more.
          const next = cost[i] + Math.hypot(dr, dc) * cell * (clear[j] < 9 ? 2 : clear[j] < 20 ? 1.2 : 1)
          if (next < cost[j]) {
            cost[j] = next
            push(j)
          }
        }
    }
  }
  /** The way from a cell of open water out to the lane, and the point of the lane it meets. */
  const outward = (start: number): { line: XZ[]; lane: number } | undefined => {
    if (start < 0 || !Number.isFinite(cost[start])) return undefined
    const line: XZ[] = []
    let i = start
    for (let guard = 0; guard < 4000 && cost[i] > 0; guard++) {
      line.push([xOf(i), zOf(i)])
      const c = i % wide,
        r = Math.floor(i / wide)
      let best = i
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          const nc = c + dc,
            nr = r + dr
          if (nc < 0 || nr < 0 || nc >= wide || nr >= high) continue
          const j = nr * wide + nc
          if (cost[j] < cost[best]) best = j
        }
      if (best === i) return undefined
      i = best
    }
    const end: XZ = [xOf(i), zOf(i)]
    let lane = 0,
      least = Infinity
    for (let k = 0; k < fine; k++) {
      const p = laneAt(k)
      const d = Math.hypot(p[0] - end[0], p[1] - end[1])
      if (d < least) {
        least = d
        lane = k
      }
    }
    return { line, lane }
  }
  /** A line with the points that add nothing taken out: none is left more than `slack` metres off. */
  const thin = (line: XZ[], slack: number): XZ[] => {
    if (line.length < 3) return line
    const keep = new Uint8Array(line.length)
    keep[0] = keep[line.length - 1] = 1
    const split = (a: number, b: number) => {
      let far = -1,
        most = slack
      const [ax, az] = line[a],
        [bx, bz] = line[b]
      const l = Math.hypot(bx - ax, bz - az) || 1
      for (let i = a + 1; i < b; i++) {
        const d = Math.abs((line[i][0] - ax) * (bz - az) - (line[i][1] - az) * (bx - ax)) / l
        if (d > most) {
          most = d
          far = i
        }
      }
      if (far < 0) return
      keep[far] = 1
      split(a, far)
      split(far, b)
    }
    split(0, line.length - 1)
    return line.filter((_, i) => keep[i])
  }

  /** How a boat gets from where she lies out to the lane: clear of her berth first, then by the chart. */
  const leaving = (b: Boat): { line: XZ[]; lane: number } | undefined => {
    const open = (x: number, z: number) => {
      const i = at(x, z)
      return i >= 0 && !block[i] && Number.isFinite(cost[i]) ? i : -1
    }
    if (b.ashore) {
      // Launched from the sand or a dolly: she is first seen at the nearest open water.
      let best = -1,
        least = 90
      for (let r = row(b.z - 90); r <= row(b.z + 90); r++)
        for (let c = col(b.x - 90); c <= col(b.x + 90); c++) {
          if (c < 0 || r < 0 || c >= wide || r >= high) continue
          const i = r * wide + c
          const d = Math.hypot(xOf(i) - b.x, zOf(i) - b.z)
          if (!block[i] && clear[i] > 9 && Number.isFinite(cost[i]) && d < least) {
            least = d
            best = i
          }
        }
      const found = outward(best)
      return found && { line: found.line, lane: found.lane }
    }
    // Out of a berth along her own length, bow first or stern first, whichever way is open: never across a deck
    // or the land. The chart is too coarse for a slip, so the way out of one is tried against the decks themselves.
    const close = plan.decks.filter((d) => d.ring.some((p) => Math.hypot(p[0] - b.x, p[1] - b.z) < 70))
    const solid = (x: number, z: number) => toLand(x, z) < 1.5 || close.some((d) => inRing(x, z, d.ring) || toRing(x, z, d.ring) < 0.8)
    const ax = Math.cos(b.turn),
      az = -Math.sin(b.turn)
    let best: { i: number; d: number } | undefined
    for (const [dx, dz] of [[ax, az], [-ax, -az], [az, -ax], [-az, ax]] as XZ[]) {
      for (let d = 2; d <= 60; d += 2) {
        if (solid(b.x + dx * d, b.z + dz * d)) break
        const i = d >= Math.max(6, b.length * 0.6) ? open(b.x + dx * d, b.z + dz * d) : -1
        if (i >= 0) {
          if (!best || d < best.d - 6) best = { i, d }
          break
        }
      }
      if (best && best.d < 16) break
    }
    if (!best) return undefined
    const found = outward(best.i)
    return found && { line: [[b.x, b.z], ...found.line], lane: found.lane }
  }

  // ------------------------------------------------------------------------------------------
  // Passages: a line of points as a track, slow near the land and at a boat's own speed beyond.
  // ------------------------------------------------------------------------------------------
  const passage = (points: XZ[], speed: number, how: { from?: number; to?: number; round?: number; slow?: (x: number, z: number) => boolean } = {}) => {
    const line = dense(fillet(points, how.round ?? 14, 3), 12)
    const caps = new Float32Array(line.length)
    for (let i = 0; i < line.length; i++) caps[i] = toLand(line[i][0], line[i][1]) < 45 || how.slow?.(line[i][0], line[i][1]) ? Math.min(speed, idle) : speed
    return trackOf(pathOf(line, waterLevel), { cruise: speed, caps, from: how.from, to: how.to, gain: 0.45, brake: 0.6, grip: 0.9, least: 0.3 })
  }
  const gates = { north: indexOf(exits.north), south: indexOf(exits.south), west: indexOf(exits.west) }
  /** The way through the chart from one point of open water to another, keeping to the middle of the fairway: undefined where none leads. */
  const route = (from: XZ, to: XZ): XZ[] | undefined => {
    const start = at(from[0], from[1]),
      goal = at(to[0], to[1])
    if (start < 0 || goal < 0 || block[start] || block[goal]) return undefined
    const cost2 = new Float32Array(wide * high).fill(Infinity),
      back = new Int32Array(wide * high).fill(-1)
    const heap: number[] = [start]
    cost2[start] = 0
    const up = (n: number) => {
      while (n > 0) {
        const p = (n - 1) >> 1
        if (cost2[heap[p]] <= cost2[heap[n]]) break
        ;[heap[p], heap[n]] = [heap[n], heap[p]]
        n = p
      }
    }
    const down = () => {
      let n = 0
      for (;;) {
        const l = n * 2 + 1,
          r = l + 1
        let least = n
        if (l < heap.length && cost2[heap[l]] < cost2[heap[least]]) least = l
        if (r < heap.length && cost2[heap[r]] < cost2[heap[least]]) least = r
        if (least === n) return
        ;[heap[least], heap[n]] = [heap[n], heap[least]]
        n = least
      }
    }
    const done = new Uint8Array(wide * high)
    while (heap.length) {
      const i = heap[0]
      const last = heap.pop()!
      if (heap.length) {
        heap[0] = last
        down()
      }
      if (done[i]) continue
      done[i] = 1
      if (i === goal) break
      const c = i % wide,
        r = Math.floor(i / wide)
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue
          const nc = c + dc,
            nr = r + dr
          if (nc < 0 || nr < 0 || nc >= wide || nr >= high) continue
          const j = nr * wide + nc
          if (block[j] || done[j]) continue
          const next = cost2[i] + Math.hypot(dr, dc) * cell * (clear[j] < 15 ? 3 : clear[j] < 35 ? 1.4 : 1)
          if (next < cost2[j]) {
            cost2[j] = next
            back[j] = i
            heap.push(j)
            up(heap.length - 1)
          }
        }
    }
    if (!done[goal]) return undefined
    const line: XZ[] = []
    for (let i = goal; i >= 0; i = back[i]) line.push([xOf(i), zOf(i)])
    return thin(line.reverse(), 6)
  }
  /** The nearest open water to a point that is at least `clear` metres from any land, within `within` metres of it. */
  const afloatNear = (p: XZ, least: number, within = 260): XZ | undefined => {
    let best: XZ | undefined,
      near = Infinity
    for (let r = row(p[1] - within); r <= row(p[1] + within); r++)
      for (let c = col(p[0] - within); c <= col(p[0] + within); c++) {
        if (c < 0 || r < 0 || c >= wide || r >= high) continue
        const i = r * wide + c
        const d = Math.hypot(xOf(i) - p[0], zOf(i) - p[1])
        if (!block[i] && clear[i] >= least && d < near) {
          near = d
          best = [xOf(i), zOf(i)]
        }
      }
    return best
  }
  /**
   * Where boats leave the map from a gate: straight out from the lane, as before the far shores were
   * drawn; where that would run ashore, up the water to the gate's exit, or as far out as is clear.
   */
  const gateLines = new Map<number, XZ[]>()
  const gateLine = (k: number): XZ[] => {
    let line = gateLines.get(k)
    if (line) return line.slice()
    line = [laneAt(k, 140), laneAt(k, 290), laneAt(k, 430)]
    if (far && line.some(([x, z]) => far.field.toLand(x, z) < 40)) {
      const name = (Object.keys(gates) as (keyof typeof gates)[]).find((g) => gates[g] === k)
      const exit = name && far.exits?.[name]
      const way = exit && route(laneAt(k), exit)
      if (way && way.length >= 2) line = way.slice(1)
      else {
        const out: XZ[] = []
        for (let d = 30; d <= 430; d += 30) {
          const p = laneAt(k, d)
          if (far.field.toLand(p[0], p[1]) < 40) break
          out.push(p)
        }
        line = out.length ? out : [laneAt(k, 15)]
      }
    }
    gateLines.set(k, line)
    // A copy: those who take it reverse it.
    return line.slice()
  }

  type Voyage = {
    boat: Boat
    index: number
    /** Out to sea and home again; for a boat that stays in sight, out to the lane, round a circuit of it, and home. */
    out: Track
    home: Track
    circuit?: Track
    /** Metres from her berth at which she is in open water: where a sail is set and the far view may enlarge her. */
    port: number
    model: Model
    sailing?: Model
  }
  const voyages = new Map<number, Voyage | null>()
  const voyageOf = (index: number): Voyage | null => {
    let v = voyages.get(index)
    if (v !== undefined) return v
    v = null
    const b = plan.boats[index]
    const model = modelOf(b.kind, b.kind === 'dinghy')
    const way = b.ashore === 'trailer' || !model ? undefined : leaving(b)
    if (way && model) {
      const inner = thin(way.line, 3.5)
      const port = inner.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - inner[i - 1][0], p[1] - inner[i - 1][1]) : 0), 0)
      const speed = knots[b.kind]
      // Sailing boats, kayaks and dinghies stay in sight, on a circuit of the lane; the rest go out by the nearest way off the map.
      const stays = b.kind === 'kayak' || b.kind === 'dinghy' || ((b.kind === 'sloop' || b.kind === 'racer') && threshold(index, 61) < 0.6)
      const sailing = b.kind === 'sloop' || b.kind === 'racer' ? modelOf(b.kind, true) : undefined
      if (stays) {
        // A circuit: along the lane one way, and back a little farther off.
        const far = b.kind === 'kayak' ? 3 + Math.floor(threshold(index, 62) * 3) : 7 + Math.floor(threshold(index, 62) * 9)
        const turn = threshold(index, 63) < 0.5 ? 1 : -1
        let reach = 0
        const open = (k: number) => !barred(k) && !cramped[((k % fine) + fine) % fine]
        while (reach < far && open(way.lane + turn * (reach + 1))) reach++
        if (reach >= 2 && !cramped[((way.lane % fine) + fine) % fine]) {
          const there = Array.from({ length: reach + 1 }, (_, k) => laneAt(way.lane + turn * k)),
            back = Array.from({ length: reach + 1 }, (_, k) => laneAt(way.lane + turn * (reach - k), b.kind === 'kayak' ? 22 : 45))
          const loop = [...there, ...back, there[0]]
          v = {
            boat: b,
            index,
            out: passage([...inner, there[0]], speed, { from: 0 }),
            home: passage([there[0], ...inner.slice().reverse()], speed, { to: 0 }),
            circuit: passage(loop, speed, { round: 30 }),
            port,
            model,
            sailing,
          }
        }
      } else {
        const bearingAt = bearing(way.lane)
        // East of the island, north or south by the channel; elsewhere south or west into the bay.
        const eastward = bearingAt >= spanned[1] || bearingAt < 150
        const gate = eastward ? (threshold(index, 64) < 0.35 ? gates.north : gates.south) : threshold(index, 64) < 0.6 ? gates.south : gates.west
        const along2 = arc(way.lane, gate).map((k) => laneAt(k))
        const line = [...inner, ...along2, ...gateLine(gate)]
        v = { boat: b, index, out: passage(line, speed, { from: 0 }), home: passage(line.slice().reverse(), speed, { to: 0 }), port, model, sailing }
      }
    }
    voyages.set(index, v)
    return v
  }

  const P = pose()
  const put = (out: Census, model: Model, sort: Sort, id: number, track: Track, seconds: number, size: number, tone: RGB): Seen | undefined => {
    const seen = out.next()
    if (!seen) return undefined
    const d = along(track, seconds)
    place(track.path, d, P, 8)
    seen.model = model
    seen.sort = sort
    seen.id = id
    seen.x = P.x
    seen.y = waterLevel
    seen.z = P.z
    seen.turn = P.turn
    seen.size = size
    seen.r = tone[0]
    seen.g = tone[1]
    seen.b = tone[2]
    seen.floor = waterLevel + 0.02
    seen.speed = seconds <= 0 || seconds >= track.duration ? 0 : speedAt(track, seconds)
    seen.lights = 3
    return seen
  }
  const heel = (seen: Seen, id: number) => {
    if (seen.model === 'sloop-sail' || seen.model === 'racer-sail' || seen.model === 'dinghy') seen.roll = (threshold(id, 71) < 0.5 ? 1 : -1) * (0.1 + 0.08 * threshold(id, 72))
    else if (seen.speed > 4) seen.pitch = 0.04
  }

  const streams: Stream[] = []
  // ------------------------------------------------------------------------------------------
  // Boats from the berths.
  // ------------------------------------------------------------------------------------------
  const settle = 8 * SECOND
  streams.push({
    name: 'boats from their berths',
    each(sim, out) {
      for (let index = 0; index < plan.boats.length; index++) {
        const trip = boatTrip(index, sim)
        if (!trip || sim < trip.leave + settle / 2 || sim > trip.back - settle / 2) continue
        const v = voyageOf(index)
        if (!v) continue
        const b = v.boat
        const size = b.length / craft[b.kind].long
        const tone = tint(b.tone)
        const begin = trip.leave + settle,
          end = trip.back - settle
        const whole = (end - begin) / 1000
        // In her berth for the moment the marina's own boat is gone and she has not yet moved: there, and then under way.
        const there = Math.min(smooth(trip.leave + settle / 2, begin, sim), 1 - smooth(end, trip.back - settle / 2, sim))
        let track = v.out,
          seconds = (sim - begin) / 1000,
          fromBerth: number,
          fade = there
        if (v.circuit) {
          const laps = Math.max(1, Math.floor((whole - v.out.duration - v.home.duration) / v.circuit.duration))
          const pace = (v.out.duration + laps * v.circuit.duration + v.home.duration) / Math.max(1, whole)
          const t = Math.max(0, seconds) * pace
          if (t < v.out.duration) seconds = t
          else if (t < v.out.duration + laps * v.circuit.duration) {
            track = v.circuit
            seconds = (t - v.out.duration) % v.circuit.duration
          } else {
            track = v.home
            seconds = t - v.out.duration - laps * v.circuit.duration
          }
          fromBerth = track === v.out ? along(track, seconds) : track === v.home ? track.path.length - along(track, seconds) : Infinity
        } else {
          if (whole < v.out.duration + v.home.duration + 30) continue
          if (seconds > v.out.duration) {
            track = v.home
            seconds = v.home.duration - (end - sim) / 1000
            if (seconds < 0) continue
            // Out past the edge of the map and back in from it: she goes and comes over the last stretch.
            fade = Math.min(fade, smooth(0, 14, seconds))
            fromBerth = track.path.length - along(track, seconds)
          } else {
            fade = Math.min(fade, 1 - smooth(v.out.duration - 14, v.out.duration, seconds))
            fromBerth = along(track, seconds)
          }
        }
        const open = fromBerth > v.port
        const seen = put(out, open && v.sailing ? v.sailing : v.model, sortOf(b.kind), 4e6 + index, track, seconds, size, tone)
        if (!seen) return
        seen.fade = fade
        // Out of her berth as she lay, and round to her course over the next boat's length or two.
        if (!b.ashore && fromBerth < b.length + 20) seen.turn = swing(b.turn, seen.turn, smooth(b.length * 0.7, b.length + 20, fromBerth))
        seen.grow = smooth(v.port * 0.6, v.port + 120, fromBerth)
        if (open) heel(seen, index)
      }
    },
  })

  // ------------------------------------------------------------------------------------------
  // Boats passing: up and down the channel east of the island, and round its southern end.
  // ------------------------------------------------------------------------------------------
  const through: { from: number; to: number; weight: number }[] = [
    { from: gates.north, to: gates.south, weight: 3 },
    { from: gates.south, to: gates.north, weight: 3 },
    { from: gates.south, to: gates.west, weight: 1 },
    { from: gates.west, to: gates.south, weight: 1 },
  ]
  const callers: { kind: Craft; weight: number }[] = [
    { kind: 'runabout', weight: 4 },
    { kind: 'skiff', weight: 2 },
    { kind: 'cruiser', weight: 2 },
    { kind: 'sloop', weight: 2 },
  ]
  const lanes = new Map<string, Track>()
  type Pass = Trip & { track: Track; kind: Craft; id: number; tone: RGB; size: number }
  const passing = timetable<Pass>(passEvery, 0, 40 * MINUTE, (n, at0) => {
    if (threshold(n, 80) >= passingLevel(at0)) return undefined
    const r = through[Math.max(0, weighted(through.map((t) => t.weight), threshold(n, 81)))]
    const kind = callers[Math.max(0, weighted(callers.map((c) => c.weight), threshold(n, 82)))].kind
    const side = Math.floor(threshold(n, 83) * 3)
    const key = `${r.from}>${r.to}:${kind}:${side}`
    let track = lanes.get(key)
    if (!track) {
      const off = (side - 1) * 26
      const line = [...gateLine(r.from).reverse(), ...arc(r.from, r.to).map((k) => laneAt(k, off)), ...gateLine(r.to)]
      lanes.set(key, (track = passage(line, knots[kind], { round: 40 })))
    }
    const [short, long] = [craft[kind].long * 0.8, craft[kind].long * 1.15]
    return { from: at0, to: at0 + track.duration * 1000, track, kind, id: 5e6 + n, tone: tint(threshold(n, 84)), size: (short + (long - short) * threshold(n, 85)) / craft[kind].long }
  })
  streams.push({
    name: 'boats passing',
    each: (sim, out) =>
      passing.each(sim, (trip) => {
        const seen = put(out, modelOf(trip.kind, true)!, sortOf(trip.kind), trip.id, trip.track, (sim - trip.from) / 1000, trip.size, trip.tone)
        if (!seen) return
        seen.fade = ends(trip, sim, 14000, 14000)
        heel(seen, trip.id)
      }),
  })

  // ------------------------------------------------------------------------------------------
  // The water taxi, off the northern tip, in its hours.
  // ------------------------------------------------------------------------------------------
  const tip = Math.min(...land.flatMap((ring) => ring.map((p) => p[1])))
  let crossing: XZ[] = [
    [-230, tip - 150],
    [10, tip - 175],
    [300, tip - 150],
    [640, tip - 40],
    [900, tip + 60],
  ]
  if (far && crossing.some(([x, z]) => toLand(x, z) < 25)) {
    // The far shores are drawn, and the old line crosses them: from off the tip, by the water to the north gate's exit.
    const from = afloatNear(crossing[0], 30),
      exit = far.exits?.north
    const way = from && exit && route(from, exit)
    if (way && way.length >= 2) crossing = way
  }
  const ferry = [passage(crossing, 5, { round: 60 }), passage(crossing.slice().reverse(), 5, { round: 60 })]
  type Run = Trip & { way: number; id: number }
  const taxi = timetable<Run>(15 * MINUTE, 0, 10 * MINUTE, (n, at0) => (taxiRuns(at0) && threshold(n, 90) < 0.85 ? { from: at0, to: at0 + ferry[n & 1].duration * 1000, way: n & 1, id: 6e6 + n } : undefined))
  streams.push({
    name: 'the water taxi',
    each: (sim, out) =>
      taxi.each(sim, (trip) => {
        const seen = put(out, 'cruiser', 'water-taxi', trip.id, ferry[trip.way], (sim - trip.from) / 1000, 1.25, [1, 0.8, 0.22])
        if (seen) seen.fade = ends(trip, sim, 12000, 12000)
      }),
  })

  // ------------------------------------------------------------------------------------------
  // Small motor boats under the two bridges, between the open bay and the channel off the northern tip.
  // ------------------------------------------------------------------------------------------
  const spans = far && bridges ? (['bridge-south', 'bridge-north'].map((id) => bridges.passages.find((p) => p.id === id)).filter((p) => p) as Bridges['passages']) : []
  const passes = spans.length === 2 ? underBridges(bridges!, spans as [Bridges['passages'][number], Bridges['passages'][number]]) : undefined
  /** How near the bridges a boat is, for the far view: drawn larger than she is she would stand up through the deck. */
  const clearOf = (x: number, z: number) => {
    let least = Infinity
    for (const p of passes!.line) least = Math.min(least, (p[0] - x) ** 2 + (p[1] - z) ** 2)
    return smooth(50, 150, Math.sqrt(least))
  }
  if (passes) {
    const [bay, channel] = [indexOf(327.5), indexOf(342.5)]
    const fits = callers.filter((c) => tall[c.kind] !== undefined && tall[c.kind]! * 0.8 + headroom <= passes.room)
    // Out in the channel the way divides: to where boats leave the map in the north, by the line the water taxi keeps, or round the island's tip and down its eastern side.
    const north = far?.exits?.north && crossing.length > 2 ? crossing : undefined
    const ways = new Map<string, { track: Track; middle: number }>()
    const wayOf = (kind: Craft, gate: number, round: boolean, back: boolean) => {
      const key = `${kind}:${gate}:${round}:${back}`
      let way = ways.get(key)
      if (way) return way
      // Those who meet keep right, half way between the lines of the other boats that pass, which lie 26 m apart.
      const side = back ? 13 : -13
      const inward = [...offset(gateLine(gate).reverse(), -side), ...arc(gate, bay).map((k) => laneAt(k, side))]
      const onward = round || !north ? [...arc(channel, gates.south).map((k) => laneAt(k, side)), ...offset(gateLine(gates.south), -side)] : [channel, channel + 1, channel + 2].map((k) => laneAt(k, side)).concat(offset(north, back ? -10 : 10).slice(1))
      const line = [...inward, ...passes.line, ...onward]
      const track = passage(back ? line.reverse() : line, knots[kind], { round: 40, slow: (x, z) => clearOf(x, z) <= 0 })
      way = { track, middle: when(track, nearest(track.path, passes.middle[0], passes.middle[1]).d) * SECOND }
      ways.set(key, way)
      return way
    }
    // A place's time is when its boat is half way between the two bridges: at that pace a boat has left the
    // spans long before the next one comes to them, whichever way it is bound, and no two are ever between the piers.
    const boats = timetable<Pass>(underEvery, 30 * MINUTE, 30 * MINUTE, (n, at0) => {
      if (!fits.length || threshold(n, 110) >= passingLevel(at0)) return undefined
      const kind = fits[Math.max(0, weighted(fits.map((c) => c.weight), threshold(n, 111)))].kind
      const { track, middle } = wayOf(kind, threshold(n, 112) < 0.6 ? gates.west : gates.south, threshold(n, 113) < 0.4, threshold(n, 114) < 0.5)
      const most = Math.min(1.15, (passes.room - headroom) / tall[kind]!)
      return { from: at0 - middle, to: at0 - middle + track.duration * 1000, track, kind, id: 17e6 + n, tone: tint(threshold(n, 115)), size: 0.8 + (most - 0.8) * threshold(n, 116) }
    })
    streams.push({
      name: 'boats under the bridges',
      each: (sim, out) =>
        boats.each(sim, (trip) => {
          const seen = put(out, modelOf(trip.kind, true)!, sortOf(trip.kind), trip.id, trip.track, (sim - trip.from) / 1000, trip.size, trip.tone)
          if (!seen) return
          seen.fade = ends(trip, sim, 14000, 14000)
          seen.grow = clearOf(seen.x, seen.z)
          heel(seen, trip.id)
        }),
    })
  }

  // ------------------------------------------------------------------------------------------
  // Boats at anchor off the beach toward sunset.
  // ------------------------------------------------------------------------------------------
  const anchorage = Array.from({ length: 9 }, (_, i) => {
    const k = indexOf(151 + (i * 20) / 8)
    const kind: Craft = (['cruiser', 'runabout', 'sloop', 'runabout', 'skiff', 'cruiser', 'runabout', 'sloop', 'skiff'] as const)[i]
    const [x, z] = laneAt(k, -70 + (i % 3) * 28 - 14)
    return { x, z, kind, turn: 2.6 + 0.5 * (threshold(i, 95) - 0.5), size: 0.85 + 0.3 * threshold(i, 96), tone: tint(threshold(i, 97)) }
  })
  streams.push({
    name: 'boats at anchor',
    each(sim, out) {
      anchorage.forEach((a, i) => {
        const there = presence(7000 + i, 'anchored', sim)
        if (there <= 0) return
        const seen = out.next()
        if (!seen) return
        seen.model = modelOf(a.kind, false)!
        seen.sort = 'anchored'
        seen.id = 7e6 + i
        seen.x = a.x
        seen.y = waterLevel
        seen.z = a.z
        seen.turn = a.turn
        seen.size = a.size
        seen.r = a.tone[0]
        seen.g = a.tone[1]
        seen.b = a.tone[2]
        seen.fade = there
        seen.floor = waterLevel + 0.02
        seen.lights = 3
      })
    },
  })

  // ------------------------------------------------------------------------------------------
  // The race fleet, in the club's windows only.
  // ------------------------------------------------------------------------------------------
  // The course is laid in the open bay south-west of the island's southern shore: a mark off the
  // Seaplane Basin's mouth and one upwind of it, wherever that is taken to be. Illustrative.
  const markA = laneAt(indexOf(187), 130)
  const markB: XZ = [markA[0] + Math.sin((race.bearing * Math.PI) / 180) * race.long, markA[1] - Math.cos((race.bearing * Math.PI) / 180) * race.long]
  const course = [0, 1, 2].map((variant) => {
    // Up to the far mark tack on tack, and straight back down.
    const ux = markB[0] - markA[0],
      uz = markB[1] - markA[1]
    const l = Math.hypot(ux, uz)
    const nx = -uz / l,
      nz = ux / l
    const tacks = 4 + variant
    const beat: XZ[] = Array.from({ length: tacks + 1 }, (_, k) => {
      const f = k / tacks
      const off = k === 0 || k === tacks ? 0 : (k % 2 ? 1 : -1) * (70 + 25 * variant)
      return [markA[0] + ux * f + nx * off, markA[1] + uz * f + nz * off] as XZ
    })
    const round: XZ[] = [[markB[0] - nx * 40 + (ux / l) * 30, markB[1] - nz * 40 + (uz / l) * 30], [markA[0] + ux * 0.5 - nx * (50 + 20 * variant), markA[1] + uz * 0.5 - nz * (50 + 20 * variant)], [markA[0] - nx * 35 - (ux / l) * 30, markA[1] - nz * 35 - (uz / l) * 30], markA]
    return passage([...beat, ...round], 3.1 + 0.25 * variant, { round: 16 })
  })
  const fleet = Array.from({ length: 11 }, (_, i) => ({ model: (i % 4 === 3 ? 'sloop-sail' : 'racer-sail') as Model, variant: i % 3, lag: i * 21 + 40 * threshold(i, 98), tone: tint(threshold(i, 99)), size: 0.9 + 0.2 * threshold(i, 100) }))
  streams.push({
    name: 'the race fleet',
    each(sim, out) {
      const window = raceWindow(sim)
      if (!window) return
      const wall = wallOf(sim)
      const minutes = wall.hour * 60 + wall.minute + wall.second / 60 + (((sim % 1000) + 1000) % 1000) / 60000
      if (minutes < window.from || minutes >= window.to) return
      const since = (minutes - window.from) * 60
      const left = (window.to - minutes) * 60
      fleet.forEach((f, i) => {
        const track = course[f.variant]
        const sailed = since - f.lag
        if (sailed < 0) return
        const seen = put(out, f.model, 'sailboat', 8e6 + i, track, sailed % track.duration, f.size, f.tone)
        if (!seen) return
        seen.fade = Math.min(smooth(0, 25, sailed), smooth(0, 60, left - i * 4))
        heel(seen, 8e6 + i)
      })
    },
  })

  return {
    streams,
    /** For tests and for the notes: the lane, the voyage of a berth, the water taxi's line and the chart's answers. */
    lane: Array.from({ length: fine }, (_, k) => laneAt(k)),
    /** The lane's points with no room for a circuit to come back farther out, once the far shores are drawn. */
    cramped: Array.from(cramped.entries()).filter(([, c]) => c).map(([k]) => k),
    voyageOf,
    crossing,
    course: [markA, markB],
    /** The way under the bridges and the room there, for tests: undefined where no boat takes it. */
    under: passes,
    /** The lines the race fleet sails, for tests. */
    beats: course,
    anchorage,
    blocked: (x: number, z: number) => {
      const i = at(x, z)
      return i < 0 ? 0 : block[i]
    },
    /** How far a stretch of water is from the lane by the way a boat would go, in metres: Infinity where no way leads. */
    toLane: (x: number, z: number) => {
      const i = at(x, z)
      return i < 0 ? Infinity : cost[i]
    },
  }
}
export type WaterLife = ReturnType<typeof waterLife>
