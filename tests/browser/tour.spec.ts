import { test, expect, type Page } from '@playwright/test'

async function mockPhotos(page: Page) {
  const drawing =
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#d8c9a3"/></svg>'
  await page.route(
    /^https:\/\/(digitalcollections\.hcplc\.org|digitalcommons\.usf\.edu|upload\.wikimedia\.org|thumb\.wikimedia\.org)\//,
    (route) => route.fulfill({ contentType: 'image/svg+xml', body: drawing }),
  )
}

async function mockSpeech(page: Page) {
  await page.addInitScript(() => {
    const spoken: string[] = []
    const synth = {
      speaking: false,
      paused: false,
      pending: false,
      getVoices: () => [{ name: 'Google US English', lang: 'en-US', default: true, localService: true, voiceURI: 'en' }],
      speak(utter: SpeechSynthesisUtterance) {
        spoken.push(utter.text)
        this.speaking = true
        this.paused = false
      },
      cancel() {
        this.speaking = false
        this.paused = false
      },
      pause() {
        this.paused = true
      },
      resume() {
        this.paused = false
      },
      addEventListener() {},
      removeEventListener() {},
    }
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth })
    ;(window as unknown as { __spoken: string[] }).__spoken = spoken
  })
}

test('the tour page is linked from Explore and lists both routes', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/about')
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Explore' }).click()
  await page.locator('#nav-explore').getByRole('link', { name: /Self-guided tour/ }).click()
  await expect(page).toHaveURL(/\/tour/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Walk or ride the island loop/)
  await expect(page.getByRole('button', { name: /Full Island Loop/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Walkable Core/ })).toBeVisible()
})

test('phone tour: route switch, stop steps, maps pins, photos, and audio controls', async ({ page }) => {
  await mockSpeech(page)
  await mockPhotos(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/tour')
  await expect(page.getByRole('heading', { name: /Stop 1: Davis Islands Bridges/ })).toBeVisible()

  const maps = page.getByRole('link', { name: 'Open in Google Maps' }).first()
  await expect(maps).toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=27.93715,-82.46115')
  const box = await maps.boundingBox()
  expect(box!.height).toBeGreaterThanOrEqual(44)

  const photo = page.locator('.tourPhoto img')
  await expect(photo).toHaveAttribute('src', /digitalcollections\.hcplc\.org/)
  await expect(photo).toHaveJSProperty('complete', true)
  expect(await photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  await expect(page.locator('.tourPhoto figcaption')).toContainText('Burgert Brothers')

  await page.getByRole('button', { name: 'Next stop' }).click()
  await expect(page.getByRole('heading', { name: /Stop 2: Tampa General Hospital/ })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open in Google Maps' }).first()).toHaveAttribute(
    'href',
    'https://www.google.com/maps/search/?api=1&query=27.938062,-82.458738',
  )

  await page.getByRole('button', { name: /Walkable Core/ }).click()
  await page.getByRole('navigation', { name: 'Jump to a stop' }).getByRole('button', { name: /Stop 10:/ }).click()
  await page.getByRole('button', { name: 'Next stop' }).click()
  await expect(page.getByRole('heading', { name: /Stop 15: East Davis Boulevard Village/ })).toBeVisible()
  await expect(page.locator('.tourPhoto img')).toHaveAttribute('src', '/stories/village/1938-village.jpg')
  await expect.poll(() => page.locator('.tourPhoto img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  await expect(page.getByRole('navigation', { name: 'Jump to a stop' }).getByRole('button')).toHaveCount(14)

  await page.getByRole('button', { name: /Full Island Loop/ }).click()
  await expect(page.getByRole('navigation', { name: 'Jump to a stop' }).getByRole('button')).toHaveCount(18)

  await page.getByRole('button', { name: 'Play audio' }).click()
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
  await page.getByRole('button', { name: '1.25x' }).click()
  await expect(page.getByRole('button', { name: '1.25x' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByText('Read audio transcript').click()
  await expect(page.locator('.tourTranscript p')).toContainText('Bay Isle Commercial Building')
  await page.getByRole('button', { name: 'Restart' }).click()
  await page.getByRole('button', { name: 'Pause' }).click()
  await expect(page.getByRole('button', { name: 'Play audio' })).toBeVisible()

  await page.getByRole('button', { name: 'Mark as visited' }).click()
  await expect(page.getByRole('button', { name: 'Visited' })).toBeVisible()

  await page.getByText('Show route map').click()
  await expect(page.getByRole('img', { name: /Schematic map of the tour stops/ })).toBeVisible()

  await page.getByRole('button', { name: 'Previous stop' }).click()
  const play = page.getByRole('button', { name: 'Play audio' })
  expect((await play.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('private residential stops keep the street-only note', async ({ page }) => {
  await mockPhotos(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/tour#stop-5')
  await expect(page.getByRole('heading', { name: /Stop 5:/ })).toBeVisible()
  await expect(page.locator('.tourStop .tourPrivate')).toContainText('public street and sidewalk')
  await page.goto('/tour#stop-8')
  await expect(page.getByRole('heading', { name: /Stop 8:/ })).toBeVisible()
  await expect(page.locator('.tourStop .tourPrivate')).toContainText('public street and sidewalk')
})
