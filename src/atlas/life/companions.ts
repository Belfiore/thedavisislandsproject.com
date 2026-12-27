// What goes with people: a dog on a lead, the bicycle under a rider, a child's stroller.
//
// The dog and the bicycle are bent by a table of poses and colored by a table of parts, as people
// are (figure.ts), so a hundred of either are one draw and every one can be its own color. A
// bicycle is one of five kinds that differ in their bars, tires and what they carry. No make of
// bicycle and no breed of dog is drawn after any one there is.
import { Color } from 'three'
import { threshold } from '../day-rhythm'
import { add, Bender, bicycle, by, one, rowsOf, turned, type Bent, type Q, type Table, type V } from './figure'

// ---------------------------------------------------------------------------------------------
// The dog. At size 1 it is 0.58 m at the shoulder.
// ---------------------------------------------------------------------------------------------
const [TRUNK, SKULL, TAIL] = [0, 1, 2]
/** Its legs: for each the bone above the knee and the one below, where they turn, and when in the round it is put down. */
const legs = [
  { up: 3, low: 4, x: 0.2, z: -0.075, at: 0, hind: false },
  { up: 5, low: 6, x: 0.2, z: 0.075, at: 0.5, hind: false },
  { up: 7, low: 8, x: -0.25, z: -0.075, at: 0.5, hind: true },
  { up: 9, low: 10, x: -0.25, z: 0.075, at: 0, hind: true },
]
const hipAt = 0.4,
  kneeAt = 0.21
const pivot = (i: number): V => {
  if (i === SKULL) return [0.24, 0.5, 0]
  if (i === TAIL) return [-0.33, 0.49, 0]
  const leg = legs.find((l) => l.up === i || l.low === i)
  return leg ? [leg.x, leg.up === i ? hipAt : kneeAt, leg.z] : [0, 0.42, 0]
}
/** How far a dog of size 1 goes in one round of its trot. */
export const dogStride = 0.72
const wave = (t: number) => Math.sin(t * Math.PI * 2)
const dogPose = (t: number, going: number, sitting: number) => (out: Float32Array, from: number) => {
  const put = (i: number, q: Q, p: V, rest: V = pivot(i)) => {
    const moved = by(q, rest)
    out.set([q[0], q[1], q[2], q[3], p[0] - moved[0], p[1] - moved[1], p[2] - moved[2], 0], from + i * 8)
  }
  const bob = 0.012 * going * Math.cos(t * Math.PI * 4)
  const trunk = turned([-0.62 * sitting, 0.025 * going * wave(t), 0])
  const middle: V = [0, 0.42 + bob - 0.06 * sitting, 0]
  put(TRUNK, trunk, middle)
  const on = (p: V) => add(middle, by(trunk, [p[0], p[1] - 0.42, p[2]]))
  put(SKULL, turned([0.06 * going * Math.cos(t * Math.PI * 4) - 0.1 * sitting, 0, 0.12 * wave(t) * (1 - going * 0.6)]), on(pivot(SKULL)))
  put(TAIL, turned([-0.25, 0, 0.45 * wave(t * 2)]), on(pivot(TAIL)))
  for (const leg of legs) {
    const u = (t + leg.at) % 1
    // Half the round on the ground, going back; the other half in the air, folded and coming forward.
    const swing = going * (u < 0.52 ? 0.44 - (u / 0.52) * 0.88 : -0.44 + ((u - 0.52) / 0.48) * 0.88)
    const fold = going * (u < 0.52 ? 0 : Math.sin(((u - 0.52) / 0.48) * Math.PI)) * 0.95
    const up = turned([-swing + (leg.hind ? 1.25 * sitting : 0), 0, 0])
    const top = on([leg.x, hipAt, leg.z])
    put(leg.up, up, top)
    const knee = add(top, by(up, [0, kneeAt - hipAt, 0]))
    put(leg.low, turned([-swing + (leg.hind ? -1.5 * sitting : 0) + (leg.hind ? -0.5 : 1) * fold, 0, 0]), knee)
  }
}
export const dogTable = (): Table =>
  rowsOf(11, {
    trot: { steps: 20, fill: (t, out, from) => dogPose(t, 1, 0)(out, from) },
    stand: { steps: 12, fill: (t, out, from) => dogPose(t, 0, 0)(out, from) },
    sit: { steps: 12, fill: (t, out, from) => dogPose(t, 0, 1)(out, from) },
  })
const dogParts = ['coat', 'second', 'ear', 'nose', 'collar', 'plume'] as const
const coats: Partial<Record<(typeof dogParts)[number], string>>[] = [
  { coat: '#c99a5b', second: '#dcb47c', ear: '#b88548', plume: '#dcb47c' },
  { coat: '#2a2624', second: '#35302c', ear: '#1f1c1a' },
  { coat: '#4a3222', second: '#5b3f2b', ear: '#3a2719' },
  { coat: '#ece4d4', second: '#f6f1e6', ear: '#dccfb6', plume: '#f6f1e6' },
  { coat: '#8c6a48', second: '#e9e0cf', ear: '#6d4f34' },
  { coat: '#2b2725', second: '#e8e2d6', ear: '#2b2725', plume: '#e8e2d6' },
  { coat: '#a8693f', second: '#c98d5e', ear: '#8f5631', plume: '#c98d5e' },
  { coat: '#8f9298', second: '#c5c7ca', ear: '#74777d' },
  { coat: '#cbb08a', second: '#efe5d2', ear: '#a98a62' },
  { coat: '#f3efe6', second: '#f3efe6', ear: '#c98d5e' },
]
const collars = ['#c8322b', '#3c7fc4', '#2a2c30', '#7ec24a', '#d94f70']
function dogBody(fine: boolean): Bent {
  const b = new Bender()
  const [sides, legSides] = fine ? [7, 5] : [4, 3]
  b.lying = true
  // A ring's first number is how far below 0 its middle lies: laid down, that is its height.
  b.limb(
    [
      { c: [-0.46, 0.27, 0], x: 0.09, z: 0.07, bone: TRUNK },
      { c: [-0.42, 0.18, 0], x: 0.145, z: 0.108, bone: TRUNK, swell: 1 },
      ...(fine ? [{ c: [-0.43, 0.02, 0] as V, x: 0.135, z: 0.112, bone: TRUNK, swell: 1.2 }] : []),
      { c: [-0.455, -0.17, 0], x: 0.1, z: 0.09, bone: TRUNK, swell: 1 },
      { c: [-0.46, -0.32, 0], x: 0.085, z: 0.075, bone: TRUNK, swell: 0.5 },
    ],
    [1, 0, 0, 0],
    sides,
    [1, 0],
  )
  // The neck up to the skull, then the brow and the muzzle.
  b.limb([{ c: [-0.63, 0.36, 0], x: 0.06, z: 0.055, bone: SKULL }, { c: [-0.49, 0.17, 0], x: 0.095, z: 0.08, bone: TRUNK }], [0], sides)
  b.limb(
    [
      { c: [-0.645, 0.48, 0], x: 0.05, z: 0.05, bone: SKULL },
      { c: [-0.675, 0.41, 0], x: 0.068, z: 0.064, bone: SKULL },
      { c: [-0.67, 0.31, 0], x: 0.055, z: 0.055, bone: SKULL },
    ],
    [0, 0],
    sides,
    [0, 0],
  )
  b.limb([{ c: [-0.632, 0.585, 0], x: 0.026, z: 0.024, bone: SKULL }, { c: [-0.64, 0.46, 0], x: 0.038, z: 0.034, bone: SKULL }], [1], fine ? 5 : 3, [3])
  b.lying = false
  if (fine) {
    b.lying = true
    b.limb([{ c: [-0.585, 0.315, 0], x: 0.078, z: 0.07, bone: SKULL }, { c: [-0.55, 0.285, 0], x: 0.084, z: 0.074, bone: SKULL }], [4], 7)
    b.lying = false
  }
  for (const s of [-1, 1]) {
    b.face(s > 0 ? [[0.36, 0.735, 0.04], [0.41, 0.725, 0.055], [0.375, 0.635, 0.082]] : [[0.375, 0.635, -0.082], [0.41, 0.725, -0.055], [0.36, 0.735, -0.04]], SKULL, 2)
    b.face(s > 0 ? [[0.375, 0.635, 0.082], [0.41, 0.725, 0.055], [0.36, 0.735, 0.04]] : [[0.36, 0.735, -0.04], [0.41, 0.725, -0.055], [0.375, 0.635, -0.082]], SKULL, 2)
  }
  b.bar([-0.31, 0.5, 0], [-0.5, 0.66, 0], 0.022, TAIL, 0, fine ? 4 : 3)
  if (fine) b.bar([-0.42, 0.585, 0], [-0.56, 0.62, 0], 0.045, TAIL, 5, 4)
  for (const leg of legs) {
    const back = leg.hind ? 1 : 0
    b.limb([{ c: [leg.x + 0.01 * back, hipAt + 0.05, leg.z], x: 0.055 + 0.022 * back, z: 0.036, bone: leg.up }, { c: [leg.x - 0.01 * back, kneeAt, leg.z], x: 0.03, z: 0.024, bone: leg.low }], [0], legSides)
    b.limb([{ c: [leg.x - 0.01 * back, kneeAt, leg.z], x: 0.03, z: 0.024, bone: leg.low }, { c: [leg.x, 0.03, leg.z], x: 0.021, z: 0.02, bone: leg.low }], [1], legSides)
    if (fine) b.box(leg.x - 0.024, leg.x + 0.05, 0, 0.04, leg.z - 0.026, leg.z + 0.026, leg.low, 1)
  }
  return b.done()
}
export const dogForm = { near: () => dogBody(true), far: () => dogBody(false) }
export const dogShade: [number, number, number, number, number, number][] = [
  [-0.05, 0.42, 0, 0.62, 0.24, 0.19],
  [0.42, 0.65, 0, 0.24, 0.14, 0.12],
]
const dogRows = 30
/** The number of a dog's coat, by a number from 0 up to 1. */
export const coatOf = (share: number) => Math.min(dogRows - 1, Math.floor(share * dogRows))
/** Where the lead is made fast to a dog of size 1, and where the hand that holds it lies from the dog, is the walker's business. */
export const collarAt: V = [0.3, 0.6, 0]

/** A table of colors for the parts of a thing: a row for each of its kinds. */
function colorsOf(parts: readonly string[], rows: Record<string, string | undefined>[]) {
  const data = new Float32Array(parts.length * 4 * rows.length)
  const c = new Color()
  rows.forEach((row, n) =>
    parts.forEach((part, i) => {
      const hex = row[part]
      if (hex) data.set([c.set(hex).r, c.g, c.b, 0.4], (n * parts.length + i) * 4)
    }),
  )
  return { data, wide: parts.length, rows: rows.length }
}
export const dogColors = () => colorsOf(dogParts, Array.from({ length: dogRows }, (_, n) => ({ ...coats[n % coats.length], nose: '#1d1a19', collar: collars[Math.floor(threshold(n, 921) * collars.length)] })))

// ---------------------------------------------------------------------------------------------
// The bicycle: 1.02 m between its hubs, wheels of 0.68 m, standing on y = 0 with its middle at 0.
// ---------------------------------------------------------------------------------------------
const [FRAME, CRANK, PEDAL_R, PEDAL_L] = [0, 1, 2, 3]
const bikeParts = ['frame', 'tire', 'metal', 'saddle', 'straight', 'drop', 'swept', 'basket', 'child', 'battery', 'guard', 'lamp'] as const
export type Bicycle = 'racer' | 'cruiser' | 'plain' | 'electric' | 'seat'
const bikeKinds: Bicycle[] = ['racer', 'cruiser', 'plain', 'electric', 'seat']
const bikeEach = 8
/** The number of a bicycle of a kind, by a number from 0 up to 1. */
export const bikeOf = (kind: Bicycle, share: number) => bikeKinds.indexOf(kind) * bikeEach + Math.min(bikeEach - 1, Math.floor(share * bikeEach))
export const bikeColors = () =>
  colorsOf(
    bikeParts,
    bikeKinds.flatMap((kind, k) =>
      Array.from({ length: bikeEach }, (_, i): Record<string, string | undefined> => {
        const n = k * 100 + i
        const frame = one(kind === 'racer' ? ['#23262b', '#c8322b', '#f0eee6', '#2c5f9e', '#3a4a52'] : kind === 'cruiser' ? ['#7fb7b0', '#e6d9b8', '#d58a7b', '#4f7fae', '#2a2c30', '#b7c98a'] : ['#2a2c30', '#4a5b6b', '#8b3a33', '#5f7a55', '#c9ccce'], n, 931)
        const plain = kind === 'cruiser' ? { swept: '#c9cdcd' } : kind === 'racer' ? { drop: '#23262b' } : { straight: '#2a2c30' }
        return { frame, tire: kind === 'cruiser' && i % 3 === 0 ? '#e4ddc8' : '#24272a', metal: '#a9aeb0', saddle: kind === 'cruiser' ? '#7a5436' : '#23262b', ...plain, basket: kind === 'cruiser' && i % 2 === 0 ? '#a8865a' : undefined, child: kind === 'seat' ? '#5b6b7e' : undefined, battery: kind === 'electric' ? '#1f2224' : undefined, guard: kind === 'cruiser' || kind === 'electric' ? frame : undefined, lamp: kind === 'racer' ? undefined : '#e8ebe6' }
      }),
    ),
  )
export const bikeTable = (): Table =>
  rowsOf(4, {
    roll: {
      steps: 24,
      fill: (t, out, from) => {
        const put = (i: number, turn: number, at: V, rest: V) => {
          const q = turned([turn, 0, 0])
          const moved = by(q, rest)
          out.set([q[0], q[1], q[2], q[3], at[0] - moved[0], at[1] - moved[1], at[2] - moved[2], 0], from + i * 8)
        }
        const a = t * Math.PI * 2
        put(FRAME, 0, [0, 0, 0], [0, 0, 0])
        put(CRANK, a, bicycle.crank, bicycle.crank)
        // The pedals go round with the cranks and stay level.
        for (const [i, s] of [[PEDAL_R, 1], [PEDAL_L, -1]] as const) put(i, 0, [bicycle.crank[0] + Math.sin(a) * bicycle.arm * s, bicycle.crank[1] + Math.cos(a) * bicycle.arm * s, 0], [bicycle.crank[0], bicycle.crank[1] + bicycle.arm * s, 0])
      },
    },
  })
function bike(fine: boolean): Bent {
  const b = new Bender()
  const hubs: V[] = [
    [-0.51, 0.34, 0],
    [0.51, 0.34, 0],
  ]
  const wheel = ([x, y]: V, part: number, r: number, deep: number, wide: number, sides: number, from = 0, to = 1) => {
    const at = (k: number, rad: number, z: number): V => {
      const a = (from + ((to - from) * k) / sides) * Math.PI * 2
      return [x + Math.cos(a) * rad, y + Math.sin(a) * rad, z]
    }
    for (let k = 0; k < sides; k++) {
      const j = k + 1
      b.face([at(k, r, wide), at(k, r, -wide), at(j, r, -wide), at(j, r, wide)], FRAME, part)
      if (!deep) {
        b.face([at(k, r, -wide), at(k, r, wide), at(j, r, wide), at(j, r, -wide)], FRAME, part)
        continue
      }
      b.face([at(k, r - deep, wide), at(k, r, wide), at(j, r, wide), at(j, r - deep, wide)], FRAME, part)
      b.face([at(j, r - deep, -wide), at(j, r, -wide), at(k, r, -wide), at(k, r - deep, -wide)], FRAME, part)
      if (fine) b.face([at(k, r - deep, -wide), at(k, r - deep, wide), at(j, r - deep, wide), at(j, r - deep, -wide)], FRAME, 2)
    }
  }
  for (const hub of hubs) wheel(hub, 1, 0.34, fine ? 0.04 : 0.055, fine ? 0.018 : 0.022, fine ? 14 : 7)
  const [rear, front] = hubs
  const pedals = bicycle.crank,
    seatPost: V = [-0.215, 0.83, 0],
    headTop: V = [0.33, 0.86, 0],
    headLow: V = [0.375, 0.68, 0]
  const r = fine ? 0.017 : 0.024
  b.bar(seatPost, [0.335, 0.82, 0], r, FRAME, 0)
  b.bar(pedals, headLow, r * 1.15, FRAME, 0)
  b.bar(pedals, seatPost, r, FRAME, 0)
  if (fine) {
    for (const s of [-0.045, 0.045]) {
      b.bar([rear[0], rear[1], s], [pedals[0], pedals[1], s * 0.6], 0.01, FRAME, 0)
      b.bar([rear[0], rear[1], s], [seatPost[0], seatPost[1] - 0.05, s * 0.4], 0.009, FRAME, 0)
      b.bar([front[0], front[1], s], [headLow[0], headLow[1], s * 0.8], 0.012, FRAME, 0)
    }
    b.bar(headLow, [headTop[0] - 0.015, headTop[1] + 0.06, 0], 0.02, FRAME, 0, 4)
    b.bar(seatPost, [bicycle.saddle[0], bicycle.saddle[1] - 0.03, 0], 0.013, FRAME, 2)
  } else {
    b.bar(rear, pedals, 0.018, FRAME, 0)
    b.bar(front, headTop, 0.022, FRAME, 0)
  }
  // The saddle: wide behind and narrow in front.
  const [sx, sy] = bicycle.saddle
  b.face([[sx - 0.13, sy, -0.075], [sx - 0.13, sy, 0.075], [sx + 0.13, sy - 0.01, 0.025], [sx + 0.13, sy - 0.01, -0.025]], FRAME, 3)
  b.face([[sx - 0.13, sy - 0.05, 0.06], [sx + 0.13, sy - 0.05, 0.02], [sx + 0.13, sy - 0.01, 0.025], [sx - 0.13, sy, 0.075]], FRAME, 3)
  b.face([[sx + 0.13, sy - 0.05, -0.02], [sx - 0.13, sy - 0.05, -0.06], [sx - 0.13, sy, -0.075], [sx + 0.13, sy - 0.01, -0.025]], FRAME, 3)
  // The three kinds of bars, of which one is there.
  const stem: V = [0.315, 0.92, 0]
  const thick = fine ? 0.013 : 0.02
  const [fx, fy, fz] = bicycle.flats,
    [dx, dy, dz] = bicycle.drops
  for (const s of [-1, 1]) {
    b.bar([stem[0] + 0.05, 1.0, 0], [fx + 0.03, fy - 0.02, s * (fz + 0.04)], thick, FRAME, 4)
    b.bar([stem[0] + 0.06, 1.0, 0], [stem[0] + 0.07, fy + 0.04, s * 0.19], thick, FRAME, 6)
    b.bar([stem[0] + 0.07, fy + 0.04, s * 0.19], [fx - 0.06, fy - 0.01, s * (fz + 0.01)], thick, FRAME, 6)
    b.bar([stem[0] + 0.05, 0.98, 0], [dx - 0.04, 0.98, s * dz], thick, FRAME, 5)
    if (fine) {
      b.bar([dx - 0.04, 0.98, s * dz], [dx + 0.07, 0.95, s * dz], thick, FRAME, 5)
      b.bar([dx + 0.07, 0.95, s * dz], [dx + 0.03, 0.85, s * dz], thick, FRAME, 5)
      b.bar([dx + 0.03, 0.85, s * dz], [dx - 0.07, 0.84, s * dz], thick, FRAME, 5)
    }
  }
  if (fine) {
    b.bar([headTop[0] - 0.015, headTop[1] + 0.05, 0], [stem[0] + 0.05, 1.0, 0], 0.014, FRAME, 2)
    // Cranks, chain wheel and pedals.
    const [cx, cy] = bicycle.crank
    const ring = (k: number): V => [cx + Math.cos((k * Math.PI) / 4) * 0.095, cy + Math.sin((k * Math.PI) / 4) * 0.095, 0.05]
    for (let k = 0; k < 8; k++) b.face([[cx, cy, 0.05], ring(k), ring(k + 1)], CRANK, 2)
    b.bar([cx, cy, 0.075], [cx, cy + bicycle.arm, 0.085], 0.011, CRANK, 2)
    b.bar([cx, cy, -0.075], [cx, cy - bicycle.arm, -0.085], 0.011, CRANK, 2)
    b.box(cx - 0.045, cx + 0.045, cy + bicycle.arm - 0.012, cy + bicycle.arm + 0.012, 0.09, 0.17, PEDAL_R, 1)
    b.box(cx - 0.045, cx + 0.045, cy - bicycle.arm - 0.012, cy - bicycle.arm + 0.012, -0.17, -0.09, PEDAL_L, 1)
    // What some carry: a basket, a battery on the tube, guards over the wheels, a lamp.
    b.box(0.44, 0.7, 0.78, 1.0, -0.17, 0.17, FRAME, 7)
    b.bar([0.04, 0.42, 0], [0.27, 0.6, 0], 0.042, FRAME, 9, 6)
    wheel(rear, 10, 0.375, 0, 0.035, 5, 0.08, 0.5)
    wheel(front, 10, 0.375, 0, 0.035, 5, 0.12, 0.52)
    b.box(0.41, 0.46, 0.88, 0.94, -0.03, 0.03, FRAME, 11)
  } else b.box(0.44, 0.7, 0.78, 1.0, -0.17, 0.17, FRAME, 7)
  // The seat for a child over the back wheel: a pan, a high back and its two sides.
  b.box(-0.66, -0.38, 0.8, 0.86, -0.15, 0.15, FRAME, 8)
  b.box(-0.7, -0.64, 0.8, 1.3, -0.16, 0.16, FRAME, 8)
  if (fine) for (const s of [-1, 1]) b.box(-0.66, -0.46, 0.86, 1.02, s * 0.165 - 0.012, s * 0.165 + 0.012, FRAME, 8)
  return b.done()
}
/** Where a child sits in that seat. */
export const childSeat: V = [-0.52, 0.86, 0]
export const bikeForm = { near: () => bike(true), far: () => bike(false) }
export const bikeShade: [number, number, number, number, number, number][] = [
  [0, 0.42, 0, 1.45, 0.62, 0.05],
  [-0.05, 1.22, 0, 0.46, 0.7, 0.36],
]
