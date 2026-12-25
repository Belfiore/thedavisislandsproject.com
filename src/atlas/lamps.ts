// The street's lamps after dark: a soft glow at each lamp head and a pool of light on the ground
// under it. One mesh and one draw call, drawn only when it is dark and the surveyed street is in
// view. No real light is added to the scene: the pool is a warm patch laid over the ground, in
// the manner of the storm replay's lights.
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
  float pool = pow(max(0.0, 1.0 - r * r), 2.0) * 0.3;
  gl_FragColor = vec4(uWarm * uGlow * (vKind > 0.5 ? head : pool), 1.0);
}
`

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
  for (const lamp of lamps) {
    const { across: [e, n], from, to } = lamp.within ?? { across: [0, 1], from: -lamp.reach, to: lamp.reach }
    for (const [at, size, kind] of [
      [lamp.pool, lamp.reach, 0],
      [lamp.head, lamp.size ?? 1.25, 1],
    ] as [V, number, number][])
      if (size)
        for (const [x, y] of quad) {
          positions.push(...at)
          // The pool's quad lies along the way of its road and is cut at the edges; the light itself is as round as ever.
          const v = kind ? y : Math.max(from / size, Math.min(to / size, y))
          corners.push(...(kind ? [x, y] : [x * n + v * e, v * n - x * e]))
          shapes.push(size, kind)
        }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('corner', new T.Float32BufferAttribute(corners, 2))
  geometry.setAttribute('shape', new T.Float32BufferAttribute(shapes, 2))
  const uniforms = { uGlow: { value: 0 }, uWarm: { value: new T.Color(...color) } }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: vertex,
    fragmentShader: fragment,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    fog: false,
    toneMapped: false,
  })
  const mesh = new T.Mesh(geometry, material)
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
      material.dispose()
    },
  }
}
