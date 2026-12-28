// The street's lamps after dark: a soft glow at each lamp head and a pool of light on the ground
// under it. One mesh and two draw calls, drawn only when it is dark and the surveyed street is in
// view. No real light is added to the scene. The glow is laid over what is there; the pool makes what
// lies in it brighter by a share of its own color, so that pale concrete takes the light and dark grass
// takes little of it, as under a real lamp.
//
// Which lamps: only those the street survey shows as lamps in a dated view, a lantern on a
// scrolled arm or a cobra head (src/content/streetscape.ts). A pole the lidar found that no view
// confirms may be a utility pole, a signal or a sign post, and a plain shaft carries no lamp in
// the record, so neither is lit. Nothing is lit anywhere else on the island, because no lamp is
// mapped anywhere else. That the surveyed lamps are on after dark, how bright they are and how
// wide the pool falls are illustrative: no lighting survey stands behind them.
import * as T from 'three'
import { survey, type SurveyLight } from '../content/streetscape'
import { lanternHeight, placeOf } from './street/props'
import { world, type V } from './street/route'

/**
 * `within` is for a lamp on a bridge, whose light falls no farther than the deck: the way across it, and how far each edge is
 * from the lamp. `size` is half the width of the glow round a lamp in meters, where it is not a street lamp's.
 */
export type Lamp = { id: string; form: SurveyLight['form']; head: V; pool: V; reach: number; size?: number; within?: { across: [number, number]; from: number; to: number } }

/** The forms of pole the survey shows carrying a lamp. */
export const lit = new Set<SurveyLight['form']>(['lantern', 'cobra'])
/**
 * The lamps to light: where each head hangs and where its light falls, in scene metres. The head
 * stands where the street model draws it (street/props.ts): a lantern at the end of its arm over
 * the roadway, a cobra head at the end of its bracket.
 */
export function lampHeads(lights: SurveyLight[] = survey.lights): Lamp[] {
  return lights
    .filter((l) => lit.has(l.form))
    .map((l) => {
      const [s, d] = placeOf(l.at)
      const h = l.height ?? lanternHeight,
        toward = -Math.sign(d || 1)
      const out = l.form === 'lantern' ? 7 * 0.18 : 2
      const drop = l.form === 'lantern' ? 0.9 : 0.56
      return { id: l.id, form: l.form, head: world(s, d + toward * out, h - drop), pool: world(s, d + toward * out, 0.3), reach: 1.45 * h }
    })
}

const vertex = /* glsl */ `
attribute vec2 corner;
attribute vec2 shape;
varying vec2 vAt;
varying float vKind;
void main() {
  vAt = corner;
  vKind = shape.y;
  vec4 at = modelViewMatrix * vec4(position, 1.0);
  if (shape.y > 0.5) at.xy += corner * shape.x;
  else at = modelViewMatrix * vec4(position + vec3(corner.x, 0.0, corner.y) * shape.x, 1.0);
  gl_Position = projectionMatrix * at;
}
`
const fragment = /* glsl */ `
uniform float uGlow;
uniform vec3 uWarm;
varying vec2 vAt;
varying float vKind;
void main() {
  float r = length(vAt);
  // The head: bright at its heart, gone at the edge of its quad. The pool: widest and faintest at its rim.
  float head = pow(max(0.0, 1.0 - r), 2.2);
  if (vKind > 0.5) {
    gl_FragColor = vec4(uWarm * uGlow * head, 1.0);
    return;
  }
  // The ground there is drawn in the blue of the night, which the lamp's light has to be turned out of: less of the blue, more of the red.
  float pool = max(0.0, 1.0 - r * r);
  vec3 more = min(uWarm * vec3(1.0, 0.94, 0.6) * uGlow * pool * pool * 0.72 * -vKind, 1.0);
#ifndef TONE_MAPPING
  // Drawn into the sheet that is developed later (occlusion.ts), where twice as bright to the eye is nearly five times the light.
  more = pow(1.0 + more, vec3(2.2)) - 1.0;
#endif
  gl_FragColor = vec4(more, 1.0);
}
`

/** How strong each pool is, from 0 to 1. Pools that lie over one another would each brighten what the others had, so lamps that stand close share the light of one. */
export function shares(lamps: Lamp[]) {
  const over = (a: Lamp, b: Lamp) => (Math.abs(a.pool[1] - b.pool[1]) > 1.5 ? 0 : Math.max(0, 1 - ((a.pool[0] - b.pool[0]) ** 2 + (a.pool[2] - b.pool[2]) ** 2) / b.reach ** 2) ** 2)
  // A lamp's light ends at its reach, so each is held against those in the cells round it and not against every lamp on the island.
  const cell = Math.max(1, ...lamps.map((l) => l.reach))
  const at = (l: Lamp) => [Math.floor(l.pool[0] / cell), Math.floor(l.pool[2] / cell)] as const
  const cells = new Map<string, number[]>()
  lamps.forEach((l, i) => {
    if (!l.reach) return
    const key = at(l).join()
    cells.set(key, [...(cells.get(key) ?? []), i])
  })
  return lamps.map((a) => {
    if (!a.reach) return 0
    const [x, z] = at(a)
    const near = [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((j) => cells.get([x + i, z + j].join()) ?? []))
    // In the order of the list, so that the sum is the same to the last bit whatever cell a lamp fell in.
    return 1 / near.sort((i, j) => i - j).reduce((sum, i) => sum + (lamps[i] === a ? 1 : over(a, lamps[i])), 0)
  })
}

/** The glow of the surveyed lamps, as one mesh. `glow(share)` sets how strongly it shows: the light rig's `lamps`. */
export function lampGlow(lamps: Lamp[] = lampHeads(), color: [number, number, number] = [1, 0.74, 0.42]) {
  const positions: number[] = [],
    corners: number[] = [],
    shapes: number[] = []
  const quad = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, -1],
    [1, 1],
    [-1, 1],
  ]
  // First every pool, then every head: each kind is blended in its own way, and is one draw call. A pool is laid down twice, for on a
  // screen of eight bits a color can be no more than doubled at a time, and the ground under a lamp is brighter than that.
  let pooled = 0
  const share = shares(lamps)
  for (const [kind, lamp, part] of [0, 0, 1].flatMap((kind) => lamps.map((lamp, i) => [kind, lamp, share[i]] as const))) {
    const {
      across: [e, n],
      from,
      to,
    } = lamp.within ?? { across: [0, 1], from: -lamp.reach, to: lamp.reach }
    const [at, size] = kind ? [lamp.head, lamp.size ?? 1.25] : [lamp.pool, lamp.reach]
    if (size)
      for (const [x, y] of quad) {
        positions.push(...at)
        // The pool's quad lies along the way of its road and is cut at the edges; the light itself is as round as ever.
        const v = kind ? y : Math.max(from / size, Math.min(to / size, y))
        corners.push(...(kind ? [x, y] : [x * n + v * e, v * n - x * e]))
        shapes.push(size, kind || -part)
        if (!kind) pooled++
      }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('corner', new T.Float32BufferAttribute(corners, 2))
  geometry.setAttribute('shape', new T.Float32BufferAttribute(shapes, 2))
  const uniforms = { uGlow: { value: 0 }, uWarm: { value: new T.Color(...color) } }
  if (pooled) geometry.addGroup(0, pooled, 0)
  if (shapes.length / 2 > pooled) geometry.addGroup(pooled, shapes.length / 2 - pooled, 1)
  const common = { uniforms, vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false }
  const materials = [
    // What is there, and that times the light on it. Said to be tone mapped only for the word three.js then puts at the head of the shader (see TONE_MAPPING above).
    new T.ShaderMaterial({ ...common, blending: T.CustomBlending, blendSrc: T.DstColorFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }),
    new T.ShaderMaterial({ ...common, blending: T.AdditiveBlending, toneMapped: false }),
  ]
  const mesh = new T.Mesh(geometry, materials)
  mesh.name = 'Street lamps after dark'
  // The quads are spread in the shader, so the card is not asked whether their middles are in view.
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  mesh.raycast = () => {}
  mesh.visible = false
  return {
    mesh,
    count: lamps.length,
    glow(share: number) {
      uniforms.uGlow.value = share
    },
    dispose() {
      geometry.dispose()
      for (const material of materials) material.dispose()
    },
  }
}
