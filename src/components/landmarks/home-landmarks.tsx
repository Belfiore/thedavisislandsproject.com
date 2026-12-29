// The home page's landmarks, as the server reads them. The pins and cards are Client Components
// (home.tsx): a press opens the story drawer in place. Here the catalog is read on the server and
// each is handed the few fields it prints, as plain rows, so neither the landmark index nor the
// records it joins are in the home page's script, or in what every other page fetches ahead for
// its link home. This file has no 'use client', and must not gain one.
import type { ReactNode } from 'react'
import { Building2, Landmark, Plane, Store, Waves } from 'lucide-react'
import { catalog, exploreHref, landmarkBySlug, type CatalogLandmark } from '@/content/landmark-catalog'
import { HeroPin, LandmarkBand, type CardLandmark, type PinLandmark } from './home'
export { LandmarkHost } from './home'

const pinRow = (l: CatalogLandmark): PinLandmark => ({
  slug: l.slug,
  name: l.name,
  status: l.status,
  year_built: l.year_built,
  year_demolished: l.year_demolished,
  era_label: l.era_label,
  href: exploreHref(l.slug),
})
const cardRow = (l: CatalogLandmark): CardLandmark => ({
  ...pinRow(l),
  address: l.address,
  pin_summary: l.pin_summary,
  cover: l.cover && {
    thumb_url: l.cover.thumb_url,
    image_url: l.cover.image_url,
    caption: l.cover.caption,
    year: l.cover.year,
    credit_line: l.cover.credit_line,
  },
})

const heroPins: { slug: string; className: string; icon: ReactNode; label?: string; phone: boolean }[] = [
  { slug: 'roy-jenkins-pool', className: 'swim', icon: <Waves size={17} />, label: 'Roy Jenkins Pool', phone: true },
  { slug: 'merry-makers-club', className: 'club', icon: <Building2 size={15} />, label: 'Merry Makers Club', phone: false },
  { slug: 'the-village-east-davis-blvd', className: 'shops', icon: <Store size={16} />, label: 'The Village', phone: true },
  { slug: 'davis-islands-coliseum', className: 'coliseum', icon: <Landmark size={15} />, phone: false },
  { slug: 'peter-o-knight-airport', className: 'air', icon: <Plane size={16} />, label: 'Peter O. Knight Airport', phone: true },
]
/**
 * Five pins on a wide screen and three on a phone, placed by hand over the illustration: it is an
 * artist's view, not the map, so a pin marks roughly where the place is drawn. The one lost
 * landmark is a ghost.
 */
export function HeroPins() {
  return (
    <>
      {heroPins.map(({ slug, ...pin }) => (
        <HeroPin key={slug} landmark={pinRow(landmarkBySlug(slug)!)} {...pin} />
      ))}
    </>
  )
}

// North to south, as research ordered them for the hero, with the lost ones where they stood.
const featured = catalog
  .filter((l) => l.hero_featured)
  .sort((a, b) => b.point[1] - a.point[1])
  .map(cardRow)

/** "Iconic Places & Lost Landmarks": the ten featured landmarks, with their archival photographs. */
export function IconicPlaces() {
  return <LandmarkBand landmarks={featured} total={catalog.length} />
}
