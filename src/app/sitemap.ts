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
    ...places.map((p) => '/places/' + p.slug),
    ...stories.map((s) => '/stories/' + s.slug),
  ].map((path) => ({
    url: new URL(path, process.env.NEXT_PUBLIC_SITE_URL ?? 'https://davisislandsproject.com').href,
  }))
}
