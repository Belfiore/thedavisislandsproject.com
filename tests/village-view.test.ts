// The Village is a view of the one map: its links go to /explore?view=village, and /village
// redirects there, temporarily, keeping the query it carries.
import assert from 'node:assert/strict'
import test from 'node:test'
import config from '../next.config'
import { village, villageHref } from '../src/content/village'

test('links to the Village go to the view, on a building where one is named', () => {
  assert.equal(villageHref(), '/explore?view=village')
  assert.equal(villageHref('bld-0005'), '/explore?view=village&building=bld-0005')
  for (const b of village.buildings) assert.match(villageHref(b.id), /^\/explore\?view=village&building=[\w-]+$/)
})

test('/village redirects to the view for now, and /village/records keeps its page', async () => {
  const rules = (await config.redirects?.()) ?? []
  const rule = rules.find((r) => r.source === '/village')
  assert.ok(rule, 'no redirect for /village')
  assert.equal(rule.destination, '/explore?view=village')
  assert.equal(rule.permanent, false)
  assert.ok(!rules.some((r) => r.source.startsWith('/village/')), 'a rule would take /village/records')
  // The older Resident Stories address still has its own rule.
  assert.ok(rules.some((r) => r.source === '/stories' && r.destination === '/stories/residents'))
})
