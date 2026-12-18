import { test, expect, type Page } from '@playwright/test'

// The picture is drawn on the processor here, as on a machine with no graphics card.
test.describe.configure({ timeout: 100000 })

async function open(page: Page) {
  await page.goto('/storms')
  const theatre = page.locator('.theatre')
  await theatre.locator('.theatreView').scrollIntoViewIfNeeded()
  await expect(theatre).toHaveAttribute('data-state', 'ready', { timeout: 60000 })
  await expect(theatre.locator('canvas')).toHaveAttribute('data-frames', /^[1-9]/)
  return theatre
}
const reading = (theatre: ReturnType<Page['locator']>, label: string) =>
  theatre.locator('.reading', { hasText: label }).locator('dd strong')

test('the replay waits to be scrolled to, starts silent and still, and plays', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/storms')
  const theatre = page.locator('.theatre')
  // Before it is on screen there is no picture, and the record is already readable.
  await expect(theatre).toHaveAttribute('data-state', 'waiting')
  await expect(theatre.locator('canvas')).toBeHidden()
  await expect(theatre.locator('.clockTime')).toContainText('4:30 PM')
  await expect(theatre.locator('.theatreChapters li')).toHaveCount(5)
  await expect(page.getByRole('link', { name: 'The two storms, hour by hour' })).toHaveAttribute(
    'href',
    '#replay',
  )

  await theatre.locator('.theatreView').scrollIntoViewIfNeeded()
  await expect(theatre).toHaveAttribute('data-state', 'ready', { timeout: 60000 })
  const sound = theatre.getByRole('button', { name: /^Sound/ })
  await expect(sound).toHaveText('Sound off')
  await expect(sound).toHaveAttribute('aria-pressed', 'false')
  await expect(theatre).toHaveAttribute('data-playing', 'false')

  const from = Number(await theatre.getAttribute('data-position'))
  await theatre.getByRole('button', { name: 'Play the replay' }).click()
  await expect(theatre).toHaveAttribute('data-playing', 'true')
  await expect
    .poll(async () => Number(await theatre.getAttribute('data-position')), { timeout: 30000 })
    .toBeGreaterThan(from + 0.004)
  // Sound comes only when asked for, and goes when asked.
  await sound.click()
  await expect(sound).toHaveText('Sound on')
  await expect(sound).toHaveAttribute('aria-pressed', 'true')
  await sound.click()
  await expect(sound).toHaveText('Sound off')
  // Scrolled out of sight, the replay stops itself.
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect(theatre).toHaveAttribute('data-playing', 'false')
  expect(errors).toEqual([])
})

test('Helene’s chapters carry the gauge, the model and the county’s outage report', async ({
  page,
}) => {
  const theatre = await open(page)
  const canvas = theatre.locator('canvas')
  await expect(reading(theatre, 'Island land the bay reaches')).toHaveText('0%')
  await expect(canvas).toHaveAttribute('data-burning', /^\d+$/)
  const lit = Number(await canvas.getAttribute('data-burning'))
  expect(lit).toBeGreaterThan(3000)

  await theatre
    .locator('.theatreChapters')
    .getByRole('button', { name: /Seawalls topped \(8:12 PM\)/ })
    .click()
  await expect(theatre.locator('.clockTime')).toContainText('8:12 PM')
  await expect(reading(theatre, 'Bay at the East Bay gauge')).toHaveText('5.00 ft')
  await expect(theatre).toHaveAttribute('data-view', 'seawall')
  await expect(theatre.getByRole('button', { name: 'Seawall & Bayfront' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )

  await theatre
    .locator('.theatreChapters')
    .getByRole('button', { name: /Peak surge & blackout \(12:42 AM\)/ })
    .click()
  await expect(theatre.locator('.clockTime')).toContainText('12:42 AM')
  await expect(theatre.locator('.clockDay')).toContainText('Fri, Sep 27, 2024')
  await expect(reading(theatre, 'Bay at the East Bay gauge')).toHaveText('8.05 ft')
  await expect(
    theatre.locator('.reading', { hasText: 'Bay at the East Bay gauge' }).locator('.layerTag'),
  ).toHaveText('Measured')
  await expect(reading(theatre, 'Island land the bay reaches')).toHaveText('98%')
  const model = theatre.locator('.reading', { hasText: 'Island land the bay reaches' })
  await expect(model.locator('.layerTag')).toHaveText('Modeled')
  // A foot or two over most lots, never five to eight.
  await expect(model).toContainText(/a median of 1\.\d ft over each lot/)
  const power = theatre.locator('.reading', { hasText: 'Power out, Hillsborough County' })
  await expect(power.locator('dd strong')).toHaveText('9.0%')
  await expect(power.locator('.layerTag')).toHaveText('Recorded')
  await expect(power).toContainText(
    'County outage curve (recorded); island blackout likely during flooding',
  )
  await expect(theatre.locator('.theatreCaption')).toContainText('not 8 ft')
  // The lamps the water has reached are out.
  await expect
    .poll(async () => Number(await canvas.getAttribute('data-burning')))
    .toBeLessThan(lit * 0.2)

  await theatre.getByRole('button', { name: 'Tampa General (AquaFence)' }).click()
  await expect(theatre).toHaveAttribute('data-view', 'tgh')
  await expect(theatre.locator('.viewNote')).toContainText('barrier')
  await theatre.getByRole('button', { name: 'Knight Airport' }).click()
  await expect(theatre.locator('.viewNote')).toContainText('4 ft')

  // The aftermath: permits by the day they were issued, and what they are not.
  await theatre
    .locator('.theatreChapters')
    .getByRole('button', { name: /Aftermath \(185 permits\)/ })
    .click()
  await expect(theatre.locator('.clockDay')).toContainText('Aftermath · permit issue dates')
  await expect(theatre.locator('.theatreCaption')).toContainText('not the day a house came down')
  await expect(theatre.locator('.theatreCaption')).toContainText('About 60 of the 185')
  await theatre.getByRole('slider', { name: /Time in the replay/ }).fill('1000')
  await expect(reading(theatre, 'Demolition permits issued')).toHaveText('185 of 185')
  await expect(reading(theatre, 'New-house permits on those lots')).toHaveText('100')
  await expect(reading(theatre, 'Expected by now without the storm')).toHaveText('about 60')
  await expect(theatre.locator('.clockTime')).toContainText('Dec 16, 2026')
})

test('Milton draws the bay down and never floods the island', async ({ page }) => {
  const theatre = await open(page)
  await theatre
    .locator('.theatreSwitch')
    .getByRole('button', { name: /Milton/ })
    .click()
  await expect(theatre).toHaveAttribute('data-storm', 'milton')
  const list = theatre.locator('.theatreChapters')
  await expect(list.locator('li')).toHaveCount(3)
  await expect(theatre.locator('.clockTime')).toContainText('5:00 PM')
  await list.getByRole('button', { name: /Bay pulled out \(−4\.78 ft, 10:12 PM\)/ }).click()
  await expect(theatre.locator('.clockTime')).toContainText('10:12 PM')
  await expect(reading(theatre, 'Bay at the East Bay gauge')).toHaveText('−4.78 ft')
  await expect(reading(theatre, 'Island land the bay reaches')).toHaveText('0%')
  await expect(reading(theatre, 'Wind field over the island')).toHaveText('inside the 50 kt radius')
  await expect(theatre.locator('.theatreCaption')).toContainText(
    'did not flood Davis Islands from the bay',
  )
  await expect(theatre.locator('.theatreCaption')).toContainText('illustrative')
  await list.getByRole('button', { name: /Peak blackout \(75\.6%\)/ }).click()
  await expect(reading(theatre, 'Power out, Hillsborough County')).toHaveText('75.6%')
  // The whole of Milton's three days, a step at a time: the model never puts the bay on the land.
  const slider = theatre.getByRole('slider', { name: /Time in the replay of Hurricane Milton/ })
  for (const at of ['0', '250', '475', '600', '1000']) {
    await slider.fill(at)
    await expect(reading(theatre, 'Island land the bay reaches')).toHaveText('0%')
  }
})

test('the replay fits a phone, with its controls under the picture', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const theatre = await open(page)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0)
  const view = (await theatre.locator('.theatreView').boundingBox())!
  const bar = (await theatre.locator('.theatreBar').boundingBox())!
  expect(view.width).toBe(390)
  expect(view.height).toBeGreaterThan(844 * 0.4)
  expect(Math.abs(bar.y - (view.y + view.height))).toBeLessThan(2)
  for (const name of [/Play the replay/, /^Sound/]) {
    const box = (await theatre.getByRole('button', { name }).boundingBox())!
    expect(box.height).toBeGreaterThanOrEqual(44)
    expect(box.y).toBeLessThan(bar.y + bar.height)
  }
  await expect(theatre.getByRole('slider', { name: /Time in the replay/ })).toBeVisible()
  // The readings fold away, and open.
  const toggle = theatre.locator('.telemetryToggle')
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(theatre.locator('.telemetry')).toBeHidden()
  await toggle.click()
  await expect(theatre.locator('.telemetry')).toBeVisible()
  await expect(reading(theatre, 'Bay at the East Bay gauge')).toContainText('ft')
  // A chapter chosen from the list below brings the picture back.
  await theatre
    .locator('.theatreChapters')
    .getByRole('button', { name: /Peak surge & blackout/ })
    .click()
  await expect(toggle).toContainText('Bay 8.05 ft')
  await expect
    .poll(async () => (await theatre.locator('.theatreView').boundingBox())!.y, { timeout: 8000 })
    .toBeGreaterThan(-200)
})

test('with less motion asked for, the replay is still until invited', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/storms')
  const theatre = page.locator('.theatre')
  await theatre.locator('.theatreView').scrollIntoViewIfNeeded()
  await expect(theatre).toHaveAttribute('data-state', 'still')
  await expect(theatre.locator('.theatreStill')).toContainText('your device asks for less motion')
  await expect(theatre.getByRole('button', { name: 'Play the replay' })).toBeDisabled()
  // The record does not depend on the picture.
  await theatre
    .locator('.theatreChapters')
    .getByRole('button', { name: /Peak surge & blackout/ })
    .click()
  await expect(reading(theatre, 'Bay at the East Bay gauge')).toHaveText('8.05 ft')
  await theatre.locator('summary', { hasText: 'Read the replay as text' }).click()
  await expect(theatre.locator('.theatreText tbody tr')).toHaveCount(8)
  await expect(theatre.locator('.theatreText tbody tr').nth(2)).toContainText('8.05')
  await theatre.getByRole('button', { name: /Show the 3D replay/ }).click()
  await expect(theatre).toHaveAttribute('data-state', 'ready', { timeout: 60000 })
})

test('without WebGL the replay says so and keeps its record', async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      ...rest: unknown[]
    ) {
      return /webgl/.test(kind)
        ? null
        : (real as (...a: unknown[]) => unknown).call(this, kind, ...rest)
    } as typeof real
  })
  await page.goto('/storms')
  const theatre = page.locator('.theatre')
  await expect(theatre).toHaveAttribute('data-state', 'unsupported')
  await expect(theatre.locator('.theatreStill')).toContainText('3D graphics turned off')
  await theatre
    .locator('.theatreSwitch')
    .getByRole('button', { name: /Milton/ })
    .click()
  await theatre
    .locator('.theatreChapters')
    .getByRole('button', { name: /Bay pulled out/ })
    .click()
  await expect(reading(theatre, 'Bay at the East Bay gauge')).toHaveText('−4.78 ft')
})
