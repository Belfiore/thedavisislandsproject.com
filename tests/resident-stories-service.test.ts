// Story lifecycle, revision rules and server-side role enforcement, run against the file-backed
// fixture repository in a temporary folder that is deleted afterwards.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test, { after } from 'node:test'
import sharp from 'sharp'
import { FixtureRepository, FixtureStore } from '../src/resident-stories/fixture-repository'
import { ResidentStoriesService, ServiceError } from '../src/resident-stories/service'
import { FixtureStorage } from '../src/resident-stories/storage'
import { LifecycleError, contributorStatus, revisionAfter, storyAfter } from '../src/resident-stories/lifecycle'
import { CONSENT_VERSION, type Profile, type StoryDoc, type Viewer } from '../src/resident-stories/types'

const root = mkdtempSync(join(tmpdir(), 'rs-service-'))
after(() => rmSync(root, { recursive: true, force: true }))

function setup(name: string) {
  const store = new FixtureStore(join(root, name))
  const repo = new FixtureRepository(store)
  const storage = new FixtureStorage(store)
  async function person(id: string, first: string, last: string, role: Profile['role'] = 'contributor'): Promise<Viewer> {
    await store.write((d) => d.users.push({ id, email: id + '@example.test', meta: {} }))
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
  const as = (v: Viewer | null) => new ResidentStoriesService(repo, storage, v)
  return { store, repo, storage, person, as }
}

const words = (n: number) => Array.from({ length: n }, (_, i) => 'word' + i).join(' ')
const doc = (text: string): StoryDoc => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const E = '33333333-3333-4333-8333-333333333333'

async function rejects(p: Promise<unknown>, status: number, pattern?: RegExp) {
  await assert.rejects(p, (e: unknown) => {
    assert.ok(e instanceof ServiceError || e instanceof LifecycleError, String(e))
    assert.equal((e as ServiceError).status, status, (e as Error).message)
    if (pattern) assert.match((e as Error).message, pattern)
    return true
  })
}

test('the pure lifecycle rules', () => {
  assert.equal(revisionAfter('submit', 'draft'), 'submitted')
  assert.equal(revisionAfter('submit', 'changes_requested'), 'submitted')
  assert.throws(() => revisionAfter('submit', 'submitted'), LifecycleError)
  assert.throws(() => revisionAfter('approve', 'draft'), LifecycleError)
  assert.throws(() => revisionAfter('save', 'submitted'), LifecycleError)
  assert.throws(() => revisionAfter('save', 'published'), LifecycleError)
  // A published story stays published while a later revision is reviewed or sent back.
  const live = { status: 'published' as const, published_revision_id: 'r1' }
  for (const action of ['submit', 'request_changes', 'decline', 'reopen', 'save'] as const)
    assert.equal(storyAfter(action, live), 'published', action)
  assert.equal(storyAfter('withdraw', live), 'archived')
  const fresh = { status: 'draft' as const, published_revision_id: null }
  assert.equal(storyAfter('submit', fresh), 'submitted')
  assert.equal(storyAfter('decline', { status: 'submitted', published_revision_id: null }), 'declined')
  assert.throws(() => storyAfter('save', { status: 'declined', published_revision_id: null }), LifecycleError)
  assert.throws(() => storyAfter('submit', { status: 'archived', published_revision_id: 'r1' }), LifecycleError)
  assert.equal(contributorStatus(live, { status: 'submitted' }).label, 'Published, edits waiting')
  assert.equal(contributorStatus(fresh, null).label, 'Draft')
})

test('a story goes from draft to published, and later edits wait without touching the live copy', async () => {
  const { person, as, repo } = setup('lifecycle')
  const alice = as(await person(A, 'Margaret', 'Whitaker'))
  const editor = as(await person(E, 'Edie', 'Tor', 'admin'))
  const { id } = await alice.createStory({ links: [{ entity_type: 'event', entity_id: 'evt-1222' }, { entity_type: 'place', entity_id: 'Not a real id' }] })
  const opened = await alice.getEditable(id)
  assert.deepEqual(opened.revision.links, [{ entity_type: 'event', entity_id: 'evt-1222' }], 'free text and unknown ids are dropped')
  assert.equal(opened.revision.status, 'draft')

  const body = doc('The water came up Columbia Drive. ' + words(40))
  await alice.saveDraft(id, { title: 'The night the water came', body_doc: body, date: { precision: 'decade', decade: 1960 }, category: 'storms_weather' })
  // Not ready without consent.
  await rejects(alice.submit(id, { consent: false, consent_version: CONSENT_VERSION }), 400, /tick the box/)
  await rejects(alice.submit(id, { consent: true, consent_version: 'old' }), 400, /Reload the page/)
  await alice.submit(id, { consent: true, consent_version: CONSENT_VERSION })
  assert.equal((await repo.getStory(id))!.status, 'submitted')
  // Sent work is locked until taken back.
  await rejects(alice.saveDraft(id, { title: 'Changed', body_doc: body }), 409)
  await alice.reopen(id)
  await alice.saveDraft(id, { title: 'The night the water came', body_doc: body, date: { precision: 'decade', decade: 1960 } })
  await alice.submit(id, { consent: true, consent_version: CONSENT_VERSION })

  // Nothing is public before an editor approves.
  assert.equal((await repo.listPublished({})).total, 0)
  await rejects(editor.requestChanges(id, { note: '' }), 400, /short note/)
  await editor.requestChanges(id, { note: 'Please add when this happened.' })
  assert.equal((await alice.myStories())[0].label.label, 'Changes requested')
  assert.equal((await alice.myStories())[0].editorNote, 'Please add when this happened.')
  await alice.saveDraft(id, { title: 'The night the water came', body_doc: body, date: { precision: 'year', year: 1960 } })
  await alice.submit(id, { consent: true, consent_version: CONSENT_VERSION })
  const { slug } = await editor.approve(id)
  assert.match(slug, /^the-night-the-water-came-[0-9a-f]{4}$/)
  const live = (await repo.getStory(id))!
  assert.equal(live.status, 'published')
  assert.equal(live.author_byline, 'Margaret W.')
  assert.equal(live.evidence_class, 'community_recollection')
  assert.equal(live.date_label, '1960')
  assert.deepEqual((await repo.publishedLinks([id])).map((l) => l.entity_id), ['evt-1222'])

  // A later edit is a new revision. The published copy does not change until approval.
  await alice.saveDraft(id, { title: 'A new title', body_doc: doc('Edited text. ' + words(40)), date: { precision: 'year', year: 1960 } })
  assert.equal((await repo.publishedBySlug(slug))!.title, 'The night the water came')
  assert.equal((await alice.myStories())[0].label.label, 'Published, edits not sent')
  await alice.submit(id, { consent: true, consent_version: CONSENT_VERSION })
  assert.equal((await repo.getStory(id))!.status, 'published', 'still live while the edit is reviewed')
  await editor.decline(id, { note: 'We will keep the first version.' })
  assert.equal((await repo.publishedBySlug(slug))!.title, 'The night the water came')
  // Approving again keeps the permanent address.
  await alice.saveDraft(id, { title: 'A better title', body_doc: doc('Edited again. ' + words(40)), date: { precision: 'unknown' } })
  await alice.submit(id, { consent: true, consent_version: CONSENT_VERSION })
  assert.equal((await editor.approve(id)).slug, slug)
  assert.equal((await repo.publishedBySlug(slug))!.title, 'A better title')
  const revisions = await repo.listRevisions(id)
  assert.deepEqual(revisions.map((r) => r.status).sort(), ['declined', 'published', 'superseded'])

  // Withdrawal takes it down at once and the audit trail records it.
  await alice.withdraw(id)
  assert.equal(await repo.publishedBySlug(slug), null)
  assert.ok((await repo.listModeration(id)).some((a) => a.action === 'contributor_withdraw'))
  await rejects(alice.saveDraft(id, { title: 'x', body_doc: body }), 409)
  // An editor cannot put back a story its writer withdrew.
  await rejects(editor.republish(id), 409)
})

test('the server decides who may do what', async () => {
  const { person, as, repo } = setup('roles')
  const alice = as(await person(A, 'Margaret', 'Whitaker'))
  const bob = as(await person(B, 'Ben', 'Hara'))
  const nobody = as(null)
  const { id } = await alice.createStory()
  // Someone else's draft looks exactly like a missing one.
  await rejects(bob.getEditable(id), 404)
  await rejects(bob.saveDraft(id, { title: 'Hijack' }), 404)
  await rejects(bob.submit(id, { consent: true, consent_version: CONSENT_VERSION }), 404)
  await rejects(bob.withdraw(id), 404)
  await rejects(bob.discard(id), 404)
  await rejects(nobody.getEditable(id), 401)
  await rejects(nobody.createStory(), 401)
  // Contributors cannot moderate, however they ask.
  await alice.saveDraft(id, { title: 'Mine', body_doc: doc(words(40)) })
  await alice.submit(id, { consent: true, consent_version: CONSENT_VERSION })
  await rejects(alice.approve(id), 403)
  await rejects(alice.queues(), 403)
  await rejects(bob.setFeatured(id, true), 403)
  await rejects(nobody.approve(id), 401)
  // Fields a browser might send are ignored: status, author, featured, evidence class.
  await alice.reopen(id)
  await alice.saveDraft(id, { title: 'Mine', body_doc: doc(words(40)), status: 'published', author_id: B, featured: true, evidence_class: 'verified' } as never)
  const story = (await repo.getStory(id))!
  assert.equal(story.status, 'draft')
  assert.equal(story.author_id, A)
  assert.equal(story.featured, false)
  assert.equal(story.evidence_class, 'community_recollection')
  // A role comes from the database row, not from what the viewer object claims.
  const forged = as({ userId: B, email: 'b@example.test', profile: { ...(await repo.getProfile(B))!, role: 'admin' } })
  assert.equal(forged.isAdmin, true, 'the service trusts only the profile it is given...')
  assert.equal((await repo.getProfile(B))!.role, 'contributor', '...which session.ts always reads from the database')
  // A contributor cannot raise their own role through their profile.
  await bob.saveProfile({ first_name: 'Ben', last_name: 'Hara', role: 'admin' })
  assert.equal((await repo.getProfile(B))!.role, 'contributor')
})

test('homepage quotes must come from the published text, and features need publication', async () => {
  const { person, as } = setup('quotes')
  const alice = as(await person(A, 'Margaret', 'Whitaker'))
  const editor = as(await person(E, 'Edie', 'Tor', 'admin'))
  const { id } = await alice.createStory()
  await alice.saveDraft(id, { title: 'Sunday at the pool', body_doc: doc('We swam at the pool every Sunday after church. ' + words(40)) })
  await rejects(editor.setFeatured(id, true), 409)
  await alice.submit(id, { consent: true, consent_version: CONSENT_VERSION })
  await editor.approve(id)
  await rejects(editor.setQuote(id, 'We swam in the ocean every day'), 400, /copied exactly/)
  await editor.setQuote(id, 'We swam at the pool every Sunday after church.')
  await editor.setFeatured(id, true)
  const { rows } = await editor.repo.listPublished({ featured: true })
  assert.equal(rows[0].approved_homepage_quote, 'We swam at the pool every Sunday after church.')
})

test('photos: checked, stripped of EXIF and GPS, private until published, public copies removed on withdrawal', async () => {
  const { person, as, repo, storage } = setup('photos')
  const alice = as(await person(A, 'Margaret', 'Whitaker'))
  const bob = as(await person(B, 'Ben', 'Hara'))
  const editor = as(await person(E, 'Edie', 'Tor', 'admin'))
  const { id } = await alice.createStory()
  const jpeg = await sharp({ create: { width: 640, height: 480, channels: 3, background: '#7aa' } })
    .jpeg()
    .withExif({ IFD0: { Make: 'TestCam', Model: 'Secret' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '27/1 55/1 0/1', GPSLongitudeRef: 'W', GPSLongitude: '82/1 27/1 0/1' } })
    .toBuffer()
  assert.ok((await sharp(jpeg).metadata()).exif, 'the test photo starts with EXIF')
  // The request is checked before an upload address is given.
  await rejects(alice.startUpload(id, { fileName: 'x.gif', mimeType: 'image/gif', size: 1000 }), 415)
  await rejects(alice.startUpload(id, { fileName: 'x.jpg', mimeType: 'image/jpeg', size: 30 * 1024 * 1024 }), 413)
  await rejects(bob.startUpload(id, { fileName: 'x.jpg', mimeType: 'image/jpeg', size: jpeg.length }), 404)
  // A file that lies about its type is rejected and deleted.
  const fake = await alice.startUpload(id, { fileName: 'x.jpg', mimeType: 'image/jpeg', size: 4000 })
  const media = (await repo.getMedia(fake.mediaId))!
  await storage.put('private', media.original_r2_key, new TextEncoder().encode('<script>alert(1)</script>'.repeat(20)), 'image/jpeg')
  await rejects(alice.completeUpload(fake.mediaId), 415)
  assert.equal(await storage.get('private', media.original_r2_key), null)
  assert.equal((await repo.getMedia(fake.mediaId))!.upload_state, 'failed')

  const real = await alice.startUpload(id, { fileName: 'dock.jpg', mimeType: 'image/jpeg', size: jpeg.length })
  const row = (await repo.getMedia(real.mediaId))!
  await storage.put('private', row.original_r2_key, jpeg, 'image/jpeg')
  await rejects(bob.completeUpload(real.mediaId), 404)
  const photo = await alice.completeUpload(real.mediaId)
  assert.equal(photo.upload_state, 'ready')
  const ready = (await repo.getMedia(real.mediaId))!
  const preview = (await storage.get('private', ready.private_display_key!))!
  const meta = await sharp(Buffer.from(preview)).metadata()
  assert.equal(meta.format, 'webp')
  assert.equal(meta.exif, undefined, 'no EXIF (and so no GPS) in the derivative')
  assert.equal(meta.xmp, undefined)
  assert.ok(await storage.get('private', ready.original_r2_key), 'the original is kept privately')
  assert.equal(ready.public_r2_key, null, 'nothing public before publication')

  const body: StoryDoc = {
    type: 'doc',
    content: [
      { type: 'paragraph', content: [{ type: 'text', text: words(40) }] },
      { type: 'residentPhoto', attrs: { mediaId: real.mediaId } },
      { type: 'residentPhoto', attrs: { mediaId: '99999999-9999-4999-8999-999999999999' } },
    ],
  }
  await alice.saveDraft(id, { title: 'The dock', body_doc: body, media: [{ id: real.mediaId, caption: 'Our dock', alt_text: '' }] })
  await rejects(alice.submit(id, { consent: true, consent_version: CONSENT_VERSION }), 400, /Describe photo 1/)
  await alice.saveDraft(id, { title: 'The dock', body_doc: body, media: [{ id: real.mediaId, caption: 'Our dock', alt_text: 'A wooden dock at low tide' }] })
  const saved = (await repo.openRevision(id))!
  assert.deepEqual(saved.body_doc.content.filter((b) => b.type === 'residentPhoto').length, 1, 'a photo from elsewhere is dropped')
  await alice.submit(id, { consent: true, consent_version: CONSENT_VERSION })
  await editor.approve(id)
  const published = (await repo.getMedia(real.mediaId))!
  assert.ok(published.public_r2_key)
  const publicCopy = (await storage.get('public', published.public_r2_key!))!
  assert.equal((await sharp(Buffer.from(publicCopy)).metadata()).exif, undefined)
  assert.equal(published.caption, 'Our dock')
  assert.equal((await repo.publishedMedia([id])).length, 1)
  assert.ok(!('original_r2_key' in (await repo.publishedMedia([id]))[0]), 'the public projection has no private key')
  await alice.withdraw(id)
  assert.equal(await storage.get('public', published.public_r2_key!), null, 'public copy deleted')
  assert.equal((await repo.publishedMedia([id])).length, 0)
})

test('reports need a published story and a reason; suggested places never become places', async () => {
  const { person, as, repo } = setup('reports')
  const alice = as(await person(A, 'Margaret', 'Whitaker'))
  const editor = as(await person(E, 'Edie', 'Tor', 'admin'))
  const anon = as(null)
  const { id } = await alice.createStory()
  await rejects(anon.report({ story_id: id, reason: 'privacy', details: 'Names my neighbour.' }), 404)
  await alice.saveDraft(id, { title: 'A story', body_doc: doc(words(40)) })
  await alice.submit(id, { consent: true, consent_version: CONSENT_VERSION })
  await editor.approve(id)
  await rejects(anon.report({ story_id: id, reason: 'spam', details: 'x' }), 400)
  await anon.report({ story_id: id, reason: 'privacy', details: 'Names my neighbour.', contact: 'me@example.test' })
  assert.equal((await editor.queues()).reports.length, 1)
  const s = await alice.suggestPlace({ story_id: id, name: 'The old bait shop' })
  assert.equal(s.status, 'pending')
  await editor.reviewPlace(s.id, 'reviewed', 'Passed to research.')
  assert.equal((await repo.listSuggestedPlaces('reviewed')).length, 1)
  assert.deepEqual(
    (await repo.listModeration(id)).map((a) => a.action).sort(),
    ['approve', 'review_place'],
  )
})
