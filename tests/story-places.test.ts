// Where the Island Stories are set on the 3D map: every story is pinned or listed as not pinned,
// once; every place a story names is a record the site has; the owner's choices of 21 December 2026
// hold; and the records and years that name a story find it.
import assert from 'node:assert/strict'
import test from 'node:test'
import { catalog } from '../src/content/landmark-catalog'
import { islandEvents } from '../src/content/old-tampa-photos'
import { stories } from '../src/content/stories'
import { siteOf, storiesFor, storiesIn, storyBySlug, storySites, unpinned, type StoryMention } from '../src/content/story-places'
import { directory, gazetteerLoaded } from '../src/content/directory'

const eventYear = (slug: string) => {
  const e = islandEvents.find((x) => x.slug === slug)
  return e ? Number(e.years.match(/\d{4}/)?.[0]) : undefined
}
const ids = (list: { id: string }[]) => list.map((s) => s.id)

test('every story is pinned or listed as not pinned, exactly once', () => {
  const pinned = storySites.map((s) => s.story)
  const not = Object.keys(unpinned)
  assert.equal(new Set(pinned).size, pinned.length, 'a story is pinned twice')
  for (const s of stories) {
    const count = pinned.filter((id) => id === s.id).length + not.filter((id) => id === s.id).length
    assert.equal(count, 1, `${s.id} ${s.slug} is in ${count} lists`)
  }
  assert.equal(pinned.length + not.length, stories.length)
  for (const reason of Object.values(unpinned) as string[]) assert.ok(reason.length > 10 && !reason.includes('—'))
})

test('every place a story is set at or tells of is a record the site has', () => {
  const exists = (m: StoryMention) =>
    'landmark' in m
      ? catalog.some((l) => l.slug === m.landmark)
      : 'event' in m
        ? islandEvents.some((e) => e.slug === m.event)
        : !gazetteerLoaded || directory.some((e) => e.slug === m.place)
  for (const site of storySites) {
    assert.ok(exists(site.at), `${site.story} is set at a missing record`)
    for (const m of site.also ?? []) assert.ok(exists(m), `${site.story} names a missing record`)
  }
})

test('the owner’s choices: the Coliseum and the hospital pinned; the bust, the two hotels and the swim not', () => {
  assert.deepEqual(siteOf(storyBySlug('davis-islands-coliseum')!)?.at, { landmark: 'davis-islands-coliseum' })
  assert.deepEqual(siteOf(storyBySlug('tampa-general-in-a-hurricane')!)?.at, { landmark: 'tampa-general-hospital' })
  for (const slug of ['1926-real-estate-bust', 'two-hotel-sites', 'helen-wainwright']) {
    const s = storyBySlug(slug)!
    assert.equal(siteOf(s), undefined, `${slug} is pinned`)
    assert.ok(unpinned[s.id as keyof typeof unpinned], `${slug} has no reason`)
  }
  // A story's own place, where its record gives one, is the place it is pinned at.
  assert.deepEqual(siteOf(storyBySlug('f-4c-phantom-crash')!)?.at, { event: 'f-4c-phantom-crash-1966' })
  assert.deepEqual(siteOf(storyBySlug('upstairs-for-a-swim')!)?.at, { landmark: 'roy-jenkins-pool' })
  assert.deepEqual(siteOf(storyBySlug('an-airport-on-the-bay')!)?.at, { landmark: 'peter-o-knight-airport' })
})

test('a record names the stories pinned at it first, then the stories that tell of it', () => {
  assert.deepEqual(ids(storiesFor({ landmark: 'davis-islands-coliseum' })), ['S009'])
  assert.deepEqual(ids(storiesFor({ event: 'coliseum-fire-1967' })), ['S009'])
  assert.deepEqual(ids(storiesFor({ event: 'f-4c-phantom-crash-1966' })), ['S013'])
  assert.deepEqual(ids(storiesFor({ event: 'c-17-wrong-airport-landing-2012' })), ['S004'])
  assert.deepEqual(ids(storiesFor({ event: 'tampa-police-helicopter-crash-1971' })), [])
  assert.deepEqual(ids(storiesFor({ place: 'bay-isle-building' })), ['S003'])
  assert.deepEqual(ids(storiesFor({ landmark: 'tampa-general-hospital', place: 'tampa-general-hospital' })), ['S007'])
  assert.deepEqual(ids(storiesFor({ landmark: 'hotel-mirasol' })), [])
  assert.deepEqual(ids(storiesFor({})), [])
})

test('the stories set in a year come from a year their own record gives', () => {
  assert.deepEqual(ids(storiesIn(1927, eventYear)), ['S001'])
  assert.deepEqual(ids(storiesIn(1952, eventYear)), ['S003'])
  assert.deepEqual(ids(storiesIn(1966, eventYear)), ['S013'])
  assert.deepEqual(ids(storiesIn(1950, eventYear)), [])
})
