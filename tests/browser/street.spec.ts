import { test, expect } from '@playwright/test'
for (const width of [390, 1240])
  test('Walk East Davis today and in a past year at ' + width, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.text().includes('Shader Error')) errors.push(m.text())
    })
    await page.setViewportSize({ width, height: 815 })
    await page.goto('/village?year=2026')
    await page.getByRole('button', { name: 'Walk East Davis' }).click()
    const stop = page.getByLabel('Street stop')
    await expect(stop).toHaveValue('0')
    await page.getByLabel('Next stop').click()
    await expect(page).toHaveURL(/walk=bank/)
    await stop.selectOption({ label: 'Little Palm Café' })
    await expect(page).toHaveURL(/walk=little-palm/)
    await page.getByLabel('Position along East Davis').focus()
    await page.getByLabel('Position along East Davis').press('ArrowRight')
    await expect(page).toHaveURL(/m=47.5/)
    await page.reload()
    await expect(page.getByLabel('Position along East Davis')).toHaveValue('47.5')
    await stop.selectOption({ label: 'KIKI' })
    await page.getByLabel('Next stop').click()
    await expect(page.getByLabel('Next stop')).toBeDisabled()
    await page.getByRole('button', { name: 'Map view', exact: true }).click()
    await expect(stop).toHaveCount(0)
    // The street can be walked in any year. A past year stays on the walk bar and in the legend.
    if (width < 741) await page.getByRole('button', { name: 'Time' }).click()
    await page.getByRole('button', { name: 'Past' }).click()
    if (width < 741) await page.getByRole('button', { name: 'Places', exact: true }).click()
    await expect(page.getByText('Davis Island Super Market').first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Walk East Davis' })).toBeVisible()
    await page.goto('/village?year=1952&walk=little-palm')
    await expect(stop).toHaveValue('2')
    await expect(page.locator('.walkBar small')).toContainText('1952')
    if (width >= 741) await expect(page.locator('.streetLegend')).toContainText('1 of 18 buildings are drawn from dated pictures')
    else await expect(page.getByRole('button', { name: 'Places', exact: true })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    expect(errors).toEqual([])
  })

test('A long slider drag stays within Safari’s limit on address updates', async ({ page }) => {
  // A machine with no graphics card takes a second to a frame of the walk: allow three times as long.
  test.slow()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  // WebKit throws after 100 history updates in ten seconds. Chromium only ignores the excess.
  await page.addInitScript(() => {
    const replace = history.replaceState
    const calls: number[] = []
    history.replaceState = function (...args) {
      const now = performance.now()
      while (calls.length && now - calls[0] > 10000) calls.shift()
      if (calls.push(now) > 100) throw new DOMException('Too many updates', 'SecurityError')
      return replace.apply(this, args)
    }
  })
  await page.goto('/village?year=2026&walk=bank')
  const slider = page.getByLabel('Position along East Davis')
  await expect(slider).toHaveValue('34')
  const { x, y, width, height } = (await slider.boundingBox())!
  await page.mouse.move(x + width * 0.12, y + height / 2)
  await page.mouse.down()
  // The pointer takes the slider with it. Each move is answered in a frame, and a frame of the walk takes a second
  // where there is no graphics card, so the hand's part is short.
  for (let i = 0; i <= 8; i++) await page.mouse.move(x + width * (0.1 + (0.8 * i) / 8), y + height / 2)
  // The view follows the pointer before the address is saved.
  expect(Number(await slider.inputValue())).toBeGreaterThan(250)
  await page.mouse.up()
  // The long drag itself, back up the street: 241 positions given to the slider one after another, as dense as a
  // drag can be and thinned by no pace of frames. Each is a change of its own, and none may cost an address update
  // of its own.
  await slider.evaluate((el: HTMLInputElement) => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    for (let i = 0; i <= 240; i++) {
      set.call(el, String(Math.round(Number(el.max) * (0.9 - (0.7 * i) / 240) * 2) / 2))
      el.dispatchEvent(new Event('input', { bubbles: true }))
    }
  })
  // The view followed these too: it stands where the last of them put it.
  await expect.poll(async () => Number(await slider.inputValue())).toBeLessThan(100)
  expect(Number(await slider.inputValue())).toBeGreaterThan(20)
  const distance = await slider.inputValue()
  // The Village view's address, whatever its order.
  await expect
    .poll(() => Object.fromEntries(new URL(page.url()).searchParams))
    .toEqual({ year: '2026', walk: 'bank', m: distance })
  await expect(slider).toHaveValue(distance)
  // Leaving the walk during the pause must not restore it.
  await slider.press('ArrowLeft')
  await page.getByRole('button', { name: 'Map view', exact: true }).click()
  await page.waitForTimeout(400)
  await expect(page).not.toHaveURL(/walk=|m=/)
  await expect(slider).toHaveCount(0)
  expect(errors).toEqual([])
})
