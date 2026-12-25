// How the things that move on the streets keep out of one another's way.
//
// Every trip is worked out ahead, and laid down on a map of who is where at each second. The next one is
// laid over it: where the two would touch, the later one goes a little slower beforehand, or waits at
// the curb, or sets out a moment sooner or later, or takes another way, and if none of that helps it
// is not made. That is done when the site is built (planner.ts), once for a round of nineteen minutes after which
// it begins again from the start: the map of who is where is closed like the face of a clock, and
// a trip that is under way at the end of the round is there at the beginning of it.
//
// Pure: no clock, no drawing. A second here is a second of the round.
import { going, ride, type Track } from '../paths'

/** What a mover takes up, in meters along the way it faces and across it, and how it is trailed by others like it, so many seconds apart. */
export type Body = { front: number; back: number; half: number; /** 0 a car or a cart, 1 a bicycle, 2 someone on foot. */ kind: 0 | 1 | 2; train?: { n: number; gap: number } }

/** Where a track is at every half second of it: found once for each track, so that laying a trip down costs little. */
type Table = { n: number; at: Float32Array }
const tables = new WeakMap<Track, Table>()
const half = 0.5
const P = going()
function tableOf(track: Track): Table {
  let t = tables.get(track)
  if (!t) {
    const n = Math.ceil(track.duration / half) + 1
    const at = new Float32Array(n * 5)
    P.i = 0
    for (let i = 0; i < n; i++) {
      ride(track, Math.min(track.duration, i * half), P, 2)
      at[i * 5] = P.x
      at[i * 5 + 1] = P.z
      at[i * 5 + 2] = Math.cos(P.turn)
      at[i * 5 + 3] = -Math.sin(P.turn)
      at[i * 5 + 4] = P.y
    }
    tables.set(track, (t = { n, at }))
  }
  return t
}

/**
 * A trip along a track, with its own time on it: `when` and `gone` are pairs of a second of the clock and a
 * second of the track, in rising order, and between two of them the one runs evenly with the other. Two that
 * share a second of the track are a wait.
 */
export type Move<Who> = { who: Who; track: Track; body: Body; when: number[]; gone: number[]; /** Seconds of the track before which its time is fixed, or, for one that has to be on time at the end, after which it is. */ held: number; late: boolean; /** Seconds it stands where it began, and where it ended. */ before: number; after: number }

/** The second of its track a trip is at. */
export function goneAt(move: { when: number[]; gone: number[] }, second: number): number {
  const { when, gone } = move
  const n = when.length
  if (second <= when[0]) return gone[0]
  if (second >= when[n - 1]) return gone[n - 1]
  let i = 1
  while (when[i] < second) i++
  const span = when[i] - when[i - 1]
  return span > 0 ? gone[i - 1] + ((gone[i] - gone[i - 1]) * (second - when[i - 1])) / span : gone[i]
}
/** The second of the clock at which a trip reaches a second of its track. */
export function whenAt(move: { when: number[]; gone: number[] }, u: number): number {
  const { when, gone } = move
  const n = gone.length
  if (u <= gone[0]) return when[0] + (u - gone[0])
  if (u >= gone[n - 1]) return when[n - 1] + (u - gone[n - 1])
  let i = 1
  while (gone[i] < u) i++
  const span = gone[i] - gone[i - 1]
  return span > 0 ? when[i - 1] + ((when[i] - when[i - 1]) * (u - gone[i - 1])) / span : when[i]
}

const cell = 12
/** Who is where: for every second, everyone in each square of twelve meters. */
export class Ground {
  private heads = new Int32Array(1 << 12).fill(-1)
  private keys = new Float64Array(1 << 12)
  private mask = (1 << 12) - 1
  private used = 0
  private next = new Int32Array(1 << 12)
  // Middle, way it faces, way it goes in a second, front, back and half its width with what it is, height, and whose it is.
  private rows = new Float32Array((1 << 12) * 10)
  private whose = new Int32Array(1 << 12)
  private n = 0
  /** `round` is how many seconds it is until a second comes again. */
  constructor(private round = 1155) {}
  private slot(key: number) {
    let i = Math.imul((key % 4294967296 | 0) ^ Math.imul(Math.floor(key / 4294967296), 0x9e3779b1), 0x85ebca6b)
    i ^= i >>> 15
    i = Math.imul(i, 0xc2b2ae35)
    i = (i ^ (i >>> 13)) & this.mask
    while (this.heads[i] >= 0 && this.keys[i] !== key) i = (i + 1) & this.mask
    return i
  }
  private grow() {
    const heads = this.heads,
      keys = this.keys
    const size = heads.length * 2
    this.heads = new Int32Array(size).fill(-1)
    this.keys = new Float64Array(size)
    this.mask = size - 1
    for (let i = 0; i < heads.length; i++)
      if (heads[i] >= 0) {
        const s = this.slot(keys[i])
        this.heads[s] = heads[i]
        this.keys[s] = keys[i]
      }
  }
  private at = (second: number) => ((second % this.round) + this.round) % this.round
  private key = (x: number, z: number, second: number) => (this.at(second) * 1024 + Math.floor(x / cell) + 512) * 1024 + Math.floor(z / cell) + 512
  add(second: number, x: number, y: number, z: number, c: number, s: number, vx: number, vz: number, body: Body, who: number) {
    if (this.n >= this.next.length) {
      const next = new Int32Array(this.next.length * 2),
        rows = new Float32Array(this.rows.length * 2),
        whose = new Int32Array(this.whose.length * 2)
      next.set(this.next)
      rows.set(this.rows)
      whose.set(this.whose)
      ;[this.next, this.rows, this.whose] = [next, rows, whose]
    }
    const i = this.n++
    const { rows } = this
    const o = i * 10
    rows[o] = x
    rows[o + 1] = z
    rows[o + 2] = c
    rows[o + 3] = s
    rows[o + 4] = vx
    rows[o + 5] = vz
    rows[o + 6] = body.front
    rows[o + 7] = body.back
    rows[o + 8] = body.half + body.kind * 10
    rows[o + 9] = y
    this.whose[i] = who
    const key = this.key(x, z, second)
    const at = this.slot(key)
    if (this.heads[at] < 0) {
      this.used++
      this.keys[at] = key
      this.next[i] = -1
    } else this.next[i] = this.heads[at]
    this.heads[at] = i
    if (this.used * 2 > this.heads.length) this.grow()
  }
  /** Whether someone who stands somewhere at a second would touch anyone on this ground: who, or -1 for nobody. With `exact` it is asked of that moment alone and of the bodies as they are, with next to no room between them. */
  touches(second: number, x: number, y: number, z: number, c: number, s: number, vx: number, vz: number, body: Body, exact = false): number {
    const now = this.at(second)
    const reach = body.kind === 2 ? 9 : 14
    const i0 = Math.floor((x - reach) / cell),
      i1 = Math.floor((x + reach) / cell),
      j0 = Math.floor((z - reach) / cell),
      j1 = Math.floor((z + reach) / cell)
    const { rows } = this
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const at = this.slot((now * 1024 + i + 512) * 1024 + j + 512)
        for (let k = this.heads[at]; k >= 0; k = this.next[k]) {
          const o = k * 10
          // One of them is on a bridge, and the other under it.
          if (Math.abs(rows[o + 9] - y) > 2.2) continue
          const dx = rows[o] - x,
            dz = rows[o + 1] - z
          const wx = rows[o + 4] - vx,
            wz = rows[o + 5] - vz
          const w2 = wx * wx + wz * wz
          // Where the two are nearest within half a second of now.
          const t = w2 > 0.01 && !exact ? Math.max(-half, Math.min(half, -(dx * wx + dz * wz) / w2)) : 0
          const px = dx + wx * t,
            pz = dz + wz * t
          const kind = Math.floor(rows[o + 8] / 10),
            wide = rows[o + 8] - kind * 10
          // A car keeps a good meter behind whatever is ahead, and more the faster it goes; people pass closer.
          const gap = exact ? (kind === 0 && body.kind === 0 ? 0.1 : 0) : kind === 0 && body.kind === 0 ? 0.22 : kind + body.kind >= 3 ? 0.04 : 0.3
          const slack = exact ? 0 : kind === 0 && body.kind === 0 ? 1.1 : kind === 2 && body.kind === 2 ? 0.05 : 0.5
          const near = wide + body.half + gap
          const far = Math.max(rows[o + 6], rows[o + 7]) + Math.max(body.front, body.back) + near + slack
          if (px * px + pz * pz > far * far) continue
          if (apart2(-body.back + body.half, body.front - body.half + slack, c, s, px, pz, -rows[o + 7] + wide, rows[o + 6] - wide + slack, rows[o + 2], rows[o + 3]) < near * near) return this.whose[k]
        }
      }
    return -1
  }
  get size() {
    return this.n
  }
}
/** The square of the distance between two rods: one through the origin along (c, s) from a to b, the other through (px, pz) along (d, e) from f to g. */
function apart2(a: number, b: number, c: number, s: number, px: number, pz: number, f: number, g: number, d: number, e: number) {
  if (b < a) a = b = (a + b) / 2
  if (g < f) f = g = (f + g) / 2
  // Do they cross?
  const cross = c * e - s * d
  if (Math.abs(cross) > 1e-6) {
    const t = (px * e - pz * d) / cross,
      k = (px * s - pz * c) / cross
    if (t >= a && t <= b && k >= f && k <= g) return 0
  }
  let least = Infinity
  // Otherwise the nearest is at an end of one of them.
  for (let i = 0; i < 2; i++) {
    const t = i ? b : a
    const x = c * t - px,
      z = s * t - pz
    const k = Math.max(f, Math.min(g, x * d + z * e))
    const u = x - d * k,
      v = z - e * k
    least = Math.min(least, u * u + v * v)
    const q = i ? g : f
    const X = px + d * q,
      Z = pz + e * q
    const m = Math.max(a, Math.min(b, X * c + Z * s))
    const U = X - c * m,
      V = Z - s * m
    least = Math.min(least, U * U + V * V)
  }
  return least
}

const here = new Float64Array(5)
/** Where a track has someone at a second of it, and which way he faces. */
function put(table: Table, u: number) {
  const f = Math.max(0, Math.min(table.n - 1.0001, u / half))
  const i = Math.floor(f),
    t = f - i
  const { at } = table
  const o = i * 5,
    q = o + (table.n > 1 ? 5 : 0)
  here[0] = at[o] + (at[q] - at[o]) * t
  here[1] = at[o + 1] + (at[q + 1] - at[o + 1]) * t
  const c = at[o + 2] + (at[q + 2] - at[o + 2]) * t,
    s = at[o + 3] + (at[q + 3] - at[o + 3]) * t
  const l = Math.sqrt(c * c + s * s) || 1
  here[2] = c / l
  here[3] = s / l
  here[4] = at[o + 4] + (at[q + 4] - at[o + 4]) * t
}

/** Lays a trip down on the ground, second by second. */
export function laid<Who>(move: Move<Who>, ground: Ground, who: number) {
  each(move, move.when[0] - move.before, (second, x, y, z, c, s, vx, vz) => (ground.add(second, x, y, z, c, s, vx, vz, move.body, who), true))
}
/** When a trip is over and gone, with everyone who trails behind it. */
export const endOf = (move: { when: number[]; after: number; body: Body }) => move.when[move.when.length - 1] + move.after + (move.body.train ? move.body.train.n * move.body.train.gap : 0)
function each<Who>(move: Move<Who>, from: number, visit: (second: number, x: number, y: number, z: number, c: number, s: number, vx: number, vz: number) => boolean) {
  const table = tableOf(move.track)
  const { when, gone, body } = move
  const n = when.length
  const train = body.train
  const end = when[n - 1] + move.after + (train ? train.n * train.gap : 0)
  for (let k = 0; k <= (train ? train.n : 0); k++) {
    const behind = k * (train?.gap ?? 0)
    let i = 1
    for (let second = Math.ceil(from); second <= end; second++) {
      const now = second - behind
      while (i < n - 1 && when[i] < now) i++
      const span = when[i] - when[i - 1]
      const t = now <= when[i - 1] ? 0 : now >= when[i] ? 1 : span > 0 ? (now - when[i - 1]) / span : 1
      const u = gone[i - 1] + (gone[i] - gone[i - 1]) * t
      const rate = t > 0 && t < 1 ? (gone[i] - gone[i - 1]) / span : 0
      put(table, u)
      const [x, z, c, s, y] = here
      let vx = 0,
        vz = 0
      if (rate > 0) {
        put(table, u + half * rate)
        const [ax, az] = here
        put(table, u - half * rate)
        vx = ax - here[0]
        vz = az - here[1]
      }
      if (!visit(second, x, y, z, c, s, vx, vz)) return
    }
  }
}

/** Whom the last trip that met someone met, and where. */
export const met = { by: -1, x: 0, z: 0 }
/** The first second at which a trip would touch someone, or Infinity. It may be before the round's own beginning. */
export function meets<Who>(move: Move<Who>, ground: Ground, from = move.when[0] - move.before, exact = false): number {
  let hit = Infinity
  each(move, from, (second, x, y, z, c, s, vx, vz) => {
    const by = ground.touches(second, x, y, z, c, s, vx, vz, move.body, exact)
    if (by === -1) return true
    met.by = by
    met.x = x
    met.z = z
    hit = Math.min(hit, second)
    return false
  })
  return hit
}

/** Adds to the time a trip takes: `by` seconds, spread over the seconds of the track from `u0` to `u1`, gently at both ends. What comes after is so much later, or, for a trip that has to be on time, what came before so much sooner. */
function slow<Who>(move: Move<Who>, u0: number, u1: number, by: number) {
  const { when, gone } = move
  const parts = 4
  const points: [number, number][] = []
  for (let k = 0; k <= parts; k++) {
    const t = k / parts
    points.push([u0 + (u1 - u0) * t, by * t * t * (3 - 2 * t)])
  }
  const more = (u: number) => {
    if (u <= u0) return 0
    if (u >= u1) return by
    const f = ((u - u0) / (u1 - u0)) * parts
    const i = Math.min(parts - 1, Math.floor(f))
    return points[i][1] + (points[i + 1][1] - points[i][1]) * (f - i)
  }
  const all: [number, number][] = gone.map((u, i) => [u, when[i]])
  for (const [u] of points) if (!gone.includes(u)) all.push([u, whenAt(move, u)])
  all.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  move.gone = all.map((p) => p[0])
  move.when = all.map((p) => p[1] + more(p[0]) - (move.late ? by : 0))
}
/** Has a trip wait where it is at a second of its track. */
function wait<Who>(move: Move<Who>, u: number, by: number) {
  const { when, gone } = move
  const at = whenAt(move, u)
  let i = 0
  while (i < gone.length && gone[i] <= u) i++
  if (i > 1 && gone[i - 1] === u && gone[i - 2] === u) {
    // It waits there already: it waits longer.
    for (let k = i - 1; k < when.length; k++) when[k] += by
    return
  }
  gone.splice(i, 0, u, u)
  when.splice(i, 0, at, at + by)
  for (let k = i + 2; k < when.length; k++) when[k] += by
}

/**
 * Fits a trip in among those that are on the ground, and says whether that could be done. What goes on wheels slows
 * down beforehand, by a third at the most; someone on foot stops, at the curb if he is about to cross (`curbs` are the
 * seconds of his track at which he would step off one). `most` is the longest it may be put off in all.
 */
export function fit<Who>(move: Move<Who>, ground: Ground, most: number, curbs?: ArrayLike<number>): boolean {
  let spent = 0
  let hit = meets(move, ground)
  for (let round = 0; hit < Infinity; round++) {
    if (round > 24 || spent >= most) return false
    const u = goneAt(move, hit)
    let from: number
    if (curbs) {
      let hold = -1
      for (let i = 0; i < curbs.length; i++) if (curbs[i] <= u && curbs[i] > u - 9) hold = curbs[i]
      // Nobody stops in the middle of a walk for no reason that can be seen.
      if (hold < move.gone[0] + 0.5) return false
      const by = 1.5
      from = whenAt(move, hold) - 1
      wait(move, hold, by)
      spent += by
    } else if (move.late) {
      const u0 = u + 1.5,
        by = Math.min(4, 0.8 + round * 0.3)
      const u1 = u0 + by * 3 + 4
      if (u1 > move.held) return false
      slow(move, u0, u1, by)
      spent += by
      from = move.when[0] - move.before
    } else {
      const by = Math.min(4, 0.8 + round * 0.2)
      const u1 = u - 0.7,
        u0 = Math.max(move.held, u1 - by * 2.6 - 4)
      if (u1 - u0 < by * 1.8) return false
      from = whenAt(move, u0) - 1
      slow(move, u0, u1, by)
      spent += by
    }
    hit = meets(move, ground, from)
  }
  return true
}

/** Leaves out of a trip's time what makes no difference to it: a place between two others at which it is within a twentieth of a second of where they alone would have it. A wait stays. */
export function plainly(when: number[], gone: number[], within = 0.05): { when: number[]; gone: number[] } {
  const keep = [0]
  let from = 0
  for (let to = 2; to < when.length; to++) {
    const straight = (() => {
      const du = gone[to] - gone[from],
        dt = when[to] - when[from]
      for (let i = from + 1; i < to; i++) {
        const t = du > 1e-6 ? when[from] + (dt * (gone[i] - gone[from])) / du : when[from]
        if (Math.abs(t - when[i]) > within) return false
      }
      return true
    })()
    if (!straight) keep.push((from = to - 1))
  }
  keep.push(when.length - 1)
  return { when: keep.map((i) => when[i]), gone: keep.map((i) => gone[i]) }
}
