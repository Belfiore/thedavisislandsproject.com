import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// A box that scrolls must be reachable from the keyboard (axe-core's scrollable-region-focusable). Chrome gives focus
// to such a box by itself. Safari does not, and what is scrolled out of sight there stays out of sight for anyone
// without a pointer. The audit of December 28, 2026 found two at 390 px: the claims table on /storms and the key of
// the map on /values. Neither needs to scroll any more, and the claims table can be reached if it ever does.

/** Every request that leaves the test server is refused, so that no test waits on another site. */
async function alone(page: Page, baseURL: string) {
  const home = new URL(baseURL).origin
  await page.route(
    (url) => url.origin !== home,
    (route) => route.abort(),
  )
}
/** The boxes inside `within` that scroll and that a keyboard cannot reach, by axe-core's reading. */
async function unreachable(page: Page, within: string) {
  const { violations } = await new AxeBuilder({ page })
    .include(within)
    .withRules(['scrollable-region-focusable'])
    .analyze()
  return violations.flatMap((v) => v.nodes.map((n) => n.target.join(' ')))
}
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
/** Opens /storms at its claims, with the table of block groups shown. */
async function claims(page: Page, width: number) {
  await page.setViewportSize({ width, height: 844 })
  await page.goto('/storms#claims')
  const section = page.locator('#claims')
  await section.scrollIntoViewIfNeeded()
  await section.locator('details.tableView > summary').click()
  await expect(section.locator('.ladderScroll')).toHaveCount(2)
  return section
}

// Phones, an upright tablet, the widths either side of each change of layout, and a desk.
for (const width of [320, 360, 390, 430, 520, 521, 740, 741, 768, 840, 900, 901, 1440])
  test(`the claims tables fit their figures and take no tab stop · ${width} px`, async ({
    page,
    baseURL,
  }) => {
    await alone(page, baseURL!)
    const section = await claims(page, width)
    for (const box of await section.locator('.ladderScroll').all()) {
      await box.scrollIntoViewIfNeeded()
      const fit = await box.evaluate((el) => {
        const table = el.querySelector('table')!.getBoundingClientRect()
        return {
          hidden: el.scrollWidth - el.clientWidth,
          left: table.left,
          past: table.right - document.documentElement.clientWidth,
        }
      })
      // Nothing of the table is scrolled out of sight, and its last column is inside the window.
      expect(fit.hidden).toBeLessThanOrEqual(1)
      expect(fit.left).toBeGreaterThanOrEqual(0)
      expect(fit.past).toBeLessThanOrEqual(0)
      // A box in which nothing scrolls is not a stop for the Tab key, and is not announced as a group.
      await expect(box).not.toHaveAttribute('tabindex')
      await expect(box).not.toHaveAttribute('role')
      // On a phone the last column is the one that was cut off. Every figure in it can be read.
      await expect(box.locator('tbody tr').last().locator('td').last()).toBeInViewport({ ratio: 1 })
    }
    expect(await sideways(page)).toBe(0)
    expect(await unreachable(page, '#claims')).toEqual([])
  })

test('a claims table that is ever wider than its figure can be scrolled from the keyboard', async ({
  page,
  baseURL,
}) => {
  await alone(page, baseURL!)
  const section = await claims(page, 390)
  const box = section.locator('.ladderScroll').first()
  await expect(box).not.toHaveAttribute('tabindex')
  // A longer storm name or a wider typeface could do this. Here the test does.
  const wide = await page.addStyleTag({ content: '.ladder table { min-width: 620px; }' })
  await expect(box).toHaveAttribute('tabindex', '0')
  await expect(box).toHaveRole('group')
  await expect(box).toHaveAccessibleName('High water and flood claims, storm by storm')
  expect(await unreachable(page, '#claims')).toEqual([])
  // Only the table moves: the page stays as wide as the window.
  expect(await sideways(page)).toBe(0)
  await box.focus()
  await expect(box).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => box.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
  // The other table, wider than its figure too, is named by its own caption.
  await expect(section.locator('.ladderScroll').last()).toHaveAccessibleName(
    'Helene claims and the flood policies in force on September 26, 2024',
  )
  // When it fits again, the stop goes.
  await wide.evaluate((style) => (style as HTMLStyleElement).remove())
  await expect(box).not.toHaveAttribute('tabindex')
  await expect(box).not.toHaveAttribute('role')
})

for (const width of [320, 390, 640])
  test(`the key of the Values map wraps and shows every colour, for each way of colouring it · ${width} px`, async ({
    page,
    baseURL,
  }) => {
    await alone(page, baseURL!)
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/values')
    const map = page.locator('.valuesMap')
    const key = map.locator('.mapLegend')
    const colours = map.getByRole('group', { name: 'Colour the map by' })
    const lenses = [
      ['Market value', 8],
      ['$/sq ft', 8],
      ['Teardown potential', 2],
      ['Year built', 7],
      ['Demolition permits', 2],
    ] as const
    for (const [lens, count] of lenses) {
      if (lens === 'Year built' || lens === 'Demolition permits') {
        await colours.locator('.popWrap > button').click()
        await colours
          .getByRole('group', { name: 'More views' })
          .getByRole('button', { name: lens })
          .click()
      } else await colours.getByRole('button', { name: lens, exact: true }).click()
      await expect(key).toHaveAttribute('aria-label', new RegExp('^' + lens.replace('$', '\\$')))
      await expect(key.locator('li')).toHaveCount(count)
      await key.scrollIntoViewIfNeeded()
      // The list no longer scrolls, and every entry is inside the window. On one line, five of the eight colours of
      // the first key were off the side of a 390 px screen, with the scrollbar hidden.
      const fit = await key.locator('ul').evaluate((ul) => ({
        hidden: ul.scrollWidth - ul.clientWidth,
        scrolls: getComputedStyle(ul).overflowX,
        outside: [...ul.children].filter((li) => {
          const box = li.getBoundingClientRect()
          return box.left < 0 || box.right > document.documentElement.clientWidth
        }).length,
      }))
      expect(fit).toEqual({ hidden: 0, scrolls: 'visible', outside: 0 })
      for (const entry of await key.locator('li').all())
        await expect(entry).toBeInViewport({ ratio: 1 })
      expect(await unreachable(page, '.valuesMap')).toEqual([])
    }
    expect(await sideways(page)).toBe(0)
  })

// The tables under a chart ("Read the replay as text", "Show the numbers") are closed until asked for, so the sweep
// never saw them. Opened on a phone, several are wider than the screen, and the hourly readings are taller than
// their box at any width.
const boxes = '.tableScroll, .vTable > .vScroll, .ladderScroll'
/** Each scrolling box of the page, with whether it scrolls and what a keyboard and a screen reader are given. */
const held = (page: Page) =>
  page.locator(boxes).evaluateAll((els) =>
    els.map((el) => ({
      scrolls: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
      stop: el.getAttribute('tabindex'),
      role: el.getAttribute('role'),
      named: !!(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')),
    })),
  )
for (const [name, size] of [
  ['phone', { width: 390, height: 844 }],
  ['desktop', { width: 1440, height: 900 }],
] as const)
  for (const path of ['/storms', '/values'])
    test(`every table that scrolls can be reached from the keyboard, and no other takes a stop · ${path} · ${name}`, async ({
      page,
      baseURL,
    }) => {
      await alone(page, baseURL!)
      await page.setViewportSize(size)
      await page.goto(path)
      await page.evaluate(() =>
        document.querySelectorAll('details').forEach((d) => (d.open = true)),
      )
      const want = (box: { scrolls: boolean }) =>
        box.scrolls
          ? { ...box, stop: '0', role: 'group', named: true }
          : { ...box, stop: null, role: null, named: false }
      await expect
        .poll(async () =>
          (await held(page)).filter((box) => JSON.stringify(box) !== JSON.stringify(want(box))),
        )
        .toEqual([])
      const scrolling = (await held(page)).filter((box) => box.scrolls).length
      if (path === '/storms') {
        // The hourly readings are taller than their box on any screen. On a phone the replay and the depths are wider.
        expect(scrolling).toBeGreaterThanOrEqual(name === 'phone' ? 3 : 1)
        await expect(page.locator('.tableScroll.tall')).toHaveAccessibleName(
          /^Hourly readings at \S/,
        )
        if (name === 'phone') {
          await expect(page.locator('.theatreText > .tableScroll')).toHaveAccessibleName(
            'The replay as text',
          )
          await expect(page.locator('.depthTable > .tableScroll')).toHaveAccessibleName(
            'Acres and depth at each water level',
          )
        }
      } else if (name === 'phone') {
        expect(scrolling).toBeGreaterThanOrEqual(1)
        await expect(page.locator('.vTable > .vScroll')).toHaveAccessibleName(
          'Sales and prices, year by year',
        )
      } else expect(scrolling).toBe(0)
      expect(await unreachable(page, 'main')).toEqual([])
    })
