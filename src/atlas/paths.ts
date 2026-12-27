// Paths for things that move on the map: a line of points in scene metres (x east, z south, y up),
// where a thing is at a distance along it and which way it faces there, and a track, which is a
// path with a speed at every point, so that a place on it is a function of seconds and nothing is
// ever stepped from one frame to the next.
//
// Pure: no clock, no three.js, no allocation in `place()` or `along()`. A mover asks "where am I
// at this many seconds" and gets the same answer every time it asks.

export type XZ = [x: number, z: number]

export type Path = {
  /** How many points. */
  n: number
  x: Float32Array
  y: Float32Array
  z: Float32Array
  /** Metres along the path at each point, measured on the ground. */
  s: Float32Array
  /** The way the path runs at each point: the mean of the two segments that meet there, as a unit vector. */
  tx: Float32Array
  tz: Float32Array
  length: number
}

/** Where something stands and how it is turned. */
export type Pose = {
  x: number
  y: number
  z: number
  /** Radians about the vertical, as the boats are turned: 0 faces east, a quarter turn faces north. */
  turn: number
  /** Metres climbed for each metre along: 0 on the level. */
  slope: number
}
export const pose = (): Pose => ({ x: 0, y: 0, z: 0, turn: 0, slope: 0 })

/** The side of a direction a right-hand lane is on: north-bound, east. */
export const rightOf = (dx: number, dz: number): XZ => [-dz, dx]

// (Math.sqrt() and not Math.hypot(), here and below: hypot guards against numbers no map holds, and takes several times as long.)
const root = (dx: number, dz: number) => Math.sqrt(dx * dx + dz * dz)
const lengthOf = (a: XZ, b: XZ) => root(b[0] - a[0], b[1] - a[1])

/** A line with the points that repeat the one before taken out. */
export function tidy(points: XZ[], least = 0.05): XZ[] {
  const out: XZ[] = []
  for (const p of points) if (!out.length || lengthOf(out[out.length - 1], p) > least) out.push(p)
  return out
}

/**
 * A line moved sideways by `by` metres: to the right of the way it runs for a positive number. At
 * a corner the two moved edges are joined where they meet, and a sharp corner is not let run out
 * to a spike.
 */
export function offset(points: XZ[], by: number): XZ[] {
  const line = tidy(points)
  if (line.length < 2 || !by) return line
  const dirs: XZ[] = []
  for (let i = 1; i < line.length; i++) {
    const l = lengthOf(line[i - 1], line[i])
    dirs.push([(line[i][0] - line[i - 1][0]) / l, (line[i][1] - line[i - 1][1]) / l])
  }
  return line.map((p, i) => {
    const a = dirs[Math.max(0, i - 1)],
      b = dirs[Math.min(dirs.length - 1, i)]
    const [ax, az] = rightOf(a[0], a[1]),
      [bx, bz] = rightOf(b[0], b[1])
    let nx = ax + bx,
      nz = az + bz
    const l = Math.hypot(nx, nz)
    if (l < 1e-6) return [p[0] + ax * by, p[1] + az * by] as XZ
    nx /= l
    nz /= l
    // The join is farther out the sharper the corner; it is held to two and a half widths.
    const reach = Math.min(2.5, 1 / Math.max(0.2, nx * ax + nz * az))
    return [p[0] + nx * by * reach, p[1] + nz * by * reach] as XZ
  })
}

/**
 * A line with its corners rounded: each corner sharper than a few degrees is replaced by a curve
 * that leaves the line `radius` metres' worth of turn before it and joins it again as far after,
 * or as much of that as the two edges have room for.
 */
export function fillet(points: XZ[], radius: number, step = 1.5): XZ[] {
  const line = tidy(points)
  if (line.length < 3 || radius <= 0) return line
  const out: XZ[] = [line[0]]
  for (let i = 1; i + 1 < line.length; i++) {
    const [p, q, r] = [line[i - 1], line[i], line[i + 1]]
    const a = lengthOf(p, q),
      b = lengthOf(q, r)
    const [ux, uz] = [(q[0] - p[0]) / a, (q[1] - p[1]) / a],
      [vx, vz] = [(r[0] - q[0]) / b, (r[1] - q[1]) / b]
    const turn = Math.acos(Math.min(1, Math.max(-1, ux * vx + uz * vz)))
    if (turn < 0.12) {
      out.push(q)
      continue
    }
    // How far from the corner the curve begins: what the radius asks, or what the edges allow.
    const back = Math.min(radius * Math.tan(turn / 2), a * 0.45, b * 0.45)
    const from: XZ = [q[0] - ux * back, q[1] - uz * back],
      to: XZ = [q[0] + vx * back, q[1] + vz * back]
    const steps = Math.max(2, Math.ceil((back * 2) / step))
    for (let k = 0; k <= steps; k++) {
      const t = k / steps
      const m = 1 - t
      out.push([m * m * from[0] + 2 * m * t * q[0] + t * t * to[0], m * m * from[1] + 2 * m * t * q[1] + t * t * to[1]])
    }
  }
  out.push(line[line.length - 1])
  return tidy(out)
}

/** A line with no stretch between points longer than `most` metres. */
export function dense(points: XZ[], most: number): XZ[] {
  const line = tidy(points)
  const out: XZ[] = line.length ? [line[0]] : []
  for (let i = 1; i < line.length; i++) {
    const l = lengthOf(line[i - 1], line[i])
    const parts = Math.max(1, Math.ceil(l / most))
    for (let k = 1; k <= parts; k++) out.push([line[i - 1][0] + ((line[i][0] - line[i - 1][0]) * k) / parts, line[i - 1][1] + ((line[i][1] - line[i - 1][1]) * k) / parts])
  }
  return out
}

/** The same path walked the other way. */
export function turned({ n, x, y, z }: Path): Path {
  const from = Array.from({ length: n }, (_, i) => n - 1 - i)
  return pathOf(from.map((i): XZ => [x[i], z[i]]), from.map((i) => y[i]))
}
/** A path through points on the ground, at one height or at a height for each point. */
export function pathOf(points: XZ[], heights: number | ArrayLike<number> = 0): Path {
  const line = typeof heights === 'number' ? tidy(points) : points
  const n = line.length
  const x = new Float32Array(n),
    y = new Float32Array(n),
    z = new Float32Array(n),
    s = new Float32Array(n),
    tx = new Float32Array(n),
    tz = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    x[i] = line[i][0]
    z[i] = line[i][1]
    y[i] = typeof heights === 'number' ? heights : heights[i]
    if (i) s[i] = s[i - 1] + root(x[i] - x[i - 1], z[i] - z[i - 1])
  }
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1),
      b = Math.min(n - 1, i + 1)
    // The mean of the two unit directions that meet here; at an end, the one there is.
    let dx = 0,
      dz = 0
    if (i > 0) {
      const l = s[i] - s[a] || 1
      dx += (x[i] - x[a]) / l
      dz += (z[i] - z[a]) / l
    }
    if (i < n - 1) {
      const l = s[b] - s[i] || 1
      dx += (x[b] - x[i]) / l
      dz += (z[b] - z[i]) / l
    }
    const l = root(dx, dz) || 1
    tx[i] = dx / l
    tz[i] = dz / l
  }
  return { n, x, y, z, s, tx, tz, length: n ? s[n - 1] : 0 }
}

/** The segment of a rising list that holds a value: the index of its first point. */
function segment(list: Float32Array, n: number, value: number) {
  let lo = 0,
    hi = n - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (list[mid] <= value) lo = mid
    else hi = mid
  }
  return lo
}

/**
 * Where a thing `d` metres along a path stands, and which way it faces: written into `out`, so a
 * frame makes nothing. It faces the way its stretch of the path runs, and within `ease` metres of
 * a corner it turns from one stretch's heading to the next, so nothing snaps round a bend.
 */
export function place(path: Path, d: number, out: Pose, ease = 3): Pose {
  const { n, x, y, z, s } = path
  if (n < 2) {
    out.x = n ? x[0] : 0
    out.y = n ? y[0] : 0
    out.z = n ? z[0] : 0
    out.turn = 0
    out.slope = 0
    return out
  }
  const at = d <= 0 ? 0 : d >= path.length ? path.length : d
  return stood(path, segment(s, n, at), at, out, ease)
}

/** The same, on a segment that is known. */
function stood(path: Path, i: number, at: number, out: Pose, ease: number): Pose {
  const { n, x, y, z, s, tx, tz } = path
  const long = s[i + 1] - s[i] || 1e-6
  const f = (at - s[i]) / long
  out.x = x[i] + (x[i + 1] - x[i]) * f
  out.y = y[i] + (y[i + 1] - y[i]) * f
  out.z = z[i] + (z[i + 1] - z[i]) * f
  const slope = (y[i + 1] - y[i]) / long
  out.slope = slope
  let hx = (x[i + 1] - x[i]) / long,
    hz = (z[i + 1] - z[i]) / long
  const zone = Math.min(ease, long / 2)
  if (zone > 0) {
    const since = at - s[i],
      left = s[i + 1] - at
    if (since < zone) {
      const w = since / zone
      hx = tx[i] + (hx - tx[i]) * w
      hz = tz[i] + (hz - tz[i]) * w
      // The slope is eased from stretch to stretch in the same way: at a point it is the mean of the two that meet there.
      if (i > 0) out.slope += ((y[i] - y[i - 1]) / (s[i] - s[i - 1] || 1e-6) - slope) * 0.5 * (1 - w)
    } else if (left < zone) {
      const w = left / zone
      hx = tx[i + 1] + (hx - tx[i + 1]) * w
      hz = tz[i + 1] + (hz - tz[i + 1]) * w
      if (i + 2 < n) out.slope += ((y[i + 2] - y[i + 1]) / (s[i + 2] - s[i + 1] || 1e-6) - slope) * 0.5 * (1 - w)
    }
  }
  out.turn = Math.atan2(-hz, hx)
  return out
}

/** The point of a path nearest to a place: how far along it is, and how far off. */
export function nearest(path: Path, px: number, pz: number): { d: number; off: number } {
  let best = Infinity,
    d = 0
  for (let i = 0; i + 1 < path.n; i++) {
    const ax = path.x[i],
      az = path.z[i]
    const bx = path.x[i + 1] - ax,
      bz = path.z[i + 1] - az
    const l2 = bx * bx + bz * bz
    const t = l2 ? Math.min(1, Math.max(0, ((px - ax) * bx + (pz - az) * bz) / l2)) : 0
    const off = Math.hypot(px - ax - bx * t, pz - az - bz * t)
    if (off < best) {
      best = off
      d = path.s[i] + Math.sqrt(l2) * t
    }
  }
  return { d, off: best }
}

export type Track = {
  path: Path
  /** Seconds from the start at each point of the path. */
  t: Float32Array
  /** Metres a second at each point. */
  v: Float32Array
  duration: number
}

export type Pace = {
  /** The speed held where nothing asks for less, in metres a second. */
  cruise: number
  /** A lower speed at some points: one for each point of the path. */
  caps?: ArrayLike<number>
  /** Speed at the first and last points. Left out, the thing is already moving, or keeps moving. */
  from?: number
  to?: number
  /** How quickly it gathers speed and sheds it, in metres a second each second. */
  gain?: number
  brake?: number
  /** How hard it will corner, in metres a second each second sideways: what slows it for a bend. */
  grip?: number
  /** The least speed it is ever given, so that a stop takes a finite time. */
  least?: number
  /** How far to either side of a point to look for how tight the bend is, in meters: left out, to the next points of the path. For a path whose points lie closer together in some places than in others. */
  base?: number
}

/**
 * A track: a path with a speed at every point. A thing slows for a bend by how tight the bend
 * is, never gains or sheds speed faster than `gain` and `brake`, and starts and ends at the
 * speeds given. Between two points the speed changes evenly, so the time taken and the place at
 * any second are exact.
 */
export function trackOf(path: Path, pace: Pace): Track {
  const { n, x, z, s } = path
  const { cruise, caps, gain = 1.3, brake = 1.7, grip = 1.5, least = 0.4, base = 0 } = pace
  const v = new Float32Array(n),
    t = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    let most = Math.min(cruise, caps ? caps[i] : Infinity)
    if (i > 0 && i < n - 1) {
      // The radius of the circle through this point and its two neighbors, or the two so far off.
      let p = i - 1,
        q = i + 1
      while (p > 0 && s[i] - s[p] < base) p--
      while (q < n - 1 && s[q] - s[i] < base) q++
      const ax = x[i] - x[p],
        az = z[i] - z[p],
        bx = x[q] - x[i],
        bz = z[q] - z[i]
      const a = root(ax, az),
        b = root(bx, bz),
        c = root(ax + bx, az + bz)
      const cross = Math.abs(ax * bz - az * bx)
      if (cross > 1e-9) most = Math.min(most, Math.sqrt((grip * a * b * c) / (2 * cross)))
    }
    v[i] = Math.max(least, most)
  }
  if (pace.from !== undefined) v[0] = Math.max(least, Math.min(v[0], pace.from))
  if (pace.to !== undefined) v[n - 1] = Math.max(least, Math.min(v[n - 1], pace.to))
  for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] * v[i - 1] + 2 * gain * (s[i] - s[i - 1])))
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * brake * (s[i + 1] - s[i])))
  for (let i = 1; i < n; i++) t[i] = t[i - 1] + (2 * (s[i] - s[i - 1])) / (v[i] + v[i - 1])
  return { path, t, v, duration: n ? t[n - 1] : 0 }
}

/** How far along its path a thing on a track is after so many seconds: held at the ends. */
export function along(track: Track, seconds: number): number {
  const { path, t, v } = track
  if (seconds <= 0 || path.n < 2) return 0
  if (seconds >= track.duration) return path.length
  const i = segment(t, path.n, seconds)
  const span = t[i + 1] - t[i] || 1e-6
  const since = seconds - t[i]
  return path.s[i] + v[i] * since + ((v[i + 1] - v[i]) * since * since) / (2 * span)
}

/** The speed on a track after so many seconds, in metres a second. */
export function speedAt(track: Track, seconds: number): number {
  const { path, t, v } = track
  if (path.n < 2) return 0
  if (seconds <= 0) return v[0]
  if (seconds >= track.duration) return v[path.n - 1]
  const i = segment(t, path.n, seconds)
  return v[i] + ((v[i + 1] - v[i]) * (seconds - t[i])) / (t[i + 1] - t[i] || 1e-6)
}

/** Where a thing on a track is, how it is turned, how far along it has come and how fast it goes, and which stretch of its path it is on. */
export type Going = Pose & { d: number; v: number; i: number }
export const going = (): Going => ({ x: 0, y: 0, z: 0, turn: 0, slope: 0, d: 0, v: 0, i: 0 })

/**
 * `along()`, `speedAt()` and `place()` at once, for what is asked for every mover in every frame: the three
 * look for the same stretch of the path, and here it is looked for once. It begins at the stretch `out.i` holds,
 * and leaves there the one it found: a mover that hands back its own from the last frame is nearly always on it still,
 * or on the next. That saves the search and changes no answer.
 */
export function ride(track: Track, seconds: number, out: Going, ease = 3): Going {
  const { path, t, v } = track
  const { n, s } = path
  if (seconds <= 0 || seconds >= track.duration || n < 2) {
    out.d = seconds <= 0 || n < 2 ? 0 : path.length
    out.v = n < 2 ? 0 : v[seconds <= 0 ? 0 : n - 1]
    return place(path, out.d, out, ease) as Going
  }
  let i = out.i
  if (!(i >= 0 && i < n - 1 && t[i] <= seconds && seconds < t[i + 1])) i = i >= 0 && i < n - 2 && t[i + 1] <= seconds && seconds < t[i + 2] ? i + 1 : segment(t, n, seconds)
  out.i = i
  const span = t[i + 1] - t[i] || 1e-6
  const since = seconds - t[i]
  const gained = ((v[i + 1] - v[i]) * since) / span
  out.v = v[i] + gained
  out.d = Math.min(s[i + 1], s[i] + v[i] * since + (gained * since) / 2)
  return stood(path, i, out.d, out, ease) as Going
}

/** How many seconds after the start a thing on a track is `d` meters along it: `along()` the other way round. */
export function when(track: Track, d: number): number {
  const { path, t, v } = track
  const { n, s } = path
  if (d <= 0 || n < 2) return 0
  if (d >= path.length) return track.duration
  const i = segment(s, n, d)
  const far = d - s[i],
    span = t[i + 1] - t[i] || 1e-6
  const gain = (v[i + 1] - v[i]) / span
  return t[i] + (Math.abs(gain) < 1e-6 ? far / v[i] : (Math.sqrt(Math.max(0, v[i] * v[i] + 2 * gain * far)) - v[i]) / gain)
}
