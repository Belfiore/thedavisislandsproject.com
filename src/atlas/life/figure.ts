// The body everyone on the map has, what they can do with it and what they wear.
//
// WHAT THIS OFFERS TO WHOEVER PUTS PEOPLE ON THE MAP (places.ts, bodies.ts, traffic.ts):
//
//   A person is one entry on the list a frame fills (schedule.ts, `Seen`), with `model` 'person' or
//   'child', and with
//     act    what they are doing: a name of `acts` below, or of an act of your own
//     phase  how far through it they are, 0 to 1 and on round again. For someone on foot it is
//            how far they have come over `strides[act] * size`, and then no foot ever slides
//     look   what they wear: a number `dress(kind, share)` gives, `share` from 0 up to 1
//     girth  from -1, slight, to 1, stout
//     head   how large the head is for the body: 1 grown, `childHead(size)` for a child
//     size   their height over 1.76 m
//     x y z  the ground between their feet, and `turn` the way they face
//   They are drawn by instances with everyone else (batch.ts), near or far as the view needs.
//
//   An ACT is a function of its phase that gives a `Stance`: where the hips, the two hands and the
//   two feet are, and how the back, the shoulders and the head are turned. The knees and the
//   elbows follow from that. To add your own, hand them to islandLife() with your streams:
//       { streams, acts: { serve: act(24, (t) => ({ ...upright(), hands: [[0.3, 1.9, -0.2], hang(0, 0.4)] })) } }
//   `upright()` is someone standing at ease: change what differs. `hang(swing, bend, out)` is an arm
//   that hangs from its shoulder. A hand or a foot that is out of reach is brought as near as it goes.
//
//   `posed(stance, look, options)` is the same body as plain triangles in one stance (a `Form`, as
//   the other models are), for a figure that is built into a mesh of your own and never moves.
//
// The body is about 1.76 m tall, faces +x and stands on y = 0, with +z on its right. It is a dozen
// rounded limbs on thirteen bones. `near` has hair, hands, shoes, hats, skirts and bags; `far` is
// the same person in a few flat faces; `speck` is what is left of either at five pixels. What is
// worn is a row of a small table of colors, one for each part of the body: a part that is not worn
// has no color and is folded away. Nobody here is anyone: no person was drawn from a photograph.
//
// Pure: no three.js but for reading colors, no clock.
import { Color } from 'three'
import { threshold } from '../day-rhythm'
import type { Form } from './batch'

export type V = [x: number, y: number, z: number]
export type Q = [x: number, y: number, z: number, w: number]

// ---------------------------------------------------------------------------------------------
// The bones.
// ---------------------------------------------------------------------------------------------

/** The bones, in the order the table of poses keeps them. */
export const bones = ['hips', 'chest', 'head', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'] as const
const [HIPS, CHEST, HEAD, ARM_L, FORE_L, ARM_R, FORE_R, THIGH_L, SHIN_L, FOOT_L, THIGH_R, SHIN_R, FOOT_R] = bones.map((_, i) => i)
/** Where each bone turns, on someone who stands straight with the arms down. Left is -z. */
const joint: V[] = [
  [0, 0.93, 0],
  [0, 1.03, 0],
  [-0.01, 1.49, 0],
  [-0.01, 1.42, -0.185],
  [-0.01, 1.13, -0.205],
  [-0.01, 1.42, 0.185],
  [-0.01, 1.13, 0.205],
  [0, 0.92, -0.09],
  [0, 0.5, -0.09],
  [0, 0.085, -0.09],
  [0, 0.92, 0.09],
  [0, 0.5, 0.09],
  [0, 0.085, 0.09],
]
const upperArm = 0.29,
  foreArm = 0.255,
  thigh = 0.42,
  shin = 0.415

export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  times = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k],
  dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  long = (a: V) => Math.sqrt(dot(a, a)),
  unit = (a: V): V => times(a, 1 / (long(a) || 1))
export const by = (q: Q, v: V): V => {
  const u: V = [q[0], q[1], q[2]]
  const t = add(cross(u, v), times(v, q[3]))
  return add(v, times(cross(u, t), 2))
}
const times4 = (a: Q, b: Q): Q => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
]
/** A turn: bent forward, leaned to the right, and turned to the left, in radians. */
export const turned = ([forward, right, left]: V): Q => {
  const f: Q = [0, 0, -Math.sin(forward / 2), Math.cos(forward / 2)],
    r: Q = [Math.sin(right / 2), 0, 0, Math.cos(right / 2)],
    l: Q = [0, Math.sin(left / 2), 0, Math.cos(left / 2)]
  return times4(l, times4(f, r))
}
/** The turn that brings the axes to these three. */
function facing(x: V, y: V, z: V): Q {
  const trace = x[0] + y[1] + z[2]
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1)
    return [(y[2] - z[1]) * s, (z[0] - x[2]) * s, (x[1] - y[0]) * s, 0.25 / s]
  }
  if (x[0] > y[1] && x[0] > z[2]) {
    const s = 2 * Math.sqrt(1 + x[0] - y[1] - z[2])
    return [0.25 * s, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]
  }
  if (y[1] > z[2]) {
    const s = 2 * Math.sqrt(1 + y[1] - x[0] - z[2])
    return [(y[0] + x[1]) / s, 0.25 * s, (z[1] + y[2]) / s, (z[0] - x[2]) / s]
  }
  const s = 2 * Math.sqrt(1 + z[2] - x[0] - y[1])
  return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, 0.25 * s, (x[1] - y[0]) / s]
}

// ---------------------------------------------------------------------------------------------
// Stances.
// ---------------------------------------------------------------------------------------------

/** An arm that hangs from its shoulder: how far it is swung forward, how far the elbow is bent, and how far it is held out from the side, in radians. */
export type Hang = { swing: number; bend: number; out: number }
export const hang = (swing = 0, bend = 0.25, out = 0.07): Hang => ({ swing, bend, out })
export type Stance = {
  /** The middle of the hips: how far ahead of the place he stands on, how high, and how far to the right. */
  hips: V
  /** How the hips, the shoulders over them and the head over those are turned: bent forward, leaned right, turned left. */
  tilt?: V
  chest?: V
  head?: V
  /** The two wrists, left and right: a place, or an arm that hangs. */
  hands: [V | Hang, V | Hang]
  /** The two ankles, left and right: 0.085 over the ground they stand on. */
  feet: [V, V]
  /** How far the toes of each point down, and how far each is turned out. */
  toes?: [number, number]
  splay?: [number, number]
  /** How far the knees and the elbows stand out to the side: 0 straight ahead, 1 half out. */
  knees?: number
  elbows?: number
}
/** Someone standing at ease. */
export const upright = (): Stance => ({ hips: [0, 0.915, 0], hands: [hang(), hang()], feet: [[0, 0.085, -0.1], [0, 0.085, 0.1]], splay: [0.12, 0.12] })

/** Where the bones of a stance are: for each, a turn and how far it is moved, eight numbers of the table. */
export function bone(stance: Stance, out: Float32Array = new Float32Array(bones.length * 8), from = 0) {
  const put = (i: number, q: Q, pivot: V, rest: V = joint[i]) => {
    const p = sub(pivot, by(q, rest))
    out.set([q[0], q[1], q[2], q[3], p[0], p[1], p[2], 0], from + i * 8)
  }
  const hips = turned(stance.tilt ?? [0, 0, 0])
  put(HIPS, hips, stance.hips)
  const waist = add(stance.hips, by(hips, sub(joint[CHEST], joint[HIPS])))
  const chest = times4(hips, turned(stance.chest ?? [0, 0, 0]))
  put(CHEST, chest, waist)
  const neck = add(waist, by(chest, sub(joint[HEAD], joint[CHEST])))
  put(HEAD, times4(chest, turned(stance.head ?? [0, 0, 0])), neck)
  /** A limb of two bones from a joint to a place, its middle joint toward `pole`. `ahead` is 1 where it bends forward, as a knee does, and -1 where it bends back. */
  const limb = (upper: number, lower: number, start: V, end: V, a: number, b: number, pole: V, ahead: 1 | -1): [Q, V] => {
    let way = sub(end, start)
    let far = long(way)
    const most = (a + b) * 0.9985,
      least = Math.abs(a - b) + 0.04
    if (far > most || far < least) {
      const to = Math.min(most, Math.max(least, far))
      way = far < 1e-6 ? [0, -to, 0] : times(way, to / far)
      far = to
      end = add(start, way)
    }
    const y = times(way, 1 / far)
    const side = unit(sub(pole, times(y, dot(pole, y))))
    const along = (a * a - b * b + far * far) / (2 * far)
    const off = Math.sqrt(Math.max(0, a * a - along * along))
    const middle = add(start, add(times(y, along), times(side, off)))
    const stand = (i: number, p: V, q: V) => {
      const up = unit(sub(p, q))
      const front = unit(sub(times(side, ahead), times(up, dot(times(side, ahead), up))))
      const turn = facing(front, up, cross(front, up))
      put(i, turn, p)
      return turn
    }
    stand(upper, start, middle)
    return [stand(lower, middle, end), end]
  }
  for (const s of [0, 1] as const) {
    const right = s ? 1 : -1
    const shoulder = add(waist, by(chest, sub(joint[s ? ARM_R : ARM_L], joint[CHEST])))
    const hand = stance.hands[s]
    let wrist: V
    const elbows = stance.elbows ?? 0.25
    if (Array.isArray(hand)) wrist = hand
    else {
      const { swing, bend, out: side } = hand
      const flat: V = [Math.sin(swing) * upperArm + Math.sin(swing + bend) * foreArm, -Math.cos(swing) * upperArm - Math.cos(swing + bend) * foreArm, 0]
      const lean = Math.sin(side) * right
      wrist = add(shoulder, by(chest, [flat[0], flat[1] * Math.cos(side), -flat[1] * lean]))
    }
    limb(s ? ARM_R : ARM_L, s ? FORE_R : FORE_L, shoulder, wrist, upperArm, foreArm, by(chest, unit([-0.8, -0.45, elbows * right])), -1)
    const hip = add(stance.hips, by(hips, sub(joint[s ? THIGH_R : THIGH_L], joint[HIPS])))
    const splay = (stance.splay?.[s] ?? 0) * -right
    const [, ankle] = limb(s ? THIGH_R : THIGH_L, s ? SHIN_R : SHIN_L, hip, stance.feet[s], thigh, shin, by(hips, unit([1, 0, ((stance.knees ?? 0) + (stance.splay?.[s] ?? 0) * 0.5) * right])), 1)
    put(s ? FOOT_R : FOOT_L, turned([stance.toes?.[s] ?? 0, 0, splay + (stance.tilt?.[2] ?? 0) * 0.3]), ankle)
  }
  return out
}

/** Something done over and over, or once, as so many steps of a table: `at` gives the stance at each. */
export type Act = { steps: number; at: (phase: number) => Stance }
export const act = (steps: number, at: Act['at']): Act => ({ steps, at })

const wave = (t: number) => Math.sin(t * Math.PI * 2),
  eased = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
/** From one value to another as `t` goes from `a` to `b`. */
const ramp = (t: number, a: number, b: number, from: number, to: number) => from + (to - from) * eased((t - a) / (b - a))

type Gait = { stride: number; /** The share of the time a foot is on the ground. */ stance: number; /** How far ahead of the hips it comes down. */ reach: number; lift: number; /** How soon in its way forward it is highest. */ kick: number; push: number; hips: number; bob: number; lean: number; twist: number; wide: number; arms: (t: number, side: 0 | 1) => V | Hang; head?: V }
/**
 * Someone on foot. A foot that is on the ground goes back under the body exactly as fast as the
 * body goes on, so it does not slide: down on the heel, flat, then up on the toes, and it swings
 * through to the front again. `phase` 0 is the right heel coming down.
 */
function gait(g: Gait): Act {
  const down = g.stride * g.stance
  const foot = (t: number): { at: [number, number]; toes: number } => {
    const u = t / g.stance
    /** The ankle over a foot that lies at `x` and is pitched `p`: about the ball of it with the heel up, about the heel with the toes up. */
    const over = (x: number, p: number): [number, number] => {
      const pivot = p > 0 ? 0.13 : -0.06
      const [a, b] = [-pivot, 0.085]
      return [x + pivot + a * Math.cos(p) + b * Math.sin(p), -a * Math.sin(p) + b * Math.cos(p)]
    }
    const strike = -0.3 * (g.stance > 0.5 ? 1 : 0.4)
    if (u <= 1) {
      const p = u < 0.16 ? ramp(u, 0, 0.16, strike, 0) : ramp(u, 0.52, 1.08, 0, g.push)
      return { at: over(g.reach - down * u, p), toes: p }
    }
    // Swinging through: it leaves the ground and comes to it again at the speed the ground goes by.
    const s = (t - g.stance) / (1 - g.stance)
    const last = ramp(1, 0.52, 1.08, 0, g.push)
    const [x0, y0] = over(g.reach - down, last),
      [x1, y1] = over(g.reach, strike)
    const v = -g.stride * (1 - g.stance)
    const [s2, s3] = [s * s, s * s * s]
    const x = x0 * (2 * s3 - 3 * s2 + 1) + v * (s3 - 2 * s2 + s) + x1 * (-2 * s3 + 3 * s2) + v * (s3 - s2)
    const high = Math.sin(Math.PI * Math.pow(s, Math.log(0.5) / Math.log(g.kick)))
    const p = s < 0.35 ? ramp(s, 0, 0.35, last, g.push * 0.8) : ramp(s, 0.35, 0.92, g.push * 0.8, strike)
    return { at: [x, y0 + (y1 - y0) * eased(s) + g.lift * high], toes: p }
  }
  return act(24, (t) => {
    const right = foot(t % 1),
      left = foot((t + 0.5) % 1)
    const swing = wave(t + 0.25)
    return {
      hips: [0, g.hips - g.bob * Math.cos(t * Math.PI * 4 + (g.stance > 0.5 ? -0.5 : Math.PI - 0.9)), 0.018 * wave(t - 0.02) * (g.stance > 0.5 ? 1 : 0.4)],
      // The hips turn with the leg that goes ahead, and the shoulders against them.
      tilt: [g.lean * 0.4, 0.03 * wave(t + 0.02), g.twist * swing],
      chest: [g.lean * 0.6, -0.03 * wave(t + 0.02), -2 * g.twist * swing],
      head: g.head ?? [-g.lean * 0.8, 0, g.twist * swing],
      hands: [g.arms(t, 0), g.arms(t, 1)],
      feet: [
        [left.at[0], left.at[1], -g.wide],
        [right.at[0], right.at[1], g.wide],
      ],
      toes: [left.toes, right.toes],
      splay: [0.08, 0.08],
    }
  })
}
/** Arms that swing against the legs: `far` each way about `rest`, with the elbows bent so much and a little more as they come forward. */
const swinging = (far: number, bend: number, rest = 0.02, out = 0.09) => (t: number, side: 0 | 1) => {
  const s = wave(t + 0.25) * (side ? -1 : 1)
  return hang(rest + far * s, bend + far * 0.45 * (s + 1) * 0.5, out)
}
const walking: Gait = { stride: 1.28, stance: 0.61, reach: 0.3, lift: 0.05, kick: 0.38, push: 0.85, hips: 0.898, bob: 0.017, lean: 0.05, twist: 0.09, wide: 0.075, arms: swinging(0.33, 0.16) }
const running: Gait = { stride: 2.05, stance: 0.36, reach: 0.27, lift: 0.27, kick: 0.36, push: 1.0, hips: 0.885, bob: 0.035, lean: 0.14, twist: 0.13, wide: 0.05, arms: swinging(0.62, 1.55, -0.22, 0.14) }

/** Where a rider's saddle, bars and pedals are, for a bicycle that stands with the middle between its wheels at 0: shared with the bicycle's own model. */
export const bicycle = {
  /** The top of the saddle, the middle of the cranks and how long they are. */
  saddle: [-0.24, 0.93, 0] as V,
  crank: [-0.08, 0.29, 0] as V,
  arm: 0.17,
  /** Where the hands are: low on a racer, high and back on a cruiser. */
  drops: [0.42, 0.93, 0.2] as V,
  flats: [0.3, 1.04, 0.29] as V,
}
/** Someone pedaling: `phase` is the turn of the cranks, 0 with the right foot at the top. */
const pedaling = (lean: number, hands: V, back: number): Act =>
  act(24, (t) => {
    const foot = (turn: number, side: number): V => {
      const a = turn * Math.PI * 2
      // The ball of the foot is on the pedal, and the ankle behind and over it.
      return [bicycle.crank[0] + Math.sin(a) * bicycle.arm - 0.1, bicycle.crank[1] + Math.cos(a) * bicycle.arm + 0.13, side * 0.1]
    }
    return {
      hips: [bicycle.saddle[0] + 0.02, bicycle.saddle[1] + 0.075, 0],
      tilt: [lean * 0.55, 0.02 * wave(t), 0],
      chest: [lean * 0.45, -0.02 * wave(t), 0],
      head: [-lean * back, 0, 0],
      hands: [[hands[0], hands[1], -hands[2]], hands],
      feet: [foot(t + 0.5, -1), foot(t, 1)],
      toes: [0.25 + 0.15 * Math.cos((t + 0.5) * Math.PI * 2), 0.25 + 0.15 * Math.cos(t * Math.PI * 2)],
      elbows: 0.6,
    }
  })

/** Leg to leg, slowly: what keeps someone who stands from being a post. */
const waiting = (t: number, by = 0.012): Pick<Stance, 'hips' | 'tilt' | 'chest' | 'feet' | 'splay' | 'toes'> => ({
  hips: [0, 0.905, by * wave(t) + 0.02],
  tilt: [0, 0.05 + 0.02 * wave(t), 0],
  chest: [0.02 + 0.01 * wave(t + 0.2), -0.06 - 0.02 * wave(t), 0.03 * wave(t)],
  feet: [
    [0.05, 0.085, -0.13],
    [-0.03, 0.085, 0.1],
  ],
  splay: [0.35, 0.18],
})
const seat = (high: number, ahead = 0.42): Pick<Stance, 'hips' | 'feet' | 'splay'> => ({
  hips: [-0.02, high + 0.09, 0],
  feet: [
    [ahead, 0.085, -0.11],
    [ahead - 0.08, 0.085, 0.12],
  ],
  splay: [0.1, 0.1],
})

/**
 * A paddle with a blade at each end, held across the lap of someone who sits in a kayak: where its middle is, how far its right
 * end is turned ahead and how far that end is tipped down, at a time of the stroke. One round is a stroke on the right, from the
 * toes back to the hips, and one on the left.
 */
export const paddleAt = (t: number) => ({ middle: [0.1, 0.84 + 0.03 * Math.cos(t * Math.PI * 4), 0] as V, turn: 0.62 * Math.cos(t * Math.PI * 2), tip: 0.74 * wave(t) })
const gripped = (t: number, side: 1 | -1): V => {
  const { middle, turn, tip } = paddleAt(t)
  const out = 0.33 * side
  return [middle[0] + out * Math.sin(turn) * Math.cos(tip) - 0.02, middle[1] - out * Math.sin(tip) + 0.02, middle[2] + out * Math.cos(turn) * Math.cos(tip)]
}

/** Everything there is to do, by name. The seats are 0.45 m high unless they say otherwise. */
export const acts = {
  walk: gait(walking),
  run: gait(running),
  /** A dog's lead in the right hand, held forward and low: see `leadHand`. */
  lead: gait({ ...walking, arms: (t, side) => (side ? [0.3, 0.98, 0.27] : swinging(0.34, 0.2)(t, side)) }),
  /** Both hands on the handle of a stroller: see `strollerAt`. */
  push: gait({ ...walking, lean: 0.12, twist: 0.05, arms: (_, side) => [0.42, 1.0, side ? 0.17 : -0.17] }),
  /** Hand in hand: the left hand is given, and the right one; and the same for a child, who reaches up. */
  handL: gait({ ...walking, arms: (t, side) => (side ? swinging(0.36, 0.2)(t, side) : hang(0.05, 0.12, 0.3)) }),
  handR: gait({ ...walking, arms: (t, side) => (side ? hang(0.05, 0.12, 0.3) : swinging(0.36, 0.2)(t, side)) }),
  reachL: gait({ ...walking, arms: (t, side) => (side ? swinging(0.42, 0.2)(t, side) : [0.12, 1.62, -0.42]) }),
  reachR: gait({ ...walking, arms: (t, side) => (side ? [0.12, 1.62, 0.42] : swinging(0.42, 0.2)(t, side)) }),
  /** Walking with something carried in the crook of an arm, and with a telephone held up. */
  carry: gait({ ...walking, arms: (t, side) => (side ? [0.17, 1.1, 0.13] : swinging(0.34, 0.2)(t, side)) }),
  phone: gait({ ...walking, arms: (t, side) => (side ? [0.27, 1.27, 0.08] : swinging(0.3, 0.2)(t, side)), head: [0.35, 0, 0] }),
  stand: act(12, (t) => ({ ...waiting(t), head: [0.02, 0, 0.1 * wave(t)], hands: [hang(0.02, 0.2), hang(0.06, 0.28)] })),
  /** A hand on the hip. */
  akimbo: act(12, (t) => ({ ...waiting(t), head: [0, 0, -0.12 * wave(t)], hands: [hang(0.05, 0.25), [0.08, 1.0, 0.18]], elbows: 1.3 })),
  /** Arms folded. */
  folded: act(12, (t) => ({ ...waiting(t), head: [0.03, 0, 0.15 * wave(t)], hands: [[0.2, 1.2, 0.08], [0.23, 1.15, -0.07]], elbows: 0.7 })),
  /** Talking, with a hand that moves. */
  talk: act(16, (t) => ({ ...waiting(t), head: [0.04 * wave(t * 2), 0, 0.12 * wave(t)], hands: [hang(0.05, 0.3), [0.3 + 0.05 * wave(t * 2), 1.18 + 0.06 * wave(t * 3), 0.16 + 0.05 * wave(t)]] })),
  /** Looking down at a telephone. */
  read: act(12, (t) => ({ ...waiting(t), head: [0.45, 0, 0.03 * wave(t)], hands: [[0.27, 1.2, -0.04], [0.27, 1.22, 0.06]] })),
  sit: act(12, (t) => ({ ...seat(0.45), chest: [0.03 + 0.01 * wave(t), 0, 0.05 * wave(t)], head: [0.03, 0, 0.25 * wave(t)], hands: [[0.27, 0.66, -0.12], [0.25, 0.66, 0.13]] })),
  /** At a table, the forearms on it. */
  table: act(16, (t) => ({ ...seat(0.45, 0.35), chest: [0.12, 0, 0.05 * wave(t)], head: [0.05, 0, 0.3 * wave(t)], hands: [[0.36, 0.78, -0.15], [0.34 - 0.08 * eased(wave(t)), 0.79 + 0.32 * eased(wave(t) * 1.6 - 0.6), 0.12]] })),
  /** On the ground, leaning back on the hands with the legs out. */
  lounge: act(12, (t) => ({ hips: [-0.1, 0.12, 0], tilt: [-0.35, 0, 0], chest: [-0.1, 0, 0.02 * wave(t)], head: [0.35, 0, 0.3 * wave(t)], hands: [[-0.48, 0.05, -0.24], [-0.48, 0.05, 0.24]], feet: [[0.68, 0.07, -0.12], [0.52, 0.085, 0.13]], toes: [-1.2, 0] })),
  ride: pedaling(0.32, bicycle.flats, 0.8),
  race: pedaling(0.86, bicycle.drops, 0.72),
  /** On the seat of a kayak, the legs along her deck: the place is her middle, at the water. */
  paddle: act(24, (t) => ({ hips: [-0.3, 0.44, 0], tilt: [0.06, 0, 0], chest: [0.12, 0.06 * wave(t), -0.34 * Math.cos(t * Math.PI * 2)], head: [-0.06, 0, 0.2 * Math.cos(t * Math.PI * 2)], hands: [gripped(t, -1), gripped(t, 1)], feet: [[0.62, 0.36, -0.15], [0.62, 0.36, 0.15]], toes: [-0.5, -0.5], knees: 0.35, elbows: 0.7 })),
  /** A child in the seat behind the saddle, 0.86 m up. */
  carried: act(4, () => ({ hips: [0, 0.1, 0], chest: [0.06, 0, 0], hands: [[0.24, 0.32, -0.14], [0.24, 0.32, 0.14]], feet: [[0.38, -0.12, -0.17], [0.38, -0.12, 0.17]] })),
} satisfies Record<string, Act>
export type ActName = keyof typeof acts
/** How far someone 1.76 m tall goes in one round of an act: two steps, or one turn of the cranks. */
export const strides: Partial<Record<string, number>> = {
  ...Object.fromEntries((['walk', 'lead', 'push', 'handL', 'handR', 'reachL', 'reachR', 'carry', 'phone'] satisfies ActName[]).map((name) => [name, walking.stride])),
  run: running.stride,
  ride: 4.6,
  race: 6.4,
}
/** Where the right hand of `lead` holds the lead, and how far ahead of someone who pushes one a stroller's middle is. */
export const leadHand: V = [0.33, 0.93, 0.27],
  strollerAt = 0.92

/** Poses laid out as rows of one table: two texels a bone, a turn and how far it is moved. A round ends where it began, so its first row stands at both ends. */
export type Table = { data: Float32Array<ArrayBuffer>; wide: number; rows: number; first: Record<string, { from: number; steps: number }> }
export function rowsOf(count: number, all: Record<string, { steps: number; fill: (phase: number, out: Float32Array, from: number) => void }>): Table {
  const wide = count * 2
  const first: Table['first'] = {}
  let rows = 0
  for (const name in all) {
    first[name] = { from: rows, steps: all[name].steps }
    rows += all[name].steps + 1
  }
  const data = new Float32Array(wide * 4 * rows)
  for (const name in all) {
    const { steps, fill } = all[name]
    for (let i = 0; i <= steps; i++) {
      const from = (first[name].from + i) * wide * 4
      fill((i % steps) / steps, data, from)
      // Each turn the way round that is nearer to the row before, for the picture is mixed from two rows.
      if (i)
        for (let b = 0; b < count; b++) {
          const [p, q] = [from - wide * 4 + b * 8, from + b * 8]
          if (data[p] * data[q] + data[p + 1] * data[q + 1] + data[p + 2] * data[q + 2] + data[p + 3] * data[q + 3] < 0) for (let k = 0; k < 4; k++) data[q + k] *= -1
        }
    }
  }
  return { data, wide, rows, first }
}
/** Every act of the body as such a table. */
export const table = (all: Record<string, Act>): Table => rowsOf(bones.length, Object.fromEntries(Object.entries(all).map(([name, { steps, at }]) => [name, { steps, fill: (t: number, out: Float32Array, from: number) => void bone(at(t), out, from) }])))

// ---------------------------------------------------------------------------------------------
// What they wear.
// ---------------------------------------------------------------------------------------------

/** The parts of the body that have a color of their own. The first ten are always there. */
export const parts = ['skin', 'shirt', 'sleeve', 'forearm', 'thigh', 'shin', 'shoe', 'hair', 'sole', 'belt', 'long', 'tail', 'crown', 'brim', 'sunhat', 'skirt', 'pack', 'bag'] as const
export type Part = (typeof parts)[number]
/** One outfit: a color for each part that is there, and how full it is cut: 0 lies on the skin, 1 stands three centimeters off it. */
type Worn = Partial<Record<Part, string | [string, number]>>
const partAt = Object.fromEntries(parts.map((p, i) => [p, i])) as Record<Part, number>

const skins = ['#e8bd9b', '#dba682', '#c98d66', '#a86f4b', '#7d4f34', '#5a3826', '#efcdb0'],
  hairs = ['#2a211c', '#3a2a20', '#54392a', '#7a5636', '#b48a55', '#d3b27c', '#8e8a84', '#c9c5bd', '#6e3a22']
const bright = ['#e8643c', '#f2b632', '#2f8f83', '#3c7fc4', '#d94f70', '#7ec24a', '#f4f2ea', '#8b5fb0', '#26b0c9'],
  plain = ['#f3f1ea', '#e7e3d6', '#8fa3b8', '#3f5877', '#27303c', '#b5533f', '#6c8a63', '#c9b48c', '#a9adb0', '#d99b9b', '#4d7f86', '#e3c04f', '#7d3c46'],
  trousers = ['#2f3d55', '#46566e', '#22262c', '#8b7b62', '#c6b48f', '#5c625f', '#6d7f95'],
  shorts = ['#c2ad84', '#5b6b7e', '#2b3138', '#8c9a7a', '#d8d2c2', '#a35a45', '#3e6a86'],
  prints = ['#d96c5a', '#4f86a8', '#efe5d0', '#c9577f', '#6fa38c', '#2f3e5c', '#e8b84e', '#f0efe9'],
  shoes = ['#f1efe9', '#2a2c30', '#8a6a4a', '#c8ccd0', '#5d4636', '#d9584a']
export const tint = (hex: string, k: number) => '#' + new Color(hex).multiplyScalar(k).getHexString()

export const one = <W>(list: readonly W[], n: number, salt: number) => list[Math.floor(threshold(n, salt) * list.length)]
/** The hair of a woman or a man: long, tied back or short. */
const hairOf = (n: number, woman: boolean): Worn => {
  const hair = one(hairs, n, 902)
  if (!woman) return threshold(n, 903) < 0.12 ? { hair: one(skins, n, 901) } : { hair }
  const how = threshold(n, 903)
  return how < 0.45 ? { hair, long: hair } : how < 0.75 ? { hair, tail: hair } : { hair }
}
/** The colors of a top and what the arms show under it. */
const top = (hex: string, skin: string, sleeves: 'long' | 'short' | 'none', full = 0.45): Worn => ({
  shirt: [hex, full],
  sleeve: sleeves === 'none' ? skin : [tint(hex, 0.97), full],
  forearm: sleeves === 'long' ? [tint(hex, 0.95), full * 0.8] : skin,
  belt: [tint(hex, 0.94), full],
})
/** Every kind of dress there is, each a function of a number: the same number, the same clothes. */
const wear = {
  /** The street and the Village on a mild day. */
  day: (n: number): Worn => {
    const skin = one(skins, n, 901),
      woman = threshold(n, 900) < 0.52
    const base: Worn = { skin, ...hairOf(n, woman), shoe: one(shoes, n, 904), sole: '#efece4' }
    const how = threshold(n, 905)
    if (woman && how < 0.3) {
      const hex = one(prints, n, 906)
      return { ...base, ...top(hex, skin, how < 0.12 ? 'none' : 'short', 0.25), thigh: skin, shin: skin, skirt: [hex, 0.4], shoe: one(['#b98d62', '#e8e0d0', '#2a2c30'], n, 907), bag: how < 0.16 ? '#8a5a3a' : undefined }
    }
    if (how < 0.62) {
      const hex = one(shorts, n, 908)
      return { ...base, ...top(one(plain, n, 906), skin, 'short'), thigh: [hex, 0.55], shin: skin, crown: threshold(n, 909) < 0.22 ? one(plain, n, 910) : undefined, brim: threshold(n, 909) < 0.22 ? one(plain, n, 910) : undefined }
    }
    const hex = one(trousers, n, 908)
    return { ...base, ...top(one(plain, n, 906), skin, how < 0.82 ? 'short' : 'long', 0.5), thigh: [hex, woman ? 0.12 : 0.5], shin: [hex, woman ? 0.15 : 0.62], pack: threshold(n, 911) < 0.16 ? one(['#2f3a48', '#7a2f2a', '#59624c'], n, 912) : undefined, bag: woman && threshold(n, 911) > 0.8 ? '#6d4a33' : undefined }
  },
  /** Out for the evening: long sleeves, darker, a skirt or two. */
  evening: (n: number): Worn => {
    const skin = one(skins, n, 901),
      woman = threshold(n, 900) < 0.52
    const base: Worn = { skin, ...hairOf(n, woman), shoe: one(['#2a2c30', '#5d4636', '#8a6a4a', '#e8e0d0'], n, 904), sole: '#3a3632' }
    if (woman && threshold(n, 905) < 0.45) {
      const hex = one(['#2b2f3a', '#7d2f3c', '#355e6b', '#d8cdb8', '#94566d'], n, 906)
      return { ...base, ...top(hex, skin, threshold(n, 907) < 0.5 ? 'long' : 'short', 0.25), thigh: skin, shin: skin, skirt: [hex, 0.35], bag: '#3a2a22' }
    }
    const hex = one(trousers, n, 908)
    return { ...base, ...top(one(['#f3f1ea', '#c8d2dc', '#33415a', '#23272e', '#8b3f38', '#5f7a6c', '#d9cdb4'], n, 906), skin, 'long', 0.5), thigh: [hex, woman ? 0.12 : 0.5], shin: [hex, woman ? 0.15 : 0.6] }
  },
  /** Out running. */
  runner: (n: number): Worn => {
    const skin = one(skins, n, 901),
      woman = threshold(n, 900) < 0.5
    const dark = one(['#22252b', '#2d3650', '#3a3d42'], n, 908)
    const hat = threshold(n, 909) < 0.3 ? one(['#f4f2ea', '#26b0c9', '#22252b'], n, 910) : undefined
    return { skin, ...hairOf(n, false), hair: one(hairs, n, 902), tail: woman ? one(hairs, n, 902) : undefined, ...top(one(bright, n, 906), skin, threshold(n, 905) < 0.55 ? 'short' : 'none', 0.3), thigh: [dark, woman ? 0.06 : 0.5], shin: woman && threshold(n, 907) < 0.6 ? [dark, 0.06] : skin, shoe: one(['#f4f2ea', '#e8643c', '#26b0c9', '#d4e34a'], n, 904), sole: '#f4f2ea', crown: hat, brim: hat }
  },
  /** On a racing bicycle: a close jersey, black shorts and a helmet. */
  racer: (n: number): Worn => {
    const skin = one(skins, n, 901)
    const helmet = one(['#f4f2ea', '#23262b', '#c8322b', '#3c7fc4'], n, 910)
    return { skin, hair: one(hairs, n, 902), tail: threshold(n, 900) < 0.3 ? one(hairs, n, 902) : undefined, ...top(one(bright, n, 906), skin, 'short', 0.08), thigh: ['#1d2024', 0.06], shin: skin, shoe: one(['#f4f2ea', '#23262b'], n, 904), sole: '#23262b', crown: [helmet, 0.7] }
  },
  /** On any other bicycle: as on foot, and more than half in a helmet. */
  rider: (n: number): Worn => {
    const worn = wear.day(n)
    const helmet = threshold(n, 909) < 0.6 ? one(['#f4f2ea', '#2f3a48', '#26b0c9', '#8f9aa3'], n, 910) : undefined
    return { ...worn, skirt: undefined, bag: undefined, brim: undefined, thigh: worn.skirt ? ['#46566e', 0.4] : worn.thigh, crown: helmet && [helmet, 0.7] }
  },
  /** For the beach: bare shoulders, trunks or a swimsuit, a straw hat. */
  beach: (n: number): Worn => {
    const skin = one(skins, n, 901),
      woman = threshold(n, 900) < 0.5
    const hex = one([...prints, ...bright], n, 906)
    const straw = threshold(n, 909) < 0.35 ? '#dcc592' : undefined
    const base: Worn = { skin, ...hairOf(n, woman), shoe: skin, sole: '#8a6a4a', sunhat: straw, crown: straw }
    if (woman) return threshold(n, 905) < 0.5 ? { ...base, ...top(hex, skin, 'none', 0.04), thigh: skin, shin: skin } : { ...base, ...top(hex, skin, 'none', 0.35), thigh: skin, shin: skin, skirt: [hex, 0.5] }
    const bare = threshold(n, 905) < 0.45
    return { ...base, ...(bare ? { shirt: skin, sleeve: skin, forearm: skin, belt: hex } : top(one(plain, n, 907), skin, 'short')), thigh: [hex, 0.6], shin: skin }
  },
  /** At the tennis courts: mostly white. */
  tennis: (n: number): Worn => {
    const skin = one(skins, n, 901),
      woman = threshold(n, 900) < 0.5
    const white = one(['#f7f6f1', '#f7f6f1', '#dfe9ee', '#f1dfe0'], n, 906)
    const cap = threshold(n, 909) < 0.55 ? '#f7f6f1' : undefined
    return { skin, ...hairOf(n, false), hair: one(hairs, n, 902), tail: woman ? one(hairs, n, 902) : undefined, ...top(white, skin, woman ? 'none' : 'short', 0.35), thigh: woman ? skin : [one(['#f7f6f1', '#2d3650', '#d8d2c2'], n, 908), 0.55], shin: skin, skirt: woman ? [white, 0] : undefined, shoe: '#f7f6f1', sole: '#dcd9d0', crown: cap, brim: cap }
  },
  /** Hospital scrubs. */
  scrubs: (n: number): Worn => {
    const skin = one(skins, n, 901),
      hex = one(['#4b7f9c', '#2f4a6d', '#5d9a94', '#7c8894', '#6a4f7d'], n, 906)
    const worn = hairOf(n, threshold(n, 900) < 0.7)
    return { skin, ...worn, ...top(hex, skin, 'short', 0.6), thigh: [hex, 0.6], shin: [hex, 0.6], shoe: one(['#f1efe9', '#2a2c30'], n, 904), sole: '#efece4' }
  },
  /** Out on the water: a life vest over a shirt or bare arms, and often a hat. */
  paddler: (n: number): Worn => {
    const worn = wear.beach(n)
    const vest = one(['#d9622b', '#e0b23f', '#c8322b', '#2f6fae', '#d9622b'], n, 911)
    const hat = threshold(n, 909) < 0.6 ? one(['#dcc592', '#f3f1ea', '#5d6f7d'], n, 910) : undefined
    return { ...worn, shirt: vest, belt: vest, sleeve: threshold(n, 905) < 0.5 ? worn.skin : one(plain, n, 907), skirt: undefined, thigh: [one(shorts, n, 908), 0.55], sunhat: hat, crown: hat }
  },
  child: (n: number): Worn => {
    const skin = one(skins, n, 901),
      girl = threshold(n, 900) < 0.5
    const hex = one(bright, n, 906)
    const cap = threshold(n, 909) < 0.25 ? one(bright, n, 910) : undefined
    return { skin, ...hairOf(n, girl), ...top(hex, skin, 'short'), thigh: [one(shorts, n, 908), 0.5], shin: skin, skirt: girl && threshold(n, 905) < 0.35 ? [hex, 0.3] : undefined, shoe: one(['#f1efe9', '#d94f70', '#3c7fc4'], n, 904), sole: '#f1efe9', crown: cap, brim: cap }
  },
}
export type Wear = keyof typeof wear
/** How many outfits there are of each kind. */
const each = 28
export const wears = Object.keys(wear) as Wear[]
/** The number of an outfit of a kind: `share` from 0 up to 1 picks which. */
export const dress = (kind: Wear, share: number) => wears.indexOf(kind) * each + Math.min(each - 1, Math.floor(share * each))
/** How large a child's head is for a body of a size: a child of three is five heads tall, and one of twelve nearly seven. */
export const childHead = (size: number) => (size >= 0.95 ? 1 : 1 + (0.95 - size) * 0.95)

/** The table of outfits: a row for each, a texel for each part of the body, in linear light. The fourth number is 0 where the part is not worn, and otherwise how full it is cut. */
export function wardrobe() {
  const rows = wears.length * each
  const data = new Float32Array(parts.length * 4 * rows)
  const c = new Color()
  wears.forEach((kind, k) => {
    for (let n = 0; n < each; n++) {
      const worn = wear[kind](k * 1000 + n * 7 + 3)
      for (const part of parts) {
        const given = worn[part] ?? (part === 'sole' ? '#d8d4ca' : part === 'belt' ? worn.shirt : undefined)
        if (!given) continue
        const [hex, full] = Array.isArray(given) ? given : [given, 0]
        c.set(hex)
        data.set([c.r, c.g, c.b, 0.4 + 0.6 * full], ((k * each + n) * parts.length + partAt[part]) * 4)
      }
    }
  })
  return { data, wide: parts.length, rows }
}

// ---------------------------------------------------------------------------------------------
// The body.
// ---------------------------------------------------------------------------------------------

/** A shape that is bent by bones and colored by a table: each corner knows its bone, its part, and how much it swells on someone stout. */
export type Bent = { positions: number[]; normals: number[]; bones: number[]; index: number[]; triangles: number }
export type Ring = { /** Its middle. */ c: V; /** Its half width front to back and side to side. */ x: number; z: number; bone: number; swell?: number }

/** Gathers the corners of a bent shape, and keeps one of each. */
export class Bender {
  positions: number[] = []
  normals: number[] = []
  bones: number[] = []
  index: number[] = []
  /** Set, what is drawn upright is laid down: its top is its front, and what lay behind it is over it. */
  lying = false
  private seen = new Map<string, number>()
  corner(p: V, n: V, bone: number, part: number, swell: number) {
    if (this.lying) {
      p = [p[1], -p[0], p[2]]
      n = [n[1], -n[0], n[2]]
    }
    const key = [...p, ...n].map((v) => Math.round(v * 2000)).join() + ',' + bone + ',' + part
    let i = this.seen.get(key)
    if (i === undefined) {
      i = this.positions.length / 3
      this.seen.set(key, i)
      this.positions.push(...p)
      this.normals.push(...n)
      this.bones.push(bone, part, swell)
    }
    this.index.push(i)
  }
  /** A flat face seen from outside with its corners in order round it. */
  face(points: V[], bone: number | number[], part: number, swell = 0) {
    const n = unit(cross(sub(points[1], points[0]), sub(points[2], points[0])))
    const of = (i: number) => (typeof bone === 'number' ? bone : bone[i])
    for (let i = 1; i + 1 < points.length; i++) for (const k of [0, i, i + 1]) this.corner(points[k], n, of(k), part, swell)
  }
  /** A box, its corners all on one bone. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, bone: number, part: number) {
    const p = (x: number, y: number, z: number): V => [x, y, z]
    this.face([p(x0, y1, z0), p(x0, y1, z1), p(x1, y1, z1), p(x1, y1, z0)], bone, part)
    this.face([p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), p(x1, y0, z1)], bone, part)
    this.face([p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0), p(x0, y0, z0)], bone, part)
    this.face([p(x0, y0, z0), p(x0, y1, z0), p(x1, y1, z0), p(x1, y0, z0)], bone, part)
    this.face([p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1), p(x0, y0, z1)], bone, part)
    this.face([p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1)], bone, part)
  }
  /**
   * A rounded limb through rings from the top down, each span with its own part. `sides` faces
   * round it; `pick` may give a corner a bone of its own; `close` caps the first ring and the last.
   */
  limb(rings: Ring[], spans: number[], sides: number, close: [top?: number, foot?: number] = [], pick?: (ring: number, z: number) => number) {
    const n = rings.length
    const place = (r: Ring, k: number): V => {
      const a = ((k + 0.5) / sides) * Math.PI * 2
      return [r.c[0] + Math.cos(a) * r.x, r.c[1], r.c[2] + Math.sin(a) * r.z]
    }
    const out = (i: number, k: number): V => {
      const a = ((k + 0.5) / sides) * Math.PI * 2
      const [up, down] = [rings[Math.max(0, i - 1)], rings[Math.min(n - 1, i + 1)]]
      const high = up.c[1] - down.c[1] || 1e-3
      const fall = ((down.x + down.z - up.x - up.z) / 2 + Math.cos(a) * (down.c[0] - up.c[0])) / high
      return unit([Math.cos(a) * rings[i].z, fall * Math.max(rings[i].x, rings[i].z), Math.sin(a) * rings[i].x])
    }
    for (let i = 0; i + 1 < n; i++) {
      const [r, q] = [rings[i], rings[i + 1]]
      if (Math.abs(r.c[1] - q.c[1]) < 1e-4) continue
      for (let k = 0; k < sides; k++) {
        const j = (k + 1) % sides
        const set: [Ring, number, number][] = [
          [r, i, k],
          [r, i, j],
          [q, i + 1, j],
          [q, i + 1, k],
        ]
        for (const t of [0, 1, 2, 0, 2, 3]) {
          const [ring, at, side] = set[t]
          const p = place(ring, side)
          this.corner(p, out(at, side), pick?.(at, p[2]) ?? ring.bone, spans[i], ring.swell ?? 0)
        }
      }
    }
    for (const [which, part] of [
      [0, close[0]],
      [1, close[1]],
    ] as const) {
      if (part === undefined) continue
      const ring = rings[which ? n - 1 : 0]
      const up: V = [0, which ? -1 : 1, 0]
      const middle: V = [ring.c[0], ring.c[1], ring.c[2]]
      for (let k = 0; k < sides; k++) {
        const j = (k + 1) % sides
        for (const p of which ? [middle, place(ring, j), place(ring, k)].reverse() : [middle, place(ring, j), place(ring, k)]) this.corner(p, up, pick?.(which ? n - 1 : 0, p[2]) ?? ring.bone, part, ring.swell ?? 0)
      }
    }
  }
  /** A bar from one place to another, of three or more flat sides and `r` thick. */
  bar(a: V, c: V, r: number, bone: number, part: number, sides = 3) {
    const along = unit(sub(c, a))
    const u = unit(cross(Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], along)),
      w = cross(along, u)
    const at = (p: V, k: number): V => {
      const t = ((k + 0.25) / sides) * Math.PI * 2
      return add(p, add(times(u, Math.cos(t) * r), times(w, Math.sin(t) * r)))
    }
    for (let k = 0; k < sides; k++) this.face([at(a, k), at(a, k + 1), at(c, k + 1), at(c, k)], bone, part)
  }
  done(): Bent {
    return { positions: this.positions, normals: this.normals, bones: this.bones, index: this.index, triangles: this.index.length / 3 }
  }
}

const P = partAt
/** The body close to: about five hundred triangles, and most hats, skirts and bags of it folded away on any one person. */
function near(): Bent {
  const b = new Bender()
  // The trunk: the seat, and the shirt over it with its hem.
  b.limb(
    [
      { c: [-0.005, 1.0, 0], x: 0.108, z: 0.15, bone: HIPS, swell: 1 },
      { c: [-0.012, 0.92, 0], x: 0.118, z: 0.165, bone: HIPS, swell: 0.9 },
      { c: [-0.005, 0.83, 0], x: 0.09, z: 0.13, bone: HIPS, swell: 0.6 },
    ],
    [P.thigh, P.thigh],
    8,
    [undefined, P.thigh],
  )
  b.limb(
    [
      { c: [-0.008, 1.475, 0], x: 0.052, z: 0.062, bone: CHEST },
      { c: [-0.012, 1.445, 0], x: 0.078, z: 0.14, bone: CHEST, swell: 0.4 },
      { c: [-0.012, 1.385, 0], x: 0.108, z: 0.172, bone: CHEST, swell: 0.7 },
      { c: [0.002, 1.27, 0], x: 0.122, z: 0.166, bone: CHEST, swell: 1 },
      { c: [0, 1.12, 0], x: 0.108, z: 0.142, bone: CHEST, swell: 1.25 },
      { c: [-0.004, 1.02, 0], x: 0.114, z: 0.152, bone: HIPS, swell: 1.2 },
      { c: [-0.01, 0.94, 0], x: 0.124, z: 0.17, bone: HIPS, swell: 1 },
    ],
    [P.shirt, P.shirt, P.shirt, P.shirt, P.shirt, P.belt],
    8,
    [P.shirt],
  )
  // The neck and the head, a little forward of it, with a nose.
  b.limb(
    [
      { c: [0.004, 1.56, 0], x: 0.05, z: 0.05, bone: HEAD },
      { c: [-0.008, 1.45, 0], x: 0.056, z: 0.06, bone: CHEST, swell: 0.3 },
    ],
    [P.skin],
    6,
  )
  b.limb(
    [
      { c: [0.012, 1.775, 0], x: 0.05, z: 0.042, bone: HEAD },
      { c: [0.012, 1.74, 0], x: 0.09, z: 0.071, bone: HEAD },
      { c: [0.014, 1.68, 0], x: 0.1, z: 0.078, bone: HEAD, swell: 0.1 },
      { c: [0.02, 1.615, 0], x: 0.09, z: 0.072, bone: HEAD, swell: 0.25 },
      { c: [0.03, 1.565, 0], x: 0.066, z: 0.05, bone: HEAD, swell: 0.3 },
      { c: [0.034, 1.545, 0], x: 0.03, z: 0.028, bone: HEAD, swell: 0.3 },
    ],
    [P.skin, P.skin, P.skin, P.skin, P.skin],
    8,
    [P.skin, P.skin],
  )
  b.face([[0.108, 1.69, 0], [0.103, 1.63, 0.018], [0.142, 1.635, 0]], HEAD, P.skin)
  b.face([[0.108, 1.69, 0], [0.142, 1.635, 0], [0.103, 1.63, -0.018]], HEAD, P.skin)
  b.face([[0.142, 1.635, 0], [0.103, 1.63, 0.018], [0.103, 1.63, -0.018]], HEAD, P.skin)
  // The hair: a cap of it that comes low behind and leaves the face free.
  {
    const sides = 8
    const at = (k: number, row: number): V => {
      const a = ((k + 0.5) / sides) * Math.PI * 2
      const back = (1 - Math.cos(a)) / 2
      const y = [1.795, 1.752, 1.712 - 0.13 * back * back][row]
      const [rx, rz] = [
        [0.05, 0.044],
        [0.1, 0.082],
        [0.112, 0.089],
      ][row]
      const pinch = row === 2 ? 1 - 0.12 * back : 1
      return [0.008 + Math.cos(a) * rx * pinch, y, Math.sin(a) * rz * pinch]
    }
    const out = (p: V, row: number): V => unit([p[0] - 0.008, row === 0 ? 0.12 : row === 1 ? 0.05 : -0.005, p[2] * 1.2])
    for (let k = 0; k < sides; k++) {
      const j = (k + 1) % sides
      for (let row = 0; row < 2; row++)
        for (const [side, r] of [[k, row], [j, row], [j, row + 1], [k, row], [j, row + 1], [k, row + 1]]) b.corner(at(side, r), out(at(side, r), r), HEAD, P.hair, 0)
      for (const p of [[0.008, 1.802, 0] as V, at(j, 0), at(k, 0)]) b.corner(p, [0, 1, 0], HEAD, P.hair, 0)
      // The band of a cap or a helmet, a little larger all round and closed over the top.
      const hat = (side: number, r: number): V => {
        const p = at(side, r === 2 ? 1 : r)
        const a = ((side + 0.5) / sides) * Math.PI * 2
        return r === 2 ? [0.008 + Math.cos(a) * 0.12, 1.706, Math.sin(a) * 0.096] : [0.008 + (p[0] - 0.008) * 1.12, p[1] + 0.016, p[2] * 1.12]
      }
      for (let row = 0; row < 2; row++) for (const [side, r] of [[k, row], [j, row], [j, row + 1], [k, row], [j, row + 1], [k, row + 1]]) b.corner(hat(side, r), out(hat(side, r), r), HEAD, P.crown, 0)
      for (const p of [[0.008, 1.822, 0] as V, hat(j, 0), hat(k, 0)]) b.corner(p, [0, 1, 0], HEAD, P.crown, 0)
      // The brim of a straw hat, all the way round.
      const straw = (side: number, r: number): V => {
        const a = ((side + 0.5) / sides) * Math.PI * 2
        return r ? [0.008 + Math.cos(a) * 0.23, 1.7 - 0.018, Math.sin(a) * 0.21] : [0.008 + Math.cos(a) * 0.1, 1.735, Math.sin(a) * 0.082]
      }
      b.face([straw(k, 0), straw(j, 0), straw(j, 1), straw(k, 1)], HEAD, P.sunhat)
      b.face([straw(k, 1), straw(j, 1), straw(j, 0), straw(k, 0)], HEAD, P.sunhat)
    }
  }
  b.face([[0.11, 1.728, -0.07], [0.11, 1.728, 0.07], [0.215, 1.706, 0.045], [0.215, 1.706, -0.045]], HEAD, P.brim)
  b.face([[0.215, 1.7, -0.045], [0.215, 1.7, 0.045], [0.11, 1.72, 0.07], [0.11, 1.72, -0.07]], HEAD, P.brim)
  // Hair to the shoulders, and hair tied back.
  b.limb(
    [
      { c: [-0.05, 1.74, 0], x: 0.055, z: 0.075, bone: HEAD },
      { c: [-0.066, 1.6, 0], x: 0.05, z: 0.088, bone: HEAD },
      { c: [-0.082, 1.43, 0], x: 0.03, z: 0.075, bone: HEAD },
    ],
    [P.long, P.long],
    6,
    [undefined, P.long],
  )
  b.limb(
    [
      { c: [-0.105, 1.72, 0], x: 0.02, z: 0.02, bone: HEAD },
      { c: [-0.15, 1.65, 0], x: 0.034, z: 0.03, bone: HEAD },
      { c: [-0.15, 1.5, 0], x: 0.012, z: 0.012, bone: HEAD },
    ],
    [P.tail, P.tail],
    5,
    [P.tail],
  )
  for (const s of [-1, 1]) {
    const [arm, fore, hipBone, shinBone, foot] = s < 0 ? [ARM_L, FORE_L, THIGH_L, SHIN_L, FOOT_L] : [ARM_R, FORE_R, THIGH_R, SHIN_R, FOOT_R]
    const z = 0.186 * s
    b.limb(
      [
        { c: [-0.01, 1.462, z * 0.94], x: 0.03, z: 0.03, bone: arm },
        { c: [-0.01, 1.425, z], x: 0.054, z: 0.05, bone: arm, swell: 0.3 },
        { c: [-0.01, 1.33, z * 1.04], x: 0.053, z: 0.047, bone: arm, swell: 0.45 },
        { c: [-0.01, 1.24, z * 1.06], x: 0.05, z: 0.044, bone: arm, swell: 0.4 },
        { c: [-0.01, 1.235, z * 1.06], x: 0.043, z: 0.038, bone: arm, swell: 0.4 },
        { c: [-0.01, 1.13, 0.205 * s], x: 0.039, z: 0.036, bone: fore, swell: 0.3 },
        { c: [-0.008, 1.05, 0.205 * s], x: 0.04, z: 0.035, bone: fore, swell: 0.3 },
        { c: [-0.004, 0.885, 0.205 * s], x: 0.027, z: 0.023, bone: fore },
      ],
      [P.sleeve, P.sleeve, P.sleeve, P.sleeve, P.forearm, P.forearm, P.forearm],
      6,
      [P.sleeve],
    )
    b.limb(
      [
        { c: [-0.004, 0.89, 0.205 * s], x: 0.024, z: 0.02, bone: fore },
        { c: [0.006, 0.82, 0.203 * s], x: 0.044, z: 0.02, bone: fore },
        { c: [0.012, 0.735, 0.198 * s], x: 0.026, z: 0.016, bone: fore },
      ],
      [P.skin, P.skin],
      5,
      [undefined, P.skin],
    )
    const l = 0.09 * s
    b.limb(
      [
        { c: [-0.004, 0.93, l * 0.98], x: 0.092, z: 0.08, bone: hipBone, swell: 0.6 },
        { c: [0, 0.78, l], x: 0.085, z: 0.077, bone: hipBone, swell: 0.6 },
        { c: [0.003, 0.61, l], x: 0.068, z: 0.063, bone: hipBone, swell: 0.4 },
        { c: [0.003, 0.605, l], x: 0.06, z: 0.056, bone: hipBone, swell: 0.4 },
        { c: [0, 0.5, l], x: 0.053, z: 0.05, bone: shinBone, swell: 0.25 },
        { c: [-0.012, 0.37, l], x: 0.053, z: 0.048, bone: shinBone, swell: 0.3 },
        { c: [-0.008, 0.115, l], x: 0.034, z: 0.031, bone: shinBone },
      ],
      [P.thigh, P.thigh, P.thigh, P.shin, P.shin, P.shin],
      6,
      [undefined, P.shin],
    )
    // The shoe: a rounded toe, a sole under it, turned with the ankle.
    const wide = [0.036, 0.046, 0.044, 0.026],
      lengths = [-0.075, 0.0, 0.11, 0.185],
      tops = [0.085, 0.105, 0.062, 0.035]
    for (let i = 0; i < 3; i++) {
      const [a, c] = [i, i + 1]
      const at = (k: number, side: number, y: number): V => [lengths[k], y, l + side * wide[k]]
      b.face([at(a, -0.8, tops[a]), at(a, 0.8, tops[a]), at(c, 0.8, tops[c]), at(c, -0.8, tops[c])], foot, P.shoe)
      b.face([at(a, 1, 0.022), at(c, 1, 0.022), at(c, 0.8, tops[c]), at(a, 0.8, tops[a])], foot, P.shoe)
      b.face([at(c, -1, 0.022), at(a, -1, 0.022), at(a, -0.8, tops[a]), at(c, -0.8, tops[c])], foot, P.shoe)
      b.face([at(a, 1.05, 0), at(c, 1.05, 0), at(c, 1, 0.022), at(a, 1, 0.022)], foot, P.sole)
      b.face([at(c, -1.05, 0), at(a, -1.05, 0), at(a, -1, 0.022), at(c, -1, 0.022)], foot, P.sole)
    }
    b.face([[lengths[0], 0, l - 0.036], [lengths[0], 0, l + 0.036], [lengths[0], tops[0], l + 0.03], [lengths[0], tops[0], l - 0.03]], foot, P.shoe)
    b.face([[lengths[3], 0, l + 0.026], [lengths[3], 0, l - 0.026], [lengths[3], tops[3], l - 0.021], [lengths[3], tops[3], l + 0.021]], foot, P.shoe)
  }
  // A skirt to the knee: it goes with the two legs, half with each.
  b.limb(
    [
      { c: [-0.004, 1.03, 0], x: 0.118, z: 0.156, bone: HIPS, swell: 1 },
      { c: [-0.01, 0.9, 0], x: 0.14, z: 0.185, bone: HIPS, swell: 1 },
      { c: [0, 0.7, 0], x: 0.165, z: 0.205, bone: THIGH_L, swell: 0.7 },
      { c: [0, 0.55, 0], x: 0.18, z: 0.22, bone: THIGH_L, swell: 0.6 },
    ],
    [P.skirt, P.skirt, P.skirt],
    8,
    [],
    (ring, z) => (ring < 2 ? HIPS : z < 0 ? THIGH_L : THIGH_R),
  )
  b.box(-0.27, -0.115, 1.1, 1.44, -0.135, 0.135, CHEST, P.pack)
  b.box(-0.09, 0.11, 0.5, 0.73, 0.215, 0.275, FORE_R, P.bag)
  return b.done()
}
/** The same person in a few flat faces: what there is to see at eight to twenty pixels. */
function far(): Bent {
  const b = new Bender()
  b.limb([{ c: [0, 1.46, 0], x: 0.11, z: 0.2, bone: CHEST, swell: 0.6 }, { c: [0, 1.15, 0], x: 0.15, z: 0.2, bone: CHEST, swell: 1 }, { c: [0, 0.94, 0], x: 0.16, z: 0.21, bone: HIPS, swell: 1 }], [P.shirt, P.shirt], 4, [P.shirt])
  b.limb([{ c: [0.02, 1.72, 0], x: 0.12, z: 0.1, bone: HEAD }, { c: [0.02, 1.53, 0], x: 0.1, z: 0.085, bone: HEAD }], [P.skin], 4)
  b.limb([{ c: [0.005, 1.8, 0], x: 0.09, z: 0.08, bone: HEAD }, { c: [-0.005, 1.68, 0], x: 0.135, z: 0.115, bone: HEAD }], [P.hair], 4, [P.hair])
  b.limb([{ c: [0.005, 1.82, 0], x: 0.1, z: 0.09, bone: HEAD }, { c: [0.02, 1.69, 0], x: 0.15, z: 0.125, bone: HEAD }], [P.crown], 4, [P.crown])
  for (const s of [-1, 1]) {
    const [arm, fore, hipBone, shinBone, foot] = s < 0 ? [ARM_L, FORE_L, THIGH_L, SHIN_L, FOOT_L] : [ARM_R, FORE_R, THIGH_R, SHIN_R, FOOT_R]
    b.limb([{ c: [-0.01, 1.44, 0.19 * s], x: 0.06, z: 0.055, bone: arm }, { c: [-0.01, 1.16, 0.205 * s], x: 0.055, z: 0.05, bone: arm }], [P.sleeve], 3)
    b.limb([{ c: [-0.01, 1.18, 0.205 * s], x: 0.05, z: 0.045, bone: fore }, { c: [0, 0.76, 0.205 * s], x: 0.035, z: 0.035, bone: fore }], [P.forearm], 3)
    b.limb([{ c: [0, 0.95, 0.09 * s], x: 0.105, z: 0.095, bone: hipBone, swell: 0.6 }, { c: [0, 0.5, 0.09 * s], x: 0.07, z: 0.065, bone: shinBone, swell: 0.3 }], [P.thigh], 4)
    b.limb([{ c: [0, 0.5, 0.09 * s], x: 0.07, z: 0.065, bone: shinBone, swell: 0.3 }, { c: [0, 0.06, 0.09 * s], x: 0.045, z: 0.045, bone: shinBone }], [P.shin], 4)
    b.face([[-0.07, 0.07, 0.09 * s - 0.05], [-0.07, 0.07, 0.09 * s + 0.05], [0.18, 0.05, 0.09 * s + 0.045], [0.18, 0.05, 0.09 * s - 0.045]], foot, P.shoe)
  }
  b.limb([{ c: [0, 1.0, 0], x: 0.16, z: 0.21, bone: HIPS }, { c: [0, 0.55, 0], x: 0.24, z: 0.29, bone: THIGH_L }], [P.skirt], 4, [], (ring, z) => (ring < 1 ? HIPS : z < 0 ? THIGH_L : THIGH_R))
  return b.done()
}
/** What is left at five pixels: legs, a shirt and a head. */
function speck(): Bent {
  const b = new Bender()
  b.limb([{ c: [0, 0.95, 0], x: 0.17, z: 0.21, bone: HIPS }, { c: [0, 0, 0], x: 0.13, z: 0.17, bone: HIPS }], [P.thigh], 3)
  b.limb([{ c: [0, 1.5, 0], x: 0.2, z: 0.28, bone: HIPS }, { c: [0, 0.9, 0], x: 0.18, z: 0.24, bone: HIPS }], [P.shirt], 4, [P.shirt])
  b.limb([{ c: [0, 1.8, 0], x: 0.13, z: 0.13, bone: HIPS }, { c: [0, 1.5, 0], x: 0.12, z: 0.12, bone: HIPS }], [P.hair], 3, [P.hair])
  return b.done()
}
export const body = { near, far, speck }

/** The boxes that cast a standing person's shadow: legs, trunk with the arms, and head, one over the other. */
export const bodyShade: Form['shade'] = [
  [0, 0.45, 0, 0.26, 0.9, 0.2],
  [0, 1.19, 0, 0.2, 0.56, 0.4],
  [0.01, 1.64, 0, 0.18, 0.26, 0.15],
]

// ---------------------------------------------------------------------------------------------
// The same body in one stance, as plain triangles.
// ---------------------------------------------------------------------------------------------

/** A body in one stance and one outfit, as plain triangles that stand on the place given: for a figure built into a mesh that never moves. */
export function posed(stance: Stance, look: number, how: { size?: number; girth?: number; head?: number; far?: boolean; x?: number; y?: number; z?: number; turn?: number } = {}): Form {
  const { size = 1, girth = 0, head = 1, x = 0, y = 0, z = 0, turn = 0 } = how
  const shape = how.far ? far() : near()
  const worn = (closet ??= wardrobe())
  const at = bone(stance)
  const out = { positions: [] as number[], normals: [] as number[], colours: [] as number[], paint: [] as number[], shade: bodyShade }
  const [c, s] = [Math.cos(turn), Math.sin(turn)]
  for (let t = 0; t < shape.index.length; t += 3) {
    const part = shape.bones[shape.index[t] * 3 + 1]
    const o = (look * worn.wide + part) * 4
    if (!worn.data[o + 3]) continue
    for (let k = 0; k < 3; k++) {
      const i = shape.index[t + k]
      const which = shape.bones[i * 3],
        swell = shape.bones[i * 3 + 2]
      const n: V = [shape.normals[i * 3], shape.normals[i * 3 + 1], shape.normals[i * 3 + 2]]
      let p: V = [shape.positions[i * 3], shape.positions[i * 3 + 1], shape.positions[i * 3 + 2]]
      p = add(p, times(n, swollen(worn.data[o + 3], swell, girth)))
      if (which === HEAD) p = add(joint[HEAD], times(sub(p, joint[HEAD]), head))
      const q: Q = [at[which * 8], at[which * 8 + 1], at[which * 8 + 2], at[which * 8 + 3]]
      p = times(add(by(q, p), [at[which * 8 + 4], at[which * 8 + 5], at[which * 8 + 6]]), size)
      const m = by(q, n)
      out.positions.push(x + p[0] * c + p[2] * s, y + p[1], z - p[0] * s + p[2] * c)
      out.normals.push(m[0] * c + m[2] * s, m[1], -m[0] * s + m[2] * c)
      out.colours.push(worn.data[o], worn.data[o + 1], worn.data[o + 2])
      out.paint.push(0)
    }
  }
  return out
}
let closet: ReturnType<typeof wardrobe> | undefined
/** How far a corner stands out from the body it was drawn on, in meters: by the cut of what is worn, and by the build. The picture's own program says the same (batch.ts). */
const swollen = (cut: number, swell: number, girth: number) => (cut - 0.4) * 0.05 + swell * girth * 0.05
export { joint as jointsAt, HEAD as headBone }
