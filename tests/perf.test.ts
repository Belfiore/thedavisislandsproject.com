import { test } from 'node:test'
import assert from 'node:assert/strict'
import { perfWanted, report, Ring, summary, verdict } from '../src/atlas/perf'

test('the measurements are asked for by ?perf=1 and by nothing else', () => {
  assert.equal(perfWanted('?perf=1'), true)
  assert.equal(perfWanted('?year=1952&perf=1'), true)
  assert.equal(perfWanted(''), false)
  assert.equal(perfWanted('?perf=0'), false)
  assert.equal(perfWanted('?perf=true'), false)
})

test('a ring keeps the latest samples and no more', () => {
  const ring = new Ring(4)
  for (const v of [1, 2, 3, 4, 5, 6]) ring.push(v)
  assert.deepEqual(ring.values().sort(), [3, 4, 5, 6])
  ring.clear()
  assert.deepEqual(ring.values(), [])
})

test('a list of gaps is summed up as its mean, its 95th percentile and its worst', () => {
  assert.deepEqual(summary([]), { n: 0, mean: 0, p95: 0, worst: 0 })
  const steady = Array.from({ length: 100 }, () => 16.7)
  assert.deepEqual(summary(steady), { n: 100, mean: 16.7, p95: 16.7, worst: 16.7 })
  const hitch = [...steady.slice(0, 99), 120]
  assert.equal(summary(hitch).worst, 120)
  assert.equal(summary(hitch).p95, 16.7)
})

test('the verdict is the target: 95% of frames within 20 ms and none over 33 ms', () => {
  const sixty = Array.from({ length: 200 }, () => 16.7)
  assert.equal(verdict(sixty).met, true)
  assert.equal(verdict(sixty).fps, 59.9)
  // One frame in the whole stretch over 33 ms misses it.
  assert.equal(verdict([...sixty, 50]).met, false)
  assert.equal(verdict([...sixty, 50]).over33, 1)
  // A steady 25 ms is forty frames a second: inside 33 ms, and still a miss.
  const forty = Array.from({ length: 200 }, () => 25)
  assert.equal(verdict(forty).met, false)
  assert.equal(verdict(forty).within20, 0)
  // Six frames in a hundred at 30 ms: none over 33, but fewer than 95% within 20.
  assert.equal(verdict([...sixty.slice(0, 94), 30, 30, 30, 30, 30, 30]).met, false)
  // A doubled display frame now and then, 33.3 ms, is not counted as over 33.
  assert.equal(verdict([...sixty, 33.4]).over33, 0)
  // Nothing drawn is the picture at rest.
  assert.equal(verdict([]).met, true)
})

test('the report names the card, says when it is software, and marks a stage that missed', () => {
  const words = report(
    [
      { stage: 'rest', card: 'Apple M2', hardware: true, tier: 'discrete', fps: 60, p95: 16.7, worst: 16.8, met: true },
      { stage: 'drag', card: 'Apple M2', hardware: true, tier: 'discrete', fps: 41, p95: 50, worst: 65, met: false },
    ],
    { address: 'http://localhost/explore?perf=1', browser: 'Test', screen: '1440x900 at 2x' },
  )
  assert.match(words, /Card: Apple M2 \(hardware, discrete\)/)
  assert.match(words, /\| rest \| 60 \| 16.7 \| 16.8 /)
  assert.match(words, /\| drag \|.*\| NO \|/)
  assert.match(report([{ stage: 'rest', card: 'SwiftShader', hardware: false, tier: 'software' }], { address: '', browser: '', screen: '' }), /SOFTWARE ONLY/)
})
