import { collection } from '@/content/photographs'
import { places } from '@/content/records'
import { stories } from '@/content/stories'
export default function sitemap() {
  return [
    '/',
    '/explore',
    '/village',
    '/stories',
    '/places',
    '/about',
    '/sources',
    '/village/records',
    '/archive',
    '/community',
    ...collection.map((p) => '/archive/' + p.id),
    ...places.map((p) => '/places/' + p.slug),
    ...stories.map((s) => '/stories/' + s.slug),
  ].map((path) => ({
    url: new URL(path, process.env.NEXT_PUBLIC_SITE_URL ?? 'https://davisislandsproject.com').href,
  }))
}
