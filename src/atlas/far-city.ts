// What stands on the far shores today: the ground as flat pieces of one tone each, the streets and rails, the buildings as plain
// blocks with the roofs they have, the tanks of the port and the basins of the treatment plant, the docks and the small boats at
// them, the courts and pools, and the larger trees, which are drawn as the island's own (flora.ts). All of it was read
// from the County's aerials, the lidar, the City's outlines and OpenStreetMap by scripts/scene/far.py (data/scene/far-2026.json),
// and is quieter than the island: it is what the model stands in, and nothing on it can be clicked.
//
// It is made in short pieces while the page has nothing else to do (`prepare`), after the port's data has come. Until then, and
// past the pieces of ground, the land is one quiet tone, a little lighter or darker by a small sheet with a cell of 90 m. Near by
// the city is merged in broad squares, of which a view draws those that lie in it. Over the whole island the pieces of ground, the
// crowns and the small roofs are one picture on that land, which is painted here from the same pieces (`painted`), and what stands
// is one mesh: the towers, the largest roofs and the main roads.
import * as T from 'three'
import { chance, crown, flora, type Frame, type Plant } from './flora'
import { packed } from './patches'
import type { XZ } from './paths'
import type { Lamp } from './lamps'
import { stuffs, type Finish } from './street/parts'
import { waterLevel } from './water'
import { bayBytes, baysOf, grainTexture, shadowed, shared, surfaced } from './surface'

/** A sheet of tones as it is fetched: how light each cell is, and for every four of them which cast the gray has. A run of cells with no land is a tilde, its length in base 36, and a tilde. */
export type Tones = { west: number; north: number; size: number; across: number; down: number; low: number; high: number; steps: number; casts: [number, number, number][]; light: string; cast: string }
/** public/far.json (scripts/compile-far.mjs). Meters of the scene, or halves of them, much of it as the difference from the one before. */
export type FarData = {
  license: string
  /** The tone the ground of the landing eases into, where the two lands meet. */
  plain: string
  /** The tone of the land past the wide sheet. */
  beyond: string
  wide: Tones
  /** The land beyond the window of the chart: each its outline and then the water inside it. */
  coast: number[][][]
  /** Corners of the chart's shore that are none of the land's: there it follows the edge of a deck. */
  ledge: XZ[]
  /** The tones of the ground. */
  tones: string[]
  /** The lines the pieces of the ground have between them, each shared by the two beside it, in letters (`linesOf`), a space between two. */
  lines: string
  /** Every piece of ground: what it is of, its tone near by and from afar, and then its outline and the holes in it by the lines they are made of (`facesOf`). */
  ground: string[]
  roofs: string[]
  /** Rectangles, a column each: x, z, width, depth in half meters, turn in degrees, height in half meters, which roof tone, and which kind (`kinds`). */
  boxes: number[][]
  /** Height, roof tone, kind, then the outline. */
  rings: number[][]
  /** The tones of what is laid along a line. */
  ribbons: string[]
  /** Width in meters, which tone, then the line. */
  streets: number[][]
  bridges: number[][]
  rails: number[][]
  docks: number[][]
  /** Courts and pools, each as wide as it is and along its middle. */
  courts: number[][]
  balustrades: number[][]
  /** The boats at the private docks: where, how long and wide in half meters, and which way the bow lies in degrees. */
  boats: number[][]
  tanks: [x: number, z: number, radius: number, height: number, tone: number][]
  /** The open basins of the treatment plant: height, middle, length and depth in half meters, the turn in degrees, how many bays and rows they have, and the tone of what is in them. */
  basins: [high: number, x: number, z: number, long: number, deep: number, turn: number, bays: number, rows: number, tone: string][]
  greens: string[]
  /** Where the trees are counted from, and the steps their crowns and heights come in, in meters. */
  crowns: { from: XZ; radii: number[]; heights: number[] }
  /** The trees by rows of two meters: how far each lies from the one before, which crown and green it has, and how high it is (`treesOf`). */
  trees: [string, string, string]
}
/** How a building is drawn: under a pitched roof with windows, under a flat one with them, with plain walls, as a shed or a garage has, or as a hall of the public, an arena or a convention center, with tall glass between its piers. */
export const kinds = 'gwph'
export type Block = { ring: XZ[]; high: number; roof: number; kind: number }

/** Adds up a run of differences. */
export const summed = (from: readonly number[]) => {
  let at = 0
  return from.map((v) => (at += v))
}
/** A line or ring kept as its first point and the way from each to the next. */
export function plan(flat: readonly number[], from = 0, by = 1): XZ[] {
  const out: XZ[] = []
  let [x, z] = [0, 0]
  for (let i = from; i + 1 < flat.length; i += 2) out.push([(x += flat[i]) * by, (z += flat[i + 1]) * by])
  return out
}
/** Every building as an outline, a height and a roof. */
export function blocksOf(data: Pick<FarData, 'boxes' | 'rings'>): Block[] {
  const [xs, zs, wide, deep, turn, high, roof, kind] = data.boxes
  const [x, z] = [summed(xs), summed(zs)]
  const out: Block[] = xs.map((_, i) => {
    const [c, s] = [Math.cos((turn[i] * Math.PI) / 180), Math.sin((turn[i] * Math.PI) / 180)]
    const at = (u: number, v: number): XZ => [(x[i] + (u * wide[i] * c - v * deep[i] * s) / 2) / 2, (z[i] + (u * wide[i] * s + v * deep[i] * c) / 2) / 2]
    return { ring: [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], high: high[i] / 2, roof: roof[i], kind: kind[i] }
  })
  for (const r of data.rings) out.push({ ring: plan(r, 3, 0.5), high: r[0] / 2, roof: r[1], kind: r[2] })
  return out
}

const LETTERS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+,-./:;<=>?@[]^_{|}'
const numbers = Uint8Array.from({ length: 128 }, (_, i) => Math.max(0, LETTERS.indexOf(String.fromCharCode(i))))
/** The letters of a sheet as numbers, one a cell and counted from 1: 0 is a cell with no land. */
export function lettersOf(text: string, count: number) {
  const out = new Uint8Array(count)
  for (let i = 0, at = 0; i < text.length; i++) {
    if (text[i] !== '~') {
      out[at++] = numbers[text.charCodeAt(i)] + 1
      continue
    }
    const end = text.indexOf('~', i + 1)
    at += parseInt(text.slice(i + 1, end), 36)
    i = end
  }
  return out
}
const number = (text: string, i: number) => numbers[text.charCodeAt(i)]
const [base, half] = [LETTERS.length, LETTERS.length >> 1]
/** The lines between the pieces of ground, each as its corners one after the other: a letter is a step of up to 44 m, a tilde says that two of them hold a longer one, and two tildes that three do. */
export function linesOf(text: string): Int16Array[] {
  // A line begins so many meters from where the one before it did.
  const from = [0, 0]
  return text.split(' ').map((line) => {
    const out: number[] = []
    let at = from
    for (let i = 0, k = 0; i < line.length; i++, k ^= 1) {
      let step = 0
      if (line[i] !== '~') step = number(line, i) - half
      else {
        const letters = line[i + 1] === '~' ? 3 : 2
        if (letters === 3) i++
        for (let k = 0; k < letters; k++) step = step * base + number(line, ++i)
        step -= (base ** letters) >> 1
      }
      if (out.length === 2) at = [...from]
      out.push((at[k] += step))
    }
    return Int16Array.from(out)
  })
}
/** What a piece of ground is made of, by its letter in the record (far.py, MADE). Water has no finish of its own, and pavement only the least of the mottles: over so wide a yard the island's own shows its repeat. */
const made: Record<string, Finish> = { a: 'plain', c: 'plain', g: 'grass', s: 'sand', w: 'plain', t: 'plain' }
export type Lot = { made: Finish; near: number; far: number; rings: XZ[][] }
/**
 * A line between two pieces with its open corners cut off, once and by no more than a few meters: lawns and yards seldom meet in a
 * zigzag. A square corner stays, as a yard has it, and so do the two ends, where other lines begin.
 */
export function eased(line: ArrayLike<number>): number[] {
  const out = [line[0], line[1]]
  for (let i = 2; i + 3 < line.length; i += 2) {
    const [x, z] = [line[i], line[i + 1]]
    const [a, b, c, d] = [line[i - 2] - x, line[i - 1] - z, line[i + 2] - x, line[i + 3] - z]
    const [p, q] = [Math.hypot(a, b), Math.hypot(c, d)]
    // How far it turns there: 1 where it runs straight on, 0 at a square corner and -1 where it turns back.
    const on = -(a * c + b * d) / (p * q)
    if (on > 0.95 || (on < 0.36 && on > -0.36)) out.push(x, z)
    else {
      const [u, v] = [Math.min(10, p * 0.34) / p, Math.min(10, q * 0.34) / q]
      out.push(x + a * u, z + b * u, x + c * v, z + d * v)
    }
  }
  if (line.length > 2) out.push(line[line.length - 2], line[line.length - 1])
  return out
}
/**
 * The pieces of ground with their outlines. A ring is a run of lines: a tilde is the next one that no ring had yet, and two letters
 * say how many lines back lies one that the piece on its other side had, which is then gone along the other way. A space begins a hole.
 */
export function* facesOf(data: Pick<FarData, 'lines' | 'ground'>): Generator<Lot, void> {
  const lines: ArrayLike<number>[] = linesOf(data.lines)
  let next = 0
  const runs = data.ground.map((face) =>
    face
      .slice(3)
      .split(' ')
      .map((run) => {
        const ring: { line: number; back: boolean }[] = []
        for (let i = 0; i < run.length; i++) {
          const back = run[i] !== '~'
          ring.push({ line: back ? next - 1 - (number(run, i) * base + number(run, ++i)) : next++, back })
        }
        return ring
      }),
  )
  // Only a line with a piece to either side is eased. The rest are the shore and the edge of the landing, which lie where they lie.
  for (const { line, back } of runs.flat(2)) if (back) lines[line] = eased(lines[line])
  for (const [n, face] of data.ground.entries()) {
    const rings = runs[n]
      .map((run) => {
        const ring: XZ[] = []
        for (const { line: which, back } of run) {
          const line = lines[which]
          // The last corner of one line is the first of the next.
          if (back) for (let k = line.length - 2; k > 0; k -= 2) ring.push([line[k], line[k + 1]])
          else for (let k = 0; k < line.length - 2; k += 2) ring.push([line[k], line[k + 1]])
        }
        return ring
      })
    yield { made: made[face[0]], near: number(face, 1), far: number(face, 2), rings }
  }
}
/** The trees as the plants of flora.ts, whose crowns the island's own are drawn with. */
export function treesOf({ trees: [places, looks, highs], crowns: { from, radii, heights }, greens }: Pick<FarData, 'trees' | 'crowns' | 'greens'>): Plant[] {
  const out: Plant[] = []
  let [row, x, first] = [0, 0, true]
  for (let i = 0; i < places.length; i++) {
    if (places[i] === '~') {
      first = true
      continue
    }
    const step = number(places, i)
    if (first) {
      row += step
      ;[x, first] = [0, false]
      continue
    }
    x += step
    // The longest step is only a way on to the next.
    if (step === base - 1) continue
    const n = out.length
    const look = number(looks, n),
      marsh = look >= radii.length * greens.length,
      [size, green] = [Math.floor(look / greens.length) % radii.length, look % greens.length]
    // Within its cell, and between two steps of its size, a tree is moved by chance, so that no rows and no two alike are seen.
    const by = (k: number) => chance(x, row, k) - 0.5
    const radius = radii[size] * (1 + 0.16 * by(3)),
      high = heights[number(highs, n)] * (1 + 0.14 * by(4))
    // An oak is what most of the broad crowns over these streets are. Of the rest some are drawn as another broad-leaved tree: what each is was not read.
    const kind = marsh ? 'mangrove' : radius < 5.2 && by(5) > 0.08 ? 'broadleaf' : 'oak'
    out.push(crown(from[0] + (x + 0.5 + by(1)) * 2, from[1] + (row + 0.5 + by(2)) * 2, marsh ? Math.min(high, 7) : high, radius, Math.imul(x, 73856093) ^ Math.imul(row, 19349663), kind, undefined, greens[green]))
  }
  return out
}
/** A tone as the ground's shader reads it: the root of its linear light, which it has only to square. */
const rooted = Uint8Array.from({ length: 256 }, (_, i) => Math.round(255 * Math.sqrt(i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4)))
/** A sheet as the card takes it: four bytes a cell. Where there is no land it is `plain`, which is never drawn but is mixed in at the smaller sizes. */
export function toneBytes(t: Tones, plain: T.Color) {
  const light = lettersOf(t.light, t.across * t.down),
    cast = lettersOf(t.cast, (t.across * t.down) / 4)
  const data = new Uint8Array(t.across * t.down * 4)
  const none = plain.getHex(T.SRGBColorSpace)
  const most = (t.high - t.low) / (t.steps - 1)
  for (let j = 0, at = 0; j < t.down; j++)
    for (let i = 0; i < t.across; i++, at++) {
      const k = at * 4
      data[k + 3] = 255
      if (!light[at]) {
        data[k] = rooted[none >> 16]
        data[k + 1] = rooted[(none >> 8) & 255]
        data[k + 2] = rooted[none & 255]
        continue
      }
      const gray = t.low + (light[at] - 1) * most
      const by = t.casts[Math.max(0, cast[(j >> 1) * (t.across >> 1) + (i >> 1)] - 1)]
      data[k] = rooted[Math.min(255, Math.max(0, Math.round(gray + by[0])))]
      data[k + 1] = rooted[Math.min(255, Math.max(0, Math.round(gray + by[1])))]
      data[k + 2] = rooted[Math.min(255, Math.max(0, Math.round(gray + by[2])))]
    }
  return data
}
function toneMap(t: Tones, plain: T.Color) {
  const map = new T.DataTexture(toneBytes(t, plain), t.across, t.down, T.RGBAFormat, T.UnsignedByteType)
  map.magFilter = T.LinearFilter
  // From the one nearest size, as the grain is (surface.ts), which costs less where the processor draws the picture.
  map.minFilter = T.LinearMipmapNearestFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

/**
 * Where the pieces of ground lie, in meters, with four cells to spare all round, for what is read past the edge of a picture is its outermost
 * cells, in its smaller sizes too. And the cells of the picture of them that a view of the whole island is shaded by: 7 m, which is two pixels there.
 */
export const sheet = { west: -2820, north: -4060, across: 7240, down: 7120, cells: 1024 }
/** How much of a crown and of a small roof is seen in that picture. The tone a piece has from afar holds the trees on it already, so they only give it its grain. */
const grain = { crown: 0.3, roof: 0.75 }
/** How many numbers of the picture are gone over in one piece of the work. */
const atATime = 1 << 19
/**
 * The pieces of ground painted into that picture, each cell in the mean of what covers it and with how much of it is covered, and on them
 * the crowns and the roofs that are too small to be drawn there. As faces the pieces would cost the view of the whole island more than
 * all the rest of the city, for no more than can be seen in this.
 */
export function* painted(lots: Iterable<Pick<Lot, 'rings' | 'far'>>, blocks: Block[], trees: Plant[], tones: readonly string[], roofs: readonly string[]): Generator<undefined, Uint8Array<ArrayBuffer>> {
  const n = sheet.cells,
    fine = 2
  const ink = (hex: string) => [1, 3, 5].map((i) => rooted[parseInt(hex.slice(i, i + 2), 16)])
  const [across, down] = [n / sheet.across, (n * fine) / sheet.down]
  /** Every cell that a run of a half row lies in, and how much of the cell that is. */
  const run = (row: number, from: number, to: number, each: (cell: number, much: number) => void) => {
    const at = Math.floor(row / fine) * n
    if (at < 0 || at >= n * n) return
    to = Math.min(n, to)
    for (let x = Math.floor((from = Math.max(0, from))); x < to; x++) each((at + x) * 4, (Math.min(to, x + 1) - Math.max(from, x)) / fine)
  }
  /** The same for a whole piece: where its outline crosses the middle of each half row, and then every run between two crossings. */
  const cover = (rings: XZ[][], each: (cell: number, much: number) => void) => {
    const rows = new Map<number, number[]>()
    for (const ring of rings)
      for (let i = 0; i < ring.length; i++) {
        const [ax, az] = ring[i],
          [bx, bz] = ring[(i + 1) % ring.length]
        const [p, q] = [(az - sheet.north) * down - 0.5, (bz - sheet.north) * down - 0.5]
        for (let row = Math.ceil(Math.min(p, q)); row < Math.max(p, q); row++) {
          const x = (ax + ((bx - ax) * (row - p)) / (q - p) - sheet.west) * across
          const held = rows.get(row)
          if (held) held.push(x)
          else rows.set(row, [x])
        }
      }
    for (const [row, xs] of rows) {
      xs.sort((a, b) => a - b)
      for (let i = 0; i + 1 < xs.length; i += 2) run(row, xs[i], xs[i + 1], each)
    }
  }
  const sum = new Float32Array(n * n * 4)
  let done = 0
  const inks = tones.map(ink)
  for (const { rings, far } of lots) {
    const [r, g, b] = inks[far]
    cover(rings, (cell, much) => {
      sum[cell] += r * much
      sum[cell + 1] += g * much
      sum[cell + 2] += b * much
      sum[cell + 3] += much
    })
    if (!(++done % atOnce)) yield
  }
  for (let i = 0; i < sum.length; i += 4) {
    for (let c = 0; c < 3; c++) sum[i + c] = sum[i + 3] ? sum[i + c] / sum[i + 3] : 128
    if (i % atATime === 0) yield
  }
  yield
  const over = (ink: number[], share: number) => (cell: number, much: number) => {
    for (let c = 0; c < 3; c++) sum[cell + c] += (ink[c] - sum[cell + c]) * much * share
  }
  const leaves = new Map<string, ReturnType<typeof over>>()
  for (const { x, z, size, green } of trees) {
    const lay = leaves.get(green!) ?? over(ink(green!).map((v) => v * 0.86), grain.crown)
    leaves.set(green!, lay)
    const [u, v, r] = [(x - sheet.west) * across, (z - sheet.north) * down - 0.5, size * down]
    for (let row = Math.ceil(v - r); row < v + r; row++) {
      const half = (size * across * Math.sqrt(Math.max(0, r * r - (row - v) ** 2))) / r
      run(row, u - half, u + half, lay)
    }
    if (!(++done % (atOnce * 12))) yield
  }
  yield
  const tops = roofs.map((hex) => over(ink(hex), grain.roof))
  for (const { ring, high, roof } of blocks) {
    if (high >= whole.high || Math.abs(area(ring)) >= whole.large) continue
    cover([ring], tops[roof])
    if (!(++done % (atOnce * 6))) yield
  }
  const out = new Uint8Array(sum.length)
  for (let i = 0; i < sum.length; i++) {
    out[i] = Math.min(255, i % 4 === 3 ? sum[i] * 255 : sum[i])
    if (i % atATime === 0) yield
  }
  return out
}

/** How far the grain moves the tone of the ground past the pieces, plus or minus half of each: a very little, for there it is only what the model stands on. */
export const grained = { fine: 0.1, spots: 0.08, broad: 0.07 }
/**
 * The land under everything and past the pieces of ground, which is one quiet tone with a little lighter and darker in it. It has a
 * plain form for the view of the whole island, where the grain is finer than a pixel, and one with the grain for when the view is near.
 */
function groundMaterials(data: FarData) {
  const t = data.wide
  const map = toneMap(t, new T.Color(data.beyond))
  /** Each size of the grain is a different way about, so that no two repeats fall together. */
  const grain = (name: string, turn: [number, number], scale: number) => `vec4 ${name} = texture2D(farGrain, mat2(${turn[0]}, ${turn[1]}, ${-turn[1]}, ${turn[0]}) * farAt * ${scale});`
  const plain = `vec3 tone = texture2D(farTones, farOn).rgb;
    tone *= tone;`
  const forms = {
    // From afar the pieces of ground are a picture on it, once that is painted.
    afar: `${plain}
    vec2 farPiece = (farAt - vec2(${sheet.west.toFixed(1)}, ${sheet.north.toFixed(1)})) / vec2(${sheet.across.toFixed(1)}, ${sheet.down.toFixed(1)});
    vec4 piece = texture2D(farPieces, farPiece);
    tone = mix(tone, piece.rgb * piece.rgb, piece.a);`,
    close: `${plain}
    ${grain('fine', [0.921, 0.39], 0.0127)}
    ${grain('broad', [0.454, -0.891], 0.0031)}
    tone *= 1.0 + (fine.r - 0.5) * ${grained.fine.toFixed(3)} + (fine.a - 0.5) * ${grained.spots.toFixed(3)} + (broad.g - 0.5) * ${grained.broad.toFixed(3)};`,
  }
  const pieces = { value: new T.DataTexture(new Uint8Array(4), 1, 1, T.RGBAFormat, T.UnsignedByteType) }
  pieces.value.needsUpdate = true
  const paint = (data: Uint8Array<ArrayBuffer>) => {
    pieces.value.dispose()
    pieces.value = new T.DataTexture(data, sheet.cells, sheet.cells, T.RGBAFormat, T.UnsignedByteType)
    pieces.value.magFilter = T.LinearFilter
    pieces.value.minFilter = T.LinearMipmapNearestFilter
    pieces.value.generateMipmaps = true
    pieces.value.needsUpdate = true
  }
  const frame = new T.Vector4(t.west, t.north, 1 / (t.across * t.size), 1 / (t.down * t.size))
  const made = (form: 'afar' | 'close') => {
    const material = new T.MeshLambertMaterial()
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { farTones: { value: map }, farFrame: { value: frame }, farGrain: { value: grainTexture() }, farPieces: pieces })
      shadowed(shader, true)
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 farAt;\nvarying vec2 farOn;\nuniform vec4 farFrame;').replace('#include <project_vertex>', '#include <project_vertex>\nfarAt = position.xz;\nfarOn = (farAt - farFrame.xy) * farFrame.zw;')
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 farAt;\nvarying vec2 farOn;\nuniform sampler2D farTones;\nuniform sampler2D farGrain;\nuniform sampler2D farPieces;').replace('#include <map_fragment>', `{\n    ${forms[form]}\n    diffuseColor.rgb *= tone;\n  }`)
    }
    material.customProgramCacheKey = () => `far-ground-${form}`
    return material
  }
  const [afar, close] = [made('afar'), made('close')]
  return { afar, close, paint, dispose: () => (map.dispose(), pieces.value.dispose(), afar.dispose(), close.dispose()) }
}

/** A motorway's road is drawn this wide, and the widest streets of the city, which run both ways, a meter wider (far.py, WIDTH). */
const [broadRoad, avenue] = [13, 14]
/** And over the whole island only the streets this wide, which is more than a pixel there. */
const mainRoad = 10.5
/** How high a bridge stands over the land in its middle, in meters: room for the small boats that pass under it. */
const rise = 3.2

/** The tones of the walls: what color each is was not read, so they are the pale stuccos the landing's have, by chance (bayshore.ts). */
export const walls = ['#e2dccf', '#d9d4c8', '#dfd8c8', '#d5d1c8', '#e3dfd5', '#d8cfbf', '#cdcac3']
/** Half of a wall's own tone, and the rest the roof's: a dark tower is not white below. */
const taken = 0.3
/** And of the towers, some of which are glass more than wall. */
export const towers = ['#d9d4c8', '#c3c4bf', '#aeb5b5', '#d3c9b8', '#b9bdba', '#cfcabd', '#a3a9a8']
const towering = 45
/** From what height a wall has windows drawn on it, and how high the rows of them are, by what a building is like: a house, an apartment house, an office. */
const windowed = 3.2
/** What share of the buildings have lights on after dark, of the high ones and of the rest. All of them, and from afar the city is one glow. */
const awake = [0.62, 0.3]
/** How many bays and storeys the sheet of panes holds before it repeats. */
const panes = 4
/**
 * Four bays of four storeys, drawn over and over on every wall with windows: panes darker than their wall, no two of one tone, two of them left
 * out, and the wall round them white, so that it keeps its own tone. From afar it is one even shade. Read along a row of it alone the panes are
 * one band of glass along each storey, and read up it alone they are strips of glass from the ground to the roof: `dressed` picks which.
 */
function paneMap() {
  const each = 16,
    n = each * panes
  const data = new Uint8Array(n * n * 4).fill(255)
  for (let b = 0; b < panes; b++)
    for (let a = 0; a < panes; a++) {
      if ((a === 2 && b === 1) || (a === 0 && b === 3)) continue
      const tone = 0.86 + 0.3 * chance(a, b, 91)
      for (let j = 4; j < 12; j++) for (let i = 4; i < 12; i++) data.set([158, 171, 176].map((v) => Math.min(255, Math.round(v * tone))), ((b * each + j) * n + a * each + i) * 4)
    }
  const map = new T.DataTexture(data, n, n, T.RGBAFormat, T.UnsignedByteType)
  // A corner of a wall says in bytes how many halves of a bay along it is, and of a storey up.
  map.repeat.set(0.5 / panes, 0.5 / panes)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  // Walls are seen aslant more often than not, and the lit panes of one would run together into a glowing sheet.
  map.anisotropy = 4
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}
/** How the windows of a building lie: in rows of single panes, in bands along each storey, in strips up the wall, and how wide a bay and how high a storey is. */
type Dress = { across: boolean; up: boolean; bay: number; storey: number }
/** What windows a building has. Nothing of them was read: they are what a building of its size and roof ordinarily has. */
export function dressed(b: Block, seed: number): Dress | undefined {
  if (kinds[b.kind] === 'p' || b.high < windowed) return undefined
  if (kinds[b.kind] === 'h') return { across: true, up: false, bay: 7, storey: b.high }
  if (kinds[b.kind] === 'g') return { across: true, up: true, bay: 3.2 + seed * 1.6, storey: 3 }
  // A low one with a flat roof is a shop, a school or an office: bands of glass, or wide windows. A tower is as often of glass strips or bands as of single panes.
  const style = b.high > towering ? (seed < 0.4 ? 'bands' : seed < 0.7 ? 'strips' : 'panes') : b.high > 14 ? (seed < 0.3 ? 'bands' : 'panes') : seed < 0.5 ? 'bands' : 'panes'
  return { across: style !== 'bands', up: style !== 'strips', bay: style === 'strips' ? 2.8 : 3.4 + ((seed * 7) % 1) * 1.8, storey: b.high > 14 ? 3.4 : 3.9 }
}
/** From what height a block throws a shadow that is worth drawing. */
export const casting = 8.5
/** And from what height one does in a view of the whole island. */
const shadedFrom = 14
/** What of the buildings is drawn over the whole island: those this high, and the roofs of those this large, in meters and square meters. */
export const whole = { high: 24, large: 900 }
/** From how many pixels to the meter the small houses and the trees are drawn. Under it a house is two or three pixels. */
export const housesFrom = 0.24
/** From how many a low house has walls, which stand a pixel or two high under that, and the ground is drawn piece by piece and is not the picture of it. */
export const wallsFrom = 0.5
/** From how many the blocks take shadows and those under `whole.high` throw one, and the trees and the rails are drawn: a crown is two pixels there and in the picture of the ground already, and a rail is one. */
export const shadedIn = 0.4
/** From how many the grain of the walls and the ground is seen. */
const grainFrom = 0.8
/** And from how many the balustrade along the water, which is a meter high. */
const railsFrom = 1.1
/** The side of a square of buildings, in meters. */
export const side = 1200
/** How many buildings are made in one piece of the work, a few milliseconds' worth. */
const atOnce = 150
/** How steep an ordinary pitched roof is: how much it rises over a meter. */
const pitch = 0.44

const area = (ring: XZ[]) => ring.reduce((sum, [x, z], i) => sum + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * z, 0) / 2

/** The corners of a piece of the city, in the bytes they need and no more, and the faces between them. */
class Heap {
  private room = 2048
  private places = new Float32Array(this.room * 3)
  private normals = new Int8Array(this.room * 4)
  private shades = new Uint8Array(this.room * 4)
  private bays = new Uint8Array(this.room * 4)
  private panes = new Uint8Array(this.room * 2)
  private at = 0
  private readonly index: number[] = []
  /** The walls that go after all the rest, which a view from far off leaves out: those of the middling buildings, and then those of the low ones. */
  private readonly walls: [number[], number[]] = [[], []]
  /** How many corners its faces have so far, without the walls that go last. */
  get length() {
    return this.index.length
  }
  /** And how many the walls of the middling buildings have. */
  get walled() {
    return this.walls[0].length
  }
  /** Written straight into the arrays the card is given, which are made twice as long when they are full. */
  private put(x: number, y: number, z: number, n: readonly [number, number, number], rgb: readonly number[], u = 0, v = 0, seed = 0, across = 0, up = 0) {
    if (this.at === this.room) {
      this.room *= 2
      const longer = <A extends Float32Array | Int8Array | Uint8Array>(from: A, each: number) => {
        const to = new (from.constructor as new (n: number) => A)(this.room * each)
        to.set(from)
        return to
      }
      this.places = longer(this.places, 3)
      this.normals = longer(this.normals, 4)
      this.shades = longer(this.shades, 4)
      this.bays = longer(this.bays, 4)
      this.panes = longer(this.panes, 2)
    }
    const i = this.at++
    this.places[i * 3] = x
    this.places[i * 3 + 1] = y
    this.places[i * 3 + 2] = z
    for (let k = 0; k < 3; k++) {
      this.normals[i * 4 + k] = n[k]
      this.shades[i * 4 + k] = rgb[k]
    }
    this.shades[i * 4 + 3] = 255
    this.bays[i * 4] = u
    this.bays[i * 4 + 1] = v
    this.bays[i * 4 + 2] = seed
    this.panes[i * 2] = across
    this.panes[i * 2 + 1] = up
    return i
  }
  /** A building: `plain` with every wall in one piece, or no more than its roof, or whole with its walls among those that go last, the middling (1) or the low ones (2). */
  block(b: Block, base: number, roofs: number[][], stuccos: number[][], glazed: number[][], form: 'whole' | 'plain' | 'roof' = 'whole', walls: 0 | 1 | 2 = 0) {
    // Every ring goes one way round, so that each side is drawn from outside only.
    const ring = area(b.ring) > 0 ? b.ring : [...b.ring].reverse()
    const [k, l] = [Math.round(ring[0][0] * 2), Math.round(ring[0][1] * 2)]
    const roof = roofs[b.roof]
    const its = b.high > towering ? glazed : stuccos
    const stucco = its[Math.floor(chance(k, l, 71) * its.length)]
    const wall = stucco.map((v, i) => Math.round(v + (roof[i] - v) * taken))
    const seed = Math.floor(chance(k, l, 72) * 255)
    const pitched = kinds[b.kind] === 'g' && ring.length === 4 && form === 'whole'
    // The height that was read is of the middle of the roof: a pitched one begins lower and ends higher.
    const [long0, long1] = [Math.hypot(ring[1][0] - ring[0][0], ring[1][1] - ring[0][1]), Math.hypot(ring[2][0] - ring[1][0], ring[2][1] - ring[1][1])]
    const rise = pitched ? Math.min((Math.min(long0, long1) / 2) * pitch, b.high * 0.5) : 0
    const high = b.high - rise * 0.5
    const top = base + high
    const dress = form === 'roof' ? undefined : dressed(b, chance(k, l, 74))
    const lights = dress && chance(k, l, 73) < (b.high > 20 ? awake[0] : awake[1])
    // The lamps of a wall go by eights of storeys, so that a tower has more than one such stretch of wall, one on the other.
    const slices = lights && b.high > 30 && form === 'whole' ? Math.min(4, Math.ceil(b.high / 27)) : 1
    const each = high / slices
    for (let i = 0; form !== 'roof' && i < ring.length; i++) {
      const [p, q] = [ring[i], ring[(i + 1) % ring.length]]
      const long = Math.hypot(q[0] - p[0], q[1] - p[1])
      if (long < 0.3) continue
      const n = [Math.round((127 * (q[1] - p[1])) / long), 0, Math.round((-127 * (q[0] - p[0])) / long)] as const
      const bays = dress && long > dress.bay * 1.2 ? Math.max(1, Math.round((long - 1) / dress.bay)) : 0,
        storeys = dress ? Math.max(1, Math.round(each / dress.storey)) : 0
      // Each building begins at another place in the sheet. Along a band and up a strip it is read down the middle of a pane. In halves of a bay, for they are bytes.
      const [u, v] = [(seed + i) % panes, (seed >> 3) % panes]
      const at = (a: number, c: number): [number, number] => (dress && bays ? [dress.across ? Math.min(255, (u + a * bays) * 2) : 3, dress.up ? Math.min(255, (v + c * storeys) * 2) : 1] : [0, 0])
      // A house is lit at its two ends: its long sides stand close to the next house, and all that is seen of them is a sliver.
      const rooms = lights && !(pitched && long > Math.min(long0, long1) + 0.5) ? baysOf(long, each) : undefined
      const [a, c] = rooms ? [bayBytes(-0.15, 0), bayBytes(rooms.bays + 0.15, rooms.storeys)] : none
      for (let s = 0; s < slices; s++) {
        const low = base + each * s
        const [from, to] = [at(0, s), at(1, s + 1)]
        const first = this.put(p[0], low, p[1], n, wall, a[0], a[1], seed + s, from[0], from[1])
        this.put(p[0], low + each, p[1], n, wall, a[0], c[1], seed + s, from[0], to[1])
        this.put(q[0], low + each, q[1], n, wall, c[0], c[1], seed + s, to[0], to[1])
        this.put(q[0], low, q[1], n, wall, c[0], a[1], seed + s, to[0], from[1])
        ;(walls ? this.walls[walls - 1] : this.index).push(first, first + 1, first + 2, first, first + 2, first + 3)
      }
    }
    if (rise) {
      this.pitched(long0 >= long1 ? ring : [ring[1], ring[2], ring[3], ring[0]], top, rise, chance(k, l, 75) < 0.5, roof, wall)
      return
    }
    const first = this.at
    for (const [x, z] of ring) this.put(x, top, z, up, roof)
    const faces = ring.length === 4 ? flat4 : T.ShapeUtils.triangulateShape(ring.map(([x, z]) => new T.Vector2(x, z)), [])
    for (const [i, j, m] of faces) this.index.push(first + i, first + m, first + j)
  }
  /** A pitched roof over four corners, the first two along its length: with a gable at either end, or a slope there too. */
  private pitched([a, b, c, d]: XZ[], top: number, rise: number, gabled: boolean, roof: number[], wall: number[]) {
    const [long, wide] = [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1])]
    const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
    const inward = gabled ? 0 : Math.min(wide / 2, long / 2 - 0.2)
    const ends = [[a, d, inward], [b, c, -inward]].map(([p, q, t]) => {
      const [[x, z], [x1, z1]] = [p, q] as [XZ, XZ]
      return [(x + x1) / 2 + ux * (t as number), (z + z1) / 2 + uz * (t as number)] as XZ
    })
    const y = top + rise
    /** A slope that falls toward the side from `p` to `q`, up to the points of the ridge over it. */
    const slope = (p: XZ, q: XZ, over: XZ[], run: number, rgb: number[]) => {
      const side = Math.hypot(q[0] - p[0], q[1] - p[1])
      const steep = Math.hypot(rise, run)
      const n = run ? ([Math.round((127 * (q[1] - p[1]) * rise) / side / steep), Math.round((127 * run) / steep), Math.round((-127 * (q[0] - p[0]) * rise) / side / steep)] as const) : ([Math.round((127 * (q[1] - p[1])) / side), 0, Math.round((-127 * (q[0] - p[0])) / side)] as const)
      const first = this.put(p[0], top, p[1], n, rgb)
      for (const r of over) this.put(r[0], y, r[1], n, rgb)
      this.put(q[0], top, q[1], n, rgb)
      for (let i = 1; i <= over.length; i++) this.index.push(first, first + i, first + i + 1)
    }
    slope(a, b, ends, wide / 2, roof)
    slope(b, c, [ends[1]], inward, gabled ? wall : roof)
    slope(c, d, [ends[1], ends[0]], wide / 2, roof)
    slope(d, a, [ends[0]], inward, gabled ? wall : roof)
  }
  /** A tank of the port: its wall round, and its top a very flat cone. */
  tank(x: number, z: number, r: number, high: number, base: number, roof: number[]) {
    const n = r > 9 ? 16 : 10
    const wall = roof.map((v) => Math.round(v + (222 - v) * 0.4))
    const middle = this.put(x, base + high + 0.4, z, up, roof)
    for (let i = 0; i <= n; i++) {
      const [u, v] = [Math.cos((i / n) * Math.PI * 2), Math.sin((i / n) * Math.PI * 2)]
      const out = [Math.round(u * 127), 0, Math.round(v * 127)] as const
      const first = this.put(x + u * r, base, z + v * r, out, wall)
      this.put(x + u * r, base + high, z + v * r, out, wall)
      this.put(x + u * r, base + high, z + v * r, up, roof)
      if (!i) continue
      this.index.push(first - 3, first - 2, first + 1, first - 3, first + 1, first, middle, first + 2, first - 1)
    }
  }
  /** An open basin: its walls, what stands in it, and the rim and the walks between its bays, which are under a pixel over the whole island and there only make it paler. */
  basin([high, x, z, long, deep, turn, bays, rows, tone]: FarData['basins'][number], base: number, rim: number[], walks = true) {
    const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)]
    const [a, b] = [long / 4, deep / 4]
    const at = (u: number, v: number, y: number): [number, number, number] => [x / 2 + u * c - v * s, y, z / 2 + u * s + v * c]
    const top = base + high / 2
    const ring: XZ[] = [[-a, -b], [a, -b], [a, b], [-a, b]]
    ring.forEach(([u, v], i) => {
      const [p, q] = ring[(i + 1) % 4]
      const out = [Math.sign(q - v), -Math.sign(p - u)]
      this.quad([at(u, v, base), at(u, v, top), at(p, q, top), at(p, q, base)], [Math.round(127 * (out[0] * c - out[1] * s)), 0, Math.round(127 * (out[0] * s + out[1] * c))], rim)
    })
    const dark = bytesOf(tone)
    this.quad([at(-a, -b, top), at(-a, b, top), at(a, b, top), at(a, -b, top)], up, walks ? dark : dark.map((v, k) => Math.round(v * 0.6 + rim[k] * 0.4)))
    if (!walks) return
    const walk = (u0: number, v0: number, u1: number, v1: number, over: number) => this.quad([at(u0, v0, top + over), at(u0, v1, top + over), at(u1, v1, top + over), at(u1, v0, top + over)], up, rim)
    for (let i = 0; i <= bays; i++) {
      const u = -a + 0.6 + ((2 * a - 1.2) * i) / bays
      walk(u - 0.6, -b, u + 0.6, b, 0.12)
    }
    for (let i = 0; i <= rows; i++) {
      // The walk down the middle is a road.
      const half = i && i < rows ? (rows === 2 ? 2.2 : 0.7) : 0.7
      const v = -b + half + ((2 * b - 2 * half) * i) / rows
      walk(-a, v - half, a, v + half, 0.2)
    }
  }
  /** A boat at its dock: a hull that narrows to the bow, and a cabin. */
  boat([x, z, long, wide, turn]: number[], roofs: number[][]) {
    const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)]
    const at = (u: number, v: number): XZ => [(x + u * long * c - v * wide * s) / 2, (z + u * long * s + v * wide * c) / 2]
    const solid = (ring: XZ[], low: number, high: number, side: number[], deck: number[]) => {
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length]
        const run = Math.hypot(q[0] - p[0], q[1] - p[1])
        this.quad([[p[0], low, p[1]], [p[0], high, p[1]], [q[0], high, q[1]], [q[0], low, q[1]]], [Math.round((127 * (q[1] - p[1])) / run), 0, Math.round((-127 * (q[0] - p[0])) / run)], side, true)
      })
      const first = this.at
      for (const p of ring) this.put(p[0], high, p[1], up, deck)
      for (let i = 2; i < ring.length; i++) this.index.push(first, first + i, first + i - 1)
    }
    const [white, blue] = roofs
    const deep = wide > 7 ? 1.5 : 1.15
    solid([at(-0.5, -0.46), at(0.14, -0.5), at(0.5, 0), at(0.14, 0.5), at(-0.5, 0.46)], waterLevel - 0.2, waterLevel + deep, chance(x, z, 81) < 0.24 ? blue : white, white)
    solid([at(-0.3, -0.33), at(0.1, -0.3), at(0.1, 0.3), at(-0.3, 0.33)], waterLevel + deep, waterLevel + deep + 1.2, blue, white)
  }
  /** A piece of a street, or of the side of a bridge: its corners in order round it, counterclockwise from where it is seen. A `low` one goes last, with the walls of the low buildings. */
  quad(corners: [number, number, number][], n: readonly [number, number, number], rgb: number[], low = false) {
    const first = this.at
    for (const [x, y, z] of corners) this.put(x, y, z, n, rgb)
    ;(low ? this.walls[1] : this.index).push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  /** Level ground: its corners and the faces between them. */
  level(corners: readonly XZ[], faces: ArrayLike<number>, y: number, rgb: number[]) {
    const first = this.at
    for (const [x, z] of corners) this.put(x, y, z, up, rgb)
    for (let i = 0; i < faces.length; i++) this.index.push(first + faces[i])
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(this.places.slice(0, this.at * 3), 3))
    g.setAttribute('normal', new T.BufferAttribute(this.normals.slice(0, this.at * 4), 4, true))
    g.setAttribute('color', new T.BufferAttribute(this.shades.slice(0, this.at * 4), 4, true))
    g.setAttribute('bay', new T.BufferAttribute(this.bays.slice(0, this.at * 4), 4))
    g.setAttribute('uv', new T.BufferAttribute(this.panes.slice(0, this.at * 2), 2))
    const index = this.index.concat(...this.walls)
    g.setIndex(new T.BufferAttribute(this.at > 65535 ? new Uint32Array(index) : new Uint16Array(index), 1))
    g.computeBoundingSphere()
    return g
  }
}
const up = [0, 127, 0] as const
const flat4 = [[0, 1, 2], [0, 2, 3]]
const quad = [0, 1, 2, 0, 2, 3]
const none = [[0, 0], [0, 0]]
/** A color as the bytes a vertex carries, in linear light. */
const bytesOf = (hex: string) => {
  const c = new T.Color(hex)
  return [c.r, c.g, c.b].map((v) => Math.round(v * 255))
}

/** One stretch of a street: its two edges at either end, in the order they are drawn, which way its face looks where it is the upright side of a bridge or a dock, its tone, and whether it stands over the ground. */
type Stretch = { corners: [number, number, number][]; side?: readonly [number, number, number]; tone: number; over: boolean; main: boolean; rail?: boolean }
/** Every street and rail as stretches with their corners mitred, the bridges with a gentle rise and a side to either hand, the docks over the water, and the courts and pools. */
export function* stretches(data: Pick<FarData, 'streets' | 'bridges' | 'rails' | 'docks' | 'courts'>, top: number): Generator<Stretch, void> {
  for (const [lines, what] of [[data.streets, 'street'], [data.bridges, 'bridge'], [data.rails, 'rail'], [data.docks, 'dock'], [data.courts, 'court']] as const)
    for (const flat of lines) {
      const over = what === 'bridge'
      const half = flat[0] / 2,
        motorway = (what === 'street' || over) && flat[0] >= broadRoad && flat[0] !== avenue,
        tone = flat[1],
        high = top + lies[what === 'rail' || what === 'dock' || what === 'court' ? what : motorway ? 'motorway' : 'street'],
        main = (what === 'street' || over) && flat[0] >= mainRoad
      let line = plan(flat, 2).filter(([x, z], i, all) => !i || Math.hypot(x - all[i - 1][0], z - all[i - 1][1]) > 0.5)
      if (line.length < 2) continue
      const long = line.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0)
      if (over) {
        // In short pieces, for the rise.
        const whole = line
        line = [whole[0], ...whole.slice(1).flatMap((q, i): XZ[] => {
          const p = whole[i]
          const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 18))
          return Array.from({ length: n }, (_, k): XZ => [p[0] + ((q[0] - p[0]) * (k + 1)) / n, p[1] + ((q[1] - p[1]) * (k + 1)) / n])
        })]
      }
      const way = (i: number): XZ => {
        const [p, q] = [line[i], line[i + 1]]
        const run = Math.hypot(q[0] - p[0], q[1] - p[1])
        return [(q[0] - p[0]) / run, (q[1] - p[1]) / run]
      }
      let gone = 0
      const edges = line.map((p, i): [number, number, number][] => {
        const [a, b] = [way(Math.max(0, i - 1)), way(Math.min(line.length - 2, i))]
        if (i) gone += Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1])
        const [u, v] = [a[0] + b[0], a[1] + b[1]]
        // At a corner the edges meet on the line that halves it, and at a hairpin they are left square.
        const size = Math.hypot(u, v)
        const [n, m] = size < 0.6 ? [-b[1], b[0]] : [-v / size, u / size]
        const out = half / Math.max(0.5, Math.abs(n * -b[1] + m * b[0]))
        // A bridge comes up from the one bank and goes down to the other, in no more of a hump than its length allows.
        const y = high + (over ? Math.min(rise, long * 0.03) * Math.sin(Math.PI * Math.min(1, gone / long)) ** 0.8 : 0)
        return [[p[0] + n * out, y, p[1] + m * out], [p[0] - n * out, y, p[1] - m * out]]
      })
      for (let i = 0; i + 1 < edges.length; i++) {
        const [[a, b], [c, d]] = [edges[i], edges[i + 1]]
        yield { corners: [a, c, d, b], tone, over: over || what === 'dock', main, rail: what === 'rail' }
        if (!over && what !== 'dock') continue
        const [u, v] = way(i)
        const deep = over ? 1.1 : 0.7
        const low = (p: [number, number, number]): [number, number, number] => [p[0], p[1] - deep, p[2]]
        yield { corners: [low(a), low(c), c, a], side: [Math.round(-v * 127), 0, Math.round(u * 127)], tone, over: true, main }
        yield { corners: [low(d), low(b), b, d], side: [Math.round(v * 127), 0, Math.round(-u * 127)], tone, over: true, main }
      }
    }
}
/** How far over the land each thing that lies on it is drawn, in meters: the pieces of ground, then the rails, the streets and the motorways, so that where two cross it is always the same one that is seen. */
const lies = { lot: 0.03, court: 0.045, rail: 0.06, street: 0.09, motorway: 0.12, dock: 0.3 }

/** Whether any of a square can be seen in a view, or throws its shadow into it: the box round it against the view's own two directions. */
function within(frame: Frame, box: T.Box3, center: T.Vector3) {
  const turn = (frame.bearing * Math.PI) / 180
  const [c, s] = [Math.cos(turn), Math.sin(turn)]
  const [dx, dz] = [(box.min.x + box.max.x) / 2 - center.x, (box.min.z + box.max.z) / 2 - center.z]
  const [hx, hz] = [(box.max.x - box.min.x) / 2, (box.max.z - box.min.z) / 2]
  const lean = box.max.y * Math.tan((Math.min(80, frame.tilt) * Math.PI) / 180),
    thrown = Math.hypot(...(frame.fall ?? [0, 0])) * box.max.y
  const wide = Math.abs(hx * c) + Math.abs(hz * s) + frame.across * 1.05 + thrown,
    deep = Math.abs(hx * s) + Math.abs(hz * c) + frame.deep * 1.05 + thrown
  const away = dx * s - dz * c
  return Math.abs(dx * c + dz * s) < wide && away < deep && away > -deep - lean
}

/** Level ground: nothing but its corners and the way up. */
function level(positions: number[]) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(positions), 3))
  g.setAttribute('normal', new T.BufferAttribute(new Int8Array((positions.length / 3) * 4).map((_, i) => (i % 4 === 1 ? 127 : 0)), 4, true))
  return g
}

/** The ground as it lies: corners with a tone and what they are of, and the faces between them. */
class Floor {
  private readonly places: number[] = []
  private readonly shades: number[] = []
  private readonly finish: number[] = []
  private readonly index: number[] = []
  get length() {
    return this.index.length
  }
  lay(corners: readonly (readonly [number, number])[], faces: ArrayLike<number>, y: number, rgb: number[], made: Finish) {
    const first = this.finish.length
    const which = stuffs.indexOf(made)
    for (const [x, z] of corners) {
      this.places.push(x, y, z)
      this.shades.push(rgb[0], rgb[1], rgb[2], 255)
      this.finish.push(which)
    }
    for (let i = 0; i < faces.length; i++) this.index.push(first + faces[i])
  }
  geometry() {
    const g = new T.BufferGeometry()
    const count = this.finish.length
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.places), 3))
    g.setAttribute('normal', new T.BufferAttribute(new Int8Array(count * 4).map((_, i) => (i % 4 === 1 ? 127 : 0)), 4, true))
    g.setAttribute('color', new T.BufferAttribute(new Uint8Array(this.shades), 4, true))
    g.setAttribute('stuff', new T.BufferAttribute(new Uint8Array(this.finish), 1))
    g.setIndex(new T.BufferAttribute(count > 65535 ? new Uint32Array(this.index) : new Uint16Array(this.index), 1))
    g.computeBoundingSphere()
    return g
  }
}
/** A piece of ground cut into faces: its corners, the outline and then the holes, and three of them to a face, seen from above. */
export function faced(rings: XZ[][]): { corners: XZ[]; faces: Uint16Array } {
  const corners = rings.flat()
  const found = T.ShapeUtils.triangulateShape(rings[0].map(([x, z]) => new T.Vector2(x, -z)), rings.slice(1).map((ring) => ring.map(([x, z]) => new T.Vector2(x, -z))))
  const faces = new Uint16Array(found.length * 3)
  found.forEach(([i, j, k], n) => {
    const [a, b, c] = [corners[i], corners[j], corners[k]]
    const over = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0
    faces.set(over ? [i, j, k] : [i, k, j], n * 3)
  })
  return { corners, faces }
}

/** How far apart the lamps along a street stand, and how high: nobody mapped them, and these are ordinary. */
const lamped = { apart: 58, high: 9 }
/** How many trees are made into one group, which a view draws whole or not at all. */
const grove = 1100

/** The city on the far shores, its ground at `top`: `land` is the corners of the land that is there at once, and `prepare` makes the rest, a piece at a time. */
export function farCity(data: FarData, top: number, land: number[]) {
  const group = new T.Group()
  group.name = 'far city'
  const ground = groundMaterials(data)
  // After what stands and lies on it, so that ground which is not seen is not shaded for nothing.
  const laid = new T.Mesh(level(land), ground.afar)
  laid.name = 'far land'
  laid.renderOrder = 0.42
  laid.matrixAutoUpdate = false
  laid.raycast = () => {}
  group.add(laid)
  const sheetOfPanes = paneMap()
  const built = surfaced(new T.MeshLambertMaterial({ vertexColors: true, map: sheetOfPanes }))
  const paved = surfaced(new T.MeshLambertMaterial({ vertexColors: true }), { flat: true })
  // Over the whole island a plain material does by day: the grain and the panes are finer than a pixel, and cost as much as all the rest of the city.
  const simple = new T.MeshLambertMaterial({ vertexColors: true })
  // From a little nearer the panes are seen, and the grain not yet.
  const paned = new T.MeshLambertMaterial({ vertexColors: true, map: sheetOfPanes })
  type Square = { box: T.Box3; meshes: T.Mesh[] }
  const squaresDrawn: Square[] = []
  const patches = new T.Group()
  patches.name = 'far blocks'
  const floors = new T.Group()
  floors.name = 'far ground'
  group.add(patches, floors)
  type Greens = { box: T.Box3; trees: ReturnType<typeof flora> }
  const groves: Greens[] = []
  let outline: T.Mesh | undefined,
    rails: T.Mesh | undefined,
    triangles = 0,
    houses = false,
    plainly = false,
    widely = false

  type Ends = { stand: number; tall: number; high: number; few: number; shades: number; least?: number }
  type Held = { blocks: Block[]; tanks: FarData['tanks']; basins: FarData['basins']; roads: Stretch[]; boats: number[][]; lots: (Lot & { corners: XZ[]; faces: Uint16Array })[] }
  const [roofs, stuccos, glazed, tones, ribbons] = [data.roofs, walls, towers, data.tones, data.ribbons].map((all) => all.map(bytesOf))
  const hulls = ['#e4e1d8', '#5d7280'].map(bytesOf)
  const base = top - 0.05
  /** How much of a piece is drawn from so far off. */
  const cut = ({ geometry, userData }: T.Mesh) => geometry.setDrawRange(0, plainly ? (widely ? userData.least : userData.few) : Infinity)
  /** A piece of the city as one mesh. `ends` are how many of its faces' corners come before what throws a shadow, before what throws none from far off, before what is not drawn from there, and before what never throws one, and `least` before what is not drawn in a view of the whole island. */
  function piece(geometry: T.BufferGeometry, material: T.Material, into: T.Group, ends?: Ends) {
    const mesh = new T.Mesh(geometry, material)
    mesh.name = into.name
    mesh.receiveShadow = true
    mesh.matrixAutoUpdate = false
    mesh.visible = false
    mesh.raycast = () => {}
    if (ends && ends.shades > ends.stand) {
      mesh.castShadow = mesh.userData.casts = true
      mesh.onBeforeShadow = () => geometry.setDrawRange(ends.stand, (widely ? ends.tall : plainly ? ends.high : ends.shades) - ends.stand)
      mesh.onAfterShadow = () => cut(mesh)
    }
    Object.assign(mesh.userData, { few: ends?.few ?? Infinity, least: ends?.least ?? ends?.few ?? Infinity })
    cut(mesh)
    triangles += geometry.index!.count / 3
    into.add(mesh)
    return mesh
  }
  const tank = (heap: Heap, [x, z, r, high, tone]: FarData['tanks'][number]) => heap.tank(x / 2, z / 2, r / 2, high / 2, base, roofs[tone])
  const road = (heap: Heap, { corners, side, tone }: Stretch) => heap.quad(corners, side ?? up, ribbons[tone], !!side)
  /**
   * One square of the city. The faces of what stands on it lie in the order they are wanted: what throws no shadow, then the high
   * buildings whole, the roofs of the middling ones, their walls, and the walls of the low ones. So from far off the walls are left out,
   * and only the high ones throw a shadow, by drawing less of the one mesh.
   */
  function* square({ blocks, tanks, basins, roads, lots, boats }: Held): Generator<undefined, void> {
    const heap = new Heap(),
      floor = new Floor()
    const lay = (r: Stretch) => floor.lay(r.corners.map(([x, , z]): XZ => [x, z]), quad, r.corners[0][1], ribbons[r.tone], 'plain')
    let n = 0
    const blocksIn = function* (from: number, to: number, walls: 0 | 1 | 2) {
      for (const b of blocks)
        if (b.high >= from && b.high < to) {
          heap.block(b, base, roofs, stuccos, glazed, 'whole', walls)
          if (!(++n % atOnce)) yield
        }
    }
    yield* blocksIn(0, casting, 2)
    for (const t of tanks) if (t[3] < casting * 2) tank(heap, t)
    for (const b of basins) heap.basin(b, base, bytesOf('#b4aea1'))
    for (const b of boats) heap.boat(b, hulls)
    for (const r of roads) {
      // What lies flat on the ground goes with the ground, and a bridge and a dock with what stands.
      if (r.over) road(heap, r)
      else if (!r.rail) lay(r)
    }
    const least = floor.length
    for (const r of roads) if (r.rail) lay(r)
    const stand = heap.length
    yield* blocksIn(whole.high, Infinity, 0)
    const tall = heap.length
    yield* blocksIn(shadedFrom, whole.high, 0)
    for (const t of tanks) if (t[3] >= casting * 2) tank(heap, t)
    const high = heap.length
    yield* blocksIn(casting, shadedFrom, 1)
    const ends = { stand, tall, high, few: heap.length, shades: heap.length + heap.walled }
    const few = floor.length
    yield
    for (const lot of lots) floor.lay(lot.corners, lot.faces, top + lies.lot, tones[lot.near], lot.made)
    yield
    const box = new T.Box3()
    const meshes: T.Mesh[] = []
    if (heap.length) meshes.push(piece(heap.geometry(), built, patches, ends))
    if (floor.length) {
      const mesh = piece(floor.geometry(), paved, floors, { stand: 0, tall: 0, high: 0, few, shades: 0, least })
      // After what stands on it.
      mesh.renderOrder = 0.4
      meshes.push(mesh)
    }
    for (const mesh of meshes) box.union(new T.Box3().setFromBufferAttribute(mesh.geometry.getAttribute('position') as T.BufferAttribute))
    if (meshes.length) squaresDrawn.push({ meshes, box })
  }
  /** The city over the whole island, in one piece: the towers and the main roads, and of the rest the large roofs, with no walls, which are under a pixel there. */
  function* abridged(squares: Held[]): Generator<undefined, void> {
    const heap = new Heap()
    for (const { blocks } of squares) for (const b of blocks) if (b.high >= whole.high) heap.block(b, base, roofs, stuccos, glazed, 'plain')
    for (const { blocks, tanks, basins, roads } of squares) {
      for (const r of roads) if (r.main && !r.side) road(heap, r)
      for (const b of blocks) if (b.high < whole.high && Math.abs(area(b.ring)) >= whole.large) heap.block(b, base, roofs, stuccos, glazed, 'roof')
      // Of a tank its roof, in eight corners.
      for (const [x, z, r, high, roof] of tanks)
        if ((Math.PI * r ** 2) / 4 >= whole.large) heap.block({ ring: Array.from({ length: 8 }, (_, i): XZ => [(x + r * Math.cos((i * Math.PI) / 4)) / 2, (z + r * Math.sin((i * Math.PI) / 4)) / 2]), high: high / 2, roof, kind: 2 }, base, roofs, stuccos, glazed, 'roof')
      for (const b of basins) heap.basin(b, base, bytesOf('#b4aea1'), false)
    }
    outline = piece(heap.geometry(), simple, patches)
    outline.receiveShadow = false
    outline.visible = !houses
  }
  /** Bayshore's balustrade where it runs on past the ground of the landing: its rail and the two sides of it. */
  function balustrade() {
    const heap = new Heap()
    const pale = bytesOf('#e6e1d3')
    for (const flat of data.balustrades) {
      const line = plan(flat, 2)
      for (let i = 0; i + 1 < line.length; i++) {
        const [p, q] = [line[i], line[i + 1]]
        const long = Math.hypot(q[0] - p[0], q[1] - p[1])
        if (long < 0.5) continue
        const [n, m] = [(-(q[1] - p[1]) / long) * 0.22, ((q[0] - p[0]) / long) * 0.22]
        const [low, high] = [top, top + 0.98]
        const at = ([x, z]: XZ, k: number, y: number): [number, number, number] => [x + n * k, y, z + m * k]
        const out = [Math.round((n / 0.22) * 127), 0, Math.round((m / 0.22) * 127)] as const
        heap.quad([at(p, 1, high), at(q, 1, high), at(q, -1, high), at(p, -1, high)], up, pale)
        heap.quad([at(p, 1, low), at(q, 1, low), at(q, 1, high), at(p, 1, high)], out, pale)
        heap.quad([at(q, -1, low), at(p, -1, low), at(p, -1, high), at(q, -1, high)], [-out[0], 0, -out[2]], pale)
      }
    }
    if (heap.length) rails = piece(heap.geometry(), built, patches)
  }

  /** The trees in groups that lie together, each with no more than a few milliseconds' work in it. */
  function* planted(plants: Plant[]): Generator<undefined, void> {
    const grow = function* (some: Plant[]): Generator<undefined, void> {
      if (some.length > grove) {
        const [xs, zs] = [some.map((p) => p.x), some.map((p) => p.z)].map((all) => all.sort((a, b) => a - b))
        const along = xs[xs.length - 1] - xs[0] > zs[zs.length - 1] - zs[0] ? 'x' : 'z'
        const middle = (along === 'x' ? xs : zs)[some.length >> 1]
        yield* grow(some.filter((p) => p[along] < middle))
        yield* grow(some.filter((p) => p[along] >= middle))
        return
      }
      if (!some.length) return
      const grown = flora(some, top, 0.0068)
      const trees: typeof grown = {
        ...grown,
        // From far off the shadow of a crown is a pixel or two, which the picture of the ground has under each of them already.
        detail: (...view) => {
          const changed = grown.detail(...view)
          for (const mesh of grown.group.children)
            if (plainly && mesh.castShadow) mesh.castShadow = !(mesh.userData.shades = true)
            else if (!plainly && mesh.userData.shades) mesh.castShadow = !(mesh.userData.shades = false)
          return changed
        },
      }
      trees.group.name = 'far trees'
      trees.group.visible = false
      const box = new T.Box3()
      for (const p of some) box.expandByPoint(new T.Vector3(p.x, 0, p.z)).expandByPoint(new T.Vector3(p.x, p.tall ?? p.size, p.z))
      box.expandByVector(new T.Vector3(8, 0, 8))
      groves.push({ box, trees })
      group.add(trees.group)
      yield
    }
    yield* grow(plants)
  }

  function* make(): Generator<undefined, void> {
    const squares = new Map<string, Held>()
    const inSquare = (x: number, z: number) => {
      // Past the pieces of ground there are only the long roads, in squares as broad as the city, none of which reaches over the island.
      const past = x < -2760 ? 'west' : z < -4000 ? 'north' : ''
      const broad = past ? side * 5 : side
      const key = past + Math.floor(x / broad) + ',' + Math.floor(z / broad)
      const held = squares.get(key) ?? { blocks: [], tanks: [], basins: [], roads: [], lots: [], boats: [] }
      squares.set(key, held)
      return held
    }
    for (const b of blocksOf(data)) inSquare(b.ring[0][0], b.ring[0][1]).blocks.push(b)
    for (const t of data.tanks) inSquare(t[0] / 2, t[1] / 2).tanks.push(t)
    for (const b of data.basins) inSquare(b[1] / 2, b[2] / 2).basins.push(b)
    for (const b of data.boats) inSquare(b[0] / 2, b[1] / 2).boats.push(b)
    yield
    let n = 0
    for (const lot of facesOf(data)) {
      const { rings } = lot
      const [xs, zs] = [0, 1].map((k) => rings[0].reduce(([a, b], p) => [Math.min(a, p[k]), Math.max(b, p[k])], [Infinity, -Infinity]))
      inSquare(Math.max(-2759, (xs[0] + xs[1]) / 2), Math.max(-3999, (zs[0] + zs[1]) / 2)).lots.push({ ...lot, ...faced(rings) })
      if (!(++n % atOnce)) yield
    }
    yield
    for (const r of stretches(data, top)) {
      inSquare((r.corners[0][0] + r.corners[2][0]) / 2, (r.corners[0][2] + r.corners[2][2]) / 2).roads.push(r)
      if (!(++n % (atOnce * 8))) yield
    }
    yield
    const plants = treesOf(data)
    yield
    ground.paint(yield* painted([...squares.values()].flatMap(({ lots }) => lots), [...squares.values()].flatMap(({ blocks }) => blocks), plants, data.tones, data.roofs))
    yield
    yield* abridged([...squares.values()])
    yield
    for (const held of squares.values()) {
      yield* square(held)
      yield
    }
    balustrade()
    yield
    yield* planted(plants)
  }
  const making = make()
  let done = false

  return {
    group,
    /** The buildings, for the shadow map to be told which are near a view (patches.ts, `castInto`). */
    patches,
    get triangles() {
      return triangles
    },
    /** Makes the next piece. True while there is another. */
    prepare() {
      if (!done) done = !!making.next().done
      return !done
    },
    /** Whether any of it lies in the view last told of. */
    get shown() {
      return !houses || squaresDrawn.some(({ meshes }) => meshes[0].visible)
    },
    /** Lamps along the main streets and the bridges, for the glow of them after dark. Where each stands was not read. */
    lamps(): Lamp[] {
      const out: Lamp[] = []
      for (const flat of [...data.streets, ...data.bridges]) {
        if (flat[0] < 9 || flat[2] < -2760 || flat[3] < -4000) continue
        const line = plan(flat, 2)
        let left = lamped.apart / 2
        for (let i = 0; i + 1 < line.length; i++) {
          const [p, q] = [line[i], line[i + 1]]
          const long = Math.hypot(q[0] - p[0], q[1] - p[1])
          for (; left < long; left += lamped.apart) {
            const [x, z] = [p[0] + ((q[0] - p[0]) * left) / long, p[1] + ((q[1] - p[1]) * left) / long]
            out.push({ id: `far-${out.length}`, form: 'cobra', head: [x, top + lamped.high, z], pool: [x, top + 0.2, z], reach: 13, size: 1.5 })
          }
          left -= long
        }
      }
      return out
    },
    /** The trees a view shows, in the groups that lie in it, to be told what of each is drawn (`flora`). */
    greens(frame: Frame | undefined, center: T.Vector3, reach = 500) {
      const near = !frame || (frame.sharp ?? 9) / packed.pixels >= shadedIn
      return groves.filter(({ box, trees }) => (trees.group.visible = near && (frame ? within(frame, box, center) : box.distanceToPoint(center) < reach))).map(({ trees }) => trees)
    },
    /**
     * What a view shows: the squares that lie in it, once a house is more than a few pixels. On the street, where there is no frame,
     * what is within its `reach`. Says whether the shadows have to be drawn again.
     */
    detail(frame: Frame | undefined, center: T.Vector3, reach = 500) {
      const sharp = (frame?.sharp ?? 9) / packed.pixels
      const near = !frame || sharp >= housesFrom
      let changed = near !== houses
      houses = near
      const few = near && !!frame && sharp < wallsFrom
      // In a view that takes in the whole island only the towers throw a shadow on the ground, and the blocks take none:
      // it is a pixel or two there, and costs as much to look up as the blocks to draw.
      const wide = near && !!frame && sharp < shadedIn
      if (few !== plainly || wide !== widely) {
        ;[plainly, widely] = [few, wide]
        changed = true
        for (const { meshes } of squaresDrawn) meshes.forEach(cut)
      }
      // After dark its windows are lit, which the plain materials know nothing of.
      const grained = !frame || sharp >= grainFrom || shared.atlasGlow.value > 0
      for (const { meshes } of squaresDrawn)
        for (const mesh of meshes) {
          mesh.material = mesh.parent === floors ? (grained ? paved : simple) : grained ? built : plainly ? simple : paned
          mesh.receiveShadow = !widely
        }
      // Over the whole island nothing here throws a shadow or takes one, as the plain land did not.
      laid.material = near && !plainly ? ground.close : ground.afar
      laid.receiveShadow = near
      if (outline) {
        outline.visible = !near
        // After dark its windows are lit.
        outline.material = shared.atlasGlow.value > 0 ? built : simple
      }
      const inView = (box: T.Box3) => (frame ? within(frame, box, center) : box.distanceToPoint(center) < reach)
      if (rails) rails.visible = near && sharp >= railsFrom && inView((rails.userData.box ??= new T.Box3().setFromBufferAttribute(rails.geometry.getAttribute('position') as T.BufferAttribute)))
      for (const { meshes, box } of squaresDrawn) {
        const seen = near && inView(box)
        if (seen !== meshes[0].visible) changed = true
        for (const mesh of meshes) mesh.visible = seen
      }
      return changed
    },
    dispose() {
      ground.dispose()
      built.dispose()
      paved.dispose()
      sheetOfPanes.dispose()
      simple.dispose()
      paned.dispose()
      for (const { trees } of groves) trees.dispose()
      for (const mesh of [laid, ...patches.children, ...floors.children] as T.Mesh[]) mesh.geometry.dispose()
    },
  }
}
