import { defineConfig } from '@playwright/test'
import { randomBytes } from 'node:crypto'
// TEST_PORT moves both test servers, so two checkouts on one computer can run the suite at once.
const port = Number(process.env.TEST_PORT ?? 3131)
const baseURL = process.env.TEST_URL ?? 'http://127.0.0.1:' + port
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
export default defineConfig({
  testDir: 'tests/browser',
  globalTeardown: './tests/browser/teardown.ts',
  workers: 1,
  // Shards (--shard, as CI runs the suite) divide it by test rather than by file, so a long file is
  // shared between them. A test that needs the one before it must sit in a serial describe, which
  // is never divided. With one worker the tests still run one at a time, in file order.
  fullyParallel: true,
  timeout: 45000,
  expect: { timeout: 12000 },
  use: {
    baseURL,
    browserName: 'chromium',
    channel: process.env.CHROME_CHANNEL,
    // SOFTWARE_GL=1 draws WebGL on the processor, as a machine with no graphics card does (GitHub's
    // included), so its timing can be reproduced here.
    launchOptions: { args: ['--enable-unsafe-swiftshader', ...(process.env.SOFTWARE_GL ? ['--use-angle=swiftshader'] : [])] },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  // Two servers run the one build. The first is the local edition, with the review store. The
  // second is started as a host starts it, with none of the local settings, for production.spec.ts.
  webServer: process.env.TEST_URL
    ? undefined
    : [
        {
          // Each server gets its own copy of the build before either answers. The fixture
          // server regenerates the homepage, and a later run must still copy the build itself.
          command:
            'rm -rf .next-fixture .next-hosted && cp -a .next .next-fixture && cp -a .next .next-hosted && NEXT_DIST_DIR=.next-fixture npm run start -- --port ' +
            port,
          url: baseURL,
          timeout: 45000,
        },
        {
          command:
            'for i in $(seq 1 100); do [ -f .next-hosted/BUILD_ID ] && break; sleep 0.2; done && env -u DIP_LOCAL_REVIEW -u DIP_TEST_FOLDER -u DIP_TEST_KEY -u RESIDENT_STORIES_FIXTURE -u RESIDENT_STORIES_FIXTURE_ADMINS NEXT_DIST_DIR=.next-hosted npm run start -- --port ' +
            (port + 1),
          url: 'http://127.0.0.1:' + (port + 1),
          timeout: 45000,
        },
      ],
})
