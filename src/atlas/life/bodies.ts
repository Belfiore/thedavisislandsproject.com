// What people do who stay at one place: how they stand, throw, serve, sit, swim and dig, what they
// hold while they do it, and what they wear for it. places.ts says who is where and when.
//
// The body, its bones and its clothes are the ones everyone on the map has (figure.ts), drawn by
// the same instances (batch.ts). Three bones are added to its thirteen: `held`, for what is in the
// hands, which may be turned on its own as a bat is; `rest`, for what stands before someone who
// sits, a plate and a glass; and `tip`, from which a fishing line hangs. What is held is a part
// like a sleeve: someone who does not hold it has no color for it, and it is folded away.
//
// An act that is done once, a serve or a throw, is a few stances with a curve through them. It
// begins and ends in one of a few hubs, standing at ease or ready to run, and a `bridge` leads from
// one hub to another, so that nobody jumps from one thing he does to the next.
//
// Nobody here is anyone. The movements are the ordinary ones of each thing; none was filmed or measured.
//
// Pure: no three.js but for reading colors, no clock.
import { Color } from 'three'
import { act, acts as common, add, Bender, body, bone, bones, by, childHead, dress, headBone, jointsAt, parts, rowsOf, turned, wardrobe, type Act, type Bent, type Part, type Q, type Stance, type Table, type V, type Wear } from './figure'
import { dogTable } from './companions'

const [HIPS, CHEST, FORE_L, FORE_R] = [0, 1, 4, 6]
/** The bones that are added to the body's own. */
const HELD = bones.length,
  REST = bones.length + 1,
  TIP = bones.length + 2
const boneCount = bones.length + 3

const wave = (t: number) => Math.sin(t * Math.PI * 2),
  eased = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))

// ---------------------------------------------------------------------------------------------
// Acts through a few stances.
// ---------------------------------------------------------------------------------------------

/** A stance with every number given, and which way what is held points (`way`) and faces (`flat`). */
type Whole = { hips: V; tilt: V; chest: V; head: V; left: V; right: V; footL: V; footR: V; toes: V; splay: V; bend: V; way: V; flat: V }
type Key = Partial<Whole>
const ease: Whole = { hips: [0, 0.905, 0.02], tilt: [0, 0.05, 0], chest: [0.02, -0.06, 0], head: [0.02, 0, 0], left: [0.07, 0.885, -0.25], right: [0.09, 0.89, 0.25], footL: [0.05, 0.085, -0.13], footR: [-0.03, 0.085, 0.1], toes: [0, 0, 0], splay: [0.35, 0.18, 0], bend: [0, 0.25, 0], way: [0.5, -0.86, 0.1], flat: [0, 0, 1] }
/** Ready: knees bent, weight forward, the hands before the body. */
const ready: Whole = { ...ease, hips: [-0.03, 0.8, 0], tilt: [0.3, 0, 0], chest: [0.16, 0, 0], head: [-0.36, 0, 0], left: [0.4, 0.98, -0.07], right: [0.36, 0.92, 0.13], footL: [0.04, 0.085, -0.27], footR: [0.04, 0.085, 0.27], splay: [0.25, 0.25, 0], bend: [0.35, 0.5, 0], way: [0.62, 0.62, -0.42] }

type Deed = Act & { held?: (phase: number) => { way: V; flat: V }; /** What stands before them, ahead, up and right. */ rest?: V }
const names = Object.keys(ease) as (keyof Whole)[]
const toStance = (w: Whole): Stance => ({ hips: w.hips, tilt: w.tilt, chest: w.chest, head: w.head, hands: [w.left, w.right], feet: [w.footL, w.footR], toes: [w.toes[0], w.toes[1]], splay: [w.splay[0], w.splay[1]], knees: w.bend[0], elbows: w.bend[1] })
/**
 * An act that goes through stances at given shares of its time, on a smooth curve. Each stance is
 * what differs from `from`, the hub it begins and ends in. The first is the hub itself, at 0.
 */
function through(steps: number, from: Whole, keys: [t: number, key: Key][], rest?: V): Deed {
  const whole: [number, Whole][] = [[0, from], ...keys.map(([t, k]): [number, Whole] => [t, { ...from, ...k }])]
  const n = whole.length
  const at = (phase: number): Whole => {
    let i = 0
    while (i + 1 < n && whole[i + 1][0] <= phase) i++
    const point = (k: number): [number, Whole] => (k < 0 ? [whole[0][0] - 0.1, from] : k >= n ? [1 + (k - n) * 0.1, from] : whole[k])
    const [p0, p1, p2, p3] = [point(i - 1), point(i), point(i + 1), point(i + 2)]
    const long = p2[0] - p1[0],
      u = (phase - p1[0]) / long
    const [u2, u3] = [u * u, u * u * u]
    const out = {} as Whole
    for (const name of names)
      out[name] = [0, 1, 2].map((c) => {
        const [a, b, d, e] = [p0[1][name][c], p1[1][name][c], p2[1][name][c], p3[1][name][c]]
        // The curve leaves each stance toward the next but one; at the hub it comes to rest.
        const m1 = i === 0 ? 0 : (((d - a) / (p2[0] - p0[0])) * long * 0.8),
          m2 = i + 1 >= n ? 0 : (((e - b) / (p3[0] - p1[0])) * long * 0.8)
        return b * (2 * u3 - 3 * u2 + 1) + m1 * (u3 - 2 * u2 + u) + d * (-2 * u3 + 3 * u2) + m2 * (u3 - u2)
      }) as V
    return out
  }
  return { steps, at: (t) => toStance(at(t)), held: (t) => at(t), rest }
}
/** Something kept up, as a function of its phase. */
const kept = (steps: number, from: Whole, at: (t: number) => Key, rest?: V): Deed => {
  const whole = (t: number): Whole => ({ ...from, ...at(t) })
  return { steps, at: (t) => toStance(whole(t)), held: whole, rest }
}
const lean = (w: Whole, by: Partial<Record<keyof Whole, V>>): Key => Object.fromEntries(Object.entries(by).map(([k, v]) => [k, add(w[k as keyof Whole], v as V)])) as Key

// Sitting, on a seat of a height; the feet on the ground, or on the rung of a stool.
const seated = (high: number, ahead = 0.4, rung = 0.085): Whole => ({ ...ease, hips: [-0.02, high + 0.09, 0], tilt: [0, 0, 0], chest: [0.04, 0, 0], head: [0, 0, 0], left: [0.27, high + 0.21, -0.13], right: [0.26, high + 0.21, 0.14], footL: [ahead, rung, -0.11], footR: [ahead - 0.07, rung, 0.12], splay: [0.1, 0.1, 0], bend: [0.05, 0.35, 0], way: [0.2, 1, 0], flat: [1, 0, 0] })
const chair = seated(0.46, 0.3),
  stool = seated(0.74, 0.26, 0.33),
  low = seated(0.36, 0.46)
/** At a table: talking, eating, drinking, listening. `top` is the height of the table over the ground. */
const atTable = (seat: Whole, top: number): Record<string, Deed> => {
  const on: Whole = { ...seat, chest: [0.12, 0, 0], left: [0.3, top + 0.045, -0.17], right: [0.31, top + 0.045, 0.17] }
  const plate: V = [0.47, top, 0]
  return {
    chat: kept(14, on, (t) => ({ chest: [0.1, 0, 0.1 * wave(t)], head: [0.02 + 0.03 * wave(t * 2), 0, 0.3 * wave(t)], right: [0.36 + 0.04 * wave(t * 3), top + 0.18 + 0.06 * wave(t * 2), 0.2 + 0.05 * wave(t)] }), plate),
    dine: kept(14, on, (t) => {
      const up = eased(wave(t) * 1.8)
      return { chest: [0.2 - 0.05 * up, 0, 0.02 * wave(t)], head: [0.16 - 0.12 * up, 0, 0.05 * wave(t)], right: [0.4 - 0.2 * up, top + 0.05 + 0.37 * up, 0.12 - 0.06 * up], left: [0.36, top + 0.05, -0.14] }
    }, plate),
    sip: kept(14, on, (t) => {
      const up = eased(wave(t) * 2 - 0.6)
      return { chest: [0.06 - 0.06 * up, 0, 0.04 * wave(t)], head: [-0.1 * up, 0, 0.22 * wave(t + 0.25) * (1 - up)], right: [0.38 - 0.16 * up, top + 0.09 + 0.36 * up, 0.16 - 0.08 * up], way: [0.05 - 0.75 * up, 1 - 0.3 * up, 0] }
    }, plate),
    listen: kept(14, on, (t) => ({ chest: [0.03, 0, 0.05 * wave(t)], head: [0.02 + 0.04 * wave(t * 2), 0, 0.3 * wave(t)], left: [0.3, top + 0.05, -0.1], right: [0.31, top + 0.05, 0.05] }), plate),
  }
}
const named = (after: string, all: Record<string, Deed>) => Object.fromEntries(Object.entries(all).map(([k, v]) => [k + after, v]))

// In the water the hips are where the water is: the place of a swimmer is the water's surface.
const swim: Whole = { ...ease, hips: [0, -0.07, 0], tilt: [1.52, 0, 0], chest: [0, 0, 0], head: [-0.35, 0, 0], left: [0.9, -0.02, -0.2], right: [0.9, -0.02, 0.2], footL: [-0.86, -0.1, -0.08], footR: [-0.86, -0.1, 0.08], toes: [2.7, 2.7, 0], splay: [0, 0, 0], bend: [0, 0.8, 0] }
/** The wrist of an arm in the crawl: forward through the air, back under the water. */
const stroke = (t: number, side: number): V => {
  const a = t * Math.PI * 2
  return [0.5 + 0.5 * Math.cos(a), -0.1 + (Math.sin(a) > 0 ? 0.36 : 0.42) * Math.sin(a), side * (0.2 + 0.1 * Math.max(0, Math.sin(a)))]
}
const afloat: Whole = { ...ease, hips: [0, -0.52, 0], tilt: [0.1, 0, 0], left: [0.4, -0.12, -0.42], right: [0.4, -0.12, 0.42], footL: [0.1, -1.25, -0.16], footR: [-0.12, -1.22, 0.16], bend: [0.3, 0.6, 0] }

// On the ground.
const kneeling: Whole = { ...ease, hips: [-0.16, 0.36, 0], tilt: [0.45, 0, 0], chest: [0.35, 0, 0], head: [-0.05, 0, 0], left: [0.42, 0.14, -0.16], right: [0.44, 0.13, 0.14], footL: [-0.36, 0.08, -0.13], footR: [-0.34, 0.08, 0.13], toes: [1.35, 1.35, 0], bend: [0.1, 0.35, 0], way: [0.75, -0.65, 0], flat: [0, 0, 1] }
const squatting: Whole = { ...ease, hips: [-0.24, 0.3, 0], tilt: [0.42, 0, 0], chest: [0.12, 0, 0], head: [-0.42, 0, 0], left: [0.46, 0.62, -0.06], right: [0.12, 0.42, 0.24], footL: [0, 0.085, -0.24], footR: [-0.05, 0.085, 0.24], toes: [0.35, 0.35, 0], splay: [0.5, 0.5, 0], bend: [0.7, 0.4, 0] }
const lying: Whole = { ...ease, hips: [0, 0.13, 0], tilt: [-1.52, 0, 0], chest: [0, 0, 0], head: [0.12, 0, 0], left: [-0.16, 0.08, -0.32], right: [-0.16, 0.08, 0.32], footL: [0.86, 0.09, -0.12], footR: [0.86, 0.09, 0.12], toes: [-1.3, -1.3, 0], bend: [0, 0.5, 0] }
/** Along a lounger: the seat 0.34 m up, the legs out on it and the back against its raised end. */
const reclined: Whole = { ...ease, hips: [0, 0.45, 0], tilt: [-0.75, 0, 0], chest: [-0.14, 0, 0], head: [0.3, 0, 0], left: [0.16, 0.5, -0.27], right: [0.17, 0.5, 0.27], footL: [0.84, 0.41, -0.11], footR: [0.84, 0.41, 0.12], toes: [-1.2, -1.2, 0], bend: [0, 0.45, 0], way: [0, 1, 0] }

// A bat over the shoulder, side on to the pitcher, who is off his left.
const batting: Whole = { ...ready, hips: [0, 0.84, 0.05], tilt: [0.12, 0, 0], chest: [0.1, 0, -0.25], head: [-0.1, 0, 1.15], left: [0.14, 1.3, 0.2], right: [0.1, 1.38, 0.26], footL: [0.02, 0.085, -0.3], footR: [0, 0.085, 0.3], way: [-0.35, 0.9, 0.2], flat: [1, 0, 0] }
const fishing: Whole = { ...ease, left: [0.4, 1.12, -0.02], right: [0.22, 1.0, 0.12], head: [0.12, 0, 0], way: [0.82, 0.57, -0.08], flat: [0, 0, 1] }
const raking: Whole = { ...ease, hips: [-0.02, 0.88, 0], tilt: [0.16, 0, 0], chest: [0.14, 0, 0], head: [0.2, 0, 0], left: [0.44, 0.98, -0.02], right: [0.22, 1.2, 0.14], way: [0.62, -0.78, -0.1], flat: [0, 0, 1], footL: [0.18, 0.085, -0.14], footR: [-0.16, 0.085, 0.14] }

/** Everything there is to do at a place that is not among the ordinary acts of the street. */
const deeds = {
  // Standing about.
  ready: kept(16, ready, (t) => ({ ...lean(ready, { hips: [0, 0.012 * wave(t * 2), 0.035 * wave(t)], chest: [0, 0, 0.05 * wave(t)] }) })),
  wavehi: through(20, ease, [[0.2, { right: [0.12, 1.78, 0.34], chest: [0, 0, 0.1] }], [0.35, { right: [0.12, 1.8, 0.5] }], [0.5, { right: [0.12, 1.8, 0.26] }], [0.65, { right: [0.12, 1.8, 0.5] }], [0.8, { right: [0.12, 1.78, 0.32] }]]),
  clap: kept(12, { ...ease, chest: [0.08, 0, 0] }, (t) => ({ left: [0.33, 1.22, -0.05 - 0.05 * (1 + wave(t * 2))], right: [0.33, 1.22, 0.03 + 0.05 * (1 + wave(t * 2))] })),
  /** Before the pitch, as a fielder waits: hands on the knees, and up again. */
  crouch: through(16, ready, [[0.3, { hips: [-0.16, 0.76, 0], tilt: [0.62, 0, 0], chest: [0.2, 0, 0], head: [-0.66, 0, 0], left: [0.2, 0.6, -0.25], right: [0.2, 0.6, 0.25], bend: [0.35, 0.8, 0] }], [0.7, { hips: [-0.15, 0.77, 0], tilt: [0.6, 0, 0], chest: [0.2, 0, 0], head: [-0.64, 0, 0.1], left: [0.2, 0.61, -0.25], right: [0.2, 0.61, 0.25], bend: [0.35, 0.8, 0] }]]),
  // To the side with the feet apart and together again, facing the net: one round is two steps of 0.45 m.
  shuffle: kept(16, ready, (t) => {
    const apart = Math.sin(t * Math.PI * 2),
      lift = (u: number) => 0.06 * Math.max(0, Math.sin(u * Math.PI * 2))
    return { ...lean(ready, { hips: [0, 0.025 * Math.abs(wave(t * 2)), 0] }), footL: [0.04, 0.085 + lift(t + 0.1), -0.27 + 0.13 * (1 - Math.cos(t * Math.PI * 2)) * 0.6 - 0.05 * apart], footR: [0.04, 0.085 + lift(t + 0.6), 0.27 - 0.13 * (1 - Math.cos(t * Math.PI * 2)) * 0.6 - 0.05 * apart] }
  }),
  // Tennis. The racket meets the ball at `meets`.
  forehand: through(26, ready, [
    [0.2, { hips: [-0.04, 0.84, 0.04], tilt: [0.12, 0, -0.5], chest: [0.05, 0, -0.55], head: [-0.1, 0, 0.9], right: [-0.24, 1.12, 0.62], left: [0.34, 1.2, 0.1], way: [-0.75, 0.6, 0.3], footL: [0.16, 0.085, -0.2] }],
    [0.42, { hips: [0.05, 0.83, 0], tilt: [0.12, 0, 0.05], chest: [0.08, 0, 0.12], head: [-0.05, 0, -0.1], right: [0.42, 0.98, 0.44], left: [0.08, 1.22, -0.36], way: [0.3, 0.04, 0.95], footL: [0.2, 0.085, -0.24], footR: [-0.1, 0.1, 0.24] }],
    [0.6, { hips: [0.05, 0.86, -0.02], tilt: [0.08, 0, 0.3], chest: [0.06, 0, 0.6], head: [-0.05, 0, -0.75], right: [0.22, 1.5, -0.2], left: [0.12, 1.16, -0.36], way: [-0.45, 0.35, -0.82], footL: [0.2, 0.085, -0.24], footR: [-0.12, 0.12, 0.2], toes: [0, 0.4, 0] }],
  ]),
  backhand: through(26, ready, [
    [0.2, { hips: [-0.04, 0.83, -0.04], tilt: [0.14, 0, 0.5], chest: [0.06, 0, 0.6], head: [-0.1, 0, -0.95], right: [-0.02, 1.0, -0.42], left: [-0.1, 1.06, -0.44], way: [-0.72, 0.55, -0.42], footR: [0.18, 0.085, 0.18] }],
    [0.42, { hips: [0.05, 0.82, 0], tilt: [0.14, 0, 0], chest: [0.1, 0, 0], head: [-0.08, 0, 0.05], right: [0.46, 0.94, -0.2], left: [0.43, 0.97, -0.29], way: [0.28, 0.05, -0.96], footR: [0.22, 0.085, 0.2], footL: [-0.1, 0.1, -0.24] }],
    [0.6, { hips: [0.04, 0.86, 0.02], tilt: [0.08, 0, -0.3], chest: [0.06, 0, -0.5], head: [-0.05, 0, 0.7], right: [0.24, 1.42, 0.28], left: [0.24, 1.38, 0.2], way: [-0.4, 0.5, 0.76], footR: [0.2, 0.085, 0.2], footL: [-0.12, 0.12, -0.2], toes: [0.4, 0, 0] }],
  ]),
  serve: through(38, ready, [
    [0.14, { hips: [0, 0.89, 0], tilt: [0.05, 0, -0.7], chest: [0.05, 0, -0.1], head: [0, 0, 0.75], left: [0.36, 1.05, 0], right: [0.28, 1.0, 0.1], way: [0.8, 0.55, 0.1], footL: [0.18, 0.085, -0.16], footR: [-0.2, 0.085, 0.18] }],
    [0.34, { hips: [0.04, 0.87, 0], tilt: [-0.04, 0, -0.8], chest: [-0.06, -0.12, -0.2], head: [-0.4, 0, 0.8], left: [0.3, 1.92, -0.1], right: [-0.36, 1.2, 0.36], way: [-0.5, 0.82, 0.2], footL: [0.18, 0.085, -0.16], footR: [-0.16, 0.085, 0.16] }],
    [0.48, { hips: [0.1, 0.82, 0], tilt: [-0.12, 0, -0.75], chest: [-0.12, -0.2, -0.2], head: [-0.5, 0, 0.8], left: [0.3, 1.95, -0.1], right: [-0.24, 1.62, 0.34], way: [-0.35, 0.9, 0.15], footL: [0.18, 0.085, -0.16], footR: [0, 0.1, 0.02], bend: [0.2, 0.6, 0] }],
    [0.6, { hips: [0.18, 0.99, -0.02], tilt: [0.12, 0, -0.1], chest: [0.12, -0.2, 0.05], head: [-0.45, 0, 0.1], left: [0.3, 1.2, -0.22], right: [0.42, 2.02, 0.14], way: [0.2, 0.98, -0.02], footL: [0.18, 0.15, -0.14], footR: [-0.05, 0.16, 0.06], toes: [0.7, 0.7, 0] }],
    [0.74, { hips: [0.2, 0.84, 0], tilt: [0.42, 0, 0.35], chest: [0.3, 0, 0.35], head: [-0.4, 0, -0.5], left: [0.32, 1.02, -0.24], right: [0.42, 0.78, -0.34], way: [-0.2, -0.75, -0.6], footL: [0.3, 0.085, -0.14], footR: [-0.2, 0.24, 0.1], toes: [0, 0.8, 0] }],
  ]),
  volley: through(20, ready, [[0.25, { right: [0.26, 1.24, 0.34], chest: [0.1, 0, -0.25], way: [0.15, 0.85, 0.4] }], [0.45, { hips: [0.1, 0.8, 0], right: [0.52, 1.16, 0.2], chest: [0.16, 0, 0.1], way: [0.3, 0.8, 0.5], footR: [0.3, 0.085, 0.2] }]]),
  // The ball field.
  pitch: through(36, ease, [
    [0.12, { hips: [0, 0.915, 0], tilt: [0, 0, -0.9], chest: [0, 0, 0], head: [0, 0, 0.95], left: [0.2, 1.22, -0.05], right: [0.18, 1.2, 0.05], footL: [0.08, 0.085, -0.12], footR: [-0.08, 0.085, 0.12] }],
    [0.3, { hips: [-0.04, 0.93, 0.04], tilt: [-0.1, 0, -1.25], chest: [0, 0, 0], head: [0, 0, 1.25], left: [0.22, 1.24, 0], right: [0.16, 1.18, 0.12], footL: [0.3, 0.72, -0.05], footR: [-0.05, 0.085, 0.08], toes: [0.6, 0, 0] }],
    [0.44, { hips: [0.36, 0.76, 0], tilt: [0, 0, -1.15], chest: [0.02, 0, -0.1], head: [0, 0, 1.2], left: [0.82, 1.18, -0.1], right: [-0.2, 1.2, 0.3], footL: [0.86, 0.12, -0.04], footR: [-0.16, 0.1, 0.06], bend: [0.1, 0.8, 0] }],
    [0.55, { hips: [0.56, 0.74, 0], tilt: [0.16, 0, -0.1], chest: [0.2, -0.2, 0.05], head: [-0.2, 0, 0.1], left: [0.62, 1.1, -0.34], right: [0.78, 1.72, 0.32], footL: [0.96, 0.085, -0.06], footR: [-0.1, 0.16, 0.06], toes: [0, 1.0, 0], bend: [0.1, 0.8, 0] }],
    [0.68, { hips: [0.68, 0.72, 0], tilt: [0.6, 0, 0.3], chest: [0.3, 0, 0.3], head: [-0.6, 0, -0.4], left: [0.7, 0.95, -0.34], right: [1.0, 0.62, -0.22], footL: [0.96, 0.085, -0.06], footR: [0.3, 0.42, 0.26], toes: [0, 1.2, 0] }],
    [0.84, { ...ready, hips: [0.5, 0.82, 0], footL: [0.62, 0.085, -0.2], footR: [0.45, 0.12, 0.24] }],
  ]),
  batready: kept(20, batting, (t) => lean(batting, { left: [0, 0.015 * wave(t * 2), 0.012 * wave(t)], right: [0, 0.015 * wave(t * 2), 0.012 * wave(t)], way: [0.12 * wave(t), 0, 0.12 * Math.cos(t * Math.PI * 2)], hips: [0, 0.01 * wave(t), 0.02 * wave(t)] })),
  swing: through(32, { ...batting, way: [-0.35, 0.9, 0.32], left: [0.14, 1.3, 0.2], right: [0.1, 1.38, 0.26] }, [
    [0.2, { hips: [0, 0.84, 0.12], chest: [0.1, 0, -0.45], head: [-0.1, 0, 1.3], left: [0.02, 1.3, 0.32], right: [-0.04, 1.38, 0.36], footL: [0.04, 0.16, -0.24], way: [-0.2, 0.95, 0.35] }],
    [0.4, { hips: [0.02, 0.82, -0.06], tilt: [0.14, 0, 0.55], chest: [0.12, 0, 0.35], head: [0.1, 0, 0.1], left: [0.48, 1.0, -0.12], right: [0.44, 1.02, -0.04], footL: [0.04, 0.085, -0.42], footR: [0, 0.11, 0.26], toes: [0, 0.6, 0], way: [0.86, -0.05, -0.5] }],
    [0.56, { hips: [0.02, 0.84, -0.08], tilt: [0.05, 0, 1.0], chest: [0.02, 0, 0.7], head: [0, 0, -0.55], left: [-0.06, 1.36, -0.4], right: [0.02, 1.4, -0.36], footL: [0.04, 0.085, -0.42], footR: [0.02, 0.14, 0.22], toes: [0, 0.9, 0], way: [-0.85, 0.35, -0.25] }],
    [0.76, { hips: [0.01, 0.86, 0], left: [0.1, 1.24, 0.04], right: [0.08, 1.32, 0.1], way: [-0.3, 0.9, -0.2] }],
  ]),
  squat: kept(16, squatting, (t) => lean(squatting, { left: [0, 0.02 * wave(t), 0], hips: [0, 0.006 * wave(t), 0.01 * wave(t)] })),
  // Up with the glove, and down again.
  catch: through(20, ease, [[0.4, { left: [0.5, 1.42, -0.06], right: [0.36, 1.32, 0.12], chest: [0.06, 0, 0], tilt: [0.05, 0, 0] }], [0.55, { left: [0.36, 1.3, -0.04], right: [0.32, 1.28, 0.06] }]]),
  scoop: through(20, ready, [[0.42, { hips: [-0.16, 0.5, 0], tilt: [0.85, 0, 0], chest: [0.45, 0, 0], head: [-0.6, 0, 0], left: [0.52, 0.16, -0.04], right: [0.46, 0.24, 0.14], footL: [0.1, 0.085, -0.3], footR: [0.02, 0.085, 0.3] }], [0.62, { hips: [-0.08, 0.68, 0], left: [0.38, 0.88, -0.06], right: [0.36, 0.9, 0.06] }]]),
  // From ready, a throw over the shoulder: the ball leaves the hand at `meets`.
  throw: through(26, ready, [
    [0.24, { hips: [-0.06, 0.88, 0.02], tilt: [0, 0, -0.9], chest: [0, 0, -0.2], head: [0, 0, 1.05], left: [0.4, 1.36, -0.3], right: [-0.34, 1.4, 0.3], footL: [0.28, 0.12, -0.14], footR: [-0.14, 0.085, 0.14], bend: [0.1, 0.9, 0] }],
    [0.46, { hips: [0.14, 0.86, 0], tilt: [0.16, 0, 0.05], chest: [0.14, -0.1, 0.05], head: [-0.1, 0, -0.05], left: [0.2, 1.08, -0.34], right: [0.42, 1.76, 0.26], footL: [0.36, 0.085, -0.14], footR: [-0.16, 0.12, 0.14], toes: [0, 0.8, 0], bend: [0.1, 0.9, 0] }],
    [0.62, { hips: [0.2, 0.82, 0], tilt: [0.4, 0, 0.4], chest: [0.2, 0, 0.3], head: [-0.4, 0, -0.5], left: [0.16, 0.98, -0.32], right: [0.5, 0.86, -0.2], footL: [0.36, 0.085, -0.14], footR: [0.02, 0.2, 0.2], toes: [0, 0.9, 0] }],
  ]),
  // Basketball. The ball leaves the hand, and comes back to it, at the top of each round.
  dribble: kept(16, { ...ready, tilt: [0.28, 0, 0.1], head: [-0.36, 0, -0.1], left: [0.3, 1.02, -0.3] }, (t) => ({ right: [0.34, 0.98 + 0.16 * Math.cos(t * Math.PI * 2), 0.32], hips: [0, 0.83 + 0.012 * wave(t * 2), 0.02 * wave(t)] })),
  shoot: through(24, ready, [
    [0.22, { hips: [-0.06, 0.72, 0], left: [0.38, 1.2, -0.06], right: [0.34, 1.16, 0.12] }],
    [0.46, { hips: [0.02, 1.02, 0], tilt: [0.02, 0, 0], chest: [0, 0, 0], head: [-0.3, 0, 0], left: [0.28, 1.86, -0.12], right: [0.36, 2.02, 0.12], footL: [0.02, 0.2, -0.16], footR: [0.02, 0.2, 0.16], toes: [0.9, 0.9, 0], bend: [0, 0.3, 0] }],
    [0.64, { hips: [0.02, 0.9, 0], tilt: [0.05, 0, 0], chest: [0.04, 0, 0], head: [-0.25, 0, 0], left: [0.3, 1.6, -0.2], right: [0.5, 1.84, 0.12], footL: [0.02, 0.085, -0.2], footR: [0.02, 0.085, 0.2] }],
  ]),
  // The ball in both hands before the chest, and pushed away.
  pass: through(24, ready, [[0.25, { left: [0.3, 1.18, -0.13], right: [0.3, 1.18, 0.13] }], [0.5, { hips: [0.05, 0.84, 0], left: [0.6, 1.26, -0.12], right: [0.6, 1.26, 0.12], footR: [0.2, 0.085, 0.2] }]]),
  guard: kept(16, ready, (t) => ({ ...lean(ready, { hips: [0, 0.01 * wave(t * 2), 0.05 * wave(t)] }), left: [0.36, 1.3 + 0.06 * wave(t), -0.46], right: [0.36, 1.3 - 0.06 * wave(t), 0.46] })),
  // Children.
  climb: kept(16, { ...ease, tilt: [0.2, 0, 0], head: [-0.2, 0, 0] }, (t) => ({ hips: [0, 0.88 + 0.02 * wave(t * 2), 0], left: [0.38, 1.32 + 0.2 * wave(t), -0.2], right: [0.38, 1.32 - 0.2 * wave(t), 0.2], footL: [0.16 + 0.06 * wave(t), 0.24 + 0.16 * wave(t), -0.12], footR: [0.16 - 0.06 * wave(t), 0.24 - 0.16 * wave(t), 0.12] })),
  slide: kept(8, { ...ease, hips: [0, 0.14, 0], tilt: [-0.3, 0, 0], chest: [0.05, 0, 0], head: [0.2, 0, 0] }, (t) => ({ left: [0.24, 0.42 + 0.03 * wave(t), -0.34], right: [0.24, 0.42 - 0.03 * wave(t), 0.34], footL: [0.76, 0.12, -0.12], footR: [0.76, 0.12, 0.12], toes: [-0.9, -0.9, 0] })),
  rock: kept(16, { ...seated(0.5, 0.18), hips: [-0.04, 0.6, 0] }, (t) => ({ tilt: [0.22 * wave(t), 0, 0], left: [0.34, 0.9 - 0.05 * wave(t), -0.16], right: [0.34, 0.9 - 0.05 * wave(t), 0.16], head: [-0.15 * wave(t), 0, 0] })),
  play: kept(20, kneeling, (t) => ({ left: [0.46 + 0.05 * wave(t), 0.13 + 0.05 * Math.max(0, wave(t * 2)), -0.18], right: [0.44 - 0.07 * wave(t), 0.12 + 0.08 * Math.max(0, -wave(t * 2)), 0.12], head: [0.08 + 0.05 * wave(t), 0, 0.2 * wave(t)] })),
  hop: kept(16, { ...ease, hips: [0, 0.9, 0], footL: [0, 0.085, -0.1], footR: [0, 0.085, 0.1] }, (t) => {
    const up = Math.max(0, wave(t)) * 0.22,
      dip = Math.max(0, -wave(t)) * 0.12
    return { hips: [0, 0.9 + up - dip, 0], left: [0.12, 1.2 + up * 2.4, -0.42], right: [0.12, 1.2 + up * 2.4, 0.42], footL: [0, 0.085 + up, -0.12], footR: [0, 0.085 + up, 0.12], toes: [up * 4, up * 4, 0] }
  }),
  // At the pool and in the bay.
  crawl: kept(20, swim, (t) => ({ tilt: [1.5, 0.28 * wave(t), 0], head: [-0.2, 0, 0.75 * Math.max(0, wave(t + 0.1))], right: stroke(t, 1), left: stroke(t + 0.5, -1), footL: [-0.85, -0.1 + 0.08 * wave(t * 3), -0.08], footR: [-0.85, -0.1 - 0.08 * wave(t * 3), 0.08] })),
  float: kept(12, afloat, (t) => ({ left: [0.36 + 0.12 * wave(t), -0.09, -0.42 - 0.1 * wave(t + 0.25)], right: [0.36 + 0.12 * wave(t), -0.09, 0.42 + 0.1 * wave(t + 0.25)], head: [0, 0, 0.35 * wave(t)], hips: [0, -0.52 + 0.02 * wave(t * 2), 0] })),
  // Standing in water up to the waist or the knees: the ground is under it, so the place is the bottom.
  wade: kept(20, ease, (t) => ({ hips: [0, 0.9, 0.03 * wave(t)], left: [0.22 + 0.06 * wave(t), 1.02, -0.42], right: [0.22 - 0.06 * wave(t), 1.02, 0.42], head: [0.1, 0, 0.4 * wave(t)], chest: [0.03, 0, 0.12 * wave(t)], footL: [0.02, 0.085, -0.16], footR: [0.02, 0.085, 0.16] })),
  splash: kept(16, ease, (t) => ({ tilt: [0.2, 0, 0], left: [0.5 + 0.16 * wave(t), 0.96 + 0.14 * Math.max(0, wave(t + 0.2)), -0.24], right: [0.5 - 0.16 * wave(t), 0.96 + 0.14 * Math.max(0, -wave(t + 0.2)), 0.24], hips: [-0.04, 0.85, 0], chest: [0.12, 0, 0.16 * wave(t)] })),
  recline: kept(12, reclined, (t) => ({ head: [0.3, 0, 0.14 * wave(t)], left: [-0.3, 0.98, -0.2] })),
  novel: kept(12, reclined, (t) => ({ head: [0.5, 0, 0.03 * wave(t)], left: [0.2, 0.9, -0.09], right: [0.2, 0.9 + 0.01 * wave(t), 0.09], tilt: [-0.7, 0, 0], way: [-0.6, 0.8, 0], flat: [-0.8, -0.6, 0] })),
  sunbathe: kept(12, lying, (t) => ({ chest: [0.01 * wave(t), 0, 0], right: [-0.62, 0.1, 0.2], bend: [0.5, 1.2, 0], footR: [0.42, 0.09, 0.16], toes: [-1.3, 0, 0] })),
  // On a bench: low, as the benches of the courts are, or at the edge of a dock with the legs over the water.
  bench: kept(12, low, (t) => ({ chest: [0.02, 0, 0.06 * wave(t)], head: [0.02, 0, 0.35 * wave(t)] })),
  /** In a low folding chair on the sand, the legs out. */
  sunseat: kept(12, { ...seated(0.25, 0.68), tilt: [-0.24, 0, 0], chest: [-0.04, 0, 0], head: [0.2, 0, 0] }, (t) => ({ head: [0.2, 0, 0.3 * wave(t)], left: [0.16, 0.5, -0.28], right: [0.2, 0.52 + 0.1 * eased(wave(t) * 2 - 1), 0.26], footR: [0.56, 0.085, 0.14] })),
  leanon: kept(12, low, (t) => ({ tilt: [0.2, 0, 0], chest: [0.32 + 0.02 * wave(t), 0, 0], head: [-0.36, 0, 0.3 * wave(t)], left: [0.42, 0.62, -0.08], right: [0.42, 0.61, 0.06] })),
  cheer: kept(20, low, (t) => {
    const up = eased(wave(t) * 3 - 1.8)
    return { chest: [0.03, 0, 0.05 * wave(t)], head: [-0.04, 0, 0.25 * wave(t)], left: [0.27 - 0.1 * up, 0.57 + 0.86 * up, -0.13 - 0.14 * up], right: [0.26 - 0.1 * up, 0.57 + 0.88 * up + 0.05 * wave(t * 6) * up, 0.14 + 0.14 * up] }
  }),
  edge: kept(12, { ...ease, hips: [-0.06, 0.1, 0], tilt: [-0.06, 0, 0], chest: [0.06, 0, 0] }, (t) => ({ left: [-0.12, 0.06, -0.3], right: [-0.12, 0.06, 0.3], footL: [0.42 + 0.06 * wave(t), -0.3, -0.12], footR: [0.42 - 0.06 * wave(t), -0.3, 0.12], toes: [0.3, 0.3, 0], head: [0.12, 0, 0.3 * wave(t)] })),
  // Fishing: the rod held out, lifted now and then.
  fish: kept(16, fishing, (t) => {
    const up = eased(wave(t) * 3 - 2)
    return { way: [0.82 - 0.24 * up, 0.57 + 0.24 * up, -0.08], left: [0.4 - 0.05 * up, 1.12 + 0.1 * up, -0.02], head: [0.1, 0, 0.12 * wave(t + 0.3)], hips: [0, 0.905, 0.02 + 0.012 * wave(t)] }
  }),
  // In the gardens and the drives.
  rake: kept(20, raking, (t) => {
    const back = (1 - Math.cos(t * Math.PI * 2)) / 2,
      up = 0.1 * Math.max(0, -wave(t))
    return { left: [0.56 - 0.26 * back, 0.96 + up, -0.02], right: [0.3 - 0.2 * back, 1.2 + up, 0.14], way: [0.68 - 0.16 * back, -0.72, -0.1], tilt: [0.22 - 0.12 * back, 0, 0], hips: [0.02 - 0.06 * back, 0.88, 0] }
  }),
  dig: kept(20, kneeling, (t) => ({ right: [0.44 + 0.07 * wave(t), 0.17 + 0.05 * Math.cos(t * Math.PI * 2), 0.12], chest: [0.35 + 0.03 * wave(t), 0, 0.05 * wave(t)], head: [0.05, 0, 0.1 * wave(t)] })),
  water: kept(12, { ...ease, head: [0.22, 0, 0], way: [0.1, 1, 0], flat: [0, 0, 1] }, (t) => ({ right: [0.42, 0.98 + 0.01 * wave(t), 0.24 + 0.1 * wave(t)], left: [0.05, 0.89, -0.25], chest: [0.08, 0, 0.1 * wave(t)], way: [0.45, 0.9, 0] })),
  clip: kept(16, { ...ease, head: [-0.05, 0, 0], way: [-0.12, 1, 0], flat: [1, 0.12, 0] }, (t) => ({ left: [0.4, 1.26, -0.08 - 0.05 * (1 + wave(t * 2))], right: [0.4, 1.26, 0.03 + 0.05 * (1 + wave(t * 2))], chest: [0.05, 0, 0.2 * wave(t)] })),
  wash: kept(20, { ...ease, tilt: [0.18, 0, 0], chest: [0.16, 0, 0], head: [0, 0, 0] }, (t) => ({ right: [0.46 + 0.06 * Math.cos(t * Math.PI * 4), 1.12 + 0.1 * Math.sin(t * Math.PI * 4), 0.16 + 0.12 * wave(t)], left: [0.42, 0.98, -0.2], hips: [-0.03, 0.885, 0.03 * wave(t)] })),
  load: through(20, ease, [[0.3, { tilt: [0.5, 0, 0], chest: [0.3, 0, 0], left: [0.56, 0.84, -0.16], right: [0.56, 0.84, 0.16], hips: [-0.12, 0.88, 0] }], [0.55, { tilt: [0.56, 0, 0], chest: [0.32, 0, 0.08], left: [0.6, 0.8, -0.18], right: [0.6, 0.86, 0.12], hips: [-0.13, 0.88, 0] }]]),
  // The Village: a tray held up on one hand, and a table served.
  tray: { ...common.carry, held: () => ({ way: [0, 1, 0], flat: [1, 0, 0] }) },
  serveup: through(20, ease, [[0, { right: [0.17, 1.1, 0.13], way: [0, 1, 0] }], [0.35, { tilt: [0.3, 0, 0], chest: [0.16, 0, 0.1], right: [0.2, 1.1, 0.34], left: [0.58, 0.86, -0.1], hips: [-0.08, 0.9, 0], way: [0, 1, 0], flat: [1, 0, 0] }], [0.65, { tilt: [0.28, 0, 0], chest: [0.16, 0, -0.05], right: [0.2, 1.1, 0.34], left: [0.54, 0.88, 0.08], hips: [-0.08, 0.9, 0], way: [0, 1, 0], flat: [1, 0, 0] }]]),
  // With a dog: a ball thrown low for it.
  toss: through(22, ease, [[0.25, { right: [-0.36, 0.92, 0.28], chest: [0.05, 0, -0.35], tilt: [0.05, 0, -0.2] }], [0.46, { right: [0.44, 1.3, 0.22], chest: [0.08, 0, 0.1], tilt: [0.1, 0, 0.1], footR: [0.3, 0.085, 0.12], hips: [0.1, 0.89, 0] }], [0.62, { right: [0.4, 1.56, 0.1], chest: [0.02, 0, 0.25], hips: [0.1, 0.89, 0], footR: [0.3, 0.085, 0.12] }]]),
  pat: through(20, ease, [[0.3, { hips: [-0.2, 0.42, 0], tilt: [0.5, 0, 0], chest: [0.2, 0, 0], head: [-0.2, 0, 0], right: [0.46, 0.5, 0.08], left: [0.36, 0.48, -0.2], footL: [0.05, 0.085, -0.18], footR: [-0.18, 0.1, 0.16], toes: [0, 0.9, 0], bend: [0.4, 0.4, 0] }], [0.5, { hips: [-0.2, 0.42, 0], tilt: [0.5, 0, 0], chest: [0.2, 0, 0], head: [-0.2, 0, 0], right: [0.38, 0.58, 0.12], left: [0.36, 0.48, -0.2], footL: [0.05, 0.085, -0.18], footR: [-0.18, 0.1, 0.16], toes: [0, 0.9, 0], bend: [0.4, 0.4, 0] }], [0.7, { hips: [-0.2, 0.42, 0], tilt: [0.5, 0, 0], chest: [0.2, 0, 0], head: [-0.2, 0, 0], right: [0.46, 0.5, 0.06], left: [0.36, 0.48, -0.2], footL: [0.05, 0.085, -0.18], footR: [-0.18, 0.1, 0.16], toes: [0, 0.9, 0], bend: [0.4, 0.4, 0] }]]),
  // A line held on a dock, to a boat: hauled hand over hand.
  haul: kept(20, { ...ready, hips: [-0.1, 0.8, 0], tilt: [-0.05, 0, 0], chest: [0.05, 0, 0], head: [0, 0, 0] }, (t) => ({ left: [0.46 + 0.14 * wave(t), 1.0, -0.05], right: [0.46 - 0.14 * wave(t), 1.02, 0.07], hips: [-0.12 + 0.03 * wave(t * 2), 0.8, 0] })),
  ...named('', atTable(chair, 0.745)),
  ...named('High', atTable(stool, 1.06)),
  ...named('Low', atTable({ ...low, hips: [-0.02, 0.56, 0], footL: [0.36, 0.085, -0.11], footR: [0.3, 0.085, 0.12] }, 0.75)),
} satisfies Record<string, Deed>

/** The acts of the street that are of use at a place too. The others would only make the table longer: a card need not take one of more than 2048 rows. */
const shared = Object.fromEntries((['walk', 'run', 'stand', 'akimbo', 'folded', 'talk', 'read', 'sit', 'lounge'] as const).map((name) => [name, common[name]])) as Record<string, Deed>
const all = { ...shared, ...deeds } as Record<string, Deed>
/** When, in its round, the racket meets the ball, the hand lets it go, or the glove has it. */
export const meets = { forehand: 0.42, backhand: 0.42, serve: 0.6, toss: 0.46, volley: 0.45, pitch: 0.55, swing: 0.4, throw: 0.46, catch: 0.45, scoop: 0.42, shoot: 0.46, pass: 0.5, serveToss: 0.3 }

/** The acts that begin and end standing at ease, ready to run, or in a stride: what leads from one to the next is a bridge between the two. */
const hubs = { stand: common.stand, ready: deeds.ready, walk: common.walk, run: common.run, tray: deeds.tray, serveup: deeds.serveup, climb: deeds.climb, slide: deeds.slide, squat: deeds.squat, batready: deeds.batready, dribble: deeds.dribble, float: deeds.float, crawl: deeds.crawl } as Record<string, Deed>
/** The hub an act begins and ends in. */
export const hubOf = (name: string): string =>
  name in hubs ? name : ['forehand', 'backhand', 'serve', 'volley', 'scoop', 'throw', 'shoot', 'pass', 'shuffle', 'crouch'].includes(name) ? 'ready' : name === 'guard' ? 'ready' : name === 'swing' ? 'batready' : 'stand'
const pairs: [string, string][] = [
  ['stand', 'walk'], ['stand', 'run'], ['stand', 'ready'], ['ready', 'walk'], ['ready', 'run'], ['walk', 'run'],
  ['stand', 'tray'], ['tray', 'serveup'], ['stand', 'serveup'], ['walk', 'climb'], ['run', 'climb'], ['stand', 'climb'], ['stand', 'slide'], ['run', 'slide'],
  ['ready', 'dribble'], ['stand', 'dribble'], ['stand', 'squat'], ['stand', 'batready'], ['walk', 'tray'], ['float', 'crawl'],
]
/** The name of the bridge between two hubs, and whether it is gone over backward. */
export function bridge(from: string, to: string): { act: string; back: boolean } | undefined {
  if (from === to) return undefined
  for (const [a, b] of pairs) {
    if (a === from && b === to) return { act: a + '>' + b, back: false }
    if (a === to && b === from) return { act: a + '>' + b, back: true }
  }
  throw new Error(`no bridge from ${from} to ${to}`)
}

// ---------------------------------------------------------------------------------------------
// The table of poses.
// ---------------------------------------------------------------------------------------------

const unit = (v: V): V => {
  const l = Math.hypot(...v) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
/** The turn that brings what is held, which stands along +y with its face to +x, to point one way and face another. */
function aimed(way: V, flat: V): Q {
  const y = unit(way)
  let x = unit(add(flat, [-y[0] * (flat[0] * y[0] + flat[1] * y[1] + flat[2] * y[2]), -y[1] * (flat[0] * y[0] + flat[1] * y[1] + flat[2] * y[2]), -y[2] * (flat[0] * y[0] + flat[1] * y[1] + flat[2] * y[2])] as V))
  if (!Number.isFinite(x[0]) || Math.hypot(...x) < 0.5) x = unit(cross(y, [0, 0, 1]))
  const z = cross(x, y)
  const w = Math.sqrt(Math.max(0, 1 + x[0] + y[1] + z[2])) / 2
  if (w > 1e-3) return [(y[2] - z[1]) / (4 * w), (z[0] - x[2]) / (4 * w), (x[1] - y[0]) / (4 * w), w]
  if (x[0] >= y[1] && x[0] >= z[2]) {
    const s = 2 * Math.sqrt(Math.max(1e-9, 1 + x[0] - y[1] - z[2]))
    return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]
  }
  if (y[1] >= z[2]) {
    const s = 2 * Math.sqrt(Math.max(1e-9, 1 + y[1] - x[0] - z[2]))
    return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]
  }
  const s = 2 * Math.sqrt(Math.max(1e-9, 1 + z[2] - x[0] - y[1]))
  return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]
}
/** Where the middle of a hand is on the body at rest. */
const palm = (side: 1 | -1): V => [0.012, 0.82, 0.203 * side]
/** How long a fishing rod is, from the hand. */
const rodLong = 2.1

const moved = (rows: Float32Array, from: number, which: number, p: V): V => add(by([rows[from + which * 8], rows[from + which * 8 + 1], rows[from + which * 8 + 2], rows[from + which * 8 + 3]], p), [rows[from + which * 8 + 4], rows[from + which * 8 + 5], rows[from + which * 8 + 6]])
function fill(deed: Deed, t: number, out: Float32Array, from: number) {
  bone(deed.at(t), out, from)
  const { way, flat } = deed.held?.(t) ?? { way: [0.5, -0.86, 0.1] as V, flat: [0, 0, 1] as V }
  const hand = moved(out, from, FORE_R, palm(1))
  const q = aimed(way, flat)
  out.set([...q, ...hand, 0], from + HELD * 8)
  out.set([0, 0, 0, 1, ...(deed.rest ?? [0, 0, 0]), 0], from + REST * 8)
  out.set([0, 0, 0, 1, ...add(hand, by(q, [0, rodLong, 0])), 0], from + TIP * 8)
}
/** Between two rows: each bone turned part of the way, and its joint led from the one place to the other with the bone hung from it, so that no limb comes off at the shoulder. */
function between(a: Float32Array, b: Float32Array, w: number, joints: readonly (readonly number[])[], count: number, out: Float32Array, from: number) {
  for (let k = 0; k < count; k++) {
    const o = k * 8
    const near = a[o] * b[o] + a[o + 1] * b[o + 1] + a[o + 2] * b[o + 2] + a[o + 3] * b[o + 3] < 0 ? -1 : 1
    let long = 0
    for (let c = 0; c < 4; c++) long += (out[from + o + c] = a[o + c] * (1 - w) + near * b[o + c] * w) ** 2
    for (let c = 0; c < 4; c++) out[from + o + c] /= Math.sqrt(long)
    const rest = (joints[k] ?? [0, 0, 0]) as V
    const [p, q] = [moved(a, 0, k, rest), moved(b, 0, k, rest)]
    const at = by([out[from + o], out[from + o + 1], out[from + o + 2], out[from + o + 3]], rest)
    for (let c = 0; c < 3; c++) out[from + o + 4 + c] = p[c] * (1 - w) + q[c] * w - at[c]
    out[from + o + 7] = 0
  }
}
type Rows = Record<string, { steps: number; fill: (t: number, out: Float32Array, from: number) => void }>
/** How many steps a bridge has. There and back in one round, so that it is whole: half of it is one way. */
const bridgeSteps = 12
/** Every act there is, with the bridges, as one table. */
export function poses(): Table {
  const rows: Rows = {}
  for (const [name, deed] of Object.entries(all)) rows[name] = { steps: deed.steps, fill: (t, out, from) => fill(deed, t, out, from) }
  const wide = boneCount * 8
  const [a, b] = [new Float32Array(wide), new Float32Array(wide)]
  for (const [one, two] of pairs)
    rows[one + '>' + two] = {
      steps: bridgeSteps,
      fill: (t, out, from) => {
        fill(hubs[one], 0, a, 0)
        fill(hubs[two], 0, b, 0)
        between(a, b, (1 - Math.cos(t * Math.PI * 2)) / 2, jointsAt, boneCount, out, from)
      },
    }
  return rowsOf(boneCount, rows)
}
/** Where a place on one of the bones is at a phase of an act, from the ground between the feet of someone of size 1: the head of the racket, a hand. */
export function reaches(name: string, phase: number, what: 'racket' | 'right' | 'left' | 'bat'): V {
  const deed = all[name]
  const row = new Float32Array(boneCount * 8)
  fill(deed, phase, row, 0)
  return what === 'left' ? moved(row, 0, FORE_L, [0.03, 0.78, -0.2]) : what === 'right' ? moved(row, 0, FORE_R, [0.05, 0.78, 0.2]) : moved(row, 0, HELD, [0, what === 'racket' ? 0.5 : 0.62, 0])
}
export const actNames = () => Object.keys(all)

// ---------------------------------------------------------------------------------------------
// What they hold.
// ---------------------------------------------------------------------------------------------

/** The parts that are added to the body's own: what is held, worn or before them. */
export const extras = ['racket', 'strings', 'bat', 'mitt', 'tray', 'drinks', 'rod', 'line', 'rake', 'tool', 'can', 'apron', 'plate', 'food', 'glass', 'cup', 'book', 'box', 'whistle', 'cloth', 'shears'] as const
export type Extra = (typeof extras)[number]
const every = [...parts, ...extras] as (Part | Extra)[]
const P = Object.fromEntries(every.map((p, i) => [p, i])) as Record<Part | Extra, number>

/** What is held, as shapes on the bones: along +y from the hand for what is held. */
function things(fine: boolean): Bent {
  const b = new Bender()
  // The racket: a grip, a throat and a ring with its strings, 0.68 m long.
  if (fine) {
    b.bar([0, -0.06, 0], [0, 0.2, 0], 0.017, HELD, P.racket, 5)
    b.bar([0, 0.2, 0], [0, 0.31, -0.07], 0.009, HELD, P.racket, 3)
    b.bar([0, 0.2, 0], [0, 0.31, 0.07], 0.009, HELD, P.racket, 3)
  } else b.bar([0, -0.06, 0], [0, 0.32, 0], 0.016, HELD, P.racket, 3)
  const round = fine ? 12 : 6
  const ring = (k: number, r: number): V => [0, 0.46 + Math.cos((k / round) * Math.PI * 2) * 0.165 * r, Math.sin((k / round) * Math.PI * 2) * 0.128 * r]
  for (let k = 0; k < round; k++) {
    if (fine) b.bar(ring(k, 1), ring(k + 1, 1), 0.011, HELD, P.racket, 3)
    b.face([[0, 0.46, 0], ring(k, 1), ring(k + 1, 1)], HELD, fine ? P.strings : P.racket)
  }
  // The bat, thicker toward its end.
  const bat = (sides: number) => b.limb([{ c: [0, 0.8, 0], x: 0.03, z: 0.03, bone: HELD }, { c: [0, 0.76, 0], x: 0.034, z: 0.034, bone: HELD }, { c: [0, 0.5, 0], x: 0.031, z: 0.031, bone: HELD }, { c: [0, 0.2, 0], x: 0.014, z: 0.014, bone: HELD }, { c: [0, -0.06, 0], x: 0.014, z: 0.014, bone: HELD }, { c: [0, -0.08, 0], x: 0.022, z: 0.022, bone: HELD }], [P.bat, P.bat, P.bat, P.bat, P.bat], sides, [P.bat, P.bat])
  bat(fine ? 7 : 3)
  // A fielder's glove over the left hand.
  b.limb([{ c: [0, 0.9, -0.205], x: 0.045, z: 0.032, bone: FORE_L }, { c: [0.03, 0.8, -0.205], x: 0.1, z: 0.042, bone: FORE_L }, { c: [0.045, 0.7, -0.2], x: 0.105, z: 0.04, bone: FORE_L }, { c: [0.045, 0.62, -0.196], x: 0.07, z: 0.026, bone: FORE_L }], [P.mitt, P.mitt, P.mitt], fine ? 7 : 4, [P.mitt, P.mitt])
  // A tray held over the right hand, with glasses on it.
  const disc = (y: number, r: number, x: number, z: number, sides: number, on: number, part: number, down = 0.012) => b.limb([{ c: [x, y, z], x: r, z: r, bone: on }, { c: [x, y - down, z], x: r * 0.94, z: r * 0.94, bone: on }], [part], sides, [part, part])
  disc(0.06, 0.19, 0.04, 0, fine ? 14 : 7, HELD, P.tray, 0.016)
  for (const [x, z] of fine ? [[0.1, 0.05], [-0.02, -0.07], [0.02, 0.09]] : [[0.05, 0]]) b.limb([{ c: [x, 0.18, z], x: 0.034, z: 0.034, bone: HELD }, { c: [x, 0.06, z], x: 0.026, z: 0.026, bone: HELD }], [P.drinks], fine ? 6 : 3, [P.drinks])
  // The rod, thinner toward its tip, a reel under it, and the line that hangs to the water.
  b.bar([0, -0.32, 0], [0, 0.2, 0], 0.014, HELD, P.rod, fine ? 5 : 3)
  b.bar([0, 0.2, 0], [0, rodLong, 0], fine ? 0.007 : 0.012, HELD, P.rod, 3)
  if (fine) {
    b.box(-0.09, -0.02, 0.02, 0.1, -0.03, 0.03, HELD, P.rod)
    b.bar([0, 0, 0], [0.5, -4.2, 0], 0.0035, TIP, P.line, 3)
  }
  // A rake: the handle down to a head of tines.
  b.bar([0, -0.5, 0], [0, 1.02, 0], 0.014, HELD, P.rake, fine ? 5 : 3)
  b.box(-0.02, 0.03, 1.0, 1.04, -0.22, 0.22, HELD, P.tool)
  if (fine) for (let k = -4; k <= 4; k++) b.bar([0, 1.03, k * 0.05], [0.07, 1.1, k * 0.055], 0.006, HELD, P.tool, 3)
  // A watering can hung from the hand, spout ahead.
  b.limb([{ c: [0, -0.06, 0], x: 0.09, z: 0.075, bone: HELD }, { c: [0, -0.26, 0], x: 0.1, z: 0.085, bone: HELD }], [P.can], fine ? 8 : 4, [P.can, P.can])
  b.bar([0.08, -0.22, 0], [0.32, -0.04, 0], 0.016, HELD, P.can, fine ? 4 : 3)
  if (fine) b.bar([-0.08, -0.08, 0], [0.08, -0.02, 0], 0.012, HELD, P.can, 4)
  // An apron from the waist to the knee, before the trousers.
  b.face([[0.14, 1.06, -0.13], [0.14, 1.06, 0.13], [0.15, 0.9, 0.17], [0.15, 0.9, -0.17]], HIPS, P.apron)
  b.face([[0.15, 0.9, -0.17], [0.15, 0.9, 0.17], [0.16, 0.6, 0.17], [0.16, 0.6, -0.17]], HIPS, P.apron)
  // What is on the table: a plate with food on it and a glass, and the same glass in the hand.
  disc(0.018, 0.115, 0, 0, fine ? 12 : 6, REST, P.plate)
  b.limb([{ c: [0.01, 0.05, 0.01], x: 0.04, z: 0.045, bone: REST }, { c: [0, 0.018, 0], x: 0.07, z: 0.065, bone: REST }], [P.food], fine ? 7 : 4, [P.food])
  b.limb([{ c: [0.06, 0.13, -0.2], x: 0.034, z: 0.034, bone: REST }, { c: [0.06, 0, -0.2], x: 0.027, z: 0.027, bone: REST }], [P.glass], fine ? 7 : 4, [P.glass])
  b.limb([{ c: [0.03, 0.09, 0], x: 0.036, z: 0.036, bone: HELD }, { c: [0.03, -0.04, 0], x: 0.028, z: 0.028, bone: HELD }], [P.cup], fine ? 7 : 4, [P.cup, P.cup])
  // A book, open.
  b.face([[-0.02, -0.02, -0.13], [0.01, -0.02, 0.0], [0.01, 0.19, 0.0], [-0.02, 0.19, -0.13]], HELD, P.book)
  b.face([[0.01, -0.02, 0.0], [-0.02, -0.02, 0.13], [-0.02, 0.19, 0.13], [0.01, 0.19, 0.0]], HELD, P.book)
  // A box carried in the crook of the arms, and a cloth in the hand.
  b.box(0.12, 0.42, 1.0, 1.2, -0.2, 0.2, CHEST, P.box)
  b.box(-0.05, 0.05, -0.05, 0.03, -0.06, 0.06, HELD, P.cloth)
  // Hedge shears: two blades ahead of the hands and a handle to each of them.
  for (const side of [-1, 1]) {
    b.bar([-0.02, 0, -0.1 + 0.1 * side], [0.2, 0.0, -0.1 - 0.012 * side], 0.012, HELD, P.shears, fine ? 4 : 3)
    b.face([[0.2, 0, -0.1 - 0.03 * side], [0.2, 0, -0.1 + 0.012 * side], [0.46, 0, -0.1 + 0.05 * side]], HELD, P.shears)
  }
  if (fine) b.face([[0.128, 1.28, -0.02], [0.128, 1.28, 0.02], [0.125, 1.42, 0.05], [0.125, 1.42, -0.05]], CHEST, P.whistle)
  return b.done()
}
/** Two shapes as one. */
function joined(a: Bent, b: Bent): Bent {
  const n = a.positions.length / 3
  return { positions: [...a.positions, ...b.positions], normals: [...a.normals, ...b.normals], bones: [...a.bones, ...b.bones], index: [...a.index, ...b.index.map((i) => i + n)], triangles: a.triangles + b.triangles }
}
/** The body with everything it may hold: close to, and in a few flat faces. */
export const forms = [() => joined(body.near(), things(true)), () => joined(body.far(), things(false)), body.speck]
export const headAt: [bone: number, y: number] = [headBone, jointsAt[headBone][1]]

// ---------------------------------------------------------------------------------------------
// What they wear.
// ---------------------------------------------------------------------------------------------

type Outfit = { from: Wear; /** Colors put in place of the ones a row has, or null for a part taken off; a list is chosen from by the number. */ over?: Partial<Record<Part | Extra, string | (string | null)[] | null>>; each?: number }
const drinks = ['#d9a441', '#e8e4d8', '#8a4a2c', '#c9d8dc', '#b9402f'],
  foods = ['#c98b4a', '#7f9a4a', '#b5533a', '#d9b56a', '#a9713d'],
  club = { red: '#a8322d', navy: '#25375c', white: '#efeee8', gray: '#b9bcbd' }
const set = { plate: '#f4f2ec', food: foods, glass: drinks }
const glove = ['#6b4327', '#7d5230', '#3a2a20']
/** Every kind of outfit there is at a place: the clothes of the street (figure.ts), with what this place puts in their stead. No team, shop or club wears these colors. */
const outfits = {
  idle: { from: 'day' },
  child: { from: 'child' },
  coffee: { from: 'day', over: { cup: ['#f1efe9', '#c9a57a', '#f1efe9'] } },
  tennis: { from: 'tennis', over: { shirt: ['#f3f1ea', '#2f5fa0', '#f3f1ea', '#d0654a', '#2e6f5c', '#e9c65b', '#f3f1ea', '#7fb2cf'], sleeve: ['#f3f1ea', '#2f5fa0', '#f3f1ea', '#d0654a', '#2e6f5c', '#e9c65b', '#f3f1ea', '#7fb2cf'], racket: ['#22262c', '#c8322b', '#2f5fa8', '#e8e6df'], strings: '#d9dcc4' } },
  dine: { from: 'day', over: { ...set, bag: null, pack: null } },
  sip: { from: 'day', over: { plate: '#f4f2ec', food: foods, cup: drinks, bag: null, pack: null } },
  dineLate: { from: 'evening', over: { ...set, bag: null } },
  sipLate: { from: 'evening', over: { plate: '#f4f2ec', food: foods, cup: drinks, bag: null } },
  server: { from: 'day', over: { shirt: ['#f3f1ea', '#23272e'], sleeve: ['#f3f1ea', '#23272e'], belt: '#23272e', thigh: '#23272e', shin: '#23272e', shoe: '#1f2124', skirt: null, crown: null, brim: null, pack: null, bag: null, apron: ['#1f2328', '#2f3a48'], tray: '#8d8f91', drinks } },
  // At a practice: a shirt of either side, light trousers and a cap.
  fielder: { from: 'runner', over: { shirt: club.navy, sleeve: club.navy, belt: '#1c1f24', thigh: club.white, shin: club.white, shoe: '#22252b', crown: club.navy, brim: club.navy, skirt: null, tail: null, mitt: glove } },
  pitcher: { from: 'runner', over: { shirt: club.navy, sleeve: club.gray, belt: '#1c1f24', thigh: club.white, shin: club.white, shoe: '#22252b', crown: club.navy, brim: club.navy, skirt: null, mitt: glove } },
  batter: { from: 'runner', over: { shirt: club.red, sleeve: club.red, belt: '#1c1f24', thigh: club.white, shin: club.white, shoe: '#22252b', crown: '#7d211d', brim: '#7d211d', skirt: null, bat: ['#c9a067', '#2b2d31', '#b9bcbf'] } },
  // Another side at another field, so that two games at once are not the same game.
  fielderGreen: { from: 'runner', over: { shirt: '#2f5d46', sleeve: '#2f5d46', belt: '#1c1f24', thigh: club.gray, shin: club.gray, shoe: '#22252b', crown: '#24483a', brim: '#24483a', skirt: null, tail: null, mitt: glove } },
  batterGold: { from: 'runner', over: { shirt: '#d8a63a', sleeve: '#d8a63a', belt: '#1c1f24', thigh: club.white, shin: club.white, shoe: '#22252b', crown: '#23262b', brim: '#23262b', skirt: null, bat: ['#c9a067', '#2b2d31', '#b9bcbf'] } },
  // At a practice everyone comes in what he has: a shirt of his own, trousers or shorts, a cap or none.
  trainee: { from: 'runner', over: { shirt: ['#25375c', '#b9bcbd', '#7d2f2a', '#efeee8', '#2f3a48', '#4d7fa8', '#c9ccca', '#2f5d46'], sleeve: ['#25375c', '#25375c', '#b9bcbd', '#7d2f2a', '#2f3a48', '#efeee8', '#2f3a48', '#2f5d46'], belt: '#1c1f24', thigh: ['#efeee8', '#2f3a48', '#b9bcbd', '#efeee8', '#8d9296', '#efeee8', '#25375c', '#b9bcbd'], shin: ['#efeee8', '#c98f6b', '#b9bcbd', '#efeee8', '#a8705a', '#efeee8', '#7a4a35', '#b9bcbd'], shoe: ['#22252b', '#f1efe9', '#22252b'], crown: ['#25375c', '#a8322d', '#2f3a48', null, '#efeee8', '#25375c', null, '#2f5d46'], brim: ['#25375c', '#a8322d', '#2f3a48', null, '#efeee8', '#25375c', null, '#2f5d46'], skirt: null, mitt: glove } },
  bencher: { from: 'runner', over: { shirt: club.red, sleeve: club.red, belt: '#1c1f24', thigh: club.white, shin: club.white, shoe: '#22252b', crown: club.red, brim: club.red, skirt: null } },
  catcher: { from: 'runner', over: { shirt: '#2f3a48', sleeve: club.navy, belt: '#2f3a48', thigh: club.white, shin: '#2f3a48', shoe: '#22252b', crown: '#1f242c', brim: '#1f242c', skirt: null, mitt: '#6b4327' } },
  coach: { from: 'day', over: { crown: club.navy, brim: club.navy, skirt: null, bag: null, pack: null, long: null, whistle: '#e8c53a' } },
  hoops: { from: 'runner', over: { crown: null, brim: null } },
  swimmer: { from: 'beach', over: { crown: ['#f4f2ea', '#2f6fae', '#d9463a', '#23262b'], sunhat: null, long: null, tail: null, skirt: null } },
  beach: { from: 'beach' },
  reader: { from: 'beach', over: { book: ['#f1efe9', '#e9e2d0'] } },
  bather: { from: 'beach', over: { sunhat: null, crown: null, skirt: null } },
  guard: { from: 'beach', over: { shirt: ['#f3f1ea', '#c8322b'], sleeve: ['#f3f1ea', '#c8322b'], belt: '#c8322b', thigh: '#c8322b', skirt: null, sunhat: ['#d5bd85', null], crown: ['#d5bd85', '#c8322b', null], whistle: '#f3f1ea' } },
  angler: { from: 'day', over: { skirt: null, bag: null, crown: ['#dcc592', '#8c9a7a', '#f3f1ea', '#3f5877'], brim: ['#dcc592', '#8c9a7a', '#f3f1ea', '#3f5877'], rod: ['#2b2d31', '#6b4327'], line: '#dfe5e6' } },
  sailor: { from: 'day', over: { skirt: null, bag: null, shoe: '#e8e0d0', crown: ['#f3f1ea', '#25375c', '#dcc592'], brim: ['#f3f1ea', '#25375c', '#dcc592'] } },
  raker: { from: 'day', over: { skirt: null, bag: null, pack: null, sunhat: '#d5bd85', crown: '#d5bd85', rake: '#a9855a', tool: '#4c6b3f' } },
  digger: { from: 'day', over: { skirt: null, bag: null, pack: null, sunhat: '#d5bd85', crown: '#d5bd85', forearm: ['#6c8a63', '#c9b48c'] } },
  waterer: { from: 'day', over: { bag: null, pack: null, can: ['#4c7a5a', '#8f9ea3', '#c8803a'] } },
  washer: { from: 'day', over: { skirt: null, bag: null, pack: null, cloth: ['#e9c65b', '#f1efe9', '#5d9ac0'] } },
  clipper: { from: 'day', over: { skirt: null, bag: null, pack: null, sunhat: '#d5bd85', crown: '#d5bd85', shears: ['#c8452f', '#3f4a50'] } },
  loader: { from: 'day', over: { bag: null, pack: null, skirt: null } },
  carrier: { from: 'day', over: { bag: null, pack: null, skirt: null, box: ['#b98d5a', '#c9a57a', '#4d7f86'] } },
} satisfies Record<string, Outfit>
export type OutfitName = keyof typeof outfits
export const outfitNames = Object.keys(outfits) as OutfitName[]
const each = 20
/** The row of an outfit: `share` from 0 up to 1 picks which. */
export const wearing = (kind: OutfitName, share: number) => outfitNames.indexOf(kind) * each + Math.min(each - 1, Math.floor(share * each))
/** The table of outfits, as figure.ts makes its own: a row for each, a texel for each part, in linear light. */
export function closet() {
  const worn = wardrobe()
  const wide = every.length,
    rows = outfitNames.length * each
  const data = new Float32Array(wide * 4 * rows)
  const c = new Color()
  outfitNames.forEach((name, k) => {
    const { from, over = {} } = outfits[name] as Outfit
    for (let n = 0; n < each; n++) {
      const row = k * each + n
      const of = dress(from, ((n * 7) % each) / each + 0.5 / each) * worn.wide * 4
      data.set(worn.data.subarray(of, of + worn.wide * 4), row * wide * 4)
      for (const [part, given] of Object.entries(over)) {
        const at = (row * wide + P[part as Part]) * 4
        const hex = Array.isArray(given) ? given[(n * 3 + (n >> 2)) % given.length] : given
        if (!hex) data.fill(0, at, at + 4)
        else {
          c.set(hex)
          // Cut as full as what it stands in for, or as a hat or a shirt is.
          data.set([c.r, c.g, c.b, data[at + 3] || (part === 'crown' ? 0.4 : (extras as readonly string[]).includes(part) ? 0.4 : 0.7)], at)
        }
      }
    }
  })
  return { data, wide, rows }
}
export { childHead }

// ---------------------------------------------------------------------------------------------
// The dog off its lead.
// ---------------------------------------------------------------------------------------------

/** How far a dog of size 1 goes in one bound of its gallop. */
export const bound = 1.7
/** What a dog does off its lead beside standing: each is led into from standing on its four legs, and out of the same way. */
const loosely = ['trot', 'gallop', 'sniff', 'sit'] as const
/** From one thing a dog does to another, by way of standing. */
export function dogBridges(from: string, to: string): { act: string; back: boolean }[] {
  if (from === to) return []
  return [...(from === 'stand' ? [] : [{ act: 'stand>' + from, back: true }]), ...(to === 'stand' ? [] : [{ act: 'stand>' + to, back: false }])]
}
/** The dog's own table (companions.ts) with what a dog does that is loose: a gallop, and its nose to the ground. */
export function dogPoses(): Table {
  const own = dogTable()
  const wide = own.wide * 4
  const rows: Rows = {}
  for (const name in own.first) {
    const { from, steps } = own.first[name]
    rows[name] = { steps, fill: (t, out, at) => out.set(own.data.subarray((from + Math.round(t * steps)) * wide, (from + Math.round(t * steps) + 1) * wide), at) }
  }
  // The legs turn at 0.4 m and 0.21 m over the ground, ahead at 0.2 and behind at -0.25: the same places as in companions.ts.
  const loose = (t: number, going: number, nose: number) => (out: Float32Array, from: number) => {
    const put = (i: number, q: Q, p: V, rest: V) => {
      const at = by(q, rest)
      out.set([q[0], q[1], q[2], q[3], p[0] - at[0], p[1] - at[1], p[2] - at[2], 0], from + i * 8)
    }
    const rise = going * (0.05 + 0.07 * Math.sin(t * Math.PI * 2))
    const trunk = turned([0.13 * going * Math.cos(t * Math.PI * 2) + 0.1 * nose, 0, 0.05 * nose * wave(t)])
    const middle: V = [0, 0.42 + rise - 0.02 * nose, 0]
    const on = (p: V) => add(middle, by(trunk, [p[0], p[1] - 0.42, p[2]]))
    put(0, trunk, middle, [0, 0.42, 0])
    put(1, turned([0.12 * going + 0.95 * nose + 0.06 * nose * wave(t * 3), 0, 0.25 * nose * wave(t)]), on([0.24, 0.5, 0]), [0.24, 0.5, 0])
    put(2, turned([going ? 0.5 : -0.25, 0, (going ? 0.15 : 0.4) * wave(t * 2)]), on([-0.33, 0.49, 0]), [-0.33, 0.49, 0])
    for (const [up, x, z, when, hind] of [[3, 0.2, -0.075, 0.5, 0], [5, 0.2, 0.075, 0.58, 0], [7, -0.25, -0.075, 0, 1], [9, -0.25, 0.075, 0.08, 1]]) {
      const u = (((t + when) % 1) + 1) % 1
      const swing = going * 0.95 * Math.cos(u * Math.PI * 2),
        fold = going * 1.1 * Math.max(0, -Math.sin(u * Math.PI * 2))
      const q = turned([-swing, 0, 0])
      const hip = on([x, 0.4, z])
      put(up, q, hip, [x, 0.4, z])
      put(up + 1, turned([-swing + (hind ? -0.6 : 1) * fold, 0, 0]), add(hip, by(q, [0, -0.19, 0])), [x, 0.21, z])
    }
  }
  rows.gallop = { steps: 20, fill: (t, out, at) => loose(t, 1, 0)(out, at) }
  rows.sniff = { steps: 20, fill: (t, out, at) => loose(t, 0, 1)(out, at) }
  const joints: V[] = [[0, 0.42, 0], [0.24, 0.5, 0], [-0.33, 0.49, 0], ...[[0.2, -0.075], [0.2, 0.075], [-0.25, -0.075], [-0.25, 0.075]].flatMap(([x, z]): V[] => [[x, 0.4, z], [x, 0.21, z]])]
  const [a, b] = [new Float32Array(wide), new Float32Array(wide)]
  for (const act of loosely) {
    const { stand } = rows,
      other = rows[act]
    rows['stand>' + act] = {
      steps: bridgeSteps,
      fill: (t, out, from) => {
        stand.fill(0, a, 0)
        other.fill(0, b, 0)
        between(a, b, (1 - Math.cos(t * Math.PI * 2)) / 2, joints, own.wide / 2, out, from)
      },
    }
  }
  return rowsOf(own.wide / 2, rows)
}
export { act }
