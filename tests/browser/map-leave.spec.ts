import { test, expect, type Page } from '@playwright/test'

// Leaving the 3D map. A browser allows a page only so many graphics contexts, and each keeps its drawing buffer on
// the card for as long as it lives. The map deleted what it had made when its page was left, but kept the context
// itself until the browser next collected its garbage, which it does when the page's own memory fills and not when
// the card's does. Now a canvas that has gone with its page gives its context up at once, as the storm replay's
// does, and a reader who comes back is given a new canvas and a new context.

const quiet = 'life=0&at=fixed&atlaslevel=3&pins=0&events=0'

type Made = { lost: boolean; on: boolean }
const made = (page: Page) => page.evaluate(() => (window as unknown as { __made: () => Made[] }).__made())

/** Keeps every graphics context the page makes, from before its first script, and says of each whether it is lost and whether its canvas is still on the page. */
async function watch(page: Page) {
  await page.addInitScript(() => {
    const held: (WebGLRenderingContext | WebGL2RenderingContext)[] = []
    const real = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) => unknown
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      const context = real.call(this, kind, ...rest)
      if (context && (kind === 'webgl2' || kind === 'webgl') && !held.includes(context as WebGL2RenderingContext)) held.push(context as WebGL2RenderingContext)
      return context
    } as typeof HTMLCanvasElement.prototype.getContext
    ;(window as unknown as { __made: () => { lost: boolean; on: boolean }[] }).__made = () => held.map((gl) => ({ lost: gl.isContextLost(), on: (gl.canvas as HTMLCanvasElement).isConnected }))
  })
}

async function ready(page: Page) {
  await expect(page.getByRole('button', { name: 'Reset view' })).toBeVisible({ timeout: 30000 })
  await expect(page.locator('.mapState')).toHaveCount(0, { timeout: 30000 })
}

test('The map gives its graphics context back when its page is left, and draws on a new one when the reader comes back', async ({ page }) => {
  await page.route(/digitalcollections\.hcplc\.org|wikimedia\.org|digitalcommons\.usf\.edu|archive\.org/, (r) => r.abort())
  await page.setViewportSize({ width: 1440, height: 900 })
  await watch(page)
  await page.goto('/explore?' + quiet)
  await ready(page)
  const open = await made(page)
  // One context, on the page and drawing.
  expect(open.filter((c) => c.on)).toEqual([{ lost: false, on: true }])

  // Away by the site's own link: the page is not loaded again, so what the map leaves behind stays in this page.
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'About' }).click()
  await expect(page).toHaveURL(/\/about$/)
  await expect(page.locator('.stage canvas')).toHaveCount(0)
  // Every context the map made is given up without waiting for a collection. This test holds each one, so none
  // could have been collected: a context that is not lost here would still be holding its buffers.
  await expect.poll(async () => (await made(page)).slice(0, open.length).every((c) => c.lost && !c.on), { timeout: 10000 }).toBe(true)

  // Back again: a new canvas and a new context, which draws.
  await page.goBack()
  await expect(page).toHaveURL(/\/explore/)
  await ready(page)
  const again = await made(page)
  expect(again.length).toBeGreaterThan(open.length)
  expect(again.filter((c) => c.on)).toEqual([{ lost: false, on: true }])
  await expect(page.locator('.mapState')).toHaveCount(0)
})
