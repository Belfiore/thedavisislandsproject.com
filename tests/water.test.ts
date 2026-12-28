import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { local, type AtlasData } from '../src/atlas/geo'
import { bedData, cell, reach, ripples, shoreField, tile, waterLevel, type Bed, type XY } from '../src/atlas/water'
import { fixed, afloat } from '../src/atlas/marina'

const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData

test('the shore field measures how far out to sea and how far inland a point lies', () => {
  // A square island 600 m across.
  const square: XY[] = [
    [-300, -300],
    [300, -300],
    [300, 300],
    [-300, 300],
  ]
  const shore = shoreField([square])
  assert.equal(shore.data.length, shore.width * shore.height * 2)
  // On the land: no distance to land, and the middle is 300 m from the water.
  assert.equal(shore.toLand(0, 0), 0)
  assert.ok(Math.abs(shore.toWater(0, 0) - 300) <= cell * 1.5, `${shore.toWater(0, 0)} m inland`)
  assert.equal(shore.toWater(400, 0), 0)
  // Off the east shore, to within a cell and a half.
  for (const out of [30, 100, 250, 400]) assert.ok(Math.abs(shore.toLand(300 + out, 20) - out) <= cell * 1.5, `${out} m out reads ${shore.toLand(300 + out, 20)}`)
  // Off a corner the distance is the straight line to the corner.
  assert.ok(Math.abs(shore.toLand(400, 400) - Math.hypot(100, 100)) <= cell * 2)
  // Far out and off the grid, the reach.
  assert.equal(shore.toLand(1e5, 1e5), reach)
  assert.ok(shore.toLand(300 + reach + 200, 0) <= reach)
  // The packed field the shader reads rises steadily from the shore.
  const at = (x: number, z: number) => shore.data[(Math.floor((z - shore.north) / cell) * shore.width + Math.floor((x - shore.west) / cell)) * 2]
  let last = -1
  for (let x = 305; x < 300 + reach; x += 20) {
    assert.ok(at(x, 0) >= last, `the field falls at ${x}`)
    last = at(x, 0)
  }
  assert.ok(last > 240)
})

test('the island itself: the scene origin is dry, the open bay is deep, and the basins are shallow', () => {
  const land = atlas.land.map((ring) => ring.map((p) => local(p) as XY))
  const shore = shoreField(land)
  assert.equal(shore.toLand(0, 0), 0)
  assert.ok(shore.toWater(0, 0) > 50)
  const xs = land.flat().map((p) => p[0])
  // Well west of the island, out in Hillsborough Bay.
  assert.ok(shore.toLand(Math.min(...xs) - 400, 0) > 300)
  // Cells in all: small enough to send to the graphics card as one texture.
  assert.ok(shore.width * shore.height < 1.2e6, `${shore.width} by ${shore.height}`)
  // The water lies below the land's top and the fixed piers, and the floating docks ride on it.
  assert.ok(waterLevel < 0 && fixed > waterLevel + 1 && afloat > waterLevel && afloat < fixed)
})

test('the ripple tile repeats without a seam and is the same on every visit', () => {
  const size = 64
  const a = ripples(size)
  assert.equal(a.length, size * size * 4)
  assert.deepEqual(ripples(size), a)
  assert.equal(ripples().length, tile * tile * 4)
  // Slopes use the whole range about the middle; heights from the trough to the highest crest.
  for (const channel of [0, 1]) {
    let low = 255,
      high = 0
    for (let i = channel; i < a.length; i += 4) {
      low = Math.min(low, a[i])
      high = Math.max(high, a[i])
    }
    assert.ok(low < 40 && high > 215, `channel ${channel}: ${low} to ${high}`)
  }
  let top = 0
  for (let i = 2; i < a.length; i += 4) top = Math.max(top, a[i])
  assert.equal(top, 255)
  // The step across the tile's edge is no rougher than the steps inside it.
  const height = (i: number, j: number) => a[(((j + size) % size) * size + ((i + size) % size)) * 4 + 2]
  let inside = 0,
    across = 0
  for (let j = 0; j < size; j++) {
    for (let i = 1; i < size; i++) inside += Math.abs(height(i, j) - height(i - 1, j)) + Math.abs(height(j, i) - height(j, i - 1))
    across += Math.abs(height(0, j) - height(-1, j)) + Math.abs(height(j, 0) - height(j, -1))
  }
  assert.ok(across / (2 * size) < (inside / (2 * size * (size - 1))) * 1.6, `${(across / (2 * size)).toFixed(1)} across the seam, ${(inside / (2 * size * (size - 1))).toFixed(1)} inside`)
})

test('today the waves have no crease in them, and an earlier year keeps the ones it had', () => {
  const size = 64
  const [creased, round] = [ripples(size), ripples(size, 0.3)]
  assert.deepEqual(ripples(size, 0), creased)
  // The steepest change of slope between one texel and the next, over the whole tile.
  const jump = (a: Uint8Array) => {
    let most = 0
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) most = Math.max(most, Math.abs(a[(j * size + i) * 4] - a[(j * size + ((i + 1) % size)) * 4]))
    return most
  }
  assert.ok(jump(round) < jump(creased) * 0.8, `${jump(round)} and ${jump(creased)}`)
})

test('the look of the bay: the banks, the channel and the open water lie where the aerials show them', () => {
  const bed = (JSON.parse(readFileSync('public/port.json', 'utf8')) as { water: Bed }).water
  const data = bedData(bed)
  assert.equal(data.length, bed.width * bed.height * 4)
  const at = (x: number, z: number) => {
    const i = (Math.floor((z - bed.north) / bed.cell) * bed.width + Math.floor((x - bed.west) / bed.cell)) * 4
    return { shoal: data[i] / 255, dark: data[i + 1] / 255, green: data[i + 2] / 255 }
  }
  // The bank off the west shore, the one round the south point, the one outside the basin's arm and the one along Bayshore, each where both winters show it.
  for (const [x, z] of [[-640, 870], [-420, 1480], [700, 1640], [-1900, -480]]) assert.ok(at(x, z).shoal > 0.45, `${x},${z}: ${at(x, z).shoal}`)
  // Seddon Channel and the marina basin are nearly black, and no bottom shows.
  for (const [x, z] of [[560, -900], [380, -1400], [330, -1010]]) assert.ok(at(x, z).dark > 0.7 && at(x, z).shoal < 0.1, `${x},${z}: ${JSON.stringify(at(x, z))}`)
  // Out in Hillsborough Bay it is neither.
  for (const [x, z] of [[-1500, 300], [-1100, 1500]]) assert.ok(at(x, z).dark < 0.35 && at(x, z).shoal < 0.1, `${x},${z}: ${JSON.stringify(at(x, z))}`)
  // The quiet basin of the yacht club is olive, and the open bay is blue.
  assert.ok(at(750, 1365).green > 0.6, `basin: ${JSON.stringify(at(750, 1365))}`)
  for (const [x, z] of [[-1500, 300], [-1100, 1500]]) assert.ok(at(x, z).green < 0.35, `${x},${z}: ${JSON.stringify(at(x, z))}`)
  // The hand it was read by: rows of base 32, one character a cell.
  assert.ok([...bed.shoal, ...bed.dark, ...bed.green].every((row) => /^[0-9a-v]+$/.test(row) && row.length === bed.width))
})

test('the sun on today’s water is points and no strokes, and the earlier years keep their glint', () => {
  const text = readFileSync('src/atlas/water.ts', 'utf8')
  const [now, before] = text.slice(text.indexOf('  vec3 halfway = normalize(sun + eye);'), text.indexOf('  // Against the seawall: a pale wash')).split('  } else {')
  // Whatever is sharp enough to be a stroke is broken into points, and let go of before a point is finer than a pixel.
  assert.match(now.match(/float shine = (.*);/)![1], /speck \* .*\(sparkle \+ /)
  const sharp = now.split('\n').filter((line) => (line.match(/exp2\((\d+)\.0 \* turned\)/g) ?? []).some((v) => parseInt(v.slice(5)) > 100))
  assert.equal(sharp.length, 2)
  // From farther off a chop does it. From close by, where the chop itself is many pixels long, the points are measured in pixels.
  assert.match(sharp[0], /distant \* smoothstep\(0\.2, 1\.0, chop\)/)
  assert.match(sharp[1], /\(1\.0 - distant\) \* \(1\.0 - smoothstep\([\d.]+, 0\.\d+, off\)\)/)
  assert.match(now, /float off = length\(at - own .*\) \/ \([\d.]+ \* span\);/)
  assert.match(text, /span = pixel;/)
  assert.ok(before.includes('1.5 * pow(facing, 420.0) + 0.24 * pow(facing, 36.0)') && before.includes('glint * 0.34 * smoothstep(0.986, 1.0,'))
})
