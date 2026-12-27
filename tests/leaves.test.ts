import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { crown, leafBytes, leavesNight, oak, placing, type Plant } from '../src/atlas/flora'

test('leaves: the sheet is six ragged boughs, a thick one, bark and a white strip, the same on every visit, with clear air round each bough', () => {
  const { data, size } = leafBytes()
  assert.equal(data.length, size * size * 4)
  assert.deepEqual([...leafBytes().data.slice(size * 400, size * 400 + 256)], [...data.slice(size * 400, size * 400 + 256)])
  const half = size / 2
  const bough = (ox: number, oy: number, n: number) => {
    let leaf = 0,
      rim = 0,
      tones = 0
    const faces = new Set<string>()
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const at = ((oy + j) * size + ox + i) * 4
        if (data[at + 3] > 107) {
          leaf++
          tones += data[at]
          faces.add(`${data[at + 1] > 150 ? 1 : data[at + 1] < 106 ? -1 : 0} ${data[at + 2] > 150 ? 1 : data[at + 2] < 106 ? -1 : 0}`)
        }
        // The outermost texels of a bough's square: what a neighbour would bleed into.
        if ((i < 3 || j < 3 || i >= n - 3 || j >= n - 3) && data[at + 3] > 0) rim++
      }
    return { share: leaf / (n * n), rim, tone: tones / Math.max(1, leaf) / 255, faces: faces.size }
  }
  const boughs = [bough(0, 0, half), bough(half, 0, half), bough(0, half, 128), bough(128, half, 128), bough(0, half + 128, 128), bough(128, half + 128, 128), bough(half, half, 160)]
  for (const [i, { share, rim, tone, faces }] of boughs.entries()) {
    // One with more air than leaf reads as a spray and not as a ball. The sixth is bare twigs, and the thick one is for the inside of a crown.
    assert.ok(share > (i === 5 ? 0.05 : 0.12) && share < 0.45, `bough ${i} fills ${share.toFixed(2)} of its square`)
    assert.equal(rim, 0, `bough ${i} stops short of its square's edge`)
    // The tone is laid over the card's own green: it only darkens, and not by much.
    assert.ok(tone > 0.55 && tone < 0.95, `bough ${i} tone ${tone.toFixed(2)}`)
    // Its leaves face every way, so that each tuft has a light side and a dark one.
    assert.equal(faces, 9, `bough ${i} faces ${faces} ways`)
  }
  assert.ok(bough(half + 43, half + 43, 74).share > 0.8, 'the middle of the thick one, which clothes the sides of a hedge, has hardly any air in it')
  // A strip of the last square is white, for smooth wood and whatever has a color of its own, and under the thick bough lies
  // bark: no air in it, and plates and furrows both.
  const strip: number[] = [],
    bark: number[] = []
  for (let j = 0; j < half; j++)
    for (let i = 0; i < half; i++) {
      const at = ((half + j) * size + half + i) * 4
      if (i < half * 0.8 && j < 166) continue
      assert.equal(data[at + 3], 255)
      ;(i >= half * 0.8 ? strip : bark).push(data[at] / 255)
    }
  assert.ok(strip.every((tone) => tone === 1))
  bark.sort((a, b) => a - b)
  assert.ok(bark[Math.floor(bark.length * 0.1)] < 0.75 && bark[Math.floor(bark.length * 0.9)] > 0.93, 'furrows and plates')
  // Clear air carries the leaves' mean tone, not white: a card seen small takes no pale fringe.
  assert.ok(data[0] < 240 && data[3] === 0)
  // Night darkening of the cards is off until the scene sets it: a day picture is the old one.
  assert.equal(leavesNight.value, 0)
})

test('leaves: an oak is a trunk and limbs of bark under leaf cards, near and far, closed inside by wide shaded ones, and those and the wood are drawn however few of the others are', () => {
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
      within = 0,
      others = 0,
      limbs = 0
    for (let i = 0; i < corners; i++) {
      const [u, v] = [uv.getX(i), uv.getY(i)]
      const away = Math.hypot(position.getX(i), position.getZ(i))
      const inside = leaf.getW(i) > 0.99 && leaf.getW(i) < 0.999
      if (i < solid && !inside) {
        // All that is solid is wood, and has the bark of the sheet or its white strip: no smooth mass of green shows where the leaves part.
        assert.ok(u > 0.25 && u <= 0.5 && v >= 0.75 && (v > 0.82 || u > 0.47), `wood reads ${u.toFixed(2)}, ${v.toFixed(2)}`)
        // It forks under the crown, in the far form too, and the limbs go out into the leaves.
        if (away > 0.35) limbs++
        continue
      }
      // The leaves are the left half of the sheet, and a card never reads the bark.
      assert.ok(u >= 0 && u <= 0.5 && v >= 0 && v <= 1 && !(u > 0.25 && v > 0.82))
      // A card is a point until the shader spreads its corners to face the eye, so each corner says how far it goes.
      assert.ok(Math.hypot(leaf.getX(i), leaf.getY(i)) > 0)
      if (inside) {
        // What closes the inside comes with the wood, so that it is drawn however few of the rest are, and stays inside the outline.
        assert.ok(i < solid)
        assert.ok(away + Math.hypot(leaf.getX(i), leaf.getY(i)) * 0.5 < 1.12, `${away.toFixed(2)} out, ${Math.hypot(leaf.getX(i), leaf.getY(i)).toFixed(2)} wide`)
        within++
      } else others++
      // It is lit as part of its bough: its normal points out from the crown, and not along the card.
      if (inside) continue
      const from = new T.Vector3(position.getX(i), position.getY(i) - 0.7, position.getZ(i)).normalize()
      if (from.dot(new T.Vector3(normal.getX(i), normal.getY(i), normal.getZ(i))) > 0.5) outward++
    }
    assert.ok(limbs >= 3, `${limbs} corners of limbs`)
    assert.ok(within / 6 >= (close ? 10 : 8), `${within / 6} cards inside`)
    assert.equal(others, corners - solid)
    assert.ok(outward / others > 0.8, `${outward} of ${corners - solid} corners`)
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
