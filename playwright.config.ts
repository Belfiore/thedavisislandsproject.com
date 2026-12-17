import { defineConfig } from '@playwright/test'
import { randomBytes } from 'node:crypto'
const port = 3131
const baseURL = process.env.TEST_URL ?? 'http://127.0.0.1:' + port
// The runner, the child server and workers share a fresh, disposable review store.
if (!process.env.TEST_URL && !process.env.TEST_WORKER_INDEX) {
  process.env.DIP_TEST_FOLDER = 'test-' + randomBytes(16).toString('hex')
  process.env.DIP_TEST_KEY = randomBytes(32).toString('hex')
  process.env.DIP_LOCAL_REVIEW = '1'
}
export default defineConfig({
  testDir: 'tests/browser',
  globalTeardown: './tests/browser/teardown.ts',
  workers: 1,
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
  webServer: process.env.TEST_URL
    ? undefined
    : { command: 'npm run start -- --port ' + port, url: baseURL, timeout: 45000 },
})
