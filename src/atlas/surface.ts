// How the atlas's surfaces take the light, beyond one flat colour a face. One patch, shared by
// every lit material on the map and the walk, adds in the shader what would cost triangles as
// geometry:
//
//   level ground and flat roofs   a fine grain and broad, faint patches
//   pitched roofs                 courses down the fall of the roof, and the grain
//   walls                         stucco grain, faint streaks, and shade toward the foot
//   glass                         the sky mirrored at a glancing angle over a dim interior,
//                                 and, after dark, the share of windows the clock lights
//
// None of it is a record. It is a screen effect like the soft shadows (DECISIONS.md, "Screen
// effects are not records"): it says nothing of what a wall is made of, draws no tile where no
// source shows tile, and is the same for a surveyed front and a dressed block. The grain is
// centred on 1, so the colour of a surveyed wall, averaged over the wall, is the colour that was
// read (tests/surface.test.ts holds the figures below to that).
//
// What a surface is, the shader reads from the face itself: its normal says level, pitched or
// upright, so no vertex carries a label. Only windows are marked, by one byte a corner (`glow`):
// 0 for anything that is not glass, else a number fixed for that pane, which also decides the
// order in which windows light after dark.
import * as T from 'three'

/** How far each effect moves a colour, as a share of it. Zero-centred unless it says otherwise. */
export const strength = {
  /** Fine grain on anything: plus or minus half of this. */
  grain: 0.07,
  /** Broad patches on level ground and roofs: plus or minus half of this. */
  patches: 0.08,
  /** Streaks down a wall: plus or minus half of this. */
  streaks: 0.05,
  /** From the top of a roof course to its foot: plus or minus half of this. */
  course: 0.14,
  /** How much darker a wall is at its very foot. Not centred: it is shade, as a contact shadow is. */
  foot: 0.1,
  /** The height over which that shade fades out, in metres. */
  footHeight: 1.1,
}
/** How far up a pitched roof one course runs, in metres. */
export const courseRun = 0.42
/** The level of the ground the buildings stand on, in scene metres (surround.ts stands them at 0.5). */
export const groundLevel = 0.5

const size = 128
/** A fixed scramble of two whole numbers into 0 to 1: the same grain on every visit. */
const scramble = (x: number, y: number, salt: number) => {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0
  h = (h ^ (h >>> 13)) * 1274126177
  h ^= h >>> 16
  return (h >>> 0) / 4294967295
}
/** Smooth noise that repeats every `cells` cells across the tile: its corner values are worked out once, then read. */
function smooth(cells: number, salt: number) {
  const corners = new Float32Array(cells * cells)
  for (let b = 0; b < cells; b++) for (let a = 0; a < cells; a++) corners[b * cells + a] = scramble(a, b, salt)
  return (u: number, v: number) => {
    const x = u * cells,
      y = v * cells
    const i = Math.floor(x),
      j = Math.floor(y)
    const fx = x - i,
      fy = y - j
    const sx = fx * fx * (3 - 2 * fx),
      sy = fy * fy * (3 - 2 * fy)
    const i0 = ((i % cells) + cells) % cells,
      j0 = ((j % cells) + cells) % cells,
      i1 = (i0 + 1) % cells,
      j1 = (j0 + 1) % cells
    return corners[j0 * cells + i0] * (1 - sx) * (1 - sy) + corners[j0 * cells + i1] * sx * (1 - sy) + corners[j1 * cells + i0] * (1 - sx) * sy + corners[j1 * cells + i1] * sx * sy
  }
}
/**
 * The grain, as the bytes of a tile that repeats: red is fine grain, green broad patches, blue
 * streaks that run along the tile's second axis. Each channel is stretched to fill 0 to 255 and
 * shifted so that its mean is the middle, which is what keeps a surface's average colour its own.
 */
export function grainBytes() {
  const channels = [new Float32Array(size * size), new Float32Array(size * size), new Float32Array(size * size)]
  const [fine32, fine8, broad4, broad9, streak24, streak12, streak3] = [smooth(32, 2), smooth(8, 3), smooth(4, 4), smooth(9, 5), smooth(24, 6), smooth(12, 7), smooth(3, 8)]
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const u = i / size,
        v = j / size,
        at = j * size + i
      channels[0][at] = 0.55 * scramble(i, j, 1) + 0.3 * fine32(u, v) + 0.15 * fine8(u, v)
      channels[1][at] = 0.6 * broad4(u, v) + 0.4 * broad9(u, v)
      channels[2][at] = 0.7 * streak24(u, 0.5) + 0.3 * streak12(u, v) * streak3(u, v) * 2
    }
  const data = new Uint8Array(size * size * 4)
  channels.forEach((values, c) => {
    let low = Infinity,
      high = -Infinity,
      sum = 0
    for (const value of values) {
      low = Math.min(low, value)
      high = Math.max(high, value)
      sum += value
    }
    const mean = sum / values.length
    // The farther side of the mean reaches the end of the byte's range; the mean sits at 127.5.
    const reach = Math.max(high - mean, mean - low)
    for (let at = 0; at < values.length; at++) data[at * 4 + c] = Math.round(127.5 + (127.5 * (values[at] - mean)) / reach)
  })
  for (let at = 0; at < size * size; at++) data[at * 4 + 3] = 255
  return { data, size }
}

/** The values every patched material reads. The scene sets them once a frame (light.ts gives the sky). */
export const shared = {
  atlasGrain: { value: null as T.DataTexture | null },
  /** The sky as glass mirrors it, in linear light. */
  atlasSky: { value: new T.Color(0.62, 0.78, 0.88) },
  /** The share of windows lit, 0 to 1, and how strongly they glow: both 0 by day. */
  atlasLit: { value: 0 },
  atlasGlow: { value: 0 },
  /** The share of a home's windows lit, 0 to 1: for walls whose windows are not modelled (`baysOf`). */
  atlasHomes: { value: 0 },
  atlasGround: { value: groundLevel },
}
function grainTexture() {
  if (shared.atlasGrain.value) return shared.atlasGrain.value
  const { data } = grainBytes()
  const map = new T.DataTexture(data, size, size, T.RGBAFormat, T.UnsignedByteType)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  // Far off the grain averages away to nothing, which is what keeps a distant roof from shimmering.
  // It is read from the one nearest size of the tile, and not smoothed between two or along a
  // slope: that costs a third of what the finer reading does where the picture is drawn by the
  // processor, and on the map, where every flat surface is one distance from the eye, looks the same.
  map.minFilter = T.LinearMipmapNearestFilter
  map.generateMipmaps = true
  map.anisotropy = 1
  map.needsUpdate = true
  return (shared.atlasGrain.value = map)
}

/**
 * Windows that are not modelled, on the plain walls of the island's smaller buildings: drawn by
 * the wall's shader, after dark only, as lit panes. Scene dressing: no window of any house is
 * surveyed. A wall is cut into bays of about `wide` metres, clear of its corners by `margin`,
 * and storeys of about `storey`; each bay of each storey holds one pane (`pane`: where it
 * starts and ends within the bay, across and up). A corner of the wall carries how far along it
 * is in bays and how far up in storeys, as bytes (`across` and `up` steps to one, moved by
 * `shift` so a corner just outside the first bay still has a place).
 */
export const bay = { wide: 3.4, margin: 0.5, storey: 3, least: 2.3, most: [20, 8], across: 12, up: 30, shift: 0.25, pane: [0.3, 0.3, 0.7, 0.7] }
/** The bays and storeys of a wall `long` metres along and `high` above its floor, or nothing if it has no room for a window. */
export function baysOf(long: number, high: number) {
  const bays = Math.min(bay.most[0], Math.floor((long - 2 * bay.margin) / bay.wide))
  const storeys = high < bay.least ? 0 : Math.min(bay.most[1], Math.max(1, Math.floor(high / bay.storey)))
  return bays >= 1 && storeys >= 1 ? { bays, storeys } : undefined
}
/** The bytes for a place `along` a wall in bays and `up` it in storeys. The first is never 0, which means no such wall. */
export const bayBytes = (along: number, up: number): [number, number] => [
  1 + Math.round((Math.max(-bay.shift, along) + bay.shift) * bay.across),
  Math.round((Math.max(-bay.shift, up) + bay.shift) * bay.up),
]
/** Reads the bytes back, as the shader does. */
export const bayAt = (bytes: readonly [number, number]): [number, number] => [(bytes[0] - 1) / bay.across - bay.shift, bytes[1] / bay.up - bay.shift]

const vertexHead = /* glsl */ `
#ifdef ATLAS_GRAIN
varying vec3 atlasWorld;
varying vec3 atlasNormal;
#endif
#ifdef ATLAS_LIT
attribute vec3 bay;
varying vec3 atlasBay;
#endif
#if defined(ATLAS_GLASS) || defined(ATLAS_LIT)
attribute float glow;
varying float atlasPane;
#endif
`
const vertexBody = /* glsl */ `
  #ifdef ATLAS_GRAIN
  {
    vec4 atlasAt = vec4(transformed, 1.0);
    vec3 atlasUp = objectNormal;
    #ifdef USE_INSTANCING
      atlasAt = instanceMatrix * atlasAt;
      atlasUp = mat3(instanceMatrix) * atlasUp;
    #endif
    atlasWorld = (modelMatrix * atlasAt).xyz;
    atlasNormal = mat3(modelMatrix) * atlasUp;
  }
  #endif
  #ifdef ATLAS_LIT
    atlasBay = bay;
  #endif
  #if defined(ATLAS_GLASS) || defined(ATLAS_LIT)
    atlasPane = glow;
  #endif
`
const fragmentHead = /* glsl */ `
#ifdef ATLAS_GRAIN
varying vec3 atlasWorld;
varying vec3 atlasNormal;
uniform sampler2D atlasGrain;
uniform float atlasGround;
#endif
#ifdef ATLAS_LIT
varying vec3 atlasBay;
uniform float atlasHomes;
#endif
#if defined(ATLAS_GLASS) || defined(ATLAS_LIT)
varying float atlasPane;
uniform vec3 atlasSky;
uniform float atlasLit;
uniform float atlasGlow;
#endif
`
const fragmentBody = /* glsl */ `
  {
    #ifdef ATLAS_GRAIN
    {
      vec3 atlasN = normalize(atlasNormal);
      float atlasLevel = abs(atlasN.y);
      // A wall is read along itself and up; anything else from above.
      bool upright = atlasLevel < 0.2;
      float along = dot(atlasWorld.xz, vec2(-atlasN.z, atlasN.x));
      vec2 fineAt = upright ? vec2(along, atlasWorld.y) : atlasWorld.xz;
      vec2 broadAt = upright ? vec2(along * 0.55, atlasWorld.y * 0.045) : atlasWorld.xz * 0.019;
      vec3 fine = texture2D(atlasGrain, fineAt * 0.43).rgb;
      vec3 broad = texture2D(atlasGrain, broadAt).rgb;
      float tone = 1.0 + (fine.r - 0.5) * ${strength.grain.toFixed(3)};
      if (upright) {
        tone += (broad.b - 0.5) * ${strength.streaks.toFixed(3)};
        float low = 1.0 - smoothstep(0.0, ${strength.footHeight.toFixed(2)}, atlasWorld.y - atlasGround);
        tone *= 1.0 - ${strength.foot.toFixed(3)} * low * low;
      } else {
        tone += (broad.g - 0.5) * ${strength.patches.toFixed(3)};
        if (atlasLevel < 0.985) {
          // Courses down the fall of a pitched roof: each a little lighter at its head than its foot.
          float run = dot(atlasWorld.xz, normalize(atlasN.xz)) / max(atlasLevel, 0.3) / ${courseRun.toFixed(2)};
          float fade = 1.0 - smoothstep(0.3, 0.8, fwidth(run));
          tone += (0.5 - fract(run)) * ${strength.course.toFixed(3)} * fade;
        }
      }
      diffuseColor.rgb *= tone;
    }
    #endif
    #ifdef ATLAS_LIT
    // After dark only. By day nothing here is read, and the wall is the wall it was.
    if (atlasGlow > 0.0) {
      vec3 lamplight = vec3(1.0, 0.74, 0.42) * atlasGlow;
      if (atlasPane > 0.002) {
        // A modelled pane drawn with the walls (the island's larger blocks): lit whole, or not.
        totalEmissiveRadiance += lamplight * step(atlasPane, atlasLit) * (0.55 + 0.6 * fract(atlasPane * 7.31));
      } else if (atlasBay.x > 0.5) {
        // A wall whose windows are not modelled: one to a bay and a storey, lit by its place in the wall.
        vec2 at = vec2((atlasBay.x - 1.0) / ${bay.across.toFixed(1)}, atlasBay.y / ${bay.up.toFixed(1)}) - ${bay.shift.toFixed(2)};
        vec2 cell = floor(at);
        vec2 within = at - cell;
        vec2 soft = fwidth(at);
        vec2 open = smoothstep(vec2(${bay.pane[0].toFixed(2)}, ${bay.pane[1].toFixed(2)}) - soft, vec2(${bay.pane[0].toFixed(2)}, ${bay.pane[1].toFixed(2)}) + soft, within)
          * (1.0 - smoothstep(vec2(${bay.pane[2].toFixed(2)}, ${bay.pane[3].toFixed(2)}) - soft, vec2(${bay.pane[2].toFixed(2)}, ${bay.pane[3].toFixed(2)}) + soft, within));
        float chance = fract(sin(dot(cell, vec2(12.9898, 78.233)) + atlasBay.z * 0.731) * 43758.5453);
        // From far off a window is less than a pixel: the wall takes the light of its lit share instead, and nothing glitters.
        float far = smoothstep(0.3, 0.9, max(soft.x, soft.y));
        float lamp = mix(open.x * open.y * step(chance, atlasHomes), ${((bay.pane[2] - bay.pane[0]) * (bay.pane[3] - bay.pane[1])).toFixed(3)} * atlasHomes, far);
        totalEmissiveRadiance += lamplight * lamp * (0.5 + 0.5 * fract(chance * 7.31));
      }
    }
    #endif
    #ifdef ATLAS_GLASS
    if (atlasPane > 0.002) {
      // Glass: a dim interior, the sky mirrored where the eye glances off the pane, and a lamp behind it after dark.
      vec3 eye = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition);
      vec3 back = reflect(-eye, normal);
      float skyward = smoothstep(-0.15, 0.45, (vec4(back, 0.0) * viewMatrix).y);
      float glance = 0.16 + 0.62 * pow(1.0 - max(dot(eye, normal), 0.0), 3.0);
      float mirror = glance * skyward;
      diffuseColor.rgb *= (0.86 + 0.28 * atlasPane) * (1.0 - mirror);
      totalEmissiveRadiance += atlasSky * mirror * (1.0 - atlasGlow * 0.85);
      float lamp = step(atlasPane, atlasLit) * atlasGlow;
      totalEmissiveRadiance += vec3(1.0, 0.74, 0.42) * lamp * (0.55 + 0.6 * fract(atlasPane * 7.31));
    }
    #endif
  }
`
type Surfaced = T.MeshLambertMaterial | T.MeshPhongMaterial
const patched = new Set<Surfaced>()
let grainy = true
// True while every patched material is drawn by the renderer's own shader, as if it were not patched.
let bare = false

/** Sets a patched material's shader to what the grain and `bare` ask for now. */
function dress(material: Surfaced) {
  const { atlasGrain: grain, atlasGlass: glass } = material.userData as { atlasGrain: boolean; atlasGlass: boolean }
  const own = material as Partial<Pick<Surfaced, 'onBeforeCompile' | 'customProgramCacheKey'>>
  material.defines = {}
  if (bare) {
    // The material's own hooks go, and the renderer's stand: it is then one program with every unpatched material like it.
    delete own.onBeforeCompile
    delete own.customProgramCacheKey
  } else {
    if (grain && grainy) material.defines.ATLAS_GRAIN = ''
    // A wall keeps its lit windows on a machine too slow for the grain: they cost less than it does.
    if (grain) material.defines.ATLAS_LIT = ''
    if (glass) material.defines.ATLAS_GLASS = ''
    material.onBeforeCompile = (shader) => {
      shader.uniforms.atlasGrain = shared.atlasGrain
      shader.uniforms.atlasSky = shared.atlasSky
      shader.uniforms.atlasLit = shared.atlasLit
      shader.uniforms.atlasGlow = shared.atlasGlow
      shader.uniforms.atlasHomes = shared.atlasHomes
      shader.uniforms.atlasGround = shared.atlasGround
      if (grain) grainTexture()
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>' + vertexHead).replace('#include <project_vertex>', '#include <project_vertex>' + vertexBody)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>' + fragmentHead)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + fragmentBody)
    }
    // Every patched material of one kind shares one program.
    material.customProgramCacheKey = () => 'atlas-surface'
  }
  material.needsUpdate = true
}

/**
 * Gives a lit material the atlas's surfaces. Returns the same material. `grain` false leaves
 * out the grain for good, for things too small or too soft to show it. `glass` is for the one
 * material that windows are drawn with: its geometry carries a pane number at each corner.
 */
export function surfaced<M extends Surfaced>(material: M, { grain = true, glass = false } = {}): M {
  material.userData.atlasGrain = grain
  material.userData.atlasGlass = glass
  patched.add(material)
  material.addEventListener('dispose', () => patched.delete(material))
  dress(material)
  return material
}
/** Turns the grain on or off for every patched material: a level of the picture for a slow machine leaves it out. */
export function grained(on: boolean) {
  if (on === grainy) return
  grainy = on
  for (const material of patched) if (material.userData.atlasGrain) dress(material)
}
/**
 * `true` draws every patched material with the renderer's own shader until `false` gives the
 * surfaces back. The scene's first picture is drawn so: a patched material needs a program of
 * its own, and compiling it in front of the first picture made that picture later.
 */
export function bared(on: boolean) {
  if (on === bare) return
  bare = on
  for (const material of patched) dress(material)
}
/** Lets go of the grain's texture on the card. It is sent again when a surface is next drawn. */
export function disposeSurfaces() {
  shared.atlasGrain.value?.dispose()
}
/** The pane number for a window: 1 to 255 as a byte, fixed by the part and the face. Never 0, which means not glass. */
export const paneOf = (part: number, face: number) => 1 + Math.floor(scramble(part, face, 9) * 254.999)
