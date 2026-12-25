// What draws everything that moves, by instances: each model is one draw for as many of it as are in
// the view, and none when there are none.
//
//   solids   A mesh for each model that is stiff, a car or a boat, in two forms: `far`, which most
//            pictures need, and `near`, which has what can be seen close to. Each one that is about
//            has a place, a turn, a size, a color and how much of it is there.
//   figures  A mesh for each thing that is bent as it goes: a person, a dog, a bicycle. Every corner
//            belongs to a bone, and a small table on the card holds where the bones are at each step
//            of a walk, a run, a turn of the pedals (figure.ts). So a hundred people walk each in his
//            own time, and nothing but where each one is in it goes to the card in a frame. A second
//            table holds what they wear.
//   shades   What throws a shadow is laid on the ground or the water under it along the way the sun
//            shines, so that it agrees with the scene's sun without the shadow map being drawn again
//            for every frame something moves in. Close to it is the thing's own shape, in the stance
//            it is in, legs, bat, posts and all; from afar it is a plain box or two for each thing,
//            all of them one mesh. On a road that rises it lies on the slope. Where the ground is in the
//            shade of a tree or a house already, nothing is darkened again.
//   glows    One InstancedMesh of soft quads: the lamps of a car and the light they throw, wakes, runway
//            lights, the ring round someone who stands in water, and the dark under a car.
//
// Nothing is made in a frame: a frame writes a few kilobytes of places in arrays made once. Movers
// take the scene's shadows and cast none into its shadow map.
import * as T from 'three'
import { shadowed, shared } from '../surface'
import type { Bent, Table } from './figure'

/** What a frame shows of the ground, in meters: half its width, half its depth up the screen, the bearing it looks along, and how far up the screen a meter of height moves a thing. */
export type Pane = { across: number; deep: number; bearing: number; rise: number }
/**
 * True where something at a place shows in a frame, or throws a shadow or a light into it. The frame is a long box and the circle about it
 * holds twice as much, so what stands beside the box is not sent to the card. With no frame, as on the street, everything within reach is.
 */
export function within(pane: Pane | undefined, dx: number, dz: number, high = 0, margin = 14): boolean {
  if (!pane) return true
  const turn = (pane.bearing * Math.PI) / 180
  const [c, s] = [Math.cos(turn), Math.sin(turn)]
  if (Math.abs(dx * c + dz * s) > pane.across + margin) return false
  const up = dx * s - dz * c
  return up < pane.deep + margin && up + Math.max(0, high) * pane.rise > -pane.deep - margin
}

/** A model, in its own metres: facing +x, standing on y = 0. */
export type Form = {
  positions: ArrayLike<number>
  normals: ArrayLike<number>
  colours: ArrayLike<number>
  /** For each corner, 0 where the model's own colour stands and 1 where the mover's multiplies it; 2 is glass and 3 a car's coat of paint, which have a little of the sky in them. */
  paint: ArrayLike<number>
  /** The boxes that cast its shadow: middle x, y, z, then length, height and width. */
  shade: [number, number, number, number, number, number][]
  /** What throws the shadow close to, where that is not the far form itself: places only, three to a corner. */
  cast?: ArrayLike<number>
}
/** A stiff model: how it is drawn from afar, close to where that differs, and how many there is room for. */
export type Berth = { key: string; form: Form; near?: () => Form; capacity: number }
/** A model that is bent: its forms from the closest to the farthest, its table of poses, its table of colors, the bone that a large head is larger on, and what casts its shadow. */
export type Troupe = { key: string; forms: (() => Bent)[]; poses: Table; colors: { data: Float32Array<ArrayBuffer>; wide: number; rows: number }; head: [bone: number, y: number]; shade: Form['shade']; capacity: number }

const turnGLSL = /* glsl */ `
vec3 lifeTurn(vec3 v, vec4 q) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
`
/**
 * Whatever lies on the ground: carried down the sun's way to the floor under it, which may rise the way it is turned. All of a
 * thing's shadow lies in one plane, and how deep in the picture that plane is at a pixel is worked out from the plane alone, the same
 * for every face: so the first face to cover a pixel darkens it, and no other does so again.
 */
const layGLSL = /* glsl */ `
uniform vec3 lifeSun;
uniform vec4 lifeView;
flat varying vec3 vPlane;
flat varying float vStrength;
vec3 lifeLaid(vec3 p, vec4 place, vec4 lay) {
  float over = p.y - lay.x - dot(p.xz - place.xz, lay.yz);
  p -= lifeSun * (max(0.0, over) / max(lifeSun.y - dot(lifeSun.xz, lay.yz), 0.08));
  p.y = lay.x + dot(p.xz - place.xz, lay.yz) + 0.04;
  return p;
}
void lifePlane(vec4 place, vec4 lay, float lift) {
  // Three places on the plane near the middle of the view, as the picture has them: depth runs evenly between them.
  vec2 m = lifeView.xy;
  float h = lay.x + dot(m - place.xz, lay.yz) + lift;
  mat4 pv = projectionMatrix * viewMatrix;
  vec4 a4 = pv * vec4(m.x, h, m.y, 1.0);
  vec4 b4 = pv * vec4(m.x + 20.0, h + 20.0 * lay.y, m.y, 1.0);
  vec4 c4 = pv * vec4(m.x, h + 20.0 * lay.z, m.y + 20.0, 1.0);
  vec3 a = a4.xyz / a4.w, b = b4.xyz / b4.w - a, c = c4.xyz / c4.w - a;
  float d = b.x * c.y - b.y * c.x;
  d = abs(d) < 1e-9 ? 1e-9 : d;
  float along = (b.z * c.y - b.y * c.z) / d, up = (b.x * c.z - b.z * c.x) / d;
  // Off the ground by as much as it rises from one pixel to the next, or the ground's own roughness would show through.
  vPlane = vec3(along, up, a.z - along * a.x - up * a.y - 2.0 * max(abs(along) * 2.0 / lifeView.z, abs(up) * 2.0 / lifeView.w));
}
`
const boxGLSL = /* glsl */ `
attribute vec4 lifePlace;
attribute vec4 lifeSpin;
attribute vec4 lifeBox;
attribute vec4 lifeSize;
attribute vec2 lifeSlope;
`
/**
 * The material of every shadow. It takes from the ground what the sun gives it and leaves what the sky does, each color by itself, so that it
 * has the hue and the depth of the shadows the houses and the trees throw; where the sun does not reach, nothing is left to take. `vertex` says where a corner is, in `transformed`, before it is laid down. */
function shade(kind: string, uniforms: Record<string, T.IUniform>, head: string, vertex: string, flat: boolean) {
  const m = new T.ShadowMaterial({ side: T.DoubleSide, depthFunc: T.LessDepth, fog: false, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor })
  if (!flat) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  m.onBeforeCompile = (shader) => {
    shadowed(shader)
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${turnGLSL}${layGLSL}${head}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', vertex)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float lifeShade;\nuniform float lifePlain;\nuniform vec3 lifeSun;\nuniform vec4 lifeView;\nflat varying vec3 vPlane;\nflat varying float vStrength;`)
      .replace(
        'gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );',
        `if (vStrength < 0.02) discard;
        ${flat ? 'vec2 lifeAt = gl_FragCoord.xy / lifeView.zw * 2.0 - 1.0;\n        gl_FragDepth = clamp((dot(vPlane.xy, lifeAt) + vPlane.z) * 0.5 + 0.5, 0.0, 1.0);' : ''}
        // What a gray ground there gives back in the sun, and without it.
        vec3 lifeSky = ambientLightColor, lifeLit = vec3(0.0);
        #if NUM_HEMI_LIGHTS > 0
          lifeSky += hemisphereLights[0].skyColor;
        #endif
        #if NUM_DIR_LIGHTS > 0
          lifeLit = directionalLights[0].color * max(0.0, lifeSun.y) * getShadowMask();
        #endif
        vec3 lifeOff = lifeShown(lifeSky * 0.08) / max(lifeShown((lifeSky + lifeLit) * 0.08), vec3(0.001));
        gl_FragColor = vec4(mix(vec3(1.0), lifePlain > 0.5 ? vec3(1.0 - lifeShade) : lifeOff, vStrength), 1.0);`,
      )
      .replace('#include <tonemapping_fragment>', '')
      .replace('#include <colorspace_fragment>', '')
      .replace('void main() {', `vec3 lifeShown(vec3 c) {
#ifdef TONE_MAPPING
  c = toneMapping(c);
#endif
  return linearToOutputTexel(vec4(c, 1.0)).rgb;
}
void main() {`)
  }
  m.customProgramCacheKey = () => 'atlas-life-shade-' + kind
  return m
}
/** From how many pixels a meter a shadow has the shape of what throws it, and what is seen under water is drawn. */
export const shaped = 3.4
/** What a soft quad is: a patch of light or foam, a lamp that is seen, the light a car's two lamps throw ahead of it, the dark under a thing, and the ring round someone who stands in water. */
export const soft = { patch: 0, lamp: 1, beam: 2, dark: 3, ring: 4 } as const
const glowVertex = /* glsl */ `
attribute float glowKind;
varying vec2 vAt;
varying vec3 vTone;
flat varying int vKind;
void main() {
  vAt = position.xz * 2.0;
  vTone = instanceColor;
  vKind = int(glowKind + 0.5);
  vec4 at = viewMatrix * instanceMatrix * vec4(position, 1.0);
  if (vKind == 1) {
    // A lamp is seen from every side it can be seen from at all: it faces whoever looks.
    at = viewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    at.xy += position.xz * length(instanceMatrix[0].xyz);
  }
  gl_Position = projectionMatrix * at;
}
`
const glowFragment = /* glsl */ `
varying vec2 vAt;
varying vec3 vTone;
flat varying int vKind;
void main() {
  float r = dot(vAt, vAt);
  float s = max(0.0, 1.0 - r);
  float k = s * s, dark = 0.0;
  if (vKind == 1) k = 0.55 * s * s * s + 1.6 * smoothstep(0.16, 0.05, r);
  else if (vKind == 2) {
    // Two beams that leave the bumper side by side and widen into one another, brightest a little way out.
    float out1 = vAt.x * 0.5 + 0.5;
    float wide = 0.09 + 0.36 * out1;
    vec2 off = (vec2(vAt.y) + vec2(-1.0, 1.0) * (0.24 + 0.1 * out1)) / wide;
    vec2 lobe = exp(-off * off);
    k = (lobe.x + lobe.y) * smoothstep(0.0, 0.09, out1) * pow(max(0.0, 1.0 - out1), 1.7) * smoothstep(1.0, 0.8, abs(vAt.y));
  } else if (vKind == 3) {
    // The dark under a car: full in the middle, and gone a little beyond its sides.
    vec2 q = max(abs(vAt) - vec2(0.62, 0.5), 0.0) / vec2(0.38, 0.5);
    dark = vTone.r * (1.0 - smoothstep(0.0, 1.0, length(q)));
    k = 0.0;
  } else if (vKind == 4) {
    // Two thin rings, the outer one fainter.
    float d = sqrt(r);
    k = exp(-pow((d - 0.5) / 0.09, 2.0)) + 0.45 * exp(-pow((d - 0.8) / 0.1, 2.0));
  }
  gl_FragColor = vec4(vTone * k, dark);
}
`

const screened = /* glsl */ `#include <clipping_planes_fragment>
      if (vLifeFade < 0.995) {
        // Arriving or leaving, a thing is drawn through a fine screen, so nothing has to be sorted or blended.
        float lifeScreen = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
        if (lifeScreen >= vLifeFade) discard;
      }`

/** The lit material of the stiff models. */
function solid() {
  const lit = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  lit.onBeforeCompile = (shader) => {
    shadowed(shader)
    Object.assign(shader.uniforms, { atlasSky: shared.atlasSky, atlasGlow: shared.atlasGlow })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 lifePlace;\nattribute vec4 lifeSpin;\nattribute vec4 lifeTone;\nattribute float lifePaint;\nvarying float vLifeFade;\nvarying vec2 vLifeCoat;\n${turnGLSL}`)
      .replace('#include <color_vertex>', '#include <color_vertex>\nif (lifePaint > 0.5 && (lifePaint < 1.5 || lifePaint > 2.5)) vColor.rgb *= lifeTone.rgb;\nvLifeFade = lifeTone.a;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = lifeTurn(normal, lifeSpin);\nvLifeCoat = vec2(lifePaint, objectNormal.y);')
      .replace('#include <begin_vertex>', 'vec3 transformed = lifeTurn(position * lifePlace.w, lifeSpin) + lifePlace.xyz;')
    // The sky in a car's glass and on its paint, as in those that stand (../parked.ts).
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLifeFade;\nvarying vec2 vLifeCoat;\nuniform vec3 atlasSky;\nuniform float atlasGlow;')
      .replace('#include <clipping_planes_fragment>', screened)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
      float lifeUp = max(0.0, vLifeCoat.y);
      float lifeMirror = vLifeCoat.x > 2.5 ? 0.07 * lifeUp * lifeUp : vLifeCoat.x > 1.5 ? 0.1 + 0.16 * lifeUp : 0.0;
      diffuseColor.rgb *= 1.0 - lifeMirror;
      totalEmissiveRadiance += atlasSky * lifeMirror * (1.0 - atlasGlow * 0.85);`,
      )
  }
  lit.customProgramCacheKey = () => 'atlas-life-solids'
  return lit
}
const bentHead = /* glsl */ `
uniform highp sampler2D lifePoses;
uniform highp sampler2D lifeColors;
uniform vec2 lifeHead;
attribute vec4 lifePlace;
attribute vec4 lifeSpin;
attribute vec4 lifeSelf;
attribute vec3 lifeBone;
`
/** Where a corner's bone is, between two steps of what it is doing, and what the part is made of. */
const bentWay = /* glsl */ `
        int lifeStep = int(lifeSelf.x);
        int lifeAt = int(lifeBone.x + 0.5) * 2;
        float lifeMix = lifeSelf.x - float(lifeStep);
        vec4 lifeWay = normalize(mix(texelFetch(lifePoses, ivec2(lifeAt, lifeStep), 0), texelFetch(lifePoses, ivec2(lifeAt, lifeStep + 1), 0), lifeMix));
        vec3 lifeMove = mix(texelFetch(lifePoses, ivec2(lifeAt + 1, lifeStep), 0).xyz, texelFetch(lifePoses, ivec2(lifeAt + 1, lifeStep + 1), 0).xyz, lifeMix);
        vec4 lifeWorn = texelFetch(lifeColors, ivec2(int(lifeBone.y + 0.5), int(lifeSelf.y)), 0);`
/** Out from the body by how full the part is cut, and by the build; a large head about its neck. A part that is not worn is folded away. */
const bentAt = /* glsl */ `
        vec3 lifeBody = position + normal * ((lifeWorn.a - 0.4) * 0.05 + lifeBone.z * lifeSelf.z * 0.05);
        if (abs(lifeBone.x - lifeHead.x) < 0.5) lifeBody = vec3(0.0, lifeHead.y, 0.0) + (lifeBody - vec3(0.0, lifeHead.y, 0.0)) * lifeSelf.w;
        lifeBody = lifeTurn(lifeBody, lifeWay) + lifeMove;
        vec3 transformed = lifeTurn((lifeWorn.a > 0.0 ? lifeBody : vec3(0.0)) * lifePlace.w, lifeSpin) + lifePlace.xyz;`
type Tables = { lifePoses: T.IUniform; lifeColors: T.IUniform; lifeHead: T.IUniform }
/**
 * The lit material of the bent ones, with their two tables. `sunk` is what is seen of them through the water they stand in: the
 * part under its surface, drawn on the surface, fainter the deeper it is and in the water's own light.
 */
function bent(tables: Tables, sunk?: Record<string, T.IUniform>) {
  const lit = new T.MeshLambertMaterial(sunk ? { side: T.DoubleSide, transparent: true, depthFunc: T.LessDepth, forceSinglePass: true } : { side: T.DoubleSide })
  lit.onBeforeCompile = (shader) => {
    shadowed(shader)
    Object.assign(shader.uniforms, tables, sunk)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${bentHead}varying float vLifeFade;\nvarying vec3 vLifeColor;\n${turnGLSL}${sunk ? `attribute vec4 lifeLay;\nvarying float vUnder;\n${layGLSL}` : ''}`)
      .replace('#include <beginnormal_vertex>', `${bentWay}\nvLifeColor = lifeWorn.rgb;\nvLifeFade = fract(lifeSelf.y) * 1.002;\nvec3 objectNormal = lifeTurn(lifeTurn(normal, lifeWay), lifeSpin);`)
      .replace('#include <begin_vertex>', bentAt + (sunk ? '\nvUnder = lifeLay.x - transformed.y;\nlifePlane(lifePlace, lifeLay, 0.03);\nif (lifeLay.w > -0.5) transformed = vec3(lifePlace.x, lifeLay.x, lifePlace.z);' : ''))
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vLifeFade;\nvarying vec3 vLifeColor;${sunk ? '\nvarying float vUnder;\nuniform vec4 lifeView;\nflat varying vec3 vPlane;' : ''}`)
      .replace('#include <clipping_planes_fragment>', screened)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vLifeColor;')
    if (sunk)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `if (vUnder < 0.0) discard;
        vec2 lifeSpot = gl_FragCoord.xy / lifeView.zw * 2.0 - 1.0;
        gl_FragDepth = clamp((dot(vPlane.xy, lifeSpot) + vPlane.z) * 0.5 + 0.5, 0.0, 1.0);
        diffuseColor.a *= 0.62 * exp(-1.9 * vUnder);
        outgoingLight *= vec3(0.72, 0.9, 0.86);
        #include <opaque_fragment>`,
      )
  }
  lit.customProgramCacheKey = () => (sunk ? 'atlas-life-sunk' : 'atlas-life-figures')
  return lit
}
const texture = (data: Float32Array<ArrayBuffer>, wide: number, high: number) => {
  const t = new T.DataTexture(data, wide, high, T.RGBAFormat, T.FloatType)
  t.minFilter = t.magFilter = T.NearestFilter
  t.generateMipmaps = false
  t.needsUpdate = true
  return t
}

/** How many numbers each thing has: its place and size, its turn, what it is painted or what it does, and how its shadow lies: the floor, how that rises to the east and to the south, and how dark it is. */
const wide = 16
/** One draw: a shape, and room for so many of it, each with numbers of its own. The shadow of it, and what is seen of it under water, are drawn from the same numbers. */
type Rank = { mesh: T.Mesh; shape: T.InstancedBufferGeometry; data: Float32Array; buffer: T.InstancedInterleavedBuffer; triangles: number; n: number; room: number; laid?: Under; sunk?: Under; /** How many of them throw a shadow of their own shape, and how many stand in water. */ casts: number; wet: number }
type Under = { mesh: T.Mesh; shape: T.InstancedBufferGeometry; triangles: number }

/**
 * The batches for a fleet: so many of each model, and room for `glows` soft quads. A frame calls
 * `begin()`, then `stand()` for each stiff mover, `bend()` for each figure and `glow()` for each
 * light or wake, then `end()`. A near form is made the first time something is seen close to, and so
 * is what lays its shadow.
 */
export function batches(fleet: Berth[], troupes: Troupe[], glows: number) {
  const group = new T.Group()
  group.name = 'Map life'
  const owned: { dispose(): void }[] = []
  const lit = solid()
  owned.push(lit)
  /** The way to the sun, how dark a shadow is on level ground, and the middle of the view with the size of the picture in pixels. */
  const falls = { lifeSun: { value: new T.Vector3(0.3, 0.8, 0.3) }, lifeShade: { value: 0 }, lifePlain: { value: 0 }, lifeView: { value: new T.Vector4(0, 0, 1, 1) } }
  const port = new T.Vector4()
  /** How large the picture is is known when it is drawn. */
  const seen = (renderer: T.WebGLRenderer) => {
    renderer.getCurrentViewport(port)
    falls.lifeView.value.z = port.z
    falls.lifeView.value.w = port.w
  }
  const numbered = (shape: T.InstancedBufferGeometry, buffer: T.InstancedInterleavedBuffer, last: string) => {
    shape.setAttribute('lifePlace', new T.InterleavedBufferAttribute(buffer, 4, 0))
    shape.setAttribute('lifeSpin', new T.InterleavedBufferAttribute(buffer, 4, 4))
    shape.setAttribute(last, new T.InterleavedBufferAttribute(buffer, 4, 8))
    shape.setAttribute('lifeLay', new T.InterleavedBufferAttribute(buffer, 4, 12))
    shape.instanceCount = 0
  }
  const laidSolid = shade('solid', falls, 'attribute vec4 lifePlace;\nattribute vec4 lifeSpin;\nattribute vec4 lifeTone;\nattribute vec4 lifeLay;\n', 'vec3 transformed = lifeLaid(lifeTurn(position * lifePlace.w, lifeSpin) + lifePlace.xyz, lifePlace, lifeLay);\nlifePlane(lifePlace, lifeLay, 0.04);\nvStrength = max(0.0, lifeLay.w) * lifeTone.a;\nif (vStrength < 0.02) transformed = vec3(lifePlace.x, lifeLay.x, lifePlace.z);', true)
  owned.push(laidSolid)
  const rank = (name: string, room: number, last: string, material: T.Material, build: (shape: T.InstancedBufferGeometry) => number): Rank => {
    const shape = new T.InstancedBufferGeometry()
    const triangles = build(shape)
    const data = new Float32Array(room * wide)
    const buffer = new T.InstancedInterleavedBuffer(data, wide)
    buffer.setUsage(T.DynamicDrawUsage)
    numbered(shape, buffer, last)
    const mesh = new T.Mesh(shape, material)
    mesh.name = name
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    mesh.raycast = () => {}
    mesh.visible = false
    group.add(mesh)
    owned.push(shape)
    return { mesh, shape, data, buffer, triangles, n: 0, room, casts: 0, wet: 0 }
  }
  /** What is drawn a second time from a rank's own numbers: its shadow, or what is under water of it. */
  const under = (of: Rank, name: string, last: string, order: number, material: T.Material, build: (shape: T.InstancedBufferGeometry) => number): Under => {
    const shape = new T.InstancedBufferGeometry()
    const triangles = build(shape)
    numbered(shape, of.buffer, last)
    const mesh = new T.Mesh(shape, material)
    mesh.name = of.mesh.name + name
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    mesh.raycast = () => {}
    mesh.visible = false
    mesh.renderOrder = order
    mesh.onBeforeRender = seen
    group.add(mesh)
    owned.push(shape)
    return { mesh, shape, triangles }
  }
  const stiff = (key: string, form: Form, room: number) =>
    rank(key, room, 'lifeTone', lit, (shape) => {
      shape.setAttribute('position', new T.BufferAttribute(Float32Array.from(form.positions), 3))
      shape.setAttribute('normal', new T.BufferAttribute(Float32Array.from(form.normals), 3))
      shape.setAttribute('color', new T.BufferAttribute(Float32Array.from(form.colours), 3))
      shape.setAttribute('lifePaint', new T.BufferAttribute(Float32Array.from(form.paint), 1))
      return form.positions.length / 9
    })
  const solids = new Map(fleet.map((b) => [b.key, { berth: b, far: stiff(b.key, b.form, b.capacity), near: undefined as Rank | undefined }]))
  const figures = new Map(
    troupes.map((t) => {
      const poses = texture(t.poses.data, t.poses.wide, t.poses.rows),
        colors = texture(t.colors.data, t.colors.wide, t.colors.rows)
      const tables: Tables = { lifePoses: { value: poses }, lifeColors: { value: colors }, lifeHead: { value: new T.Vector2(...t.head) } }
      const material = bent(tables),
        laid = shade('bent', { ...falls, ...tables }, `${bentHead}attribute vec4 lifeLay;\n`, `${bentWay}${bentAt}\ntransformed = lifeLaid(transformed, lifePlace, lifeLay);\nlifePlane(lifePlace, lifeLay, 0.04);\nvStrength = max(0.0, lifeLay.w) * fract(lifeSelf.y) * 1.002;\nif (vStrength < 0.02) transformed = vec3(lifePlace.x, lifeLay.x, lifePlace.z);`, true),
        sunk = bent(tables, falls)
      owned.push(poses, colors, material, laid, sunk)
      const shapes = t.forms.map((form) => {
        let made: ReturnType<typeof form> | undefined
        return () => (made ??= form())
      })
      return [t.key, { troupe: t, material, laid, sunk, shapes, ranks: t.forms.map(() => undefined as Rank | undefined) }]
    }),
  )
  const ranks: Rank[] = [...solids.values()].map((s) => s.far)
  const everyShade = [...fleet.map((b) => b.form.shade.length * b.capacity), ...troupes.map((t) => t.shade.length * t.capacity)].reduce((a, b) => a + b, 0)

  // The boxes that cast the shadows: a cube a meter each way, drawn for each box of each thing in the view.
  const cube = new T.BoxGeometry(1, 1, 1)
  const boxes = new T.InstancedBufferGeometry()
  boxes.index = cube.index
  boxes.setAttribute('position', cube.getAttribute('position'))
  boxes.setAttribute('normal', cube.getAttribute('normal'))
  const boxData = new Float32Array(Math.max(1, everyShade) * 18)
  const boxBuffer = new T.InstancedInterleavedBuffer(boxData, 18)
  boxBuffer.setUsage(T.DynamicDrawUsage)
  for (const [name, size, from] of [['lifePlace', 4, 0], ['lifeSpin', 4, 4], ['lifeBox', 4, 8], ['lifeSize', 4, 12], ['lifeSlope', 2, 16]] as const) boxes.setAttribute(name, new T.InterleavedBufferAttribute(boxBuffer, size, from))
  boxes.instanceCount = 0
  let boxN = 0
  const dark = shade(
    'boxes',
    falls,
    boxGLSL,
    `vec3 turned = lifeTurn(normal, lifeSpin);
    vec3 transformed = lifeTurn((lifeBox.xyz + position * lifeSize.xyz) * lifePlace.w, lifeSpin) + lifePlace.xyz;
    // A face turned from the sun is folded to a point: the faces toward it cover the whole shadow of a box once and once only.
    transformed = lifeLaid(transformed, lifePlace, vec4(lifeSize.w, lifeSlope, 1.0));
    if (dot(turned, lifeSun) <= 0.0) transformed = vec3(lifePlace.x, lifeSize.w, lifePlace.z);
    vPlane = vec3(0.0);
    vStrength = lifeBox.w;`,
    false,
  )
  const shades = new T.Mesh(boxes, dark)
  shades.name = 'Map life shadows'
  shades.frustumCulled = false
  shades.receiveShadow = true
  shades.onBeforeRender = seen
  shades.renderOrder = 1
  shades.raycast = () => {}
  shades.visible = false

  const quad = new T.PlaneGeometry(1, 1)
  quad.rotateX(-Math.PI / 2)
  const kinds = new T.InstancedBufferAttribute(new Float32Array(Math.max(1, glows)), 1)
  kinds.setUsage(T.DynamicDrawUsage)
  quad.setAttribute('glowKind', kinds)
  const glowing = new T.ShaderMaterial({
    vertexShader: glowVertex,
    fragmentShader: glowFragment,
    // Light is added to what is there; the dark under a thing takes from it. One way of blending does both: what a quad says it adds, and what share it covers it takes.
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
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
  group.add(shades, lights)
  owned.push(cube, boxes, quad, dark, glowing, lights)
  let lit8 = 0,
    casting = false,
    crisp = false
  const matrices = lights.instanceMatrix.array as Float32Array,
    tones = lights.instanceColor.array as Float32Array

  // The turn of the thing being stood, as the card has it.
  const spin = new Float32Array(4)
  const turnTo = (turn: number, pitch: number, roll: number) => {
    const sy = Math.sin(turn / 2),
      cy = Math.cos(turn / 2)
    if (pitch === 0 && roll === 0) {
      spin[0] = spin[2] = 0
      spin[1] = sy
      spin[3] = cy
      return
    }
    const sp = Math.sin(pitch / 2),
      cp = Math.cos(pitch / 2),
      sr = Math.sin(roll / 2),
      cr = Math.cos(roll / 2)
    // Turned, then pitched about its own beam, then rolled about its own length.
    const qx = sy * sp,
      qy = sy * cp,
      qz = cy * sp,
      qw = cy * cp
    spin[0] = qw * sr + qx * cr
    spin[1] = qy * cr + qz * sr
    spin[2] = qz * cr - qy * sr
    spin[3] = qw * cr - qx * sr
  }
  /** `lay` is how its shadow lies: the floor, the rise to the east and to the south, and how dark it is, or -1 where the floor is the water it stands in. */
  const lay = new Float32Array(4)
  const put = (r: Rank, x: number, y: number, z: number, size: number, a: number, b: number, c: number, d: number) => {
    if (r.n >= r.room) return false
    const { data } = r
    const o = r.n++ * wide
    data[o + 12] = lay[0]
    data[o + 13] = lay[1]
    data[o + 14] = lay[2]
    data[o + 15] = lay[3]
    if (lay[3] > 0) r.casts++
    else if (lay[3] < 0) r.wet++
    data[o] = x
    data[o + 1] = y
    data[o + 2] = z
    data[o + 3] = size
    data[o + 4] = spin[0]
    data[o + 5] = spin[1]
    data[o + 6] = spin[2]
    data[o + 7] = spin[3]
    data[o + 8] = a
    data[o + 9] = b
    data[o + 10] = c
    data[o + 11] = d
    return true
  }
  /** Writes how the shadow of the thing being stood lies. True where it has one of its own shape. */
  const lies = (floor: number, turn: number, slope: number, dark: number) => {
    lay[0] = floor
    lay[1] = slope ? slope * Math.cos(turn) : 0
    lay[2] = slope ? -slope * Math.sin(turn) : 0
    lay[3] = casting && crisp ? dark : 0
    return lay[3] > 0
  }
  const cast = (shade: Form['shade'], x: number, y: number, z: number, size: number, fade: number, floor: number, turn: number, slope: number) => {
    if (!casting || crisp) return
    const sx = slope ? slope * Math.cos(turn) : 0,
      sz = slope ? -slope * Math.sin(turn) : 0
    for (let k = 0; k < shade.length; k++) {
      const box = shade[k]
      const o = boxN * 18
      if (o + 18 > boxData.length) return
      boxN++
      boxData[o] = x
      boxData[o + 1] = y
      boxData[o + 2] = z
      boxData[o + 3] = size
      boxData[o + 4] = spin[0]
      boxData[o + 5] = spin[1]
      boxData[o + 6] = spin[2]
      boxData[o + 7] = spin[3]
      boxData[o + 8] = box[0]
      boxData[o + 9] = box[1]
      boxData[o + 10] = box[2]
      boxData[o + 11] = fade
      boxData[o + 12] = box[3]
      boxData[o + 13] = box[4]
      boxData[o + 14] = box[5]
      // Each box of a thing lies a hair under the one before it, and what is laid first is kept: where two overlap the ground is darkened once.
      boxData[o + 15] = floor - k * 0.004
      boxData[o + 16] = sx
      boxData[o + 17] = sz
    }
  }

  return {
    group,
    /** What the last frame cost: triangles drawn and draw calls, and the most there is room for. */
    cost() {
      let triangles = lights.count * 2 + (shades.visible ? boxN * 12 : 0),
        draws = (lights.count ? 1 : 0) + (shades.visible && boxN ? 1 : 0)
      for (const r of ranks)
        if (r.n) {
          triangles += r.triangles * r.n
          draws++
          for (const u of [r.laid, r.sunk])
            if (u?.mesh.visible) {
              triangles += u.triangles * r.n
              draws++
            }
        }
      return { triangles, draws }
    },
    /**
     * Starts a frame: nothing is anywhere. The way to the sun is given first, and how dark a shadow it casts on level ground: 0 when
     * it casts none. Then whether shadows are to have the shape of what throws them, and the middle of the view on the ground.
     * `plain` is for the night, when no sun throws one and the ground is only a little darker under a thing: all of it by the same share.
     */
    begin(way: T.Vector3, shade: number, close = false, x = 0, z = 0, plain = false) {
      for (const r of ranks) r.n = r.casts = r.wet = 0
      boxN = lit8 = 0
      falls.lifeSun.value.copy(way)
      falls.lifeShade.value = shade
      falls.lifePlain.value = plain ? 1 : 0
      falls.lifeView.value.x = x
      falls.lifeView.value.y = z
      casting = shade > 0.01 && way.y > 0.03
      crisp = close
    },
    /**
     * Stands a stiff model somewhere. `turn` is about the vertical (0 faces east, a quarter turn
     * north), `pitch` lifts its nose and `roll` leans it to its right, all in radians. `fade`
     * runs from 0, gone, to 1, there. `floor` is the height its shadow falls on, `slope` how that
     * rises ahead of it, and `shadow` how much of a shadow it casts, 0 to 1.
     */
    stand(key: string, close: boolean, x: number, y: number, z: number, turn: number, pitch: number, roll: number, size: number, r: number, g: number, b: number, fade: number, floor: number, slope = 0, shadow = 1) {
      const s = solids.get(key)
      if (!s || !(fade > 0)) return
      if (close && s.berth.near && !s.near) ranks.push((s.near = stiff(key + ' near', s.berth.near(), s.berth.capacity)))
      turnTo(turn, pitch, roll)
      const at = close && s.near ? s.near : s.far
      const own = lies(floor, turn, slope, s.berth.form.shade.length ? shadow : 0)
      if (own && !at.laid)
        at.laid = under(at, ' shadow', 'lifeTone', 1, laidSolid, (shape) => {
          const from = s.berth.form.cast ?? s.berth.form.positions
          shape.setAttribute('position', new T.BufferAttribute(Float32Array.from(from), 3))
          shape.setAttribute('normal', new T.BufferAttribute(new Float32Array(from.length), 3))
          return from.length / 9
        })
      if (put(at, x, y, z, size, r, g, b, fade) && shadow) cast(s.berth.form.shade, x, y, z, size, fade * shadow, floor, turn, slope)
    },
    /**
     * Stands a figure somewhere: `form` picks how close it is seen, `act` and `phase` what it is doing, `look` its row of colors, `girth` its
     * build and `head` how large its head is. With `wet` the floor is the water it stands in, and what is under that is seen through it.
     */
    bend(key: string, form: number, act: string, phase: number, look: number, girth: number, head: number, x: number, y: number, z: number, turn: number, pitch: number, roll: number, size: number, fade: number, floor: number, slope = 0, shadow = true, wet = false) {
      const f = figures.get(key)
      if (!f || !(fade > 0)) return
      const at = Math.min(form, f.ranks.length - 1)
      const build = (shape: Bent) => (g: T.InstancedBufferGeometry) => {
        g.setAttribute('position', new T.BufferAttribute(Float32Array.from(shape.positions), 3))
        g.setAttribute('normal', new T.BufferAttribute(Float32Array.from(shape.normals), 3))
        g.setAttribute('lifeBone', new T.BufferAttribute(Float32Array.from(shape.bones), 3))
        g.setIndex(shape.index)
        return shape.triangles
      }
      const r = (f.ranks[at] ??= (() => {
        const made = rank(key + ' ' + at, f.troupe.capacity, 'lifeSelf', f.material, build(f.shapes[at]()))
        ranks.push(made)
        return made
      })())
      // The shadow is that of the form a few flat faces make: its outline is the same.
      if (lies(floor, turn, slope, shadow ? 1 : 0) && !r.laid) r.laid = under(r, ' shadow', 'lifeSelf', 1, f.laid, build(f.shapes[Math.min(f.shapes.length - 1, Math.max(at, 1))]()))
      if (wet && at < 2) {
        lay[3] = -1
        r.sunk ??= under(r, ' under water', 'lifeSelf', 2, f.sunk, build(f.shapes[Math.min(f.shapes.length - 1, Math.max(at, 1))]()))
      }
      const { from, steps } = f.troupe.poses.first[act] ?? f.troupe.poses.first[Object.keys(f.troupe.poses.first)[0]]
      turnTo(turn, pitch, roll)
      if (put(r, x, y, z, size, from + (phase - Math.floor(phase)) * steps * 0.99999, look + Math.min(0.998, fade), girth, head) && shadow) cast(f.troupe.shade, x, y, z, size, fade, floor, turn, slope)
    },
    /** A soft patch of light, or of foam: laid at a place, `long` metres the way it is turned and `across` metres wide, level or as the ground rises that way. `kind` is one of `soft`. */
    glow(x: number, y: number, z: number, turn: number, long: number, across: number, r: number, g: number, b: number, kind = 0, slope = 0) {
      if (lit8 >= lights.instanceMatrix.count) return
      const c = Math.cos(turn),
        s = Math.sin(turn)
      let o = lit8 * 16
      matrices[o] = c * long
      matrices[o + 1] = slope * long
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
      kinds.array[lit8] = kind
      lit8++
    },
    /** Ends a frame: what was written is sent to the card. */
    end() {
      for (const r of ranks) {
        r.shape.instanceCount = r.n
        r.mesh.visible = r.n > 0
        for (const [u, shown] of [[r.laid, crisp && casting && r.casts > 0], [r.sunk, r.wet > 0]] as const) {
          if (!u) continue
          u.mesh.visible = r.n > 0 && shown
          u.shape.instanceCount = r.n
        }
        if (!r.n) continue
        r.buffer.clearUpdateRanges()
        r.buffer.addUpdateRange(0, r.n * wide)
        r.buffer.needsUpdate = true
      }
      boxes.instanceCount = boxN
      shades.visible = casting && boxN > 0
      if (boxN) {
        boxBuffer.clearUpdateRanges()
        boxBuffer.addUpdateRange(0, boxN * 18)
        boxBuffer.needsUpdate = true
      }
      lights.count = lit8
      if (lit8) {
        lights.instanceMatrix.clearUpdateRanges()
        lights.instanceMatrix.addUpdateRange(0, lit8 * 16)
        lights.instanceMatrix.needsUpdate = true
        lights.instanceColor!.clearUpdateRanges()
        lights.instanceColor!.addUpdateRange(0, lit8 * 3)
        lights.instanceColor!.needsUpdate = true
        kinds.clearUpdateRanges()
        kinds.addUpdateRange(0, lit8)
        kinds.needsUpdate = true
      }
      return lit8
    },
    dispose() {
      for (const one of owned) one.dispose()
    },
  }
}
export type Batches = ReturnType<typeof batches>
