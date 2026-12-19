import type { Point } from '@/atlas/geo'
import { building, units, claim, occupancies } from './evidence'
export { archiveUrl, photos, type PhotoId } from './photographs'
export interface Period {
  from?: number
  until?: number
}
export type Place = {
  id: string
  slug: string
  name: string
  kind: string
  address: string
  point: Point
  building?: number
  areas?: number[]
  photo?: number
  district?: boolean
  label?: 'below' | 'high' | 'right'
  researchId?: string
  gap: string
  sections: string[]
  aliases?: string[]
  /**
   * A directory place whose record holds from this year on: an event, from the year it happened. The
   * site's own places have records by year instead, and leave it unset.
   */
  since?: number
}
// P ids remain browser and contribution keys. Numeric building IDs are OSM ways,
// independent of the catalog's building IDs and its historical observations.
const poolNames = building('bld-0010').name.split(' (later ')
export const places: Place[] = [
  {
    id: 'P001',
    researchId: 'bld-0010',
    slug: 'roy-jenkins-pool',
    name: poolNames[1].replace(')', ''),
    aliases: [poolNames[0]],
    kind: 'Swimming pool',
    address: '154 Columbia Drive',
    point: [-82.45471, 27.92929],
    building: 775139314,
    areas: [775139318, 775139319],
    gap: 'When was the first public swim? We’re looking for an opening notice or a dated program.',
    sections: ['clm-8201', 'clm-8204', 'clm-8205', 'clm-8208'],
  },
  {
    id: 'P002',
    researchId: 'bld-0005',
    slug: 'bay-isle-building',
    name: building('bld-0005').name.split(',')[0],
    aliases: ['Bay Isle Building'],
    kind: 'The Village',
    address: units[0].addresses[0].address,
    point: [-82.45358, 27.92626],
    building: 522963677,
    photo: 7769,
    label: 'below',
    district: true,
    gap: 'Unknown · Individual shop boundaries. Businesses seen at this address are listed in the Village record.',
    sections: ['cfl-0012', 'clm-0101', 'clm-0073', 'clm-0102'],
  },
  {
    id: 'P003',
    researchId: 'bld-0012',
    slug: 'peter-o-knight-airport',
    name: building('bld-0012').name.replace(' administration building', ''),
    kind: 'Aviation',
    address: 'South end of Davis Islands',
    point: [-82.44933, 27.9155],
    gap: 'Unknown · We still need a dated plan to locate the original terminal.',
    sections: ['cfl-0014', 'clm-0049'],
  },
  {
    id: 'P004',
    slug: '232-east-davis',
    name: '232 East Davis Boulevard',
    kind: 'The Village',
    address: '232 East Davis Boulevard',
    point: [-82.4535954, 27.9266019],
    building: 522963681,
    district: true,
    label: 'right',
    gap: 'Unknown · Unit boundaries and a verified construction date. Businesses seen at this address are listed in the Village record.',
    sections: [],
  },
  {
    id: 'P005',
    slug: '230-east-davis',
    name: '230 East Davis Boulevard',
    kind: 'The Village',
    address: '230 East Davis Boulevard',
    point: [-82.45377, 27.92668],
    building: 522963684,
    district: true,
    label: 'high',
    gap: 'Unknown · Unit boundaries and a verified construction date. Businesses seen at this address are listed in the Village record.',
    sections: [],
  },
]
export const [pool, bay, airport] = places
export const placeBySlug = (slug: string) => places.find((p) => p.slug === slug)
export const release = {
  asOf: 2026,
  geometry: { from: 2026, until: 2027 },
  past: [1879, 1921, 1926, 1927, 1928, 1938, 1952],
}
export const present = release.asOf
export const yearStops = [...release.past, present]
export function inPeriod(period: Period, year: number) {
  return (
    (period.from !== undefined || period.until !== undefined) &&
    (period.from ?? -Infinity) <= year &&
    year < (period.until ?? Infinity)
  )
}
// Historical markers indicate evidence for the year, never an assumed continuous tenancy.
export function recordAt(p: Place, year: number) {
  if (inPeriod(release.geometry, year)) return p
  if (p.since !== undefined && year >= p.since) return p
  if (
    p === bay &&
    [claim('clm-0100'), claim('clm-0101')].some((c) => c.start?.slice(0, 4) === String(year))
  )
    return p
  return undefined
}
export const mapUrl = (p: Place, year = present) => '/explore?place=' + p.slug + '&year=' + year
export function findPlaces(query: string) {
  const normalize = (txt: string) =>
    txt
      .toLowerCase()
      .replace(/\b(east|e)\b/g, 'e')
      .replace(/boulevard/g, 'blvd')
      .replace(/drive/g, 'dr')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
  return places.filter((p) =>
    normalize(
      [
        p.name,
        p.address,
        p.kind,
        ...(p.aliases ?? []),
        ...occupancies.filter((o) => o.buildingId === p.researchId).map((o) => o.name),
      ].join(' '),
    ).includes(normalize(query)),
  )
}
