// People in places: who plays on the courts and the fields, swims, sits at a table of the Village,
// throws a ball for a dog, fishes from the seawall or rakes a lawn.
//
// WHERE they are is data (data/scene/people-places.json): each spot was read off the aerial, off
// the measured courts and fields, or off the chairs, benches and docks of the models. WHO is there,
// WHAT they do and WHEN is the atlas's own choice: the numbers follow the hour and the day of the
// week (day-rhythm.ts, 'People in places'), and nobody is anyone. Nobody in a photograph was drawn.
//
// Everything is a pure function of the movers' time and a seed, as all of map life is (schedule.ts).
// Someone who stays where he is keeps up one act. Whoever moves about follows a script: a list of
// cues, each an act with a place it begins at and one it ends at, worked out for one point of a
// rally, one pitch or one round of a playground, and kept until the next. A ball flies between the
// very hands and rackets that send and take it, for its script is made from the same cues.
//
// They are drawn by the instances everyone else is (batch.ts) in a batch of their own, asked for
// only when the view is near enough to make out a person, and only for what is in the view.
import * as T from 'three'
import { wallOf } from '../clock'
import { active, activity, threshold, type Kind } from '../day-rhythm'
import { sunAt } from '../sky'
import { batches, shaped, soft, within, type Form, type Pane } from './batch'
import { bound, bridge, closet, dogBridges, dogPoses, forms, headAt, hubOf, meets, poses, reaches, wearing, type OutfitName } from './bodies'
import { coatOf, dogColors, dogForm, dogShade, dogStride } from './companions'
import { bodyShade, childHead, strides, type V } from './figure'
import { bag, beachChair, bucket, cooler, parasol, towel } from './models'
import data from '../../../data/scene/people-places.json'
import type { Crowd, Look } from './index'

type LonLat = [number, number]
type Told = { source: string; date: string; confidence: 'measured' | 'interpreted' | 'estimated' }
/** One place where one person may be. `high` is the ground, the deck or the seat's floor under him, `seat` how high he sits over it. */
export type Spot = Told & { id: string; place: string; do: string; at: LonLat; faces: number; high: number; seat?: number; /** Who sits at one table. */ party?: string; /** True under a roof or a tree: no sun falls on him, and he casts no shadow. */ covered?: true; /** The level of the water he stands or swims in. */ water?: number; /** True where lamps reach. */ lamps?: true }
/** A court, a field, a playground, a run: marks on the ground by name, and how high it lies. */
export type Ground = Told & { id: string; kind: 'tennis' | 'hoop' | 'field' | 'playground' | 'lane' | 'dogs' | 'service'; high: number; faces?: number; marks: Record<string, LonLat>; ways?: LonLat[]; /** Of a playground, how high each place of its round lies over it; of a field, how high its mound is; of a way between tables, the bearing one is faced along, or 0 where he only passes. */ heights?: number[]; /** Of a field, how far out its outfielders stand, as a share of the ordinary: less where another field begins. */ deep?: number; children?: true; lamps?: true; covered?: true }
/** Light that lies on the ground of an evening, along a bearing. */
export type Glow = Told & { id: string; place: string; at: LonLat; faces: number; high: number; long: number; across: number; tone: [number, number, number] }
export type PeoplePlaces = { period: string; built: string; note: string; sources: Record<string, { title: string; date: string; rights: string }>; spots: Spot[]; glows?: Glow[]; grounds: Ground[] }

const SECOND = 1000,
  MINUTE = 60 * SECOND
/** From how many pixels a meter they are drawn: a person is then eight pixels tall. */
export const nearFrom = 4.5
/** How many of them are drawn in full at once. */
const most = 36
/** The most of them a frame holds. */
export const room = 340

const X = (lon: number) => (lon + 82.458) * 98432.57,
  Z = (lat: number) => (27.922 - lat) * 110818.18
/** The turn of someone who faces a compass bearing: 0 is east, a quarter turn north. */
const turnTo = (bearing: number) => Math.PI / 2 - (bearing * Math.PI) / 180
const turnOf = (dx: number, dz: number) => Math.atan2(-dz, dx)
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const eased = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
const seedOf = (id: string) => {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return (h >>> 0) % 9000011
}
/** Someone's height over 1.76 m, and how stout he is. */
const tall = (seed: number) => 0.93 + 0.13 * threshold(seed, 31),
  stout = (seed: number) => threshold(seed, 32) * 1.3 - 0.5

// ---------------------------------------------------------------------------------------------
// What a frame is given.
// ---------------------------------------------------------------------------------------------

export type Shade = 'stand' | 'sit' | 'lie' | 'none'
/** Everything about one of them at an instant. */
export type Someone = { act: string; phase: number; look: number; x: number; y: number; z: number; turn: number; size: number; girth: number; child: boolean; fade: number; floor: number; shade: Shade; /** Out in the open, where he may be drawn a little larger from afar. */ free: boolean; /** The level of the water he is in, or NaN on dry ground. */ water: number }
/** What someone has with him: laid under him or set down beside him. */
export const belongings = ['towel', 'bag', 'cooler', 'parasol', 'chair', 'bucket'] as const
export type Belonging = (typeof belongings)[number]
/** What takes them: a frame's batch, or a test's list. */
export type Taker = {
  person(p: Someone): void
  dog(act: string, phase: number, x: number, y: number, z: number, turn: number, size: number, coat: number, fade: number, floor: number): void
  ball(kind: 0 | 1 | 2, x: number, y: number, z: number, fade: number, floor: number): void
  /** What they have with them, for whoever wants to know: a color of its own, and the height its shadow falls on, or NaN in the shade. */
  thing?(kind: Belonging, x: number, y: number, z: number, turn: number, size: number, color: Tone, fade: number, floor: number): void
  /** A warm lamp over a table after dark, so many meters across on the floor. */
  light?(x: number, y: number, z: number, wide: number, fade: number): void
  /** Light on the ground after dark, so long the way it is turned and so many meters across. */
  glow?(x: number, y: number, z: number, turn: number, long: number, across: number, tone: Tone, fade: number): void
}
type Tone = readonly [r: number, g: number, b: number]
const one: Someone = { act: 'stand', phase: 0, look: 0, x: 0, y: 0, z: 0, turn: 0, size: 1, girth: 0, child: false, fade: 1, floor: 0, shade: 'stand', free: true, water: NaN }

// ---------------------------------------------------------------------------------------------
// Scripts.
// ---------------------------------------------------------------------------------------------

/** A place, or the nearest to it that is so far from everyone who stands there. */
function clear(x: number, z: number, people: [number, number][], far: number): [number, number] {
  for (const [ax, az] of people) {
    const d = Math.hypot(x - ax, z - az)
    if (d >= far) continue
    const k = d > 0.01 ? far / d : 0
    ;[x, z] = k ? [ax + (x - ax) * k, az + (z - az) * k] : [ax + far, az]
  }
  return [x, z]
}

type Cue = { t0: number; t1: number; act: string; p0: number; p1: number; x0: number; z0: number; y0: number; x1: number; z1: number; y1: number; a0: number; a1: number; /** Seconds it takes to turn from the one way to the other. */ about: number; soft: boolean; /** The way a curve leaves and arrives, where it is one. */ bend?: [number, number, number, number] }
const trot = (e: number) => {
  // Off gently, on at one speed, and to rest: a tenth of the time each.
  const k = 0.12
  const v = 1 / (1 - k)
  return e < k ? (v * e * e) / (2 * k) : e > 1 - k ? 1 - (v * (1 - e) * (1 - e)) / (2 * k) : v * (e - k / 2)
}
const near = (a: number, b: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a))
/** What one person does from the start of a round to its end, each thing leading on to the next. */
class Script {
  cues: Cue[] = []
  constructor(
    public x: number,
    public z: number,
    public turn: number,
    public hub = 'stand',
    public y = 0,
    public t = 0,
    readonly size = 1,
    /** On four legs, whose stances are others. */
    readonly dog = false,
  ) {}
  private push(act: string, secs: number, p0: number, p1: number, to: { x?: number; z?: number; y?: number; turn?: number; about?: number; soft?: boolean; bend?: Cue['bend'] } = {}) {
    const { x = this.x, z = this.z, y = this.y } = to
    const a1 = near(this.turn, to.turn ?? this.turn)
    this.cues.push({ t0: this.t, t1: this.t + secs, act, p0, p1, x0: this.x, z0: this.z, y0: this.y, x1: x, z1: z, y1: y, a0: this.turn, a1, about: to.about ?? Math.min(secs, 0.35), soft: to.soft ?? false, bend: to.bend })
    this.t += secs
    Object.assign(this, { x, z, y, turn: a1 })
  }
  /** Goes over to the stance an act begins in, and may turn meanwhile. */
  over(act: string, turn?: number) {
    const hub = this.dog ? act : hubOf(act)
    const one = this.dog ? undefined : bridge(this.hub, hub)
    for (const way of this.dog ? dogBridges(this.hub, hub) : one ? [one] : []) {
      // To turn right round takes half a second.
      const secs = Math.max(this.dog ? 0.24 : 0.3, turn === undefined ? 0 : Math.abs(near(this.turn, turn) - this.turn) / 6.5)
      this.push(way.act, secs, way.back ? 0.5 : 0, way.back ? 1 : 0.5, { turn, about: secs })
    }
    this.hub = hub
    return this
  }
  /** Does something once, or so many times over. */
  do(act: string, secs: number, rounds = 1, turn?: number) {
    this.over(act, turn)
    this.push(act, secs, 0, rounds, { turn })
    return this
  }
  /** Keeps something up until a time, in whole rounds of about so long. */
  until(time: number, act: string, about = 1.4, turn?: number) {
    this.over(act, turn)
    const left = time - this.t
    if (left > 0.02) this.push(act, left, 0, Math.max(1, Math.round(left / about)), { turn })
    return this
  }
  /** Goes to a place on foot, facing the way he goes, or, sideways or where a way is given, that one. */
  go(x: number, z: number, how: { act?: string; speed?: number; y?: number; by?: number; stride?: number; turn?: number } = {}) {
    const { act = 'walk', speed = 1.35, y = this.y } = how
    const long = Math.hypot(x - this.x, z - this.z)
    if (long < 0.12) return this
    const side = act === 'shuffle' || act === 'dribble'
    const turn = how.turn ?? (side ? undefined : turnOf(x - this.x, z - this.z))
    this.over(act, turn)
    const stride = how.stride ?? (act === 'shuffle' ? 0.95 : act === 'dribble' ? 0.8 : (strides[act] ?? 1.34)) * this.size
    const secs = how.by ? Math.max(0.25, how.by - this.t) : long / speed
    this.push(act, secs, 0, Math.max(1, Math.round(long / stride)), { x, z, y, turn, soft: true })
    return this
  }
  /**
   * Runs by way of places and comes to rest at the last, as a dog does: it gets up to speed, leans into
   * its turns no tighter than it can, slows for them, and goes round whoever stands in its way. The line
   * is worked out step by step and kept as short curves, along which it goes without a jolt.
   */
  round(way: [number, number][], act: string, speed: number, stride: number, around: [number, number][] = []) {
    // No place on the way lies at anyone's feet.
    const points = way.map(([x, z]) => clear(x, z, around, 1.05))
    const [x, z] = points[0]
    if (Math.hypot(x - this.x, z - this.z) < 0.3 && points.length === 1) return this
    this.over(act, turnOf(x - this.x, z - this.z))
    const step = 0.16
    const line: { x: number; z: number; turn: number; v: number; gone: number }[] = []
    let [px, pz, turn, v, gone, next] = [this.x, this.z, this.turn, speed * 0.3, 0, 0]
    line.push({ x: px, z: pz, turn, v, gone })
    for (let k = 0; k < 400; k++) {
      const [tx, tz] = points[next]
      const last = next === points.length - 1
      const off = Math.hypot(tx - px, tz - pz)
      if (last && off < 0.55) break
      if (!last && off < 1.1) {
        next++
        continue
      }
      let way = turnOf(tx - px, tz - pz)
      for (const [ax, az] of around) {
        const [dx, dz] = [ax - px, az - pz]
        const d = Math.hypot(dx, dz)
        // Only round who is near, and nearer than the place it is going to.
        if (d > 3.2 || d > off + 0.4) continue
        const beside = Math.atan2(Math.sin(way - turnOf(dx, dz)), Math.cos(way - turnOf(dx, dz)))
        const need = Math.asin(Math.min(1, 0.95 / Math.max(0.96, d)))
        if (Math.abs(beside) < need) way += (beside < 0 ? -1 : 1) * (need - Math.abs(beside))
      }
      const by = Math.atan2(Math.sin(way - turn), Math.cos(way - turn))
      const want = speed * clamp(last ? off / 2.2 : 1, 0.28, 1) * clamp(1.25 - Math.abs(by) * 0.55, 0.4, 1)
      v += clamp(want - v, -7 * step, 5 * step)
      turn += clamp(by, -3.4 * step, 3.4 * step)
      px += Math.cos(turn) * v * step
      pz -= Math.sin(turn) * v * step
      ;[px, pz] = clear(px, pz, around, 0.7)
      gone += v * step
      line.push({ x: px, z: pz, turn, v, gone })
    }
    // The last bit, to the very place, at the walk it has come down to.
    const [ex, ez] = points[points.length - 1]
    const rest = Math.hypot(ex - px, ez - pz)
    const secs = Math.max(0.2, rest / Math.max(0.6, v * 0.6))
    line.push({ x: ex, z: ez, turn: rest > 0.1 ? near(turn, turnOf(ex - px, ez - pz)) : turn, v: 0.3, gone: gone + rest })
    // In whole rounds of the legs, so that it stops as it began.
    const total = gone + rest
    const rounds = Math.max(1, Math.round(total / stride)) / total
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i], line[i + 1]]
      const long = i + 2 < line.length ? step : secs
      this.push(act, long, a.gone * rounds, b.gone * rounds, { x: b.x, z: b.z, turn: b.turn, about: long, bend: [Math.cos(a.turn) * a.v * long, -Math.sin(a.turn) * a.v * long, Math.cos(b.turn) * b.v * long, -Math.sin(b.turn) * b.v * long] })
    }
    return this
  }
}
/** Where a script has someone at a time of its round. */
function follow(cues: Cue[], t: number, out: Someone) {
  let i = 0
  while (i + 1 < cues.length && cues[i].t1 <= t) i++
  const c = cues[i]
  if (!c) return
  const u = clamp((t - c.t0) / (c.t1 - c.t0), 0, 1)
  const e = c.soft ? trot(u) : u
  out.act = c.act
  out.phase = Math.min(c.p0 + (c.p1 - c.p0) * e, c.p1 === 0.5 || c.p1 % 1 ? c.p1 : c.p1 - 1e-4)
  out.y = c.y0 + (c.y1 - c.y0) * e
  if (c.bend) {
    const [mx, mz, nx, nz] = c.bend
    const [e2, e3] = [e * e, e * e * e]
    out.x = c.x0 * (2 * e3 - 3 * e2 + 1) + mx * (e3 - 2 * e2 + e) + c.x1 * (3 * e2 - 2 * e3) + nx * (e3 - e2)
    out.z = c.z0 * (2 * e3 - 3 * e2 + 1) + mz * (e3 - 2 * e2 + e) + c.z1 * (3 * e2 - 2 * e3) + nz * (e3 - e2)
    out.turn = c.a0 + (c.a1 - c.a0) * e
    return
  }
  out.x = c.x0 + (c.x1 - c.x0) * e
  out.z = c.z0 + (c.z1 - c.z0) * e
  out.turn = c.a0 + (c.a1 - c.a0) * eased((t - c.t0) / Math.max(0.01, c.about))
}

/** The flight of a ball from one place to another: under its own weight, or straight, as in a hand. */
type Flight = { t0: number; t1: number; a: V; b: V; g: number }
const flight = (list: Flight[], t: number, out: V) => {
  for (const f of list)
    if (t >= f.t0 && t < f.t1) {
      const long = f.t1 - f.t0,
        s = (t - f.t0) / long
      out[0] = f.a[0] + (f.b[0] - f.a[0]) * s
      out[1] = f.a[1] + (f.b[1] - f.a[1]) * s + 0.5 * f.g * long * long * s * (1 - s)
      out[2] = f.a[2] + (f.b[2] - f.a[2]) * s
      return true
    }
  return false
}
const G = 9.81
/** Where a place on the body is, for someone who stands somewhere and faces a way. */
const reached = (p: { x: number; z: number; turn: number }, y: number, size: number, [ahead, up, right]: V): V => {
  const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)]
  return [p.x + (ahead * c + right * s) * size, y + up * size, p.z + (-ahead * s + right * c) * size]
}
const lazily = <A>(make: () => A) => {
  let made: A | undefined
  return () => (made ??= make())
}
/** Where the racket, the bat and the hands are when they meet the ball. */
const at = lazily(() => ({
  forehand: reaches('forehand', meets.forehand, 'racket'),
  backhand: reaches('backhand', meets.backhand, 'racket'),
  serve: reaches('serve', meets.serve, 'racket'),
  toss: reaches('serve', meets.serveToss, 'left'),
  pitch: reaches('pitch', meets.pitch, 'right'),
  swing: reaches('swing', meets.swing, 'bat'),
  throw: reaches('throw', meets.throw, 'right'),
  catch: reaches('catch', meets.catch, 'left'),
  scoop: reaches('scoop', meets.scoop, 'left'),
  squat: reaches('squat', 0, 'left'),
  shoot: reaches('shoot', meets.shoot, 'right'),
  pass: reaches('pass', meets.pass, 'right'),
  hold: reaches('pass', 0.25, 'right'),
  low: reaches('toss', meets.toss, 'right'),
}))

// ---------------------------------------------------------------------------------------------
// The rounds: a point of tennis, a pitch, a shot at the hoop, a turn on the slide, a dog's run.
// ---------------------------------------------------------------------------------------------

type Actor = { cues: Cue[]; seed: number; outfit: OutfitName; size: number; child?: boolean; shade?: Shade }
type Hound = { cues: Cue[]; seed: number; size: number }
type Round = { long: number; actors: Actor[]; hounds: Hound[]; balls: { kind: 0 | 1 | 2; path: Flight[] }[] }

/** A ground with its marks in the scene's meters. */
type Laid = { id: string; seed: number; ground: Ground; high: number; mark: Record<string, [number, number]>; ways: [number, number][]; x: number; z: number; reach: number }

const pointLong = 24
/** One point on a tennis court. The server stands at the end the court's bearing comes from. */
function tennis(on: Laid, n: number, session: number): Round {
  const [cx, cz] = on.mark.middle
  const b = ((on.ground.faces ?? 0) * Math.PI) / 180
  const [ax, az] = [Math.sin(b), -Math.cos(b)]
  /** A place on the court: along it from the net, and across it to the right of whoever looks along it. */
  const L = (u: number, v: number): [number, number] => [cx + ax * u - az * v, cz + az * u + ax * v]
  const facing = [turnOf(ax, az), turnOf(-ax, -az)]
  const own = on.seed + session * 131
  const four = threshold(own, 41) < 0.5
  const luck = (k: number, salt: number) => threshold(own * 7 + n * 53 + k * 11, salt)
  const sign = n % 2 ? -1 : 1
  const after = -sign
  const y = on.high
  // Who hits, how far he is from the net and across the court: the server, whoever serves is served to, and at the net their partners.
  const base = (side: 0 | 1, s: number): [number, number] => (side ? [11.9, -3 * s] : [-12.1, 1.1 * s])
  const net = (side: 0 | 1, s: number): [number, number] => (side ? [5.6, 2.3 * s] : [-3.4, -2.4 * s])
  const players = [0, 1].map((side) => {
    const seed = own + side
    const [u, v] = base(side as 0 | 1, sign)
    return { side: side as 0 | 1, seed, size: tall(seed), u, v, script: new Script(...L(u, v), facing[side], 'ready', y, 0, tall(seed)) }
  })
  const hits = 4 + Math.floor(luck(0, 42) * 6)
  const serveAt = 2.2,
    serveLong = 3
  const first = serveAt + serveLong * meets.serve,
    gap = 1.42
  const when = (k: number) => first + (k ? 1.12 + (k - 1) * gap : 0)
  const path: Flight[] = []
  const long = 1.15
  let from: V = [0, 0, 0]
  for (let k = 0; k <= hits; k++) {
    const p = players[k % 2]
    const way = p.side ? -1 : 1
    const s = p.script
    let hand: V
    if (k === 0) {
      s.until(serveAt, 'ready', 1.2)
      const held = reached(s, y, p.size, at().toss)
      hand = reached(s, y, p.size, at().serve)
      s.do('serve', serveLong)
      path.push({ t0: serveAt + serveLong * 0.12, t1: serveAt + serveLong * meets.serveToss, a: reached(s, y, p.size, [at().toss[0], 1.05, at().toss[2]]), b: held, g: 0 }, { t0: serveAt + serveLong * meets.serveToss, t1: first, a: held, b: hand, g: G })
    } else {
      // How far across he is sent, no further than he can get to, and in a game of four no further than his own half.
      const wide = four ? 0.7 + luck(k, 43) * 2.8 : (luck(k, 43) - 0.5) * 6.4
      const v = clamp(four ? wide * (p.side ? -sign : sign) : k === 1 ? -2.6 * sign : wide, p.v - 2.3, p.v + 2.3)
      const u = (11.2 + luck(k, 44) * 1.1) * -way
      const back = luck(k, 45) < 0.4
      const act = back ? 'backhand' : 'forehand'
      const start = when(k) - long * meets[act]
      if (start - s.t > 1.1) s.until(start - 0.95, 'ready', 1.1)
      s.go(...L(u, v), { act: 'shuffle', by: start })
      s.until(start, 'ready')
      hand = reached(s, y, p.size, at()[act])
      s.do(act, long)
      p.v = v
      // Back toward the middle for the next.
      if (k + 2 <= hits + 1) s.go(...L(11.7 * -way, v * 0.4 + (four ? 1.2 * (p.side ? -sign : sign) : 0)), { act: 'shuffle', by: s.t + 0.75 })
      p.v = v * 0.4 + (four ? 1.2 * (p.side ? -sign : sign) : 0)
    }
    if (k) {
      // From the last racket over the net to the ground, and up to this one.
      const [t0, t1] = [when(k - 1), when(k)]
      const share = 0.7
      const down: V = [from[0] + (hand[0] - from[0]) * share, y + 0.035, from[2] + (hand[2] - from[2]) * share]
      const mid = t0 + (t1 - t0) * share
      path.push({ t0, t1: mid, a: from, b: down, g: G }, { t0: mid, t1, a: down, b: hand, g: G })
    }
    from = hand
  }
  // The last is out: it comes down behind the other's line and rolls to the fence.
  {
    const way = players[hits % 2].side ? -1 : 1
    const v = (luck(0, 46) - 0.5) * 9
    const [x, z] = L(12.6 * way, v),
      [x2, z2] = L(16.2 * way, v * 1.12)
    const t = when(hits)
    path.push({ t0: t, t1: t + 1.05, a: from, b: [x, y + 0.035, z], g: G }, { t0: t + 1.05, t1: t + 1.6, a: [x, y + 0.035, z], b: [x2, y + 0.035, z2], g: G }, { t0: t + 1.6, t1: t + 4, a: [x2, y + 0.035, z2], b: [x2 + ax * way * 0.4, y + 0.035, z2 + az * way * 0.4], g: 0 })
  }
  const end = pointLong
  for (const p of players) {
    p.script.until(Math.max(p.script.t + 0.5, when(hits) + 1.4), 'ready', 1.2)
    p.script.go(...L(...base(p.side, after)), { by: Math.min(end - 0.8, p.script.t + 5.2) })
    p.script.until(end, 'ready', 1.3, facing[p.side])
  }
  const actors: Actor[] = players.map((p) => ({ cues: p.script.cues, seed: p.seed, outfit: 'tennis', size: p.size }))
  if (four)
    for (const side of [0, 1] as const) {
      const seed = own + 10 + side
      const size = tall(seed)
      const [u, v] = net(side, sign)
      const s = new Script(...L(u, v), facing[side], 'ready', y, 0, size)
      s.until(first - 0.2, 'ready', 1.2)
      // At the net he goes a step the way the ball goes, and back.
      for (let k = 1; k <= hits; k += 2) {
        const t = when(k)
        s.go(...L(u, v + (luck(k, 47) - 0.5) * 1.6), { act: 'shuffle', by: t + 0.7 })
        s.until(t + 1, 'ready', 1)
        s.go(...L(u, v), { act: 'shuffle', by: t + 2.1 })
      }
      s.until(Math.max(s.t + 0.4, when(hits) + 1.2), 'ready', 1.2)
      s.go(...L(...net(side, after)), { by: Math.min(end - 0.8, s.t + 4.6) })
      s.until(end, 'ready', 1.3, facing[side])
      actors.push({ cues: s.cues, seed, outfit: 'tennis', size })
    }
  return { long: end, actors, hounds: [], balls: [{ kind: 0, path }] }
}

const pitchLong = 15,
  throwing = 1.25
/** From one to another: the ball leaves the one's hand as his arm comes over, and is in the other's glove. Answers when he has it, and where he keeps it. */
function sent(path: Flight[], a: Script, c: Script, since: number, from: V, pace: number): readonly [number, V] {
  const target = [c.x, c.z]
  const way = turnOf(target[0] - a.x, target[1] - a.z)
  const hold = reached(a, a.y, a.size, [0.36, 0.9, 0])
  const begun = a.t
  a.do('throw', throwing, 1, way)
  const out = a.t - throwing * (1 - meets.throw)
  const b = reached({ x: a.x, z: a.z, turn: way }, a.y, a.size, at().throw)
  path.push({ t0: since, t1: begun, a: from, b: hold, g: 0 }, { t0: begun, t1: out, a: hold, b, g: 0 })
  const back = turnOf(a.x - target[0], a.z - target[1])
  const glove = reached({ x: target[0], z: target[1], turn: back }, c.y, c.size, at().catch)
  const there = out + Math.max(0.45, Math.hypot(glove[0] - b[0], glove[2] - b[2]) / pace)
  path.push({ t0: out, t1: there, a: b, b: glove, g: G })
  c.until(there - 1 * meets.catch - 0.3, 'stand', 2, back)
  c.until(there - 1 * meets.catch, 'stand', 0.5, back)
  c.do('catch', 1, 1, back)
  const kept = reached(c, c.y, c.size, [0.34, 1.2, 0])
  path.push({ t0: there, t1: c.t, a: glove, b: kept, g: 0 })
  return [c.t, kept]
}
/**
 * What goes on at a field while someone has it: a game with all nine out, ground balls hit to the infield, or pairs who stand
 * across from each other on the grass and throw. The fields take turns at them, so that two in use at once are seldom at the same.
 */
export type Play = 'game' | 'infield' | 'pairs'
const plays: Play[] = ['game', 'pairs', 'infield']
const fieldOrder: Record<string, number> = { 'field-main': 0, 'field-middle': 1, 'field-softball': 2, 'field-small': 1 }
export const playing = (field: string, session: number): Play => plays[((fieldOrder[field] ?? seedOf(field)) + Math.floor(session)) % plays.length]
/** Pairs warming up on the grass: four times across, and a while to talk about it. */
function pairs(on: Laid, n: number, session: number): Round {
  const { plate, first, second, third } = on.mark
  const own = on.seed + session * 173
  const small = on.ground.children
  const least = small && Math.hypot(first[0] - plate[0], first[1] - plate[1]) < 12
  const [ox, oz] = [second[0] - plate[0], second[1] - plate[1]]
  const deep = Math.hypot(ox, oz)
  const out: [number, number] = [ox / deep, oz / deep],
    across: [number, number] = [-out[1], out[0]]
  const apart = least ? 8 : small ? 12 : 17,
    gap = least ? 4 : 6.5
  const path: Flight[][] = []
  const actors: Actor[] = []
  const many = least ? 3 : 4
  // They stand just beyond the clay, the one row with its back to it.
  const begins = deep * (small ? 1.12 : 1.22)
  for (let k = 0; k < many; k++) {
    const seed = own + 40 + k * 2
    const luck = (salt: number) => threshold(seed * 7 + n * 13, salt)
    const v = (k - (many - 1) / 2) * gap + (threshold(seed, 55) - 0.5) * 2
    const at0 = (u: number, w: number): [number, number] => [plate[0] + out[0] * u + across[0] * w, plate[1] + out[1] * u + across[1] * w]
    const size = (j: number) => (least ? 0.64 + 0.08 * threshold(seed + j, 31) : small ? 0.78 + 0.1 * threshold(seed + j, 31) : tall(seed + j))
    const [a, b] = [at0(begins + (threshold(seed, 56) - 0.5) * 1.6, v), at0(begins + apart + (threshold(seed, 57) - 0.5) * 2.4, v + (threshold(seed, 58) - 0.5) * 1.4)]
    const s = [new Script(...a, turnOf(b[0] - a[0], b[1] - a[1]), 'stand', on.high, 0, size(0)), new Script(...b, turnOf(a[0] - b[0], a[1] - b[1]), 'stand', on.high, 0, size(1))]
    const own1: Flight[] = []
    const start = 0.4 + 2.4 * luck(51)
    let held = reached(s[0], on.high, s[0].size, [0.34, 1.2, 0]),
      since = 0
    s[0].until(start, 'stand', 2.2)
    for (let i = 0; i < 4; i++) {
      const [from, to] = [s[i % 2], s[(i + 1) % 2]]
      from.until(from.t + 0.25 + 0.3 * luck(52 + i), 'stand', 1)
      ;[since, held] = sent(own1, from, to, since, held, least ? 9 : small ? 13 : 17)
    }
    own1.push({ t0: since, t1: pitchLong, a: held, b: reached(s[0], on.high, s[0].size, [0.34, 1.2, 0]), g: 0 })
    s.forEach((one, j) => {
      one.until(Math.max(pitchLong, one.t + 0.05), luck(59 + j) < 0.5 ? 'stand' : 'akimbo', 2.6)
      actors.push({ cues: one.cues, seed: seed + j, outfit: 'trainee', size: one.size, child: small })
    })
    path.push(own1)
  }
  return { long: pitchLong, actors, hounds: [], balls: path.map((p) => ({ kind: 1 as const, path: p })) }
}
/** One pitch of a practice, hit to one of the fielders, who throws it to first, and first back to the mound. */
function practice(on: Laid, n: number, session: number): Round {
  const play = playing(on.id, session)
  if (play === 'pairs') return pairs(on, n, session)
  const { plate, first, second, third, rubber } = on.mark
  const y = on.high
  const own = on.seed + session * 173
  const luck = (salt: number) => threshold(own * 5 + n * 37, salt)
  const flat = (a: [number, number], b: [number, number]): [number, number] => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
  }
  const mix = (a: [number, number], b: [number, number], k: number): [number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
  const from = (a: [number, number], k: number): [number, number] => mix(plate, a, k)
  const toMound = flat(plate, rubber)
  // Bases eighteen meters apart are a children's field too: a small one's are nine.
  const small = on.ground.children
  const least = small && Math.hypot(first[0] - plate[0], first[1] - plate[1]) < 12
  const grown = (seed: number) => (least ? 0.64 + 0.08 * threshold(seed, 31) : small ? 0.78 + 0.1 * threshold(seed, 31) : tall(seed))
  const at0 = (p: [number, number], k: [number, number], d: number): [number, number] => [p[0] + k[0] * d, p[1] + k[1] * d]
  const side = flat(first, third)
  // Where each stands: off his base, between two of them, or out on the grass.
  const out = on.ground.deep ?? 1
  const homes: [string, [number, number]][] = ([
    ['first', mix(from(first, 1.12), second, 0.12)],
    ['second', from(mix(first, second, 0.62), 1.17)],
    ['short', from(mix(third, second, 0.55), 1.17)],
    ['third', mix(from(third, 1.12), second, 0.16)],
    ['left', from(mix(third, second, 0.3), (small ? 1.8 : 2.0) * out)],
    ['center', from(second, (small ? 1.65 : 1.72) * out)],
    ['right', from(mix(first, second, 0.3), (small ? 1.8 : 2.0) * out)],
  ] as [string, [number, number]][])
    .filter(([name]) => play === 'game' || !['left', 'right'].includes(name))
    // Nobody stands to the inch where he stood the last time, nor where another team does.
    .map(([name, p], k) => [name, [p[0] + (threshold(own + k, 67) - 0.5) * 2.2, p[1] + (threshold(own + k, 68) - 0.5) * 2.2]])
  const start = 1.6,
    pitching = 2.2
  const gone = start + pitching * meets.pitch
  const flatOut = Math.hypot(plate[0] - rubber[0], plate[1] - rubber[1]) / (least ? 7.5 : small ? 13 : 16)
  const struck = gone + flatOut
  const path: Flight[] = []
  const actors: Actor[] = []
  const add = (s: Script, seed: number, outfit: OutfitName, shade?: Shade) => actors.push({ cues: s.cues, seed, outfit, size: s.size, child: small, shade })
  const seedAt = (k: number) => own + k
  // The two sides of a game wear a shirt each; at a practice everyone wears his own.
  const kit: OutfitName[] = play !== 'game' ? ['trainee', 'trainee', 'batter'] : threshold(own, 66) < 0.5 ? ['fielder', 'pitcher', 'batter'] : ['fielderGreen', 'fielderGreen', 'batterGold']

  // The mound.
  const pitcher = new Script(rubber[0], rubber[1], turnOf(-toMound[0], -toMound[1]), 'stand', y + (on.ground.heights?.[0] ?? 0), 0, grown(seedAt(0)))
  const ballOut = reached(pitcher, pitcher.y, pitcher.size, at().pitch)
  path.push({ t0: 0, t1: start + pitching * 0.3, a: reached(pitcher, pitcher.y, pitcher.size, [0.25, 1.22, 0]), b: reached(pitcher, pitcher.y, pitcher.size, [0.25, 1.22, 0]), g: 0 })
  pitcher.until(start, 'stand', 3)
  pitcher.do('pitch', pitching)
  // The plate: he stands beside it with his left side to the mound.
  const stand: [number, number] = [-toMound[1], toMound[0]]
  const batter = new Script(...at0(plate, stand, -0.82), turnOf(...stand), 'batready', y, 0, grown(seedAt(1)))
  const bat = reached(batter, y, batter.size, at().swing)
  path.push({ t0: gone, t1: struck, a: ballOut, b: bat, g: G * 0.6 })
  batter.until(struck - 1.3 * meets.swing, 'batready', 1.6)
  batter.do('swing', 1.3)
  batter.until(struck + 2.6, 'batready', 1.7)
  batter.until(pitchLong, 'batready', 1.9)
  const catcher = new Script(...at0(plate, toMound, -1.35), turnOf(...toMound), 'squat', y, 0, grown(seedAt(2)))
  catcher.until(pitchLong - 5, 'squat', 2.2)
  catcher.do('stand', 3.4, 1)
  catcher.until(pitchLong, 'squat', 2)

  // Whose ball it is, and where he meets it.
  const who = Math.floor(luck(61) * homes.length)
  const deep = ['left', 'center', 'right'].includes(homes[who][0])
  const met = struck + (deep ? 2.7 : 1.75)
  const [, home] = homes[who]
  const meet: [number, number] = at0(at0(home, side, (luck(62) - 0.5) * (deep ? 7 : 4.4)), flat(home, plate), deep ? 1 + luck(63) * 3 : 1.4)
  const fielders = homes.map(([, p], k) => new Script(...p, turnOf(plate[0] - p[0], plate[1] - p[1]), 'stand', y, 0, grown(seedAt(3 + k))))
  const f = fielders[who]
  const taking = 1.3
  f.until(0.5, 'stand', 1).until(start + 1.1, 'crouch', 2.2).until(struck + 0.12, 'ready', 1.2)
  const arrive = met - taking * meets.scoop
  f.go(...meet, { act: 'run', by: arrive - 0.32, stride: 1.9 * f.size })
  const toPlate = turnOf(plate[0] - f.x, plate[1] - f.z)
  f.over('scoop', toPlate)
  f.until(arrive, 'ready')
  const taken = reached({ x: f.x, z: f.z, turn: toPlate }, y, f.size, at().scoop)
  f.do('scoop', taking, 1, toPlate)
  // Along the ground in three hops, or high to the grass and one hop.
  {
    const hops = deep ? [0, 0.8, 1] : [0, 0.32, 0.64, 0.86, 1]
    const spot = (s: number): V => (s === 0 ? bat : s === 1 ? taken : [bat[0] + (taken[0] - bat[0]) * s, y + 0.04, bat[2] + (taken[2] - bat[2]) * s])
    for (let i = 0; i + 1 < hops.length; i++) path.push({ t0: struck + (met - struck) * hops[i], t1: struck + (met - struck) * hops[i + 1], a: spot(hops[i]), b: spot(hops[i + 1]), g: G })
  }
  const send = (a: Script, c: Script, since: number, from: V) => sent(path, a, c, since, from, least ? 10 : small ? 14 : 19)
  pitcher.until(pitcher.t + 0.2, 'stand')
  if (who === 0) send(f, pitcher, met, taken)
  else {
    const one = fielders[0]
    one.until(0.7, 'stand', 1).until(struck + 0.4, 'ready', 1.2)
    one.go(...from(first, 1.03), { act: 'run', speed: 3, stride: 1.9 * one.size })
    const next = deep ? fielders[homes[who][0] === 'right' ? 1 : 2] : one
    const [since, kept] = send(f, next, met, taken)
    next.until(next.t + 0.35, 'stand', 1)
    send(next, pitcher, since, kept)
  }
  const mound = turnOf(-toMound[0], -toMound[1])
  path.push({ t0: pitcher.t, t1: pitchLong, a: reached(pitcher, pitcher.y, pitcher.size, [0.34, 1.2, 0]), b: reached({ x: pitcher.x, z: pitcher.z, turn: mound }, pitcher.y, pitcher.size, [0.25, 1.22, 0]), g: 0 })
  pitcher.until(pitchLong, 'stand', 2.6, mound)
  fielders.forEach((s, k) => {
    const [, p] = homes[k]
    if (s.t === 0) s.until(0.2 + 0.9 * threshold(own + k, 64), 'stand', 1).until(gone - 0.5, threshold(own + k, 65) < 0.7 ? 'crouch' : 'ready', 2.2).until(struck + 1.8, 'ready', 1.3)
    s.go(...p, { act: Math.hypot(p[0] - s.x, p[1] - s.z) > 5 ? 'run' : 'walk', speed: Math.hypot(p[0] - s.x, p[1] - s.z) > 5 ? 2.8 : 1.4, stride: Math.hypot(p[0] - s.x, p[1] - s.z) > 5 ? 1.7 * s.size : undefined })
    // Until the next pitch: hands on the knees, a hand on the hip, a few steps from foot to foot.
    const idle = threshold(own + n * 3 + k * 7, 69)
    const front = turnOf(plate[0] - p[0], plate[1] - p[1])
    s.until(Math.max(pitchLong - 4.5, s.t + 0.1), idle < 0.45 ? 'akimbo' : idle < 0.7 ? 'folded' : 'stand', 3.6, front)
    s.until(Math.max(pitchLong, s.t + 0.1), idle < 0.6 ? 'crouch' : 'stand', 2.4, front)
    add(s, seedAt(3 + k), kit[0])
  })
  add(pitcher, seedAt(0), kit[1])
  add(batter, seedAt(1) + 1000 * Math.floor(n / 6), kit[2])
  add(catcher, seedAt(2), 'catcher', 'sit')
  return { long: pitchLong, actors, hounds: [], balls: [{ kind: 1, path }] }
}

const shotLong = 9
/** One shot at a hoop: two take turns to shoot, and a third under the hoop takes the ball and passes it out. */
function hoop(on: Laid, n: number, session: number): Round {
  const [hx, hz] = on.mark.ring
  const b = ((on.ground.faces ?? 0) * Math.PI) / 180
  const [ax, az] = [Math.sin(b), -Math.cos(b)]
  const L = (out: number, side: number): [number, number] => [hx + ax * out - az * side, hz + az * out + ax * side]
  const own = on.seed + session * 97
  const y = on.high
  const toward = (p: [number, number]) => turnOf(hx - p[0], hz - p[1])
  const child = threshold(own, 71) < 0.35
  const size = (k: number) => (child ? 0.78 + 0.1 * threshold(own + k, 31) : 1.0 + 0.09 * threshold(own + k, 31))
  const homes = [L(4.6, -2.7), L(4.9, 2.5), L(1.5, 0.75)]
  const s = homes.map((p, k) => new Script(...p, toward(p), 'ready', y, 0, size(k)))
  const path: Flight[] = []
  const a = s[n % 2],
    other = s[(n + 1) % 2],
    under = s[2]
  const home = homes[n % 2]
  // Out from under the hoop.
  const way = turnOf(home[0] - under.x, home[1] - under.z)
  const hold = reached({ x: under.x, z: under.z, turn: way }, y, under.size, at().hold)
  under.do('pass', 1, 1, way)
  const sent = reached(under, y, under.size, at().pass)
  const back = turnOf(under.x - a.x, under.z - a.z)
  a.until(0.7, 'ready', 1, back)
  const got = reached({ x: a.x, z: a.z, turn: back }, y, a.size, at().hold)
  a.do('pass', 0.6, 0.0001, back)
  path.push({ t0: 0, t1: 0.5, a: hold, b: sent, g: 0 }, { t0: 0.5, t1: 0.95, a: sent, b: got, g: G })
  // To where he shoots from, bouncing it.
  const spot: [number, number] = L(3.4 + 2.2 * threshold(own + n, 72), (n % 2 ? 1 : -1) * (0.3 + 1.6 * threshold(own + n, 73)))
  a.over('dribble', toward(spot))
  a.turn = toward(spot)
  const t0 = a.t
  a.go(...spot, { act: 'dribble', speed: 1.5 })
  a.do('dribble', 0.62)
  const bounces = a.cues.filter((c) => c.act === 'dribble')
  path.push({ t0: 0.95, t1: t0, a: got, b: reached(bounces[0] ? { x: bounces[0].x0, z: bounces[0].z0, turn: a.turn } : a, y, a.size, [0.42, 0.94, 0.32]), g: 0 })
  for (const c of bounces) {
    const rounds = Math.round(c.p1 - c.p0)
    // The ball is down in the middle of each round and up in the hand at its ends.
    for (let i = 0; i < rounds * 2; i++) {
      const [u0, u1] = [i / 2 / rounds, (i + 1) / 2 / rounds]
      const p = (u: number, up: number): V => reached({ x: c.x0 + (c.x1 - c.x0) * (c.soft ? trot(u) : u), z: c.z0 + (c.z1 - c.z0) * (c.soft ? trot(u) : u), turn: a.turn }, y, a.size, [0.42, up, 0.32])
      // The rounds of someone who sets off gently are not all as long: found by halving.
      const time = (u: number) => {
        if (!c.soft) return u
        let [lo, hi] = [0, 1]
        for (let k = 0; k < 18; k++) trot((lo + hi) / 2) < u ? (lo = (lo + hi) / 2) : (hi = (lo + hi) / 2)
        return lo
      }
      const [v0, v1] = [time(u0), time(u1)]
      path.push({ t0: c.t0 + (c.t1 - c.t0) * v0, t1: c.t0 + (c.t1 - c.t0) * v1, a: p(v0, i % 2 ? 0.12 / a.size : 0.94), b: p(v1, i % 2 ? 0.94 : 0.12 / a.size), g: 3 })
    }
  }
  const shooting = 1.4
  const begun = a.t + 0.3
  a.do('shoot', shooting, 1, toward(spot))
  const gone = begun + shooting * meets.shoot
  const out = reached(a, y, a.size, at().shoot)
  path.push({ t0: t0 && begun - 0.3, t1: gone, a: reached(a, y, a.size, [0.36, 1.05, 0.1]), b: out, g: 0 })
  const rim: V = [hx + ax * 0.38, y + 3.12, hz + az * 0.38]
  const good = gone + 0.95
  path.push({ t0: gone, t1: good, a: out, b: rim, g: G })
  // Through the net, down, and up again to the hands of the one below.
  const face = turnOf(rim[0] - under.x, rim[2] - under.z)
  const takes = reached({ x: under.x, z: under.z, turn: face }, y, under.size, at().hold)
  path.push({ t0: good, t1: good + 0.72, a: rim, b: [rim[0], y + 0.12, rim[2]], g: 2 }, { t0: good + 0.72, t1: good + 1.35, a: [rim[0], y + 0.12, rim[2]], b: takes, g: G })
  under.until(good, 'guard', 1.4, face)
  under.until(shotLong - 0.6, 'ready', 1.4)
  under.until(shotLong, 'ready', 0.6, toward(homes[2]))
  path.push({ t0: good + 1.35, t1: shotLong, a: takes, b: hold, g: 0 })
  a.until(a.t + 0.5, 'ready', 0.8)
  a.go(...home, { speed: 1.4 })
  a.until(Math.max(shotLong, a.t + 0.05), 'ready', 1.3, toward(home))
  other.until(4.2, 'guard', 1.7)
  other.until(shotLong, 'ready', 1.6)
  return { long: shotLong, actors: s.map((k, i) => ({ cues: k.cues, seed: own + i, outfit: 'hoops', size: k.size, child })), hounds: [], balls: [{ kind: 2, path }] }
}

/** Children on the slides: up at the side of a deck, a moment on it, down, and round again. Each ground's ways are the round, its heights how high each place on it lies. */
function slides(on: Laid, _: number, session: number): Round {
  const own = on.seed + session * 61
  const n = on.ways.length
  const long = 21
  const [x0, z0] = on.ways[0]
  const actors: Actor[] = []
  const turns: { script: Script; seed: number }[] = []
  for (let k = 0; k < 4; k++) {
    const seed = own + k * 17
    if (threshold(seed, 81) > [0.97, 0.85, 0.7, 0.5][k]) continue
    const size = 0.58 + 0.12 * threshold(seed, 82)
    const [x, z] = on.ways[0]
    const high = (i: number) => on.high + (on.ground.heights?.[i % n] ?? 0)
    const s = new Script(x, z, turnOf(on.ways[1][0] - x, on.ways[1][1] - z), 'stand', high(0), 0, size)
    s.do('stand', 0.6)
    for (let i = 1; i <= n; i++) {
      const [px, pz] = on.ways[i % n]
      const [from, to] = [s.y, high(i)]
      if (to > from + 0.25) {
        // Up: he climbs where he is, and steps on.
        s.go(px, pz, { act: 'climb', speed: 0.55, y: to, stride: 0.45 })
        s.do('stand', 0.9)
      } else if (to < from - 0.25) {
        s.over('slide', turnOf(px - s.x, pz - s.z))
        s.go(px, pz, { act: 'slide', speed: 1.7, y: to, stride: 3 })
        s.do('stand', 0.5)
      } else s.go(px, pz, { act: 'run', speed: 1.9, stride: 1.15 * size * 1.4 })
    }
    turns.push({ script: s, seed })
  }
  // One after another, as far apart as there is room for: each begins so much of a round behind the one before.
  const whole = Math.max(long, ...turns.map(({ script }) => script.t + 0.2))
  turns.forEach(({ script: s, seed }, i) => {
    s.until(whole, 'stand', 2.4, turnOf(on.ways[1][0] - x0, on.ways[1][1] - z0))
    actors.push({ cues: i ? later(s.cues, whole, (whole * i) / turns.length) : s.cues, seed, outfit: 'child', size: s.size, child: true })
  })
  return { long: whole, actors, hounds: [], balls: [] }
}
/** The same round begun later: what runs over the end comes at the beginning. */
function later(cues: Cue[], long: number, by: number): Cue[] {
  const moved = cues.map((c) => ({ ...c, t0: c.t0 + by, t1: c.t1 + by }))
  return [...moved.filter((c) => c.t1 > long).map((c) => ({ ...c, t0: c.t0 - long, t1: c.t1 - long })), ...moved.filter((c) => c.t0 < long)]
}

/** A length of the pool and back, keeping to the right of the line. */
function laps(on: Laid, _: number, session: number): Round {
  const seed = on.seed + session * 29
  const { from, to } = on.mark
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]]
  const l = Math.hypot(dx, dz)
  const side: [number, number] = [(-dz / l) * 0.42, (dx / l) * 0.42]
  const size = tall(seed),
    speed = 0.85 + 0.45 * threshold(seed, 83)
  const s = new Script(from[0] + side[0], from[1] + side[1], turnOf(dx, dz), 'float', on.high, 0, size)
  s.do('float', 1 + 5 * threshold(seed, 84), 1)
  s.go(to[0] + side[0], to[1] + side[1], { act: 'crawl', speed, stride: 1.7 })
  s.go(to[0] - side[0], to[1] - side[1], { act: 'float', by: s.t + 2.4, stride: 1.2, turn: turnOf(-dx, -dz) })
  s.go(from[0] - side[0], from[1] - side[1], { act: 'crawl', speed, stride: 1.7 })
  // Across to the side he began on.
  s.go(from[0] + side[0], from[1] + side[1], { act: 'float', by: s.t + 2.4, stride: 1.2, turn: turnOf(dx, dz) })
  s.until(s.t + 0.4, 'float', 3, turnOf(dx, dz))
  return { long: s.t, actors: [{ cues: s.cues, seed, outfit: 'swimmer', size, shade: 'none' }], hounds: [], balls: [] }
}

/** Waiting on the tables: out from the door with a tray, to each table in turn, and back in. */
function service(on: Laid, _: number, session: number): Round {
  const seed = on.seed + session * 43
  const size = tall(seed)
  const [x, z] = on.ways[0]
  const look = on.ground.heights ?? []
  const s = new Script(x, z, turnOf(on.ways[1][0] - x, on.ways[1][1] - z), 'tray', on.high, 0, size)
  const n = on.ways.length
  for (let i = 1; i < n; i++) {
    s.go(...on.ways[i], { act: 'tray', speed: 1.05 })
    // Where a table is, he stops and faces it: the heights hold the bearing there, and nothing where he only passes.
    if (look[i]) s.do('serveup', 3.6, 1, turnTo(look[i]))
  }
  for (let i = n - 2; i >= 0; i--) s.go(...on.ways[i], { act: 'tray', speed: 1.2 })
  s.do('stand', 5, 1, turnOf(on.ways[1][0] - x, on.ways[1][1] - z))
  s.over('tray')
  return { long: s.t, actors: [{ cues: s.cues, seed, outfit: 'server', size, shade: on.ground.covered ? 'none' : 'stand' }], hounds: [], balls: [] }
}

const packLong = 36
/** Dogs off their leads: round the ground in bounds, a stop to sniff, a ball fetched, and back to whoever brought them. The ground's ways are places that are clear. */
function pack(on: Laid, n: number, session: number): Round {
  const own = on.seed + session * 71
  const places = on.ways
  const long = packLong
  const y = on.high
  const hounds: Hound[] = [],
    actors: Actor[] = [],
    path: Flight[] = []
  const owners = on.mark
  const names = Object.keys(owners)
  const about = Object.values(owners)
  names.forEach((name, k) => {
    const seed = own + k * 23
    // Where there are dogs at all there is one at least.
    if (k !== session % names.length && threshold(seed, 91) > 0.75) return
    const luck = (i: number, salt: number) => threshold(seed * 3 + n * 19 + i, salt)
    const [ox, oz] = owners[name]
    const [cx, cz] = [on.x, on.z]
    const size = 0.62 + 0.55 * threshold(seed, 92)
    // The dog's own place is a step from its owner's, toward the middle of the ground.
    const home = turnOf(cx - ox, cz - oz)
    const [hx, hz] = [ox + Math.cos(home) * 1.15, oz - Math.sin(home) * 1.15]
    const d = new Script(hx, hz, home, 'stand', y, 0, size, true)
    const pick = (i: number): [number, number] => {
      const p = places[Math.floor(luck(i, 93) * places.length)]
      return [p[0] + (luck(i, 94) - 0.5) * 1.6, p[1] + (luck(i, 95) - 0.5) * 1.6]
    }
    const person = tall(seed + 5)
    const o = new Script(ox, oz, home, 'stand', y, 0, person)
    const fetch = luck(0, 96) < 0.5
    const before = path.length
    const wait = 1 + 2.5 * luck(0, 97)
    const go = (points: [number, number][], quick = true) => d.round(points, quick ? 'gallop' : 'trot', quick ? 5.2 * Math.sqrt(size) : 2.4, (quick ? bound : dogStride) * size, about)
    if (fetch) {
      const to = pick(1)
      const way = turnOf(to[0] - ox, to[1] - oz)
      o.until(wait, 'stand', 2.6)
      o.do('toss', 1.5, 1, way)
      const out = wait + 1.5 * meets.toss
      const hand = reached({ x: ox, z: oz, turn: way }, y, person, at().low)
      const fly = 1.15
      const down: V = [to[0], y + 0.05, to[1]]
      path.push({ t0: wait - 1, t1: out, a: hand, b: hand, g: 0 }, { t0: out, t1: out + fly, a: hand, b: down, g: G }, { t0: out + fly, t1: out + fly + 0.5, a: down, b: [down[0] + Math.cos(way) * 0.9, down[1], down[2] - Math.sin(way) * 0.9], g: G * 0.6 })
      d.until(out + 0.25, 'stand', 2, way)
      const [bx, bz]: [number, number] = [down[0] + Math.cos(way) * 0.9, down[2] - Math.sin(way) * 0.9]
      go([[(d.x + bx) / 2 + (luck(2, 98) - 0.5) * 1.4, (d.z + bz) / 2 + (luck(3, 98) - 0.5) * 1.4], [bx, bz]])
      path.push({ t0: out + fly + 0.5, t1: d.t + 0.2, a: [bx, y + 0.05, bz], b: [bx, y + 0.05, bz], g: 0 })
      d.do('sniff', 0.7)
      go([[(bx + hx) / 2 + (luck(4, 98) - 0.5) * 3, (bz + hz) / 2 + (luck(5, 98) - 0.5) * 3], [hx, hz]])
      d.do('sit', 1.6, 1, turnOf(ox - hx, oz - hz))
      o.until(d.t - 1.2, 'stand', 3)
      o.do('pat', 2.6, 1, home)
    } else {
      d.until(wait, 'stand', 2)
      o.until(wait + 6, luck(1, 99) < 0.5 ? 'folded' : 'talk', 5)
      const loop = [pick(1), pick(2), pick(3)]
      go(loop)
      d.do('sniff', 2.6 + 2 * luck(4, 97), 2)
      go([pick(5), pick(6)], luck(6, 97) < 0.6)
      d.do('sniff', 2.2, 1)
      go([[hx, hz]], Math.hypot(d.x - hx, d.z - hz) > 7)
    }
    // Where the two of them took longer than a round has, they go about it that much quicker.
    const late = Math.max(d.t, o.t) / (long - 1)
    if (late > 1) {
      for (const f of [...d.cues, ...o.cues, ...path.slice(before)]) (f.t0 /= late), (f.t1 /= late)
      for (const c of [...d.cues, ...o.cues]) c.about /= late
      d.t /= late
      o.t /= late
    }
    d.until(long, luck(7, 97) < 0.5 ? 'sit' : 'stand', 3, home)
    o.until(long, 'stand', 3.4, home)
    hounds.push({ cues: d.cues, seed, size })
    actors.push({ cues: o.cues, seed: seed + 5, outfit: threshold(seed, 99) < 0.4 ? 'coffee' : 'idle', size: person })
  })
  return { long, actors, hounds, balls: path.length ? [{ kind: 0, path }] : [] }
}

// ---------------------------------------------------------------------------------------------
// Those who stay where they are.
// ---------------------------------------------------------------------------------------------

type Doing = { kind: Kind; acts: [act: string, seconds: number][]; wear: OutfitName[]; late?: OutfitName[]; shade: Shade; /** How long one stays, in minutes, and how much of the spots are taken when the kind is at its highest. */ stay: number; most: number; child?: 'all' | 'some'; free?: true; deep?: number }
const standing: Doing['acts'] = [['stand', 6], ['talk', 7], ['akimbo', 6.5], ['folded', 7.5], ['talk', 6], ['read', 8]]
const doings: Record<string, Doing> = {
  table: { kind: 'village', acts: [['chat', 6], ['dine', 5], ['listen', 7], ['sip', 9], ['chat', 7.4], ['dine', 6]], wear: ['dine', 'sip'], late: ['dineLate', 'sipLate'], shade: 'sit', stay: 46, most: 1 },
  stool: { kind: 'village', acts: [['chatHigh', 6], ['dineHigh', 5], ['listenHigh', 7], ['sipHigh', 9]], wear: ['dine', 'sip'], late: ['dineLate', 'sipLate'], shade: 'sit', stay: 40, most: 1 },
  picnic: { kind: 'waterside', acts: [['chat', 6], ['dine', 5], ['listen', 7], ['sip', 9]], wear: ['dine', 'sip'], shade: 'sit', stay: 40, most: 0.5, child: 'some' },
  bench: { kind: 'waterside', acts: [['bench', 7], ['leanon', 8], ['bench', 9]], wear: ['idle', 'coffee'], shade: 'sit', stay: 30, most: 0.7 },
  /** On a bench of the ordinary height; those of the courts are low. */
  perch: { kind: 'waterside', acts: [['sit', 8], ['sit', 9.5]], wear: ['idle', 'coffee'], shade: 'sit', stay: 30, most: 0.7 },
  lounger: { kind: 'pool', acts: [['recline', 9], ['novel', 11], ['recline', 12]], wear: ['bather', 'reader', 'beach'], shade: 'lie', stay: 70, most: 1 },
  watch: { kind: 'field', acts: [['bench', 7], ['cheer', 9], ['leanon', 8], ['bench', 6]], wear: ['idle', 'coffee'], shade: 'sit', stay: 100, most: 0.9, child: 'some' },
  dugout: { kind: 'field', acts: [['leanon', 8], ['bench', 7], ['bench', 6]], wear: ['bencher'], shade: 'sit', stay: 100, most: 0.7 },
  coach: { kind: 'field', acts: [['clap', 3], ['akimbo', 6], ['folded', 7]], wear: ['coach'], shade: 'stand', stay: 100, most: 1, free: true },
  stand: { kind: 'waterside', acts: standing, wear: ['idle', 'coffee'], shade: 'stand', stay: 24, most: 0.8, free: true },
  dogside: { kind: 'dogs', acts: standing, wear: ['idle', 'coffee', 'beach'], shade: 'stand', stay: 24, most: 0.85, free: true },
  dock: { kind: 'waterside', acts: standing, wear: ['sailor', 'idle'], shade: 'stand', stay: 22, most: 0.85, free: true },
  haul: { kind: 'waterside', acts: [['haul', 3.4]], wear: ['sailor'], shade: 'stand', stay: 8, most: 0.7, free: true },
  rig: { kind: 'waterside', acts: [['wash', 4], ['load', 5], ['haul', 4]], wear: ['sailor'], shade: 'stand', stay: 20, most: 0.8 },
  fish: { kind: 'waterside', acts: [['fish', 11]], wear: ['angler'], shade: 'stand', stay: 75, most: 0.9 },
  edge: { kind: 'waterside', acts: [['edge', 7]], wear: ['idle', 'beach'], shade: 'none', stay: 30, most: 0.7 },
  poolside: { kind: 'pool', acts: standing.slice(0, 5), wear: ['beach', 'bather'], shade: 'stand', stay: 14, most: 0.9, free: true },
  guard: { kind: 'pool', acts: [['folded', 9], ['akimbo', 8]], wear: ['guard'], shade: 'stand', stay: 60, most: 1.6, free: true },
  /** In one of the high chairs: from when the pool opens until it is empty. */
  watchtower: { kind: 'pool', acts: [['leanon', 9], ['bench', 8], ['leanon', 11]], wear: ['guard'], shade: 'none', stay: 45, most: 9 },
  wade: { kind: 'pool', acts: [['wade', 5], ['splash', 2.6], ['wade', 6], ['talk', 6]], wear: ['bather', 'swimmer'], shade: 'none', stay: 26, most: 1.15 },
  paddle: { kind: 'pool', acts: [['splash', 2.2], ['hop', 1.5], ['wade', 4], ['splash', 3]], wear: ['bather'], shade: 'none', stay: 26, most: 1.15, child: 'all' },
  wading: { kind: 'dogs', acts: [['wade', 6], ['stand', 6], ['splash', 4]], wear: ['bather', 'beach'], shade: 'none', stay: 26, most: 0.8 },
  sunbathe: { kind: 'dogs', acts: [['sunbathe', 12], ['lounge', 10]], wear: ['bather', 'beach'], shade: 'lie', stay: 60, most: 1 },
  sand: { kind: 'dogs', acts: [['lounge', 9], ['sunseat', 11]], wear: ['beach', 'bather'], shade: 'lie', stay: 50, most: 1 },
  castle: { kind: 'waterside', acts: [['play', 4], ['play', 5]], wear: ['bather'], shade: 'lie', stay: 30, most: 0.8, child: 'all' },
  minder: { kind: 'playground', acts: standing, wear: ['idle', 'coffee'], shade: 'stand', stay: 35, most: 1.1, free: true },
  rider: { kind: 'playground', acts: [['rock', 1.5]], wear: ['child'], shade: 'none', stay: 6, most: 1.1, child: 'all' },
  low: { kind: 'playground', acts: [['play', 5]], wear: ['child'], shade: 'lie', stay: 12, most: 1.15, child: 'all' },
  rake: { kind: 'garden', acts: [['rake', 2.6]], wear: ['raker'], shade: 'stand', stay: 45, most: 1.2 },
  dig: { kind: 'garden', acts: [['dig', 2.2]], wear: ['digger'], shade: 'lie', stay: 45, most: 1.2 },
  water: { kind: 'garden', acts: [['water', 5]], wear: ['waterer'], shade: 'stand', stay: 20, most: 1.2 },
  clip: { kind: 'garden', acts: [['clip', 2.4]], wear: ['clipper'], shade: 'stand', stay: 40, most: 1.2 },
  wash: { kind: 'garden', acts: [['wash', 3]], wear: ['washer'], shade: 'stand', stay: 25, most: 1.1 },
  load: { kind: 'garden', acts: [['load', 5]], wear: ['loader'], shade: 'stand', stay: 6, most: 1.1 },
}
/** Everything a spot may say is done there. */
export const spotActs = Object.keys(doings)
/** Which of the doings has the place's own reason: the club's tables are its pool's, not the Village's. */
const kindAt = (s: Spot, d: Doing): Kind => (s.place === 'yacht-club' && (s.do === 'table' || s.do === 'bench') ? 'waterside' : s.place === 'tennis' ? 'court' : s.place === 'field' ? 'field' : s.place === 'dog-beach' || s.place === 'dog-run' ? 'dogs' : s.place === 'pool' ? 'pool' : d.kind)

/** The colors of towels, bags, boxes and umbrellas: bright ones, as what is sold for the beach is. */
const cloths: Tone[] = ['#3f8fc4', '#d8483a', '#f1ede2', '#e6b53c', '#2f6b8a', '#e07b9b', '#4aa08c', '#f1ede2'].map((hex) => new T.Color(hex)).map((c) => [c.r, c.g, c.b])
/**
 * What someone who lies on the sand or by the pool has with him: a towel under him, and beside him a bag or a cool box, or an umbrella over
 * the two. The aerial has towels, bags and people by them on the dog beach; which of them has what is the atlas's own choice.
 */
function brings(s: Stay, fade: number, out: Taker) {
  const { spot } = s
  if (!out.thing || !['sunbathe', 'sand', 'lounger', 'castle'].includes(spot.do)) return
  const who = s.seed + s.turnOver * 211
  const luck = (salt: number) => threshold(who, salt)
  const tone = (salt: number) => cloths[Math.floor(luck(salt) * cloths.length)]
  const [c, sn] = [Math.cos(s.turn), Math.sin(s.turn)]
  const floor = spot.covered ? NaN : spot.high
  /** Beside him: so far ahead and to the right. */
  const put = (kind: Belonging, ahead: number, right: number, turn: number, size: number, color: Tone) =>
    out.thing!(kind, s.x + ahead * c + right * sn, spot.high, s.z - ahead * sn + right * c, s.turn + turn, size, color, fade, floor)
  const side = luck(121) < 0.5 ? -1 : 1
  if (spot.do === 'castle') return put('bucket', 0.75, 0.35 * side, 0, 1, tone(122))
  if (spot.do === 'lounger') {
    if (luck(123) < 0.45) put('bag', -0.2, 0.62 * side, luck(124) * 3, 0.9, tone(125))
    return
  }
  // His head is behind him where he lies, and his feet ahead: the towel is under the whole of him.
  if (s.act === 'sunseat') put('chair', 0, 0, 0, 1, tone(137))
  else put('towel', s.act === 'sunbathe' ? 0.02 : 0.12, 0, (luck(126) - 0.5) * 0.16, 1, tone(127))
  const what = luck(128)
  if (what < 0.62) put('bag', 0.1 + 0.5 * luck(129), 0.78 * side, luck(130) * 3, 1, tone(131))
  if (what > 0.4) put('cooler', -0.55, 0.85 * side, (luck(132) - 0.5) * 1.2, 1, tone(133))
  if (luck(134) < 0.42) put('parasol', -0.72, -0.62 * side, luck(135) * 3, 1, tone(136))
}

type Stay = { spot: Spot; doing: Doing; kind: Kind; seed: number; party: number; x: number; z: number; turn: number; /** Worked out once for as long as someone stays. */ turnOver: number; there: boolean; fade: number; again: number; act: string; every: number; off: number; look: number; size: number; girth: number; child: boolean }

/** One person stays so many minutes, and then another may come: which of them it is now, and how far the change has got. Each spot changes over at a time of its own. */
function sitting(seed: number, minutes: number, sim: number) {
  const long = minutes * MINUTE
  const own = sim / long + threshold(seed, 21)
  const n = Math.floor(own)
  const left = Math.min((own - n) * long, (n + 1 - own) * long)
  return { n: ((n % 100003) + 100003) % 100003, fade: eased(left / 5000), since: (n - threshold(seed, 21)) * long }
}
/** How far one who is there while `on` holds has come or gone: 1, but for five seconds after it begins to hold and before it ends. */
function edges(on: (at: number) => boolean, sim: number) {
  if (!on(sim)) return 0
  let near = 5000
  for (const way of [-1, 1]) {
    if (on(sim + way * 5000)) continue
    let [inside, outside] = [0, 5000]
    for (let i = 0; i < 9; i++) {
      const half = (inside + outside) / 2
      if (on(sim + way * half)) inside = half
      else outside = half
    }
    near = Math.min(near, inside)
  }
  return eased(near / 5000)
}
/**
 * Whether a place is open for a kind at all, with those there coming and going within five seconds of it, as when the
 * lamps of the courts go out. Who comes is settled once, by how much is about when his stay begins, so that nobody
 * vanishes in the middle of it because the hour grows quieter.
 */
// Between one stretch of the day and the next, on the stroke of the hour, neither counts: that instant is no closing.
const open = (kind: Kind, sim: number) => edges((at) => activity(kind, at) > 0 || activity(kind, at + 1) > 0, sim)
/** How much of the day is left to see by, for one of them: everyone goes in at an elevation of his own as it gets dark. 0 is dark. */
const daylight = (elevation: number, seed: number) => eased((elevation + 3.5 - 4 * threshold(seed, 22)) / 0.5)

/** Whether the tables of the Village are set out: from a little after seven until about half past ten, one table after another. The Village's own rhythm goes on through the night, with who walks home or comes from the hospital, and no hours of any one house are known. */
const served = (sim: number, seed: number) => {
  const { hour, minute } = wallOf(sim)
  const now = hour * 60 + minute - 35 * threshold(seed, 36)
  return clamp((now - 7 * 60) / 2, 0, 1) * clamp((22 * 60 - now) / 2, 0, 1)
}

/** The courts and fields by what is done there: how a round of it is made, how long a session lasts in minutes, and how it is given out. */
const games: Record<Ground['kind'], { make: (on: Laid, n: number, session: number) => Round; kind: Kind; minutes: number; ends: number; most: number }> = {
  tennis: { make: tennis, kind: 'court', minutes: 75, ends: pointLong, most: 1.05 },
  hoop: { make: hoop, kind: 'court', minutes: 50, ends: shotLong, most: 1 },
  field: { make: practice, kind: 'field', minutes: 110, ends: pitchLong, most: 0.85 },
  playground: { make: slides, kind: 'playground', minutes: 40, ends: 0, most: 1.2 },
  lane: { make: laps, kind: 'pool', minutes: 22, ends: 0, most: 1.2 },
  dogs: { make: pack, kind: 'dogs', minutes: 34, ends: packLong, most: 1.5 },
  service: { make: service, kind: 'village', minutes: 240, ends: 0, most: 3 },
}
/** Whether a ground is in use, for whom and how far they have come or gone. At a level of 0 nobody is there; `most` is how readily it is taken. */
export function session(ground: { id: string; kind: Ground['kind'] }, sim: number) {
  const { kind, minutes, most } = games[ground.kind]
  const seed = seedOf(ground.id)
  const { n, fade, since } = sitting(seed, minutes, sim)
  return { n, fade: threshold(seed + n * 17, 23) < activity(kind, since) * most ? Math.min(fade, open(kind, sim)) : 0 }
}

// ---------------------------------------------------------------------------------------------
// All of them.
// ---------------------------------------------------------------------------------------------

/** Everyone who may be at a place, from the data: who is there at a time, handed to whoever asks. */
export function gathering(data: PeoplePlaces) {
  const stays: Stay[] = data.spots.map((spot) => {
    const doing = doings[spot.do === 'table' && (spot.seat ?? 0) > 0.6 ? 'stool' : spot.do] ?? doings.stand
    const seed = seedOf(spot.id)
    return { spot, doing, kind: kindAt(spot, doing), seed, party: spot.party ? seedOf(spot.party) : seed, x: X(spot.at[0]), z: Z(spot.at[1]), turn: turnTo(spot.faces), turnOver: -1, there: false, fade: 0, again: NaN, act: 'stand', every: 6000, off: 0, look: 0, size: 1, girth: 0, child: false }
  })
  const laid: Laid[] = data.grounds.map((ground) => {
    const mark = Object.fromEntries(Object.entries(ground.marks).map(([k, [lon, lat]]) => [k, [X(lon), Z(lat)] as [number, number]]))
    const ways = (ground.ways ?? []).map(([lon, lat]): [number, number] => [X(lon), Z(lat)])
    const all = [...Object.values(mark), ...ways]
    const [x, z] = [0, 1].map((i) => (Math.min(...all.map((p) => p[i])) + Math.max(...all.map((p) => p[i]))) / 2)
    const extra = ground.kind === 'field' ? 26 : ground.kind === 'tennis' ? 19 : 7
    return { id: ground.id, seed: seedOf(ground.id), ground, high: ground.high, mark, ways, x, z, reach: Math.max(...all.map((p) => Math.hypot(p[0] - x, p[1] - z))) + extra }
  })
  // Kept for each ground: the round it is in, made once and used until the next.
  const rounds = new Map<string, { key: string; round: Round }>()
  // The spots of one place together, so that what is out of the view is passed over at a glance.
  const cells = new Map<string, { x: number; z: number; reach: number; stays: Stay[] }>()
  for (const s of stays) {
    const key = `${Math.floor(s.x / 60)},${Math.floor(s.z / 60)}`
    const cell = cells.get(key) ?? { x: (Math.floor(s.x / 60) + 0.5) * 60, z: (Math.floor(s.z / 60) + 0.5) * 60, reach: 44, stays: [] }
    cell.stays.push(s)
    cells.set(key, cell)
  }
  const groups = [...cells.values()]
  const glows = (data.glows ?? []).map((g) => ({ x: X(g.at[0]), z: Z(g.at[1]), high: g.high, turn: turnTo(g.faces), long: g.long, across: g.across, tone: g.tone as Tone }))
  // The tables that have a lamp on them after dark: the middle of each, from the places round it.
  const lanterns = [...stays.filter((s) => s.spot.place === 'yacht-club' && s.spot.lamps && s.spot.party).reduce((all, s) => all.set(s.party, [...(all.get(s.party) ?? []), s]), new Map<number, Stay[]>()).entries()].map(([seed, of]) => ({ seed, x: of.reduce((n, s) => n + s.x, 0) / of.length, z: of.reduce((n, s) => n + s.z, 0) / of.length, high: of[0].spot.high }))

  /** Looks up who is at a spot, about once a second, and every frame while he comes or goes. */
  function look(s: Stay, sim: number, elevation: number) {
    // Not all of them in one frame: each has his own moment of the second.
    s.again = Number.isNaN(s.again) ? sim - threshold(s.seed, 37) * SECOND : sim
    const { doing, spot } = s
    const stay = sitting(s.party, doing.stay, sim)
    const seed = s.party + stay.n * 101
    // The club has far more chairs than people at any one time.
    const evening = spot.place === 'yacht-club' && !!spot.lamps
    // By day some of the tables are taken, and after dark, by whoever came to dine, most. It is settled when he comes.
    const level = (at: number) => (evening ? Math.max(activity(s.kind, at), (sunAt(stay.since).elevation < 0 ? 1.5 : 0.75) * activity('village', at)) : activity(s.kind, at)) * doing.most * (s.kind === 'village' ? 1.35 : spot.party && spot.place === 'yacht-club' ? 0.7 : 1)
    // A table is taken by a party, and its chairs by most of them.
    // The guards of a pool are there as long as it is open, whenever that falls in their hour.
    const guard = spot.do === 'watchtower'
    s.there = active(seed, level(guard ? sim : stay.since)) && (s.party === s.seed || threshold(s.seed + stay.n, 24) < 0.74)
    if (s.kind === 'field' && spot.do !== 'stand') {
      // Whoever watches or waits is there with the practice.
      const on = laid.find((g) => g.ground.kind === 'field' && Math.hypot(g.x - s.x, g.z - s.z) < 40)
      const play = on ? session(on.ground, sim) : undefined
      s.there = !!play && play.fade > 0 && threshold(s.seed + play.n, 24) < doing.most
      stay.fade = play?.fade ?? 0
    }
    const light = evening ? Math.max(served(sim, s.party), daylight(elevation, s.seed)) : spot.lamps ? 1 : s.kind === 'village' ? served(sim, s.party) : daylight(elevation, s.seed)
    s.fade = s.there ? Math.min(stay.fade, light, evening ? 1 : guard ? edges((at) => active(seed, level(at)), sim) : open(s.kind, sim)) : 0
    if (!s.there || s.turnOver === stay.n) return
    s.turnOver = stay.n
    const who = s.seed + stay.n * 211
    const [act, every] = doing.acts[Math.floor(threshold(who, 25) * doing.acts.length)]
    s.act = act
    s.every = every * (0.85 + 0.3 * threshold(who, 26)) * SECOND
    s.off = threshold(who, 27)
    s.child = doing.child === 'all' || (doing.child === 'some' && threshold(who, 28) < 0.25)
    s.size = s.child ? 0.6 + 0.16 * threshold(who, 29) : tall(who)
    s.girth = s.child ? 0 : stout(who)
    // By the light it was when he came, so that he is dressed the same whenever he is looked at.
    const late = sunAt(stay.since).elevation < -1
    const wear = late && doing.late ? doing.late : doing.wear
    const outfit = s.child && !['bather', 'dine', 'sip'].includes(wear[0]) ? 'child' : wear[Math.floor(threshold(who, 30) * wear.length)]
    // Whoever lifts a glass has it in his hand, and not on the table as well.
    const sips = s.act.startsWith('sip')
    const fitted = (doing.late ? (late ? (sips ? 'sipLate' : 'dineLate') : sips ? 'sip' : 'dine') : doing.acts[0][0].startsWith('chat') ? (sips ? 'sip' : 'dine') : s.act === 'novel' ? 'reader' : outfit === 'reader' ? 'bather' : outfit) as OutfitName
    s.look = wearing(fitted, threshold(who, 33))
  }

  const ball: V = [0, 0, 0]
  const seat: Record<string, number> = { bench: 0.36, leanon: 0.36, cheer: 0.36 }
  return {
    /** How many spots and grounds there are. */
    spots: stays.length,
    grounds: laid,
    /**
     * Hands over everyone who is in or near a view at a time, with the balls they play and the dogs
     * they brought. `share` is how many of those who stay in one place are asked for.
     */
    each(sim: number, view: { x: number; z: number; reach: number; share: number; pane?: Pane }, out: Taker) {
      const { elevation } = sunAt(sim)
      let met = 0
      for (const g of laid) {
        if (Math.hypot(g.x - view.x, g.z - view.z) > view.reach + g.reach || !within(view.pane, g.x - view.x, g.z - view.z, g.high, g.reach + 6)) continue
        const play = session(g.ground, sim)
        const light = g.ground.lamps ? 1 : g.ground.kind === 'service' ? served(sim, g.seed) : daylight(elevation, g.seed)
        const fade = Math.min(play.fade, light)
        if (fade <= 0) continue
        const game = games[g.ground.kind]
        // Rounds of one length follow one another; where each is as long as it turns out, one is gone through again and again.
        const seconds = sim / SECOND + g.seed % 23
        const n = game.ends ? Math.floor(seconds / game.ends) : 0
        const key = `${n},${play.n}`
        let kept = rounds.get(g.id)
        if (kept?.key !== key) rounds.set(g.id, (kept = { key, round: game.make(g, ((n % 100003) + 100003) % 100003, play.n) }))
        const { round } = kept
        const t = ((seconds % round.long) + round.long) % round.long
        for (const a of round.actors) {
          one.shade = a.shade ?? 'stand'
          one.child = !!a.child
          one.size = a.size
          one.girth = a.child ? 0 : stout(a.seed) * 0.6
          one.free = g.ground.kind !== 'lane' && g.ground.kind !== 'playground'
          one.fade = fade
          one.water = g.ground.kind === 'lane' ? g.high : NaN
          one.look = wearing(a.outfit, threshold(a.seed, 33))
          follow(a.cues, t, one)
          one.floor = g.ground.kind === 'playground' ? g.high : one.y
          if (one.act === 'slide') one.shade = 'none'
          out.person(one)
          met++
        }
        for (const h of round.hounds) {
          follow(h.cues, t, one)
          out.dog(one.act, one.phase, one.x, one.y, one.z, one.turn, h.size, coatOf(threshold(h.seed, 34)), fade, g.high)
          met++
        }
        for (const b of round.balls) if (flight(b.path, t, ball)) out.ball(b.kind, ball[0], ball[1], ball[2], fade, g.high)
      }
      if (out.glow && elevation < 1)
        for (const g of glows) if (Math.hypot(g.x - view.x, g.z - view.z) < view.reach + g.long) out.glow(g.x, g.high, g.z, g.turn, g.long, g.across, g.tone, served(sim, 5) * (1 - daylight(elevation, 5)))
      if (out.light && elevation < 1)
        for (const l of lanterns) {
          if (Math.hypot(l.x - view.x, l.z - view.z) > view.reach) continue
          const k = served(sim, l.seed) * (1 - daylight(elevation, l.seed))
          if (k > 0) out.light(l.x, l.high, l.z, 7, k)
        }
      for (const cell of groups) {
        if (Math.hypot(cell.x - view.x, cell.z - view.z) > view.reach + cell.reach) continue
        for (const s of cell.stays) {
          if (Math.hypot(s.x - view.x, s.z - view.z) > view.reach || !within(view.pane, s.x - view.x, s.z - view.z, s.spot.high)) continue
          if (view.share < 1 && threshold(s.seed, 35) >= view.share) continue
          if (!(Math.abs(sim - s.again) < SECOND) || (s.fade > 0 && s.fade < 1)) look(s, sim, elevation)
          if (s.fade <= 0) continue
          const { spot, doing } = s
          one.act = s.act
          const beat = sim / s.every + s.off
          one.phase = beat - Math.floor(beat)
          one.look = s.look
          one.x = s.x
          one.z = s.z
          one.turn = s.turn
          one.size = s.size
          one.girth = s.girth
          one.child = s.child
          one.fade = s.fade
          one.floor = spot.high
          // His feet are on the ground, or, on a seat of another height than the stance has, where that puts them; a child's seat is as high as anyone's.
          const has = spot.seat === undefined ? 0 : (seat[s.act] ?? (s.act.endsWith('High') ? 0.74 : 0.46))
          one.y = spot.high + (spot.seat === undefined ? 0 : spot.do === 'lounger' ? 0.34 - 0.34 * s.size + (spot.seat - 0.34) : spot.seat - has * s.size)
          one.shade = spot.covered ? 'none' : doing.shade
          one.free = !!doing.free
          one.water = spot.water ?? NaN
          out.person(one)
          brings(s, s.fade, out)
          met++
        }
      }
      return met
    },
  }
}

// ---------------------------------------------------------------------------------------------
// Drawing them.
// ---------------------------------------------------------------------------------------------

const nothing = { positions: [], normals: [], colours: [], paint: [] }
/** What casts the shadow of someone who sits, and of someone who lies or kneels. */
const sits = { ...nothing, shade: [[0.18, 0.5, 0, 0.5, 0.16, 0.36], [0.3, 0.24, 0, 0.14, 0.48, 0.3], [0.01, 0.86, 0, 0.22, 0.62, 0.42], [0.04, 1.3, 0, 0.18, 0.26, 0.16]] as typeof bodyShade },
  lies = { ...nothing, shade: [[0.32, 0.42, 0, 1.0, 0.13, 0.36], [-0.2, 0.62, 0, 0.36, 0.42, 0.42], [-0.42, 0.98, 0, 0.2, 0.22, 0.17]] as typeof bodyShade }
/** A ball of one meter, in twenty faces. */
function sphere() {
  const g = new T.IcosahedronGeometry(0.5, 1)
  const positions = g.getAttribute('position').array
  g.dispose()
  const n = positions.length
  return { positions, normals: Array.from(positions, (v) => v * 2), colours: new Array<number>(n).fill(1), paint: new Array<number>(n / 3).fill(1), shade: [[0, 0, 0, 0.8, 0.8, 0.8]] as typeof bodyShade }
}
/** How large each ball is, in meters, and its color: of tennis, of the ball field, of basketball. */
const balls: [size: number, r: number, g: number, b: number][] = [[0.067, 0.6, 0.78, 0.06], [0.076, 0.9, 0.89, 0.85], [0.24, 0.6, 0.17, 0.035]]

/** The people in their places as something to draw: what a frame is told goes in at `update`, which answers how many are in the view. */
export function peopleInPlaces(from = data as unknown as PeoplePlaces): Crowd {
  const all = gathering(from)
  const own = (form: Form): Form => ({ ...form, cast: form.positions })
  const batch = batches(
    [
      ...Object.entries({ towel: towel(), bag: bag(), cooler: cooler(), parasol: parasol(), chair: beachChair(), bucket: bucket() } satisfies Record<Belonging, Form>).map(([key, form]) => ({ key, form: own(form), capacity: 40 })),
      { key: 'sits', form: sits, capacity: room },
      { key: 'lies', form: lies, capacity: 80 },
      { key: 'ball', form: sphere(), capacity: 24 },
    ],
    [
      { key: 'body', forms, poses: poses(), colors: closet(), head: headAt, shade: bodyShade, capacity: room },
      { key: 'dog', forms: [dogForm.near, dogForm.far], poses: dogPoses(), colors: dogColors(), head: [-9, 0], shade: dogShade, capacity: 40 },
    ],
    160,
  )
  batch.group.name = 'People in places'
  // Under the lamps of a court they are lit from above, which the sky's light at night does not do: so much of their own color is added.
  const lamps = { value: new T.Color(0, 0, 0) }
  const lit = new WeakSet<T.Material>()
  const light = (material: T.Material) => {
    if (lit.has(material)) return
    lit.add(material)
    const before = material.onBeforeCompile
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer)
      shader.uniforms.placeLamps = lamps
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 placeLamps;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * placeLamps * (0.62 + 0.38 * dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)));')
    }
    const key = material.customProgramCacheKey()
    material.customProgramCacheKey = () => key + '-places'
  }
  let scale = 1,
    now = 0,
    dark = 0,
    night = false,
    arrive = 1
  const up = new T.Vector3(0, 1, 0)
  // Who is about this frame, and how far from the middle of the view the last of them is who is drawn in full: a crowded terrace has more
  // people than a phone can draw every hand of, and those nearest the middle are the ones looked at.
  const about: Someone[] = []
  let met = 0,
    [cx, cz, full] = [0, 0, Infinity]
  const far: number[] = []
  const taker: Taker = {
    person: (p) => void (about[met] = Object.assign(about[met] ?? ({} as Someone), p), met++),
    thing(kind, x, y, z, turn, size, color, fade, floor) {
      batch.stand(kind, false, x, y, z, turn, 0, 0, size, color[0], color[1], color[2], fade * arrive, floor === floor ? floor : y, 0, floor === floor ? 1 : 0)
    },
    light(x, y, z, wide, fade) {
      const k = fade * dark
      batch.glow(x, y + 0.05, z, 0, wide, wide, 0.34 * k, 0.24 * k, 0.12 * k)
      batch.glow(x, y + 0.86, z, 0, 0.42, 0.42, 0.95 * k, 0.74 * k, 0.42 * k, soft.lamp)
    },
    glow(x, y, z, turn, long, across, tone, fade) {
      const k = fade * dark
      batch.glow(x, y, z, turn, long, across, tone[0] * k, tone[1] * k, tone[2] * k)
    },
    dog(act, phase, x, y, z, turn, size, coat, fade, floor) {
      batch.bend('dog', scale * size >= 10 ? 0 : 1, act, phase, coat, 0, 1, x, y, z, turn, 0, 0, size, fade * arrive, floor)
    },
    ball(kind, x, y, z, fade, floor) {
      const [size, r, g, b] = balls[kind]
      // A tennis ball is a dot: it is never drawn less than two pixels across.
      batch.stand('ball', false, x, y, z, 0, 0, 0, Math.max(size, Math.min(0.2, 2.2 / scale)), r, g, b, fade * arrive, floor)
    },
  }
  const draw = (p: Someone) => {
    // From afar whoever is in the open is drawn up to a fifth larger, as the walkers on the street are drawn larger still.
    const size = p.size * (p.free ? clamp(11 / (1.76 * scale), 1, 1.2) : 1)
    const crisp = scale >= shaped
    const wet = p.water === p.water
    // Close to, his shadow is his own; from afar that of someone who stands, who sits or who lies.
    batch.bend('body', scale * size >= 17 && (p.x - cx) ** 2 + (p.z - cz) ** 2 <= full ? 0 : scale * size >= 7 ? 1 : 2, p.act, p.phase, p.look, p.girth, p.child ? childHead(p.size) : 1, p.x, p.y, p.z, p.turn, 0, 0, size, p.fade * arrive, wet ? p.water : p.floor, 0, crisp ? p.shade !== 'none' : p.shade === 'stand', wet && crisp)
    if (!crisp && (p.shade === 'sit' || p.shade === 'lie')) batch.stand(p.shade === 'sit' ? 'sits' : 'lies', false, p.x, p.y, p.z, p.turn, 0, 0, size, 1, 1, 1, p.fade * arrive * (night ? 0.5 : 1), p.floor)
    if (wet && crisp && scale >= 9) {
      // The water about someone who stands in it goes out in rings, one after another; a swimmer leaves a streak of foam behind him.
      const k = 0.17 * p.fade * arrive * (1 - 0.8 * dark)
      if (p.act === 'crawl') batch.glow(p.x - Math.cos(p.turn) * 0.9 * size, p.water + 0.03, p.z + Math.sin(p.turn) * 0.9 * size, p.turn, 1.9 * size, 0.8 * size, 1.9 * k, 1.95 * k, 1.9 * k)
      else {
        const out = (now / 2600 + p.x * 0.37 + p.z * 0.61) % 1
        const [wide, bright] = [0.9 + 1.3 * out, k * Math.min(1, out * 6) * (1 - out) * 1.7]
        batch.glow(p.x, p.water + 0.03, p.z, 0, wide * size, wide * size, bright, bright * 1.03, bright, soft.ring)
      }
    }
  }
  let empty = true
  const clear = () => {
    batch.begin(up, 0)
    batch.end()
    empty = true
  }
  return {
    group: batch.group,
    cost: batch.cost,
    /** Stands everyone in the view, and returns how many there are. */
    update(sim: number, look: Look): number {
      if (look.scale < nearFrom) {
        if (!empty) clear()
        return 0
      }
      scale = look.scale
      arrive = look.arrive
      now = sim
      dark = look.dark
      night = look.shade <= 0.01 && look.dark > 0.2
      // After dark whoever is there stands under lamps, and has his own faint shadow at his feet.
      batch.begin(night ? up : look.sun, night ? 0.3 * look.dark : look.shade, look.scale >= shaped, look.x, look.z, night)
      lamps.value.setRGB(0.52, 0.5, 0.45).multiplyScalar(look.dark)
      met = 0
      const n = all.each(sim, look, taker)
      ;[cx, cz, full] = [look.x, look.z, Infinity]
      if (met > most) {
        far.length = 0
        for (let i = 0; i < met; i++) far.push((about[i].x - cx) ** 2 + (about[i].z - cz) ** 2)
        full = far.sort((a, b) => a - b)[most - 1]
      }
      for (let i = 0; i < met; i++) draw(about[i])
      batch.end()
      for (const mesh of batch.group.children as T.Mesh[]) {
        if (mesh.name === 'sits' || mesh.name === 'lies') mesh.visible = false
        else if (mesh.material instanceof T.MeshLambertMaterial) light(mesh.material)
      }
      empty = n === 0
      return n
    },
    clear,
    dispose: batch.dispose,
  }
}
