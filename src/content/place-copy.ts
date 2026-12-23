// The reader's wording of the place directory. Research keeps the gazetteer in its own terms ("See
// occupancy records for biz-0044", "Mapped in OSM", "address not established"); this gives each
// place a plain name, address, date and description, and leaves out what is not known instead of
// announcing it. Nothing here adds a fact: a description says only what research's own does.
import type { DirectoryEntry } from './directory'

type Copy = Partial<Pick<DirectoryEntry, 'name' | 'years' | 'address' | 'description' | 'lostNote'>>

/** `null` leaves the field out. */
const copy: Record<string, { [K in keyof Copy]: Copy[K] | null }> = {
  'the-ad-lib': {
    name: 'The Ad Lib',
    address: 'The Village',
    description: 'A Village shop that residents remember for its posters, beads and lava lamps.',
  },
  'apartment-building-at-48-davis-boulevard': {
    name: 'Apartment building at 48 Davis Boulevard',
    years: 'Standing in 1927',
    description: 'One of the six apartment buildings on the island in 1927.',
  },
  'atlas-aviation-of-tampa': { name: 'Atlas Aviation of Tampa', years: 'Since 2004' },
  'augustine-and-columbia-apartments': { years: 'Opened by 1928' },
  'bay-isle-building': {
    description: 'A commercial building on East Davis with six shops on the ground floor and offices above.',
  },
  '230-east-davis': { description: 'An office building that also held a Japanese restaurant, Miyako South, in the 1970s.' },
  '232-east-davis': { description: 'The home of the Davis Islands Pharmacy.' },
  'bayview-apartments': {
    years: '1926',
    description: 'Three-story apartments at 511 and 513 Columbia Drive. A local tour guide dates them to 1926.',
  },
  'berkeley-preparatory-school-davis-islands-campus': {
    lostNote: 'The school moved in 1978 and 1979, and the building was demolished in 1979',
  },
  'biscayne-hotel': { name: 'Biscayne Hotel', years: '1925 to 1979' },
  'boulevard-apartments': { years: 'Standing by 1927' },
  'butter-boutique-tampa': { description: 'Butter Boutique Tampa is a business at 215 E Davis Blvd.' },
  'cadillac-apartments': {
    name: 'Cadillac Apartments',
    address: '91 Davis Blvd',
    description:
      'The Cadillac Apartments stood at the corner of Bering Street and Davis Boulevard. A local tour guide dates them to 1927. They came down about 2017 for The Islander condominium.',
  },
  'casablanca-cafe': {
    name: 'Casablanca Cafe',
    description: 'The Casablanca Cafe was once in the Palmerin Hotel, according to a local tour guide.',
  },
  'catholic-women-s-club': {
    name: 'Catholic Women\'s Club',
    years: '1926',
    address: null,
    lostNote: 'Later turned into a house',
    description:
      'A clubhouse built in 1926 and later turned into a house. A tour guide puts it at 31 Aegean Street. The 1931 Sanborn map shows it at the north end of Davis Boulevard.',
  },
  'the-clipper': {
    name: 'The Clipper',
    address: 'The Village',
    description: 'A barber shop in the Village that residents remember.',
  },
  'coast-guard-prevention-offices': {
    years: 'Built 1996',
    description: 'County records list this 1996 building as the Coast Guard Prevention Offices.',
  },
  'dancing-on-the-boulevard': {
    years: null,
    address: '150 East Davis Boulevard',
    description: 'Dancing On The Boulevard LLC registered at 150 East Davis Boulevard in March 2025.',
  },
  'davis-arms-hotel': { name: 'Davis Arms Hotel', years: 'Planned in 1925' },
  'davis-island-cleaners': {
    name: 'Davis Island Cleaners',
    description: 'Davis Island Cleaners is a dry cleaner at 238 E Davis Blvd. OpenStreetMap lists it as Pioneer Cleaners.',
  },
  'davis-island-hardware': { description: 'A hardware store in the Village in the 1960s.' },
  'davis-island-super-market': { description: 'The Davis Island Super Market was in the Bay Isle Building in 1952.' },
  'davis-islands-garage': { description: 'The Davis Islands Garage was at 6 Columbia Drive in 1927.' },
  'davis-island-supermarket-pete-s': { name: 'Davis Island Supermarket (Pete\'s)' },
  'davis-islands-baseball-fields': { name: 'Davis Islands baseball fields', years: null },
  'davis-islands-basketball-and-pickleball-courts': {
    years: null,
    description:
      'The city resurfaced a basketball court here in May 2025 for both basketball and pickleball. It lists two pickleball courts at this address.',
  },
  'davis-islands-beauty-salon-and-spa-and-barbershop': {
    description: 'A beauty salon, spa and barbershop that OpenStreetMap lists at 215 East Davis Boulevard.',
  },
  'davis-islands-bridges-and-royal-palm-way-gateway': { years: 'First bridge 1924' },
  'coliseum-fire-1967': { description: 'A fire destroyed the Davis Islands Coliseum on the night of January 26, 1967.' },
  'davis-islands-country-club-clubhouse-and-golf-course': { lostNote: 'Demolished 1966' },
  'davis-islands-dog-park': {
    description: 'A fenced dog park at the southeast end of the island. The city lists it together with the dog beach.',
  },
  'davis-islands-garden-club': { years: 'Club 1936, clubhouse 1957' },
  'davis-islands-park': {
    name: 'Davis Islands Park',
    years: null,
    description: 'The city park with the playground, the baseball fields, and the basketball and pickleball courts.',
  },
  'davis-islands-post-office': { name: 'Davis Islands post office' },
  'davis-islands-seaplane-basin-beach-and-park': {
    description: 'A city beach and park beside the Seaplane Basin, at 864 Severn Ave.',
  },
  'davis-islands-seaplane-basin-boat-ramp': {
    description: 'The public boat ramp at 846 Severn Ave has two lanes and a dock, and is open 24 hours.',
  },
  'davis-islands-wee-wash-it-launderette-and-dry-cleaning': { address: 'The Village' },
  'dental-practice-at-33-davis-blvd': {
    name: 'Obeck Comprehensive Dental',
    years: 'Since 1965',
    description: 'A dental practice at 33 Davis Boulevard. It says it was founded on Davis Islands in 1965.',
  },
  'di-pilates': { description: 'DI Pilates is a pilates studio at 245 E Davis Blvd.' },
  'fast-swim-academy': {
    name: 'Fast Swim Academy',
    description: 'A swim school at Roy Jenkins Pool.',
  },
  'fit-bowl-co': { address: '212-214 E Davis Blvd' },
  'fitmethod-413': { description: 'A fitness studio that OpenStreetMap lists at 233 East Davis Boulevard.' },
  'flora-dora-apartments': {
    years: 'Standing by 1927',
    address: null,
    description: 'One of the six apartment buildings on the island in 1927, and still in use.',
  },
  'florida-special-care-dentistry': { address: '1 Davis Boulevard, Suite 103' },
  'florist-fire-design-house': {
    description: 'Florist Fire Design House is listed at 231 East Davis Boulevard on OpenStreetMap.',
  },
  'gordon-keller-school-of-nursing': { name: 'Gordon Keller School of Nursing', years: 'Opened 1927' },
  'hillsborough-community-college-davis-islands': {
    name: 'Hillsborough Community College, Davis Islands',
    years: 'Built 1973',
    description:
      'Hillsborough Community College uses the buildings at 39 Columbia Drive, including the Gordon Keller Conference Center.',
  },
  'island-auto': {
    address: 'South end of the Village',
    description: 'A car repair shop that OpenStreetMap lists near the south end of the Village.',
  },
  'island-bistro-ns-bistro': { name: 'Island Bistro and NS Bistro' },
  'islands-club': { name: 'Islands Club', years: null, address: '102 Biscayne Ave', lostNote: 'Gone' },
  'kerenoff-school-of-ballet': { name: 'Kerenoff School of Ballet' },
  'l-atelier-luxury-consignment': {
    address: '233 East Davis Boulevard',
    description: 'L\'Atelier Luxury Consignment and Boutique is at 233 East Davis Boulevard.',
  },
  'librero-s-school-and-dance-club': {
    name: 'Librero\'s School & Dance Club',
    years: '1985 to about 2025',
    lostNote: 'Closed about 2025, when its owners retired',
  },
  'lindamood-bell-learning-center': {
    name: 'Lindamood-Bell Learning Center',
    description:
      'County records list 25 Davis Blvd as the Lindamood-Bell Learning Center. The company now gives its Tampa address as Avion Park Drive.',
  },
  'marjorie-park-gatehouse': { name: 'Marjorie Park Gatehouse', years: '1925' },
  'marks-crystal-polishing-system': { description: 'Marks Crystal Polishing System is a business at 130 E Davis Blvd.' },
  'palace-of-florence-apartments': { years: 'Since 1925' },
  'park-at-road-apex': {
    name: 'Park at Road Apex',
    description:
      'The small triangular green where East and West Davis Boulevard split. The name is the one in county records.',
  },
  'peter-o-knight-airport': {
    description:
      'Peter O. Knight Airport, at the south end of the island, is Tampa\'s downtown general aviation airport. Construction began in June 1934.',
  },
  'peter-o-knight-seaplane-base': { name: 'Peter O. Knight seaplane base' },
  'proposed-yacht-club-section': { years: 'Planned in the 1920s', address: 'Western side of Davis Islands' },
  'ronald-mcdonald-house': { name: 'Ronald McDonald House', address: '35 Columbia Drive' },
  'royal-poinciana-apartments': {
    years: 'Standing by 1927',
    address: null,
    description: 'One of the six apartment buildings on the island in 1927.',
  },
  'sandra-w-freedman-tennis-complex': { years: 'Tennis on the island since 1925' },
  'sarasota-avionics': { description: 'Sarasota Avionics is at 845 Severn Ave, at the airport.' },
  'seaborn-day-school-davis-island': {
    name: 'Seaborn Day School',
    years: 'A Seaborn school here by 1930',
    address: '30 Davis Boulevard',
    description:
      'Seaborn Day School is in the former D. P. Davis Properties Administration Building at 30 Davis Boulevard. There was a Seaborn school here by 1930.',
  },
  'south-tampa-fellowship-davis-islands-campus': {
    name: 'South Tampa Fellowship, Davis Islands campus',
    years: null,
    address: '97 Biscayne Ave',
  },
  'studio-cabello': {
    name: 'Studio Cabello',
    description: 'A hair salon that has been listed at 245 E Davis Blvd. DI Pilates now gives the same address.',
  },
  't-and-l-nails': { name: 'T & L Nails', description: 'T & L Nails is a nail salon at 304 East Davis Boulevard.' },
  'tampa-bay-boating-adventures': {
    description: 'Tampa Bay Boating Adventures runs boat tours and charters. Its address is 801 Severn Ave.',
  },
  'tampa-fire-rescue-station-no-17': {
    years: 'Built 1958',
    description: 'Fire Station No. 17 serves Davis Islands from 601 E Davis Blvd.',
  },
  'tampa-general-hospital': {
    description:
      'Tampa General Hospital opened in 1927 as Tampa Municipal Hospital, alongside the Gordon Keller School of Nursing.',
  },
  'tampa-pinnacle-academy': { years: null },
  'tampa-power-squadron-headquarters': { address: 'Columbia Drive' },
  'wright-s-gourmet-house': {
    description: 'Wright\'s Gourmet House has a location on the Tampa General Hospital campus.',
  },
}

/** One or two sentences, and the records they come from: catalog claims, or the Village's occupancies and buildings. */
export type HistoryLine = { text: string; records: string[] }
/**
 * What happened at each of the site's own places, oldest first, for its page and its panel on the
 * map. The page lists the records' sources under View sources; the panel numbers them.
 */
export const placeHistory: Record<string, HistoryLine[]> = {
  'roy-jenkins-pool': [
    { text: 'The pool was built in 1929 for $75,000.', records: ['clm-8201'] },
    {
      text: 'Tampa named it for Roy E. Jenkins in 1965. He spent eleven years officiating at the Tampa Invitational Swim Meet.',
      records: ['clm-8204'],
    },
    { text: 'A renovation in 2014 kept the original second-floor deck and added an elevator.', records: ['clm-8205'] },
    {
      text: 'Hurricane Helene closed the pool for nine months. It reopened in July 2025 after repairs that cost more than $600,000.',
      records: ['clm-8208'],
    },
  ],
  'bay-isle-building': [
    {
      text: 'Photographs show the building in scaffolding on January 13, 1926, and finished by June 16.',
      records: ['clm-0100'],
    },
    {
      text: 'Accounts name two different architects. The National Register form credits Martin L. Hampton, and another account names M. Leo Elliott.',
      records: ['clm-0069', 'clm-0071'],
    },
    {
      text: 'Stone & Webster had offices here in 1928, and the Davis Island Super Market was here in 1952.',
      records: ['clm-0073', 'clm-0101'],
    },
    {
      text: 'Since 2007 it has mostly held restaurants, among them Chez Bryce, Fountain Square and Island Bistro.',
      records: ['occ-0009', 'occ-0011', 'occ-0014'],
    },
  ],
  'peter-o-knight-airport': [
    {
      text: 'Work on the airport began in June 1934. The fill for it closed the southeast entrance of Currituck Channel and joined two of the three islands.',
      records: ['clm-0088', 'clm-0049'],
    },
    {
      text: 'Its administration building, made of Florida Keys limestone, was finished in 1938.',
      records: ['clm-0088'],
    },
  ],
  '230-east-davis': [
    {
      text: 'The county estimates that the building went up in 1960. The lot was open ground in an aerial photograph of 1938 and 1939.',
      records: ['bld-0027'],
    },
    { text: 'Miyako South, a Japanese restaurant, was here by March 1972.', records: ['occ-0086'] },
  ],
  '232-east-davis': [
    {
      text: 'The pharmacy is reported to have opened in 1949, and the county estimates that the building went up in 1950. The lot was open ground in an aerial photograph of 1938 and 1939.',
      records: ['occ-0006', 'bld-0028'],
    },
    {
      text: 'It also had a post office counter for some years, including 2015 and 2022.',
      records: ['occ-0061'],
    },
  ],
}
/** The same for a year on the map that a dated photograph was taken in. */
export const placeInYear: Record<string, Record<number, HistoryLine[]>> = {
  'bay-isle-building': {
    1926: [placeHistory['bay-isle-building'][0], placeHistory['bay-isle-building'][1]],
    1952: [
      {
        text: 'A photograph taken on February 28, 1952 shows the Davis Island Super Market sign on the building.',
        records: ['clm-0101'],
      },
    ],
  },
}

/** The Village building each of the site's shop addresses is, for its businesses and sources. */
export const villageBuilding: Record<string, string> = {
  'bay-isle-building': 'bld-0005',
  '230-east-davis': 'bld-0027',
  '232-east-davis': 'bld-0028',
}

/** Research's own files, by the name a reader would give them. */
const sourceTitles: Record<string, string> = {
  'src-10001': 'Hillsborough County Property Appraiser, parcel records for Davis Islands',
  'src-10049': 'The Davis Islands Project, landmark list',
  'src-10050': 'The Davis Islands Project, marinas and basins list',
}

/** Research's working notes in place of a date: nothing a reader can use. */
const working =
  /occupancy records|tax receipt|in OSM|not (found|researched|known|established|verified|given|looked)|unknown|assessor|^observed|^current/i
function yearsText(years?: string) {
  if (!years || working.test(years)) return undefined
  return years
    .replace(/^(\d{4})-present$/, 'Since $1')
    .replace(/^(\d{4}s)-present$/, 'Since the $1')
    .replace(/^(\d{4})-(\d{4})$/, '$1 to $2')
}

/** A directory entry in the reader's words. The research dates stay on `recorded`, for the map's year. */
export function inPlainWords(e: DirectoryEntry): DirectoryEntry {
  const c = copy[e.slug] ?? {}
  const pick = (key: keyof Copy, otherwise?: string) =>
    c[key] === null ? undefined : ((c[key] as string | undefined) ?? otherwise)
  return {
    ...e,
    name: pick('name', e.name.replace(/ \(former\)$/, ''))!,
    recorded: e.years,
    found: [e.name, e.address].filter(Boolean).join(' '),
    years: pick('years', yearsText(e.years)),
    address: pick('address', e.address?.replace(/\s*\([^)]*\)/g, '')),
    description: pick('description', e.description),
    lostNote: pick('lostNote', e.lostNote?.replace(/;.*$/, '')),
    sources: e.sources.map((s) => ({ ...s, title: (sourceTitles[s.id] ?? s.title).replace(/\s*\u2014\s*/g, ' · ') })),
  }
}
/** The slugs with wording of their own, for the check that each still names a place. */
export const editedPlaces = Object.keys(copy)

/** Index notes in a reader's words, where research wrote them for its own files. */
const otpNotes: Record<string, string> = {
  'otp-04':
    'The library calls this the Mirasol Yacht Basin. Old Tampa Photos says it is the Marjorie Park basin, with the Mirasol behind it.',
  'otp-12': 'Interior of the hardware store, from the Gandy Collection.',
  'otp-16': 'Photographs of a sales brochure in the Hillsborough County Library Archives.',
  'otp-20': 'Burgert Brothers 1930 view of the Flora-Dora Apartments at 74 Davis Boulevard.',
}
/** The line beneath an Old Tampa Photos link. */
export const otpNote = (e: { id: string; note: string }) => otpNotes[e.id] ?? e.note
