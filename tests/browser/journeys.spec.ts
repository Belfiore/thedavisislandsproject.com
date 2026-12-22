import { test, expect } from '@playwright/test'
test('find a known address, restore a historical link and inspect the place record', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  const lookup = page.getByRole('searchbox')
  await lookup.fill('No such place')
  await expect(page.getByText(/No matches/)).toBeVisible()
  await lookup.fill('238 East Davis')
  await page
    .getByRole('dialog')
    .getByRole('link', { name: /Bay Isle Commercial Building/ })
    .click()
  await expect(page.getByRole('heading', { name: 'Bay Isle Commercial Building' })).toBeVisible()
  await page.getByRole('button', { name: '1952', exact: true }).click()
  await expect(page).toHaveURL(/year=1952/)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Bay Isle Commercial Building' })).toBeVisible()
  await page.getByRole('link', { name: 'Full place record' }).click()
  await expect(page.getByText(/Martin L. Hampton/)).toBeVisible()
  await page.getByRole('link', { name: /The storefronts of East Davis/ }).click()
  await page.getByRole('link', { name: /Open 1952/ }).click()
  await expect(page.getByRole('button', { name: '1952', exact: true })).toHaveAttribute('aria-pressed', 'true')
})
test('orbit, zoom and select from the live WebGL scene', async ({ page }) => {
  await page.goto('/explore')
  const stage = page.locator('canvas')
  // The airport is a landmark now: its pin opens the landmark's story rather than the place panel.
  const airport = page.locator('[data-lm-pin="peter-o-knight-airport"]')
  await expect(airport).toBeVisible()
  const before = await airport.boundingBox()
  await page.getByRole('button', { name: 'Rotate right' }).click()
  await expect
    .poll(async () => Math.abs((await airport.boundingBox())!.x - before!.x))
    .toBeGreaterThan(12)
  await page.getByRole('button', { name: 'Reset view' }).click()
  await airport.click()
  await expect(page.getByRole('heading', { name: /Knight Airport/ })).toBeVisible()
  await expect(page).toHaveURL(/landmark=peter-o-knight-airport/)
  await page.getByRole('button', { name: 'Close landmark story' }).click()
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(stage).toBeVisible()
  await page.goto('/village')
  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible()
  const box = (await stage.boundingBox())!
  const chosen = page.getByText(/Mapped footprint|Measured building|Surveyed outline|Village building/)
  // Sample a short transect across the mapped Village blocks.
  for (const [x, y] of [
    [0.61, 0.62],
    [0.67, 0.48],
    [0.72, 0.57],
    [0.58, 0.67],
    [0.43, 0.63],
    [0.3, 0.53],
    [0.75, 0.46],
    [0.38, 0.51],
  ]) {
    await stage.click({ position: { x: x * box.width, y: y * box.height } })
    // The record opens a moment after the click, and its panel narrows the map, so the next
    // point of the transect is tried only once this one is known to have chosen nothing.
    const opened = await chosen.waitFor({ timeout: 1500 }).then(
      () => true,
      () => false,
    )
    if (opened) break
  }
  await expect(chosen).toBeVisible()
  await expect(page).toHaveURL(/building=/)
})
test('Village distinguishes historical addresses and dated sightings', async ({ page }) => {
  await page.goto('/village')
  const legend = page.locator('.legend')
  await expect(legend.getByText(/A sighting does not establish continuous operation/)).toBeVisible()
  const dock = page.locator('.timeDock')
  await dock.getByRole('button', { name: 'Past' }).click()
  await expect(legend.getByText('Davis Island Super Market').first()).toBeVisible()
  await expect(legend.getByText(/February 28, 1952/).first()).toBeVisible()
  await legend.getByLabel('Observation year').selectOption('1927')
  await expect(legend.getByRole('heading', { name: 'Davis Islands Garage' })).toBeVisible()
  // The businesses on record in 1927. A building's own title, such as Davis Islands Pharmacy, stays on its row.
  const snapshot = legend.locator('.villageSnapshot')
  await expect(snapshot.getByText('Davis Island Super Market')).toHaveCount(0)
  await expect(snapshot.getByText('Davis Islands Pharmacy')).toHaveCount(0)
  await expect(legend.locator('.rowNow', { hasText: 'Davis Islands Pharmacy' })).toHaveCount(0)
  await dock.getByRole('button', { name: 'Present' }).click()
  await page.goBack()
  await expect(dock.getByRole('button', { name: 'Past' })).toHaveAttribute('aria-pressed', 'true')
})
test('failed dataset leaves an accessible directory', async ({ page }) => {
  await page.route('**/atlas.json', (r) => r.abort())
  await page.goto('/explore')
  await page.getByRole('link', { name: 'Browse the directory' }).click()
  await page.getByRole('searchbox').fill('pool')
  await page.locator('[data-place-row="roy-jenkins-pool"]').getByRole('link', { name: /^Roy Jenkins Pool(?! on the 3D map)/ }).click()
  await expect(page.getByRole('heading', { name: 'Research record' })).toBeVisible()
})
test('mobile navigation and reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: /^The 3D map/ }).click()
  // The pins crowd at the island's full extent on a phone, so the folded directory finds the pool.
  const directory = page.locator('.lmDirectory.floating')
  await directory.getByRole('button', { name: '120 places' }).click()
  await directory.getByRole('searchbox', { name: 'Search every place and event' }).fill('pool')
  // The search also finds the swim school at the pool, listed under More places.
  await expect(directory.locator('[data-more-row]')).toHaveCount(1)
  await directory.locator('[data-landmark-row="roy-jenkins-pool"]').click()
  await expect(page.getByRole('heading', { name: /Roy Jenkins Pool/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Today', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toEqual(390)
})

test('changing periods replaces modern details with the historical evidence and its accuracy', async ({
  page,
}) => {
  await page.goto('/explore?place=roy-jenkins-pool&year=2026')
  await expect(page.getByText(/Architecture and deck details are illustrative/)).toBeVisible()
  await page.getByRole('button', { name: '1927', exact: true }).click()
  await expect(page.locator('.panel')).toHaveCount(0)
  // The map note says what the land is and how accurate it is; the year panel says how it is drawn.
  const key = page.locator('.landNote')
  await expect(key).toContainText('1927')
  await expect(key).toContainText('Being dredged and filled')
  await expect(key).toContainText('1927 plan')
  const year = page.locator('.yearPanel')
  await page.getByRole('tab', { name: 'About 1927' }).click()
  await year.getByText('How this year is drawn').click()
  await expect(year).toContainText('11.5 m RMS')
  await expect(year).toContainText('A plan is not proof')
  await expect(year.locator('[data-source-id="src-0023"]').first()).toHaveAttribute('href', /^https:/)
  await page.getByRole('button', { name: '1879', exact: true }).click()
  await expect(key).toContainText('±40 m')
  await expect(page.getByRole('heading', { name: 'Depot Key' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Grassy Island' })).toBeVisible()
  await page.getByRole('button', { name: '1921', exact: true }).click()
  await expect(key).toContainText('±50 m')
  await expect(page.locator('.periodRecord')).toContainText('unnamed on the map')
})
test('hotel accounts, the conflicting caption and dates stay readable without a map', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/stories/two-hotel-sites')
  const note = page.locator('.passage').nth(1)
  await note.locator('summary').click()
  const comparison = note.locator('[data-conflict-id="cfl-0011"]')
  await expect(comparison).toBeVisible()
  await expect(comparison).toContainText('bld-0007')
  await expect(comparison).toContainText('bld-0014')
  await expect(comparison).toContainText('National Register · 1989')
  await expect(comparison).toContainText('July 7, 1928')
  await expect(comparison).toContainText('July 10, 1928')
  await expect(comparison.locator('[data-claim-id="clm-0074"] .evidenceLabel')).toHaveText(
    'Unverified',
  )
  await page.getByRole('link', { name: 'Browse dated business records' }).click()
  await expect(page.locator('article.businessRecord')).toHaveCount(5)
  await expect(page.locator('.unitRow')).toHaveCount(2)
  await expect(page.locator('#occ-0002')).toContainText('Date unknown')
  await expect(page.locator('#occ-0004')).toContainText('115 Davis Boulevard')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('business search goes to the matching occupancy, including businesses without map pins', async ({
  page,
}) => {
  await page.goto('/village')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('searchbox').fill('Stone & Webster')
  // The island timeline's Stone & Webster card is found too: the business is the Village records link.
  await expect(
    dialog.getByRole('link', { name: /Stone & Webster/ }).and(dialog.locator('a[href^="/village/records"]')),
  ).toContainText('Unverified')
  await dialog.getByRole('searchbox').fill('Palmerin')
  await dialog.getByRole('link', { name: /Palmerin Hotel/ }).click()
  await expect(page).toHaveURL(/village\/records#occ-0003$/)
  await expect(page.locator('#occ-0003')).toBeInViewport()
  await expect(page.locator('#occ-0003 [data-claim-id="clm-0103"]')).toContainText(
    'September 22, 1936',
  )
})

test('open a waterfront landmark from the directory, read its record, and follow it through the years', async ({ page }) => {
  await page.goto('/explore')
  // Pins appear once the scene is running, and the page with it.
  await expect(page.locator('[data-lm-pin="tampa-general-hospital"]')).toBeVisible()
  const directory = page.locator('.lmDirectory.panel-variant')
  await expect(directory.locator('[data-landmark-row]')).toHaveCount(24)
  await directory.getByRole('button', { name: /Tampa General Hospital/ }).click()
  await expect(page).toHaveURL(/\/explore\?landmark=tampa-general-hospital$/)
  const drawer = page.locator('[data-landmark-drawer="tampa-general-hospital"]')
  await expect(drawer.getByRole('heading', { name: 'Tampa General Hospital', level: 2 })).toBeVisible()
  // The story takes the directory's place, and the landmark's pin is marked.
  await expect(directory).toHaveCount(0)
  await expect(page.locator('[data-lm-pin="tampa-general-hospital"]')).toHaveAttribute('data-active', '1')
  // The lidar record of PR #29 stays with the landmark.
  await expect(drawer).toContainText('Two on the Bayshore Pavilion roof, added 2024')
  await expect(drawer).toContainText('topped out April 2026, opening planned for 2028')
  // Ten credited photographs, oldest first, each from its repository's own address and none copied here.
  await expect(drawer.locator('[data-photo-count]')).toHaveAttribute('data-photo-count', '10')
  await expect(drawer.locator('.pcCredit')).toContainText('Wikimedia Commons (CC BY-SA 4.0)')
  for (const href of await drawer.locator('.pcCredit a').evaluateAll((links) => links.map((a) => (a as HTMLAnchorElement).href)))
    expect(href).toMatch(/^https:\/\/(digitalcollections\.hcplc\.org|commons\.wikimedia\.org|digitalcommons\.usf\.edu)\//)
  await drawer.getByRole('button', { name: 'View all 10 photographs' }).click()
  const gallery = page.locator('dialog.photoViewer')
  // It opens on the featured photograph; the arrows wrap round to the oldest.
  const at = gallery.locator('.lightboxCount')
  await expect(at).toHaveText(/ of 10$/)
  for (let n = parseInt((await at.textContent())!); n !== 1; n = (n % 10) + 1) {
    await page.keyboard.press('ArrowRight')
    await expect(at).toHaveText(`${(n % 10) + 1} of 10`)
  }
  await expect(at).toHaveText('1 of 10')
  await expect(gallery.locator('.pvDate')).toContainText('1926')
  await expect(gallery).toContainText('Burgert Brothers')
  await expect(gallery.getByRole('link', { name: /See the original/ })).toHaveAttribute(
    'href',
    /^https:\/\/(digitalcollections\.hcplc\.org|commons\.wikimedia\.org|digitalcommons\.usf\.edu)\//,
  )
  await gallery.getByRole('button', { name: 'Close viewer (Esc)' }).click()
  await expect(gallery).toHaveCount(0)
  for (const src of await drawer.locator('img').evaluateAll((images) => images.map((i) => (i as HTMLImageElement).src)))
    expect(new URL(src).origin).not.toBe(new URL(page.url()).origin)
  await drawer.getByRole('button', { name: 'Close landmark story' }).click()
  await expect(page).toHaveURL(/\/explore$/)
  await expect(page.getByRole('heading', { name: 'Davis Islands' })).toBeVisible()
  // An old link by the waterfront batch's id still opens the landmark, under its own address.
  await page.goto('/explore?landmark=airport')
  await expect(page).toHaveURL(/landmark=peter-o-knight-airport/)
  const airfield = page.locator('[data-landmark-drawer="peter-o-knight-airport"]')
  await expect(airfield.getByRole('heading', { name: 'Peter O. Knight Airport (KTPF)' })).toBeVisible()
  await expect(airfield).toContainText('3,583 × 100 ft')
  await expect(airfield).toContainText('Displaced thresholds 203 ft (18) and 201 ft (36)')
  await expect(airfield).toContainText('seven WPA murals were saved')
  // In 1926 the airfield is still water: the story stays open and says so, and its pin stands aside.
  await page.getByRole('button', { name: '1926', exact: true }).click()
  await expect(page).toHaveURL(/landmark=peter-o-knight-airport&year=1926/)
  await expect(airfield.locator('[data-year-note]')).toHaveText('Not yet built in 1926. It dates from 1935.')
  await expect(page.locator('[data-lm-pin="peter-o-knight-airport"]')).toBeHidden()
})
test('on a phone the landmark directory folds to one pill', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/explore')
  const directory = page.locator('.lmDirectory.floating')
  const fold = directory.getByRole('button', { name: '120 places' })
  await expect(fold).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('.lmDirectory.panel-variant')).toBeHidden()
  const folded = (await directory.boundingBox())!
  await fold.click()
  // Unfolded, the list hangs from the same pill over the map, clear of the map's own controls.
  const unfolded = (await directory.boundingBox())!
  expect([unfolded.x, unfolded.y]).toEqual([folded.x, folded.y])
  expect(unfolded.x + unfolded.width).toBeLessThan((await page.getByRole('button', { name: 'Zoom in' }).boundingBox())!.x)
  await directory.getByRole('searchbox', { name: 'Search every place and event' }).fill('yacht')
  await expect(directory.locator('[data-landmark-row="davis-islands-coliseum"]')).toHaveCount(0)
  await directory.getByRole('button', { name: /Davis Island Yacht Club/ }).click()
  await expect(page).toHaveURL(/landmark=davis-island-yacht-club/)
  const drawer = page.locator('[data-landmark-drawer="davis-island-yacht-club"]')
  await expect(drawer.getByRole('heading', { name: 'Davis Island Yacht Club' })).toBeVisible()
  await expect(drawer).toContainText('Three: 1-ton, 2-ton, 5-ton')
  // The sheet takes the pill's place while it is open.
  await expect(directory).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toEqual(390)
})
