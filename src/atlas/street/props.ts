// Trees and street lights for the present street, placed from the street survey.
// Every one carries the survey row it comes from. Nothing here is drawn for an earlier year.
import { survey, type SurveyLight, type SurveyTree } from '../../content/streetscape'
import { present, type EvidenceClass } from '../../content/village'
import { local } from '../geo'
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

// A spreading broadleaf crown: branch fans and leaf sprays, as in the first street study.
function broadleaf(t: Tools, r: number, sprays: number, boughs: number) {
  let seed = 4099
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  // The trunk is drawn slim: a crown is scaled up to four times, and the trunk scales with it.
  t.rod('#665644', [0, 0, 0], [0.24, 0, 3.53], r * 0.048, r * 0.032, 9)
  for (let j = 0; j < 13; j++) {
    const angle = j * 2.4,
      radius = r * (0.21 + 0.6 * rand())
    const u = Math.cos(angle) * radius,
      v = Math.sin(angle) * radius,
      h = 5.6 + (1 - radius / r) * 2.8 + rand() * 1.3
    const fork: V = [0.24 + u * 0.53, v * 0.46, 3.45 + rand() * 0.92]
    t.rod('#645441', [0.21, 0, 2.5 + rand() * 0.72], fork, r * 0.035, 0.084, 6)
    for (let k = 0; k < boughs; k++) {
      const a = angle + k * 1.57
      const X = u + r * 0.21 * Math.cos(a),
        Y = v + r * 0.21 * Math.sin(a),
        H = h + rand() * 1.7 - 0.98
      t.rod('#695b46', fork, [X, Y, H], 0.087, 0.022, 4)
      const spread = r * (0.24 + 0.13 * rand())
      for (let i = 0; i < sprays; i++) {
        const az = rand() * 6.283,
          dip = rand() * 2 - 1,
          rad = spread * Math.sqrt(1 - dip * dip) * Math.sqrt(rand())
        const l = X + rad * Math.cos(az),
          m = Y + rad * Math.sin(az),
          n = H + dip * spread * 0.82
        // Fewer, larger sprays keep the same cover with far fewer triangles.
        const size = spread * (0.12 + 0.17 * rand()) * Math.sqrt(57 / sprays),
          tilt = rand() * 6.283
        const c = ['#334830', '#3d5932', '#4c6935', '#607b3c', '#6f8b43', '#80954b'][Math.floor((dip + 1) * 1.65 + rand() * 2.6)]
        const pt = (q: number, z: number): V => [l + size * Math.cos(q + tilt), m + size * Math.sin(q + tilt), n + size * z]
        t.quad(c, pt(0, -0.29), pt(1.57, 0.5), pt(3.14, 0.44), pt(4.71, -0.42))
      }
    }
  }
}
function palmCrown(t: Tools, h: number) {
  t.rod('#887358', [0, 0, 0], [0, 0, h], 0.23, 0.135, 9)
  for (let i = 0; i < 19; i++) {
    const a = i * 2.39996,
      span = 2.2 + 0.9 * Math.cos(i * 2),
      sway = 0.9 + (1.8 * i) / 19
    const pt = (u: number, w = 0, b = 0): V => [Math.cos(a) * u * span + w * Math.sin(a), Math.sin(a) * span * u - w * Math.cos(a), h + u * (sway - 3.4 * u) + b]
    for (let j = 0; j < 6; j++) {
      const u = j / 6,
        v = (j + 1) / 6,
        c = ['#657530', '#536b37', '#718541', '#889744'][i % 4]
      for (const k of [-1, 1]) t.quad(c, pt(u), pt(v), pt(v + 0.04, k * 0.31 * Math.sin(v * Math.PI), -0.17), pt(u + 0.07, k * 0.31 * Math.sin(u * Math.PI), -0.13))
    }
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

/** Adds the surveyed trees as instances of four prototypes. Returns what was placed. */
export function planting(model: Model) {
  const large = prototype(model, 'Broadleaf tree • large crown'),
    small = prototype(model, 'Broadleaf tree • small crown'),
    palm = prototype(model, 'Palm')
  broadleaf(large, 4.4, 26, 4)
  broadleaf(small, 4.4, 14, 2)
  palmCrown(palm, 10)
  const size = { large: extent(large.part, 4), small: extent(small.part, 4), palm: extent(palm.part, 9.5) }
  const trees = planted()
  for (const p of trees) {
    if (!p.drawn) continue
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
/** One pole, in the form a dated view shows. A lidar candidate alone is a plain pale pole. */
function pole(model: Model, l: SurveyLight) {
  const [s, d] = placeOf(l.at)
  const t = new Tools(model, 'Street light • ' + l.id)
  t.part.from = lightSource(l)
  const h = l.height ?? lanternHeight,
    toward = -Math.sign(d || 1)
  if (l.form === 'lantern') {
    const iron = l.colour ?? dark
    t.rod(iron, [s, d, 0.13], [s, d, h], 0.084, 0.052, 10)
    t.rod(iron, [s, d, 0.16], [s, d, 0.75], 0.19, 0.1, 10)
    const arm = (i: number): V => [s, d + toward * i * 0.18, h - 0.34 + 0.29 * Math.sin(i * 0.43)]
    for (let j = 0; j < 7; j++) t.rod(iron, arm(j), arm(j + 1), 0.032)
    const v = arm(7)[1]
    t.rod(iron, [s, v, h - 0.74], [s, v, h - 0.31], 0.13, 0.043)
    t.rod(iron, [s, v, h - 0.86], [s, v, h - 0.63], 0.34, 0.095, 16)
    t.rod('#e7d6a6', [s, v, h - 0.9], [s, v, h - 0.85], 0.19, 0.285, 16)
  } else if (l.form === 'cobra') {
    t.rod(wood, [s, d, 0], [s, d, h], 0.16, 0.11, 10)
    t.rod('#8b8f90', [s, d, h - 0.7], [s, d + toward * 1.7, h - 0.45], 0.035)
    t.box('#9a9e9f', s, d + toward * 1.95, h - 0.52, 0.3, 0.72, 0.13)
  } else if (l.form === 'shaft') t.rod(l.colour ?? '#3a3a3a', [s, d, 0.13], [s, d, h], 0.11, 0.07, 10)
  else t.rod('#a3a8a8', [s, d, 0.13], [s, d, h], 0.07, 0.05, 8)
  return { light: l, station: s, offset: d, height: h }
}
export function lighting(model: Model) {
  return survey.lights.map((l) => pole(model, l))
}
