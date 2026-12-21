import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cell, cellWidth, field, fit, inkAt, rangeAt, sheetWidth, shelves, spread } from '../src/atlas/street/letters'

test('lettering: the field is half on a letter’s edge, rises inside it and falls outside, a texel at a time', () => {
  // A bar of ink 12 texels wide and 10 high in a 40 by 24 picture.
  const width = 40,
    height = 24
  const ink = new Uint8Array(width * height)
  for (let y = 7; y < 17; y++) for (let x = 14; x < 26; x++) ink[y * width + x] = 255
  const far = field(ink, width, height)
  const at = (x: number, y: number) => far[y * width + x]
  // The edge lies between texel 13 (clear) and 14 (ink): the two straddle the middle value evenly.
  assert.ok(Math.abs((at(13, 12) + at(14, 12)) / 2 - 127.5) < 1.5, `${at(13, 12)} and ${at(14, 12)}`)
  assert.ok(at(14, 12) > 128 && at(13, 12) < 128)
  // Away from the edge, one texel of distance is one part in twice the spread of the field's range.
  const step = 255 / (2 * spread)
  for (let k = 0; k < 3; k++) assert.ok(Math.abs(at(15 + k, 12) - at(14 + k, 12) - step) < 2, `inside, texel ${k}`)
  for (let k = 0; k < 4; k++) assert.ok(Math.abs(at(13 - k, 12) - at(12 - k, 12) - step) < 2, `outside, texel ${k}`)
  // The middle of the bar is as far inside as the field tells, and the far corner is clear.
  assert.equal(at(20, 12), 255)
  assert.equal(at(0, 0), 0)
  // Off a corner the distance is the diagonal, not the larger of the two sides.
  assert.ok(Math.abs(at(11, 4) - (127.5 - (255 * Math.hypot(3, 3)) / (2 * spread))) < 3, `${at(11, 4)}`)
})

test('lettering: a texel half covered sits on the edge, so the field is finer than the picture it is read from', () => {
  const width = 20,
    height = 9
  const hard = new Uint8Array(width * height),
    soft = new Uint8Array(width * height)
  for (let y = 0; y < height; y++)
    for (let x = 10; x < width; x++) {
      hard[y * width + x] = 255
      soft[y * width + x] = x === 10 ? 128 : 255
    }
  /** Where along the middle row the field crosses its middle value, in texels. */
  const edge = (ink: Uint8Array) => {
    const far = field(ink, width, height)
    for (let x = 0; x < width - 1; x++) {
      const a = far[4 * width + x],
        b = far[4 * width + x + 1]
      if (a <= 127.5 && b > 127.5) return x + (127.5 - a) / (b - a)
    }
    return NaN
  }
  // Ink from texel 10 on: the edge is that texel's left side. With texel 10 half covered, the edge is its middle.
  assert.ok(Math.abs(edge(hard) - 9.5) < 0.02, `${edge(hard)}`)
  assert.ok(Math.abs(edge(soft) - 10) < 0.02, `${edge(soft)}`)
})

test('lettering: every sign has a cell of its own on the sheet, as wide for its height as the sign', () => {
  const aspects = [8, 3.2, 12, 1, 0.2, 30, 5, 5, 5, 7.5, 9, 2, 60, 4]
  const { places, height } = shelves(aspects.map((a) => cellWidth(a)))
  const high = cell.high + 2 * cell.margin
  assert.equal(places.length, aspects.length)
  for (const [i, p] of places.entries()) {
    assert.ok(p.x >= 0 && p.x + p.width <= sheetWidth && p.y >= 0 && p.y + p.height <= height)
    assert.equal(p.height, high)
    // No narrower than it is high, and never wider than the sheet.
    assert.ok(p.width >= high && p.width <= sheetWidth)
    // The part the sign shows, inside the margin, has the sign's own shape.
    if (aspects[i] >= 1 && aspects[i] * cell.high + 2 * cell.margin <= sheetWidth) assert.equal(p.width - 2 * cell.margin, Math.round(aspects[i] * cell.high))
    for (const q of places.slice(0, i)) assert.ok(p.x >= q.x + q.width || q.x >= p.x + p.width || p.y >= q.y + q.height || q.y >= p.y + p.height, 'cells do not overlap')
  }
  // The sheet is no taller than its shelves.
  assert.equal(height, Math.max(...places.map((p) => p.y + p.height)))
  // The margin around a cell is at least the reach of the field: one sign's letters never bleed into the next.
  assert.ok(cell.margin >= spread)
  // The words sit in the part shown as they did in the pictures they replace: 62 in 64 high, 990 in 1,024 across.
  assert.deepEqual(fit, { size: 62 / 64, drop: 2 / 64, across: 990 / 1024 })
  // Forty signs of ordinary shape fit a sheet of a megabyte and a half, where their pictures took sixteen.
  const forty = shelves(Array.from({ length: 40 }, (_, k) => cellWidth(4 + (k % 9))))
  assert.ok(sheetWidth * forty.height <= 1.5 * 1024 * 1024, `${sheetWidth} by ${forty.height}`)
})

test('lettering: the edge is eased over a pixel close to, and small lettering keeps its weight', () => {
  // Close to: a pixel covers a fifth of a texel, so the field's range is fifty pixels wide. The edge is crisp.
  const near = rangeAt(0.2)
  assert.equal(near, 50)
  assert.equal(inkAt(160, near), 1)
  assert.equal(inkAt(96, near), 0)
  assert.ok(Math.abs(inkAt(127.5, near) - 0.5) < 0.01)
  // One pixel either side of the edge is all it takes to go from clear to ink.
  const texel = 255 / (2 * spread)
  assert.equal(inkAt(127.5 + 0.5 * 0.2 * texel + 0.5, near), 1)
  assert.equal(inkAt(127.5 - 0.5 * 0.2 * texel - 0.5, near), 0)
  // Far off: a pixel covers the field's whole range or more. The value is used as it stands, so a thin
  // stroke that averages under the middle is still drawn, lighter, and is not cut away.
  const far = rangeAt(12)
  assert.equal(far, 1)
  assert.ok(Math.abs(inkAt(110, far) - 110 / 255) < 1e-9)
  assert.ok(Math.abs(inkAt(160, far) - 160 / 255) < 1e-9)
  // Seen edge on, sharp one way and small the other, the sharp way decides.
  assert.ok(rangeAt(0.2, 12) > 25)
})
