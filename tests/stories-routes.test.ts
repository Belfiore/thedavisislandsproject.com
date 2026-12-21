import assert from 'node:assert/strict'
import { readdirSync, statSync } from 'node:fs'
import test from 'node:test'
import { stories } from '../src/content/stories'

// /stories/<slug> is the address of every Island Story. The fixed pages beside it (island,
// residents, write, the series) must never take a story's address, and no story may take theirs.
test('no Island Story slug is the name of a fixed page under /stories', () => {
  const fixed = readdirSync('src/app/stories').filter(
    (name) => statSync('src/app/stories/' + name).isDirectory() && !name.startsWith('['),
  )
  for (const name of ['island', 'residents', 'write', 'creation-1924-1926']) assert.ok(fixed.includes(name), name)
  for (const s of stories) assert.ok(!fixed.includes(s.slug), s.slug)
})
