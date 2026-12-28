// Cuts a large mesh into patches that are drawn only where the view reaches. The houses and the ground are held in squares
// of 400 m, which is right for the view of the whole island, where each is one thing to draw. A close view shows less
// ground than one such square holds and touches several of them, so most of what it sent to the card was out of sight.
//
// The patches hold no copy of anything: they share the corners of the whole mesh, put in order patch by patch, and each
// draws its own run of them. A triangle keeps its number, so whatever is known by that number (what a click lands on) is
// put in the same order and still fits.
import * as T from 'three'
import { shades, turnedFrom, type Frame } from './flora'

/** The side of a patch in metres: small beside a close view, and large beside a house. */
export const patchSize = 100

/** A mesh of fewer triangles than this is one patch: to send it in nine takes the page longer than to draw what is out of view. */
const few = 800

/** A triangle no wider than this, in metres, throws no shadow that the map's shadow could show: its cells are as wide. */
export const slight = 0.2
/** The least width of each triangle: its height over its longest side. */
export function widthOf(positions: ArrayLike<number>, i: number) {
  const at = i * 9
  // Plain names and no lists: this is asked of every triangle on the island.
  const ux = positions[at + 3] - positions[at],
    uy = positions[at + 4] - positions[at + 1],
    uz = positions[at + 5] - positions[at + 2],
    vx = positions[at + 6] - positions[at],
    vy = positions[at + 7] - positions[at + 1],
    vz = positions[at + 8] - positions[at + 2]
  const long = Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, (vx - ux) ** 2 + (vy - uy) ** 2 + (vz - uz) ** 2)
  return long ? Math.sqrt(((uy * vz - uz * vy) ** 2 + (uz * vx - ux * vz) ** 2 + (ux * vy - uy * vx) ** 2) / long) : 0
}
/** The widths, in metres, by which the triangles of a patch are ranked, widest first. */
export const steps = [1.6, 1.1, 0.8, 0.55, 0.4, 0.28, slight, 0.14, 0.1, 0.07, 0.05, 0.035, 0.024, 0]
/** The least part of a pixel that a triangle has to be wide to be worth drawing: under this it changes a shade or two of what it lies on. */
const worthwhile = 0.4
/**
 * How many of the picture's pixels lie side by side in one as wide as those of an ordinary screen. A phone packs them closer
 * than the eye tells apart, so what is worth drawing is counted by the size it is seen at (scene.ts sets it).
 */
export const packed = { pixels: 1 }
/** Which of the `steps` a view with so many pixels to the metre is drawn to. */
export const stepFor = (sharp: number) => steps.findIndex((s) => s <= (worthwhile * packed.pixels) / sharp)
/**
 * The order in which the triangles of a mesh without an index fall into patches, by the middle of each on the ground,
 * and how many each patch has: `runs` all of them, `broad` those that throw a shadow worth drawing, which come first,
 * and `upto` those wider than each of the `steps`. What is `flush` with the wall it is in (a pane) comes after the
 * broad ones, and is drawn whatever its width.
 */
export function sorted(positions: ArrayLike<number>, size = patchSize, flush?: (i: number) => boolean) {
  const count = positions.length / 9
  // Each triangle's place is counted out and not gathered in lists: its patch first, then its rank in it.
  const patch = new Uint32Array(count),
    rank = new Uint8Array(count)
  const last = steps.indexOf(slight),
    ranks = steps.length + 1
  const known = new Map<number, number>()
  const many: number[][] = []
  let key = NaN,
    here = 0
  for (let i = 0; i < count; i++) {
    const at = i * 9
    const x = Math.floor((positions[at] + positions[at + 3] + positions[at + 6]) / 3 / size),
      z = Math.floor((positions[at + 2] + positions[at + 5] + positions[at + 8]) / 3 / size)
    const its = (x + 2048) * 4096 + z + 2048
    if (its !== key) {
      key = its
      here = known.get(key) ?? -1
      if (here < 0) {
        known.set(key, (here = many.length))
        many.push(new Array<number>(ranks).fill(0))
      }
    }
    patch[i] = here
    // The panes have a rank of their own, after the last that throws a shadow.
    let r = last + 1
    if (!flush?.(i)) {
      const wide = widthOf(positions, i)
      for (r = 0; r < steps.length - 1 && wide <= steps[r]; ) r++
      if (r > last) r++
    }
    rank[i] = r
    many[here][r]++
  }
  const runs: number[] = [],
    broad: number[] = [],
    upto: number[][] = []
  // Where the next triangle of each patch and rank goes.
  const next = many.map((): number[] => [])
  let n = 0
  for (const its of [...known.keys()].sort((a, b) => a - b)) {
    const p = known.get(its)!
    const counts: number[] = []
    let m = 0
    for (let r = 0; r < ranks; r++) {
      next[p].push(n + m)
      m += many[p][r]
      if (r === last) broad.push(m)
      else counts.push(m)
    }
    n += m
    runs.push(m)
    upto.push(counts)
  }
  const order = new Uint32Array(count)
  for (let i = 0; i < count; i++) order[next[patch[i]][rank[i]]++] = i
  return { order, runs, broad, upto }
}
/** Puts what is known of each triangle, `per` numbers apiece, in a new order. */
export function reordered<A extends T.TypedArray>(from: A, order: Uint32Array, per: number): A {
  const to = new (from.constructor as new (n: number) => A)(from.length)
  for (let i = 0, at = 0; i < order.length; i++) for (let k = order[i] * per, end = k + per; k < end; k++) to[at++] = from[k]
  return to
}

/** Where the patches of a geometry lie in it once its triangles are in their order: for each, how many triangles, how many throw a shadow, how many are drawn at each step, and its box. */
export type Layout = { runs: number[]; broad: number[]; upto: number[][]; boxes: Float32Array }
/**
 * Puts the triangles of a geometry in the order of its patches, with what is known of each (`ids`, one a triangle, in
 * the same order), and says where each patch lies. Nothing here needs the page or a card, so it may be worked out away
 * from the frames (street/roofs.worker.ts); `patchesOf` then makes the patches from it.
 */
export function arranged<I extends ArrayLike<number>>(geometry: T.BufferGeometry, ids?: I, size = geometry.getAttribute('position').count < few * 3 ? Infinity : patchSize) {
  // A pane lies in its wall, and the wall's shadow is its shadow.
  const glass = geometry.getAttribute('glow')?.array
  const { order, runs, broad, upto } = sorted(geometry.getAttribute('position').array, size, glass && ((i) => glass[i * 3] > 0))
  for (const [name, a] of Object.entries(geometry.attributes) as [string, T.BufferAttribute][])
    geometry.setAttribute(name, new T.BufferAttribute(reordered(a.array as T.TypedArray, order, a.itemSize * 3), a.itemSize, a.normalized))
  const place = geometry.getAttribute('position').array
  const boxes = new Float32Array(runs.length * 6)
  let from = 0
  for (const [n, run] of runs.entries()) {
    const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
    for (let i = from * 9; i < (from + run) * 9; i++) {
      const k = i % 3
      if (place[i] < box[k]) box[k] = place[i]
      if (place[i] > box[k + 3]) box[k + 3] = place[i]
    }
    boxes.set(box, n * 6)
    from += run
  }
  return { layout: { runs, broad, upto, boxes } as Layout, ids: ids && Array.from(order, (i) => ids[i]) }
}
/** The patches of a mesh whose triangles are in the order `arranged` put them in, for the caller to show in its place. */
export function patchesOf(mesh: T.Mesh, { runs, broad, upto, boxes }: Layout) {
  const geometry = mesh.geometry
  const patches = new T.Group()
  patches.name = mesh.name
  const ranges: ((step: number) => void)[] = []
  let from = 0
  for (const [n, run] of runs.entries()) {
    const part = new T.BufferGeometry()
    for (const [name, a] of Object.entries(geometry.attributes)) part.setAttribute(name, a)
    const first = from * 3
    let drawn = run * 3
    part.setDrawRange(first, drawn)
    ranges.push((step) => {
      part.setDrawRange(first, (drawn = upto[n][step] * 3))
      // Nothing of it is wide enough for this view: it is not sent at all, unless its shadow is wanted.
      m.visible = drawn > 0 || !!m.userData.casts
    })
    const box = new T.Box3(new T.Vector3(boxes[n * 6], boxes[n * 6 + 1], boxes[n * 6 + 2]), new T.Vector3(boxes[n * 6 + 3], boxes[n * 6 + 4], boxes[n * 6 + 5]))
    part.boundingBox = box
    part.boundingSphere = box.getBoundingSphere(new T.Sphere())
    const m = new T.Mesh(part, mesh.material)
    m.name = mesh.name
    m.castShadow = mesh.castShadow && broad[n] > 0
    if (m.castShadow) {
      m.userData.casts = true
      let thrown = broad[n]
      m.onBeforeShadow = () => part.setDrawRange(first, thrown * 3)
      m.userData.shade = (cell: number) => (thrown = shadeFrom(upto[n], broad[n], cell))
      m.onAfterShadow = () => part.setDrawRange(first, drawn)
    }
    m.receiveShadow = mesh.receiveShadow
    m.renderOrder = mesh.renderOrder
    // A click lands on the whole.
    m.raycast = () => {}
    patches.add(m)
    from += run
  }
  patches.userData.thin = thinner((step) => ranges.forEach((range) => range(step)))
  return patches
}
/**
 * Puts the triangles of `mesh` in the order of its patches and returns the patches, for the caller to show in
 * its place. `ids`, one a triangle, are put in the same order and kept with the whole mesh as `userData.ids`.
 */
export function patched(mesh: T.Mesh, ids?: ArrayLike<number>, size?: number) {
  const { layout, ids: put } = arranged(mesh.geometry, ids, size)
  if (put) mesh.userData.ids = put
  return patchesOf(mesh, layout)
}
/** How many triangles of a patch throw a shadow in a map whose cells are `cell` metres wide: a slat narrower than most of a cell only speckles it. */
export function shadeFrom(upto: readonly number[], broad: number, cell: number) {
  const k = steps.findIndex((s) => s <= Math.max(slight, cell * 0.8))
  return k < steps.indexOf(slight) ? upto[k] : broad
}
/** Calls `set` with the step a view is drawn to whenever that is another than before, and says so. */
function thinner(set: (step: number) => void) {
  let held = steps.length - 1
  return (sharp: number) => {
    const step = stepFor(sharp)
    if (step === held) return false
    set((held = step))
    return true
  }
}
/**
 * Has a mesh that is drawn whole leave out what a view is too far off to show: its triangles are drawn widest first,
 * and `userData.thin` ends the drawing where they grow finer than the view's pixels. The mesh shares its corners as before.
 */
export function thinned(mesh: T.Mesh) {
  const { order, upto } = sorted(mesh.geometry.getAttribute('position').array, Infinity)
  const index = new Uint32Array(order.length * 3)
  for (let at = 0; at < order.length; at++) for (let k = 0; k < 3; k++) index[at * 3 + k] = order[at] * 3 + k
  const geometry = new T.BufferGeometry()
  for (const [name, a] of Object.entries(mesh.geometry.attributes)) geometry.setAttribute(name, a)
  geometry.setIndex(new T.BufferAttribute(index, 1))
  geometry.boundingSphere = mesh.geometry.boundingSphere
  mesh.geometry = geometry
  mesh.userData.thin = thinner((step) => geometry.setDrawRange(0, upto[0][step] * 3))
  return mesh
}

/**
 * Draws only some of the copies in an instanced mesh: `keep` moves those whose place passes to the front and draws no
 * more than them. The rest stay known and come back when it is asked again, or all at once with `all`.
 */
export function sifted(mesh: T.InstancedMesh) {
  const places = mesh.instanceMatrix.array.slice(),
    tints = mesh.instanceColor?.array.slice()
  const most = mesh.count
  let whole = true
  return {
    keep(passes: (x: number, z: number) => boolean) {
      let n = 0
      for (let i = 0; i < most; i++) {
        if (!passes(places[i * 16 + 12], places[i * 16 + 14])) continue
        mesh.instanceMatrix.array.set(places.subarray(i * 16, i * 16 + 16), n * 16)
        if (tints) mesh.instanceColor!.array.set(tints.subarray(i * 3, i * 3 + 3), n * 3)
        n++
      }
      mesh.count = n
      whole = false
      mesh.instanceMatrix.needsUpdate = true
      if (tints) mesh.instanceColor!.needsUpdate = true
    },
    all() {
      if (whole) return
      whole = true
      mesh.instanceMatrix.array.set(places)
      if (tints) mesh.instanceColor!.array.set(tints)
      mesh.count = most
      mesh.instanceMatrix.needsUpdate = true
      if (tints) mesh.instanceColor!.needsUpdate = true
    },
  }
}

/** Past the edge of a view, how far its copies are still drawn, for room to pan. */
const beyond = 26
/** The height in metres whose shadow is allowed for: a pole, or a house of three floors. */
const highest = 13
/**
 * Keeps instanced meshes that are spread over the whole island to what a close view shows. Asked with each
 * frame's view, it sorts them again only once the view has moved, turned or zoomed far enough to matter, and says
 * when it did. Without a view it draws them all.
 */
export function inView(meshes: T.InstancedMesh[]) {
  const all = meshes.map(sifted)
  let held: Frame | undefined
  const last = new T.Vector3(Infinity, 0, 0)
  return (frame: Frame | undefined, centre: T.Vector3, among?: (away: number) => boolean) => {
    if (!frame) {
      if (!held) return false
      held = undefined
      last.x = Infinity
      for (const one of all) one.all()
      return true
    }
    const turned = held && turnedFrom(frame, held)
    if (held && !turned && last.distanceTo(centre) < beyond * 0.6 && Math.abs(frame.across - held.across) < held.across * 0.05 && Math.abs(frame.deep - held.deep) < held.deep * 0.05) return false
    held = frame
    last.copy(centre)
    for (const one of all) one.keep((x, z) => shades(frame, x - centre.x, z - centre.z, highest, beyond) && (!among || among(Math.hypot(x - centre.x, z - centre.z))))
    return true
  }
}

/**
 * Before the shadow map is drawn for a view, leaves out the patches whose shadows cannot reach it: the map covers a
 * square round the view, and twice the ground the view does. Without a view every patch casts.
 */
export function castInto(frame: Frame | undefined, centre: T.Vector3, patches: T.Object3D[], cell = 0) {
  for (const group of patches)
    for (const m of group.children as T.Mesh[]) {
      if (!m.userData.casts) continue
      if (m.userData.shade && !m.userData.shade(cell)) {
        m.castShadow = false
        continue
      }
      const { center, radius } = m.geometry.boundingSphere!
      m.castShadow = !frame || shades(frame, center.x - centre.x, center.z - centre.z, highest, radius + beyond)
    }
}
