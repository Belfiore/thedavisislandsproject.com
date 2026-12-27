// What use and weather leave on the ground: the dark line of soil where grass meets a slab, fallen leaves and thin grass
// under the oaks, the paths tires polish down a street, a drive and a parking lot, and the oil under a parked car. No
// survey shows any single mark. Where they lie follows from what was measured (an oak, a curb, a stall), and each is
// the ordinary make of such a thing: dressing, as the grain of a surface is.
//
// All of it is one film over the ground, drawn after everything solid. It has no light and no shadow of its own: it makes what
// is under it a little darker, paler or warmer, by up to two fifths, and so lies as well over grass as over tar, by day and at
// night. That costs a pixel two looks at the grain and nothing else. Its edges are ragged by the same grain, and it is not
// drawn at all from afar or on a machine that draws no grain.
import * as T from 'three'
import { aside, distinct, wider, type XY } from './sheet'
import { grainTexture } from './surface'

/** What a mark does to the ground: how much is left of its red, green and blue. More than 1 makes it paler, up to 2. */
export type Mark = readonly [red: number, green: number, blue: number]
export const marks = {
  /** Soil and the shade of the blades where a lawn ends at a slab or a curb. */
  edge: [0.74, 0.7, 0.62],
  /** Sand washed off the street and the feet of the grass, along a curb. */
  sand: [1.16, 1.03, 0.86],
  /** Shell and lime dust that wheels and rain carry out over the grass and the street beside a shell track. It alone is much paler than what it lies on. */
  dust: [1.38, 1.35, 1.4],
  /** Oak leaves, brown and gray, and the thin grass under them. */
  litter: [0.96, 0.9, 0.81],
  /** The same on paving, where the wind takes most of them. */
  leaves: [0.86, 0.8, 0.7],
  /** Rubber and oil. */
  oil: [0.7, 0.69, 0.68],
  tire: [0.86, 0.86, 0.87],
  /** Where tires have worn tar down to its stones it is paler. */
  polish: [1.08, 1.075, 1.06],
} as const satisfies Record<string, Mark>

/** The film over one square of the ground: triangles that are strong at one edge and gone at the other. */
export class Film {
  private count = 0
  private places = new Float32Array(3 * 256)
  private tones = new Uint8Array(4 * 256)
  get empty() {
    return !this.count
  }
  private put([x, z]: XY, y: number, mark: Mark, strong: number) {
    if ((this.count + 1) * 3 > this.places.length) (this.places = wider(this.places)), (this.tones = wider(this.tones))
    this.places.set([x, y, z], this.count * 3)
    this.tones.set([...mark.map((v) => Math.round(Math.min(2, v) * 127.5)), Math.round(Math.min(1, strong) * 255)], this.count++ * 4)
  }
  /** A corner with how strong the mark is there. */
  private tri(a: XY, b: XY, c: XY, y: number, mark: Mark, [p, q, r]: readonly number[]) {
    this.put(a, y, mark, p)
    this.put(b, y, mark, q)
    this.put(c, y, mark, r)
  }
  /** A strip along a line, `strong` at the line and gone `wide` meters to its right (to its left where that is negative). */
  verge(points: XY[], wide: number, y: number, mark: Mark, strong: number, closed = false) {
    const line = distinct(closed ? [...points, points[0]] : points)
    if (line.length < 2) return
    const round = closed && line.length > 3 ? [line[line.length - 2], ...line, line[1]] : undefined
    const out = line.map((_, i) => (round ? aside(round, i + 1, wide) : aside(line, i, wide)))
    for (let i = 0; i + 1 < line.length; i++) {
      this.tri(line[i], line[i + 1], out[i], y, mark, [strong, strong, 0])
      // Round the inside of a tight bend the far edge folds on itself, and is left out.
      if ((out[i + 1][0] - out[i][0]) * (line[i + 1][0] - line[i][0]) + (out[i + 1][1] - out[i][1]) * (line[i + 1][1] - line[i][1]) > 0) this.tri(line[i + 1], out[i + 1], out[i], y, mark, [strong, 0, 0])
    }
  }
  /** A band along a line, strongest along its middle, that fades in and out over `ease` meters at its ends. */
  band(points: XY[], wide: number, y: number, mark: Mark, strong: number, ease = 3) {
    const line = distinct(points)
    if (line.length < 2) return
    const runs = [0]
    for (let i = 1; i < line.length; i++) runs.push(runs[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]))
    const long = runs[runs.length - 1]
    if (long < 1) return
    const by = Math.min(ease, long / 2)
    // The ends of the fades are corners too.
    const at: { p: XY; s: number }[] = []
    for (let i = 0; i < line.length; i++) {
      if (i) for (const stop of [by, long - by]) if (stop > runs[i - 1] + 0.05 && stop < runs[i] - 0.05) {
        const t = (stop - runs[i - 1]) / (runs[i] - runs[i - 1])
        at.push({ p: [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t], s: 1 })
      }
      at.push({ p: line[i], s: Math.max(0, Math.min(1, runs[i] / by, (long - runs[i]) / by)) })
    }
    const way = at.map((a) => a.p)
    for (const side of [-wide / 2, wide / 2]) {
      const out = way.map((_, i) => aside(way, i, side))
      for (let i = 0; i + 1 < at.length; i++) {
        const [s, t] = [at[i].s * strong, at[i + 1].s * strong]
        this.tri(way[i], way[i + 1], out[i], y, mark, [s, t, 0])
        this.tri(way[i + 1], out[i + 1], out[i], y, mark, [t, 0, 0])
      }
    }
  }
  /** A spot, strong for `core` of its reach and gone at its rim: `long` and `wide` are its two reaches, the first turned by `way` radians. */
  spot([x, z]: XY, long: number, wide: number, way: number, y: number, mark: Mark, strong: number, core = 0, sides = 10) {
    const [c, s] = [Math.cos(way), Math.sin(way)]
    const at = (k: number, r: number): XY => {
      const [u, v] = [Math.cos((k * 2 * Math.PI) / sides) * long * r, Math.sin((k * 2 * Math.PI) / sides) * wide * r]
      return [x + u * c - v * s, z + u * s + v * c]
    }
    for (let k = 0; k < sides; k++) {
      if (core) {
        this.tri([x, z], at(k, core), at(k + 1, core), y, mark, [strong, strong, strong])
        this.tri(at(k, core), at(k, 1), at(k + 1, 1), y, mark, [strong, 0, 0])
        this.tri(at(k, core), at(k + 1, 1), at(k + 1, core), y, mark, [strong, 0, strong])
      } else this.tri([x, z], at(k, 1), at(k + 1, 1), y, mark, [strong, 0, 0])
    }
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(this.places.slice(0, this.count * 3), 3))
    g.setAttribute('tone', new T.BufferAttribute(this.tones.slice(0, this.count * 4), 4, true))
    return g
  }
}

/** The one material of the film. What it is drawn over comes out twice their product, so that half a gray leaves it as it is. */
export function filmed() {
  return new T.ShaderMaterial({
    uniforms: { atlasGrain: { value: grainTexture() } },
    vertexShader: /* glsl */ `
attribute vec4 tone;
varying vec4 vTone;
varying vec2 vAt;
void main() {
  vTone = tone;
  vAt = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: /* glsl */ `
uniform sampler2D atlasGrain;
varying vec4 vTone;
varying vec2 vAt;
void main() {
  // Leaves gather and soil shows in patches a hand to an arm across, ragged where the mark is thin.
  float patches = texture2D(atlasGrain, vAt * 0.11).a * 0.6 + texture2D(atlasGrain, vAt.yx * 0.37).a * 0.4 - 0.5;
  // Dust is no litter: it thins out evenly, and in patches it was a white crust with crumbs round it.
  float much = clamp(vTone.a + patches * mix(1.5, 0.3, step(0.6, vTone.b)) * min(vTone.a * 3.0, 1.0), 0.0, 1.0);
  gl_FragColor = vec4(mix(vec3(0.5), vTone.rgb, much), 1.0);
}`,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    toneMapped: false,
    blending: T.CustomBlending,
    blendEquation: T.AddEquation,
    blendSrc: T.DstColorFactor,
    blendDst: T.SrcColorFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
  })
}
