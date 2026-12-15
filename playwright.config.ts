import { defineConfig } from '@playwright/test'
const port = 3131
const baseURL = process.env.TEST_URL ?? 'http://127.0.0.1:' + port
export default defineConfig({
  testDir: 'tests/browser',
  workers: 1,
  timeout: 45000,
  expect: { timeout: 12000 },
  use: {
    baseURL,
    browserName: 'chromium',
    channel: process.env.CHROME_CHANNEL,
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: process.env.TEST_URL
    ? undefined
    : { command: 'npm run start -- --port ' + port, url: baseURL, timeout: 45000 },
})
