import { collection } from '@/content/photographs'
import { places } from '@/content/records'
import { stories } from '@/content/stories'
import { houses } from '@/content/houses'
import { chapterHref, chapters, series } from '@/content/creation'
export default function sitemap() {
  return [
    '/',
    '/explore',
    '/village',
    '/stories',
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
    ...houses.map((h) => '/houses/' + h.slug),
  ].map((path) => ({
    url: new URL(path, process.env.NEXT_PUBLIC_SITE_URL ?? 'https://davisislandsproject.com').href,
  }))
}
