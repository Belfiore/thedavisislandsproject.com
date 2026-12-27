import { test, expect } from '@playwright/test'

// The site as a host serves it: the same build, started with none of the local edition's settings.
// With TEST_URL set these read a live site instead. They only read and send nothing worth storing.
const site =
  process.env.TEST_URL ?? 'http://127.0.0.1:' + (Number(process.env.TEST_PORT ?? 3131) + 1)
const pages = [
  '/',
  '/timeline',
  '/places',
  '/places/roy-jenkins-pool',
  '/stories',
  '/stories/island',
  '/archive',
  '/about',
  '/village/records',
  '/tour',
]
const into = 'a[href^="/community"], a[href^="/admin"]'

test('a hosted site has no review desk and takes no memories', async ({ page, request }) => {
  for (const path of [
    '/admin',
    '/community',
    '/community?place=roy-jenkins-pool&kind=correction',
  ]) {
    const answer = await page.goto(site + path)
    expect(answer!.status(), path).toBe(404)
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
    await expect(page.getByLabel('Editor key')).toHaveCount(0)
    await expect(page.getByLabel('What do you remember?')).toHaveCount(0)
  }
  const endpoint = site + '/api/community'
  for (const scope of ['status', 'public', 'public&place=P001', 'mine', 'review'])
    expect((await request.get(endpoint + '?scope=' + scope)).status(), scope).toBe(404)
  // Sent as the local edition's own forms send them, from this computer and with a matching origin.
  for (const data of [
    { action: 'login', key: 'k'.repeat(40) },
    {
      action: 'submit',
      placeId: 'P001',
      kind: 'memory',
      body: 'x',
      byline: '',
      when: '',
      source: '',
      consent: true,
    },
    { action: 'moderate', id: 'x', version: 1, status: 'published' },
  ]) {
    const answer = await request.post(endpoint, { headers: { Origin: site }, data })
    expect(answer.status(), data.action).toBe(404)
    expect(answer.headers()['set-cookie'], data.action).toBeUndefined()
  }
})

test('no page of a hosted site links into the preview', async ({ page, request }) => {
  const asked: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('/api/community')) asked.push(r.url())
  })
  // Opened on this computer, a page asks once whether the preview is on and is told there is none.
  // Its links could only be drawn after that answer. A public address never asks at all.
  async function open(path: string) {
    const told = process.env.TEST_URL
      ? undefined
      : page.waitForResponse((r) => r.url().includes('/api/community?scope=status'))
    await page.goto(site + path)
    if (told) expect((await told).status(), path).toBe(404)
    await expect(page.locator('[data-nav-group="stories"]')).toBeAttached()
  }
  for (const path of pages) {
    const source = await (await request.get(site + path)).text()
    // Neither as a link nor inside the data the page carries for the browser.
    expect(source, path + ' as sent').not.toMatch(/"\/(community|admin)\b/)
    expect(source, path + ' as sent').not.toMatch(
      /share a memory|contribute a memory|suggest a correction/i,
    )
    await open(path)
    await expect(page.locator(into), path).toHaveCount(0)
    await expect(page.getByText('Share a memory'), path).toHaveCount(0)
  }
  await open('/places/roy-jenkins-pool')
  await expect(
    page.locator('footer.siteFooter').getByRole('link', { name: 'About', exact: true }),
  ).toBeVisible()
  // The logo, fifteen links in three groups and the map credit: no share link on a host.
  await expect(page.locator('footer.siteFooter a')).toHaveCount(17)
  await expect(page.getByRole('heading', { name: 'History', exact: true })).toBeVisible()
  await expect(page.getByText('Memories of this place')).toHaveCount(0)
  await expect(page.getByText('Suggest a correction')).toHaveCount(0)
  // The map panel and the Village panel draw their links in the browser, so look once they are up.
  await open('/explore?place=roy-jenkins-pool')
  await expect(page.getByRole('link', { name: /More about this place/ })).toBeVisible()
  await expect(page.locator(into)).toHaveCount(0)
  // The Village still says where a photograph is wanted, in plain words that lead nowhere.
  await open('/village?year=2018&building=522963672')
  await page.locator('summary', { hasText: 'How the map draws it in 2018' }).click()
  await expect(page.locator('span.photoWanted', { hasText: 'Photo wanted for 2018' })).toBeVisible()
  await expect(page.locator(into)).toHaveCount(0)
  // Nor do the business timeline and the list of buildings.
  await open('/village?building=bld-0005')
  await expect(page.locator('.stayEntry')).toHaveCount(15)
  await expect(page.getByText('Have an old photo of a business here?')).toBeVisible()
  await expect(page.locator('.photoNote a')).toHaveCount(0)
  await expect(page.locator(into)).toHaveCount(0)
  const robots = await (await request.get(site + '/robots.txt')).text()
  expect(robots).toContain('Sitemap:')
  expect(robots).toContain('Disallow: /admin')
  const sitemap = await (await request.get(site + '/sitemap.xml')).text()
  expect(sitemap).toContain('/places/roy-jenkins-pool')
  expect(sitemap).toContain('/timeline</loc>')
  expect(sitemap).toContain('/places/220-east')
  expect(sitemap).toContain('/stories/residents/guidelines')
  expect(sitemap).toContain('/village</loc>')
  expect(sitemap).toContain('/tour</loc>')
  expect(sitemap).not.toContain('/community')
  expect(sitemap).not.toContain('/admin')
  if (process.env.TEST_URL) expect(asked).toEqual([])
  else expect(asked.every((url) => url.endsWith('/api/community?scope=status'))).toBe(true)
})
