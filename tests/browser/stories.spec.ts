import { expect, test } from '@playwright/test'

test.use({ javaScriptEnabled: false })
for (const width of [1440, 390, 320]) {
  test('all stories and evidence can be read without scripts at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.route('https://digitalcollections.hcplc.org/iiif/**', (route) => route.abort())
    await page.goto('/stories/island')
    const links = page.locator('.stories h2 a')
    await expect(links).toHaveCount(13)
    await expect(links.first()).toContainText('disappearance of developer D. P. Davis')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    const paths = await links.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')))
    expect(new Set(paths).size).toBe(13)
    await links.first().click()
    for (const path of paths) {
      await expect(page).toHaveURL(new URL(path!, page.url()).href)
      if (path?.endsWith('/davis-islands-coliseum')) {
        await expect(page.locator('figure')).toHaveCount(4)
        await expect(page.locator('a[rel~=license]')).toHaveCount(2)
        await expect(page.locator('.passage').last()).toContainText('little roof')
      }
      if (path?.endsWith('/helen-wainwright')) {
        await expect(page.locator('figure')).toHaveCount(3)
        await expect(
          page.locator('h2').filter({ hasText: 'Four hours and fifty minutes' }),
        ).toBeVisible()
      }
      if (path?.endsWith('/1954-city-auction')) {
        await expect(page.locator('.storyArt circle[stroke]')).toHaveCount(73)
        await expect(page.locator('.storyArt circle[fill="none"]')).toHaveCount(17)
        await expect(page.locator('.passage').last()).toContainText('unconfirmed')
      }
      if (path?.endsWith('/an-airport-on-the-bay')) {
        await expect(page.locator('figure')).toHaveCount(3)
        await expect(page.locator('.passage').first()).toContainText('MacDill')
        await expect(page.locator('.passage').last()).toContainText('December 6')
      }
      const passages = page.locator('.passage')
      expect(await passages.count()).toBeGreaterThanOrEqual(3)
      for (const passage of await passages.all()) {
        await expect(passage.locator(':scope > p').first()).toBeVisible()
        await passage.locator('summary').click()
        await expect(passage.locator('[data-source-id]').first()).toBeVisible()
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path!).toBe(width)
      await page.locator('.nextEssay').click()
    }
    // Without scripts the header's Stories is a link to the overview.
    await expect(page.locator('header [data-nav-group="stories"] a.navGroupButton')).toHaveAttribute('href', '/stories')
    await expect(page).toHaveURL(/disappearance-of-d-p-davis$/)
    await expect(page.locator('figure')).toHaveCount(7)
    await expect(page.locator('.passage').last()).toContainText('George R. Davis')
    await page.locator('#main').getByRole('link', { name: 'Island Stories', exact: true }).click()
    await page.getByRole('link', { name: /Roy Jenkins Pool/ }).click()
    await expect(page).toHaveURL(/upstairs-for-a-swim$/)
    await expect(page.locator('.passage').first()).toContainText('1929')
    await page.getByRole('link', { name: /Visit the place record for Roy Jenkins/ }).click()
    await expect(page.locator('[data-claim-id="clm-8201"]')).toContainText('1929')
  })
}
