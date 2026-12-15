import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import test, { type TestContext } from 'node:test'
import { CommunityStore, StoreError } from '../src/community/store'
import type { Draft, RevisionDraft } from '../src/community/types'

const memory: Draft = {
  placeId: 'test-place',
  kind: 'memory',
  body: '   This is a test recollection.   ',
  when: '',
  byline: '',
  source: '',
  consent: true,
}
const revision: RevisionDraft = {
  placeId: memory.placeId,
  eventId: 'test-event',
  date: 'circa 1910',
  text: 'A test event.',
  source: 'https://example.org/catalog',
  reason: 'Test evidence',
  previousId: '',
}

function fixture(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), 'community-test-'))
  const path = join(dir, 'review.sqlite')
  const store = new CommunityStore(path)
  const second = new CommunityStore(path)
  const inspect = new DatabaseSync(path)
  t.after(() => {
    inspect.close()
    store.close()
    second.close()
    rmSync(dir, { recursive: true, force: true })
  })
  return { store, second, inspect }
}
const error = (status: number) => (err: unknown) =>
  err instanceof StoreError && err.status === status

test('only approved memories are public and only their reader fields are returned', (t) => {
  const { store, second } = fixture(t)
  const item = store.submit(memory, 'writer')
  assert.equal(item.status, 'pending')
  assert.equal(item.body, memory.body.trim())
  assert.equal(item.version, 1)
  assert.equal(item.byline, '')
  assert.equal(item.when, '')
  assert.deepEqual(second.published(), [])
  assert.deepEqual(second.mine('other'), [])
  assert.equal(second.mine('writer')[0].id, item.id)
  assert.equal('ownerHash' in second.queue()[0], false)
  const note = store.submit(
    { ...memory, kind: 'correction', source: 'https://example.org/notes' },
    'other',
  )
  second.moderate(note.id, 1, 'approved')
  assert.deepEqual(second.published(), [])
  second.moderate(item.id, 1, 'approved')
  const list = store.published(memory.placeId)
  assert.equal(list.length, 1)
  assert.deepEqual(
    { ...list[0] },
    {
      id: item.id,
      placeId: item.placeId,
      body: item.body,
      byline: '',
      when: '',
      createdAt: item.createdAt,
    },
  )
  assert.deepEqual(store.published('another-place'), [])
  assert.equal(store.queue().length, 2)
  assert.equal(store.mine('other')[0].kind, 'correction')
})

test('an edit immediately hides approved content and rejects stale review decisions', (t) => {
  const { store, second, inspect } = fixture(t)
  const { id } = store.submit(memory, 'author')
  second.moderate(id, 1, 'approved')
  assert.throws(() => store.edit(id, 1, memory, 'author'), error(409))
  assert.throws(() => store.edit(id, 2, { ...memory, placeId: 'other' }, 'author'), error(400))
  assert.throws(() => store.edit(id, 2, { ...memory, kind: 'correction' }, 'author'), error(400))
  const edit = store.edit(
    id,
    2,
    { ...memory, body: 'Updated memory', when: '  In my teens  ', byline: '  J.  ' },
    'author',
  )
  assert.equal(edit.status, 'pending')
  assert.equal(edit.version, 3)
  assert.deepEqual(second.published(), [])
  assert.throws(() => second.moderate(id, 2, 'approved'), error(409))
  assert.equal(second.queue().length, 1)
  second.moderate(id, 3, 'approved')
  assert.equal(store.published()[0].body, 'Updated memory')
  assert.equal(store.published()[0].byline, 'J.')
  assert.equal(store.published()[0].when, 'In my teens')
  second.moderate(id, 4, 'declined')
  assert.deepEqual(store.published(), [])
  const history = inspect.prepare('SELECT status FROM submission_versions ORDER BY version').all()
  assert.deepEqual(
    history.map((r) => r.status),
    ['pending', 'approved', 'pending', 'approved', 'declined'],
  )
})

test('only the owner can edit or withdraw, and withdrawal clears every submission version', (t) => {
  const { store, second, inspect } = fixture(t)
  const { id } = store.submit(memory, 'author')
  store.moderate(id, 1, 'approved')
  assert.throws(() => second.edit(id, 2, memory, 'stranger'), error(404))
  assert.throws(() => second.edit(id, 1, memory, 'stranger'), error(404))
  assert.throws(() => second.withdraw(id, 'stranger'), error(404))
  assert.equal(store.published().length, 1)
  second.withdraw(id, 'author')
  assert.deepEqual(store.mine('author'), [])
  assert.deepEqual(store.queue(), [])
  assert.deepEqual(store.published(), [])
  assert.deepEqual(inspect.prepare('SELECT * FROM submission_versions').all(), [])
  assert.deepEqual(inspect.prepare('SELECT * FROM submissions').all(), [])
  assert.throws(() => store.moderate(id, 2, 'approved'), error(404))
})

test('validation requires consent, enforces field limits and rejects tampered payloads', (t) => {
  const { store } = fixture(t)
  for (const patch of [
    { consent: false },
    { consent: 'true' },
    { placeId: '' },
    { kind: 'other' },
    { status: 'approved' },
    { body: '    short    ' },
    { body: 'a'.repeat(3001) },
    { body: null },
    { when: 'a'.repeat(61) },
    { byline: 'a'.repeat(61) },
    { source: 'https://example.org/source' },
    { kind: 'correction', source: 'http://example.org/' },
    { kind: 'correction', source: 'https://user:pass@example.org/' },
  ]) {
    assert.throws(() => store.submit({ ...memory, ...patch } as Draft, 'writer'), error(400))
  }
  assert.throws(() => store.submit(memory, ''), error(401))
  assert.deepEqual(store.queue(), [])
  const { id } = store.submit({ ...memory, body: 't'.repeat(3000), when: 't'.repeat(60) }, 'writer')
  assert.throws(() => store.moderate(id, 1, 'other' as 'approved'), error(400))
  assert.throws(() => store.moderate(id, 0, 'approved'), error(400))
  assert.equal(store.mine('writer')[0].version, 1)
})

test('reviewed key dates retain an immutable evidence chain per event and place', (t) => {
  const { store, second, inspect } = fixture(t)
  const first = store.revise(revision)
  assert.throws(() => second.revise(revision), error(409))
  assert.throws(
    () => second.revise({ ...revision, eventId: 'other', previousId: first.id }),
    error(409),
  )
  const next = second.revise({
    ...revision,
    previousId: first.id,
    date: '1910–12',
    reason: 'More evidence.',
  })
  assert.throws(() => store.revise({ ...revision, previousId: first.id }), error(409))
  store.revise({ ...revision, placeId: 'different-place' })
  assert.equal(store.revisions().length, 3)
  assert.deepEqual(
    store.revisions(revision.placeId).map((r) => r.id),
    [next.id, first.id],
  )
  assert.equal(second.revisions(revision.placeId)[1].date, 'circa 1910')
  assert.equal(
    inspect.prepare('SELECT previousId FROM event_revisions WHERE id=?').get(next.id)?.previousId,
    first.id,
  )
  assert.throws(
    () => inspect.exec("UPDATE event_revisions SET date='1928'"),
    /Append a new revision/,
  )
  assert.throws(() => inspect.exec('DELETE FROM event_revisions'), /history must be retained/)
})

test('a revision requires a dated statement, reason and secure source link', (t) => {
  const { store } = fixture(t)
  for (const patch of [
    { date: '' },
    { date: 'x'.repeat(61) },
    { text: 'x' },
    { text: 'x'.repeat(501) },
    { reason: '  ' },
    { reason: 'x'.repeat(501) },
    { source: '' },
    { source: '//example.org' },
    { source: 'javascript:void(0)' },
    { previousId: null },
  ]) {
    assert.throws(() => store.revise({ ...revision, ...patch } as RevisionDraft), error(400))
  }
  assert.deepEqual(store.revisions(), [])
})
