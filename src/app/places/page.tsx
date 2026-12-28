import { Suspense } from 'react'
import { Directory, DirectoryFallback, type Row } from '@/components/directory'
import { categories, directory, mapHref, searchText } from '@/content/directory'
import './places.css'

export const metadata = {
  title: 'Places',
  description:
    'A directory of Davis Islands: parks, ballfields, hotels, clubs, schools, churches, shops, historical events and the places that are gone.',
  alternates: { canonical: '/places' },
}

const rows: Row[] = directory.map((e) => ({
  id: e.id,
  slug: e.slug,
  name: e.name,
  aliases: e.aliases,
  address: e.address,
  years: e.years,
  category: e.category,
  status: e.status,
  lostNote: e.lostNote,
  map: mapHref(e),
  text: searchText(e),
}))

export default function Places() {
  const props = { rows, categories }
  return (
    <section className="wrap collection placesPage">
      <h1>Places</h1>
      <p className="deck">
        The parks, hotels, clubs, schools, churches and shops of Davis Islands, the events that happened here, and the places that
        are gone.
      </p>
      <Suspense fallback={<DirectoryFallback {...props} />}>
        <Directory {...props} />
      </Suspense>
      <p className="pdCredit">
        Map locations come from county property records, OpenStreetMap (© OpenStreetMap contributors) and the U.S. Geological
        Survey.
      </p>
    </section>
  )
}
