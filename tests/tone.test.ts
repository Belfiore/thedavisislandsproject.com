import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { aces, cut, difference, knee, lab, neutral, shoulder, shown } from '../src/atlas/tone'
import { fixedSun, rig } from '../src/atlas/light'
import { blend, linear, type RGB } from '../src/atlas/sky'
import { survey } from '../src/content/streetscape'
import { tints } from '../src/atlas/street/surround'

/** Every colour the street survey read, the colours laid over the record from it, and the dressing's own. */
function colours() {
  const found = new Set<string>()
  const read = (text: string) => {
    for (const hex of text.match(/#[0-9a-fA-F]{6}\b/g) ?? []) found.add(hex.toLowerCase())
  }
  read(JSON.stringify(survey))
  read(readFileSync(new URL('../src/atlas/street/today.ts', import.meta.url), 'utf8'))
  read(JSON.stringify(tints))
  return [...found]
}
/** A matt surface of a colour as the day's light leaves it: facing straight up, facing the sun from a wall, and in a wall's shade. */
function lit(hex: string) {
  const r = rig(fixedSun)
  const albedo = linear(hex)
  const toward = r.toward
  const flat = Math.hypot(toward[0], toward[2])
  const faces: [number, number, number][] = [[0, 1, 0], [toward[0] / flat, 0, toward[2] / flat], [-toward[0] / flat, 0, -toward[2] / flat]]
  return faces.map((n) => {
    const sun = Math.max(0, n[0] * toward[0] + n[1] * toward[1] + n[2] * toward[2]) * r.sun.strength
    const sky = blend(r.sky.ground, r.sky.colour, 0.5 * n[1] + 0.5)
    return albedo.map((a, i) => (a * (r.sun.colour[i] * sun + sky[i] * r.sky.strength)) / Math.PI) as RGB
  })
}
const worst = (fit: (c: RGB) => RGB, list: string[]) => {
  const all = list.flatMap((hex) => lit(hex).map((c) => difference(cut(c), fit(c))))
  return { max: Math.max(...all), mean: all.reduce((n, v) => n + v, 0) / all.length }
}

test('the colour difference is the standard one', () => {
  // Sharma, Wu and Dalal's check pairs for CIEDE2000, given here as L*a*b* through a round trip of our own.
  assert.ok(difference([0.5, 0.5, 0.5], [0.5, 0.5, 0.5]) === 0)
  const grey = lab([0.2140411, 0.2140411, 0.2140411])
  assert.ok(Math.abs(grey[0] - 53.39) < 0.05 && Math.abs(grey[1]) < 0.01 && Math.abs(grey[2]) < 0.01)
  const red = lab([1, 0, 0])
  assert.ok(Math.abs(red[0] - 53.24) < 0.05 && Math.abs(red[1] - 80.09) < 0.1 && Math.abs(red[2] - 67.2) < 0.1)
  // One step of an 8-bit grey is well under what the eye can tell; black to white is 100.
  assert.ok(difference(linear('#808080'), linear('#818181')) < 0.5)
  assert.ok(Math.abs(difference([0, 0, 0], [1, 1, 1]) - 100) < 0.01)
})

test('the atlas’s fit leaves the survey’s colours as they were; the neutral and ACES curves do not', () => {
  const list = colours()
  assert.ok(list.length > 60, `${list.length} colours found`)
  const ours = worst(shoulder, list),
    khronos = worst(neutral, list),
    film = worst(aces, list)
  // Ours: nothing a reader could see, on any surveyed colour, in sun or in shade.
  assert.ok(ours.max < 0.5, `the atlas's fit moves a colour by ${ours.max.toFixed(2)}`)
  assert.ok(ours.mean < 0.05)
  // Both of three.js's curves move the average colour by more than the 2.3 the eye just notices
  // (measured: neutral 3.6 to 4.5 with a worst of 9.5, ACES 4.4 to 4.5 with a worst of 7.3).
  assert.ok(khronos.mean > 2.3 && khronos.max > 5, `neutral: mean ${khronos.mean.toFixed(2)}, worst ${khronos.max.toFixed(2)}`)
  assert.ok(film.mean > 2.3 && film.max > 5, `ACES: mean ${film.mean.toFixed(2)}, worst ${film.max.toFixed(2)}`)
})

test('below the knee nothing changes, above it a light keeps its colour and never passes white', () => {
  for (const c of [[0, 0, 0], [0.2, 0.5, 0.1], [knee - 0.001, 0.3, 0.3]] as RGB[]) assert.deepEqual(shoulder(c), c)
  let last = 0
  for (let v = 0; v <= 12; v += 0.01) {
    const out = shoulder([v, v * 0.7, v * 0.3])
    assert.ok(out[0] >= last - 1e-12 && out[0] <= 1, `${v} gives ${out[0]}`)
    // No step at the knee.
    assert.ok(out[0] - last < 0.011)
    last = out[0]
    // Still warm: red over green over blue.
    if (v > 0) assert.ok(out[0] > out[1] && out[1] > out[2])
  }
  // A lamp four times white is shown near white and still tinted, where cutting it off made it flat yellow-white.
  assert.deepEqual(shown(cut([4, 3.2, 1.6])), [255, 255, 255])
  const lamp = shown(shoulder([4, 3.2, 1.6]))
  assert.ok(lamp[0] > lamp[2] + 4 && lamp[0] >= 250)
})
