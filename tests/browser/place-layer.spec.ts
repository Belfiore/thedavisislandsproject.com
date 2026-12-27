import { test, expect, type Page } from '@playwright/test'

// Every place of the neighbourhood directory on /explore: one list with the categories and search of
// /places, and a small dot for each place research gives a point, shown once the map is close.
const archives = /digitalcollections\.hcplc\.org|wikimedia\.org|digitalcommons\.usf\.edu/
const offline = (page: Page) => page.route(archives, (route) => route.abort())
// Close over East Davis Boulevard: metres east and south of the scene's origin, zoom, bearing, tilt.
const close = 'cam=470,-480,6,0,35'
const dot = (page: Page, name: string) => page.locator(`[data-place-dot][aria-label^="${name},"]`)
// The scene is running once a landmark pin stands in the view.
const ready = (page: Page) =>
  expect(page.locator('[data-lm-pin]:visible, .pinCluster').first()).toBeVisible()

test('the list on the map gives every place, with the categories and search of /places', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore')
  await ready(page)
  const list = page.locator('.lmDirectory.panel-variant')
  await expect(list.locator('.lmCount')).toHaveText('24 landmarks · 4 events · 92 more places')
  await expect(list.locator('[data-landmark-row]')).toHaveCount(24)
  await expect(list.locator('[data-event-row]')).toHaveCount(4)
  await expect(list.locator('[data-places="on"] [data-more-row]')).toHaveCount(54)
  await expect(list.getByRole('heading', { name: 'On the map today · 54' })).toBeVisible()
  await expect(list.getByRole('heading', { name: 'Not on the map today · 21' })).toBeVisible()
  // The places research gives no point are listed apart, each a link to its own page.
  const unplaced = list.locator('.lmUnplaced')
  await expect(unplaced.locator('summary')).toContainText('No sourced position · 17')
  await unplaced.locator('summary').click()
  await expect(unplaced.locator('a[data-more-row]')).toHaveCount(17)
  expect(await unplaced.locator('a[data-more-row]').first().getAttribute('href')).toMatch(/^\/places\/[a-z0-9-]+$/)
  // The categories are those of /places, and a landmark answers the ones its records give it.
  await list.getByRole('button', { name: 'Schools', exact: true }).click()
  await expect(list.locator('[data-landmark-row]')).toHaveCount(1)
  await expect(list.locator('[data-landmark-row="dp-davis-administration-building"]')).toBeVisible()
  await expect(list.locator('[data-more-row]')).toHaveCount(4)
  await expect(list.locator('[data-event-row]')).toHaveCount(0)
  await expect(list.locator('.lmCount')).toHaveText('5 of 120 places')
  await expect(page.locator('.mapLayers [data-layer="places"] .layerBadge')).toContainText('Filtered')
  await list.getByRole('button', { name: 'All', exact: true }).click()
  // A search finds every kind, and the place it finds shows on the map at any distance.
  await list.getByRole('searchbox', { name: 'Search every place and event' }).fill('kornell')
  await expect(list.locator('[data-more-row]')).toHaveCount(1)
  await expect(list.locator('[data-landmark-row]')).toHaveCount(0)
  await expect(dot(page, 'Kornell Apartments')).toBeVisible()
  await expect(page.locator('[data-place-dot]:visible')).toHaveCount(1)
})

test('the dots show once the map is close; one pointed at or open shows at any distance', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore')
  await ready(page)
  // The island-wide view stays clear of them.
  expect(await page.locator('[data-place-dot]').count()).toBeGreaterThan(20)
  await expect(page.locator('[data-place-dot]:visible')).toHaveCount(0)
  // Pointing at a row shows its dot, and its name beside it.
  const row = page.locator('.lmDirectory.panel-variant [data-more-row="kornell-apartments"]')
  await row.hover()
  await expect(dot(page, 'Kornell Apartments')).toBeVisible()
  await expect(dot(page, 'Kornell Apartments').locator('.placeDotLabel')).toBeVisible()
  await page.mouse.move(700, 450)
  await expect(dot(page, 'Kornell Apartments')).toBeHidden()
  // Close in, the places of the boulevard show, and a point several share carries their number.
  await page.goto('/explore?' + close)
  await ready(page)
  expect(await page.locator('[data-place-dot]:visible').count()).toBeGreaterThan(5)
  await expect(page.locator('[data-place-dot][data-count="8"]')).toBeVisible()
  await expect(page.locator('[data-place-dot][data-count="8"] i')).toHaveText('8')
  // No dot sits under a landmark's pin: each keeps its own target.
  // All of them read at one moment. The map goes on drawing what moves, on any machine, and where it is drawn on
  // the processor a box asked for by itself waits for a frame: forty of them were most of a minute.
  const shown = (selector: string) =>
    page.evaluate(
      (selector) =>
        [...document.querySelectorAll<HTMLElement>(selector)]
          .filter((el) => el.checkVisibility({ visibilityProperty: true }))
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.width > 0 && r.height > 0)
          .map((r) => ({ x: r.x, y: r.y, width: r.width, height: r.height })),
      selector,
    )
  const pins = await shown('[data-lm-pin]')
  const dots = await shown('[data-place-dot]')
  expect(dots.length).toBeGreaterThan(5)
  for (const b of dots) {
    const [x, y] = [b.x + b.width / 2, b.y + b.height / 2]
    for (const p of pins) expect(Math.hypot(x - (p.x + p.width / 2), y - (p.y + p.height / 2))).toBeGreaterThan(12)
  }
})

test('a dot opens its place; a point several share lists them', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?' + close)
  await ready(page)
  const list = page.locator('.lmDirectory.panel-variant')
  await page.locator('[data-place-dot][data-count="8"]').click()
  // The dot counts the places on the map of the year; the list adds those recorded there in other years.
  await expect(list.locator('.lmSpot')).toContainText('8 places at this point on the map today, and 4 more recorded there.')
  await expect(list.locator('[data-places="on"] [data-more-row]')).toHaveCount(8)
  await expect(list.locator('[data-places="off"] [data-more-row]')).toHaveCount(4)
  // The point narrows the list, not the map: the landmarks and the other dots stay.
  await expect(page.locator('[data-lm-pin="the-village-east-davis-blvd"]')).toHaveAttribute('data-match', '1')
  expect(await page.locator('[data-place-dot]:visible').count()).toBeGreaterThan(5)
  await expect(page.locator('.mapLayers .layerBadge')).toHaveCount(0)
  await expect(list.locator('[data-landmark-row]')).toHaveCount(0)
  await expect(list.locator('[data-event-row]')).toHaveCount(0)
  await list.getByRole('button', { name: 'Show every place' }).click()
  await expect(list.locator('[data-landmark-row]')).toHaveCount(24)
  // One place alone opens at once, and its dot stays marked while it is open.
  const kiki = dot(page, 'Kiki’s Treats').or(dot(page, "Kiki's Treats"))
  await kiki.click()
  await expect(page).toHaveURL(/place=kiki-s-treats/)
  await expect(page.getByRole('heading', { name: "Kiki's Treats" })).toBeVisible()
  await expect(kiki).toHaveClass(/active/)
})

test('the More places switch hides the dots, keeps the list, and is kept in the address', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?' + close)
  await ready(page)
  const layer = page.locator('.mapLayers [data-layer="places"]')
  // The site's own places keep their labels, so the dots are the other 51 standing today.
  await expect(layer).toContainText('51 today at 35 points, shown once you zoom in')
  await layer.getByRole('switch').uncheck()
  await expect(page).toHaveURL(/places=0/)
  await expect(page.locator('[data-place-dot]')).toHaveCount(0)
  const list = page.locator('.lmDirectory.panel-variant')
  await expect(list.locator('.lmHidden')).toContainText('Place dots are off on the map.')
  await expect(list.locator('[data-more-row]').first()).toBeVisible()
  // Opening a landmark keeps the switch.
  await list.locator('[data-landmark-row="davis-islands-coliseum"]').click()
  await expect(page).toHaveURL(/landmark=davis-islands-coliseum/)
  await expect(page).toHaveURL(/places=0/)
  await page.goBack()
  await list.getByRole('button', { name: 'Show them' }).click()
  await expect(page).not.toHaveURL(/places=0/)
  await expect(page.locator('[data-place-dot]').first()).toBeAttached()
})

test('in an earlier year the list says which places stood, and each opens in a year it did', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?year=1950')
  await ready(page)
  const list = page.locator('.lmDirectory.panel-variant')
  await expect(list.locator('[data-places="on"] [data-more-row="kornell-apartments"]')).toBeVisible()
  await expect(list.locator('[data-places="on"] [data-more-row="biscayne-hotel"]')).toBeVisible()
  await expect(list.locator('[data-places="off"] [data-more-row="fit-bowl-co"]')).toContainText('From 2017')
  await expect(list.locator('.lmCount')).toContainText('on the map in 1950')
  // A place standing in the year opens in it.
  await list.locator('[data-more-row="biscayne-hotel"]').click()
  await expect(page).toHaveURL(/year=1950/)
  await expect(page).toHaveURL(/place=biscayne-hotel/)
  await expect(page.getByRole('heading', { name: /^Biscayne Hotel/ })).toBeVisible()
  // A lost place's link in its own years opens its record, as the /places links do.
  await page.goto('/explore?place=cadillac-apartments&year=1950')
  await expect(page.getByRole('heading', { name: /^Cadillac Apartments/ })).toBeVisible()
  // One not yet there opens in the last mapped year it stood.
  await page.goto('/explore?year=1950')
  await ready(page)
  await list.locator('[data-more-row="berkeley-preparatory-school-davis-islands-campus"]').click()
  await expect(page).toHaveURL(/year=1969/)
  await expect(page.getByRole('heading', { name: /^Berkeley Preparatory School/ })).toBeVisible()
})

test('on a phone a shared point, alone or in a cluster, lists its places in the Places sheet', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/explore?' + close)
  await ready(page)
  const many = page.locator('[data-place-dot][data-count="8"]')
  // Pins that crowd become one numbered cluster: then the point is a row of the cluster's own list.
  const name = (await many.getAttribute('aria-label'))!.split(',')[0].split('.')[0].trim()
  await expect(async () => {
    if (await many.isVisible()) return many.click({ timeout: 1000 })
    const [x, y] = await many.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return [r.x + r.width / 2, r.y + r.height / 2]
    })
    const near = await page.locator('.pinCluster').evaluateAll((all, [x, y]) => {
      const far = all.map((el) => {
        const r = el.getBoundingClientRect()
        return Math.hypot(r.x + r.width / 2 - x, r.y + r.height / 2 - y)
      })
      return far.indexOf(Math.min(...far))
    }, [x, y])
    await page.locator('.pinCluster').nth(near).click({ timeout: 1000 })
    await page.getByRole('dialog', { name: 'Nearby pins' }).getByRole('button', { name, exact: true }).click({ timeout: 1000 })
  }).toPass({ timeout: 10000 })
  const directory = page.locator('.lmDirectory.panel-variant')
  await expect(directory.locator('.lmSpot')).toContainText('8 places at this point on the map today')
  await expect(directory.locator('[data-places="on"] [data-more-row]')).toHaveCount(8)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toEqual(390)
})

test('on a phone a place’s dot is drawn in the middle of what is pressed, over its recorded point', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/explore?' + close)
  await ready(page)
  await expect(page.locator('[data-place-dot]:visible').first()).toBeVisible()
  const off = await page.locator('[data-place-dot]:visible').evaluateAll((all) =>
    all.map((el) => {
      const [button, dot] = [el, el.querySelector('i')!].map((e) => e.getBoundingClientRect())
      return Math.hypot(dot.x + dot.width / 2 - button.x - button.width / 2, dot.y + dot.height / 2 - button.y - button.height / 2)
    }),
  )
  expect(Math.max(...off)).toBeLessThan(1)
})

test('on a phone a landmark opens from the list of its cluster', async ({ page }) => {
  await offline(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/explore?life=0&at=2026-12-22T16:40')
  await expect(page.locator('.pinCluster').first()).toBeVisible()
  const count = Number(await page.locator('.pinCluster').first().textContent())
  await page.locator('.pinCluster').first().click()
  const nearby = page.getByRole('dialog', { name: 'Nearby pins' })
  await expect(nearby.locator('li')).toHaveCount(count)
  const row = nearby.locator('li button').first()
  const name = (await row.textContent())!.trim()
  await row.click()
  await expect(nearby).toHaveCount(0)
  await expect(page.locator('.legend').getByRole('heading', { level: 2 }).first()).toHaveText(name)
})
