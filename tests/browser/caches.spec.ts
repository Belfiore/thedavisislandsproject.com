import { test, expect, type APIRequestContext } from '@playwright/test'
import { readdirSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fixture, hosted } from './servers'

// The two test servers run one build, each from its own copy of it (playwright.config.ts). Next
// keeps the pages it regenerates in the build folder it serves from, and reads that folder for any
// page it does not already hold in memory. When both served .next, the hosted server answered with
// pages the fixture server had rendered with Resident Stories on. /stories names the state it was
// rendered in: data-residents="off" without the service; none, recent or featured with it.
const on = /^(none|recent|featured)$/

/** The Resident Stories state a copy of /stories was rendered in. */
const state = (html: string) => /data-residents="([a-z]+)"/.exec(html)?.[1]

/** The state of /stories as a server answers it now. */
const answer = async (request: APIRequestContext, server: string) =>
  state(await (await request.get(server + '/stories')).text())

/** The state of every copy of /stories a server keeps in its build folder, wherever Next files it. */
function kept(build: string) {
  const server = join(__dirname, '..', '..', build, 'server')
  return readdirSync(server, { recursive: true, encoding: 'utf8' })
    .filter((path) => basename(path) === 'stories.html')
    .map((path) => state(readFileSync(join(server, path), 'utf8')))
}

test('each test server serves its own copy of a regenerated page', async ({ request }) => {
  test.skip(!!process.env.TEST_URL, 'Reads the two local test servers and their build folders.')
  // The refresh expires the fixture's Resident Stories data, so its next /stories is rendered
  // again, with the service on, and kept in its folder.
  const refresh = await request.post(
    fixture.url + '/api/resident-stories/fixture-storage?refresh=1',
  )
  expect(refresh.status()).toBe(204)
  let regenerated: string | undefined
  await expect.poll(async () => (regenerated = await answer(request, fixture.url))).toMatch(on)
  await expect.poll(() => kept(fixture.build)).toContain(regenerated)
  // Asked for the same page now, the hosted server answers with its own: the service is off.
  expect(await answer(request, hosted.url)).toBe('off')
  // A server keeps a page in memory once it has served it. Had an earlier file asked the hosted
  // server for /stories, the answer above would be its own even from a shared folder, so its
  // folder is read as well: every copy of /stories there was rendered with the service off.
  expect([...new Set(kept(hosted.build))]).toEqual(['off'])
})
