import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  allLinkedVideos,
  airportCrashVideos,
  airportVideos,
  c17Videos,
  houseSaleVideos,
  leadOf,
  stormVideos,
  thenAndNowVideos,
  videoGroupsFor,
  videosFor,
  videosForPlace,
  villageTourVideos,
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
  assert.ok(stormVideos.videos.some((v) => v.href === 'https://www.youtube.com/watch?v=BKk9L506uC4'))
  assert.ok(stormVideos.videos.some((v) => v.href === 'https://www.youtube.com/watch?v=POxV27_f1rk'))
  assert.ok(stormVideos.videos.some((v) => v.href === 'https://www.youtube.com/watch?v=P5MrZAt1TYU'))
  assert.ok(stormVideos.videos.some((v) => v.href === 'https://www.youtube.com/watch?v=a2OtfbjWlNM'))

  assert.equal(videosFor('peter-o-knight-airport'), airportVideos)
  assert.equal(airportVideos.videos[0].href, 'https://www.youtube.com/watch?v=7gAIx_k2Gx0')
  assert.ok(airportVideos.also?.some((l) => l.href.includes('floridamemory.com/items/show/232397')))
  assert.deepEqual(
    videoGroupsFor('peter-o-knight-airport').map((g) => g.heading),
    ['Film of the 1948 air show', 'News video from March 18, 2016'],
  )
  assert.deepEqual(
    airportCrashVideos.videos.map((v) => v.href),
    ['https://www.youtube.com/watch?v=1184ZHL8LNM', 'https://www.youtube.com/watch?v=_WWA46_wKxs'],
  )
  assert.equal(
    airportCrashVideos.videos.every((v) => !v.youtubeId),
    true,
    'crash clips stay as watch links, without an in-page player',
  )
})

test('the remaining researched videos sit on the pages a visitor already opens', () => {
  assert.equal(videosFor('east-davis-boulevard'), villageTourVideos)
  assert.equal(videosFor('the-village-east-davis-blvd'), villageTourVideos)
  assert.equal(villageTourVideos.videos[0].href, 'https://www.youtube.com/watch?v=6jgbKJsxcig')

  assert.equal(videosFor('making-the-islands'), thenAndNowVideos)
  assert.equal(videosFor('creation-1924-1926'), thenAndNowVideos)
  assert.equal(thenAndNowVideos.videos[0].href, 'https://www.youtube.com/watch?v=QnYfsDXZsrs')

  assert.equal(videosFor('36-columbia-dr'), houseSaleVideos)
  assert.equal(videosFor('1926-real-estate-bust'), houseSaleVideos)
  assert.equal(houseSaleVideos.videos[0].href, 'https://www.youtube.com/watch?v=bJNE1IAj_Jk')
})

test('linked videos stay on their hosts, and Flower of Tampa is not treated as Davis Islands', () => {
  for (const video of allLinkedVideos) {
    assert.match(video.href, /^https:\/\//, video.id)
    assert.ok(video.title && video.host && video.date, video.id)
  }
  const blob = JSON.stringify({
    allLinkedVideos,
    stormVideos,
    c17Videos,
    airportVideos,
    airportCrashVideos,
    villageTourVideos,
    thenAndNowVideos,
    houseSaleVideos,
  })
  assert.doesNotMatch(blob, /hF1APfoNbgo|Flower of Tampa|floridamemory.com\/items\/show\/232433/)
  assert.equal(videosForPlace('peter-o-knight-airport', 'peter-o-knight-airport'), airportVideos)
})

test('an Island Story keeps its own introduction to a video other pages share', () => {
  assert.match(leadOf(c17Videos, 'an-airport-on-the-bay'), /this site does not copy them/)
  assert.match(leadOf(houseSaleVideos, '1926-real-estate-bust'), /this site does not copy it/)
  assert.match(leadOf(villageTourVideos, 'east-davis-boulevard'), /this site does not copy it/)
  for (const group of [c17Videos, houseSaleVideos, villageTourVideos, airportVideos, stormVideos])
    assert.doesNotMatch(leadOf(group), /this site does not copy/)
})

test('the C-17 story stays the existing essay and now points at the map event', () => {
  const story = stories.find((s) => s.slug === 'an-airport-on-the-bay')
  assert.ok(story)
  assert.equal(story!.id, 'S004')
  assert.equal(story!.title, 'An Air Force C-17 lands at Peter O. Knight Airport by mistake')
  assert.equal(story!.eventPlace, 'c-17-wrong-airport-landing-2012')
  const essays = readFileSync('src/content/essays.ts', 'utf8')
  assert.match(essays, /Watch the C-17 leave Davis Islands/)
})
