// The Village is a view of the one map: in-map links go to /explore?view=village, and /village is
// the Village's own address, with its own title and description.
import assert from 'node:assert/strict'
import test from 'node:test'
import config from '../next.config'
import { village, villageHref } from '../src/content/village'

test('links to the Village go to the view, on a building where one is named', () => {
  assert.equal(villageHref(), '/explore?view=village')
  assert.equal(villageHref('bld-0005'), '/explore?view=village&building=bld-0005')
  for (const b of village.buildings) assert.match(villageHref(b.id), /^\/explore\?view=village&building=[\w-]+$/)
})

test('/village is not redirected away, and /village/records keeps its page', async () => {
  const rules = (await config.redirects?.()) ?? []
  assert.ok(!rules.some((r) => r.source === '/village'), 'a redirect would hide the Village page')
  assert.ok(!rules.some((r) => r.source.startsWith('/village/')), 'a rule would take /village/records')
  // The older Resident Stories address still has its own rule.
  assert.ok(rules.some((r) => r.source === '/stories' && r.destination === '/stories/residents'))
})
