import { collection } from '@/content/photographs'
import { places } from '@/content/records'
import { stories } from '@/content/stories'
import { houses } from '@/content/houses'
import { chapterHref, chapters, series } from '@/content/creation'
import { chapterHref as afterHref, chapters as afterChapters, series as afterSeries } from '@/content/after-1945'
import { sitemapStories } from '@/resident-stories/queries'

// Resident stories join as editors publish them (the cache is cleared on every change).
export const revalidate = 600

export default async function sitemap() {
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://davisislandsproject.com'
  const residents = await sitemapStories()
  const fixed = [
    '/',
    '/explore',
    '/village',
    '/stories',
    '/stories/residents',
    '/storms',
    '/houses',
    '/values',
    '/branding',
    '/places',
    '/about',
    '/sources',
    '/village/records',
    '/archive',
    ...collection.map((p) => '/archive/' + p.id),
    ...places.map((p) => '/places/' + p.slug),
    ...stories.map((s) => '/stories/' + s.slug),
    series.href,
    ...chapters.map(chapterHref),
    afterSeries.href,
    ...afterChapters.map(afterHref),
    ...houses.map((h) => '/houses/' + h.slug),
  ].map((path) => ({ url: new URL(path, origin).href }))
  return [
    ...fixed,
    ...residents.map((s) => ({ url: new URL('/stories/residents/' + s.slug, origin).href, lastModified: s.updatedAt })),
  ]
}
