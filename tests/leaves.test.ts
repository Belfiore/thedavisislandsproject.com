import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { crown, leafBytes, leavesNight, oak, placing, type Plant } from '../src/atlas/flora'

test('leaves: the sheet is three boughs and a square with no air in it, the same on every visit, with clear air round each bough', () => {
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
  // A strip of it is white, for wood and whatever has a color of its own. The rest is dappled as leaves are, for the
  // masses inside a crown: light and dark both, and about as light on the whole as the boughs over them.
  const strip: number[] = [],
    dapple: number[] = []
  for (let j = 0; j < half; j++) for (let i = 0; i < half; i++) (i >= half * 0.82 ? strip : dapple).push(data[((half + j) * size + half + i) * 4] / 255)
  assert.ok(strip.every((tone) => tone === 1))
  dapple.sort((a, b) => a - b)
  const mean = dapple.reduce((sum, tone) => sum + tone, 0) / dapple.length
  assert.ok(mean > 0.55 && mean < 0.85, `the dapple is ${mean.toFixed(2)} on the whole`)
  assert.ok(dapple[Math.floor(dapple.length * 0.1)] < 0.55 && dapple[Math.floor(dapple.length * 0.9)] > 0.85, 'light and dark leaves')
  // Clear air carries the leaves' mean tone, not white: a card seen small takes no pale fringe.
  assert.ok(data[0] < 240 && data[3] === 0)
  // Night darkening of the cards is off until the scene sets it: a day picture is the old one.
  assert.equal(leavesNight.value, 0)
})

test('leaves: an oak is hearts and limbs under a shell of leaf cards, near and far, and only the solid part casts the shadow', () => {
  for (const close of [true, false]) {
    const form = oak(close).geometry()
    const corners = form.getAttribute('position').count
    const solid: number = form.userData.solid
    assert.ok(close ? corners / 3 > 300 && corners / 3 <= 900 : corners / 3 > 72 && corners / 3 <= 160, `${corners / 3} triangles`)
    assert.ok(solid > 0 && solid % 3 === 0 && solid < corners && (corners - solid) % 6 === 0)
    const uv = form.getAttribute('uv'),
      normal = form.getAttribute('normal'),
      position = form.getAttribute('position'),
      leaf = form.getAttribute('leaf')
    let outward = 0,
      wood = 0,
      mass = 0
    for (let i = 0; i < corners; i++) {
      const [u, v] = [uv.getX(i), uv.getY(i)]
      // The leaves are the left half of the sheet. Anything that is not a card reads the square with no air in it, and a card one of the three boughs.
      if (i < solid) assert.ok(u > 0.25 && u < 0.5 && v > 0.5)
      // Of the two, wood reads the white strip and a mass of leaves the dapple, so that no mass shows bare between the cards.
      if (i < solid) u > 0.455 ? wood++ : mass++
      else assert.ok(!(u > 0.25 && v > 0.5) && u >= 0 && u <= 0.5 && v >= 0 && v <= 1)
      if (i < solid) continue
      // A card is a point until the shader spreads its corners to face the eye, so each corner says how far it goes.
      assert.ok(Math.hypot(leaf.getX(i), leaf.getY(i)) > 0)
      // It is lit as part of its bough: its normal points out from the crown, and not along the card.
      const from = new T.Vector3(position.getX(i), position.getY(i) - 0.7, position.getZ(i)).normalize()
      if (from.dot(new T.Vector3(normal.getX(i), normal.getY(i), normal.getZ(i))) > 0.5) outward++
    }
    assert.ok(wood > 0 && mass > 0, `${wood} corners of wood and ${mass} of leaves`)
    assert.ok(outward / (corners - solid) > 0.85, `${outward} of ${corners - solid} corners`)
  }
})

test('leaves: each oak leans its own way, and its crown stays as wide and as tall as measured', () => {
  const leans: number[] = []
  for (let k = 0; k < 40; k++) {
    const plant: Plant = crown(10 + k * 7.3, 20 - k * 3.1, 11, 6, k)
    const m = placing(plant).elements
    // The crown covers the measured ground, a little wider one way than the other, untouched by the lean.
    const [long, wide] = [Math.hypot(m[0], m[1], m[2]), Math.hypot(m[8], m[9], m[10])]
    assert.ok(Math.abs(long * wide - 36) < 1e-9 && Math.abs(long - 6) < 0.7)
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
