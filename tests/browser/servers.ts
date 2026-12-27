// The two servers the browser suite starts (playwright.config.ts), each serving its own copy of the
// production build from the folder named here. TEST_PORT moves both, so two checkouts on one
// computer can run the suite at once.
const port = Number(process.env.TEST_PORT ?? 3131)

/** The local edition, with the review store and the Resident Stories test fixture. */
export const fixture = { port, url: 'http://127.0.0.1:' + port, build: '.next-fixture' }

/** Started as a host starts it, with none of the local edition's settings. */
export const hosted = {
  port: port + 1,
  url: 'http://127.0.0.1:' + (port + 1),
  build: '.next-hosted',
}
