import { collection } from '@/content/photographs'
import { archivePhotos } from '@/content/photo-archive'
import { directory } from '@/content/directory'
import { stories } from '@/content/stories'
import { houses } from '@/content/houses'
import { chapterHref, chapters, series } from '@/content/creation'
import { chapterHref as interwarHref, chapters as interwarChapters, series as interwar } from '@/content/interwar'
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
    '/tour',
    '/timeline',
    '/stories',
    '/stories/island',
    '/stories/residents',
    '/stories/residents/guidelines',
    '/storms',
    '/houses',
    '/values',
    '/branding',
    '/places',
    '/about',
    '/about/branding',
    '/sources',
    '/village',
    '/village/records',
    '/archive',
    ...collection.map((p) => '/archive/' + p.id),
    ...archivePhotos.map((p) => '/archive/' + p.asset_id),
    ...directory.map((p) => '/places/' + p.slug),
    ...stories.map((s) => '/stories/' + s.slug),
    series.href,
    ...chapters.map(chapterHref),
    interwar.href,
    ...interwarChapters.map(interwarHref),
    afterSeries.href,
    ...afterChapters.map(afterHref),
    ...houses.map((h) => '/houses/' + h.slug),
  ].map((path) => ({ url: new URL(path, origin).href }))
  return [
    ...fixed,
    ...residents.map((s) => ({ url: new URL('/stories/residents/' + s.slug, origin).href, lastModified: s.updatedAt })),
  ]
}
