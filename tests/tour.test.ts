import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  fullLoop,
  mapsHref,
  nextStop,
  prevStop,
  tourDetours,
  tourStops,
  walkableCore,
} from '../src/content/tour'
import { pickEnglishVoice, splitSentences } from '../src/components/tour/speech'

const copy = [
  ...tourStops.flatMap((s) => [s.title, s.status, s.address, s.history, s.audio, s.visitorNote ?? '', ...s.lookFor]),
  ...tourDetours.flatMap((d) => [d.title, d.address, d.note, d.visitorNote ?? '']),
  readFileSync('src/app/tour/page.tsx', 'utf8'),
  readFileSync('src/components/tour/guide.tsx', 'utf8'),
  readFileSync('src/components/tour/audio-player.tsx', 'utf8'),
].join('\n')

test('the tour has 18 numbered stops, a 14-stop walk, and three detours', () => {
  assert.equal(tourStops.length, 18)
  assert.deepEqual(
    tourStops.map((s) => s.n),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18],
  )
  assert.deepEqual(fullLoop, tourStops.map((s) => s.n))
  assert.deepEqual(walkableCore, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 16, 17, 18])
  assert.equal(walkableCore.length, 14)
  assert.equal(tourDetours.length, 3)
  assert.equal(nextStop('walk', 10), 15)
  assert.equal(prevStop('walk', 15), 10)
  assert.equal(nextStop('full', 10), 11)
  assert.equal(nextStop('full', 18), 1)
})

test('each stop keeps the verified pin, maps link, history, cues, and audio script', () => {
  const pins: Record<number, string> = {
    1: '27.93715,-82.46115',
    2: '27.938062,-82.458738',
    3: '27.935541,-82.459688',
    4: '27.934741,-82.458773',
    5: '27.934378,-82.459412',
    6: '27.934348,-82.457568',
    7: '27.931514,-82.457162',
    8: '27.928616,-82.457693',
    9: '27.927944,-82.455912',
    10: '27.923681,-82.453685',
    11: '27.92095,-82.45515',
    12: '27.9085,-82.4501',
    13: '27.9102,-82.4488',
    14: '27.9154444,-82.4493889',
    15: '27.926262,-82.453521',
    16: '27.929769,-82.455623',
    17: '27.929236,-82.454552',
    18: '27.932161,-82.454966',
  }
  for (const stop of tourStops) {
    assert.equal(stop.mapsQuery, pins[stop.n], 'pin ' + stop.n)
    assert.equal(mapsHref(stop.mapsQuery), 'https://www.google.com/maps/search/?api=1&query=' + pins[stop.n])
    assert.ok(stop.address.length > 10, stop.slug)
    assert.ok(stop.lookFor.length >= 3, stop.slug)
    assert.ok(stop.history.split(/\s+/).length >= 80, stop.slug + ' history')
    assert.ok(stop.audio.split(/\s+/).length >= 80, stop.slug + ' audio')
    if (stop.n >= 11 && stop.n <= 14) assert.equal(stop.route, 'cart')
    else assert.equal(stop.route, 'both')
  }
  assert.match(tourStops[4].visitorNote ?? '', /public street and sidewalk/)
  assert.match(tourStops[7].visitorNote ?? '', /public street and sidewalk/)
})

test('tour copy has no em dashes, folio numbers, or street-view folder names', () => {
  assert.doesNotMatch(copy, /—|–/)
  assert.doesNotMatch(copy, /\b\d{10}\b/)
  assert.doesNotMatch(copy, /street-view/i)
  for (const stop of tourStops) {
    if (stop.photo) {
      assert.match(stop.photo.src, /^(https:\/\/|\/stories\/)/)
      assert.ok(stop.photo.credit.length > 8)
      assert.ok(stop.photo.caption.length > 8)
    }
  }
  assert.ok(tourStops.filter((s) => s.photo).length >= 16)
})

test('speech helpers split sentences and prefer an English voice', () => {
  assert.deepEqual(splitSentences('One. Two! Three?'), ['One.', 'Two!', 'Three?'])
  const voices = [
    { name: 'French', lang: 'fr-FR', default: false, localService: true, voiceURI: 'fr' },
    { name: 'Google US English', lang: 'en-US', default: true, localService: false, voiceURI: 'en' },
  ] as SpeechSynthesisVoice[]
  assert.equal(pickEnglishVoice(voices)?.name, 'Google US English')
})
