import type { Point } from '@/atlas/geo'

export const sources = {
  pool: [
    'City of Tampa · Pool reopening, July 2025',
    'https://www.tampa.gov/news/2025-07/roy-jenkins-pool-reopens-hurricane-repairs-update-170466',
  ],
  art: [
    'City of Tampa · Cero Plus Nager',
    'https://www.tampa.gov/sites/default/files/content/files/migrated/roy_jenkins-cero_plus_nager.pdf',
  ],
  swim: [
    'Davis Islands Civic Association · Davis Islands Swimming Pool',
    'https://dicivic.org/davis-islands-swimming-pool',
  ],
  meet: [
    'Burgert Brothers · Swimming competition, February 15, 1930',
    'https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/4604',
  ],
  village: [
    'Davis Islands Civic Association · Davis Islands in the 1950s',
    'https://dicivic.org/davis-islands-in-the-1950s',
  ],
  plane: [
    'Davis Islands Civic Association · Then and Now',
    'https://dicivic.org/tampa-general-and-peter-o-knight-airport-then-and-now',
  ],
  city: ['City of Tampa · Davis Islands', 'https://www.tampa.gov/neighborhoods/davis-islands'],
  pharmacy: [
    'Davis Islands Pharmacy · Official site, checked December 15, 2026',
    'https://davisislandspharmacy.com/',
  ],
}
export type Source = keyof typeof sources
export const photos = {
  4262: ['The islands taking shape, looking north', 'February 13, 1926'],
  4604: ['Spectators at a swimming competition', 'February 15, 1930'],
  4617: ['A diver above the garden entrance', 'June 1932'],
  1980: ['A day at the pool', 'June 1, 1947'],
  7768: ['The Bay Isle arcade from across the street', 'February 28, 1952'],
  5414: ['Aerial view of the Davis Islands Yacht Basin', 'Spring 1956'],
  4606: ['The pool entrance seen from the garden', 'October 10, 1930'],
  4605: ['Swimmers on the upper deck', 'October 10, 1930'],
  7769: ['The Bay Isle Building on East Davis Boulevard', 'February 28, 1952'],
  5396: ['An airplane outside the airport administration building', 'April 1939'],
  2390: ['Dredging on Davis Islands, looking north', 'June 12, 1927'],
  4205: ['The airport and downtown Tampa from above', 'July 19, 1939'],
}
export type PhotoId = keyof typeof photos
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
  photo?: PhotoId
  overview: string
  gap: string
  district?: boolean
  label?: 'below' | 'high' | 'right'
  records: (Period & { name: string; summary: string; source: Source; photo?: PhotoId })[]
  dates: [date: string, text: string, source: Source, eventId: string, photo?: PhotoId][]
}
export const places: Place[] = [
  {
    id: 'P001',
    slug: 'roy-jenkins-pool',
    name: 'Roy Jenkins Pool',
    kind: 'Swimming pool',
    address: '154 Columbia Drive',
    point: [-82.45471, 27.92929],
    building: 775139314,
    areas: [775139318, 775139319],
    photo: 4606,
    overview:
      'A swimming pool with a view. Walk up from Columbia Drive and the water is on the second floor. Generations of Tampa swimmers have known this deck by two different names.',
    gap: 'We’re looking for dated plans of the original pool deck and documentation of the first public swim.',
    records: [
      {
        from: 1929,
        until: 1965,
        name: 'Davis Islands Swimming Pool',
        summary: 'Built in 1929, the island’s swimming pool carried the neighborhood’s name.',
        source: 'pool',
        photo: 4605,
      },
      {
        from: 1965,
        until: 2014,
        name: 'Roy Jenkins Pool',
        summary:
          'The city renamed the pool for Roy E. Jenkins, a champion of water safety for young swimmers.',
        source: 'pool',
      },
      {
        from: 2014,
        until: 2025,
        name: 'Roy Jenkins Pool',
        summary:
          'The 2014 renovation kept the upstairs pool deck and added an elevator and public art.',
        source: 'art',
      },
      {
        from: 2025,
        name: 'Roy Jenkins Pool',
        summary:
          'In July 2025 the city reported that swimmers had returned after nine months of hurricane repairs.',
        source: 'pool',
      },
    ],
    dates: [
      ['1929', 'Built for $75,000 as the Davis Islands Swimming Pool.', 'pool', 'E001'],
      [
        '1930',
        'On February 15, spectators lined the deck for a swimming competition.',
        'meet',
        'E011',
        4604,
      ],
      ['1965', 'Renamed in memory of Roy E. Jenkins.', 'pool', 'E002'],
      ['2014', 'An elevator and new artwork join the original upstairs deck.', 'art', 'E003'],
      [
        '2025',
        'The city announces reopening after flooding from Hurricane Helene.',
        'pool',
        'E004',
      ],
    ],
  },
  {
    id: 'P002',
    label: 'below',
    slug: 'bay-isle-building',
    name: 'Bay Isle Building',
    kind: 'The Village',
    address: '238 East Davis Boulevard',
    point: [-82.45358, 27.92626],
    building: 522963677,
    district: true,
    photo: 7769,
    overview:
      'At the corner of Biscayne Avenue, a row of deep arches marks the early retail heart of East Davis Boulevard. Look for the two tall palms in the 1952 photograph.',
    gap: 'The address is documented. The match to the present footprint is approximate, and the original shop boundaries still need surveys.',
    records: [
      {
        from: 1952,
        name: 'Bay Isle Building',
        summary:
          'A 1952 photograph captures the arcade at the corner of Biscayne Avenue. Retail activity was spreading up the boulevard.',
        photo: 7769,
        source: 'village',
      },
    ],
    dates: [
      ['1920s', 'D. P. Davis develops Bay Isle as a retail building.', 'village', 'E005'],
      ['1956', 'The boulevard has grown to 26 business addresses.', 'village', 'E006'],
    ],
  },
  {
    id: 'P003',
    slug: 'peter-o-knight-airport',
    name: 'Peter O. Knight Airport',
    kind: 'Aviation',
    address: 'South end of Davis Islands',
    point: [-82.44933, 27.9155],
    photo: 5396,
    overview:
      'Two runways meet near the edge of the bay. The airport once served a different sort of runway, too. A sheltered basin gave seaplanes a way to come ashore.',
    gap: 'The terminal has changed. We still need a georeferenced plan to place its original walls.',
    records: [
      {
        from: 1939,
        name: 'Peter O. Knight Airport',
        summary:
          'The Burgert Brothers photographed the administration building and the field in 1939. The original terminal was built of coquina.',
        photo: 5396,
        source: 'plane',
      },
    ],
    dates: [['1930s', 'The airport’s first terminal is built of coquina block.', 'plane', 'E007']],
  },
  {
    id: 'P004',
    label: 'right',
    slug: '232-east-davis',
    name: '232 East Davis Boulevard',
    kind: 'The Village',
    address: '232 East Davis Boulevard',
    point: [-82.4535954, 27.9266019],
    building: 522963681,
    district: true,
    overview:
      'One of two addresses that helped extend the shopping district north from Bay Isle. Davis Islands Pharmacy lists this address on its website.',
    gap: 'The opening date, tenant history and suite boundaries are still under review.',
    records: [
      {
        from: 1951,
        until: 2026,
        name: '232 East Davis Boulevard',
        summary:
          'Local research dates construction at 230 and 232 East Davis to 1950–51. Earlier tenants are still being researched.',
        source: 'village',
      },
      {
        from: 2026,
        name: 'Davis Islands Pharmacy',
        summary:
          'The pharmacy lists 232 East Davis Boulevard on its website. Address checked December 15, 2026.',
        source: 'pharmacy',
      },
    ],
    dates: [
      ['1950–51', 'Two new commercial buildings join Bay Isle.', 'village', 'E008'],
      ['2026', 'Davis Islands Pharmacy lists this address.', 'pharmacy', 'E009'],
    ],
  },
  {
    id: 'P005',
    label: 'high',
    slug: '230-east-davis',
    name: '230 East Davis Boulevard',
    kind: 'The Village',
    address: '230 East Davis Boulevard',
    point: [-82.45377, 27.92668],
    building: 522963684,
    district: true,
    overview:
      'A neighbor of 232 East Davis, this address is part of the early 1950s expansion of the Village. The two buildings helped fill in a once sparse retail street.',
    gap: 'No current tenant has been verified here. An incomplete record does not imply a vacancy.',
    records: [
      {
        from: 1951,
        name: '230 East Davis Boulevard',
        summary:
          'The building at this address dates to the expansion of the shopping district in 1950–51.',
        source: 'village',
      },
    ],
    dates: [
      ['1950–51', 'Construction along this part of East Davis Boulevard.', 'village', 'E010'],
    ],
  },
]
export const [pool, bay, airport] = places
export const placeBySlug = (slug: string) => places.find((p) => p.slug === slug)
export const archiveUrl = (id: PhotoId) =>
  'https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/' + id
// These are curated record windows, not construction dates. Until a historic
// survey clears review the sole geometry release is current context only.
export const release = {
  asOf: 2026,
  geometry: { from: 2026, until: 2027 },
  past: [1930, 1939, 1952, 1965, 2014],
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
export const recordAt = (place: Place, year: number) => place.records.find((r) => inPeriod(r, year))
export const mapUrl = (place: Place, year = present) =>
  '/explore?place=' + place.slug + '&year=' + year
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
    normalize([p.name, p.address, p.kind, ...p.records.map((r) => r.name)].join(' ')).includes(
      normalize(query),
    ),
  )
}
