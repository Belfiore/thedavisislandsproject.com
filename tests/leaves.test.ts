import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { crown, leafBytes, leavesNight, oak, placing, type Plant } from '../src/atlas/flora'

test('leaves: the sheet is three boughs and a solid square, the same on every visit, with clear air round each bough', () => {
  const { data, size } = leafBytes()
  assert.equal(data.length, size * size * 4)
  assert.deepEqual([...leafBytes().data.slice(size * 400, size * 400 + 256)], [...data.slice(size * 400, size * 400 + 256)])
  const half = size / 2
  const cell = (cluster: number) => {
    const ox = (cluster % 2) * half,
      oy = Math.floor(cluster / 2) * half
    let leaf = 0,
      rim = 0,
      tones = 0
    for (let j = 0; j < half; j++)
      for (let i = 0; i < half; i++) {
        const at = ((oy + j) * size + ox + i) * 4
        if (data[at + 3] > 107) {
          leaf++
          tones += data[at]
        }
        // The outermost texels of a bough's square: what a neighbour would bleed into.
        if ((i < 3 || j < 3 || i >= half - 3 || j >= half - 3) && data[at + 3] > 0) rim++
      }
    return { share: leaf / (half * half), rim, tone: tones / Math.max(1, leaf) / 255 }
  }
  for (const cluster of [0, 1, 2]) {
    const { share, rim, tone } = cell(cluster)
    assert.ok(share > 0.22 && share < 0.5, `bough ${cluster} fills ${share.toFixed(2)} of its square`)
    assert.equal(rim, 0, `bough ${cluster} stops short of its square's edge`)
    // The tone is laid over the card's own green: it only darkens, and not by much.
    assert.ok(tone > 0.6 && tone < 0.95, `bough ${cluster} tone ${tone.toFixed(2)}`)
  }
  const solid = cell(3)
  assert.equal(solid.share, 1)
  assert.equal(solid.tone, 1)
  // Clear air carries the leaves' mean tone, not white: a card seen small takes no pale fringe.
  assert.ok(data[0] < 240 && data[3] === 0)
  // Night darkening of the cards is off until the scene sets it: a day picture is the old one.
  assert.equal(leavesNight.value, 0)
})

test('leaves: a near oak is hearts and limbs under a shell of leaf cards, and only the solid part casts the shadow', () => {
  const near = oak(true).geometry(),
    far = oak(false).geometry()
  const corners = near.getAttribute('position').count
  const solid: number = near.userData.solid
  assert.ok(corners / 3 > 300 && corners / 3 < 500, `${corners / 3} triangles`)
  assert.equal(far.getAttribute('position').count / 3, 72)
  assert.equal(far.userData.solid, undefined, 'the plain oak has no cards')
  assert.ok(solid > 0 && solid % 3 === 0 && solid < corners)
  // Each card is two triangles, and there are nine to a cluster of leaves.
  assert.equal((corners - solid) / 6, 7 * 9)
  const uv = near.getAttribute('uv'),
    normal = near.getAttribute('normal'),
    position = near.getAttribute('position')
  for (let i = 0; i < corners; i++) {
    const u = uv.getX(i),
      v = uv.getY(i)
    // Anything that is not a card reads the solid square of the sheet; a card reads one of the three boughs.
    if (i < solid) assert.ok(u > 0.5 && v > 0.5)
    else assert.ok(!(u > 0.5 && v > 0.5) && u >= 0 && u <= 1 && v >= 0 && v <= 1)
  }
  // A card's corners are lit as part of the crown: each normal points out from the crown's middle, not along the card.
  let outward = 0
  for (let i = solid; i < corners; i++) {
    const from = new T.Vector3(position.getX(i), position.getY(i) - 0.82, position.getZ(i)).normalize()
    if (from.dot(new T.Vector3(normal.getX(i), normal.getY(i), normal.getZ(i))) > 0.5) outward++
  }
  assert.ok(outward / (corners - solid) > 0.9, `${outward} of ${corners - solid} corners`)
})

test('leaves: each oak leans its own way, and its crown stays as wide and as tall as measured', () => {
  const leans: number[] = []
  for (let k = 0; k < 40; k++) {
    const plant: Plant = crown(10 + k * 7.3, 20 - k * 3.1, 11, 6, k)
    const m = placing(plant).elements
    // The crown's width east and south is the measured radius, untouched by the lean.
    assert.ok(Math.abs(Math.hypot(m[0], m[1], m[2]) - 6) < 1e-9 && Math.abs(Math.hypot(m[8], m[9], m[10]) - 6) < 1e-9)
    // The height is the up part of the up column; the lean is what that column carries sideways.
    const lean = Math.hypot(m[4], m[6]) / m[5]
    assert.ok(lean > 0.029 && lean < 0.121, `lean ${lean.toFixed(3)}`)
    leans.push(Math.atan2(m[6], m[4]))
    assert.deepEqual(placing(plant).elements, m)
  }
  // The leans point all round the compass, not one way.
  const quarters = new Set(leans.map((a) => Math.floor(((a + Math.PI) / (Math.PI * 2)) * 4)))
  assert.equal(quarters.size, 4)
  // A palm stands as it did.
  const palm = placing(crown(0, 0, 14, 1.9, 3)).elements
  assert.equal(palm[4], 0)
  assert.equal(palm[6], 0)
})
