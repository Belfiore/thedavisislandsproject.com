// Sign lettering as a distance field. Each sign's words are drawn once, small, and what is kept
// for every texel is how far it lies from the edge of a letter, not whether it is ink. The shader
// then finds the edge again at whatever size the sign is seen, so lettering stays sharp from the
// kerb where a picture of it went soft, and the sheet is one byte a texel: about a tenth of the
// memory the pictures of the same signs took.
//
// The words and their colours are the survey's (a sign appears only where its business was seen
// that year). This file only decides how they are drawn. Pure, so it can be checked without a page.

/**
 * One sign's cell in the sheet, in texels: the height of the part the sign shows, and the clear
 * margin around it. The margin is never seen: it keeps the next sign's letters out of this one's field.
 */
export const cell = { high: 48, margin: 6 }
/** How the words sit in the part shown: the letter size, the drop below the middle and the width filled, as shares of it. */
export const fit = { size: 62 / 64, drop: 2 / 64, across: 990 / 1024 }
/** How far from a letter's edge the field still tells distances apart, in texels. */
export const spread = 5
/** The sheet's width in texels. */
export const sheetWidth = 1024

/** One dimension of the squared distance transform (Felzenszwalb and Huttenlocher). */
function pass(f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array) {
  let k = 0
  v[0] = 0
  z[0] = -Infinity
  z[1] = Infinity
  for (let q = 1; q < n; q++) {
    let s: number
    do {
      const p = v[k]
      s = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p)
    } while (s <= z[k] && --k > -1)
    k++
    v[k] = q
    z[k] = s
    z[k + 1] = Infinity
  }
  k = 0
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++
    const p = v[k]
    d[q] = (q - p) * (q - p) + f[p]
  }
}
/** The squared distance from every texel to the nearest texel whose value is 0, measured in texels. */
function transform(grid: Float64Array, width: number, height: number) {
  const n = Math.max(width, height)
  const f = new Float64Array(n),
    d = new Float64Array(n),
    z = new Float64Array(n + 1),
    v = new Int32Array(n)
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) f[y] = grid[y * width + x]
    pass(f, height, d, v, z)
    for (let y = 0; y < height; y++) grid[y * width + x] = d[y]
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) f[x] = grid[y * width + x]
    pass(f, width, d, v, z)
    for (let x = 0; x < width; x++) grid[y * width + x] = d[x]
  }
}
/**
 * A distance field from a picture of ink: `ink` is how much of each texel is covered, 0 to 255.
 * The result is 128 on a letter's edge, rising to 255 `spread` texels inside it and falling to 0
 * as far outside. A texel half covered is taken to sit on the edge, so the field is finer than
 * the picture it was read from.
 */
export function field(ink: Uint8Array | Uint8ClampedArray, width: number, height: number, reach = spread) {
  const far = 1e20
  const outside = new Float64Array(width * height),
    inside = new Float64Array(width * height)
  for (let i = 0; i < width * height; i++) {
    const a = ink[i] / 255
    outside[i] = a >= 1 ? 0 : a <= 0 ? far : Math.max(0, 0.5 - a) ** 2
    inside[i] = a >= 1 ? far : a <= 0 ? 0 : Math.max(0, a - 0.5) ** 2
  }
  transform(outside, width, height)
  transform(inside, width, height)
  const out = new Uint8Array(width * height)
  for (let i = 0; i < width * height; i++) {
    const away = Math.sqrt(outside[i]) - Math.sqrt(inside[i])
    out[i] = Math.round(255 * Math.min(1, Math.max(0, 0.5 - away / (2 * reach))))
  }
  return out
}

export type Place = { x: number; y: number; width: number; height: number }
/**
 * Lays cells of the given widths on shelves, left to right and top to bottom. Returns where each
 * went and the height of the sheet: no more rows than the shelves fill. A cell wider than the
 * sheet is cut to it.
 */
export function shelves(widths: number[], across = sheetWidth, high = cell.high + 2 * cell.margin) {
  const places: Place[] = []
  let x = 0,
    y = 0
  for (const wanted of widths) {
    const width = Math.min(across, Math.max(high, Math.round(wanted)))
    if (x + width > across) {
      x = 0
      y += high
    }
    places.push({ x, y, width, height: high })
    x += width
  }
  return { places, height: y + high }
}
/** How wide a sign's cell is, margins and all, for a sign so many times wider than it is high. */
export const cellWidth = (aspect: number) =>
  Math.min(sheetWidth, Math.round(cell.high * Math.min(40, Math.max(1, aspect))) + 2 * cell.margin)

/**
 * What the shader does with the field. A pixel covers so many texels of the sheet each way, so the
 * field's whole range (twice the spread, in texels) is so many pixels wide: the edge is eased over
 * one pixel of it. Seen small, where a pixel covers the whole range and more, the value read is
 * already an average over the letter and its ground, and is used as it stands: the words keep
 * their weight and do not break up into the strokes that happen to pass the middle.
 */
export const inkGLSL = /* glsl */ `
  float atlasInk = texture2D( map, vMapUv ).r;
  vec2 atlasTexels = max( fwidth( vMapUv ) * vec2( textureSize( map, 0 ) ), vec2( 1e-4 ) );
  float atlasRange = max( 1.0, ${spread.toFixed(1)} * ( 1.0 / atlasTexels.x + 1.0 / atlasTexels.y ) );
  diffuseColor.a *= clamp( ( atlasInk - 0.5 ) * atlasRange + 0.5, 0.0, 1.0 );
`
/** How many pixels the field's whole range is wide, where a pixel covers `across` and `down` texels of the sheet. */
export const rangeAt = (across: number, down = across) => Math.max(1, spread * (1 / Math.max(1e-4, across) + 1 / Math.max(1e-4, down)))
/** The same edge, worked out here: how opaque a texel of the field is where its range is `range` pixels wide. */
export function inkAt(value: number, range: number) {
  return Math.min(1, Math.max(0, (value / 255 - 0.5) * Math.max(1, range) + 0.5))
}
