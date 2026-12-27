// How the atlas's surfaces take the light, beyond one flat colour a face. One patch, shared by
// every lit material on the map and the walk, adds in the shader what would cost triangles as
// geometry:
//
//   level ground and flat roofs   a fine grain and broad, faint patches
//   pitched roofs                 courses down the fall of the roof, and the grain
//   walls                         stucco grain, faint streaks, and shade toward the foot
//   glass                         the sky mirrored at a glancing angle over a dim interior,
//                                 and, after dark, the share of windows the clock lights
//   a named covering              barrel and flat tile, shingle, seamed metal, slate, siding,
//                                 block, pavers, planks: the size and lie of its pieces (`laid`),
//                                 and for grass, asphalt, sand, gravel and pools their own mottle
//
// The grain is a screen effect like the soft shadows (DECISIONS.md, "Screen effects are not
// records"): it says nothing of what a wall is made of. A covering is drawn only where the scene
// data names one, by one byte a corner (`stuff`, a place in parts.ts `stuffs`): 0 is a surface of
// which nothing is known, and it is drawn as it always was. Both are centred on 1, so the colour
// of a wall or a roof, averaged over it, is the colour that was read (tests/surface.test.ts
// holds the figures below to that).
//
// Beyond that the shader reads the face itself: its normal says level, pitched or upright.
// Windows are marked by one more byte a corner (`glow`): 0 for anything that is not glass, else a
// number fixed for that pane, which also decides the order in which windows light after dark.
import * as T from 'three'
import { stuffs, type Finish } from './street/parts'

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
/**
 * What weather leaves on a surface of the present day: soft stains a few metres across, plus or minus half of each. The
 * photographs from the air show it on every roof, road and drive, two to twelve levels of 255 from one place to the
 * next, and without it a surface looks cut out of paper. Where each stain lies is by chance: none is surveyed.
 */
export const worn = {
  /** Down the fall of a pitched roof: narrow streaks, and long blotches. */
  streaks: 0.09,
  blotches: 0.16,
  /** Where water stands on a flat one. */
  ponds: 0.12,
  /**
   * The speckle of a shingle roof: no two tabs are one tone. It is a tab's width across and crisp. Soft stains of the same
   * strength were tried and look like camouflage: on the photograph the roofs are even, and it is the speckle that is seen.
   */
  speckle: 0.34,
  /** The trowel's mottle on a wall, and how much lighter a wall is at its head, out in the sky's light, than at its foot. */
  trowel: 0.11,
  rise: 0.06,
  /** On whatever is laid on the ground and is not in `loose`. */
  laid: 0.1,
}
/** How far up a pitched roof one course runs, in metres. */
export const courseRun = 0.42
/** The level of the ground the buildings stand on, in scene metres (surround.ts stands them at 0.5). */
export const groundLevel = 0.5

/** How the pieces of a covering lie: metres, and shares of the surface's own tone. */
export type Laid = {
  /** The width of a piece, and the part of its length that shows: down a roof, up a wall, or north on the ground. */
  piece: [wide: number, high: number]
  /** How far each row is moved along from the one before, in pieces; past 1 it is moved by chance. */
  stagger: number
  /** How strongly each piece is rounded across, light on its crown and dark in the gutter between. */
  round?: number
  /** How much darker a row is at its foot than at its head. */
  lap?: number
  /** The dark line under each row, and beside each piece: how dark, and how wide in metres. */
  row?: [dark: number, wide: number]
  side?: [dark: number, wide: number]
  /** How far apart the tones of two pieces may be. */
  vary: number
}
/** The coverings that are laid in pieces. Sizes are those of the ordinary product: none is measured on the roof it is drawn on. */
export const laid: Partial<Record<Finish, Laid>> = {
  'barrel-tile': { piece: [0.3, 0.38], stagger: 0, round: 0.62, lap: 0.24, row: [0.36, 0.05], vary: 0.42 },
  'flat-tile': { piece: [0.33, 0.36], stagger: 0.5, lap: 0.1, row: [0.34, 0.04], side: [0.22, 0.018], vary: 0.13 },
  shingle: { piece: [0.31, 0.145], stagger: 2, lap: 0.06, row: [0.2, 0.018], side: [0.1, 0.012], vary: 0.17 },
  slate: { piece: [0.28, 0.2], stagger: 0.5, lap: 0.08, row: [0.26, 0.018], side: [0.2, 0.012], vary: 0.26 },
  'metal-seam': { piece: [0.45, 400], stagger: 0, side: [0.3, 0.045], vary: 0.035 },
  membrane: { piece: [3.05, 9], stagger: 0.5, row: [0.07, 0.07], side: [0.07, 0.07], vary: 0.02 },
  siding: { piece: [3.6, 0.17], stagger: 2, lap: 0.1, row: [0.24, 0.016], vary: 0.03 },
  block: { piece: [0.4, 0.2], stagger: 0.5, row: [0.13, 0.012], side: [0.13, 0.012], vary: 0.05 },
  stone: { piece: [0.46, 0.24], stagger: 2, row: [0.2, 0.02], side: [0.2, 0.02], vary: 0.2 },
  paver: { piece: [0.24, 0.12], stagger: 0.5, row: [0.24, 0.01], side: [0.24, 0.01], vary: 0.22 },
  wood: { piece: [0.14, 400], stagger: 0, side: [0.4, 0.012], vary: 0.16 },
}
/** What the present day lays another way. On the photograph of 2023 a roof of barrel tile is ribs of light and dark down its slope, and its tiles are all but
    one color. Ours was a patchwork: on the open slopes of three roofs the color spread half as far again as it does there, which read as pale spots on orange.
    Then its ribs were laid too strong, and from above a roof looked like corduroy. The rolls of 577 slopes were measured on the photograph: one every 30 cm, light
    and dark by 8 parts in a hundred to either side on half of them and by 13 on one in four. Its pixels are a quarter of a roll wide and blur them, so ours
    swing by 13. The mean of 245 tile roofs was right within one part in a hundred and stays. Earlier years keep `laid`. */
export const laidToday: Partial<Record<Finish, Partial<Laid>>> = {
  'barrel-tile': { round: 0.56, lap: 0.1, row: [0.16, 0.05], vary: 0.11 },
}
/** The share of a piece that a pixel covers when the piece is gone from the picture. The rolls of a tile roof are all it has to show, and close to two pixels
    wide they beat with the pixels: broad stripes across the roof, and teeth along its eave. Today they are gone a little sooner. */
export const rollsGone = { then: 0.7, today: 0.55 }
/** How much warmer the crown of a rounded tile is than the gutter beside it, and one tile than the next: in earlier years, and today. */
export const fired: Record<'then' | 'today', [crown: number, tile: number]> = { then: [0.5, 1], today: [0.22, 0.24] }
/** What the dark lines take from a covering on average: given back, so that its colour stays the one it was given. */
export const linesOf = ({ piece, row, side }: Laid): [row: number, side: number] => [row ? (row[0] * row[1]) / 2 / piece[1] : 0, side ? (side[0] * side[1]) / 2 / piece[0] : 0]

/** The mottle of ground that has no pieces: how far the grain moves it, and the broad patches, plus or minus half of each. */
export const loose: Partial<Record<Finish, { grain: number; patches: number; /** How much of the broad patches turns the colour drier. */ dry?: number; /** How far weather has stained it (`worn`). */ worn: number }>> = {
  grass: { grain: 0.2, patches: 0.22, dry: 0.16, worn: 0.14 },
  // By 270 lots, drives and streets on the photograph of 2023: over five meters even the quarter that is most even spreads by 3 to 4 parts in a hundred.
  asphalt: { grain: 0.1, patches: 0.12, worn: 0.32 },
  concrete: { grain: 0.06, patches: 0.1, worn: 0.36 },
  gravel: { grain: 0.34, patches: 0.06, worn: 0.1 },
  sand: { grain: 0.12, patches: 0.1, worn: 0.14 },
  pool: { grain: 0, patches: 0, worn: 0 },
}

/** How much of the sky the water of a pool mirrors straight up. Much more, and no pool can be as dark as the photographs show some to be. */
export const sheenOfWater = 0.06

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
 * streaks that run along the tile's second axis, and alpha the stains of weather, in three sizes. Each channel is stretched to fill 0 to 255 and
 * shifted so that its mean is the middle, which is what keeps a surface's average colour its own.
 */
export function grainBytes() {
  const channels = [0, 1, 2, 3].map(() => new Float32Array(size * size))
  const [fine32, fine8, broad4, broad9, streak24, streak12, streak3, stain10, stain22, stain48] = [smooth(32, 2), smooth(8, 3), smooth(4, 4), smooth(9, 5), smooth(24, 6), smooth(12, 7), smooth(3, 8), smooth(10, 10), smooth(22, 11), smooth(48, 12)]
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const u = i / size,
        v = j / size,
        at = j * size + i
      channels[0][at] = 0.55 * scramble(i, j, 1) + 0.3 * fine32(u, v) + 0.15 * fine8(u, v)
      channels[1][at] = 0.6 * broad4(u, v) + 0.4 * broad9(u, v)
      channels[2][at] = 0.7 * streak24(u, 0.5) + 0.3 * streak12(u, v) * streak3(u, v) * 2
      channels[3][at] = 0.5 * stain10(u, v) + 0.3 * stain22(u, v) + 0.2 * stain48(u, v)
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
  /** How many looks at the shadow map a pixel takes: five for a soft edge, one on a slow machine, none once the sun is down. */
  atlasShade: { value: 5 },
  /** 1 in the present day, when walls of a known make are drawn as they are now; 0 in every earlier year. */
  atlasToday: { value: 0 },
}
/** The one picture of grain, made when it is first wanted: fine in its red, soft spots in its green, streaks in its blue and stains in its alpha. */
export function grainTexture() {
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

/** The sky in a flat bright surface: how much of it is mirrored toward the eye. */
const mirrorGLSL = /* glsl */ `
float atlasMirror(vec3 facing, vec3 toEye, float plain, float glancing) {
  vec3 back = reflect(-toEye, facing);
  float skyward = smoothstep(-0.15, 0.45, (vec4(back, 0.0) * viewMatrix).y);
  return (plain + glancing * pow(1.0 - max(dot(toEye, facing), 0.0), 3.0)) * skyward;
}`
const fixed = (n: number) => (Number.isInteger(n) ? n.toFixed(1) : String(+n.toFixed(5)))
const numberOf = (made: string) => stuffs.indexOf(made as Finish)
/** How much of the sky a flat bright surface mirrors straight up. */
const sheens = { glass: 0.2, metal: 0.13, tile: 0.045 }
const sheenGLSL = (made: string) =>
  `${made} == ${stuffs.indexOf('metal-seam')} ? ${fixed(sheens.metal)} : ${made} == ${stuffs.indexOf('pool')} ? ${fixed(sheenOfWater)} : ${made} == ${stuffs.indexOf('slate')} || ${made} == ${stuffs.indexOf('flat-tile')} ? ${fixed(sheens.tile)} : 0.0`
/** The rows of a roof laid in pieces, for a machine too slow for the pieces: how dark a row is at its foot, and how round its tiles are. */
const rowsGLSL = (['barrel-tile', 'flat-tile', 'shingle', 'slate'] as const)
  .map((made) => {
    const { piece, round = 0, lap = 0, row = [0, 0] }: Laid = { ...laid[made]!, ...laidToday[made] }
    // The line under a row and the shade up to it, as one slope of the same depth.
    return `if (made == ${numberOf(made)}) atlasRows = vec4(lies / vec2(${piece.map(fixed).join(', ')}), ${fixed(lap + row[0] * 0.5)}, ${fixed(round * 0.5)});`
  })
  .join('\n        else ')
const vertexHead = /* glsl */ `
#ifdef ATLAS_GRAIN
varying vec3 atlasWorld;
varying vec3 atlasNormal;
attribute float stuff;
varying float atlasStuff;
#endif
#ifdef ATLAS_LIT
attribute vec3 bay;
varying vec3 atlasBay;
#ifndef ATLAS_GRAIN
attribute float stuff;
uniform float atlasToday;
varying float atlasSheen;
varying vec4 atlasRows;
${mirrorGLSL}
#endif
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
    atlasStuff = stuff;
  }
  #endif
  #ifdef ATLAS_LIT
    atlasBay = bay;
    #ifndef ATLAS_GRAIN
    // Without the grain the colors stay those of the picture with it: the sky in a pane, a metal roof and a slate is worked
    // out at the corners of a face, and a tiled roof keeps its rows and nothing finer. For the present day only.
    atlasSheen = 0.0;
    atlasRows = vec4(0.0);
    if (atlasToday > 0.5) {
      int made = int(stuff + 0.5);
      float sheen = glow > 0.002 ? ${sheens.glass} : ${sheenGLSL('made')};
      if (sheen > 0.0) {
        vec3 toEye = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(-mvPosition.xyz);
        vec3 looks = normalize(transformedNormal);
        // One more than what it mirrors: a pane that mirrors no sky still mirrors the yard.
        atlasSheen = 1.0 + atlasMirror(dot(looks, toEye) < 0.0 ? -looks : looks, toEye, sheen, sheen * 3.0);
      }
      vec3 up = normalize(mat3(modelMatrix) * objectNormal);
      float level = abs(up.y);
      if (made > 1 && level >= 0.2 && level < 0.985) {
        vec2 fall = normalize(up.xz), at = (modelMatrix * vec4(transformed, 1.0)).xz;
        vec2 lies = vec2(dot(at, vec2(-fall.y, fall.x)), -dot(at, fall) / max(level, 0.3));
        ${rowsGLSL}
      }
    }
    #endif
  #endif
  #if defined(ATLAS_GLASS) || defined(ATLAS_LIT)
    atlasPane = glow;
  #endif
`
/** One branch of the shader a covering: its figures from `laid`, written out as constants. */
const branch = (made: string, l: Laid, when = '') => {
  const { piece, stagger, round = 0, lap = 0, row = [0, 0.01], side = [0, 0.01], vary } = l
  return `if (${when}made == ${numberOf(made)}) { pieces = vec4(${[...piece, stagger, round].map(fixed).join(', ')}); lines = vec4(${[...row, ...side].map(fixed).join(', ')}); moves = vec4(${[lap, vary, ...linesOf(l)].map(fixed).join(', ')}); }`
}
const laidOf = (which: Finish[]) =>
  Object.entries(laid)
    .filter(([made]) => which.includes(made as Finish))
    .flatMap(([made, l]) => {
      const today = laidToday[made as Finish]
      return [...(today ? [branch(made, { ...l, ...today }, 'atlasToday > 0.5 && ')] : []), branch(made, l)]
    })
    .join('\n  else ')
const laidGLSL = laidOf([...stuffs])
/** The coverings that lie on the ground: the shader of a material that is only that (`flat`) knows no others, and neither walls, windows nor water. */
export const underfoot: Finish[] = ['paver', 'wood', 'grass', 'asphalt', 'concrete', 'gravel', 'sand']
const flatGLSL = laidOf(underfoot)
const looseGLSL = Object.entries(loose)
  .map(([made, l]) => `if (made == ${numberOf(made)}) loose = vec4(${[l.grain, l.patches, l.dry ?? 0, l.worn].map(fixed).join(', ')});`)
  .join('\n        ')
const fragmentHead = /* glsl */ `
#ifdef ATLAS_GRAIN
varying vec3 atlasWorld;
varying vec3 atlasNormal;
varying float atlasStuff;
uniform sampler2D atlasGrain;
uniform float atlasGround;
uniform float atlasToday;
float atlasHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
// A covering laid in pieces: how much it moves the tone at a place, in metres along a row and up the rows.
// foot is the size of a pixel there. What is smaller than a pixel or so fades out, so nothing shimmers.
// How far a rounded tile is warmer than its roof: the weathered crowns are orange, the channels brown, and no two tiles were fired alike.
float atlasWarm = 0.0;
float atlasLaid(vec2 at, vec2 foot, vec2 piece, float stagger, float round, float lap, vec4 lines, float vary, vec2 lost) {
  vec2 cell = at / piece;
  vec2 soft = foot / piece;
  vec2 seen = 1.0 - smoothstep(0.25, round > 0.0 && atlasToday > 0.5 ? ${fixed(rollsGone.today)} : ${fixed(rollsGone.then)}, soft);
  float wave = round > 0.0 ? -cos(cell.x * 6.2831853) : 0.0;
  // The foot of a row of rounded tile is scalloped.
  cell.y += wave * 0.07;
  float row = floor(cell.y);
  cell.x += stagger > 1.0 ? atlasHash(vec2(row, 7.0)) : stagger * mod(row, 2.0);
  vec2 within = fract(cell);
  // A line is dark at the edge and gone at its width; thinner than a pixel, it is spread over one.
  vec2 wide = lines.yw / piece.yx;
  vec2 spread = max(wide, soft.yx * 1.5);
  vec2 line = lines.xz * (wide / spread) * max(1.0 - within.yx / spread, 0.0) - lost;
  if (round > 0.0) {
    vec2 heat = atlasToday > 0.5 ? vec2(${fired.today.map(fixed).join(', ')}) : vec2(${fired.then.map(fixed).join(', ')});
    atlasWarm = wave * heat.x * seen.x + (atlasHash(vec2(row, floor(cell.x) + 41.0)) - 0.5) * heat.y * min(seen.x, seen.y);
  }
  return (atlasHash(vec2(floor(cell.x), row)) - 0.5) * vary * min(seen.x, seen.y)
    + (within.y - 0.5) * lap * seen.y + wave * 0.5 * round * seen.x
    - line.x * seen.y - line.y * seen.x;
}
float atlasCovering(int made, vec2 at, vec2 foot) {
  // Nothing of a covering is left once its largest pieces are finer than a pixel.
  if (min(foot.x, foot.y) > 2.2) return 0.0;
  vec4 pieces = vec4(0.0), lines = vec4(0.0), moves = vec4(0.0);
  #ifdef ATLAS_FLAT
  ${flatGLSL}
  #else
  ${laidGLSL}
  #endif
  if (pieces.x == 0.0) return 0.0;
  return atlasLaid(at, foot, pieces.xy, pieces.z, pieces.w, moves.x, lines, moves.y, moves.zw);
}
#endif
#ifdef ATLAS_LIT
varying vec3 atlasBay;
uniform float atlasHomes;
#ifndef ATLAS_GRAIN
varying float atlasSheen;
varying vec4 atlasRows;
#endif
#endif
#if defined(ATLAS_GLASS) || defined(ATLAS_LIT)
varying float atlasPane;
uniform vec3 atlasSky;
uniform float atlasLit;
uniform float atlasGlow;
#ifndef ATLAS_GRAIN
uniform float atlasToday;
#endif
${mirrorGLSL}
// The light in a room by its window's own number. No two lamps are alike: most rooms are warm, some amber behind a shade,
// some white, and a few have only a screen on. An earlier year keeps the one color it has always had.
vec3 atlasRoom(float seed) {
  if (atlasToday < 0.5) return vec3(1.0, 0.74, 0.42) * (0.55 + 0.6 * fract(seed * 7.31));
  float kind = fract(seed * 53.17), full = 0.42 + 0.7 * fract(seed * 7.31);
  if (kind > 0.95) return vec3(0.34, 0.48, 0.78) * full * 0.7;
  return mix(vec3(1.0, 0.56, 0.24), vec3(1.0, 0.86, 0.64), smoothstep(0.05, 0.95, kind)) * full;
}
#endif
`
const fragmentBody = /* glsl */ `
  {
    #if defined(ATLAS_GRAIN) && defined(ATLAS_FLAT)
    {
      // The branch below for level ground, and nothing else: the ground fills half of a close view, and where the picture
      // is drawn by the processor every branch is worked out for every pixel, whether it is taken or not.
      vec2 at = atlasWorld.xz;
      vec2 foot = fwidth(at);
      vec3 fine = foot.x + foot.y < 0.3 ? texture2D(atlasGrain, at * 0.43).rgb : vec3(0.5);
      vec2 far = texture2D(atlasGrain, at * 0.019).ga - 0.5;
      vec2 close = texture2D(atlasGrain, at.yx * 0.083).ga - 0.5;
      float broad = far.x, near = close.x;
      int made = int(atlasStuff + 0.5);
      vec4 loose = vec4(0.0, 0.0, 0.0, ${fixed(worn.laid)});
      ${looseGLSL}
      float patches = broad * 0.6 + near * 0.4;
      float tone = 1.0 + (fine.r - 0.5) * (${strength.grain.toFixed(3)} + loose.x) + broad * ${strength.patches.toFixed(3)} + patches * loose.y + (far.y * 0.65 + close.y * 0.35) * loose.w;
      diffuseColor.rgb *= 1.0 + vec3(0.5, 0.0, -1.0) * (patches * loose.z);
      if (made > 1 && loose.y == 0.0) tone += atlasCovering(made, at, foot);
      diffuseColor.rgb *= tone;
    }
    #elif defined(ATLAS_GRAIN)
    {
      vec3 atlasN = normalize(atlasNormal);
      float atlasLevel = abs(atlasN.y);
      // A wall is read along itself and up; anything else from above.
      bool upright = atlasLevel < 0.2;
      float along = dot(atlasWorld.xz, vec2(-atlasN.z, atlasN.x));
      vec2 fineAt = upright ? vec2(along, atlasWorld.y) : atlasWorld.xz;
      vec2 broadAt = upright ? vec2(along * 0.55, atlasWorld.y * 0.045) : atlasWorld.xz * 0.019;
      int made = int(atlasStuff + 0.5);
      bool now = atlasToday > 0.5;
      // Down the fall of a pitched roof, in metres of its slope.
      bool pitched = !upright && atlasLevel < 0.985;
      vec2 fall = pitched ? normalize(atlasN.xz) : vec2(1.0, 0.0);
      float run = dot(atlasWorld.xz, fall) / max(atlasLevel, 0.3), across = dot(atlasWorld.xz, vec2(-fall.y, fall.x));
      vec4 fine = vec4(0.5);
      // The grain of today's shingle is read at the size of a tab, 12 cm to a texel.
      bool tabs = now && pitched && (made == 0 || made == ${numberOf('shingle')});
      if (fwidth(fineAt.x) + fwidth(fineAt.y) < (tabs ? 0.55 : 0.3)) fine = texture2D(atlasGrain, tabs ? vec2(across, run) * 0.065 : fineAt * 0.43);
      // Today's stucco is trowelled: a soft mottle with no up or down to it, where an older wall is streaked by rain.
      // Today's roof is streaked the way the water runs.
      if (now) broadAt = upright ? (made > 0 ? fineAt * 0.061 : broadAt) : pitched ? vec2(across * 0.055, run * 0.017) : broadAt;
      vec4 broad = texture2D(atlasGrain, broadAt);
      float tone = 1.0 + (fine.r - 0.5) * ${strength.grain.toFixed(3)};
      // Where a covering lies: along a wall and up it, down the fall of a roof, or north on the ground.
      vec2 lies = fineAt;
      bool pieced = made > 1;
      if (upright) {
        if (now && made > 0) tone += (broad.g * 0.5 + broad.a * 0.5 - 0.5) * ${fixed(worn.trowel)} + (clamp((atlasWorld.y - atlasGround) / 7.0, 0.0, 1.0) - 0.5) * ${fixed(worn.rise)};
        else tone += (broad.b - 0.5) * ${strength.streaks.toFixed(3)};
        float low = 1.0 - smoothstep(0.0, ${strength.footHeight.toFixed(2)}, atlasWorld.y - atlasGround);
        tone *= 1.0 - ${strength.foot.toFixed(3)} * low * low;
      } else {
        if (!now) tone += (broad.g - 0.5) * ${strength.patches.toFixed(3)};
        else if (pitched) tone += (broad.b - 0.5) * ${fixed(worn.streaks)} + (broad.a - 0.5) * ${fixed(worn.blotches)};
        else tone += (broad.a - 0.5) * ${fixed(worn.ponds)};
        if (tabs) tone += (fine.r - 0.5) * ${fixed(worn.speckle)};
        if (pitched) {
          if (made > 1) lies = vec2(across, -run);
          else {
            // Nothing is known of its covering: courses, each a little lighter at its head than its foot.
            run /= ${courseRun.toFixed(2)};
            float fade = 1.0 - smoothstep(0.3, 0.8, fwidth(run));
            tone += (0.5 - fract(run)) * ${strength.course.toFixed(3)} * fade;
          }
        } else if (made == ${stuffs.indexOf('pool')}) {
          pieced = false;
          // The light on the floor of a pool.
          float a = texture2D(atlasGrain, atlasWorld.xz * 0.21).g, b = texture2D(atlasGrain, atlasWorld.zx * 0.17 + 0.37).g;
          float web = 1.0 - min(abs(a - b) * 4.0, 1.0);
          tone += now ? web * web * web * 0.09 - 0.03 : web * web * web * 0.3 - 0.1;
        } else if (made > 1) {
          vec4 loose = vec4(0.0);
          ${looseGLSL}
          if (loose.y > 0.0) {
            pieced = false;
            float near = texture2D(atlasGrain, atlasWorld.zx * 0.083).g - 0.5;
            float patches = (broad.g - 0.5) * 0.6 + near * 0.4;
            tone += (fine.r - 0.5) * loose.x + patches * loose.y;
            diffuseColor.rgb *= 1.0 + vec3(0.5, 0.0, -1.0) * (patches * loose.z);
          }
        }
      }
      if (pieced) tone += atlasCovering(made, lies, fwidth(lies));
      // Only clay is fired: a white, gray or black tile is painted or concrete, and on it the same shift read as specks of blue and orange.
      vec3 bare = diffuseColor.rgb;
      float most = max(bare.r, max(bare.g, bare.b));
      if (atlasToday > 0.5) atlasWarm *= smoothstep(0.1, 0.4, (most - min(bare.r, min(bare.g, bare.b))) / max(most, 0.001));
      diffuseColor.rgb *= tone * (1.0 + vec3(0.18, 0.0, -0.22) * atlasWarm);
    }
    #endif
    #if defined(ATLAS_LIT) && !defined(ATLAS_GRAIN)
    {
      if (atlasRows.z > 0.0) {
        vec2 seen = 1.0 - smoothstep(0.25, atlasRows.w > 0.0 ? ${fixed(rollsGone.today)} : ${fixed(rollsGone.then)}, fwidth(atlasRows.xy));
        diffuseColor.rgb *= 1.0 + (fract(atlasRows.y) - 0.5) * atlasRows.z * seen.y - cos(atlasRows.x * 6.2831853) * atlasRows.w * seen.x;
      }
      if (atlasSheen > 0.5) {
        float mirror = max(atlasSheen - 1.0, 0.0);
        vec3 seen = atlasSky * mirror;
        if (atlasPane > 0.002) {
          float yard = min(1.0, diffuseColor.g * 32.0);
          diffuseColor.rgb *= 0.86 + 0.28 * atlasPane;
          seen += atlasSky * vec3(0.52, 0.56, 0.5) * max(0.0, 0.2 + 0.07 * atlasPane - mirror) * yard;
        }
        diffuseColor.rgb *= 1.0 - mirror;
        totalEmissiveRadiance += seen * (1.0 - atlasGlow * 0.85);
      }
    }
    #endif
    #if defined(ATLAS_LIT) && defined(ATLAS_GRAIN)
    {
      // What shines among the walls and roofs: a window's glass, seamed metal, slate and glazed tile, and water.
      int bright = int(atlasStuff + 0.5);
      float sheen = atlasPane > 0.002 ? ${sheens.glass} : ${sheenGLSL('bright')};
      if (sheen > 0.0) {
        float mirror = atlasMirror(normal, isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition), sheen, sheen * 3.0);
        vec3 seen = atlasSky * mirror;
        if (atlasPane > 0.002) {
          // Looked down on, a window mirrors the lit yard before it and not the sky. A pane painted darker
          // than any ordinary glass (villa-de-leon.ts) stands deep in its wall and shows less of it.
          float yard = min(1.0, diffuseColor.g * 32.0);
          diffuseColor.rgb *= 0.86 + 0.28 * atlasPane;
          seen += atlasSky * vec3(0.52, 0.56, 0.5) * max(0.0, 0.2 + 0.07 * atlasPane - mirror) * yard;
        }
        diffuseColor.rgb *= 1.0 - mirror;
        totalEmissiveRadiance += seen * (1.0 - atlasGlow * 0.85);
      }
    }
    #endif
    #ifdef ATLAS_LIT
    // After dark only. By day nothing here is read, and the wall is the wall it was.
    if (atlasGlow > 0.0) {
      if (atlasPane > 0.002) {
        // A modelled pane drawn with the walls (the island's larger blocks): lit whole, or not.
        totalEmissiveRadiance += atlasRoom(atlasPane) * step(atlasPane, atlasLit) * atlasGlow;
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
        totalEmissiveRadiance += (atlasToday > 0.5 ? mix(atlasRoom(chance), vec3(0.72, 0.52, 0.31), far) : vec3(1.0, 0.74, 0.42) * (0.5 + 0.5 * fract(chance * 7.31))) * lamp * atlasGlow;
      }
    }
    #endif
    #ifdef ATLAS_GLASS
    if (atlasPane > 0.002) {
      // Glass: a dim interior, the sky mirrored where the eye glances off the pane, and a lamp behind it after dark.
      vec3 eye = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition);
      float mirror = atlasMirror(normal, eye, 0.16, 0.62);
      diffuseColor.rgb *= (0.86 + 0.28 * atlasPane) * (1.0 - mirror);
      totalEmissiveRadiance += atlasSky * mirror * (1.0 - atlasGlow * 0.85);
      float lamp = step(atlasPane, atlasLit) * atlasGlow;
      totalEmissiveRadiance += atlasRoom(atlasPane) * lamp;
    }
    #endif
  }
`
/**
 * The renderer's own reading of a shadow is five looks at the map for every pixel, a fifth of a picture's cost on a machine
 * with no graphics card, and it is taken at night too. This is the same with as many looks as `shared.atlasShade` says.
 */
const shadeGLSL =
  'uniform int atlasShade;\n' +
  T.ShaderChunk.shadowmap_pars_fragment
    .replaceAll('if ( frustumTest ) {', 'if ( frustumTest && atlasShade > 0 ) {')
    .replace('if ( frustumTest && atlasShade > 0 ) {', 'if ( frustumTest && atlasShade == 1 ) shadow = texture( shadowMap, shadowCoord.xyz );\n\t\t\telse if ( frustumTest && atlasShade > 1 ) {')
/**
 * The same for what lies on today's ground, which is most of a picture: four looks at the corners of a square set askew, and not five
 * in a ring that is turned by chance at each pixel. The edge of a shadow is as soft, has no grain in it, and costs half as much.
 */
const levelGLSL = shadeGLSL.replace(
  /float phi = interleavedGradientNoise[\s\S]*?\) \* 0\.2;/,
  `vec2 skew = radius * vec2( 0.68, 0.28 );
\t\t\t\tshadow = (
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + skew, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy - skew, shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vec2( -skew.y, skew.x ), shadowCoord.z ) ) +
\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vec2( skew.y, -skew.x ), shadowCoord.z ) )
\t\t\t\t) * 0.25;`,
)
/** Has a lit material's shader read its shadows so: `level` for what lies on the ground and is drawn for no year but this one. */
export function shadowed(shader: T.WebGLProgramParametersWithUniforms, level = false) {
  shader.uniforms.atlasShade = shared.atlasShade
  shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmap_pars_fragment>', level ? levelGLSL : shadeGLSL)
}
type Surfaced = T.MeshLambertMaterial | T.MeshPhongMaterial
const patched = new Set<Surfaced>()
let grainy = true
// True while every patched material is drawn by the renderer's own shader, as if it were not patched.
let bare = false

/** Sets a patched material's shader to what the grain and `bare` ask for now. */
function dress(material: Surfaced) {
  const { atlasGrain: grain, atlasGlass: glass, atlasFlat: flat, atlasKept: kept } = material.userData as { atlasGrain: boolean; atlasGlass: boolean; atlasFlat: boolean; atlasKept: boolean }
  const own = material as Partial<Pick<Surfaced, 'onBeforeCompile' | 'customProgramCacheKey'>>
  material.defines = {}
  if (bare) {
    // The material's own hooks go, and the renderer's stand: it is then one program with every unpatched material like it.
    delete own.onBeforeCompile
    delete own.customProgramCacheKey
  } else {
    if (grain && (grainy || kept)) material.defines.ATLAS_GRAIN = ''
    // A wall keeps its lit windows on a machine too slow for the grain: they cost less than it does.
    if (grain && !flat) material.defines.ATLAS_LIT = ''
    if (flat) material.defines.ATLAS_FLAT = ''
    if (glass) material.defines.ATLAS_GLASS = ''
    material.onBeforeCompile = (shader) => {
      shader.uniforms.atlasGrain = shared.atlasGrain
      shader.uniforms.atlasSky = shared.atlasSky
      shader.uniforms.atlasLit = shared.atlasLit
      shader.uniforms.atlasGlow = shared.atlasGlow
      shader.uniforms.atlasHomes = shared.atlasHomes
      shader.uniforms.atlasGround = shared.atlasGround
      shader.uniforms.atlasToday = shared.atlasToday
      shadowed(shader, flat)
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
 * A single sheet that is seen through: a shadow on the ground, lettering, a fence, a screen. A material seen from both sides is
 * otherwise drawn twice, the backs and then the fronts, each with a shader of its own, and a sheet shows only one of the two.
 */
export const sheer = { side: T.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true } as const
/**
 * Gives a lit material the atlas's surfaces. Returns the same material. `grain` false leaves
 * out the grain for good, for things too small or too soft to show it. `glass` is for the one
 * material that windows are drawn with: its geometry carries a pane number at each corner.
 * `flat` is for what only ever lies level on the ground (yards.ts): the same picture for much less work.
 * `kept` is for water, whose tone counts on the sky in it: it keeps its finish on a slow machine too, where there is little of it to draw.
 */
export function surfaced<M extends Surfaced>(material: M, { grain = true, glass = false, flat = false, kept = false } = {}): M {
  material.userData.atlasGrain = grain
  material.userData.atlasFlat = flat
  material.userData.atlasGlass = glass
  material.userData.atlasKept = kept
  patched.add(material)
  material.addEventListener('dispose', () => patched.delete(material))
  dress(material)
  return material
}
/** The share of a pixel that each of the level sheets is set back by (`setBack`), the lowest of them the most. */
export const behind = { land: 0.25, lawn: 0.19, worn: 0.13, field: 0.07 }
/**
 * How far back a level sheet is set that lies a finger under other level things: in parts of a pixel, counted along the slope the view
 * sees it at. `sharp` is how many pixels a meter has across the view, and `level` the cosine of its tilt. A card moves the corners of a
 * triangle onto a grid of parts of a pixel and not the depth with them, so a wide triangle seen aslant lies that much too near or too
 * far, and the lower of two lawns a centimeter apart came through the upper one in combs of thin lines that jumped with every move of
 * the map. The land, the lowest of them, is never set back by more than a quarter of what it stands above the water, which would come
 * through in its turn, and the others by their share of that.
 */
export function setBack(parts: number, sharp: number, level: number) {
  const lean = Math.sqrt(Math.max(0, 1 - level * level)) / Math.max(level, 0.01)
  return lean > 0.001 ? parts * Math.min(1, (0.35 * level * sharp) / (lean * behind.land)) : 0
}
/** Sets a material back so in the view of the map. A walker on the street sees the ground from another height, and too close for it. */
export function laidUnder(material: T.Material, parts: number) {
  material.onBeforeRender = (renderer, _scene, camera) => {
    const flat = camera as T.OrthographicCamera
    material.polygonOffset = !!flat.isOrthographicCamera
    material.polygonOffsetUnits = 0
    if (material.polygonOffset) material.polygonOffsetFactor = setBack(parts, (renderer.domElement.height * flat.zoom) / (flat.top - flat.bottom), Math.abs(flat.matrixWorldInverse.elements[6]))
  }
}
/** Whether the year drawn is the present one. */
export function nowadays(on: boolean) {
  shared.atlasToday.value = on ? 1 : 0
}
/** Whether the ground and the walls are drawn with their grain. */
export const graining = () => grainy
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
/**
 * Lets go of the grain's texture on the card, which is sent again when a surface is next drawn, and leaves everything as
 * it is before any scene has begun. The storm replay is drawn with the same materials and sets none of this: left after
 * dark, the map would hand it the lit windows of its evening.
 */
export function disposeSurfaces() {
  shared.atlasGrain.value?.dispose()
  shared.atlasShade.value = 5
  shared.atlasLit.value = shared.atlasGlow.value = shared.atlasHomes.value = shared.atlasToday.value = 0
  shared.atlasSky.value.setRGB(0.62, 0.78, 0.88)
  bared(false)
  grained(true)
}
/** The pane number for a window: 1 to 255 as a byte, fixed by the part and the face. Never 0, which means not glass. */
export const paneOf = (part: number, face: number) => 1 + Math.floor(scramble(part, face, 9) * 254.999)
