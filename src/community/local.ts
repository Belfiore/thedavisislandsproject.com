import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { localEdition } from './edition'

// For the two pages of the local edition. Both questions are settled when the page is asked for,
// never when the site is built, so one build serves a host (closed) and this computer (open).
async function open() {
  await connection()
  return localEdition()
}
/** Answers 404 anywhere but the local edition. Call it first. */
export async function localOnly() {
  if (!(await open())) notFound()
}
/** The page's title and tags, kept off the 404 a host sends so it reads like any missing page. */
export const localTitle = (metadata: Metadata) => async () => ((await open()) ? metadata : {})
