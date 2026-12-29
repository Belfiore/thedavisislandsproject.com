import type { Page } from '@playwright/test'

// What a page fetches in script, for the tests that hold the catalog and the records out of a
// page's first load (search-load.spec.ts, home-load.spec.ts).

/**
 * Refuses the router's own fetches. Next fetches ahead the page behind each link in view, with
 * that page's script, and some of those pages read the catalog for themselves (the saved places
 * behind the header's link, and the map behind the home page's "Explore the island"). That is the
 * linked page's cost, not this page's, and it would hide what is measured here.
 */
export const noPrefetch = (page: Page) =>
  page.route('**/*', (route) => (route.request().headers()['rsc'] ? route.abort() : route.fallback()))

/** Every script of the build the page fetches from now on, in order, each with its text. */
export function watchScripts(page: Page) {
  const fetched: { url: string; text: Promise<string> }[] = []
  page.on('response', (response) => {
    const url = response.url()
    if (url.includes('/_next/static/chunks/') && url.endsWith('.js'))
      fetched.push({ url, text: response.text().catch(() => '') })
  })
  return () => Promise.all(fetched.map(async ({ url, text }) => ({ url, text: await text })))
}

/** The scripts the page's own HTML names: its first load. Any other script is fetched later. */
export async function firstLoad(page: Page, path: string) {
  const html = await (await page.request.get(path)).text()
  return (url: string) => html.includes(new URL(url).pathname)
}
