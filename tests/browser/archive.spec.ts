import { test, expect } from '@playwright/test'

test('filter the collection, inspect a print and return to its evidence year', async ({ page }) => {
  await page.goto('/archive')
  await expect(page.locator('.printGrid article')).toHaveCount(12)
  await page.getByRole('link', { name: 'Swimming pool', exact: true }).click()
  await expect(page.locator('.printGrid article')).toHaveCount(5)
  await page.getByRole('link', { name: 'Oldest first' }).click()
  await expect(page.locator('.printGrid article').first()).toContainText('1947')
  await page.getByRole('link', { name: /Spectators at a swimming competition/ }).click()
  await expect(page).toHaveURL(/archive\/4604$/)
  await expect(page.getByText('PA 3391')).toBeVisible()
  await page.getByRole('button', { name: 'Enlarge photograph' }).click()
  const viewer = page.getByRole('dialog')
  await viewer.getByRole('button', { name: 'Zoom in' }).click()
  await expect(viewer.getByText('150%')).toBeVisible()
  expect(
    await viewer.getByRole('region').evaluate((el) => el.scrollLeft > 0 && el.scrollTop > 0),
  ).toBe(true)
  await page.keyboard.press('Escape')
  await expect(viewer).not.toBeVisible()
  await page.getByRole('link', { name: 'View in 1930' }).click()
  await expect(page.getByRole('heading', { name: 'Davis Islands Swimming Pool' })).toBeVisible()
  const image = page.locator('.mapPhotos img')
  await expect(image).toHaveAttribute('src', '/archive/4604.jpg')
  await page.getByRole('button', { name: 'Previous photograph' }).click()
  // The 1932 and 1947 pool views cannot be shown in the earlier observation year.
  await expect(image).toHaveAttribute('src', '/archive/4606.jpg')
  await expect(page).toHaveURL(/photo=4606/)
  await page.reload()
  await expect(image).toHaveAttribute('src', '/archive/4606.jpg')
  await page.getByRole('button', { name: 'Today' }).click()
  await expect(page.getByText(/Architecture and deck details/)).toBeVisible()
  await page.getByRole('button', { name: 'Next photograph' }).click()
  await expect(image).toHaveAttribute('src', '/archive/4617.jpg')
  await page.getByRole('button', { name: '1930' }).click()
  await expect(image).toHaveAttribute('src', '/archive/4605.jpg')
  await page.goto('/explore?year=1930&place=roy-jenkins-pool&photo=7769')
  await expect(image).toHaveAttribute('src', '/archive/4605.jpg')
})

test('a phone reader can search the archive and save and remove a photograph, story and place', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/archive')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.getByRole('searchbox').fill('PA 3391')
  await page
    .getByRole('dialog')
    .getByRole('link', { name: /Spectators/ })
    .click()
  for (const link of [
    'Upstairs for a swim',
    'Visit the place record for Roy Jenkins Pool',
    'Saved items',
  ]) {
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Saved', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await page.getByRole('link', { name: link, exact: true }).first().click()
  }
  const entries = page.locator('.saved article')
  await expect(page).toHaveURL(/\/saved$/)
  await expect(entries).toHaveCount(3)
  await page.reload()
  await expect(entries).toHaveCount(3)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  for (const count of [2, 1, 0]) {
    await entries.first().getByRole('button', { name: 'Saved' }).click()
    await expect(entries).toHaveCount(count)
  }
  await expect(page.getByText(/Save places, photographs and stories here/)).toBeVisible()
})
