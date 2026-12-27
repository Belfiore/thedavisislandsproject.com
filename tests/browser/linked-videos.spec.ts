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
  await expect(page.getByRole('link', { name: /Read the story: An Air Force C-17 lands at Peter O. Knight Airport/ })).toHaveAttribute(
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
  await page.getByRole('link', { name: 'Video of the flooding' }).click()
  const footage = page.locator('#footage')
  await expect(footage.locator('#footageTitle')).toHaveText('Video of the flooding')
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
  await expect(footage.getByRole('link', { name: /Hurricane Helene aftermath on Davis Islands/ })).toHaveAttribute(
    'href',
    'https://www.youtube.com/watch?v=BKk9L506uC4',
  )
  await expect(
    footage.getByRole('link', { name: /Davis Islands near downtown Tampa a ghost town ahead of Hurricane Milton/ }),
  ).toHaveAttribute('href', 'https://www.youtube.com/watch?v=POxV27_f1rk')
  await expect(
    footage.getByRole('link', { name: /Davis Islands Residents Reflect on ‘Scariest Night’ One Year After Hurricane Helene/ }),
  ).toHaveAttribute('href', 'https://www.youtube.com/watch?v=P5MrZAt1TYU')
  await expect(footage.getByRole('link', { name: /Drone video shows flooding on Tampa’s Davis Islands/ })).toHaveAttribute(
    'href',
    'https://www.youtube.com/watch?v=a2OtfbjWlNM',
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
  await expect(
    videos.getByRole('link', { name: /Action Air 1: Remains of crashed plane near the runway/ }),
  ).toHaveAttribute('href', 'https://www.youtube.com/watch?v=1184ZHL8LNM')
  await expect(
    videos.getByRole('link', { name: /I-Team: Peter O. Knight Airport has history of fatal crashes/ }),
  ).toHaveAttribute('href', 'https://www.youtube.com/watch?v=_WWA46_wKxs')
  await expect(videos.getByRole('button', { name: /Play Action Air 1/ })).toHaveCount(0)
})

test('the East Davis story and the Village pin link the 2024 history tour', async ({ page }) => {
  await page.goto('/stories/east-davis-boulevard')
  const storyVideos = page.locator('[data-linked-videos="east-davis-boulevard"]')
  await expect(storyVideos.getByRole('link', { name: /Touring through the history of Davis Islands/ })).toHaveAttribute(
    'href',
    'https://www.youtube.com/watch?v=6jgbKJsxcig',
  )
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/explore?landmark=the-village-east-davis-blvd')
  const drawer = page.locator('[data-landmark-drawer="the-village-east-davis-blvd"]')
  await expect(drawer).toBeVisible()
  await expect(
    drawer.locator('[data-linked-videos="the-village-east-davis-blvd"]').getByRole('link', {
      name: /Touring through the history of Davis Islands/,
    }),
  ).toHaveAttribute('href', 'https://www.youtube.com/watch?v=6jgbKJsxcig')
})

test('the origins story and Creation series link the Then and Now film', async ({ page }) => {
  await page.goto('/stories/making-the-islands')
  const storyVideos = page.locator('[data-linked-videos="making-the-islands"]')
  await storyVideos.getByRole('button', { name: /Play Tampa Built These Islands From the Bay/ }).click()
  await expect(storyVideos.locator('iframe')).toHaveAttribute(
    'src',
    'https://www.youtube-nocookie.com/embed/QnYfsDXZsrs?autoplay=1',
  )
  await page.goto('/stories/creation-1924-1926')
  await expect(
    page.locator('[data-linked-videos="creation-1924-1926"]').getByRole('link', {
      name: /Tampa Built These Islands From the Bay/,
    }),
  ).toHaveAttribute('href', 'https://www.youtube.com/watch?v=QnYfsDXZsrs')
})

test('36 Columbia Drive and the 1926 bust story link the 2024 house visit', async ({ page }) => {
  await page.goto('/houses/36-columbia-dr')
  const houseVideos = page.locator('[data-linked-videos="36-columbia-dr"]')
  await expect(houseVideos.getByRole('link', { name: /Historic home on Davis Islands now for sale/ })).toHaveAttribute(
    'href',
    'https://www.youtube.com/watch?v=bJNE1IAj_Jk',
  )
  await page.goto('/stories/1926-real-estate-bust')
  await expect(
    page.locator('[data-linked-videos="1926-real-estate-bust"]').getByRole('link', {
      name: /Historic home on Davis Islands now for sale/,
    }),
  ).toHaveAttribute('href', 'https://www.youtube.com/watch?v=bJNE1IAj_Jk')
})
