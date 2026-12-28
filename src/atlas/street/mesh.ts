import * as T from 'three'
import { local, type AtlasData } from '../geo'
import { buildings, type Drawn } from './fronts'
import { record } from './record'
import { appearance, furnished, signed } from './looks'
import { walls, type XY } from './outline'
import { depthAt, present } from '../../content/village'
import { surveyed } from '../../content/streetscape'
import { canopy, surroundings as around, type SceneBuilding } from '../../content/scene'
import { promenade } from './promenade'
import { above, nearest } from './roof'
import { outerWalls } from './steps'
import { crownOf, grade, raising, selection, standing, surrounding, type Detail } from './surround'
import { footing } from './photographed-houses'
import { drawn } from './models'
import { chance, flora, framed, grove, type Air, type Frame, type Plant } from '../flora'
import { scaleFigures } from './ground'
import { poolToday } from './waterside'
import { Tools, finishOf, stuffs, type Finish, type Model, type Letters, type Part } from './parts'
import { length, street, world, type V } from './route'
import { patched, patching } from '../patches'
import { finish, type Step, type Steps } from '../workshop'
import { bayBytes, baysOf, bay as bayRule, paneOf, sheer, surfaced } from '../surface'
import { cell, cellWidth, field, fit, inkGLSL, sheetWidth, shelves } from './letters'

/** What multiplies every sign's lettering: white by day, dimmed after dark. One colour for all of it, set by the scene. */
export const signLight = new T.Color(1, 1, 1)

// One shared sheet of lettering, kept as a distance field (letters.ts): sharp at any size, and one
// byte a texel. Source photographs never become web textures.
function lettering(signs: Letters[]) {
  // Each sign has a cell as wide for its height as the sign itself, so its letters are drawn at their true shape.
  const span = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  const { places, height } = shelves(signs.map(({ corners }) => cellWidth(span(corners[0], corners[1]) / Math.max(0.01, span(corners[0], corners[3])))))
  const canvas = document.createElement('canvas')
  canvas.width = sheetWidth
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff'
  const sheet = new Uint8Array(sheetWidth * height)
  const verts: number[] = [],
    uv: number[] = [],
    shades: number[] = []
  const tint = new T.Color()
  const m = cell.margin
  signs.forEach(({ corners, text, color }, i) => {
    const at = places[i]
    ctx.font = (text.includes('P A L M') ? '500' : 'bold') + ` ${Math.round(cell.high * fit.size)}px Arial, sans-serif`
    ctx.save()
    // A stroke that leaves the cell is cut at its edge, never drawn into the next sign's.
    ctx.beginPath()
    ctx.rect(at.x, at.y, at.width, at.height)
    ctx.clip()
    ctx.translate(at.x + at.width / 2, at.y + at.height / 2)
    // The words fill the sign from side to side, as they always have.
    ctx.scale(((at.width - 2 * m) * fit.across) / Math.max(1, ctx.measureText(text).width), 1)
    ctx.fillText(text, 0, cell.high * fit.drop)
    ctx.restore()
    // The field of this cell alone: its margin keeps a neighbour's letters out of it.
    const ink = ctx.getImageData(at.x, at.y, at.width, at.height).data
    const cover = new Uint8Array(at.width * at.height)
    for (let k = 0; k < cover.length; k++) cover[k] = ink[k * 4 + 3]
    const far = field(cover, at.width, at.height)
    for (let row = 0; row < at.height; row++) sheet.set(far.subarray(row * at.width, (row + 1) * at.width), (at.y + row) * sheetWidth + at.x)
    tint.set(color)
    for (const k of [0, 1, 2, 0, 2, 3]) {
      verts.push(...corners[k])
      // Corners run from the lower left, anticlockwise. The sheet's first row is the top of the canvas.
      // The sign shows its cell without the margin.
      uv.push((k === 1 || k === 2 ? at.x + at.width - m : at.x + m) / sheetWidth, (k < 2 ? at.y + at.height - m : at.y + m) / height)
      shades.push(tint.r, tint.g, tint.b)
    }
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
  const map = new T.DataTexture(sheet, sheetWidth, height, T.RedFormat, T.UnsignedByteType)
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = 4
  map.needsUpdate = true
  const material = new T.MeshBasicMaterial({ map, vertexColors: true, ...sheer })
  // Lettering takes no light of its own, so every sheet shares one tint, which the scene dims with the day.
  material.color = signLight
  // The sheet holds distances, not colours: the shader finds the letter's edge in it, and the colour is the sign's own.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', inkGLSL)
  }
  material.customProgramCacheKey = () => 'atlas-letters'
  return new T.Mesh(geo, material)
}

// The finishes the web scene tells apart. Stucco is matt, as is everything unnamed. Paint is a
// film on the ground, drawn in front of the surface it lies on.
const kinds = ['matt', 'brick', 'glass', 'metal', 'paint'] as const
const kindOf = (f?: Finish) => (f === 'brick' ? 1 : f === 'glass' ? 2 : f === 'metal' ? 3 : 0)
/** A paver on the ground, laid across the street: 200 mm by 100 mm. */
export const paver = { long: 0.2, wide: 0.1 }
/** Brick courses, 75 mm high and 225 mm long, as a tone laid over the wall colour. */
export const course = { long: 0.225, high: 0.075 }
/** How long the normal of a wall's outer face is written: its length is free, and by it the shader knows such a wall (`solid`). */
const outside = 2
/** Whether the corners of a face go round it the other way from the side it is seen from. */
function turned(a: V, b: V, c: V, way: V) {
  const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]]
  return (uy * vz - uz * vy) * way[0] + (uz * vx - ux * vz) * way[1] + (ux * vy - uy * vx) * way[2] < 0
}
// Triangles for one set of parts, grouped by finish, with the picking id of each triangle.
// The model is counted first and then written straight into the buffers the card is sent: a
// street or a square of the island is a few hundred thousand numbers, and gathering them in
// growing lists first was most of the time a new part of the map took to appear.
// With `gone`, each corner carries the day on which the building it belongs to is torn down, or -1 (the storm replay).
const triangles = (parts: Model, gone?: Gone) => finish(triangulating(parts, gone))
/** The most faces written in one step (../workshop.ts): two or three milliseconds of work. */
const batch = 4000
function* triangulating(parts: Model, gone?: Gone): Steps<{ geo: T.BufferGeometry; ids: number[] }> {
  const kindFor = (part: Part, color: string) => (part.lay === 'paint' ? 4 : part.lay === 'pavers' ? 1 : kindOf(finishOf(part, color)))
  // How many triangles of each finish, and the finish of every face in turn.
  const counts = kinds.map(() => 0)
  let faces = 0
  for (const part of parts) faces += part.faces.length
  const kindsOf = new Uint8Array(faces),
    stuffOf = new Uint8Array(faces)
  let f = 0,
    rested = 0
  /** Whether enough has been written since the last step ended for this one to end. */
  const tired = () => f - rested >= batch && ((rested = f), true)
  for (const part of parts) {
    if (tired()) yield
    // A part of one finish asks once: most parts are, and the question is not free.
    let last = '',
      kind = 0,
      made = 0
    for (const face of part.faces) {
      if (face[0] !== last) {
        kind = kindFor(part, (last = face[0]))
        made = Math.max(0, stuffs.indexOf(finishOf(part, last) ?? 'plain'))
      }
      stuffOf[f] = made
      kindsOf[f++] = kind
      counts[kind] += face[4] ? 2 : 1
    }
  }
  // Where each finish starts, in triangles: the groups lie one after another.
  const starts: number[] = []
  let total = 0
  for (const count of counts) {
    starts.push(total)
    total += count
  }
  const positions = new Float32Array(total * 9),
    shades = new Float32Array(total * 9),
    normals = new Float32Array(total * 9),
    uvs = new Float32Array(total * 6),
    // One byte a corner: 0, or a window's own number (surface.ts).
    panes = new Uint8Array(total * 3),
    // And one for what the surface is made of (parts.ts, `stuffs`), so that one material can draw them all.
    stuff = new Uint8Array(total * 3),
    // Three bytes a corner, only where a part asks for lit windows: along the wall, up it, and the wall's own number.
    bays = parts.some((p) => p.bays) ? new Uint8Array(total * 9) : undefined,
    days = gone && new Float32Array(total * 3).fill(-1),
    ids = new Array<number>(total)
  const next = starts.slice()
  const palette = new Map<string, T.Color>()
  const p = new T.Vector3(),
    n = new T.Vector3(),
    u = new T.Vector3(),
    v = new T.Vector3(),
    up = new T.Vector3(0, 1, 0)
  type Corner = readonly [number, number, number]
  yield
  f = rested = 0
  for (const part of parts) {
    if (tired()) yield
    const pavers = part.lay === 'pavers'
    const day = part.of === undefined ? undefined : gone?.(part.of)
    let face = 0,
      run = 0,
      window: { x: number; y: number; z: number; pane: number } | undefined
    for (const [color, a, b, c, d] of part.faces) {
      let tint = palette.get(color)
      if (!tint) palette.set(color, (tint = new T.Color(color)))
      const made = stuffOf[f],
        kind = kindsOf[f++]
      // The highest number is the last to be lit, and no share of the windows ever reaches it.
      // The lights of one window are drawn one after the other, and a lamp behind it lights them all: a pane close to the
      // first of its window takes that one's number. `reach` keeps a long band of windows from counting as one.
      let pane = 0
      if (kind === 2) {
        const [x, y, z] = c ? [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2] : a
        if (!window || Math.abs(y - window.y) > reach || Math.hypot(x - window.x, z - window.z) > reach) window = { x, y, z, pane: paneOf(part.id, face) }
        pane = part.vacant ? 255 : part.shop ? Math.ceil(window.pane / 3) : window.pane
      }
      // A plain wall standing on the ground, of a part that asks: where each corner is in its bays and storeys.
      const lit = bays && part.bays && kind === 0 && d ? wallBays(a, b, c, d, part.bays.floor) : undefined
      while (part.facings && run < part.facings.length && part.facings[run].to <= face) run++
      const known = part.facings?.[run]
      const looks = known && known.from <= face ? known : undefined
      face++
      if (kind === 1 && !pavers) {
        // Courses run level along the wall, whichever way it faces.
        const ux = b[0] - a[0],
          uy = b[1] - a[1],
          uz = b[2] - a[2],
          vx = c[0] - a[0],
          vy = c[1] - a[1],
          vz = c[2] - a[2]
        n.set(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx).normalize()
        u.crossVectors(up, n)
        if (u.lengthSq() < 1e-6) u.set(1, 0, 0)
        u.normalize()
        v.crossVectors(n, u)
        if (v.y < 0) v.negate()
      }
      const triangle = (a: Corner, b: Corner, c: Corner, i = 0, j = 1, k = 2) => {
        const t = next[kind]++
        if (lit) bays!.set([...lit[i], ...lit[j], ...lit[k]], t * 9)
        ids[t] = part.id
        if (day !== undefined) days!.fill(day, t * 3, t * 3 + 3)
        // The face's own normal on each of its corners: every surface in the model is flat.
        const ux = b[0] - a[0],
          uy = b[1] - a[1],
          uz = b[2] - a[2],
          vx = c[0] - a[0],
          vy = c[1] - a[1],
          vz = c[2] - a[2]
        let nx = uy * vz - uz * vy,
          ny = uz * vx - ux * vz,
          nz = ux * vy - uy * vx
        const size = Math.hypot(nx, ny, nz)
        if (looks) {
          // As its record says, on the side its corners go round.
          const side = (nx * looks.way[0] + ny * looks.way[1] + nz * looks.way[2] < 0 ? -1 : 1) * (looks.outer ? outside : 1)
          ;[nx, ny, nz] = [looks.way[0] * side, looks.way[1] * side, looks.way[2] * side]
        } else if (size > 0) {
          nx /= size
          ny /= size
          nz /= size
        }
        let at = t * 9,
          uv = t * 6
        if (pane) panes.fill(pane, t * 3, t * 3 + 3)
        if (made) stuff.fill(made, t * 3, t * 3 + 3)
        for (const corner of [a, b, c]) {
          positions[at] = corner[0]
          positions[at + 1] = corner[1]
          positions[at + 2] = corner[2]
          shades[at] = tint.r
          shades[at + 1] = tint.g
          shades[at + 2] = tint.b
          normals[at] = nx
          normals[at + 1] = ny
          normals[at + 2] = nz
          if (pavers) {
            // Courses run across the street, whatever way the street lies on the map.
            const [along, across] = street(corner[0], corner[2])
            uvs[uv] = across / (paver.long * 2)
            uvs[uv + 1] = along / (paver.wide * 4)
          } else if (kind === 1) {
            p.set(corner[0], corner[1], corner[2])
            uvs[uv] = p.dot(u) / (course.long * 2)
            uvs[uv + 1] = p.dot(v) / (course.high * 4)
          }
          at += 3
          uv += 2
        }
      }
      if (looks?.outer && turned(a, b, c, looks.way)) {
        triangle(a, c, b, 0, 2, 1)
        if (d) triangle(a, d, c, 0, 3, 2)
        continue
      }
      triangle(a, b, c)
      if (d) triangle(a, c, d, 0, 2, 3)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.BufferAttribute(shades, 3))
  geo.setAttribute('uv', new T.BufferAttribute(uvs, 2))
  geo.setAttribute('normal', new T.BufferAttribute(normals, 3))
  geo.setAttribute('glow', new T.BufferAttribute(panes, 1, true))
  geo.setAttribute('stuff', new T.BufferAttribute(stuff, 1))
  if (bays) geo.setAttribute('bay', new T.BufferAttribute(bays, 3))
  if (days) geo.setAttribute('aGone', new T.BufferAttribute(days, 1))
  counts.forEach((count, i) => {
    if (count) geo.addGroup(starts[i] * 3, count * 3, i)
  })
  return { geo, ids }
}

/** The day on which a building is torn down, by its id, for those that are. */
export type Gone = (id: string) => number | undefined

/** How far apart, in meters, the middles of two panes may lie and still belong to one window: a patio door is 2.4 m wide. */
const reach = 1.7

/**
 * The bytes for the four corners of a wall that may show lit windows (surface.ts): nothing unless
 * the face is an upright rectangle standing at or below `floor`, with room for a bay and a storey.
 * `a` and `b` are its foot, `c` over `b` and `d` over `a`. Bays are centred on the wall.
 */
export function wallBays(a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[], floor: number) {
  const same = (p: readonly number[], q: readonly number[]) => Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[2] - q[2]) < 1e-6
  if (a[1] !== b[1] || c[1] !== d[1] || a[1] > floor + 1e-6 || !same(a, d) || !same(b, c)) return
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]),
    high = c[1] - floor
  const room = baysOf(long, high)
  if (!room) return
  const wide = (long - 2 * bayRule.margin) / room.bays,
    from = -bayRule.margin / wide,
    to = (long - bayRule.margin) / wide,
    foot = ((a[1] - floor) / high) * room.storeys
  // The wall's own number, from where it stands: two walls never share one because their parts do.
  const seed = 1 + (Math.abs(Math.round(a[0] * 31 + a[2] * 57 + b[0] * 13 + b[2] * 7)) % 255)
  const corner = (along: number, up: number) => [...bayBytes(along, up), seed]
  return [corner(from, foot), corner(to, foot), corner(to, room.storeys), corner(from, room.storeys)]
}

let bricks: T.Texture | undefined
/** Two bricks by four courses in running bond: a tone over the wall colour, with darker joints. */
function brickwork() {
  // Shared by every brick wall and every visit: a disposed texture is uploaded again when next drawn.
  if (bricks) return bricks
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#b9b9b9'
  pen.fillRect(0, 0, 128, 128)
  // Fixed tones, so the wall looks the same on every visit.
  const tones = [246, 232, 252, 238, 228, 250, 240, 234]
  for (let row = 0; row < 4; row++)
    for (let i = -1; i < 2; i++) {
      const tone = tones[(row * 2 + i + 8) % 8]
      pen.fillStyle = `rgb(${tone},${tone},${tone})`
      pen.fillRect(i * 64 + (row % 2) * 32 + 2, row * 32 + 2, 60, 27)
    }
  bricks = new T.CanvasTexture(canvas)
  bricks.wrapS = bricks.wrapT = T.RepeatWrapping
  bricks.colorSpace = T.SRGBColorSpace
  bricks.anisotropy = 8
  return bricks
}
/**
 * One material for each finish, in the order of the geometry's groups. `surfaces` gives walls,
 * roofs, paving and glass the atlas's surfaces (surface.ts); a small repeated prop goes without,
 * as do brick walls, which have a pattern of their own. Each surface a material takes is one more
 * shader to compile, so they are given only where they show. `today` is for the buildings of the present day.
 */
const finished = (surfaces = true, today = false) => [
  surfaces ? solid(today) : new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, map: brickwork() }),
  // Glass and metal catch the sun; walls do not. Neither has a grain to show. Metal is drawn by
  // the same shader as glass: it carries no pane number, so nothing of glass is drawn on it.
  ...[
    { shininess: 140, specular: '#93a7b2' },
    { shininess: 38, specular: '#4d4c48' },
  ].map((shine) => {
    // Set back as far as the matt faces of today are (solid, below): else the bars, frames and blinds that stand a
    // finger's breadth before their glass sink behind it, and a window seen from a little way off is a blank pane.
    const back = today ? { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 0 } : {}
    const material = new T.MeshPhongMaterial({ vertexColors: true, side: T.DoubleSide, ...back, ...shine })
    return surfaces ? surfaced(material, { grain: false, glass: true }) : material
  }),
  // Road paint and paving joints: pulled toward the eye, so they never fight the paving for one depth.
  new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }),
]
/**
 * The matt material of today's buildings. The board of an eave and the wall under it end a hand's breadth from the edge
 * of the roof. On the far side of a house the roof hides them, by less than its depth changes over a pixel when it is
 * seen low, and they came through it as a dotted line. A wall that looks away from the eye is set back by `behind`.
 */
class Walls extends T.MeshLambertMaterial {}
const behind = 0.6
// The surfaces come and go with the speed of the machine (surface.ts), and set or drop the two hooks of a material each
// time. Theirs is kept here and called first, for as long as they are on.
const hooks = new WeakMap<object, T.Material['onBeforeCompile']>()
const dressed = (m: Walls) => m.defines?.ATLAS_LIT !== undefined
Object.defineProperties(Walls.prototype, {
  onBeforeCompile: {
    set(this: Walls, hook: T.Material['onBeforeCompile']) {
      hooks.set(this, hook)
    },
    get(this: Walls): T.Material['onBeforeCompile'] {
      return (shader, renderer) => {
        if (dressed(this)) hooks.get(this)?.call(this, shader, renderer)
        shader.vertexShader = shader.vertexShader.replace(
          '#include <project_vertex>',
          `#include <project_vertex>
  if (projectionMatrix[3][3] == 1.0 && dot(objectNormal, objectNormal) > 2.0 && transformedNormal.z < 0.0) gl_Position.z -= projectionMatrix[2][2] * ${behind.toFixed(2)};`,
        )
      }
    },
  },
  customProgramCacheKey: {
    set() {},
    get(this: Walls) {
      return () => (dressed(this) ? 'atlas-walls' : 'atlas-bare-walls')
    },
  },
})
// Every wall, roof and pavement takes the atlas's surfaces: grain, courses, shade at the foot.
// The walls under a roof read off the lidar are seen nearly edge-on from above, and the depth of such a sliver is out by
// as much as it changes over a pixel: it came through the roof as a dotted line along the eaves. `today` sets every
// face back by just that much, so a steep wall lies behind the roof it stands under. The street of earlier years has none.
const solid = (today = false) =>
  surfaced(
    today
      ? new Walls({ vertexColors: true, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 0 })
      : new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  )
/** One draw call for every copy of a repeated prop, such as a street tree. */
function copies(part: Part) {
  const mesh = new T.InstancedMesh(triangles([part]).geo, finished(false), part.instances!.length)
  const matrix = new T.Matrix4(),
    spin = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0)
  part.instances!.forEach(({ at, scale, turn }, i) => {
    matrix.compose(new T.Vector3(...at), spin.setFromAxisAngle(up, turn), new T.Vector3(...scale))
    mesh.setMatrixAt(i, matrix)
  })
  mesh.instanceMatrix.needsUpdate = true
  mesh.castShadow = mesh.receiveShadow = true
  // Props are not records a visitor can open, so a click passes through them.
  mesh.raycast = () => {}
  return mesh
}
const layer = (parts: Model, today = false, gone?: Gone) => finish(layering(parts, today, gone))
function* layering(parts: Model, today = false, gone?: Gone): Steps<T.Mesh> {
  const { geo, ids } = yield* triangulating(parts.filter((p) => !p.ghost && !p.instances), gone)
  yield
  const mesh = new T.Mesh(geo, finished(true, today))
  mesh.userData.ids = ids
  mesh.castShadow = mesh.receiveShadow = true
  const signs = parts.flatMap((p) => p.signs)
  if (signs.length) mesh.add(lettering(signs))
  // A surveyed tree is drawn as the island's oak or palm of its kind, at the survey's place, crown and
  // height: the street's trees and the trees beside them are then one kind of tree, drawn one way.
  const oaks: (Plant & { y: number })[] = []
  for (const p of parts) {
    if (!p.instances?.length) continue
    const rest = p.instances.filter((i) => !i.plant)
    for (const i of p.instances)
      if (i.plant) {
        const at = { x: i.at[0], z: i.at[2], y: i.at[1], turn: i.turn, tone: chance(Math.round(i.at[0] * 10), Math.round(i.at[2] * 10), 7) }
        const { kind, radius, height } = i.plant
        oaks.push(kind ? { ...at, kind, size: height, spread: radius } : { ...at, kind: 'oak', size: radius, tall: height, exact: true })
      }
    if (rest.length) mesh.add(copies({ ...p, instances: rest }))
  }
  if (oaks.length) {
    const trees = flora(oaks, oaks[0].y)
    const middle = new T.Vector3(oaks[0].x, 0, oaks[0].z)
    // Plain until the scene asks for leaves (leaves, below): the first picture is not kept waiting for them.
    trees.detail(false, middle, 5000)
    // Trees are not records a visitor can open, so a click passes through them.
    trees.group.traverse((o) => (o.raycast = () => {}))
    mesh.add(trees.group)
    // The trees stand along one street: a view whose ground lies clear of them does not draw them.
    const xs = oaks.map((o) => o.x),
      zs = oaks.map((o) => o.z)
    const box = { west: Math.min(...xs), east: Math.max(...xs), north: Math.min(...zs), south: Math.max(...zs) }
    mesh.userData.leaves = (fine: boolean, centre?: T.Vector3, reach = Infinity) => {
      const away = centre ? Math.hypot(Math.max(box.west - centre.x, 0, centre.x - box.east), Math.max(box.north - centre.z, 0, centre.z - box.south)) : 0
      const seen = away < reach
      const changed = seen !== trees.group.visible
      trees.group.visible = seen
      return trees.detail(fine, middle, 5000) || (changed && seen)
    }
  }
  return mesh
}
/** A 1.8 m person and a 4.5 m car by the kerb, for checking the scene's scale. */
export function figureMesh() {
  const parts: Model = []
  scaleFigures(parts)
  return layer(parts)
}
/** How far a building's contact shadow reaches over the ground beside it, in metres. */
export const skirtReach = 1.9
/**
 * How dark the contact shadow is at each distance from the wall: [metres, share of black]. It
 * falls fast over the first half metre, where a wall keeps most of the sky off the ground, and
 * slowly from there, as shade in a corner does.
 */
export const skirtFall: [number, number][] = [
  [0, 0.36],
  [0.45, 0.17],
  [skirtReach, 0],
]
/** A building's outline pushed out by `reach` metres, each corner along the line between its two walls. */
export function pushed(ring: [number, number][], reach: number) {
  const n = ring.length
  return ring.map((p, i) => {
    const a = ring[(i + n - 1) % n],
      c = ring[(i + 1) % n]
    const l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1,
      l2 = Math.hypot(c[0] - p[0], c[1] - p[1]) || 1
    const mx = (p[1] - a[1]) / l1 + (c[1] - p[1]) / l2,
      my = -(p[0] - a[0]) / l1 - (c[0] - p[0]) / l2
    const k = Math.max(mx * mx + my * my, 0.8)
    return [p[0] + ((mx * 2) / k) * reach, p[1] + ((my * 2) / k) * reach] as [number, number]
  })
}
/**
 * The foot of a building whose outline takes in ground that no roof is over. Its walls come in to the roof's own edge
 * there (`enclosure`, roof.ts), and the shade has to follow them, or it lies as a hard band across a terrace or a pool.
 * Gives where each piece of wall begins and ends, pushed out by `reach`, or nothing if the walls stand on the outline.
 */
function walled(b: SceneBuilding, ring: [number, number][]) {
  const faces = crownOf(b)?.faces ?? []
  const roofed = ([x, y]: [number, number]) => above(faces, x, y) || nearest(faces, x, y).far < 0.8
  const between = (a: [number, number], c: [number, number], k: number): [number, number] => [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k]
  if (!faces.length || ring.every((p, i) => [0.2, 0.5, 0.8].every((k) => roofed(between(p, ring[(i + 1) % ring.length], k))))) return undefined
  const runs = outerWalls(faces, standing(b), b.height.eave).filter(({ a, b: c }) => Math.hypot(c[0] - a[0], c[1] - a[1]) > 0.05)
  if (!runs.length) return undefined
  const out = runs.map(({ a, b: c }): [number, number] => {
    const long = Math.hypot(c[0] - a[0], c[1] - a[1])
    const [x, y] = [(c[1] - a[1]) / long, -(c[0] - a[0]) / long]
    const mid = between(a, c, 0.5)
    // A piece along the roof's edge can run either way round: the shade falls where the roof ends.
    const under = (k: number) => above(faces, mid[0] + x * k, mid[1] + y * k)
    return under(0.3) && !under(-0.3) ? [-x, -y] : [x, y]
  })
  // At a corner both pieces are pushed to one point, as in `pushed`.
  const corner = (i: number, at: [number, number]): [number, number] => {
    const j = runs.findIndex((r, k) => k !== i && [r.a, r.b].some((p) => Math.hypot(p[0] - at[0], p[1] - at[1]) < 0.08))
    if (j < 0) return out[i]
    const [mx, my] = [out[i][0] + out[j][0], out[i][1] + out[j][1]]
    const k = Math.max(mx * mx + my * my, 0.8)
    return [(mx * 2) / k, (my * 2) / k]
  }
  const ends = runs.map(({ a, b: c }, i) => [corner(i, [a[0], a[1]]), corner(i, [c[0], c[1]])])
  const move = (p: readonly number[], v: [number, number], reach: number): [number, number] => [p[0] + v[0] * reach, p[1] + v[1] * reach]
  return (reach: number): [[number, number][], [number, number][]] => [runs.map((r, i) => move(r.a, ends[i][0], reach)), runs.map((r, i) => move(r.b, ends[i][1], reach))]
}
/**
 * Soft shade on the ground against the foot of each building, so that it sits on its lot: bands
 * around the outline, darkest at the wall and fading to nothing. It stands in for the light
 * a wall keeps off the ground beside it, which the sun's own shadow does not show.
 */
export const skirts = (buildings: SceneBuilding[]) => finish(skirting(buildings))
function* skirting(buildings: SceneBuilding[]): Steps<T.Mesh> {
  const positions: number[] = [],
    shades: number[] = []
  for (const [i, b] of buildings.entries()) {
    if (i % 8 === 7) yield
    if (b.open || b.over) continue
    const ring = footing[b.id]?.map(([x, z]) => street(x, z) as [number, number]) ?? standing(b)[0]
    const n = ring.length
    if (n < 3) continue
    // Over the lawn and the paving on it, which lie lower than the walks of the street.
    const level = grade(b) < 0 ? -0.1 : 0.012
    const astray = footing[b.id] ? undefined : walled(b, ring)
    const feet: [from: [number, number][], to: [number, number][]][] = skirtFall.map(([reach]) => {
      if (astray) return astray(reach)
      const line = reach ? pushed(ring, reach) : ring
      return [line, line.map((_, i) => line[(i + 1) % n])]
    })
    for (let band = 1; band < skirtFall.length; band++) {
      const [inner, innerEnd] = feet[band - 1],
        [outer, outerEnd] = feet[band]
      for (let i = 0; i < inner.length; i++) {
        const quad: [[number, number], number][] = [
          [inner[i], skirtFall[band - 1][1]],
          [innerEnd[i], skirtFall[band - 1][1]],
          [outer[i], skirtFall[band][1]],
          [outerEnd[i], skirtFall[band][1]],
        ]
        for (const k of [0, 1, 2, 2, 1, 3]) {
          positions.push(...world(quad[k][0][0], quad[k][0][1], level))
          // Black, so that it takes light away from any ground at any hour. A gray lightened the lawns at night.
          shades.push(0, 0, 0, quad[k][1])
        }
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(shades, 4))
  const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, ...sheer }))
  mesh.renderOrder = 1
  mesh.raycast = () => {}
  mesh.name = 'Contact shade'
  return mesh
}
/**
 * The blocks around the Village today, dressed, with the lidar's tree crowns drawn as trees. The
 * buildings come at two levels of detail, built when first wanted: `detail(true)`
 * shows their roofs, `detail(false)` level-topped masses. The trees within `reach` metres of
 * `centre` are drawn in detail when `trees` is set. With `pieces`, the buildings are drawn in
 * patches, as the squares of the island are (islandMesh, below).
 */
export function surroundMesh(pieces = false, gone?: Gone) {
  const group = new T.Group()
  const cut: { of: T.Object3D; parts: T.Group[] }[] = []
  const tier = (detail: Detail) => finish(building(detail))
  function* building(detail: Detail): Steps<T.Object3D> {
    const parts: Model = []
    const drawn = yield* surrounding(parts, detail, true)
    let mesh: T.Object3D = yield* layering(parts, true, gone)
    // As the rest of the island is: in patches, of which a view draws those in sight, and of each what is wide enough for it.
    const bare = detail.endsWith('plain')
    if (pieces && !bare) {
      const whole = mesh as T.Mesh
      const patches: T.Group[] = []
      for (const one of yield* byFinish(whole)) patches.push(yield* patching(one))
      mesh = new T.Group().add(...patches, ...whole.children)
      cut.push({ of: mesh, parts: patches })
    }
    if (!bare) mesh.add(yield* skirting(drawn.map((d) => d.building)))
    // The plain blocks stand for it until a view is drawn with it in place.
    mesh.visible = false
    group.add(mesh)
    return mesh
  }
  // In patches, the blocks next to the Village too are masses until a view comes close or stands on the street: most of the
  // work of building them is for what cannot be seen from over the island.
  let beside: T.Object3D | undefined = pieces ? undefined : tier('near'),
    besidePlain: T.Object3D | undefined
  // Each crown stands where the lidar found it, as tall and as wide. The street's own trees are the survey's.
  const trees = flora(canopy ? grove(canopy) : [])
  group.add(trees.group)
  let full: T.Object3D | undefined, plain: T.Object3D | undefined
  if (beside) beside.visible = true
  /** The form being made, for a map drawn in pieces. Those next to the Village come first. */
  let making: Steps<T.Object3D> | undefined
  return {
    group,
    /**
     * With `pieces`, takes the next step in making the blocks as they are seen close to: `made` when a set of them can be
     * shown, and nothing once all are there. A close view shows the plain blocks until then (../workshop.ts).
     */
    work(): Step {
      if (!pieces || (beside && full)) return
      making ??= building(beside ? 'far, full' : 'near')
      const { done, value } = making.next()
      if (!done) return 'more'
      making = undefined
      if (beside) full = value
      else beside = value
      return 'made'
    },
    /** How many buildings stand around the Village. */
    count: around.length,
    /** The patches in use, whose shadows the scene may limit to its view (patches.ts). */
    get patches(): T.Object3D[] {
      return group.visible ? cut.flatMap(({ of, parts }) => (of.visible ? parts : [])) : []
    },
    detail(close: boolean, fine = close, centre = new T.Vector3(), reach = Infinity, only: boolean | 'street' | Air = false, frame?: Frame) {
      // In pieces, what is wanted close to and is not made yet stays plain: `work` makes it.
      if (close && !pieces) full ??= tier('far, full')
      const whole = close && !!full
      if (!whole) plain ??= tier('far, plain')
      if (full) full.visible = whole
      if (plain) plain.visible = !whole
      const by = !pieces || ((close || only === 'street') && !!beside)
      if (!by) besidePlain ??= tier('near, plain')
      if (beside) beside.visible = by
      if (besidePlain) besidePlain.visible = !by
      let changed = false
      for (const { of, parts } of cut) if (of.visible) for (const p of parts) if ((p.userData.thin as (sharp: number) => boolean)(frame?.sharp ?? Infinity)) changed = true
      return trees.detail(fine, centre, reach, only, frame) || changed
    },
    /** Every form of tree is sent to the card from the first frame (flora.ts, `steady`). */
    steady: () => trees.steady(),
    dispose: () => trees.dispose(),
  }
}
/** A mesh of several finishes as one mesh for each of them. */
function* byFinish(mesh: T.Mesh): Steps<T.Mesh[]> {
  const { groups, attributes } = mesh.geometry
  const finishes = mesh.material as T.Material[]
  const made: T.Mesh[] = []
  for (const { start, count, materialIndex } of groups) {
    if (!count) continue
    yield
    const geometry = new T.BufferGeometry()
    for (const [name, a] of Object.entries(attributes) as [string, T.BufferAttribute][])
      geometry.setAttribute(name, new T.BufferAttribute((a.array as T.TypedArray).slice(start * a.itemSize, (start + count) * a.itemSize), a.itemSize, a.normalized))
    const one = new T.Mesh(geometry, finishes[materialIndex ?? 0])
    one.castShadow = mesh.castShadow
    one.receiveShadow = mesh.receiveShadow
    made.push(one)
  }
  return made
}
/** The side of the squares the island is drawn in, in metres. */
export const square = 400
/**
 * Where the buildings of a square have their corners, to the nearest 25 m, and how far round each the square counts as in view:
 * room for a pan and for what a house has beyond its outline. The seawalls, walks and canopies that are drawn with a building
 * drawn by hand reach farther.
 */
export const cornersOf = (list: SceneBuilding[]): [x: number, z: number, spare: number][] => {
  const spots = new Map<string, [number, number, number]>()
  for (const b of list)
    for (const p of b.ring) {
      const [x, z] = local(p).map((v) => Math.round(v / 25) * 25)
      spots.set(`${x},${z}`, [x, z, Math.max(drawn[b.id] ? 70 : 40, spots.get(`${x},${z}`)?.[2] ?? 0)])
    }
  return [...spots.values()]
}
/**
 * The island beyond the Village blocks, today: every building a plain mass at its measured
 * height. The island is cut into squares, one mesh a square, so a square out of view costs
 * nothing. `detail` draws the squares in a close view again with their roofs, each built when
 * first wanted; the rest keep level tops on loosened outlines. `pick` is what a click may land
 * on: a triangle's id is the mapped way its building takes the place of. With `pieces`, a square in
 * a close view is drawn in patches of 100 m, and only those in sight (patches.ts). With `gone`, each corner carries the day
 * on which its building is torn down.
 */
export function islandMesh(buildings: (SceneBuilding & { mapped?: number; part?: number })[], pieces = false, dressed = true, gone?: Gone) {
  return finish(islandSteps(buildings, pieces, dressed, gone))
}
/** The same, a step at a time (../workshop.ts). */
export function* islandSteps(buildings: (SceneBuilding & { mapped?: number; part?: number })[], pieces = false, dressed = true, gone?: Gone) {
  const group = new T.Group()
  // Nothing is known of these buildings' finishes, so one matt material serves every square.
  const matt = solid(true)
  type Square = { list: typeof buildings; at: T.Vector3; spots: ReturnType<typeof cornersOf>; plain: T.Mesh; full?: T.Mesh; used: number }
  const lists = new Map<string, typeof buildings>()
  for (const b of buildings) {
    const [x, z] = local(b.ring[0])
    const key = Math.floor(x / square) + ':' + Math.floor(z / square)
    lists.set(key, [...(lists.get(key) ?? []), b])
  }
  function* drawing(list: typeof buildings, far: boolean): Steps<T.Mesh> {
    const parts: Model = []
    yield* raising(parts, list, present, far, dressed)
    const { geo, ids } = yield* triangulating(parts, gone)
    yield
    geo.clearGroups()
    geo.deleteAttribute('uv')
    const mesh: T.Mesh = new T.Mesh(geo, matt)
    mesh.userData.ids = ids
    mesh.castShadow = mesh.receiveShadow = true
    // From across the island a contact shadow is less than a pixel wide, so only the close view has one.
    if (!far) {
      // The names over the doors of a building drawn by hand.
      const signs = parts.flatMap((p) => p.signs)
      if (signs.length && typeof document !== 'undefined') mesh.add(lettering(signs))
      const shade = yield* skirting(list)
      if (pieces) {
        // The whole stays for a click to land on and is not drawn: its patches are.
        mesh.add((mesh.userData.patches = yield* patching(mesh, ids)), yield* patching(shade))
        mesh.material = new T.MeshBasicMaterial({ visible: false, side: matt.side })
      } else mesh.add(shade)
    }
    group.add(mesh)
    return mesh
  }
  const squares: Square[] = []
  for (const [key, list] of lists) {
    const [i, j] = key.split(':').map(Number)
    squares.push({ list, at: new T.Vector3((i + 0.5) * square, 0, (j + 0.5) * square), spots: cornersOf(list), plain: yield* drawing(list, true), used: 0 })
  }
  let turn = 0
  /** The squares the last view still wants with their roofs, the nearest first, and the one being built. */
  let queue: Square[] = [],
    building: { square: Square; steps: Steps<T.Mesh> } | undefined
  return {
    group,
    squares: squares.length,
    /** Takes the next step in building the squares that `detail` was asked for `later`: `made` when one can be shown (../workshop.ts). */
    work(): Step {
      if (!building) {
        let square = queue.shift()
        while (square?.full) square = queue.shift()
        if (!square) return
        building = { square, steps: drawing(square.list, false) }
      }
      const { done, value } = building.steps.next()
      if (!done) return 'more'
      // The next frame shows it, if its view still takes it in.
      value.visible = false
      building.square.full = value
      building = undefined
      return 'made'
    },
    /** Shows the island's buildings for the year they were measured, and hides them for any other. */
    show(year: number) {
      group.visible = surveyed(year)
      return group.visible
    },
    /** The patches in use, whose shadows the scene may limit to its view (patches.ts). */
    get patches(): T.Object3D[] {
      return squares.flatMap((s) => (s.full?.visible && s.full.userData.patches ? [s.full.userData.patches as T.Object3D] : []))
    },
    get pick() {
      return group.visible ? squares.map((s) => (s.full?.visible ? s.full : s.plain)) : []
    },
    /**
     * `close` draws roofs on the squares within `reach` metres of `target`. A square's roofs are
     * built the first time they are wanted, and only one square is built in a call, the nearest
     * first, so a view that takes in several new squares at once does not stall on them: the
     * others keep their plain form for a frame more. True while squares are still waiting. `all`
     * builds every square the view wants in this one call, for a scene that asks once for a view
     * and not again each frame (the storm replay). `keep` holds every square that has been built,
     * rather than letting the longest out of view go: a scene that counts what it holds on the
     * card needs that count to stand still once every square has been seen. `later` builds nothing
     * in this call: the squares wait for `work`, which builds them between frames. With `frame`, what the view shows of the
     * ground round `target`, that decides and not `reach`: a square is wanted when one of its buildings can be seen.
     */
    /** Marks the roof squares a close view wants, without building them yet. A flight that
     * jumps between frames can otherwise pass a square without ever asking for it. */
    want(close: boolean, target: T.Vector3, reach: number) {
      if (!close) return
      turn++
      for (const s of squares) {
        const away = Math.hypot(s.at.x - target.x, s.at.z - target.z)
        if (away < reach + square * 0.71) s.used = turn
      }
    },
    detail(close: boolean, target: T.Vector3, reach: number, all: boolean | 'later' = false, keep = false, frame?: Frame) {
      turn++
      const shown = (s: Square) =>
        close && (frame ? s.spots.some(([x, z, spare]) => framed(frame, x - target.x, z - target.z, spare)) : Math.hypot(s.at.x - target.x, s.at.z - target.z) < reach + square * 0.71)
      let next: Square | undefined,
        nearest = Infinity,
        waiting = 0
      const wanted: Square[] = []
      for (const s of squares) {
        const away = Math.hypot(s.at.x - target.x, s.at.z - target.z)
        const near = shown(s)
        if (near) s.used = turn
        // A square once wanted is still built when `keep` is set, even if the camera has
        // already left: otherwise a slow tour can leave roofs unbuilt until a later pass.
        if (!s.full && (near || (keep && s.used > 0))) {
          waiting++
          wanted.push(s)
          if (away < nearest) {
            nearest = away
            next = s
          }
        }
        if (s.full) s.full.visible = near
        s.plain.visible = !near || !s.full
      }
      if (all === 'later') {
        const away = (s: Square) => Math.hypot(s.at.x - target.x, s.at.z - target.z)
        queue = wanted.filter((s) => s !== building?.square).sort((a, b) => away(a) - away(b))
      }
      for (const s of all === 'later' ? [] : all ? wanted : next ? [next] : []) {
        const near = shown(s)
        s.full = finish(drawing(s.list, false))
        // Shown for this frame even if the camera has left, so the card uploads the geometry
        // now. The next call hides it again when the square is out of the close view.
        s.full.visible = true
        s.plain.visible = !near
        waiting--
      }
      // A long tour of the island would otherwise keep every square twice. The roofs longest
      // out of view are let go, and built again if the view returns.
      if (!keep) {
        const kept = squares.filter((s) => s.full).sort((a, b) => b.used - a.used)
        for (const s of kept.slice(16)) {
          if (s.full!.visible) continue
          group.remove(s.full!)
          s.full!.traverse((o) => {
            if (!(o instanceof T.Mesh)) return
            o.geometry.dispose()
            if (o.material === matt) return
            const own = o.material as T.MeshBasicMaterial
            own.map?.dispose()
            own.dispose()
          })
          s.full = undefined
        }
      }
      return waiting > 0
    },
    /** Shows every roof square that has been built, so the card uploads it even if the camera has left. */
    reveal() {
      for (const s of squares) if (s.full) s.full.visible = true
    },
  }
}
/** The Roy Jenkins Pool as it stands today, one mesh, for the landmark the scene swaps in close up. */
export function poolMesh(data: AtlasData): T.Mesh | undefined {
  const parts = poolToday([...data.buildings, ...data.areas].map((f) => f.id))
  return parts && layer(parts, true)
}
/** The selected building on the island map: its measured mass in the selection's tones. */
export function selectedMesh(list: SceneBuilding[]) {
  const parts: Model = []
  for (const b of list) selection(parts, b)
  const { geo } = triangles(parts)
  geo.clearGroups()
  const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
  return mesh
}
/** What decides how the buildings are drawn: two years with the same key share one mesh. */
export function streetKey(year: number) {
  // The record does not change while the page is open, so a year's key is worked out once.
  let key = keys.get(year)
  if (key === undefined) keys.set(year, (key = keyOf(year)))
  return key
}
const keys = new Map<number, string>()
function keyOf(year: number) {
  return record
    .map((f) => {
      const a = appearance(f.building, year)
      const signs = a.look
        ? a.look.faces.flatMap((face) => face.items.flatMap((i) => (i.kind === 'sign' && signed(i.business, f.building, year) ? i.business : [])))
        : []
      return [a.shown, a.look?.from ?? '', a.height?.value ?? '', a.shared.map((w) => w.with).join('+'), a.survey ? 'surveyed' : '', ...signs].join(':')
    })
    .join('|')
}
/**
 * The street through time. `show(year)` swaps in the buildings and roadway for that year and
 * returns the meshes a click may land on. Buildings of unknown form are a separate see-through
 * mesh, so they never read as surveyed. Each distinct state is built once.
 */
export function streetMesh(data: AtlasData) {
  const group = new T.Group()
  const states = new Map<string, { group: T.Group; pick: T.Mesh[]; drawn: Drawn[] }>()
  // The roadway has three states: bare, furnished from dated views, and today's surveyed street.
  const roads = new Map<string, T.Mesh>()
  let pick: T.Mesh[] = [],
    drawn: Drawn[] = []
  // A plain sheet under the Village for years when the surrounding town is not drawn.
  const sheet: Model = []
  new Tools(sheet, 'Village ground').box('#e6e3d2', length / 2, 0, -0.32, length + 70, 150, 0.2)
  const plate = layer(sheet)
  plate.castShadow = false
  group.add(plate)
  // Modelled flood depth, drawn as a band on each building up to its own depth.
  const water = new T.Mesh(
    new T.BufferGeometry(),
    new T.MeshBasicMaterial({
      color: '#3f7fae',
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
  )
  water.renderOrder = 3
  group.add(water)
  /** Shows the modelled depth at each building for a gauge level in feet, or clears it. */
  function flood(level?: number) {
    const parts: Model = []
    if (level !== undefined)
      for (const f of record) {
        const depth = depthAt(f.building, level)
        if (!depth) continue
        // Spread the band a little past the walls so it wraps canopies and shopfronts.
        const ring = walls(f)
        const cs = ring.reduce((n, p) => n + p[0], 0) / ring.length,
          cd = ring.reduce((n, p) => n + p[1], 0) / ring.length
        const wide = ring.map(([s, d]): [number, number] => {
          const reach = Math.hypot(s - cs, d - cd) || 1
          return [s + ((s - cs) / reach) * 1.4, d + ((d - cd) / reach) * 1.4]
        })
        new Tools(parts, 'Water').slab('#3f7fae', wide, 0.1, 0.16 + depth * 0.3048)
      }
    water.geometry.dispose()
    water.geometry = triangles(parts).geo
    water.visible = parts.length > 0
  }
  // A state is made in two steps, and the roadway is a third, so that the street can be made
  // ready ahead of the first close view a step at a time (prepare, below) and not inside a frame.
  const drafts = new Map<string, { parts: Model; list: Drawn[] }>()
  function draft(key: string, year: number) {
    let made = drafts.get(key)
    if (!made) {
      const parts: Model = []
      made = { parts, list: buildings(parts, year, data.buildings) }
      drafts.set(key, made)
    }
    return made
  }
  function stateFor(key: string, year: number) {
    let state = states.get(key)
    if (!state) {
      const { parts, list } = draft(key, year)
      drafts.delete(key)
      const mesh = layer(parts)
      const unknown = triangles(parts.filter((p) => p.ghost))
      const ghost = new T.Mesh(
        unknown.geo,
        new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false }),
      )
      ghost.userData.ids = unknown.ids
      ghost.renderOrder = 2
      state = { group: new T.Group(), pick: [mesh, ghost], drawn: list }
      state.group.add(mesh, ghost)
      state.group.visible = false
      states.set(key, state)
      group.add(state.group)
    }
    return state
  }
  const fittedFor = (year: number) => (surveyed(year) ? 'surveyed' : furnished(year) ? 'furnished' : 'bare')
  function roadFor(fitted: string, year: number) {
    let road = roads.get(fitted)
    if (!road) {
      const parts: Model = []
      promenade(parts, year)
      road = layer(parts)
      road.visible = false
      roads.set(fitted, road)
      group.add(road)
    }
    return road
  }
  /**
   * Makes the street of a year ready a step at a time, without showing it: the buildings'
   * parts, then their mesh, then the roadway. True while a step remains. `show` does whatever
   * is left, so a view that arrives first is still drawn at once.
   */
  function prepare(year: number) {
    const key = streetKey(year)
    if (!states.has(key)) {
      if (!drafts.has(key)) draft(key, year)
      else stateFor(key, year)
      return true
    }
    const fitted = fittedFor(year)
    if (roads.has(fitted)) return false
    roadFor(fitted, year)
    return false
  }
  /** `context` is true when the modern town around the Village is drawn. */
  let shown: { year: number; context: boolean } | undefined
  function show(year: number, context: boolean) {
    // Called on every frame of a close view: nothing to do unless the year or the town changed.
    if (shown && shown.year === year && shown.context === context) return
    shown = { year, context }
    plate.visible = !context
    const state = stateFor(streetKey(year), year)
    const fitted = fittedFor(year)
    const road = roadFor(fitted, year)
    for (const other of states.values()) other.group.visible = other === state
    for (const [kind, mesh] of roads) mesh.visible = kind === fitted
    pick = [...state.pick, road]
    drawn = state.drawn
  }
  return {
    group,
    show,
    prepare,
    /**
     * Draws the street's trees as crowns of leaves, or as the plain masses a slow machine keeps,
     * and not at all when the ground in view, `reach` metres about `centre`, lies clear of them.
     * True when what casts a shadow changed.
     */
    leaves(fine: boolean, centre?: T.Vector3, reach?: number) {
      type Leaves = (fine: boolean, centre?: T.Vector3, reach?: number) => boolean
      let changed = false
      for (const road of roads.values()) if ((road.userData.leaves as Leaves | undefined)?.(fine, centre, reach)) changed = true
      for (const state of states.values()) for (const mesh of state.pick) if ((mesh.userData.leaves as Leaves | undefined)?.(fine, centre, reach)) changed = true
      return changed
    },
    flood,
    get pick() {
      return pick
    },
    get drawn() {
      return drawn
    },
  }
}
