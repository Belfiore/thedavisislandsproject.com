import { test, expect, type Frame, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// A window can be a fraction of a CSS pixel wide: 1481 device pixels at 200 percent zoom are
// 740.5 CSS pixels, and a 926 pixel window at 125 percent is 740.8. There (max-width: 740px) and
// (min-width: 741px) are both false, so a pair of layouts written that way gives such a window
// neither. Every layout in src/app/globals.css that meets another at a bound must give it exactly
// one of the two.
//
// Playwright sets a viewport in whole CSS pixels at any device scale factor, and Chromium rounds
// an iframe's width to a whole pixel. It lays out the page inside an iframe zoomed by CSS as it
// lays out a zoomed tab, though, so an iframe 740.5 px wide at zoom 2, drawn 1481 px wide, is a
// 740.5 px window.

const hosted =
  process.env.TEST_URL ?? 'http://127.0.0.1:' + (Number(process.env.TEST_PORT ?? 3131) + 1)
const offline = (page: Page) =>
  page.route(
    /digitalcollections\.hcplc\.org|wikimedia\.org|digitalcommons\.usf\.edu|archive\.org|loc\.gov/,
    (r) => r.abort(),
  )

// Every @media query in globals.css and its line. Comments are blanked first, keeping the lines.
const code = readFileSync(join(__dirname, '../../src/app/globals.css'), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  (c) => c.replace(/[^\n]/g, ' '),
)
const queries = [...code.matchAll(/@media\s+([^{]+?)\s*\{/g)].map((m) => ({
  line: code.slice(0, m.index).split('\n').length,
  query: m[1].replace(/\s+/g, ' '),
}))
// Half a pixel inside each bound the file names: 740.5 for (min-width: 741px), 1080.5 for
// (max-width: 1080px).
const halves = [
  ...new Set(
    queries.flatMap(({ query }) =>
      [...query.matchAll(/\((min|max)-width:\s*(\d+)px\)/g)].map(
        ([, side, px]) => Number(px) + (side === 'min' ? -0.5 : 0.5),
      ),
    ),
  ),
].sort((a, b) => a - b)

test.use({ viewport: { width: 1920, height: 1080 } })

// Opens `path` in one window for each width and zoom, one above the other in a blank page at the
// site's address, all of them on screen.
async function openWindows(
  page: Page,
  path: string,
  windows: { width: number; zoom: number }[],
): Promise<Frame[]> {
  const frames = windows.map(
    ({ width, zoom }, i) =>
      `<iframe name="w${i}" src="${path}" style="zoom: ${zoom}; width: ${width}px"></iframe>`,
  )
  await page.route(hosted + '/__windows', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><style>body { margin: 0 } iframe { display: block; border: 0; height: 200px }</style>${frames.join('')}`,
    }),
  )
  await page.goto(hosted + '/__windows')
  return windows.map((_, i) => {
    const frame = page.frame({ name: 'w' + i })
    if (!frame) throw new Error('window ' + i + ' did not open')
    return frame
  })
}

// Whether this window is `width` CSS px wide, to a hundredth of a pixel.
const isWidth = (width: number) =>
  matchMedia(`(min-width: ${width - 0.01}px) and (max-width: ${width + 0.01}px)`).matches

test('every media query in globals.css matches half a pixel inside a bound as at a whole width beside it', async ({
  page,
}) => {
  expect(halves).toEqual(expect.arrayContaining([740.5, 900.5]))
  const [frame] = await openWindows(page, 'about:blank', [{ width: 1000, zoom: 2 }])
  const matches = async (width: number) => {
    await page.locator('iframe').evaluate((el: HTMLIFrameElement, w: number) => {
      el.style.width = w + 'px'
    }, width)
    await frame.waitForFunction(isWidth, width)
    return frame.evaluate(
      (list) => list.map((q) => matchMedia(q).matches),
      queries.map((q) => q.query),
    )
  }
  const mixed: string[] = []
  for (const width of halves) {
    const [below, at, above] = [
      await matches(width - 0.5),
      await matches(width),
      await matches(width + 0.5),
    ]
    const unlike = (whole: boolean[]) =>
      queries.filter((_, i) => at[i] !== whole[i]).map(({ line, query }) => `line ${line} ${query}`)
    const [notBelow, notAbove] = [unlike(below), unlike(above)]
    if (notBelow.length && notAbove.length)
      mixed.push(
        `${width} px: unlike ${width - 0.5} px for ${notBelow.join(', ')}; unlike ${width + 0.5} px for ${notAbove.join(', ')}`,
      )
  }
  expect(mixed, 'widths whose matching queries are those of no whole width').toEqual([])
})

// What the paired blocks of globals.css set on the homepage, read back from the page, by the last
// whole width of the narrower layout. Each reading differs between that width and the next.
function readLayout(): Record<number, Record<string, string | number>> {
  const style = (selector: string, pseudo?: string) => {
    const element = document.querySelector(selector)
    if (!element) throw new Error('the homepage has no ' + selector)
    return getComputedStyle(element, pseudo)
  }
  const columns = (selector: string) => style(selector).gridTemplateColumns.split(' ').length
  const root = style(':root')
  return {
    // 740 px and below, against 741 px and above.
    740: {
      gutter: root.getPropertyValue('--gutter').trim(),
      header: root.getPropertyValue('--header').trim(),
      cover: style('.cover').flexDirection,
      art: style('.cover .art').position + ' ' + style('.cover .art').marginTop,
      fade: style('.cover .art', '::after').backgroundImage,
      card: style('.carousel').getPropertyValue('--card').trim(),
      storms: columns('.homeStormsBody'),
    },
    // 900 px and below, against 901 px and above.
    900: {
      footer: columns('.footTop'),
      stories: columns('[aria-labelledby="home-island-stories"] .stories'),
      menu: style('.menu').marginLeft,
      saved: style('.savedLink').marginLeft,
      search: style('.searchTrigger').fontSize,
    },
  }
}

for (const { width, zoom, narrow } of [
  { width: 740.5, zoom: 2, narrow: 740 },
  { width: 740.8, zoom: 1.25, narrow: 740 },
  { width: 900.5, zoom: 2, narrow: 900 },
]) {
  const wide = narrow + 1
  test(`the homepage ${width} px wide at ${zoom * 100} percent zoom has the whole layout of ${narrow} or of ${wide} px`, async ({
    page,
  }) => {
    await offline(page)
    const windows = await openWindows(page, '/', [
      { width: narrow, zoom: 1 },
      { width, zoom },
      { width: wide, zoom: 1 },
    ])
    // The middle window is drawn width × zoom pixels wide. It is between the two whole widths,
    // where (max-width: 740px) and (min-width: 741px), say, are both false.
    expect(
      await page
        .locator('iframe')
        .nth(1)
        .evaluate((el) => el.getBoundingClientRect().width),
    ).toBeCloseTo(width * zoom, 1)
    expect(await windows[1].evaluate(isWidth, width)).toBe(true)
    expect(
      await windows[1].evaluate(
        (n) => [
          matchMedia(`(max-width: ${n}px)`).matches,
          matchMedia(`(min-width: ${n + 1}px)`).matches,
        ],
        narrow,
      ),
    ).toEqual([false, false])
    const [below, at, above] = await Promise.all(windows.map((w) => w.evaluate(readLayout)))
    for (const [reading, value] of Object.entries(below[narrow]))
      expect(value, `${reading} differs between ${narrow} and ${wide} px`).not.toEqual(
        above[narrow][reading],
      )
    expect(
      [below[narrow], above[narrow]],
      `the layout at ${width} px is the one at ${narrow} px or at ${wide} px`,
    ).toContainEqual(at[narrow])
  })
}
