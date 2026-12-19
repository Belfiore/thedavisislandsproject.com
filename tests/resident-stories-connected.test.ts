// Connected resident stories: which records a story shows under, the batched reads behind the
// historical pages, the homepage order, contextual writing links, the address check and emails.
// Every story here is test data in a disposable fixture folder. Nothing is published anywhere.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { rmSync } from 'node:fs'
import test, { after } from 'node:test'

// The fixture backend, in a throwaway test folder, for the read functions below.
process.env.RESIDENT_STORIES_FIXTURE = '1'
process.env.DIP_TEST_FOLDER = 'test-' + randomBytes(16).toString('hex')
delete process.env.NEXT_PUBLIC_SUPABASE_URL
delete process.env.RESEND_API_KEY

import { directory } from '../src/content/directory'
import { catalog } from '../src/content/landmark-catalog'
import { getBackend } from '../src/resident-stories/backend'
import { fixtureRoot } from '../src/resident-stories/config'
import { aboutRecord, cleanLinks, findLinkOption, islandStoryLinkOptions, linkOptions } from '../src/resident-stories/entities'
import { businessesIn, refsForEntry, refsForLandmark, refsForVillageBuilding } from '../src/resident-stories/entity-refs'
import { landmarkMemories, villageMemories } from '../src/resident-stories/memory-maps'
import { compose, deliver, emailConfigured, mailerFor } from '../src/resident-stories/notify'
import { addressMentions, publicAddresses } from '../src/resident-stories/privacy'
import { homeStories, memoriesByEntity, memoriesFor, memoryIndex, searchStories, sitemapStories } from '../src/resident-stories/queries'
import { EMAIL_MAX_ATTEMPTS, EMAIL_STALE_MS, ResidentStoriesService, ServiceError } from '../src/resident-stories/service'
import { LifecycleError } from '../src/resident-stories/lifecycle'
import { CONSENT_VERSION, type LinkRef, type Profile, type StoryDoc, type Viewer } from '../src/resident-stories/types'
import { safeFrom, writeContext } from '../src/resident-stories/write-context'
import { writeHref } from '../src/resident-stories/write-href'

const root = fixtureRoot()
after(() => rmSync(root, { recursive: true, force: true }))

const backend = getBackend()!
const store = backend.fixture!.store
const repo = backend.repo
const doc = (text: string): StoryDoc => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
const words = (n: number) => Array.from({ length: n }, (_, i) => 'word' + i).join(' ')
const A = '11111111-1111-4111-8111-111111111111'
const E = '33333333-3333-4333-8333-333333333333'
const ref = (entity_type: LinkRef['entity_type'], entity_id: string): LinkRef => ({ entity_type, entity_id })

async function person(id: string, first: string, last: string, role: Profile['role'] = 'contributor'): Promise<Viewer> {
  await store.write((d) => {
    if (!d.users.some((u) => u.id === id)) d.users.push({ id, email: id + '@example.test', meta: {} })
  })
  const profile = await repo.saveProfile({
    id,
    first_name: first,
    last_name: last,
    public_byline: `${first} ${last[0]}.`,
    allow_pseudonym: false,
    pseudonym: null,
    residency_status: 'former',
    years_on_island: 12,
  })
  if (role === 'admin')
    await store.write((d) => {
      d.profiles.find((p) => p.id === id)!.role = 'admin'
    })
  return { userId: id, email: id + '@example.test', profile: { ...profile, role } }
}
const as = (v: Viewer | null) => new ResidentStoriesService(repo, backend.storage, v)

let writer: ResidentStoriesService
let editor: ResidentStoriesService
async function people() {
  writer ??= as(await person(A, 'Test', 'Writer'))
  editor ??= as(await person(E, 'Test', 'Editor', 'admin'))
}

/** A story through the whole lifecycle, as the service would publish it. */
async function publish(title: string, links: LinkRef[], text = 'We swam at the pool every Sunday after church. ') {
  await people()
  const { id } = await writer.createStory({ links })
  await writer.saveDraft(id, { title, body_doc: doc(text + words(40)) })
  await writer.submit(id, { consent: true, consent_version: CONSENT_VERSION })
  const { slug } = await editor.approve(id)
  return { id, slug }
}

const pool = directory.find((e) => e.slug === 'roy-jenkins-pool')!
const airport = directory.find((e) => e.slug === 'peter-o-knight-airport')!

test('a directory entry answers to every id it has carried, canonical first', () => {
  assert.deepEqual(refsForEntry(pool), [ref('building', 'bld-0010'), ref('place', 'gaz-005'), ref('place', 'P001')])
  // A link made under an old id finds the same record, and is stored under the current one.
  assert.equal(findLinkOption(ref('place', 'gaz-005'))?.entity_id, 'bld-0010')
  assert.deepEqual(cleanLinks([ref('place', 'P001')]), [ref('building', 'bld-0010')])
  // Duplicates, however they are named, are kept once.
  assert.deepEqual(cleanLinks([ref('place', 'gaz-005'), ref('building', 'bld-0010'), ref('place', 'P001')]), [ref('building', 'bld-0010')])
  // Invalid ids, unknown ids and free text never get through.
  assert.deepEqual(cleanLinks([ref('place', 'gaz-999'), ref('building', 'bld-9999'), { entity_type: 'place', entity_id: '<b>pool</b>' }, 'pool', null]), [])
})

test('directory events link as events, never as places', () => {
  const crash = directory.find((e) => e.category === 'events' && /^evt-/.test(e.id))!
  assert.deepEqual(refsForEntry(crash), [ref('event', crash.id)])
  const option = findLinkOption(ref('event', crash.id))
  assert.equal(option?.entity_type, 'event')
  assert.equal(option?.href, '/places/' + crash.slug)
  assert.ok(!linkOptions().some((o) => o.entity_type === 'place' && o.entity_id === crash.id))
})

test('a landmark shows its own entry and its buildings, never a business that occupied it', () => {
  const admin = catalog.find((l) => l.slug === 'dp-davis-administration-building')!
  const refs = refsForLandmark(admin)
  assert.ok(refs.some((r) => r.entity_id === 'bld-0003'))
  assert.ok(refs.every((r) => r.entity_type !== 'business'), 'the school in the old office building is not the building')
})

test('Village buildings and businesses are linkable by their research ids, each under its own name', () => {
  for (const b of ['bld-0005', 'bld-0024', 'bld-0034']) assert.equal(findLinkOption(ref('building', b))?.entity_type, 'building', b)
  const biz = businessesIn('bld-0005')
  assert.ok(biz.length >= 3)
  assert.equal(new Set(biz.map((b) => b.id)).size, biz.length, 'each business once')
  for (const b of biz) assert.equal(findLinkOption(ref('business', b.id))?.entity_type, 'business', b.id)
  assert.deepEqual(refsForVillageBuilding('bld-0005')[0], ref('building', 'bld-0005'))
})

test('island stories and chapters are linkable, and nothing else under that type', () => {
  const ids = islandStoryLinkOptions().map((o) => o.entity_id)
  assert.ok(ids.includes('f-4c-phantom-crash'))
  assert.ok(ids.some((i) => i.startsWith('creation-1924-1926/')))
  assert.deepEqual(cleanLinks([ref('island_story', 'not-a-story'), ref('island_story', '../admin')]), [])
})

test('contextual writing links carry only real records and a same-site way back', () => {
  const c = writeContext({ place: 'roy-jenkins-pool', business: 'biz-0016', event: 'evt-1222', story: 'f-4c-phantom-crash', from: '/places/roy-jenkins-pool' })
  assert.deepEqual(
    c.links.map((l) => l.entity_type + ':' + l.entity_id),
    ['building:bld-0010', 'business:biz-0016', 'event:evt-1222', 'island_story:f-4c-phantom-crash'],
  )
  assert.equal(c.from, '/places/roy-jenkins-pool')
  assert.equal(c.query, '?place=bld-0010&business=biz-0016&event=evt-1222&story=f-4c-phantom-crash&from=%2Fplaces%2Froy-jenkins-pool')
  // Unknown records are reported, not linked.
  const bad = writeContext({ building: 'bld-9999', business: 'bld-0005', story: 'nope', event: 'P001' })
  assert.deepEqual(bad.links, [])
  assert.deepEqual(bad.unknown, ['building', 'business', 'event', 'story'])
  // A building given as a building, and an alias given as a place, resolve to the same record.
  assert.equal(writeContext({ building: 'bld-0005' }).links[0].entity_id, 'bld-0005')
  // No open redirect, and never back into the writing or sign-in pages.
  for (const evil of ['https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)', '/api/resident-stories/stories', '/auth/sign-in', '/stories/write/abc', '/account/stories'])
    assert.equal(safeFrom(evil), null, evil)
  assert.equal(safeFrom('/storms?event=evt-1222#tracks'), '/storms?event=evt-1222#tracks')
  assert.equal(writeHref(ref('island_story', 'creation-1924-1926/raising-an-island'), '/stories'), '/stories/write?story=creation-1924-1926%2Fraising-an-island&from=%2Fstories')
})

test('the address check flags a house number that is not a public place', () => {
  const known = publicAddresses()
  assert.ok(known.size > 20)
  assert.deepEqual(addressMentions('We lived at 9999 Danube Avenue until 1971.', known), ['9999 Danube Avenue'])
  assert.deepEqual(addressMentions('My first job was at 238 E Davis Blvd, the old Bay Isle building.', known), [])
  assert.deepEqual(addressMentions('There were 3 boats in the basin and 40 people on the seawall.', known), [])
})

test('published stories only, grouped by record in one read, with distinct counts', async () => {
  const pooled = await publish('Sundays at the pool', [ref('place', 'gaz-005'), ref('event', 'evt-1222')])
  await publish('The runway at night', [ref('place', airport.gazetteerId!)], 'Planes came in low over the water. ')
  // A draft and a pending story linked to the same place never show.
  await people()
  const draft = await writer.createStory({ links: [ref('building', 'bld-0010')] })
  await writer.saveDraft(draft.id, { title: 'Not yet', body_doc: doc('A draft about the pool. ' + words(40)) })
  const pending = await writer.createStory({ links: [ref('building', 'bld-0010')] })
  await writer.saveDraft(pending.id, { title: 'Waiting', body_doc: doc('Waiting about the pool. ' + words(40)) })
  await writer.submit(pending.id, { consent: true, consent_version: CONSENT_VERSION })

  const forPool = await memoriesFor.read(refsForEntry(pool), 3)
  assert.equal(forPool.available, true)
  assert.deepEqual(forPool.stories.map((s) => s.slug), [pooled.slug])
  assert.equal(forPool.stories[0].byline, 'Test W.')
  assert.equal(forPool.stories[0].quote, null, 'no quote until an editor chooses one and features the story')

  const grouped = await memoriesByEntity.read([ref('event', 'evt-1222'), ref('event', 'evt-1223'), ref('building', 'bld-0010')], 3)
  assert.deepEqual(Object.keys(grouped.groups).sort(), ['building:bld-0010', 'event:evt-1222'])
  assert.equal(grouped.groups['event:evt-1222'].total, 1)

  const index = await memoryIndex.read()
  assert.deepEqual(index.byRef['building:bld-0010'], [pooled.id])
  const marks = landmarkMemories(index.byRef)
  const poolMark = catalog.find((l) => refsForLandmark(l).some((r) => r.entity_id === 'bld-0010'))
  if (poolMark) assert.equal(marks[poolMark.slug].count, 1, 'a story linked twice to one landmark counts once')
  const village = villageMemories(index.byRef)
  assert.equal(village['bld-0005'][0].heading, 'Memories of this building')
  assert.ok(village['bld-0005'].slice(1).every((g) => g.heading.startsWith('Memories of ')))

  // "All stories about this": the record and its other ids.
  const about = aboutRecord('place:gaz-005')!
  assert.equal(about.option.entity_id, 'bld-0010')
  assert.ok(about.refs.some((r) => r.entity_id === 'P001'))
  assert.equal(aboutRecord('place:<script>'), undefined)
  assert.equal(aboutRecord('vehicle:car-1'), undefined)

  // Withdrawn stories leave every surface.
  await writer.withdraw(pooled.id)
  assert.equal((await memoriesFor.read(refsForEntry(pool), 3)).stories.length, 0)
  assert.equal((await memoryIndex.read()).byRef['building:bld-0010'], undefined)
})

test('search and the sitemap see published stories only', async () => {
  const { slug } = await publish('Kites over the seawall', [ref('place', 'gaz-005')], 'We flew kites from the seawall each March. ')
  assert.deepEqual((await searchStories.read('kites', 5)).stories.map((s) => s.slug), [slug])
  assert.equal((await searchStories.read('k', 5)).stories.length, 0, 'one letter is not a search')
  assert.equal((await searchStories.read('waiting about the pool', 5)).stories.length, 0, 'pending text is never searched')
  const map = await sitemapStories.read()
  assert.ok(map.some((s) => s.slug === slug))
  assert.ok(map.every((s) => !!s.updatedAt))
})

test('the homepage order: featured, published stories only, in the order editors set', async () => {
  const one = await publish('First voice', [], 'The ferry ran until the bridge opened. ')
  const two = await publish('Second voice', [], 'The bakery smelled of bread at dawn. ')
  await people()
  await editor.setFeatured(one.id, true)
  await editor.setFeatured(two.id, true)
  await editor.setQuote(two.id, 'The bakery smelled of bread at dawn.')
  // Newest first until an order is set.
  assert.deepEqual((await homeStories.read(8)).featured.map((s) => s.slug).slice(0, 2), [two.slug, one.slug])
  await editor.orderFeatured([one.id, two.id])
  const home = await homeStories.read(8)
  assert.deepEqual(home.featured.map((s) => s.slug).slice(0, 2), [one.slug, two.slug])
  assert.equal(home.featured[1].quote, 'The bakery smelled of bread at dawn.')
  assert.ok(editor.publicChanged)
  // Only featured, published stories can be ordered; nobody else may order.
  const other = await publish('Not featured', [])
  await assert.rejects(editor.orderFeatured([other.id]), LifecycleError)
  await assert.rejects(editor.orderFeatured([one.id, one.id]), ServiceError)
  await assert.rejects(editor.orderFeatured('x'), ServiceError)
  await assert.rejects(writer.orderFeatured([one.id]), ServiceError)
  // Unfeaturing clears the rank.
  await editor.setFeatured(one.id, false)
  assert.equal((await repo.getStory(one.id))!.featured_rank, null)
})

test('emails: none without a provider, one per event, never story text in a subject', async () => {
  assert.equal(emailConfigured({}), false)
  assert.equal(emailConfigured({ RESEND_API_KEY: 'x' }), false)
  assert.equal(mailerFor({ ...backend, fixture: undefined, mode: 'supabase' }, {}), null, 'no key, no mail')

  await people()
  const { id } = await writer.createStory()
  const svc = as(writer.viewer)
  await svc.saveDraft(id, { title: 'A private title', body_doc: doc('Something only the writer knows. ' + words(40)) })
  await svc.submit(id, { consent: true, consent_version: CONSENT_VERSION })
  assert.equal(svc.notifications.length, 1)
  const before = (await store.read()).outbox.length
  await deliver(backend, svc.notifications)
  await deliver(backend, svc.notifications) // a retry sends nothing twice
  const sent = (await store.read()).outbox.slice(before)
  assert.equal(sent.length, 1)
  assert.equal(sent[0].to, A + '@example.test')
  assert.equal(sent[0].subject, 'We received your story')
  assert.ok(!sent[0].text.includes('Something only the writer knows'), 'the story itself is never emailed')

  const changes = compose({ kind: 'changes_requested', dedupeKey: 'k-12345678', storyId: id, recipientId: A, title: 'T', path: '/stories/write/' + id, note: 'Add a year.' }, 'https://example.test')
  assert.equal(changes.subject, 'An editor asked for a change to your story')
  assert.match(changes.text, /Add a year\./)
  assert.match(changes.text, /https:\/\/example\.test\/stories\/write\//)
  for (const kind of ['submitted', 'published', 'changes_requested'] as const)
    assert.ok(!compose({ kind, dedupeKey: 'k-12345678', storyId: id, recipientId: A, title: 'Secret', path: '/', note: '' }, 'https://example.test').subject.includes('Secret'))
})

test('emails that failed or were cut off can be sent again, once, and only while still true', async () => {
  await people()
  const outbox = async () => (await store.read()).outbox
  const row = async (key: string) => (await store.read()).notifications.find((n) => n.dedupe_key === key)!
  const setRow = (key: string, patch: Record<string, unknown>) =>
    store.write((d) => {
      Object.assign(d.notifications.find((n) => n.dedupe_key === key)!, patch)
    })
  const longAgo = new Date(Date.now() - EMAIL_STALE_MS - 60_000).toISOString()

  // 1. "We received your story" failed. The story is still waiting, so it goes again, once.
  const { id } = await writer.createStory()
  const svc = as(writer.viewer)
  await svc.saveDraft(id, { title: 'Retry test story', body_doc: doc('A test story about the seawall. ' + words(40)) })
  await svc.submit(id, { consent: true, consent_version: CONSENT_VERSION })
  const received = svc.notifications[0].dedupeKey
  await deliver(backend, svc.notifications)
  await setRow(received, { status: 'failed' })

  // 2. "Your story is published" was cut off mid-send long ago, and another a moment ago.
  const live = await publish('Retry test published', [])
  const stuck = 'published:' + (await repo.getStory(live.id))!.published_revision_id
  await repo.claimNotification({ dedupe_key: stuck, story_id: live.id, recipient_id: A, kind: 'published' })
  await setRow(stuck, { claimed_at: longAgo })
  const fresh = await publish('Retry test still sending', [])
  const sending = 'published:' + (await repo.getStory(fresh.id))!.published_revision_id
  await repo.claimNotification({ dedupe_key: sending, story_id: fresh.id, recipient_id: A, kind: 'published' })

  // 3. "Published" failed, but the writer has since withdrawn the story: it must not go late.
  const gone = await publish('Retry test withdrawn', [])
  const stale = 'published:' + (await repo.getStory(gone.id))!.published_revision_id
  await repo.claimNotification({ dedupe_key: stale, story_id: gone.id, recipient_id: A, kind: 'published' })
  await setRow(stale, { status: 'failed' })
  await writer.withdraw(gone.id)

  // 4. One that has used all its tries.
  const spent = await publish('Retry test spent', [])
  const tired = 'published:' + (await repo.getStory(spent.id))!.published_revision_id
  await repo.claimNotification({ dedupe_key: tired, story_id: spent.id, recipient_id: A, kind: 'published' })
  await setRow(tired, { status: 'failed', attempts: EMAIL_MAX_ATTEMPTS })

  // Editors only.
  await assert.rejects(svc.unsentEmails(), (e: unknown) => e instanceof ServiceError && e.status === 403)

  const listed = (await repo.listUnsentNotifications(new Date(Date.now() - EMAIL_STALE_MS).toISOString(), EMAIL_MAX_ATTEMPTS, 50)).map((r) => r.dedupe_key)
  assert.deepEqual(new Set(listed), new Set([received, stuck, stale]), 'not the one still sending, not the spent one')
  assert.equal((await editor.unsentEmails()).count, 3)

  // Two editors read the same row; only the first takes it.
  const [first] = await repo.listUnsentNotifications(new Date(Date.now() - EMAIL_STALE_MS).toISOString(), EMAIL_MAX_ATTEMPTS, 1)
  const copy = { ...first }
  assert.equal(await repo.reclaimNotification(first, new Date(Date.now() - EMAIL_STALE_MS).toISOString()), true)
  assert.equal(await repo.reclaimNotification(copy, new Date(Date.now() - EMAIL_STALE_MS).toISOString()), false)
  await setRow(first.dedupe_key, { status: first.status, attempts: first.attempts, claimed_at: first.claimed_at })

  const before = (await outbox()).length
  const taken = await editor.unsentEmails({ take: true })
  assert.equal(taken.skipped, 1, 'the withdrawn story\'s email is dropped')
  assert.deepEqual(await deliver(backend, taken.requests), { sent: 2, failed: 0, skipped: 0 })
  const sent = (await outbox()).slice(before)
  assert.deepEqual(sent.map((m) => m.subject).sort(), ['We received your story', 'Your story is published'])
  assert.match(sent.find((m) => m.subject === 'Your story is published')!.text, new RegExp('/stories/residents/' + live.slug))
  assert.equal((await row(received)).status, 'sent')
  assert.equal((await row(received)).attempts, 2)
  assert.equal((await row(stale)).status, 'skipped')
  assert.equal((await row(sending)).status, 'pending', 'a message still sending is left alone')
  assert.equal((await row(tired)).status, 'failed')

  // Pressing again sends nothing twice.
  const again = await editor.unsentEmails({ take: true })
  assert.equal(again.requests.length, 0)
  assert.equal((await outbox()).length, before + 2)
})

test('with no backend every read says unavailable rather than empty', async () => {
  const saved = process.env.RESIDENT_STORIES_FIXTURE
  process.env.RESIDENT_STORIES_FIXTURE = '0'
  try {
    assert.equal((await memoriesFor.read([ref('event', 'evt-1222')], 3)).available, false)
    assert.equal((await memoriesByEntity.read([ref('event', 'evt-1222')], 3)).available, false)
    assert.equal((await memoryIndex.read()).available, false)
    assert.equal((await homeStories.read(8)).available, false)
    // Outside Next the cached wrapper cannot reach its cache and also reports unavailable.
    assert.equal((await memoriesFor([ref('event', 'evt-1222')], 3)).available, false)
  } finally {
    process.env.RESIDENT_STORIES_FIXTURE = saved
  }
})
