import { test, expect, type Page } from '@playwright/test'

// What prefetching downloads. Next prefetches the route behind each link in view, and for every
// picture a route's Server Components draw without loading="lazy", React writes a preload hint into
// that route's payload. A prefetch then downloads the picture on a page that never shows it: every
// page with the header's logo in view used to fetch the homepage's 590 KB illustration this way.
// These wait for one response or a fixed time, never for the network to go quiet.
const sizes = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'phone', width: 390, height: 844 },
] as const

/** Every request the page makes from now on. Outside hosts are refused so nothing waits on them. */
async function record(page: Page, origin: string) {
  const requests: { url: string; type: string; rsc: boolean }[] = []
  await page.route(
    (url) => url.origin !== origin,
    (r) => r.abort(),
  )
  page.on('request', (r) =>
    requests.push({ url: r.url(), type: r.resourceType(), rsc: r.headers()['rsc'] === '1' }),
  )
  return requests
}

/**
 * Resolves once the homepage's own page data has been prefetched in full: the response that would
 * carry a preload hint for its pictures. (Next asks for a route's tree and its page separately.)
 */
async function homepagePrefetched(page: Page) {
  const response = await page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === '/' &&
      r.request().headers()['next-router-segment-prefetch'] === '/__PAGE__',
  )
  await response.finished()
}

for (const size of sizes)
  test(`a page that prefetches the homepage downloads none of its pictures · ${size.name}`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width: size.width, height: size.height })
    const origin = new URL(baseURL!).origin
    const requests = await record(page, origin)
    // The header's logo links home, and Next prefetches a link's route once the link is in view.
    const prefetched = homepagePrefetched(page)
    await page.goto('/about')
    await prefetched
    // Long enough for a hint in that response to have started its download.
    await page.waitForTimeout(1500)
    const pictures = requests.filter((r) => r.type === 'image').map((r) => r.url)
    for (const path of [
      '/island.webp',
      '/stories/majestic/majestic.jpg',
      '/stories/airport/tarmac.jpg',
    ])
      expect(pictures, path).not.toContain(origin + path)
    // Nor any other prefetched page's pictures: every picture fetched is one /about shows.
    const shown = await page
      .locator('img')
      .evaluateAll((all) =>
        all.map((i) => (i as HTMLImageElement).currentSrc || (i as HTMLImageElement).src),
      )
    expect(pictures.filter((url) => !shown.includes(url) && url.startsWith(origin))).toEqual([])
  })

test('the homepage still preloads its own picture, at high priority', async ({
  page,
  request,
  baseURL,
}) => {
  // As sent, in the head, before any script has run.
  const html = await (await request.get('/')).text()
  const head = html.slice(0, html.indexOf('</head>'))
  const preloads = head.match(/<link [^>]*href="\/island\.webp"[^>]*>/g) ?? []
  expect(preloads).toHaveLength(1)
  expect(preloads[0]).toContain('rel="preload"')
  expect(preloads[0]).toContain('as="image"')
  expect(preloads[0]).toMatch(/fetchPriority="high"/i)
  // And it is the picture the hero shows, at both sizes.
  const origin = new URL(baseURL!).origin
  const requests = await record(page, origin)
  for (const size of sizes) {
    await page.setViewportSize({ width: size.width, height: size.height })
    await page.goto('/')
    const hero = page.locator('.cover .art > img')
    await expect(hero).toHaveAttribute('src', '/island.webp')
    await expect(hero).toHaveAttribute('fetchpriority', 'high')
    await expect
      .poll(() => hero.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
      .toBe(true)
  }
  expect(requests.some((r) => r.url === origin + '/island.webp')).toBe(true)
})

for (const size of sizes)
  test(`the footer's links prefetch nothing · ${size.name}`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width: size.width, height: size.height })
    const requests = await record(page, new URL(baseURL!).origin)
    const prefetched = homepagePrefetched(page)
    // A missing page is short: at its foot the whole footer is in view.
    expect((await page.goto('/no-such-page'))!.status()).toBe(404)
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    // The pages only the footer links to from here. /village is a view of the map, so its link
    // would fetch Explore's page as well.
    const footerOnly = [
      '/explore',
      '/village',
      '/stories',
      '/stories/island',
      '/stories/residents',
      '/about/branding',
      '/sources',
    ]
    const footer = page.getByRole('navigation', { name: 'Footer' })
    for (const path of footerOnly)
      await expect(footer.locator(`a[href="${path}"]`)).toBeInViewport()
    // The homepage, behind the logo, is prefetched by then: links in view have had their turn.
    await prefetched
    await page.waitForTimeout(1500)
    const routes = requests.filter((r) => r.rsc).map((r) => new URL(r.url).pathname)
    expect(routes).toContain('/')
    for (const path of footerOnly) expect(routes, path).not.toContain(path)
    expect(
      requests.filter((r) => r.url.includes('/chunks/app/explore/')).map((r) => r.url),
    ).toEqual([])
  })
