import { expect, test } from '@playwright/test'

test('the C-17 event panel shows the landing videos and the existing story', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?place=c-17-wrong-airport-landing-2012')
  await expect(page.getByRole('heading', { name: 'C-17 landing at Peter O. Knight Airport' })).toBeVisible()
  const videos = page.locator('[data-linked-videos="c-17-wrong-airport-landing-2012"]')
  await expect(videos).toBeVisible()
  await videos.getByRole('button', { name: /Play Air Force plane lands on wrong airstrip/ }).click()
  await expect(videos.locator('iframe')).toHaveAttribute(
    'src',
    'https://www.youtube-nocookie.com/embed/sHMhClzfoi8?autoplay=1',
  )
  await expect(videos.getByRole('link', { name: /Air Force plane lands on wrong airstrip/ })).toHaveAttribute(
    'href',
    'https://www.youtube.com/watch?v=sHMhClzfoi8',
  )
  await expect(videos.getByRole('link', { name: /on the ground|Globemaster III at Peter O/ })).toHaveAttribute(
    'href',
    'https://www.youtube.com/watch?v=y1Hp6IHFsZo',
  )
  await expect(videos.getByRole('link', { name: /taking off from Peter O. Knight/ })).toHaveAttribute(
    'href',
    'https://www.youtube.com/watch?v=805M1svwp_8',
  )
  await expect(page.getByRole('link', { name: /Read the story: The day a giant jet landed/ })).toHaveAttribute(
    'href',
    '/stories/an-airport-on-the-bay',
  )
})

test('the C-17 story keeps its Aviationist link and adds the YouTube clips', async ({ page }) => {
  await page.goto('/stories/an-airport-on-the-bay')
  await expect(page.getByRole('link', { name: /Watch the C-17 leave Davis Islands/ })).toHaveAttribute(
    'href',
    'https://theaviationist.com/2012/07/21/video-c17-departs-tampa/',
  )
  const videos = page.locator('[data-linked-videos="an-airport-on-the-bay"]')
  await videos.getByRole('button', { name: /Play Air Force plane lands on wrong airstrip/ }).click()
  await expect(videos.locator('iframe')).toHaveAttribute(
    'src',
    'https://www.youtube-nocookie.com/embed/sHMhClzfoi8?autoplay=1',
  )
  await expect(page.getByRole('link', { name: 'Visit the event record for this landing' })).toHaveAttribute(
    'href',
    '/places/c-17-wrong-airport-landing-2012',
  )
  await expect(page.getByRole('link', { name: 'See the landing on the map' })).toHaveAttribute(
    'href',
    '/explore?place=c-17-wrong-airport-landing-2012',
  )
})

test('the storm page shows the Helene surge video and the related flood links', async ({ page }) => {
  await page.goto('/storms')
  await page.getByRole('link', { name: 'The water on camera' }).click()
  const footage = page.locator('#footage')
  await expect(footage.locator('#footageTitle')).toHaveText('The water on camera')
  await footage.getByRole('button', { name: /Play Home destroyed by fire as storm surge/ }).click()
  await expect(footage.locator('iframe')).toHaveAttribute(
    'src',
    'https://www.youtube-nocookie.com/embed/MuedK00hTUs?autoplay=1',
  )
  await expect(
    footage.getByRole('link', { name: /Home destroyed by fire as storm surge inundates Davis Islands/ }),
  ).toHaveAttribute('href', 'https://www.youtube.com/watch?v=MuedK00hTUs')
  await expect(footage.getByRole('link', { name: /Fire during Helene destroys home/ })).toHaveAttribute(
    'href',
    'https://www.fox13news.com/video/1523430',
  )
  await expect(footage.getByRole('link', { name: /Davis Islands flooding drone video/ })).toHaveAttribute(
    'href',
    'https://www.youtube.com/watch?v=x3FVAEMUIQs',
  )
})

test('clicking the Peter O. Knight pin links the 1948 Betty Skelton excerpt', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?landmark=peter-o-knight-airport')
  const drawer = page.locator('[data-landmark-drawer="peter-o-knight-airport"]')
  await expect(drawer).toBeVisible()
  const videos = drawer.locator('[data-linked-videos="peter-o-knight-airport"]')
  await expect(videos.getByRole('link', { name: /Betty Skelton Day/ })).toHaveAttribute(
    'href',
    'https://www.youtube.com/watch?v=7gAIx_k2Gx0',
  )
  await expect(videos.getByRole('link', { name: /full film at Florida Memory/ })).toHaveAttribute(
    'href',
    'https://floridamemory.com/items/show/232397',
  )
})
