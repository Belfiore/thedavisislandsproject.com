// What draws everything that moves: three draws, whatever the number of movers.
//
//   solids  One mesh that holds a fixed number of copies of each model. Each copy is a slot. A small
//           float texture holds every slot's place, turn, size, colour and how much of it is
//           there, and the scene's ordinary Lambert shader is patched to read it. This is
//           instancing for more than one model in a single draw: an InstancedMesh a model would be
//           a draw a model, a dozen or more. A slot not in use has no size and draws nothing.
//   shades  One mesh of plain boxes, one or two a slot, laid flat on the ground or the water along
//           the way the sun shines: a crisp shadow that agrees with the scene's sun, without the
//           shadow map being drawn again for every frame something moves in.
//   glows   One additive InstancedMesh of soft quads: lights after dark, wakes, runway lights.
//
// Nothing is made in a frame: a frame writes the slot texture (a few kilobytes) and the glows'
// matrices in place. Movers take the scene's shadows and cast none into its shadow map.
import * as T from 'three'

/** A model, in its own metres: facing +x, standing on y = 0. */
export type Form = {
  positions: ArrayLike<number>
  normals: ArrayLike<number>
  colours: ArrayLike<number>
  /** For each corner, 1 where the slot's own colour multiplies the model's, 0 where the model's stands. */
  paint: ArrayLike<number>
  /** The boxes that cast its shadow: middle x, y, z, then length, height and width. */
  shade: [number, number, number, number, number, number][]
}
export type Berth = { key: string; form: Form; capacity: number }

const turnGLSL = /* glsl */ `
vec3 lifeTurn(vec3 v, vec4 q) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
`
const shadeVertex = /* glsl */ `
uniform highp sampler2D lifeSlots;
uniform vec3 lifeSun;
attribute float lifeSlot;
varying float vFade;
${turnGLSL}
void main() {
  ivec2 at = ivec2(int(lifeSlot + 0.5), 0);
  vec4 place = texelFetch(lifeSlots, at, 0);
  vec4 spin = texelFetch(lifeSlots, at + ivec2(0, 1), 0);
  vec4 tone = texelFetch(lifeSlots, at + ivec2(0, 2), 0);
  vec4 more = texelFetch(lifeSlots, at + ivec2(0, 3), 0);
  vec3 n = lifeTurn(normal, spin);
  vec3 p = lifeTurn(position * place.w, spin) + place.xyz;
  // Carried down the sun's way to the floor under it. A face turned from the sun is folded to a point: the
  // faces toward it cover the whole shadow of a box once and once only.
  float drop = max(0.0, p.y - more.x) / max(lifeSun.y, 0.08);
  p -= lifeSun * drop;
  p.y = more.x + 0.04;
  if (dot(n, lifeSun) <= 0.0 || place.w <= 0.0) p = vec3(place.x, more.x, place.z);
  vFade = tone.a * more.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`
const shadeFragment = /* glsl */ `
uniform float lifeShade;
varying float vFade;
void main() {
  gl_FragColor = vec4(0.0, 0.0, 0.0, lifeShade * vFade);
}
`
const glowVertex = /* glsl */ `
varying vec2 vAt;
varying vec3 vTone;
void main() {
  vAt = position.xz * 2.0;
  vTone = instanceColor;
  gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0);
}
`
const glowFragment = /* glsl */ `
varying vec2 vAt;
varying vec3 vTone;
void main() {
  float r = dot(vAt, vAt);
  float soft = max(0.0, 1.0 - r);
  gl_FragColor = vec4(vTone * soft * soft, 1.0);
}
`

/**
 * The three batches for a fleet: so many slots of each model, and room for `glows` soft quads.
 * A frame calls `begin()`, then `set()` for each mover and `glow()` for each light or wake, then
 * `end()`.
 */
export function batches(fleet: Berth[], glows: number) {
  const first: Record<string, number> = {}
  let slots = 0,
    corners = 0,
    boxes = 0
  for (const b of fleet) {
    first[b.key] = slots
    slots += b.capacity
    corners += (b.form.positions.length / 3) * b.capacity
    boxes += b.form.shade.length * b.capacity
  }
  const wide = Math.max(1, slots)
  // Four rows a slot: place and size; turn; colour and presence; the floor under it and how dark its shadow is.
  const data = new Float32Array(wide * 4 * 4)
  const texture = new T.DataTexture(data, wide, 4, T.RGBAFormat, T.FloatType)
  texture.minFilter = texture.magFilter = T.NearestFilter
  texture.generateMipmaps = false
  texture.needsUpdate = true

  const positions = new Float32Array(corners * 3),
    normals = new Float32Array(corners * 3),
    colours = new Float32Array(corners * 3),
    unit = new Float32Array(corners * 2)
  const boxPositions = new Float32Array(boxes * 36 * 3),
    boxNormals = new Float32Array(boxes * 36 * 3),
    boxSlot = new Float32Array(boxes * 36)
  let at = 0,
    box = 0
  for (const b of fleet)
    for (let copy = 0; copy < b.capacity; copy++) {
      const slot = first[b.key] + copy
      const n = b.form.positions.length / 3
      positions.set(b.form.positions as ArrayLike<number>, at * 3)
      normals.set(b.form.normals as ArrayLike<number>, at * 3)
      colours.set(b.form.colours as ArrayLike<number>, at * 3)
      for (let i = 0; i < n; i++) {
        unit[(at + i) * 2] = slot
        unit[(at + i) * 2 + 1] = b.form.paint[i]
      }
      at += n
      for (const [cx, cy, cz, long, high, across] of b.form.shade) {
        // The six faces of the box, two triangles each, every corner carrying its face's way out.
        for (let axis = 0; axis < 3; axis++)
          for (const sign of [1, -1]) {
            const corner = (u: number, v: number) => {
              const c = [0, 0, 0]
              c[axis] = sign
              c[(axis + 1) % 3] = u
              c[(axis + 2) % 3] = v
              return [cx + (c[0] * long) / 2, cy + (c[1] * high) / 2, cz + (c[2] * across) / 2]
            }
            for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
              boxPositions.set(corner(u, v), box * 3)
              boxNormals[box * 3 + axis] = sign
              boxSlot[box] = slot
              box++
            }
          }
      }
    }

  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new T.BufferAttribute(normals, 3))
  geometry.setAttribute('color', new T.BufferAttribute(colours, 3))
  geometry.setAttribute('lifeUnit', new T.BufferAttribute(unit, 2))
  const lit = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  lit.onBeforeCompile = (shader) => {
    shader.uniforms.lifeSlots = { value: texture }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform highp sampler2D lifeSlots;\nattribute vec2 lifeUnit;\nvarying float vLifeFade;\n${turnGLSL}`)
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
        ivec2 lifeAt = ivec2(int(lifeUnit.x + 0.5), 0);
        vec4 lifePlace = texelFetch(lifeSlots, lifeAt, 0);
        vec4 lifeSpin = texelFetch(lifeSlots, lifeAt + ivec2(0, 1), 0);
        vec4 lifeTone = texelFetch(lifeSlots, lifeAt + ivec2(0, 2), 0);
        vColor.rgb *= mix(vec3(1.0), lifeTone.rgb, lifeUnit.y);
        vLifeFade = lifeTone.a;`,
      )
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = lifeTurn(normal, lifeSpin);')
      .replace('#include <begin_vertex>', 'vec3 transformed = lifeTurn(position * lifePlace.w, lifeSpin) + lifePlace.xyz;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLifeFade;').replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
      if (vLifeFade < 0.995) {
        // Arriving or leaving, a thing is drawn through a fine screen, so nothing has to be sorted or blended.
        float lifeScreen = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
        if (lifeScreen >= vLifeFade) discard;
      }`,
    )
  }
  lit.customProgramCacheKey = () => 'atlas-life-solids'
  const solids = new T.Mesh(geometry, lit)
  solids.name = 'Map life'
  solids.frustumCulled = false
  solids.receiveShadow = true
  solids.raycast = () => {}

  const boxGeometry = new T.BufferGeometry()
  boxGeometry.setAttribute('position', new T.BufferAttribute(boxPositions, 3))
  boxGeometry.setAttribute('normal', new T.BufferAttribute(boxNormals, 3))
  boxGeometry.setAttribute('lifeSlot', new T.BufferAttribute(boxSlot, 1))
  const shadeUniforms = { lifeSlots: { value: texture }, lifeSun: { value: new T.Vector3(0.3, 0.8, 0.3) }, lifeShade: { value: 0 } }
  const dark = new T.ShaderMaterial({
    uniforms: shadeUniforms,
    vertexShader: shadeVertex,
    fragmentShader: shadeFragment,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    fog: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  })
  const shades = new T.Mesh(boxGeometry, dark)
  shades.name = 'Map life shadows'
  shades.frustumCulled = false
  shades.renderOrder = 1
  shades.raycast = () => {}
  shades.visible = false

  const quad = new T.PlaneGeometry(1, 1)
  quad.rotateX(-Math.PI / 2)
  const glowing = new T.ShaderMaterial({
    vertexShader: glowVertex,
    fragmentShader: glowFragment,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    fog: false,
    toneMapped: false,
  })
  const lights = new T.InstancedMesh(quad, glowing, Math.max(1, glows))
  lights.name = 'Map life lights and wakes'
  lights.instanceColor = new T.InstancedBufferAttribute(new Float32Array(Math.max(1, glows) * 3), 3)
  lights.instanceMatrix.setUsage(T.DynamicDrawUsage)
  lights.instanceColor.setUsage(T.DynamicDrawUsage)
  lights.frustumCulled = false
  lights.renderOrder = 3
  lights.raycast = () => {}
  lights.count = 0

  const group = new T.Group()
  group.name = 'Map life'
  group.add(solids, shades, lights)
  let lit8 = 0
  const matrices = lights.instanceMatrix.array as Float32Array,
    tones = lights.instanceColor.array as Float32Array

  return {
    group,
    /** The first slot of each model, and how many it has. */
    first,
    slots,
    /** What the batches cost when everything is out: triangles drawn and draw calls. */
    cost: { triangles: corners / 3 + boxes * 12 + Math.max(1, glows) * 2, draws: 3, corners },
    /** Starts a frame: nothing is anywhere. */
    begin() {
      for (let slot = 0; slot < slots; slot++) data[slot * 4 + 3] = 0
      lit8 = 0
    },
    /**
     * Stands a slot's model somewhere. `turn` is about the vertical (0 faces east, a quarter turn
     * north), `pitch` lifts its nose and `roll` leans it to its right, all in radians. `fade`
     * runs from 0, gone, to 1, there. `floor` is the height its shadow falls on, and `shadow`
     * how much of a shadow it casts, 0 to 1.
     */
    set(slot: number, x: number, y: number, z: number, turn: number, pitch: number, roll: number, size: number, r: number, g: number, b: number, fade: number, floor: number, shadow = 1) {
      let o = slot * 4
      data[o] = x
      data[o + 1] = y
      data[o + 2] = z
      data[o + 3] = fade > 0 ? size : 0
      const sy = Math.sin(turn / 2),
        cy = Math.cos(turn / 2)
      o += wide * 4
      if (pitch === 0 && roll === 0) {
        data[o] = 0
        data[o + 1] = sy
        data[o + 2] = 0
        data[o + 3] = cy
      } else {
        const sp = Math.sin(pitch / 2),
          cp = Math.cos(pitch / 2),
          sr = Math.sin(roll / 2),
          cr = Math.cos(roll / 2)
        // Turned, then pitched about its own beam, then rolled about its own length.
        const qx = sy * sp,
          qy = sy * cp,
          qz = cy * sp,
          qw = cy * cp
        data[o] = qw * sr + qx * cr
        data[o + 1] = qy * cr + qz * sr
        data[o + 2] = qz * cr - qy * sr
        data[o + 3] = qw * cr - qx * sr
      }
      o += wide * 4
      data[o] = r
      data[o + 1] = g
      data[o + 2] = b
      data[o + 3] = fade
      o += wide * 4
      data[o] = floor
      data[o + 1] = shadow
    },
    /** A soft patch of light, or of foam: laid flat at a place, `long` metres the way it is turned and `across` metres wide. */
    glow(x: number, y: number, z: number, turn: number, long: number, across: number, r: number, g: number, b: number) {
      if (lit8 >= lights.instanceMatrix.count) return
      const c = Math.cos(turn),
        s = Math.sin(turn)
      let o = lit8 * 16
      matrices[o] = c * long
      matrices[o + 1] = 0
      matrices[o + 2] = -s * long
      matrices[o + 3] = 0
      matrices[o + 4] = 0
      matrices[o + 5] = 1
      matrices[o + 6] = 0
      matrices[o + 7] = 0
      matrices[o + 8] = s * across
      matrices[o + 9] = 0
      matrices[o + 10] = c * across
      matrices[o + 11] = 0
      matrices[o + 12] = x
      matrices[o + 13] = y
      matrices[o + 14] = z
      matrices[o + 15] = 1
      o = lit8 * 3
      tones[o] = r
      tones[o + 1] = g
      tones[o + 2] = b
      lit8++
    },
    /** Ends a frame: what was written is sent to the card. */
    end() {
      texture.needsUpdate = true
      lights.count = lit8
      if (lit8) {
        lights.instanceMatrix.clearUpdateRanges()
        lights.instanceMatrix.addUpdateRange(0, lit8 * 16)
        lights.instanceMatrix.needsUpdate = true
        lights.instanceColor!.clearUpdateRanges()
        lights.instanceColor!.addUpdateRange(0, lit8 * 3)
        lights.instanceColor!.needsUpdate = true
      }
      return lit8
    },
    /** The way to the sun, and how dark a shadow it casts on level ground: 0 when it casts none. */
    sun(way: T.Vector3, shade: number) {
      shadeUniforms.lifeSun.value.copy(way)
      shadeUniforms.lifeShade.value = shade
      shades.visible = shade > 0.01 && way.y > 0.03
    },
    dispose() {
      geometry.dispose()
      boxGeometry.dispose()
      quad.dispose()
      lit.dispose()
      dark.dispose()
      glowing.dispose()
      texture.dispose()
      lights.dispose()
    },
  }
}
export type Batches = ReturnType<typeof batches>
