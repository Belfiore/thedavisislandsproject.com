import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import * as T from 'three'
import { allowance, allowanceFor, type Budget } from '../src/atlas/budget'
import { beyond, crown, flora, framed, type Frame, type Plant } from '../src/atlas/flora'
import { sender, surroundMesh } from '../src/atlas/street/mesh'

// A zoom keeps its frames.
//
// Choosing the plants of a view cost thirteen to twenty-four milliseconds and sent megabytes to the card, and a zoom asked
// for it every few frames; the canvas was made smaller at the first frame of every move and larger after it; and the
// frame's allowance for building was four milliseconds however heavy the rest of the frame was. These hold the rules that
// took their place (flora.ts `Spread`, fewer.ts, budget.ts `allowanceFor`), and those for what a zoom comes to that was
// made ahead of it and yet cost its frames: the numbers sent to the card in the frame that first drew a thing (street/mesh.ts
// `sender`), the level tops round the Village, and the people who stay at a place.

/** Oaks every 20 m over a square of 1.2 km. */
const grid = () => {
  const plants: Plant[] = []
  for (let x = -600; x <= 600; x += 20) for (let z = -600; z <= 600; z += 20) plants.push(crown(x, z, 10, 5, x * 7 + z))
  return plants
}
/** The frame of a view `radius` metres from its middle to a corner. */
const view = (radius: number, bearing = 30): Frame => ({ across: radius * 0.85, deep: radius * 0.53, bearing, tilt: 50, sharp: 4 })
const meshes = (green: ReturnType<typeof flora>) => green.group.children as T.InstancedMesh[]
/** How often each mesh's plants have been set down anew. */
const sent = (green: ReturnType<typeof flora>) => meshes(green).map((m) => m.instanceMatrix.version)
/** Where the plants that are drawn stand: the point of the grid each is nearest to, for a crown stands a little off the point it was measured at. */
const drawn = (green: ReturnType<typeof flora>) => {
  const at = new Set<string>()
  const matrix = new T.Matrix4()
  for (const m of meshes(green)) {
    if (!m.visible) continue
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, matrix)
      at.add(Math.round(matrix.elements[12] / 20) * 20 + ',' + Math.round(matrix.elements[14] / 20) * 20)
    }
  }
  return at
}
/** An allowance that lets one piece be made in each frame. */
const onePiece = () => {
  let made = 0
  const budget: Budget = {
    get open() {
      return made === 0
    },
    spend() {
      made++
    },
    take(piece) {
      if (made) return false
      piece()
      made++
      return true
    },
  }
  return { budget, frame: () => (made = 0) }
}
/** As much as is asked for. */
const plenty: Budget = { open: true, spend() {}, take: (piece) => (piece(), true) }

test('how far a view has gone beyond the one its plants were chosen for', () => {
  const then = view(200)
  assert.equal(beyond(then, then, 0), 0)
  // A pan counts for what it is; a wider view for how much wider; a narrower one for nothing.
  assert.equal(beyond(then, then, 12), 12)
  assert.ok(Math.abs(beyond(view(220), then, 0) - 17 * 1.05) < 1e-9)
  assert.equal(beyond(view(120), then, 0), 0)
  // A turn swings the corners round, a lower view leans back farther, and a lower sun throws longer shadows.
  assert.ok(Math.abs(beyond(view(200, 36), then, 0) - ((6 * Math.PI) / 180) * 200 * Math.hypot(0.85, 0.53) * 1.05) < 1e-6)
  assert.ok(beyond({ ...then, tilt: 60 }, then, 0) > 10)
  assert.equal(beyond({ ...then, tilt: 40 }, then, 0), 0)
  assert.ok(Math.abs(beyond({ ...then, fall: [1, 0] }, { ...then, fall: [0.5, 0] }, 0, 30) - 15) < 1e-9)
})

test('a view on its way keeps the plants it has for as long as it is inside the ground they were chosen for', () => {
  const green = flora(grid())
  const centre = new T.Vector3()
  const moving = { pace: 'moving' as const, budget: plenty }
  // The first choice is made whole, at once: there is nothing drawn to go on with.
  assert.equal(green.detail(false, centre, 200, true, view(200), moving), true)
  const first = sent(green)
  // A zoom in, a short pan and a little of a zoom out: nothing is chosen and nothing is sent to the card.
  for (const [radius, x] of [[190, 0], [170, 4], [150, 8], [200, 8], [206, 10]] as const) {
    green.detail(false, centre.set(x, 0, 0), radius, true, view(radius), moving)
    assert.deepEqual(sent(green), first, `at ${radius} m`)
  }
  assert.equal(green.detail(false, centre, 206, true, view(206), moving), false)
  // It is owed a choice of its own all the same, for when it comes to rest.
  assert.equal(green.owing, true)
})

test('a choice begun while the last one covers the view is made a kind at a time, and none of the view is missing meanwhile', () => {
  const plants = grid()
  const green = flora(plants)
  const { budget, frame } = onePiece()
  const centre = new T.Vector3()
  green.detail(false, centre, 150, true, view(150), { pace: 'moving', budget })
  // A zoom out, two in a hundred wider with each frame and drifting a metre, with time for one piece of a choice in each.
  let most = 0,
    choices = 0,
    before = sent(green),
    radius = 150
  for (let n = 0; n < 60; n++) {
    radius *= 1.02
    centre.set(n, 0, n * 0.5)
    frame()
    green.detail(false, centre, radius, true, view(radius), { pace: 'moving', budget })
    const now = sent(green)
    const changed = now.filter((v, i) => v !== before[i]).length
    most = Math.max(most, changed)
    if (changed) choices++
    before = now
    // Every tree inside the frame is drawn, in every frame, whatever is under way.
    const there = drawn(green)
    for (const p of plants) if (framed(view(radius), p.x - centre.x, p.z - centre.z, 0)) assert.ok(there.has(p.x + ',' + p.z), `the tree at ${p.x}, ${p.z} is missing at ${Math.round(radius)} m`)
  }
  // No frame set down more than the meshes of a kind or two, where a choice made at once sets down every one of them.
  const all = meshes(green).length
  assert.ok(most <= 4 && most < all / 2, `${most} of ${all} meshes in one frame`)
  // And the view, more than three times as wide by the end, was chosen for in most of its frames a little, not whole in a few.
  assert.ok(choices > 20, `${choices} frames did a piece`)
})

test('a view come to rest is chosen for exactly, as one that had never moved is', () => {
  const plants = grid()
  const [moved, fresh] = [flora(plants), flora(plants)]
  const { budget, frame } = onePiece()
  const centre = new T.Vector3()
  moved.detail(false, centre, 150, true, view(150), { pace: 'moving', budget })
  for (let radius = 153; radius < 260; radius *= 1.02) {
    frame()
    moved.detail(false, centre.set(radius - 150, 0, 0), radius, true, view(radius), { pace: 'moving', budget })
  }
  // It rests where it is, and is given frames until it is owed nothing.
  const [at, radius] = [centre.clone(), 258]
  let frames = 0
  for (; frames < 200; frames++) {
    frame()
    moved.detail(false, at, radius, true, view(radius), { pace: 'still', budget })
    if (!moved.owing) break
  }
  assert.ok(frames > 2 && frames < 200, `${frames} frames`)
  fresh.detail(false, at, radius, true, view(radius))
  const [a, b] = [meshes(moved), meshes(fresh)]
  assert.equal(a.length, b.length)
  for (const [i, m] of a.entries()) {
    assert.equal(m.count, b[i].count, m.name)
    assert.equal(m.visible, b[i].visible, m.name)
    const kept = (m.userData.casts as number | undefined) ?? m.count
    assert.equal(kept, (b[i].userData.casts as number | undefined) ?? b[i].count, m.name)
    assert.deepEqual(Array.from(m.instanceMatrix.array.subarray(0, kept * 16)), Array.from(b[i].instanceMatrix.array.subarray(0, kept * 16)), m.name)
    assert.deepEqual(Array.from(m.instanceColor!.array.subarray(0, kept * 3)), Array.from(b[i].instanceColor!.array.subarray(0, kept * 3)), m.name)
    assert.equal(m.geometry.drawRange.count, b[i].geometry.drawRange.count, m.name)
  }
  // Once chosen for, it is left alone.
  frame()
  assert.equal(moved.detail(false, at, radius, true, view(radius), { pace: 'still', budget }), false)
})

test('a view that has left what is drawn is chosen for whole, at once', () => {
  const plants = grid()
  const green = flora(plants)
  const { budget, frame } = onePiece()
  green.detail(false, new T.Vector3(), 150, true, view(150), { pace: 'moving', budget })
  // A jump of four hundred metres, with time for one piece only: every tree of the new view is there in that frame.
  const centre = new T.Vector3(400, 0, 100)
  frame()
  assert.equal(green.detail(false, centre, 150, true, view(150), { pace: 'moving', budget }), true)
  const there = drawn(green)
  for (const p of plants) if (framed(view(150), p.x - centre.x, p.z - centre.z, 0)) assert.ok(there.has(p.x + ',' + p.z), `${p.x}, ${p.z}`)
  // And so is one that left in the middle of a choice.
  frame()
  green.detail(false, centre.set(400, 0, 180), 150, true, view(150), { pace: 'moving', budget })
  frame()
  green.detail(false, centre.set(-300, 0, -300), 150, true, view(150), { pace: 'moving', budget })
  const after = drawn(green)
  for (const p of plants) if (framed(view(150), p.x - centre.x, p.z - centre.z, 0)) assert.ok(after.has(p.x + ',' + p.z), `${p.x}, ${p.z}`)
})

test('the plants of a view are set down nearest first', () => {
  const green = flora(grid())
  const frame = view(180, 30)
  green.detail(false, new T.Vector3(), 180, true, frame)
  const turn = (30 * Math.PI) / 180
  const matrix = new T.Matrix4()
  let checked = 0
  for (const m of meshes(green)) {
    if (m.userData.form !== 'far' || m.count < 2) continue
    let last = -Infinity
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, matrix)
      const depth = matrix.elements[12] * Math.sin(turn) - matrix.elements[14] * Math.cos(turn)
      // A crown stands a little off the point it was measured at, so within half a metre.
      assert.ok(depth >= last - 0.5, `${m.name}: ${depth} after ${last}`)
      last = depth
      checked++
    }
  }
  assert.ok(checked > 50)
})

test('two plants within a millimetre of each other in depth stand in the order of their exact depths, as they always did', () => {
  // Forty oaks in a row across the view, each a tenth of a millimetre or so nearer or farther than the next, in no order.
  const zOf = new Map<number, number>()
  const plants: Plant[] = []
  for (let j = 0; j < 40; j++) {
    const [x, z] = [-390 + j * 20, (((j * 17) % 40) - 20) * 0.00002]
    zOf.set(x + 390, z)
    plants.push(crown(x, z, 10, 5, j))
  }
  const green = flora(plants)
  // Looking north, the depth of a plant is how far south it is not: the one farthest south comes first.
  green.detail(false, new T.Vector3(), 500, true, view(500, 0))
  const matrix = new T.Matrix4()
  let checked = 0
  for (const m of meshes(green)) {
    if (m.userData.form !== 'far') continue
    let last = Infinity
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, matrix)
      const z = zOf.get(Math.round((matrix.elements[12] + 390) / 20) * 20)!
      assert.ok(z < last, `${m.name}: ${z} after ${last}`)
      last = z
      checked++
    }
  }
  assert.equal(checked, 40)
})

test('a frame that is heavy without building builds less, and none builds for more than four milliseconds', () => {
  // Over the whole island the rest of a frame is three or four milliseconds: the allowance is whole.
  assert.equal(allowanceFor(0), allowance)
  assert.equal(allowanceFor(4), allowance)
  assert.equal(allowanceFor(7), allowance)
  // Over a street close to it is eight to ten, and what is left of eleven is the allowance.
  assert.equal(allowanceFor(8), 3)
  assert.equal(allowanceFor(9.5), 1.5)
  // Never nothing: what a view waits for is still made, a piece to a frame.
  assert.equal(allowanceFor(10.5), 1)
  assert.equal(allowanceFor(40), 1)
  // And it only ever shrinks with the rest of the frame.
  for (let other = 0, last = Infinity; other < 30; other += 0.25) {
    const now = allowanceFor(other)
    assert.ok(now <= last && now <= allowance && now >= 1)
    last = now
  }
})

test('numbers are handed to the card ahead of the mesh they belong to, four megabytes to a frame', () => {
  const post = sender()
  const list = (bytes: number) => new T.BufferAttribute(new Float32Array(bytes / 4), 1)
  const [a, b, c, big] = [list(1.5e6), list(1.5e6), list(1.5e6), list(9e6)]
  // The mesh is never drawn, never left out of a view and never clicked: the renderer sends what it is made of all the same.
  assert.equal((post.mesh.material as T.Material).visible, false)
  assert.equal(post.mesh.frustumCulled, false)
  post.begin()
  assert.equal(post.take(a), true)
  assert.equal(post.take(b), true)
  assert.equal(post.take(c), false, 'a third would make it four and a half')
  assert.deepEqual(Object.values(post.mesh.geometry.attributes), [a, b])
  assert.equal(post.bytes, 3e6)
  // The next frame lets go of those and takes the next; a list longer than a frame's share goes by itself.
  post.begin()
  assert.equal(post.take(c), true)
  assert.equal(post.take(big), false)
  assert.deepEqual(Object.values(post.mesh.geometry.attributes), [c])
  post.begin()
  assert.equal(post.take(big), true)
  assert.equal(post.take(a), false)
  // A scene that makes everything in one call hands everything over in it.
  post.begin(true)
  for (const part of [a, b, c, big]) assert.equal(post.take(part), true)
  post.begin()
  assert.equal(Object.keys(post.mesh.geometry.attributes).length, 0)
  assert.equal(post.bytes, 0)
})

test('the level tops round the Village are made ahead of the zoom out that shows them, a step at a time', (t) => {
  /** The triangles a view would be sent, and how many meshes hold them. */
  const shown = (root: T.Object3D) => {
    let [meshes, corners] = [0, 0]
    root.traverseVisible((o) => {
      if (!(o instanceof T.Mesh) || o instanceof T.InstancedMesh || !(o.material as T.Material).visible) return
      meshes++
      corners += o.geometry.drawRange.count === Infinity ? o.geometry.attributes.position.count : o.geometry.drawRange.count
    })
    return [meshes, corners]
  }
  // The walls of brick and the names over the doors are drawn on a canvas: here, on one that draws nothing.
  const pen = new Proxy({} as Record<string | symbol, unknown>, {
    get: (kept, key) => (key in kept ? kept[key] : key === 'measureText' ? () => ({ width: 10, actualBoundingBoxAscent: 5, actualBoundingBoxDescent: 2 }) : () => undefined),
    set: (kept, key, value) => ((kept[key] = value), true),
  })
  const page = globalThis as { document?: unknown }
  const had = page.document
  page.document = { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) }
  t.after(() => void (page.document = had))
  const [ahead, direct] = [surroundMesh(true), surroundMesh(true)]
  // Made in the map's idle moments, a piece to each: the roofs first, then the level tops.
  const { budget, frame } = onePiece()
  let moments = 0
  for (; ahead.ahead(budget); moments++) {
    frame()
    assert.ok(moments < 20000)
  }
  assert.ok(moments > 50, `${moments} moments`)
  const held = ahead.group.children.length
  // The frame of a zoom out that first shows the level tops then makes nothing, and shows what one that made them at once does.
  let pieces = 0
  const counted: Budget = { open: true, spend() {}, take: (piece) => (pieces++, piece(), true) }
  ahead.detail(false, false, new T.Vector3(), 400, true, undefined, counted)
  direct.detail(false, false, new T.Vector3(), 400, true)
  assert.equal(pieces, 0)
  assert.equal(ahead.group.children.length, held)
  assert.deepEqual(shown(ahead.group), shown(direct.group))
  // And the close view after it has its roofs without a step more.
  ahead.detail(true, false, new T.Vector3(), 400, true, undefined, counted)
  direct.detail(true, false, new T.Vector3(), 400, true)
  assert.equal(pieces, 0)
  assert.equal(ahead.waiting, false)
  assert.deepEqual(shown(ahead.group), shown(direct.group))
})

test('the close form of a kind of plant is modelled ahead of the view that first shows it, and shown no sooner', () => {
  const plants: Plant[] = [...grid().slice(0, 40), ...grid().slice(40, 60).map((p): Plant => ({ ...p, kind: 'sabal' })), ...grid().slice(60, 80).map((p): Plant => ({ ...p, kind: 'shrub' }))]
  const [ahead, direct] = [flora(plants), flora(plants)]
  const near = (green: ReturnType<typeof flora>) => meshes(green).filter((m) => m.userData.form === 'near')
  // A view of the whole island models no close form at all: that is what opening the map no longer pays for.
  for (const green of [ahead, direct]) green.detail(false, new T.Vector3(), 2000, true, view(2000))
  assert.equal(near(direct).length, 0)
  // In the map's idle moments, a kind to each.
  let moments = 0
  while (ahead.ahead()) assert.ok(++moments < 50)
  assert.ok(moments >= 2 && near(ahead).length >= 3, `${near(ahead).length} close forms after ${moments} moments`)
  for (const m of near(ahead)) assert.ok(m.count === 0 && !m.visible, 'a form made ahead is drawn before a view wants it')
  assert.equal(ahead.ahead(), false)
  // The first close view then has nothing to model, and shows what one that modelled in its own frame shows.
  const held = meshes(ahead).length
  const close = view(60)
  for (const green of [ahead, direct]) green.detail(true, new T.Vector3(-600, 0, -500), 60, true, { ...close, sharp: 40 })
  assert.equal(meshes(ahead).length, held)
  const drawn = (green: ReturnType<typeof flora>) => meshes(green).filter((m) => m.visible && m.count).map((m) => [m.name, m.userData.form, m.count]).sort()
  assert.ok(drawn(direct).some(([, form]) => form === 'near'), 'the close view draws no close form')
  assert.deepEqual(drawn(ahead), drawn(direct))
  ahead.dispose()
  direct.dispose()
})

test('the scene gives a zoom its frames: plants a kind at a time, a canvas that keeps its size, and a hand that counts at the end of the zoom', () => {
  const read = (file: string) => readFileSync(new URL('../src/atlas/' + file, import.meta.url), 'utf8')
  const scene = read('scene.ts')
  const frame = scene.slice(scene.indexOf('function picture('), scene.indexOf('function resize()'))
  // The map's plants are chosen as `Spread` says, with their own little time and the frame's; on the street they are chosen at once, as before.
  assert.match(frame, /const spread = walk \? undefined : \{ pace: settled \? \('still' as const\) : \('moving' as const\), budget: greenTime \}/)
  assert.match(frame, /green\?\.detail\(fine, [^\n]*, planted, spread\)/)
  assert.match(frame, /if \(!walk && greens\.some\(\(green\) => green\?\.owing\)\) pending\(\)/, 'frames are asked for until no sheet is owed a choice')
  assert.match(scene, /const settling = 300\n/)
  // The canvas is given the pixels of the picture at rest, and a moving picture with fewer is drawn into a part of it.
  assert.match(frame, /const sized = shaded \? ratio : whole\n\s*if \(Math\.abs\(sized - renderer\.getPixelRatio\(\)\) > 0\.001\) \{\n\s*renderer\.setPixelRatio\(sized\)/)
  assert.equal(frame.match(/renderer\.setPixelRatio\(/g)?.length, 1)
  assert.match(frame, /else if \(ratio > whole \* 0\.999\) renderer\.render\(scene, walk \? walker\.camera : camera\)\n\s*else lesser\.draw\(scene, walk \? walker\.camera : camera, ratio \/ whole\)/)
  const fewer = read('fewer.ts')
  assert.doesNotMatch(fewer, /setPixelRatio|setSize\(/, 'the canvas is not resized to draw fewer pixels')
  assert.match(fewer, /renderer\.copyFramebufferToTexture\(sheet, corner\)/)
  // A press, a notch of the wheel or a key holds back the steps that wait for the hand, whether or not the view moved for it.
  assert.match(scene, /\(now - movedAt < linger \|\| now - heldAt < holdFor\) && \(step\.waits \|\| now - step\.began < 3000\)/)
  assert.match(scene, /flight = undefined\n\s*heldAt = performance\.now\(\)/)
  // What is made ahead of need has its shaders compiled ahead too, and the bridges are among it.
  assert.match(scene, /const span = \(\) => \[decksOver, landing\]\.some\(\(part\) => !!part\?\.waiting && \(part\.prepare\(\), true\)\)/)
  assert.match(scene, /void renderer\.compileAsync\(made, camera, scene\)\.catch/)
  // And its numbers handed to the card ahead of the frame that first draws it, where there is a card.
  assert.match(scene, /if \(!software\) for \(const made of \[around\.group, yard\?\.group, decksOver\?\.group, landing\?\.group\]\) if \(made\) handAhead\(made\)/)
  assert.match(frame, /perf\?\.part\('render'\)\n\s*if \(posting\.length \|\| handing\.bytes\) handOver\(\)/)
  assert.match(scene, /if \(top === scene && !handing\.take\(part\)\) break\n\s*posting\.shift\(\)/, 'what has left the scene is let go, and a frame takes no more than its share')
  // The people who stay at a place are made in a moment between frames, with the hand off the map.
  assert.match(scene, /again\(\(\) => import\('\.\/life\/places'\)\)\.then\(\(m\) => \(m \? new Promise<[^\n]*void idle\(\(\) => \(setTimeout\(request\), made\(m\.peopleInPlaces\(\)\)\), true\)/)
  assert.doesNotMatch(scene, /\.then\(\(m\) => \(setTimeout\(request\), m\.peopleInPlaces\(\)\)\)/)
  // What is made after the first picture waits for the hand as well: the bridges, Bayshore and its trees, a good part of a
  // second each, and the city on the far shores, which never takes more of an idle moment than it was given.
  assert.match(scene, /laying = next\.length \? idle\(lay, true\) : 0/)
  assert.match(scene, /laying = idle\(lay, true\)/)
  assert.match(scene, /performance\.now\(\) - from < Math\.min\(6, room\)\) more = !!far\?\.city\?\.prepare\(\)\n\s*founding = more \? idle\(buildFar, true\) : 0/)
  assert.doesNotMatch(scene, /idle\((lay|buildFar)\)/)
  // The close forms of the plants are modelled ahead, with the roofs and the ground.
  assert.match(scene, /\|\| span\(\) \|\| \[greenery, trees, avenue\]\.some\(\(green\) => !!green\?\.ahead\(\)\)/)
  // A canvas is given its new size only in a frame that is drawn into it, and a lost card draws nothing.
  assert.match(frame, /if \(unfitted && !undrawn\) size\(\)/)
  assert.match(scene, /function paint\(time: number, at: number, wanted: boolean\) \{\n\s*if \(!view \|\| lost\) return/)
})
