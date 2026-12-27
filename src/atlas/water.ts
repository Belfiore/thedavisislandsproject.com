// The bay. A lit, moving surface: ripples at four scales drift across it, the sun glints off the
// wavelets that face it, and the colour runs from pale turquoise against the seawalls and in the
// canals and basins to a deeper blue out in Hillsborough Bay.
//
// The depth is not surveyed. It is read from the map alone: the farther a point of water lies
// from the nearest shore, the deeper it is drawn. That makes the canals and the yacht basins
// shallow and the open bay deep, which is how they look from the air, and claims nothing more.
import * as T from 'three'

export type XY = [number, number]
/** The level of the water in scene metres. The ground is at 0.5, so a seawall shows 1.4 m of its face. */
export const waterLevel = -0.9
/** Water this far from any shore, in metres, is drawn as the open bay. */
export const reach = 520
/** The side of one cell of the shore field, in metres. */
export const cell = 6
/** How far from the shore line, in meters, an exact field knows the way to it. Two cells and a half, so that a place on the line lies well within. */
export const brink = 15

/** How far each cell of a grid lies from the nearest marked cell, in cells (Felzenszwalb and Huttenlocher). */
function distances(marked: Uint8Array, width: number, height: number) {
  const far = 1e12
  const grid = new Float64Array(width * height)
  for (let i = 0; i < grid.length; i++) grid[i] = marked[i] ? 0 : far
  const n = Math.max(width, height)
  const f = new Float64Array(n),
    d = new Float64Array(n),
    v = new Int32Array(n),
    z = new Float64Array(n + 1)
  const pass = (count: number) => {
    let k = 0
    v[0] = 0
    z[0] = -far
    z[1] = far
    for (let q = 1; q < count; q++) {
      let s = 0
      do {
        const p = v[k]
        s = (f[q] + q * q - (f[p] + p * p)) / (2 * q - 2 * p)
      } while (s <= z[k] && --k >= 0)
      k++
      v[k] = q
      z[k] = s
      z[k + 1] = far
    }
    k = 0
    for (let q = 0; q < count; q++) {
      while (z[k + 1] < q) k++
      const p = v[k]
      d[q] = (q - p) * (q - p) + f[p]
    }
  }
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) f[y] = grid[y * width + x]
    pass(height)
    for (let y = 0; y < height; y++) grid[y * width + x] = d[y]
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) f[x] = grid[y * width + x]
    pass(width)
    for (let x = 0; x < width; x++) grid[y * width + x] = Math.sqrt(d[x])
  }
  return grid
}

export type ShoreField = {
  width: number
  height: number
  /** The scene position of the grid's north-west corner. */
  west: number
  north: number
  /**
   * Two bytes a cell: how far out to sea, and how far inland, each as the square root of its share of `reach`. In an `exact`
   * field the second is how far out the shore line itself lies, to a few centimeters, within `brink` meters of it: 0 that far
   * inland, 255 that far out. Between the middles of two cells it changes evenly, so the edge of the water can be drawn as fine
   * as the line is, and not in steps of a cell.
   */
  data: Uint8Array
  /** Metres from a point of water to the nearest land. 0 on land, `reach` far out or off the grid. */
  toLand: (x: number, z: number) => number
  /** Metres from a point of land to the nearest water. 0 on water. */
  toWater: (x: number, z: number) => number
}
/**
 * The land drawn onto a grid, and for every cell its distance from the shore. `land` holds the
 * shore rings in scene metres, x east and z south. `within`, when given, keeps the grid to that
 * stretch of the scene, for land far larger than the water it is wanted for. Land beyond its
 * edges is not seen, so give it `reach` more on every side than the water asked about.
 */
export function shoreField(land: XY[][], size = cell, within?: { west: number; north: number; east: number; south: number }, exact = false): ShoreField {
  const xs = land.flatMap((ring) => ring.map((p) => p[0])),
    zs = land.flatMap((ring) => ring.map((p) => p[1]))
  const margin = reach + 6 * size
  const west = Math.max(Math.min(...xs) - margin, within?.west ?? -Infinity),
    north = Math.max(Math.min(...zs) - margin, within?.north ?? -Infinity)
  const width = Math.max(1, Math.ceil((Math.min(Math.max(...xs) + margin, within?.east ?? Infinity) - west) / size)),
    height = Math.max(1, Math.ceil((Math.min(Math.max(...zs) + margin, within?.south ?? Infinity) - north) / size))
  const dry = new Uint8Array(width * height)
  // Each row is filled between the pairs of shore edges it crosses. An edge is handed to the rows it spans, a few of a thousand.
  const crossed: number[][] = Array.from({ length: height }, () => [])
  for (const ring of land)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, az] = ring[i],
        [bx, bz] = ring[j]
      if (az === bz) continue
      const last = Math.min(height - 1, Math.ceil((Math.max(az, bz) - north) / size))
      for (let row = Math.max(0, Math.floor((Math.min(az, bz) - north) / size) - 1); row <= last; row++) {
        const z = north + (row + 0.5) * size
        if (az > z !== bz > z) crossed[row].push(ax + ((z - az) / (bz - az)) * (bx - ax))
      }
    }
  for (let row = 0; row < height; row++) {
    const hits = crossed[row]
    hits.sort((a, b) => a - b)
    for (let k = 0; k + 1 < hits.length; k += 2) {
      const from = Math.max(0, Math.ceil((hits[k] - west) / size - 0.5)),
        to = Math.min(width - 1, Math.floor((hits[k + 1] - west) / size - 0.5))
      for (let col = from; col <= to; col++) dry[row * width + col] = 1
    }
  }
  const wet = dry.map((v) => 1 - v)
  const sea = distances(dry, width, height),
    inland = distances(wet, width, height)
  const data = new Uint8Array(width * height * 2)
  const pack = (cells: number) => Math.round(255 * Math.sqrt(Math.min(1, (Math.max(0, cells - 0.5) * size) / reach)))
  for (let i = 0; i < width * height; i++) {
    data[i * 2] = pack(sea[i])
    data[i * 2 + 1] = pack(inland[i])
  }
  if (exact) {
    // Each stretch of the line tells the cells near it how far they lie from it, and each cell keeps the nearest.
    const near = new Float32Array(width * height).fill(brink)
    for (const ring of land)
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, az] = ring[j],
          [bx, bz] = ring[i]
        const dx = bx - ax,
          dz = bz - az
        const long = dx * dx + dz * dz
        const at = (v: number, from: number, most: number) => Math.min(most - 1, Math.max(0, Math.floor((v - from) / size)))
        for (let row = at(Math.min(az, bz) - brink, north, height); row <= at(Math.max(az, bz) + brink, north, height); row++)
          for (let col = at(Math.min(ax, bx) - brink, west, width); col <= at(Math.max(ax, bx) + brink, west, width); col++) {
            const x = west + (col + 0.5) * size - ax,
              z = north + (row + 0.5) * size - az
            const t = long ? Math.min(1, Math.max(0, (x * dx + z * dz) / long)) : 0
            const off = Math.hypot(x - dx * t, z - dz * t)
            if (off < near[row * width + col]) near[row * width + col] = off
          }
      }
    for (let i = 0; i < width * height; i++) data[i * 2 + 1] = Math.round(127.5 + (127.5 * near[i] * (dry[i] ? -1 : 1)) / brink)
  }
  const read = (grid: Float64Array, outside: number) => (x: number, z: number) => {
    const col = Math.floor((x - west) / size),
      row = Math.floor((z - north) / size)
    if (col < 0 || row < 0 || col >= width || row >= height) return outside
    return Math.min(reach, Math.max(0, grid[row * width + col] - 0.5) * size)
  }
  return { width, height, west, north, data, toLand: read(sea, reach), toWater: read(inland, 0) }
}

/** The side of the ripple tile in texels. It repeats without a seam. */
export const tile = 256
/**
 * A square of ripples that repeats in both directions: the slope of the surface east and south
 * in the first two bytes, and its height in the third. Built from waves whose lengths divide the
 * tile, so the same water is drawn on every visit. `round` takes the edge off the crests: with 0 each is a
 * crease, and the longest of them ran through the light of a low sun as ruled lines.
 */
export function ripples(size = tile, round = 0) {
  let seed = 20261217
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  // A mix of long swells and short chop, each a whole number of waves across the tile.
  const waves = Array.from({ length: 34 }, (_, i) => {
    const count = 1 + Math.floor(random() * (i < 10 ? 3 : i < 22 ? 7 : 15))
    const angle = random() * Math.PI * 2
    const kx = Math.round(Math.cos(angle) * count),
      kz = Math.round(Math.sin(angle) * count)
    const k = Math.hypot(kx, kz) || 1
    const phase = random() * Math.PI * 2,
      height = 1 / Math.pow(k, 1.15)
    // A whole number of waves crosses the tile, so each wave takes only `size` values: they are
    // worked out once here, and each texel looks its own up.
    const rise = new Float64Array(size),
      lean = new Float64Array(size)
    for (let n = 0; n < size; n++) {
      const a = (n / size) * Math.PI * 2 + phase
      // Sharpened crests: real wavelets are peaked, not sinusoidal.
      const sine = Math.sin(a),
        blunt = round ? Math.sqrt(sine * sine + round * round) : Math.abs(sine),
        crest = 1 - blunt
      rise[n] = height * crest * crest
      lean[n] = -2 * crest * (round ? sine / blunt : Math.sign(sine)) * Math.cos(a) * height
    }
    return { kx, kz, rise, lean }
  })
  const data = new Uint8Array(size * size * 4)
  const heights = new Float32Array(size * size),
    east = new Float32Array(size * size),
    south = new Float32Array(size * size)
  let steepest = 0,
    highest = 0
  const wrapped = (n: number) => ((n % size) + size) % size
  for (const w of waves) {
    const step = wrapped(w.kx)
    for (let j = 0; j < size; j++) {
      let n = wrapped(w.kz * j)
      for (let i = 0, at = j * size; i < size; i++, at++) {
        heights[at] += w.rise[n]
        east[at] += w.lean[n] * w.kx
        south[at] += w.lean[n] * w.kz
        n += step
        if (n >= size) n -= size
      }
    }
  }
  for (let at = 0; at < size * size; at++) {
    steepest = Math.max(steepest, Math.abs(east[at]), Math.abs(south[at]))
    highest = Math.max(highest, heights[at])
  }
  for (let at = 0; at < size * size; at++) {
    data[at * 4] = Math.round(127.5 + (127.5 * east[at]) / steepest)
    data[at * 4 + 1] = Math.round(127.5 + (127.5 * south[at]) / steepest)
    data[at * 4 + 2] = Math.round((255 * heights[at]) / highest)
    data[at * 4 + 3] = 255
  }
  return data
}

/** The colours of the water, shallow to deep, and of the light on it. */
export const tones = {
  shallow: '#63c4b4',
  coast: '#2f9aa3',
  deep: '#1c6288',
  sky: '#cfe6ee',
  glint: '#fff0cf',
  foam: '#e4f4ea',
}

/**
 * Today's bay as it looks from the air (the aerials of 2021 to 2023): grey blue out in the open, olive in the quiet water of the
 * basins and along the island's own walls, near black over the dredged channels, amber on the banks, and nowhere turquoise. As
 * shown on the screen. Earlier years keep the colours above.
 */
export const seen = { shallow: '#83793a', coast: '#343c33', deep: '#3e6870', channel: '#070c14', basin: '#2b3f1a' }

/**
 * Where the bottom of the bay shows through, where the water is dark and where it is olive, as two winters of aerials show it
 * (data/scene/water-2026.json, scripts/scene/water.py). A look, not a depth: the bay is not surveyed here.
 */
export type Bed = { west: number; north: number; cell: number; width: number; height: number; shoal: string[]; dark: string[]; green: string[] }
/** The three readings as the card takes them, four bytes a cell with the last left empty. */
export function bedData(bed: Bed) {
  const data = new Uint8Array(bed.width * bed.height * 4)
  for (const [k, rows] of [bed.shoal, bed.dark, bed.green].entries())
    rows.forEach((row, j) => {
      for (let i = 0; i < bed.width; i++) data[(j * bed.width + i) * 4 + k] = Math.round((parseInt(row[i], 32) * 255) / 31)
    })
  return data
}

const vertex = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
varying vec3 world;
void main() {
  vec4 at = modelMatrix * vec4(position, 1.0);
  world = at.xyz;
  vec4 mvPosition = viewMatrix * at;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`

const fragment = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform float time;
uniform float coast;
uniform vec3 eyeAt;
uniform vec3 sun;
uniform vec3 shallow;
uniform vec3 shore;
uniform vec3 deep;
uniform vec3 sky;
uniform vec3 glint;
uniform vec3 foam;
uniform vec4 frame;
uniform sampler2D field;
uniform float exact;
uniform sampler2D ripple;
// Today's bay and an earlier year's are two programs of one text. Where the picture is drawn by the processor both sides of a
// branch are worked out for every pixel, so a question that has one answer for the whole picture is settled before it is drawn.
#ifdef TODAY
const float today = 1.0;
#else
const float today = 0.0;
#endif
uniform vec3 stain[5];
uniform sampler2D bed;
uniform vec4 bedFrame;
varying vec3 world;

vec3 wave(vec2 p, float size, vec2 drift) {
  return texture2D(ripple, p / size + drift * time).rgb - vec3(0.5, 0.5, 0.0);
}
void main() {
  vec2 p = world.xz;
  // How far from the shore: 0 at the seawall, 1 in the open bay.
  vec2 uv = (p - frame.xy) * frame.zw;
  vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  vec2 f = texture2D(field, uv).rg;
  float offshore = mix(1.0, f.r * f.r, inside.x * inside.y * coast);
#ifdef TODAY
  float line_ = 1000.0;
#endif
  // Close to today's shore the way to the line itself is known, and the wash along a wall is as straight as the wall.
  if (exact > 0.5) {
    float out_ = (f.g * 2.0 - 1.0) * ${brink.toFixed(1)};
    offshore = mix(max(out_, 0.0) / ${reach.toFixed(1)}, offshore, smoothstep(${(brink * 0.5).toFixed(1)}, ${(brink * 0.9).toFixed(1)}, out_));
#ifdef TODAY
    line_ = out_;
#endif
  }

  // Ripples at four scales, each drifting its own way. Sheltered water lies calmer.
  float calm = mix(today > 0.5 ? 0.22 : 0.42, 1.0, smoothstep(0.02, today > 0.5 ? 0.55 : 0.45, offshore));
  vec3 a, b, c, d;
  float speck = 1.0, span = 0.1;
  // Where the bottom shows, where the water is dark and where it is olive: a cell of the bed, when it is known.
  vec3 bottom = vec3(0.0);
  if (today > 0.5) {
    // Each size of wave runs its own way across the map, and is let go of before its repeat can be seen as a grid.
    float pixel = max(length(dFdx(p)), length(dFdy(p)));
    vec3 none = vec3(0.0, 0.0, 0.42);
    c = mix(wave(mat2(0.695, 0.719, -0.719, 0.695) * p, 211.0, vec2(0.009, -0.011)), none, smoothstep(1.1, 4.0, pixel));
    d = wave(mat2(0.988, -0.156, 0.156, 0.988) * p + 37.0, 1130.0, vec2(0.0012, 0.0009));
    // The small waves run over ground that is gently bent, so that their repeats never stand in line.
    vec2 q = p + vec2(sin(p.y * 0.031 + 0.7) * 11.0 + sin(p.y * 0.0117 + p.x * 0.007) * 23.0, sin(p.x * 0.027 + 2.1) * 12.0 + sin(p.x * 0.0131 - p.y * 0.006) * 19.0);
    a = mix(wave(mat2(0.921, 0.39, -0.39, 0.921) * q, 23.0, vec2(0.048, 0.026)), none, smoothstep(0.1, 0.42, pixel));
    b = mix(wave(mat2(0.454, -0.891, 0.891, 0.454) * q, 67.0, vec2(-0.02, 0.032)), none, smoothstep(0.35, 1.3, pixel));
    speck = 1.0 - smoothstep(0.08, 0.3, pixel);
    span = pixel;
    vec2 at = (p + (q - p) * 0.35 - bedFrame.xy) * bedFrame.zw;
    // The photographs end somewhere: the last tenth of the way the bay goes over into plain open water.
    vec2 edge = smoothstep(vec2(0.0), vec2(0.07), at) * smoothstep(vec2(0.0), vec2(0.07), 1.0 - at);
    bottom = texture2D(bed, at).rgb * edge.x * edge.y;
  } else {
    a = wave(p, 19.0, vec2(0.058, 0.032));
    b = wave(p.yx, 61.0, vec2(-0.022, 0.035));
    c = wave(p, 173.0, vec2(0.011, -0.014));
    d = wave(p.yx + 37.0, 640.0, vec2(0.0021, 0.0016));
  }
  vec2 slope = (a.xy * 0.55 + b.xy * 0.7 + c.xy * 0.6 + d.xy * 0.35) * calm;
  float height = (a.z * 0.2 + b.z * 0.3 + c.z * 0.3 + d.z * 0.2);
  vec3 n = normalize(vec3(-slope.x * 0.62, 1.0, -slope.y * 0.62));

  vec3 eye = normalize(eyeAt - world);
  // The body of the water: turquoise shallows, then the coastal blue-green, then the bay.
  vec3 body = mix(shallow * stain[0], shore * stain[1], smoothstep(0.0, mix(0.2, 0.022, today), offshore));
  body = mix(body, deep * stain[2], smoothstep(mix(0.12, 0.03, today), mix(0.92, 0.5, today), offshore));
  // Today the bay is as the aerials have it: near black over the dredged channels and up the canals, sand and grass on the banks.
  float gust = 0.0, breeze = 0.0;
  if (today > 0.5) {
    body = mix(shore * stain[1], deep * stain[2], smoothstep(0.0, 0.35, offshore));
    body = mix(body, deep * stain[3], bottom.y * 0.88);
    body = mix(body, deep * stain[4], bottom.z * 0.85);
    // The banks are amber sand, with dark grass along their outer edge and in patches.
    float bank = smoothstep(0.1, 0.86, bottom.x + ((b.z - 0.42) * 0.16 + (c.z - 0.42) * 0.18) * smoothstep(0.0, 0.1, bottom.x));
    float grass = bank * smoothstep(0.42, 0.6, b.z * 0.5 + c.z * 0.5) * (1.0 - smoothstep(0.55, 0.95, bottom.x)) + bank * 0.25 * smoothstep(0.5, 0.7, b.z);
    body = mix(body, shallow * stain[0] * (0.78 + 0.4 * c.z), bank * 0.88);
    body = mix(body, shallow * stain[0] * vec3(0.3, 0.42, 0.5), grass * 0.4);
    // The wind comes down in patches: ruffled water is a little darker and sparkles, the slicks between are pale and smooth.
    breeze = d.z * 0.55 + c.z * 0.45;
    gust = smoothstep(0.3, 0.62, breeze);
    body *= mix(1.045, 0.96, gust);
  }
  // Broad patches of lighter and darker water, as wind and cloud leave them.
  body *= 0.93 + 0.14 * d.z + 0.05 * c.z;
  if (today > 0.5) {
    // Wind streaks, and a darker body farther from the shore. The wakes once drawn here lay side by side across the whole bay, as ruled lines.
    float wind = sin(p.x * 0.017 + p.y * 0.011 + d.z * 4.0) * sin(p.x * 0.006 - p.y * 0.019);
    body *= 0.94 + 0.1 * wind;
    body *= mix(1.04, 0.9, smoothstep(0.08, 0.7, offshore));
  }
  // Wave faces turned to the sun are lighter, those turned away darker.
  float lit = dot(n, sun);
  vec3 colour = body * (0.72 + 0.42 * lit);
  // The sky mirrored in the surface, more at a glancing angle. Straight down it is next to nothing, and at the share it had the bay
  // came out slate blue from above, where the photograph has it olive.
  float mirror = mix(0.08, 0.04, today) + 0.5 * pow(1.0 - max(dot(n, eye), 0.0), 3.0);
  colour = mix(colour, sky, mirror);
  // The sun on the wavelets that face it: a sharp glint, and a broad warm sheen round it.
  vec3 halfway = normalize(sun + eye);
  float facing = max(dot(n, halfway), 0.0);
  vec3 fine = normalize(vec3(-(a.x * 1.9 + b.x * 0.7) * calm, 1.0, -(a.y * 1.9 + b.y * 0.7) * calm));
  // Today the light of the sun lies on the water as a soft sheen with sparkles in it, thickest where the wind ruffles it. The
  // glint of the earlier years burned out a whole reach of the channel to white.
  if (today > 0.5) {
    float up = halfway.y * halfway.y;
    // The logarithm once, for both powers of it.
    float turned = log2(max(dot(fine, halfway), 0.0001));
    // The faces that throw the sun back run on for meters over the ripples of the sheet, and drawn whole they lay on a canal like
    // straw. A chop of half a meter breaks them into points, on the crests alone, and the wind lets them go little by little.
    float sparkle = 0.0;
    float distant = smoothstep(0.075, 0.125, span);
    if (distant > 0.0) {
      float chop = sin(p.x * 6.1 + p.y * 3.7 + a.x * 57.0 + b.y * 90.0 + time * 1.3) * sin(p.y * 7.9 - p.x * 4.3 + a.y * 49.0 - b.x * 80.0 - time * 1.1);
      sparkle = 0.75 * distant * smoothstep(0.2, 1.0, chop) * smoothstep(0.3, 0.6, a.z) * exp2(420.0 * turned);
    }
    // From close by even those are strokes many pixels long, and looked like scratches. There every hand of water has one wavelet of
    // its own that flashes as the sheet moves under it: a pale point that is a pixel or two across however near the map comes.
    if (distant < 1.0) {
      vec2 at = mat2(4.61, 2.41, -2.41, 4.61) * p, own = floor(at);
      vec3 luck = fract(own.xyx * vec3(0.1031, 0.103, 0.0973));
      luck += dot(luck, luck.yxz + 33.33);
      luck = fract((luck.xxy + luck.yzz) * luck.zyx);
      float off = length(at - own - 0.12 - 0.76 * luck.xy) / (5.2 * span);
      float flash = smoothstep(0.35, 1.0, sin(luck.z * 6.2832 + time * (0.7 + luck.x) + a.x * 9.0)) * (0.35 + luck.y * luck.y);
      sparkle += 1.5 * (1.0 - distant) * (1.0 - smoothstep(0.35, 0.95, off)) * flash * smoothstep(0.32, 0.62, a.z * 0.5 + b.z * 0.5) * exp2(190.0 * turned);
    }
    float shine = 0.035 * pow(facing, 30.0) + speck * up * up * up * up * up * smoothstep(0.3, 0.9, breeze) * (sparkle + 0.05 * exp2(60.0 * turned));
    // Straight down one looks into the water and not along it: the photographs from the air have no sparkle there. And the light
    // is paler than on a wall, for the sky is in it, and a single speck from close by is the sun itself, and white.
    colour += glint * mix(vec3(0.98, 1.08, 1.42), vec3(0.88, 0.97, 1.16), distant) * shine * (1.0 - 0.88 * smoothstep(0.9, 0.985, eye.y));
  } else {
    colour += glint * (1.5 * pow(facing, 420.0) + 0.24 * pow(facing, 36.0));
    // Flecks of light on the finest ripples, wherever the camera stands: in drifts, as a breeze leaves them.
    float drift = smoothstep(0.42, 0.78, c.z * 0.6 + d.z * 0.4 + 0.25 * b.z);
    colour += glint * 0.34 * smoothstep(0.986, 1.0, dot(fine, normalize(sun + vec3(0.0, 1.0, 0.0)))) * drift;
  }
  // Against the seawall: a pale wash where the bottom shows, and a thin bright line at the wall.
  float near = 1.0 - smoothstep(0.0, 0.035, offshore);
  colour = mix(colour, shallow * stain[0] * mix(1.12, 0.92, today), near * mix(0.3, 0.16, today));
  if (today > 0.5) {
#ifdef TODAY
    // Today a broken line a hand wide, where the chop slaps the wall, and next to nothing of it in the quiet of a canal. It lies
    // at the line itself: the water under a bank or behind the corner of a wall is no place for foam, and it stood there as a bright wedge.
    float lap = smoothstep(-0.3, -0.02, line_) * (1.0 - smoothstep(0.05, 0.2 + 0.7 * a.z, line_));
    colour = mix(colour, body * 1.5 + 0.02, lap * smoothstep(0.36, 0.66, a.z * 0.6 + b.z * 0.4) * (0.08 + 0.34 * gust) * coast);
#endif
  } else {
    colour = mix(colour, foam, (1.0 - smoothstep(0.0, 0.0035, offshore)) * (0.26 + 0.2 * a.z) * coast);
  }
  gl_FragColor = vec4(colour, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`

/**
 * The surface of the bay. `land` gives the shore, for the depth of the water; without it the
 * water is the open bay's colour throughout. `sun` points from the scene toward the sun. `now` is the shore as it was
 * measured, which today's water follows; an earlier year keeps `land`. Each is worked out when it is first wanted.
 */
export function baySurface(land: XY[][] = [], sun = new T.Vector3(0.5, 0.82, -0.27), now: XY[][] = []) {
  type Coast = { shore?: ShoreField; texture: T.DataTexture; exact: boolean }
  const coastOf = (rings: XY[][], exact: boolean): Coast => {
    const shore = rings.length ? shoreField(rings, undefined, undefined, exact) : undefined
    const texture = shore
      ? new T.DataTexture(shore.data, shore.width, shore.height, T.RGFormat, T.UnsignedByteType)
      : new T.DataTexture(new Uint8Array([255, 0]), 1, 1, T.RGFormat, T.UnsignedByteType)
    texture.magFilter = texture.minFilter = T.LinearFilter
    texture.needsUpdate = true
    return { shore, texture, exact }
  }
  let old: Coast | undefined, measured: Coast | undefined
  const mapped = () => (old ??= coastOf(land, false))
  const present = () => (now.length ? (measured ??= coastOf(now, true)) : mapped())
  const waves = (round: number) => {
    const ripple = new T.DataTexture(ripples(tile, round), tile, tile, T.RGBAFormat, T.UnsignedByteType)
    ripple.wrapS = ripple.wrapT = T.RepeatWrapping
    ripple.magFilter = T.LinearFilter
    // Today's are let go of before their repeat shows, and so before one size of the tile gives way to the next: the nearest size will do.
    ripple.minFilter = round ? T.LinearMipmapNearestFilter : T.LinearMipmapLinearFilter
    ripple.generateMipmaps = true
    ripple.anisotropy = round ? 1 : 4
    ripple.needsUpdate = true
    return ripple
  }
  const ripple = waves(0)
  /** Today's waves, made when today is first shown. */
  let rounded: T.DataTexture | undefined
  // Nothing is known of the bottom until `bed` is given.
  let bottom = new T.DataTexture(new Uint8Array(4), 1, 1, T.RGBAFormat, T.UnsignedByteType)
  bottom.needsUpdate = true
  const colour = (hex: string) => new T.Color(hex).convertSRGBToLinear()
  const material = new T.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    fog: true,
    uniforms: T.UniformsUtils.merge([
      T.UniformsLib.fog,
      {
        time: { value: 0 },
        coast: { value: 1 },
        eyeAt: { value: new T.Vector3(0, 4000, 4000) },
        sun: { value: sun.clone().normalize() },
        shallow: { value: colour(tones.shallow) },
        shore: { value: colour(tones.coast) },
        deep: { value: colour(tones.deep) },
        sky: { value: colour(tones.sky) },
        glint: { value: colour(tones.glint) },
        foam: { value: colour(tones.foam) },
        frame: { value: new T.Vector4(0, 0, 0, 0) },
        exact: { value: 0 },
        field: { value: null },
        ripple: { value: null },
        stain: { value: [new T.Vector3(1, 1, 1), new T.Vector3(1, 1, 1), new T.Vector3(1, 1, 1), new T.Vector3(1, 1, 1), new T.Vector3(1, 1, 1)] },
        bed: { value: null },
        bedFrame: { value: new T.Vector4(0, 0, 0, 0) },
      },
    ]),
  })
  // Merging uniforms copies textures by reference only when set afterwards.
  const follow = ({ shore, texture, exact }: Coast) => {
    material.uniforms.field.value = texture
    material.uniforms.exact.value = exact ? 1 : 0
    if (shore) material.uniforms.frame.value.set(shore.west, shore.north, 1 / (shore.width * cell), 1 / (shore.height * cell))
  }
  // With a shore of its own for today, which of the two is wanted first is known when the year is (`today`).
  if (!now.length) follow(mapped())
  material.uniforms.ripple.value = ripple
  material.uniforms.bed.value = bottom
  const mesh = new T.Mesh(new T.PlaneGeometry(75000, 75000), material)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = waterLevel
  mesh.name = 'Bay'
  return {
    mesh,
    /** The shore of the map's old outline, which earlier years and the storms keep. */
    get shore() {
      return land.length ? mapped().shore : undefined
    },
    /** Today's shore: the one that was measured, or, without it, the same as `shore`. */
    get present() {
      return land.length ? present().shore : undefined
    },
    /** Moves the water on to a time in seconds. */
    tick(seconds: number) {
      material.uniforms.time.value = seconds
    },
    /**
     * Where the water is seen from, for its highlights. The map's view is parallel, so the scene
     * names a point a fixed way back from the middle of the view instead of the camera itself.
     */
    eye(at: T.Vector3) {
      material.uniforms.eyeAt.value.copy(at)
    },
    /**
     * On the street the sheet lies round the walker and is 2.5 km wide, past the end of the view. Two
     * triangles of 75 km seen from eye height have too coarse a depth: at some shapes of the screen
     * the bay was drawn over the street. With none, the whole bay.
     */
    around(walker?: T.Vector3) {
      mesh.scale.setScalar(walker ? 1 / 30 : 1)
      mesh.position.set(walker?.x ?? 0, waterLevel, walker?.z ?? 0)
    },
    /**
     * The light on the water: its colours as the light rig gives them (light.ts) and the way to
     * the sun. Called every frame; by day under the fixed sun these are the colours written above.
     */
    light(by: Record<'shallow' | 'shore' | 'deep' | 'sky' | 'glint' | 'foam', readonly [number, number, number]>, toward: T.Vector3) {
      const u = material.uniforms
      u.shallow.value.setRGB(...by.shallow)
      u.shore.value.setRGB(...by.shore)
      u.deep.value.setRGB(...by.deep)
      u.sky.value.setRGB(...by.sky)
      u.glint.value.setRGB(...by.glint)
      u.foam.value.setRGB(...by.foam)
      u.sun.value.copy(toward)
    },
    /** 1 draws the depth from today's shore. 0 draws open water throughout, for a year with another shore. */
    coast(on: boolean) {
      material.uniforms.coast.value = on ? 1 : 0
    },
    /** Today's water in its own colours and waves (`seen`), or, for an earlier year, the ones it was always drawn in. */
    today(on: boolean) {
      const u = material.uniforms
      if (now.length) follow(on ? present() : mapped())
      if ('TODAY' in material.defines === on) return
      if (on) material.defines.TODAY = ''
      else delete material.defines.TODAY
      material.needsUpdate = true
      u.ripple.value = on ? (rounded ??= waves(0.3)) : ripple
      // The light rig hands over the colours above, decoded twice; this is what turns each into today's. The channel's and the basin's come of the deep's.
      for (const [i, key] of (['shallow', 'coast', 'deep', 'channel', 'basin'] as const).entries()) {
        const [was, is] = [colour(tones[key === 'channel' || key === 'basin' ? 'deep' : key]), new T.Color(seen[key])]
        u.stain.value[i].set(...((on ? [is.r / was.r, is.g / was.g, is.b / was.b] : [1, 1, 1]) as [number, number, number]))
      }
    },
    /** How the bay looks from the air, once that is fetched. Read for today only. */
    bed(known: Bed) {
      bottom.dispose()
      bottom = new T.DataTexture(bedData(known), known.width, known.height, T.RGBAFormat, T.UnsignedByteType)
      bottom.unpackAlignment = 1
      bottom.magFilter = bottom.minFilter = T.LinearFilter
      bottom.needsUpdate = true
      material.uniforms.bed.value = bottom
      material.uniforms.bedFrame.value.set(known.west, known.north, 1 / (known.width * known.cell), 1 / (known.height * known.cell))
    },
    dispose() {
      old?.texture.dispose()
      measured?.texture.dispose()
      ripple.dispose()
      rounded?.dispose()
      bottom.dispose()
    },
  }
}
