import { defineConfig } from '@playwright/test'
import { randomBytes } from 'node:crypto'
import { fixture, hosted } from './tests/browser/servers'
// TEST_PORT moves both test servers (tests/browser/servers.ts), so two checkouts can run at once.
const baseURL = process.env.TEST_URL ?? fixture.url
// The runner, the child server and workers share a fresh, disposable review store.
if (!process.env.TEST_URL && !process.env.TEST_WORKER_INDEX) {
  process.env.DIP_TEST_FOLDER = 'test-' + randomBytes(16).toString('hex')
  process.env.DIP_TEST_KEY = randomBytes(32).toString('hex')
  process.env.DIP_LOCAL_REVIEW = '1'
  // Resident Stories in its test-only fixture mode: a JSON store and photo folder under
  // .local/resident-stories/<DIP_TEST_FOLDER>, with sign-in links shown on screen instead of
  // emailed. It refuses to run on a host or beside a real Supabase project (config.ts).
  process.env.RESIDENT_STORIES_FIXTURE = '1'
  process.env.RESIDENT_STORIES_FIXTURE_ADMINS = 'editor@example.test'
}
// GitHub's machines have no graphics card, so the processor draws every map and a page can answer nothing for ten
// seconds and more while it does. There, and with SOFTWARE_GL=1, each wait and each test is allowed three times as long.
const patience = process.env.CI || process.env.SOFTWARE_GL ? 3 : 1
export default defineConfig({
  testDir: 'tests/browser',
  globalTeardown: './tests/browser/teardown.ts',
  workers: 1,
  // Shards (--shard, as CI runs the suite) divide it by test rather than by file, so a long file is
  // shared between them. A test that needs the one before it must sit in a serial describe, which
  // is never divided. With one worker the tests still run one at a time, in file order.
  fullyParallel: true,
  timeout: 45000 * patience,
  expect: { timeout: 12000 * patience },
  use: {
    baseURL,
    browserName: 'chromium',
    channel: process.env.CHROME_CHANNEL,
    // SOFTWARE_GL=1 draws WebGL on the processor, as a machine with no graphics card does (GitHub's
    // included), so its timing can be reproduced here.
    // CHROME_PATH names a browser already on the machine, where Playwright's own build is not.
    launchOptions: { executablePath: process.env.CHROME_PATH || undefined, args: ['--enable-unsafe-swiftshader', ...(process.env.SOFTWARE_GL ? ['--use-angle=swiftshader'] : [])] },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  // Two servers run the one build. The first is the local edition, with the review store and the
  // Resident Stories fixture. The second is started as a host starts it, with none of the local
  // settings, for production.spec.ts and the other hosted checks.
  //
  // Each serves its own copy of that build. Next keeps the pages it regenerates, and its data and
  // image caches, in the build folder it serves from (server/route-cache and cache/), and a server
  // reads that folder for any page it does not already hold in memory. When both served .next, the
  // hosted server answered with pages the fixture server had rendered with Resident Stories on, in
  // that run and in later ones. caches.spec.ts checks that each server now answers with its own.
  //
  // Before it starts, each server copies .next to its own folder (copy-build.mjs), named in
  // NEXT_DIST_DIR, which next.config.ts reads as distDir. A copy rather than a second build: both
  // servers run exactly what `npm run build` made, one build ID and one set of prerendered pages,
  // as two hosts would, and a run never waits for a second build. Changing how Next caches, with a
  // cache handler or no disk cache, would test servers unlike the one a host runs. Neither serves
  // .next itself, so it stays as built for the next run. Each copy is made afresh, leaves out the
  // compiler's cache, and is removed by teardown.ts.
  webServer: process.env.TEST_URL
    ? undefined
    : [
        {
          command: 'node tests/browser/copy-build.mjs && npm run start -- --port ' + fixture.port,
          env: { NEXT_DIST_DIR: fixture.build },
          url: fixture.url,
          timeout: 45000,
        },
        {
          command:
            'node tests/browser/copy-build.mjs && env -u DIP_LOCAL_REVIEW -u DIP_TEST_FOLDER -u DIP_TEST_KEY -u RESIDENT_STORIES_FIXTURE -u RESIDENT_STORIES_FIXTURE_ADMINS npm run start -- --port ' +
            hosted.port,
          env: { NEXT_DIST_DIR: hosted.build },
          url: hosted.url,
          timeout: 45000,
        },
      ],
})
