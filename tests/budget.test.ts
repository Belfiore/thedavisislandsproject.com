import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { allowance, budget, unbounded } from '../src/atlas/budget'

/** A clock the test moves by hand. */
function clocked(ms = allowance) {
  let at = 0
  const b = budget(ms, () => at)
  return { b, piece: (took: number) => b.take(() => (at += took)) }
}

test('everything built inside a frame shares one allowance of four milliseconds', () => {
  assert.equal(allowance, 4)
  const { b, piece } = clocked()
  b.begin()
  // Three builders, a millisecond and a half each: the third is the last to start, whoever it is.
  assert.equal(piece(1.5), true)
  assert.equal(piece(1.5), true)
  assert.equal(piece(1.5), true)
  assert.equal(b.open, false)
  assert.equal(piece(0.1), false)
  assert.equal(b.spent, 4.5)
})

test('the first piece of a frame is always made, however long it takes, and nothing after it', () => {
  const { b, piece } = clocked()
  b.begin()
  assert.equal(b.open, true)
  assert.equal(piece(60), true)
  assert.equal(piece(0.5), false)
  // The next frame has the whole allowance again, and no more than that.
  b.begin()
  assert.equal(piece(60), true)
  assert.equal(piece(0.5), false)
})

test('the allowance never grows: a row of slow frames buys no more time to build in', () => {
  const { b, piece } = clocked()
  for (let frame = 0; frame < 200; frame++) {
    b.begin()
    let made = 0
    while (piece(1)) made++
    assert.equal(made, 4)
  }
  assert.equal(b.told.pieces, 800)
  assert.equal(b.told.worstPiece, 1)
  assert.equal(b.told.worstFrame, 4)
})

test('a scene that draws once and not frame after frame builds everything at once', () => {
  let made = 0
  for (let i = 0; i < 50; i++) assert.equal(unbounded.take(() => made++), true)
  assert.equal(made, 50)
  assert.equal(unbounded.open, true)
})

test('no builder but the plants keeps a time of its own, and none is given more after a slow frame', () => {
  const read = (file: string) => readFileSync(new URL('../src/atlas/' + file, import.meta.url), 'utf8')
  for (const file of ['yards.ts', 'shore.ts', 'scene.ts', 'street/mesh.ts', 'bridges.ts', 'bayshore.ts']) {
    const source = read(file)
    assert.doesNotMatch(source, /const patience = \d+/, file + ' has a time of its own')
    assert.doesNotMatch(source, /Math\.max\(patience, cost\)/, file + ' grows its time with the last frame')
    assert.doesNotMatch(source, /Math\.max\(8, cost \/ 4\)/, file + ' grows its time with the last frame')
  }
  const scene = read('scene.ts')
  // The frame has one allowance, begun once a frame, and hands it to each builder. A drawn frame's is four milliseconds
  // at the most, and less where the rest of the frame is heavy (`allowanceFor`, tests/zoom.test.ts): never more.
  assert.equal(scene.match(/const building = budget\(\)/g)?.length, 1)
  const frame = scene.slice(scene.indexOf('function paint('), scene.indexOf('function resize()'))
  assert.equal(frame.match(/building\.begin\(/g)?.length, 2)
  // The one frame that is given more is one that is not drawn: a machine with no graphics card builds in the frames it
  // does not draw (scene.ts), twelve milliseconds to each, and a drawn frame never does.
  assert.match(frame, /if \(undrawn\) building\.begin\(unshown\)\n\s*else building\.begin\(software \? allowance : allowanceFor\(unbuilding, allowance, allowanceWhole\)\)/)
  assert.match(scene, /unbuilding \+= \(Math\.min\(performance\.now\(\) - began - building\.spent, 2 \* allowanceWhole\) - unbuilding\) \* 0\.3/, 'what the rest of a frame takes is the mean of the last few, and one long frame counts for no more than two')
  // The plants' choice is the one builder with a time of its own: a millisecond and a half, begun once a frame with nothing
  // said of its length, spent into the frame's allowance as well, and used only where that one is spent.
  assert.equal(scene.match(/ = budget\(/g)?.length, 4, 'the frame, the idle moments, what is made ahead, and the plants')
  assert.match(scene, /const greening = budget\(1\.5\)/)
  assert.equal(frame.match(/greening\.begin\(\)/g)?.length, 1)
  assert.match(scene, /return greening\.open \|\| building\.open/)
  assert.match(scene, /greening\.spend\(ms\)\n\s*building\.spend\(ms\)/)
  assert.match(scene, /const unshown = 12\n/)
  assert.match(scene, /if \(software && landed && \(!wanted \|\| /, 'only a machine that draws on the processor leaves a frame undrawn')
  for (const builder of ['around.detail(', 'isle.detail(', 'yard?.detail(', 'shore?.detail(']) {
    const call = frame.slice(frame.indexOf(builder))
    assert.match(call.slice(0, call.indexOf('\n')), /building\)/, builder + " is not given the frame's allowance")
  }
  // What goes on between frames keeps to the moment the browser says it has, and is no part of a frame.
  assert.doesNotMatch(frame, /spared|forth\b/)
  assert.match(scene, /spared\.begin\(room\)/)
  assert.match(scene, /room = moment && !moment\.didTimeout \? Math\.max\(1, Math\.min\(8, moment\.timeRemaining\(\) - 1\)\) : 2/)
})

test('an idle moment says how long it lasts, and a frame is never given more than its four milliseconds', () => {
  let clock = 0
  const b = budget(4, () => clock)
  const piece = (ms: number) => () => void (clock += ms)
  // An idle moment of a millisecond: the first piece, and no more.
  b.begin(1)
  assert.equal(b.take(piece(2)), true)
  assert.equal(b.take(piece(2)), false)
  // Of eight: until eight are spent.
  b.begin(8)
  let made = 0
  while (b.take(piece(3))) made++
  assert.equal(made, 3)
  // And a frame after it is back at four, whatever the moment before it had.
  b.begin()
  made = 0
  while (b.take(piece(3))) made++
  assert.equal(made, 2)
})

test('a square of ground is made in steps that a frame can stop between, and comes out the same', () => {
  const source = readFileSync(new URL('../src/atlas/yards.ts', import.meta.url), 'utf8')
  // The things of a square a slice at a time, then each sheet and each sheet's patches: no step is the whole square.
  assert.match(source, /const slice = 1\.5/)
  assert.match(source, /if \(!through\(of\.laying, building\)\) return false/)
  assert.match(source, /if \(!through\(of\.raising, building\)\) return false/)
  assert.doesNotMatch(source, /building\.take\(\(\) => lay\(p\)\)/)
})
