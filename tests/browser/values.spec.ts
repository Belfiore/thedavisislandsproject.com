import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('the values page is in the nav and leads with a search and two plain facts', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Values' }).click()
  await expect(page).toHaveURL(/\/values$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Davis Islands property values')
  await expect(page.locator('.valuesDeck')).toContainText('$4.53 billion')
  await expect(page.locator('.valuesDeck')).toContainText('$1.20M')
  const facts = page.locator('.boldFacts p')
  await expect(facts).toHaveCount(2)
  await expect(facts.nth(0)).toHaveText(
    'A house on the water is worth about four times as much as one inland.',
  )
  await expect(facts.nth(1)).toHaveText(
    'The land is worth $2.4 billion, more than everything built on it.',
  )
  // How the numbers are made waits behind a button.
  const method = page.locator('#method')
  await expect(method.getByRole('heading', { name: 'Privacy' })).toBeHidden()
  await page.getByText('How these numbers are made').click()
  await expect(method).toContainText('Hillsborough County Property Appraiser')
  await expect(method.getByRole('heading', { name: 'Privacy' })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Look up any address on the island' })).toBeVisible()
  expect(errors).toEqual([])
})

test('an address opens its dossier with sales, transfers and nearby sales', async ({ page }) => {
  await page.goto('/values')
  const search = page.getByRole('combobox', { name: 'Look up any address on the island' })
  await search.fill('532 sev')
  await expect(page.getByRole('option').first()).toContainText('532 Severn Ave')
  await search.press('Enter')
  const dossier = page.locator('.dossier')
  await expect(dossier.getByRole('heading', { level: 2 })).toHaveText('532 Severn Ave')
  await expect(page).toHaveURL(/\?parcel=1692900000$/)
  await expect(dossier).toContainText('$2.39M')
  await expect(dossier.locator('.splitTrack span')).toHaveCount(3)
  // Seven qualified sales, the first known only by its year.
  const rows = dossier.locator('.salesTable tbody tr')
  await expect(rows).toHaveCount(7)
  await expect(rows.last()).toContainText('1955')
  await expect(rows.last()).toContainText('$16,800')
  await dossier.getByRole('button', { name: 'Show other transfers (2)' }).click()
  await expect(rows).toHaveCount(9)
  await expect(dossier.locator('tr.transfer')).toHaveCount(2)
  await expect(dossier.locator('tr.transfer').first()).toContainText('not a market sale')
  // Tax and storm details stay folded until asked for.
  await expect(dossier.getByText('Assessed value')).toBeHidden()
  await dossier.getByText('Taxes, size and storm details').click()
  await expect(dossier.getByText('Assessed value')).toBeVisible()
  await expect(dossier).toContainText('Save Our Homes')
  // A nearby sale opens its own record.
  const comps = dossier.locator('.compList button')
  await expect(comps).toHaveCount(3)
  const next = (await comps.first().locator('.compAddress').textContent())!
  await comps.first().click()
  await expect(dossier.getByRole('heading', { level: 2 })).toHaveText(next)
  await page.keyboard.press('Escape')
  await expect(dossier).toHaveCount(0)
  await expect(page).toHaveURL(/\/values$/)
})

test('the map switches lens and scope, and a click opens a parcel', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/values?parcel=1947520000')
  const dossier = page.locator('.dossier')
  await expect(dossier.getByRole('heading', { level: 2 })).toHaveText('36 Columbia Dr')
  const lenses = page.getByRole('group', { name: 'Colour the map by' })
  await lenses.getByRole('button', { name: 'Teardown potential' }).click()
  await expect(lenses.getByRole('button', { name: 'Teardown potential' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.mapLegend')).toContainText('Older house, mostly land value (466)')
  await lenses.getByRole('button', { name: 'More views' }).click()
  await page.getByRole('button', { name: 'Demolition permits since Helene (184)' }).click()
  await expect(lenses.getByRole('button', { name: /Demolition permits since Helene/ })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Waterfront' }).click()
  await page.getByRole('button', { name: /^Filter/ }).click()
  await page.getByLabel('Vacant lots').check()
  await expect(page.getByRole('button', { name: 'Filter · 1' })).toBeVisible()
  await page.getByRole('button', { name: 'Done' }).click()
  // The opened parcel sits in the middle of the map. Close it, then click there: it opens again.
  const canvas = page.locator('.mapCanvas canvas[role="img"]')
  await canvas.scrollIntoViewIfNeeded()
  await page.waitForTimeout(700)
  const box = (await canvas.boundingBox())!
  await page.keyboard.press('Escape')
  await expect(dossier).toHaveCount(0)
  await expect(page).toHaveURL(/\/values$/)
  // The map widens and the toolbar may unwrap; the view inside the canvas stays put.
  await page.waitForTimeout(400)
  const after = (await canvas.boundingBox())!
  await page.mouse.click(after.x + box.width / 2, after.y + box.height / 2)
  await expect(dossier.getByRole('heading', { level: 2 })).toHaveText('36 Columbia Dr')
  await expect(page).toHaveURL(/parcel=1947520000/)
  expect(errors).toEqual([])
})

test('the chart, the market cards and the street table', async ({ page }) => {
  await page.goto('/values')
  const chart = page.locator('.priceChart')
  await expect(chart.locator('figcaption')).toContainText('in 2026 dollars')
  await chart.getByRole('button', { name: 'Price paid' }).click()
  await expect(chart.locator('figcaption')).toContainText('as paid at the time')
  await chart.getByRole('button', { name: 'Number of sales' }).click()
  await expect(chart.getByRole('button', { name: 'Price paid' })).toBeDisabled()
  await expect(chart.locator('.volumeBar').first()).toBeVisible()
  const dynamics = page.locator('#dynamics')
  await expect(dynamics).toContainText('6.2% a year')
  await expect(dynamics).toContainText('3.2% after inflation')
  await expect(dynamics).toContainText('6 times')
  await expect(dynamics).toContainText('6.7')
  await expect(dynamics).toContainText('8.1')
  await expect(dynamics).toContainText('−21.1%')
  await expect(dynamics).toContainText('$1.57M')
  await expect(page.getByRole('heading', { name: 'Value by street' })).toBeVisible()
  const table = page.locator('.leaderboard tbody tr')
  await expect(table).toHaveCount(10)
  await expect(table.first()).toContainText('Bahama Cir')
  await page.getByRole('button', { name: 'Show all 47 streets' }).click()
  await expect(table).toHaveCount(47)
  await page.getByRole('button', { name: 'Sort by $/sq ft' }).click()
  await page.getByRole('button', { name: 'Show Ladoga Ave on the map' }).click()
  await expect(page.locator('.streetChip')).toContainText('Ladoga Ave')
  await page.getByRole('button', { name: /^78 Adalia Ave/ }).click()
  await expect(page.locator('.dossier').getByRole('heading', { level: 2 })).toHaveText('78 Adalia Ave')
  await expect(page.locator('.dossier')).toContainText('$15.0M')
})

test('on a phone the dossier is a bottom sheet and nothing overflows', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/values')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  const search = page.getByRole('combobox', { name: 'Look up any address on the island' })
  await search.fill('78 adalia')
  // The addresses are fetched once the page is running, and Enter before they have come picks
  // nothing. As in the first search above, the address is offered before Enter is pressed.
  await expect(page.getByRole('option').first()).toContainText('78 Adalia Ave')
  await search.press('Enter')
  const sheet = page.locator('.dossier')
  await expect(sheet.getByRole('heading', { level: 2 })).toHaveText('78 Adalia Ave')
  const box = (await sheet.boundingBox())!
  expect(box.y).toBeGreaterThan(844 * 0.3)
  expect(box.width).toBe(390)
  await sheet.getByRole('button', { name: 'Close the property record' }).click()
  await expect(sheet).toHaveCount(0)
})

test('the street table can be read: its rank numbers and its figures have the contrast asked of small text', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/values')
  const table = page.locator('.leaderboard')
  await table.scrollIntoViewIfNeeded()
  // The numbers down the left of the table were a grey of 2.7 to 1 on the page. WCAG asks 4.5 to 1 of text this size.
  await expect(table.locator('tbody .rank').first()).toBeVisible()
  const found = await new AxeBuilder({ page }).include('.leaderboard').withRules(['color-contrast']).analyze()
  expect(found.violations.flatMap((v) => v.nodes.map((n) => n.target.join(' ')))).toEqual([])
  // And by the figures themselves, so that the rule does not rest on one tool's reading of the page.
  const ratio = await table.locator('tbody .rank').first().evaluate((el) => {
    const channel = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    const light = (colour: string) => {
      const [r, g, b] = (colour.match(/[\d.]+/g) ?? []).map((n) => channel(Number(n) / 255))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    let behind = 'rgba(0, 0, 0, 0)'
    for (let at: Element | null = el; at && /rgba\(0, 0, 0, 0\)|transparent/.test(behind); at = at.parentElement) behind = getComputedStyle(at).backgroundColor
    const [text, ground] = [light(getComputedStyle(el).color), light(behind)]
    return (Math.max(text, ground) + 0.05) / (Math.min(text, ground) + 0.05)
  })
  expect(ratio).toBeGreaterThanOrEqual(4.5)
})

test('each row of the street table is ruled in one line, from the street to the last figure', async ({ page }) => {
  for (const size of [{ width: 1440, height: 900 }, { width: 768, height: 1024 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size)
    await page.goto('/values')
    await page.locator('.leaderboard').scrollIntoViewIfNeeded()
    // The street's cell was a flex box, only as tall as its words, so its rule sat a pixel above its row's.
    const apart = await page.locator('.leaderboard tbody tr').evaluateAll((rows) =>
      rows.map((row) => {
        const ends = [...row.children].filter((cell) => getComputedStyle(cell).display !== 'none').map((cell) => cell.getBoundingClientRect().bottom)
        return Math.max(...ends) - Math.min(...ends)
      }),
    )
    expect(apart).toHaveLength(10)
    expect(Math.max(...apart), `at ${size.width} wide`).toBeLessThan(0.05)
  }
})
