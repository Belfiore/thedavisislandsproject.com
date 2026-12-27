// The squares of the island's roofs are worked out away from the frames (src/atlas/street/roofs.worker.ts)
// and handed to the map as lists of numbers. These hold what comes of that to what the map makes itself.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { budget, unbounded } from '../src/atlas/budget'
import { buffersOf, islandMesh, roofsOf, type Remote, type Roofs } from '../src/atlas/street/mesh'
import { roofsRemote } from '../src/atlas/street/roofs-remote'
import { islandBuildings } from '../src/content/island'

/** What a worker would do, in this thread: the buildings and the roofs go through a copy each way, as a message does. */
const copied = (): Remote & { asked: number; answer: () => void } => {
  const due: (() => void)[] = []
  const self = {
    asked: 0,
    ask(list: Parameters<Remote['ask']>[0], dressed: boolean, pieces: boolean, done: (made: Roofs | undefined) => void) {
      self.asked++
      due.push(() => {
        const made = roofsOf(structuredClone(list), dressed, pieces)
        done(structuredClone(made, { transfer: buffersOf(made) }))
      })
    },
    /** The answers so far arrive. */
    answer() {
      for (const one of due.splice(0)) one()
    },
    dispose() {},
  }
  return self
}
/** Every mesh under an object with what it draws: its name, its numbers, its range and its flags. */
const drawn = (root: T.Object3D) => {
  const all: unknown[] = []
  root.traverse((o) => {
    const m = o as T.Mesh
    if (!m.isMesh) return
    const g = m.geometry
    all.push({
      name: m.name,
      range: [g.drawRange.start, g.drawRange.count],
      casts: m.castShadow,
      receives: m.receiveShadow,
      order: m.renderOrder,
      box: g.boundingBox ? [...g.boundingBox.min.toArray(), ...g.boundingBox.max.toArray()] : null,
      attributes: Object.entries(g.attributes).map(([name, a]) => [name, a.itemSize, a.normalized, a.array.length, Array.from(a.array as Float32Array).reduce((n, v, i) => (n + v * ((i % 97) + 1)) % 1e9, 0)]),
      ids: m.userData.ids ? [m.userData.ids.length, (m.userData.ids as number[]).reduce((n, v, i) => (n + v * ((i % 89) + 1)) % 1e9, 0)] : null,
    })
  })
  return all
}
const close = new T.Vector3(0, 0, 0)
// The buildings of the squares nearest the middle of the island: enough to have every kind among them, and few enough to be made twice in a check.
const some = islandBuildings.filter((b) => Math.hypot(b.ring[0][0] + 82.458, b.ring[0][1] - 27.922) < 0.006)

test('roofs worked out away from the frames are the roofs the map makes itself: the same triangles, patches, shadows and buildings to click', () => {
  assert.ok(some.length > 150, `${some.length} buildings`)
  const here = islandMesh(some, true)
  here.detail(true, close, 1e6, true, true)
  const remote = copied()
  const there = islandMesh(some, true, true, remote)
  const building = budget(1e9)
  for (let turn = 0; turn < 400; turn++) {
    building.begin()
    there.detail(true, close, 1e6, false, true, undefined, building)
    remote.answer()
    if (there.finished === there.squares) break
  }
  assert.equal(there.finished, there.squares, 'every square was made')
  assert.ok(remote.asked >= there.squares, 'and each was asked of the worker')
  const [a, b] = [drawn(here.group), drawn(there.group)]
  assert.equal(b.length, a.length)
  // The squares are made in another order (the nearest first), so they are told apart by what they hold.
  const key = (one: unknown) => JSON.stringify(one)
  assert.deepEqual(b.map(key).sort(), a.map(key).sort())
})

test('no more than two squares are being worked out at a time, and a frame waits for none of them', () => {
  const remote = copied()
  const isle = islandMesh(some, true, true, remote)
  const building = budget(4)
  building.begin()
  // Nothing to make here yet: the frame is not asked for again, and the answer wakes the map when it comes.
  assert.equal(isle.detail(true, close, 1e6, false, true, undefined, building), false)
  assert.equal(remote.asked, Math.min(2, isle.squares))
  assert.equal(isle.finished, 0)
  assert.equal(building.spent, 0, 'the frame spent nothing on roofs')
  building.begin()
  isle.detail(true, close, 1e6, false, true, undefined, building)
  assert.equal(remote.asked, Math.min(2, isle.squares), 'the same two are not asked for twice')
  remote.answer()
  building.begin()
  assert.equal(isle.detail(true, close, 1e6, false, true, undefined, building), true, 'with roofs handed over, their meshes are still to make')
})

test('where there is no worker, or it fails, the map makes the roofs itself within its allowance', async () => {
  let woken = 0
  const none = roofsRemote(() => woken++, () => {
    throw new Error('no workers here')
  })
  const told: (Roofs | undefined)[] = []
  none.ask(some.slice(0, 3), true, true, (made) => told.push(made))
  assert.equal(told.length, 0, 'the answer comes in a turn of its own')
  await Promise.resolve()
  assert.equal(JSON.stringify(told), '[null]')
  assert.equal(woken, 1)
  // And one that dies with a square asked of it.
  const fake = { onmessage: null, onerror: null as null | (() => void), onmessageerror: null, postMessage() {}, terminate() {} }
  const dying = roofsRemote(() => woken++, () => fake as unknown as Worker)
  const answers: unknown[] = []
  const had = (globalThis as { Worker?: unknown }).Worker
  ;(globalThis as { Worker?: unknown }).Worker = function () {}
  try {
    const live = roofsRemote(() => woken++, () => fake as unknown as Worker)
    live.ask(some.slice(0, 3), true, true, (made) => answers.push(made))
    fake.onerror!()
    assert.equal(JSON.stringify(answers), '[null]')
    live.ask(some.slice(0, 3), true, true, (made) => answers.push(made))
    await Promise.resolve()
    assert.equal(JSON.stringify(answers), '[null,null]', 'and nothing more is asked of it')
  } finally {
    ;(globalThis as { Worker?: unknown }).Worker = had
  }
  void dying
  // The island then makes them here.
  const failing: Remote = { ask: (_list, _dressed, _pieces, done) => done(undefined), dispose() {} }
  const isle = islandMesh(some, true, true, failing)
  for (let turn = 0; turn < 20000 && isle.finished < isle.squares; turn++) {
    const building = budget(4)
    building.begin()
    isle.detail(true, close, 1e6, false, true, undefined, building)
  }
  assert.equal(isle.finished, isle.squares)
  void unbounded
})

test('the scene gives the island its worker, and the worker makes what the map would', () => {
  const scene = readFileSync('src/atlas/scene.ts', 'utf8')
  assert.match(scene, /islandMesh\(buildings, true, true, \(roofing = roofsRemote\(\(\) => loop\.request\(\)\)\)\)/)
  assert.match(scene, /roofing\?\.dispose\(\)/)
  const worker = readFileSync('src/atlas/street/roofs.worker.ts', 'utf8')
  assert.match(worker, /roofsOf\(data\.list, data\.dressed, data\.pieces\)/)
  assert.match(worker, /buffersOf\(made\)/)
})
