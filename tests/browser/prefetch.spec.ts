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

// The header's Explore and Stories are buttons that open a list. Until scripts run, each is a link
// to its group's first address (site-nav.tsx), and once they run that link lasts one render. Next
// watched it as it watches any link. Where the browser drew a frame and reported it in view before
// it became a button, Next began to prefetch Explore's page, from any page at a desk's width, for
// a link that was already gone. Measured on the build before that link stopped prefetching: 1 load
// in 50 at the machine's own speed and 186 in 190 with its processor slowed 1.5 to 40 times, which
// is how the footer's test above came to fail now and then.

/**
 * Every link the page hands to an IntersectionObserver, which is how Next watches a link it may
 * prefetch. Each is kept as its class and its address at the time, since a stand-in is soon gone.
 */
async function watched(page: Page) {
  await page.addInitScript(() => {
    const links: string[] = []
    Object.assign(window, { watchedLinks: links })
    const observe = IntersectionObserver.prototype.observe
    IntersectionObserver.prototype.observe = function (target) {
      if (target instanceof HTMLAnchorElement)
        links.push(`${target.className} ${target.getAttribute('href')}`)
      observe.call(this, target)
    }
  })
  return () => page.evaluate(() => (window as unknown as { watchedLinks: string[] }).watchedLinks)
}

for (const size of sizes)
  test(`on a slow machine a closed menu prefetches nothing, and an open one its links · ${size.name}`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width: size.width, height: size.height })
    const requests = await record(page, new URL(baseURL!).origin)
    const links = await watched(page)
    // A processor four times slower, through Chrome's own protocol. Before the change /explore
    // was then asked for in every one of 30 loads at a desk's width.
    const processor = await page.context().newCDPSession(page)
    await processor.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    const prefetched = homepagePrefetched(page)
    expect((await page.goto('/no-such-page'))!.status()).toBe(404)
    // The buttons show that the first effects have run, so the stand-ins have come and gone.
    await expect(page.locator('header button.navGroupButton')).toHaveCount(2)
    // The homepage, behind the logo, is prefetched by then: links in view have had their turn.
    await prefetched
    await page.waitForTimeout(1500)
    // The pages only the two menus link to from here, and the footer, which prefetches nothing.
    const explore = ['/explore', '/village', '/tour']
    const stories = ['/stories', '/stories/island', '/stories/residents']
    const routes = () => requests.filter((r) => r.rsc).map((r) => new URL(r.url).pathname)
    expect(routes()).toContain('/')
    for (const path of [...explore, ...stories]) expect(routes(), path).not.toContain(path)
    expect(
      requests.filter((r) => r.url.includes('/chunks/app/explore/')).map((r) => r.url),
    ).toEqual([])
    // And at any speed and any width: the stand-in is never handed to Next to be watched. The
    // logo is, which shows that this still sees what Next watches.
    const handed = await links()
    expect(handed).toContain('brand /')
    expect(handed.filter((link) => link.startsWith('navGroupButton '))).toEqual([])

    // An open menu shows its links, and they are fetched ahead as any link in view is.
    await processor.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    const nav = page.getByRole('navigation', { name: 'Main' })
    if (size.name === 'phone') {
      // The phone menu lists both groups' links under their labels.
      await page.getByRole('button', { name: 'Open navigation' }).click()
      for (const path of [...explore, ...stories]) await expect.poll(routes, path).toContain(path)
    } else {
      await nav.getByRole('button', { name: 'Explore' }).click()
      for (const path of explore) await expect.poll(routes, path).toContain(path)
      await nav.getByRole('button', { name: 'Stories' }).click()
      for (const path of stories) await expect.poll(routes, path).toContain(path)
    }
  })
