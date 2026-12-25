// The pieces a close view is drawn from: every triangle once, each where it was, and nothing left out that could be seen.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { castInto, inView, packed, patched, shadeFrom, slight, sorted, stepFor, steps, thinned, widthOf } from '../src/atlas/patches'
import { welded } from '../src/atlas/weld'

/** Strips of ground, each `wide` across, scattered over a kilometre, with a number on every corner to know it by. */
function strips(widths: number[]) {
  const positions: number[] = [],
    marks: number[] = []
  widths.forEach((wide, i) => {
    const [x, z] = [((i * 137) % 1000) - 500, ((i * 71) % 900) - 450]
    const [a, b, c, d] = [[x, 1, z], [x + 9, 1, z], [x + 9, 1, z + wide], [x, 1, z + wide]]
    positions.push(...a, ...b, ...c, ...a, ...c, ...d)
    for (let k = 0; k < 6; k++) marks.push(i, k, 0)
  })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('mark', new T.Float32BufferAttribute(marks, 3))
  return g
}
const widths = Array.from({ length: 300 }, (_, i) => [0.03, 0.09, 0.17, 0.62, 1.5, 6][i % 6])
const ground = () => new T.Mesh(strips(widths), new T.MeshLambertMaterial())
/** The strips drawn by a geometry's own range, by their numbers. */
function shown(g: T.BufferGeometry) {
  const { start, count } = g.drawRange
  const marks = g.getAttribute('mark')
  const out: number[] = []
  for (let i = start; i < Math.min(start + count, g.index?.count ?? marks.count); i += 3) out.push(marks.getX(g.index ? g.index.getX(i) : i))
  return out
}
const parts = (group: T.Object3D) => group.children as T.Mesh<T.BufferGeometry>[]
const pass = (m: T.Mesh, when: 'onBeforeShadow' | 'onAfterShadow') => m[when](...([] as unknown as Parameters<typeof m.onBeforeShadow>))

test('a mesh in patches draws every triangle once, close to its fellows, and shares the corners of the whole', () => {
  const whole = ground()
  const ids = Array.from({ length: widths.length * 2 }, (_, i) => 1000 + (i >> 1))
  const patches = patched(whole, ids, 100)
  const drawn = parts(patches).flatMap((m) => shown(m.geometry))
  assert.deepEqual(drawn.toSorted((a, b) => a - b), ids.map((i) => i - 1000).toSorted((a, b) => a - b))
  for (const m of parts(patches)) {
    assert.equal(m.geometry.getAttribute('position'), whole.geometry.getAttribute('position'), 'a patch holds no copy')
    assert.ok(m.geometry.boundingSphere!.radius < 90)
  }
  // What a click lands on is still known by its place in the whole.
  const marks = whole.geometry.getAttribute('mark')
  whole.userData.ids.forEach((id: number, i: number) => assert.equal(id, 1000 + marks.getX(i * 3)))
})

test('a mesh of few triangles is one patch, and a patch with nothing wide enough for the view is not sent', () => {
  assert.equal(parts(patched(ground())).length, 1)
  const hairs = (casts: boolean) => {
    const m = new T.Mesh(strips([0.05, 0.05, 0.05]), new T.MeshLambertMaterial())
    m.castShadow = casts
    return m
  }
  const thin = patched(hairs(false))
  thin.userData.thin(0.5)
  assert.ok(parts(thin).every((m) => !m.visible))
  thin.userData.thin(100)
  assert.ok(parts(thin).every((m) => m.visible && m.geometry.drawRange.count > 0))
})

test('triangles go widest first, and a view draws those worth two fifths of a pixel', () => {
  const g = strips(widths)
  const at = g.getAttribute('position').array
  assert.ok(Math.abs(widthOf(at, 6) - 0.62) < 0.05)
  const { order, broad, upto } = sorted(at, Infinity)
  assert.ok([...order.subarray(0, broad[0])].every((i) => widthOf(at, i) > slight))
  upto[0].forEach((n, k) => assert.ok(k === 0 || n >= upto[0][k - 1]))
  assert.equal(upto[0].at(-1), order.length)
  for (const mesh of [thinned(ground()), patched(ground())]) {
    const seen = () => new Set((mesh instanceof T.Mesh ? [mesh as T.Mesh] : parts(mesh)).flatMap((m) => shown(m.geometry)))
    for (const sharp of [0.375, 1, 4, 30]) {
      mesh.userData.thin(sharp)
      const kept = seen()
      // Nothing as wide as two fifths of a pixel is left out.
      widths.forEach((wide, i) => wide * sharp > 0.44 && assert.ok(kept.has(i), `${wide} m at ${sharp} px/m`))
    }
    assert.equal(seen().size, widths.length)
    mesh.userData.thin(0.375)
    assert.ok(!widths.some((wide, i) => wide < 0.5 && seen().has(i)))
    assert.equal(mesh.userData.thin(0.375), false)
  }
  assert.equal(steps[stepFor(Infinity)], 0)
})

test('a pane is drawn at any distance and casts no shadow of its own; nor does a hair', () => {
  const m = ground()
  m.castShadow = true
  const count = m.geometry.getAttribute('position').count
  // Every seventh strip is glass.
  m.geometry.setAttribute('glow', new T.Float32BufferAttribute(Array.from({ length: count }, (_, i) => (Math.floor(i / 6) % 7 === 0 ? 1 : 0)), 1))
  const patches = patched(m)
  patches.userData.thin(4)
  const pictured = new Set(parts(patches).flatMap((p) => shown(p.geometry)))
  widths.forEach((_, i) => i % 7 === 0 && assert.ok(pictured.has(i)))
  for (const p of parts(patches).filter((p) => p.castShadow)) {
    const before = shown(p.geometry)
    pass(p, 'onBeforeShadow')
    assert.ok(shown(p.geometry).every((i) => i % 7 !== 0 && widths[i] > 0.15))
    pass(p, 'onAfterShadow')
    assert.deepEqual(shown(p.geometry), before)
  }
})

test('only what can throw a shadow into the view is asked for one, whichever way the sun stands', () => {
  const m = ground()
  m.castShadow = true
  const patches = patched(m, undefined, 100)
  const frame = { across: 60, deep: 60, bearing: 0, tilt: 30 }
  const casting = () => parts(patches).filter((p) => p.castShadow)
  castInto(undefined, new T.Vector3(), [patches])
  const all = casting().length
  castInto(frame, new T.Vector3(), [patches])
  const near = casting()
  assert.ok(near.length < all / 3)
  // With a low sun in the west, what stands farther west casts too.
  castInto({ ...frame, fall: [6, 0] }, new T.Vector3(), [patches])
  const west = (list: T.Mesh[]) => Math.min(...list.map((p) => p.geometry.boundingSphere!.center.x))
  assert.ok(casting().length > near.length && west(casting()) < west(near))
  castInto(undefined, new T.Vector3(), [patches])
  assert.equal(casting().length, all)
})

test('posts over the whole island are kept to the view, and all come back', () => {
  const posts = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), 400)
  for (let i = 0; i < 400; i++) posts.setMatrixAt(i, new T.Matrix4().setPosition((i % 20) * 50 - 500, 0, Math.floor(i / 20) * 50 - 500))
  const before = posts.instanceMatrix.array.slice()
  const keep = inView([posts])
  const frame = { across: 100, deep: 80, bearing: 0, tilt: 0 }
  assert.equal(keep(undefined, new T.Vector3()), false)
  assert.ok(keep(frame, new T.Vector3()))
  assert.ok(posts.count > 12 && posts.count < 80, String(posts.count))
  // Every post in the frame is among them.
  const at = new Set(Array.from({ length: posts.count }, (_, i) => `${posts.instanceMatrix.array[i * 16 + 12]}:${posts.instanceMatrix.array[i * 16 + 14]}`))
  for (const x of [-100, -50, 0, 50, 100]) for (const z of [-50, 0, 50]) assert.ok(at.has(`${x}:${z}`))
  assert.equal(keep(frame, new T.Vector3(5, 0, 5)), false, 'a small step asks nothing')
  assert.ok(keep(frame, new T.Vector3(200, 0, 0)))
  assert.ok(keep(undefined, new T.Vector3()))
  assert.equal(posts.count, 400)
  assert.deepEqual(posts.instanceMatrix.array, before)
})

test('welding joins like corners only, and draws the same triangles in the same order', () => {
  const [loose, joined] = [strips(widths), welded(strips(widths))]
  assert.equal(joined.index!.count, loose.getAttribute('position').count)
  const plain = strips([1, 1])
  plain.deleteAttribute('mark')
  assert.equal(welded(plain).getAttribute('position').count, 8, 'a square has four corners and not six')
  for (const name of ['position', 'mark'])
    for (let i = 0; i < joined.index!.count; i++) assert.equal(joined.getAttribute(name).getX(joined.index!.getX(i)), loose.getAttribute(name).getX(i))
})

test('a screen that packs its pixels closer draws no more of the hairs than an ordinary one', () => {
  const at = (sharp: number, pixels: number) => {
    packed.pixels = pixels
    const step = steps[stepFor(sharp * pixels)]
    packed.pixels = 1
    return step
  }
  for (const sharp of [0.4, 2, 6.4, 9, 30]) assert.equal(at(sharp, 1.65), at(sharp, 1))
  assert.ok(steps[stepFor(6.4)] > 0, 'close to the houses the finest hairs are still left out')
})

test('a shadow is thrown by what fills most of a cell of the shadow map, and never by less than before', () => {
  const upto = [10, 20, 30, 40, 50, 60, 90, 95, 97, 98, 99, 99, 99],
    broad = 70
  assert.equal(shadeFrom(upto, broad, 0), broad)
  assert.equal(shadeFrom(upto, broad, 0.2), broad)
  assert.equal(shadeFrom(upto, broad, 0.5), upto[steps.indexOf(0.4)])
  assert.equal(shadeFrom(upto, broad, 9), upto[0])
})
