import { expect, type Page } from '@playwright/test'

/** The island's ruler of years (src/components/year-ruler.tsx): the marks for the years with a dated record. */
export const records = (page: Page) => page.getByRole('group', { name: 'Years with dated records' })
/**
 * What a marked year is called on the ruler (markName in src/components/ruler-motion.ts): the year where the year
 * is written, `1926` or `Today`. A year that follows a marked year is written as its last two figures and named by
 * them and then by the year, `27: 1927`. Which years those are depends on the records, so this takes either.
 */
export const yearName = (year: string) =>
  /^\d{4}$/.test(year) ? new RegExp(`^(?:${year.slice(2)}: )?${year}$`) : new RegExp(`^${year}$`)
/** One of those years, by the year: `1927`, or `Today`. */
export const record = (page: Page, year: string) => records(page).getByRole('button', { name: yearName(year) })
/**
 * Opens a year with a dated record, for a test of something else. The ruler is longer than the
 * screen and may have the year out of sight, so this presses the button where it is; how a reader
 * gets there is checked in year-ruler.spec.ts.
 */
export const toRecord = (page: Page, year: string) => record(page, year).dispatchEvent('click')

/** The bar at the foot of a phone's screen, with Places, Time and Layers. */
export const sheets = (page: Page) => page.getByRole('navigation', { name: 'Map sheets' })
/** On a phone the years and the time of day are in the Time sheet: opens it, once the map is there. */
export async function openTime(page: Page) {
  await expect(page.getByRole('button', { name: 'Map help' })).toBeVisible()
  await sheets(page).getByRole('button', { name: /^Time/ }).click()
  await expect(page.locator('.legend > .timeDock')).toBeVisible()
}
