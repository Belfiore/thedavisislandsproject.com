import { Suspense } from 'react'
import { Directory, DirectoryFallback, type Row } from '@/components/directory'
import { categories, directory, evidenceOf, gazetteerLoaded, mapHref, searchText } from '@/content/directory'
import './places.css'

export const metadata = {
  title: 'Places',
  description:
    'Every park, ballfield, basin, hotel, club, school, church, business, historical event and lost place on Davis Islands that the research has found, with its years, address, evidence and sources.',
  alternates: { canonical: '/places' },
}

const rows: Row[] = directory.map((e) => ({
  id: e.id,
  slug: e.slug,
  name: e.name,
  aliases: e.aliases,
  address: e.address,
  years: e.slug === 'peter-o-knight-airport' ? '1930s to present' : e.years,
  category: e.category,
  status: e.status,
  lostNote: e.lostNote,
  evidence: evidenceOf(e),
  map: mapHref(e),
  text: searchText(e),
}))

export default function Places() {
  const props = { rows, categories }
  return (
    <section className="wrap collection placesPage">
      <p className="eyebrow">A neighborhood directory</p>
      <h1>Places</h1>
      <p className="deck">
        Parks, ballfields, basins, hotels, clubs, schools, churches, businesses, historical events and the places the island has lost,
        each with its years, its address and the evidence behind it.
        {!gazetteerLoaded && ' The full research gazetteer is not in this build yet, so only the site’s own place records are listed.'}
      </p>
      <Suspense fallback={<DirectoryFallback {...props} />}>
        <Directory {...props} />
      </Suspense>
      <p className="pdCredit">
        Positions from cited county parcels, OpenStreetMap (© OpenStreetMap contributors) and USGS place names. A place
        without a sourced position has no map link.
      </p>
    </section>
  )
}
