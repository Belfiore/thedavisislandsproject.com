import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  allLinkedVideos,
  airportVideos,
  c17Videos,
  stormVideos,
  videosFor,
  videosForPlace,
} from '../src/content/linked-videos'
import { stories } from '../src/content/stories'

test('the C-17 landing, the storm page and Peter O. Knight each have their researched videos', () => {
  const c17 = videosFor('c-17-wrong-airport-landing-2012')
  assert.equal(c17, c17Videos)
  assert.deepEqual(
    c17!.videos.map((v) => v.href),
    [
      'https://www.youtube.com/watch?v=sHMhClzfoi8',
      'https://www.youtube.com/watch?v=y1Hp6IHFsZo',
      'https://www.youtube.com/watch?v=805M1svwp_8',
    ],
  )
  assert.equal(videosFor('an-airport-on-the-bay'), c17)

  assert.equal(videosFor('storms'), stormVideos)
  assert.equal(stormVideos.videos[0].href, 'https://www.youtube.com/watch?v=MuedK00hTUs')
  assert.ok(stormVideos.videos.some((v) => v.href === 'https://www.fox13news.com/video/1523430'))
  assert.ok(stormVideos.videos.some((v) => v.href === 'https://www.youtube.com/watch?v=x3FVAEMUIQs'))
  assert.equal(
    stormVideos.videos.some((v) => v.href.includes('a2OtfbjWlNM')),
    false,
    'the second 2023 drone clip stays off the page so it is not crowded',
  )

  assert.equal(videosFor('peter-o-knight-airport'), airportVideos)
  assert.equal(airportVideos.videos[0].href, 'https://www.youtube.com/watch?v=7gAIx_k2Gx0')
  assert.ok(airportVideos.also?.some((l) => l.href.includes('floridamemory.com/items/show/232397')))
})

test('linked videos stay on their hosts, and Flower of Tampa is not treated as Davis Islands', () => {
  for (const video of allLinkedVideos) {
    assert.match(video.href, /^https:\/\//, video.id)
    assert.ok(video.title && video.host && video.date, video.id)
  }
  const blob = JSON.stringify({ allLinkedVideos, stormVideos, c17Videos, airportVideos })
  assert.doesNotMatch(blob, /hF1APfoNbgo|Flower of Tampa|floridamemory.com\/items\/show\/232433/)
  assert.equal(videosForPlace('peter-o-knight-airport', 'peter-o-knight-airport'), airportVideos)
})

test('the C-17 story stays the existing essay and now points at the map event', () => {
  const story = stories.find((s) => s.slug === 'an-airport-on-the-bay')
  assert.ok(story)
  assert.equal(story!.id, 'S004')
  assert.equal(story!.title, 'The day a giant jet landed at Peter O. Knight by mistake')
  assert.equal(story!.eventPlace, 'c-17-wrong-airport-landing-2012')
  const essays = readFileSync('src/content/essays.ts', 'utf8')
  assert.match(essays, /Watch the C-17 leave Davis Islands/)
})
