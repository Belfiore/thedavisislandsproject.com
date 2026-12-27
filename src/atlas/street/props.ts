// Trees and street lights for the present street, placed from the street survey.
// Every one carries the survey row it comes from. Nothing here is drawn for an earlier year.
import { survey, type SurveyLight, type SurveyTree } from '../../content/streetscape'
import { present, type EvidenceClass } from '../../content/village'
import { local } from '../geo'
import { oakLeaves } from '../flora'
import { record } from './record'
import { walls } from './outline'
import { Tools, type Confidence, type Instance, type Model, type Part, type Provenance, dark } from './parts'
import { street, world, type V } from './route'

/** The research evidence classes, folded into the three levels the scene reports. */
export const confidenceOf = (evidence: EvidenceClass | null): Confidence =>
  evidence === 'verified_primary_fact' || evidence === 'corroborated_fact' ? 'measured' : evidence === 'estimate' ? 'estimated' : 'interpreted'

/** A prototype is drawn in its own frame: x and y on the ground, z up, base at the origin. */
const frame = (x: number, y: number, z: number): V => [x, z, y]
export function prototype(model: Model, name: string) {
  const t = new Tools(model, name, 0, frame)
  t.part.instances = []
  return t
}
/** The crown radius that holds nine tenths of a prototype's leaves, and its top. */
function extent(part: Part, above: number) {
  const reach: number[] = []
  let top = 0
  for (const [, ...corners] of part.faces)
    for (const [x, y, z] of corners as V[]) {
      top = Math.max(top, y)
      if (y > above) reach.push(Math.hypot(x, z))
    }
  reach.sort((a, b) => a - b)
  return { radius: reach[Math.floor(reach.length * 0.9)] ?? 1, top }
}

// One palette for every oak on the island: the trees planted by rule and raised from lidar crowns use it too.
const leaves = oakLeaves
/**
 * A spreading live oak: a short trunk, limbs that bend up into a low dome of leaf clusters, and
 * each cluster a dark heart under a shell of small leaf sprays, lighter toward the sky. Drawn about
 * `ox`, `oy` on the ground, so the first street study's trees are the same tree placed by eye.
 */
export function broadleaf(t: Tools, r: number, sprays: number, full: boolean, ox = 0, oy = 0, base = 0, seed = 4099) {
  let state = seed
  const rand = () => ((state = Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  const at = (x: number, y: number, z: number): V => [ox + x, oy + y, base + z]
  const lean = 0.18 + rand() * 0.12,
    turn = rand() * 6.283
  const fork = at(Math.cos(turn) * lean, Math.sin(turn) * lean, 2.65)
  // The trunk is drawn slim: a crown is scaled up to twice over, and the trunk scales with it.
  t.rod('#6b5a47', at(0, 0, 0), at(Math.cos(turn) * lean * 0.2, Math.sin(turn) * lean * 0.2, 0.45), r * 0.082, r * 0.056, 9)
  t.rod('#655543', at(Math.cos(turn) * lean * 0.2, Math.sin(turn) * lean * 0.2, 0.45), fork, r * 0.056, r * 0.047, 9)
  // The clusters: a ring at the crown's edge, a ring within and above it, and one at the top.
  const rings: [count: number, out: number, high: number, wide: number, deep: number][] = full
    ? [
        [7, 0.6, 5.1, 0.42, 0.27],
        [4, 0.28, 6.7, 0.4, 0.27],
        [1, 0, 7.5, 0.36, 0.25],
      ]
    : [
        [4, 0.52, 5.3, 0.46, 0.3],
        [2, 0.2, 6.8, 0.42, 0.28],
        [1, 0, 7.5, 0.34, 0.24],
      ]
  for (const [count, out, high, wide, deep] of rings)
    for (let j = 0; j < count; j++) {
      const angle = (j / count) * 6.283 + rand() * 0.5 + out * 3,
        reach = r * out * (0.9 + rand() * 0.2)
      const cx = Math.cos(angle) * reach,
        cy = Math.sin(angle) * reach,
        cz = high + rand() * 0.7 - 0.35
      const a = r * wide * (0.9 + rand() * 0.2),
        b = r * deep * (0.9 + rand() * 0.2)
      // A limb to the heart of the cluster, bending upward on its way.
      const elbow = at(cx * 0.55 + Math.cos(turn) * lean, cy * 0.55 + Math.sin(turn) * lean, 2.65 + (cz - b * 0.5 - 2.65) * 0.72)
      const girth = r * (0.018 + 0.012 * out + 0.004 * rand())
      t.rod('#645441', fork, elbow, girth * 1.5, girth, 5)
      t.rod('#695b46', elbow, at(cx, cy, cz - b * 0.35), girth, girth * 0.45, 5)
      // The heart: a squat ball of seven sides, dark, so no sky shows through the cluster.
      const ring = (polar: number, k: number): V => at(cx + Math.sin(polar) * a * 0.8 * Math.cos((k / 7) * 6.283), cy + Math.sin(polar) * a * 0.8 * Math.sin((k / 7) * 6.283), cz + Math.cos(polar) * b * 0.8)
      for (let k = 0; k < 7; k++) {
        t.quad('#3a5233', at(cx, cy, cz + b * 0.8), ring(0.9, k), ring(0.9, k + 1))
        t.quad('#31472f', ring(0.9, k), ring(1.75, k), ring(1.75, k + 1), ring(0.9, k + 1))
        t.quad('#2b3f2b', ring(1.75, k), ring(2.5, k), ring(2.5, k + 1), ring(1.75, k + 1))
        t.quad('#27392a', ring(2.5, k), at(cx, cy, cz - b * 0.7), ring(2.5, k + 1))
      }
      // The shell: sprays that lie on the cluster's surface, each a little folded.
      for (let i = 0; i < sprays; i++) {
        const nz = 1 - rand() * 1.5,
          az = rand() * 6.283,
          flat = Math.sqrt(1 - nz * nz)
        const n: V = [flat * Math.cos(az), flat * Math.sin(az), nz]
        const k = 0.94 + rand() * 0.2
        const c: V = [cx + n[0] * a * k, cy + n[1] * a * k, cz + n[2] * b * k]
        // Two directions along the surface, turned by a random angle.
        const e1: V = flat > 0.05 ? [-n[1] / flat, n[0] / flat, 0] : [1, 0, 0]
        const e2: V = [n[1] * e1[2] - n[2] * e1[1], n[2] * e1[0] - n[0] * e1[2], n[0] * e1[1] - n[1] * e1[0]]
        const spin = rand() * 6.283,
          size = a * (0.2 + 0.13 * rand()) * Math.sqrt(100 / sprays) * 0.76,
          fold = (rand() - 0.5) * 0.5 * size
        const corner = (q: number, lift: number): V => {
          const u = Math.cos(q + spin) * size,
            v = Math.sin(q + spin) * size * 0.8
          return at(c[0] + e1[0] * u + e2[0] * v + n[0] * lift, c[1] + e1[1] * u + e2[1] * v + n[1] * lift, c[2] + (e1[2] * u + e2[2] * v) * (b / a) + n[2] * lift)
        }
        const tone = leaves[Math.max(0, Math.min(5, Math.floor((nz * 0.5 + 0.5) * 3.7 + rand() * 2.3)))]
        t.quad(tone, corner(0, fold), corner(1.57, -fold * 0.4), corner(3.14, fold), corner(4.71, -fold * 0.4))
      }
    }
}
/**
 * A cabbage palm: a trunk that leans a little, and a round head of fan leaves on long stalks, the
 * young ones upright, the old ones hanging, with a few dead leaves under the head.
 */
export function palmCrown(t: Tools, h: number, ox = 0, oy = 0, base = 0, seed = 977) {
  let state = seed
  const rand = () => ((state = Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  const bend = rand() * 6.283,
    sway = 0.2 + rand() * 0.2
  // The trunk in four lengths, bowing out and back.
  const spine = (u: number): V => [ox + Math.cos(bend) * sway * Math.sin(u * Math.PI) , oy + Math.sin(bend) * sway * Math.sin(u * Math.PI), base + u * (h - base)]
  const girth = [0.24, 0.19, 0.17, 0.165, 0.2]
  for (let i = 0; i < 4; i++) t.rod(i % 2 ? '#8a7558' : '#84705a', spine(i / 4), spine((i + 1) / 4), girth[i], girth[i + 1], 8)
  const top = spine(1)
  // The leaf bases under the head.
  t.rod('#7b6a4d', [top[0], top[1], top[2] - 0.75], [top[0], top[1], top[2] + 0.1], 0.2, 0.3, 8)
  const greens = ['#657530', '#536b37', '#718541', '#889744']
  const frond = (az: number, rise: number, long: number, paint: string, hang = 0.3) => {
    const out = Math.cos(rise),
      up = Math.sin(rise)
    // Along the leaf, across it, and square to both.
    const along: V = [Math.cos(az) * out, Math.sin(az) * out, up],
      across: V = [-Math.sin(az), Math.cos(az), 0],
      face: V = [-Math.cos(az) * up, -Math.sin(az) * up, out]
    const hub: V = [top[0] + along[0] * long * 0.5, top[1] + along[1] * long * 0.5, top[2] + 0.1 + along[2] * long * 0.5]
    t.rod('#6d7a3c', [top[0], top[1], top[2] + 0.05], hub, 0.035, 0.022, 3)
    const blade = long * 0.62
    const rib = (i: number, far: number, pleat: number): V => {
      const q = ((i - 3) / 3) * 1.15,
        reach = blade * far * (1 - 0.22 * Math.abs(Math.sin(q)))
      const droop = -hang * blade * far * far
      return [
        hub[0] + (along[0] * Math.cos(q) + across[0] * Math.sin(q)) * reach + face[0] * pleat,
        hub[1] + (along[1] * Math.cos(q) + across[1] * Math.sin(q)) * reach + face[1] * pleat,
        hub[2] + (along[2] * Math.cos(q) + across[2] * Math.sin(q)) * reach + face[2] * pleat + droop,
      ]
    }
    for (let i = 0; i < 6; i++) {
      const p = i % 2 ? 0.07 : -0.07
      t.quad(paint, hub, rib(i, 0.55, p), rib(i + 1, 0.55, -p))
      t.quad(paint, rib(i, 0.55, p), rib(i, 1, p * 1.6), rib(i + 1, 1, -p * 1.6), rib(i + 1, 0.55, -p))
    }
  }
  for (let i = 0; i < 24; i++) {
    const az = i * 2.39996 + rand() * 0.3
    // From upright at the heart to hanging at the skirt.
    const rise = 1.25 - (i / 23) * 1.85 + (rand() - 0.5) * 0.2
    frond(az, rise, 2.5 + rand() * 0.7, greens[i % 4], rise > 0.2 ? 0.28 : 0.42)
  }
  for (let i = 0; i < 4; i++) frond(i * 1.7 + rand(), -1.05 - rand() * 0.2, 2.1, i % 2 ? '#a3946a' : '#958760', 0.2)
}

/** The City's inventory gives the trunk of its Canary Island date palm (37224) as 18 to 23 inches through at breast height. The middle is drawn. */
export const dateTrunk = { low: 0.457, high: 0.584, drawn: 0.52 }
/**
 * A Canary Island date palm (Phoenix canariensis): a stout straight trunk under a full round head
 * of long feather leaves, the young ones upright, the old ones arching over and down. `h` is the
 * top of the head, `radius` how far the leaves reach, `girth` the trunk's radius. Only a palm the
 * City's inventory names as one is drawn this way: every other palm is the cabbage palm above.
 */
export function datePalm(t: Tools, h: number, radius: number, girth: number, seed = 733) {
  let state = seed
  const rand = () => ((state = Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  const greens = ['#4f6a38', '#5b7440', '#476133', '#667c45']
  const count = 64,
    steps = 5
  // A leaf is as long as the reach of the level ones, which arch a little short of their length.
  const long = radius / 0.93
  // The spine of each leaf from the head, as offsets, so the head can be set under the highest tip.
  const leaves = Array.from({ length: count }, (_, i) => {
    const az = i * 2.39996 + rand() * 0.25
    const start = 1.3 - (i / (count - 1)) * 1.75 + (rand() - 0.5) * 0.12
    const length = long * (0.86 + 0.14 * rand())
    const bend = start < 0 ? 0.6 : 1
    const spine: { p: V; up: V; wide: number }[] = []
    let p: V = [0, 0, 0]
    for (let k = 0; k <= steps; k++) {
      const f = k / steps
      const pitch = Math.max(-1.35, start - bend * Math.pow(f, 1.3))
      // Square to the leaf and to the ground line across it: the way its two rows of leaflets lift.
      const up: V = [-Math.cos(az) * Math.sin(pitch), -Math.sin(az) * Math.sin(pitch), Math.cos(pitch)]
      // No leaflets on the stalk, the longest a third of the way out, none at the tip.
      spine.push({ p, up, wide: 0.5 * Math.sin(Math.PI * Math.pow(f, 0.75)) })
      const mid = Math.max(-1.35, start - bend * Math.pow(f + 0.5 / steps, 1.3))
      p = [p[0] + (Math.cos(az) * Math.cos(mid) * length) / steps, p[1] + (Math.sin(az) * Math.cos(mid) * length) / steps, p[2] + (Math.sin(mid) * length) / steps]
    }
    return { az, spine, paint: greens[i % 4] }
  })
  const peak = Math.max(...leaves.flatMap((l) => l.spine.map((q) => q.p[2])))
  const head = h - peak
  t.rod('#7d6b55', [0, 0, 0], [0, 0, head - 1], girth * 1.06, girth, 10)
  // The old leaf bases swell the trunk under the head.
  t.rod('#6f6048', [0, 0, head - 1], [0, 0, head + 0.1], girth, girth * 1.45, 10)
  for (const { az, spine, paint } of leaves) {
    const across: V = [-Math.sin(az), Math.cos(az), 0]
    const at = (k: number, side: number): V => {
      const { p, up, wide } = spine[k]
      return [p[0] + across[0] * wide * side + up[0] * wide * 0.4 * Math.abs(side), p[1] + across[1] * wide * side + up[1] * wide * 0.4 * Math.abs(side), head + p[2] + up[2] * wide * 0.4 * Math.abs(side)]
    }
    for (let k = 0; k < steps; k++)
      for (const side of [-1, 1]) t.quad(paint, at(k, 0), at(k + 1, 0), at(k + 1, side), at(k, side))
  }
}

const hash = (text: string) => [...text].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7)
/** Station and offset of a surveyed point. */
export const placeOf = (at: [number, number]) => street(...(local(at) as [number, number])) as [number, number]
const within = (p: number[], ring: number[][]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i],
      [e, f] = ring[j]
    if (b > p[1] !== f > p[1] && p[0] < ((e - a) * (p[1] - b)) / (f - b) + a) hit = !hit
  }
  return hit
}
/** The edge of the travel lanes. A trunk cannot stand inside them. */
export const lane = 4.6
/** Sizes drawn for a City inventory tree recorded only as "Less than 15 Feet": a young street tree. */
export const young = { height: 3.6, crown: 2.4 }

export type Planted = { tree: SurveyTree; station: number; offset: number; height: number; crown: number; note: string; drawn: boolean }
/**
 * Where each surveyed tree stands and how large it is drawn. A lidar row is a crown peak, so the
 * trunk may be up to 2 m away: one that falls in a travel lane is moved out to the lane edge.
 * A crown peak over a Village roof is a tree behind the building or a rooftop return: it is left out.
 */
export function planted(): Planted[] {
  const rings = record.map((f) => walls(f, present))
  return survey.trees.map((tree) => {
    const [station, at] = placeOf(tree.at)
    let offset = at,
      note = '',
      drawn = true
    if (rings.some((ring) => within([station, at], ring))) {
      drawn = false
      note = 'Crown peak over a Village roof: not drawn.'
    } else if (Math.abs(at) < lane) {
      const moved = Math.sign(at || 1) * lane
      drawn = Math.abs(moved - at) <= 2
      offset = drawn ? moved : at
      note = drawn ? 'Trunk moved to the lane edge: the survey gives the crown peak.' : 'Crown peak in the roadway, more than 2 m from any kerb: not drawn.'
    }
    const sized = tree.height != null && tree.crown != null
    return {
      tree,
      station,
      offset,
      height: sized ? tree.height! : young.height,
      crown: sized ? tree.crown! : young.crown,
      note: sized ? note : (note + ' Drawn small: the City inventory gives only "' + tree.heightRange + '".').trim(),
      drawn,
    }
  })
}

const treeSource = (p: Planted): Provenance => ({
  source: p.tree.id,
  date: p.tree.position === 'inventory' ? 'City tree inventory' : survey.surveyed.lidar,
  // Position and size are lidar estimates. Whether it is an oak or a palm is an interpretation.
  confidence: p.tree.position === 'inventory' && p.tree.height == null ? 'estimated' : p.tree.kind === 'unclear' ? 'interpreted' : 'estimated',
  basis: [p.tree.species, p.note].filter(Boolean).join(' · '),
  refs: p.tree.sources,
})

/** A date palm, by the City's inventory or by the photograph, with a height and a crown. */
export const isDatePalm = (p: Planted) => p.tree.kind === 'palm' && /Phoenix/i.test(p.tree.species) && p.tree.height != null && p.tree.crown != null
/** Adds the surveyed trees as instances of their prototypes. Returns what was placed. */
export function planting(model: Model) {
  const large = prototype(model, 'Broadleaf tree • large crown'),
    small = prototype(model, 'Broadleaf tree • small crown'),
    palm = prototype(model, 'Palm')
  broadleaf(large, 4.4, 126, true)
  broadleaf(small, 4.4, 78, false)
  palmCrown(palm, 10)
  const size = { large: extent(large.part, 4), small: extent(small.part, 4), palm: extent(palm.part, 9.5) }
  const trees = planted()
  for (const p of trees) {
    if (!p.drawn) continue
    if (isDatePalm(p)) {
      // A date palm has its own form, at its measured size.
      const date = prototype(model, `Palm • ${/canariensis/i.test(p.tree.species) ? 'Canary Island date palm' : 'Date palm'} • ${p.tree.id}`)
      datePalm(date, p.height, p.crown / 2, dateTrunk.drawn / 2)
      // The lidar's crown is as wide as the leaves reach: the longest leaf ends at its edge.
      const { top } = extent(date.part, p.height * 0.5)
      const reach = Math.max(...date.part.faces.flatMap((f) => (f.slice(1) as V[]).map(([x, , z]) => Math.hypot(x, z))))
      // Drawn again so that the leaves reach the measured crown with the trunk at its recorded girth.
      date.part.faces.length = 0
      const k = p.crown / 2 / reach
      datePalm(date, p.height, p.crown / 2, dateTrunk.drawn / 2 / k)
      date.part.instances!.push({ at: world(p.station, p.offset, 0.15), scale: [k, p.height / top, k], turn: ((hash(p.tree.id) % 360) * Math.PI) / 180, from: treeSource(p), plant: { radius: p.crown / 2, height: p.height, kind: 'date' } })
      continue
    }
    const kind = p.tree.kind === 'palm' ? 'palm' : p.crown >= 7 ? 'large' : 'small'
    const proto = { large, small, palm }[kind]
    // A palm's crown reads wider on the ground than its lidar segment.
    const crown = kind === 'palm' ? Math.max(p.crown, 3.8) : p.crown
    const k = crown / 2 / size[kind].radius
    const instance: Instance = {
      at: world(p.station, p.offset, 0.15),
      scale: [k, p.height / size[kind].top, k],
      turn: ((hash(p.tree.id) % 360) * Math.PI) / 180,
      from: treeSource(p),
      plant: { radius: crown / 2, height: p.height, ...(kind === 'palm' ? { kind: 'sabal' as const } : {}) },
    }
    proto.part.instances!.push(instance)
  }
  return trees
}

const lightSource = (l: SurveyLight): Provenance => ({
  source: l.id,
  date: l.month ?? survey.surveyed.lidar,
  confidence: l.form === 'unverified' ? 'interpreted' : confidenceOf(l.evidence),
  basis: l.form === 'unverified' ? 'Lidar pole candidate. It may be a utility pole, a signal or a sign post.' : l.style,
  refs: l.sources,
})
/** Height drawn for a lantern whose height was only read from a view as "about 6 to 7" metres. */
export const lanternHeight = 6.5
const wood = '#8d8577'
/**
 * A lantern hung from a scrolled arm over the roadway: a stepped base, a tapered shaft with a
 * finial, and a bell shade over a glass bowl. `toward` is the way to the roadway across the street.
 */
export function lantern(t: Tools, s: number, d: number, h: number, iron: string, toward: number) {
  t.rod(iron, [s, d, 0.13], [s, d, 0.3], 0.2, 0.2, 10)
  t.rod(iron, [s, d, 0.3], [s, d, 0.42], 0.2, 0.13, 10)
  t.rod(iron, [s, d, 0.42], [s, d, 1.04], 0.13, 0.098, 10)
  t.rod(iron, [s, d, 1.04], [s, d, 1.11], 0.122, 0.122, 10)
  t.rod(iron, [s, d, 1.11], [s, d, h - 0.14], 0.084, 0.05, 10)
  t.rod(iron, [s, d, h - 0.14], [s, d, h - 0.07], 0.074, 0.074, 8)
  t.rod(iron, [s, d, h - 0.07], [s, d, h], 0.058, 0.012, 8)
  const arm = (i: number): V => [s, d + toward * i * 0.18, h - 0.34 + 0.29 * Math.sin(i * 0.43)]
  for (let j = 0; j < 7; j++) t.rod(iron, arm(j), arm(j + 1), 0.032, 0.032, 6)
  // The scroll under the arm.
  const scroll = (i: number): V => [s, d + toward * (0.06 + 0.52 * Math.sin((i / 5) * 1.571)), h - 0.92 + 0.66 * (1 - Math.cos((i / 5) * 1.571))]
  for (let j = 0; j < 5; j++) t.rod(iron, scroll(j), scroll(j + 1), 0.018, 0.018, 4)
  const v = arm(7)[1]
  t.rod(iron, [s, v, h - 0.56], [s, v, h - 0.3], 0.04, 0.022, 6)
  // The shade, in two lengths so that it curves, and its rim.
  t.rod(iron, [s, v, h - 0.6], [s, v, h - 0.5], 0.15, 0.05, 14)
  t.rod(iron, [s, v, h - 0.76], [s, v, h - 0.6], 0.31, 0.15, 14)
  t.rod(iron, [s, v, h - 0.8], [s, v, h - 0.76], 0.33, 0.31, 14)
  // The glass bowl.
  t.rod('#f1e4b8', [s, v, h - 0.8], [s, v, h - 0.95], 0.24, 0.2, 14)
  t.rod('#e7d6a6', [s, v, h - 0.95], [s, v, h - 1.05], 0.2, 0.07, 14)
}
/** One pole, in the form a dated view shows. A lidar candidate alone is a plain pale pole. */
function pole(model: Model, l: SurveyLight) {
  const [s, d] = placeOf(l.at)
  const t = new Tools(model, 'Street light • ' + l.id)
  t.part.from = lightSource(l)
  const h = l.height ?? lanternHeight,
    toward = -Math.sign(d || 1)
  if (l.form === 'lantern') {
    lantern(t, s, d, h, l.colour ?? dark, toward)
  } else if (l.form === 'cobra') {
    t.rod(wood, [s, d, 0], [s, d, h], 0.16, 0.11, 10)
    t.rod('#8b8f90', [s, d, h - 0.7], [s, d + toward * 1.7, h - 0.45], 0.035)
    t.rod('#8b8f90', [s, d, h - 1.25], [s, d + toward * 0.8, h - 0.6], 0.02, 0.02, 4)
    t.box('#9a9e9f', s, d + toward * 1.95, h - 0.52, 0.3, 0.72, 0.13)
    t.box('#f1e4b8', s, d + toward * 2.02, h - 0.54, 0.22, 0.4, 0.02)
  } else if (l.form === 'shaft') t.rod(l.colour ?? '#3a3a3a', [s, d, 0.13], [s, d, h], 0.11, 0.07, 10)
  else t.rod('#a3a8a8', [s, d, 0.13], [s, d, h], 0.07, 0.05, 8)
  return { light: l, station: s, offset: d, height: h }
}
export function lighting(model: Model) {
  return survey.lights.map((l) => pole(model, l))
}
