// The Creation & Land Boom series, 1924 to 1926: six chapters inside /stories.
//
// Every paragraph lists the research records behind it (claims, conflicts, events, photographs and
// sources). Those ids come from research/stories/creation-1924-1926/ and the catalogs it builds on,
// compiled by scripts/compile-creation.mjs. tests/creation.test.ts checks that each id exists, that
// each number in a paragraph appears in a record it cites, and that the copy keeps the house voice.
import data from './creation.generated.json'
import { itemById } from './branding'

export type EvidenceClass =
  | 'verified_primary_fact'
  | 'corroborated_fact'
  | 'interpretation'
  | 'estimate'
  | 'community_recollection'
  | 'unverified_assertion'
  | 'speculation'
  | 'unknown'
export type SeriesClaim = (typeof data.claims)[number] & { evidence_class: EvidenceClass }
export type SeriesConflict = (typeof data.conflicts)[number]
export type SeriesSource = (typeof data.sources)[number]
export type TimelineEvent = (typeof data.timeline)[number] & { evidence_class: EvidenceClass }

export const seriesClaims = data.claims as SeriesClaim[]
export const seriesConflicts = data.conflicts
export const seriesSources = data.sources
export const timeline = data.timeline as TimelineEvent[]
export const packSources = data.packSources

const find = <T extends { id: string }>(rows: T[], id: string, kind: string) => {
  const row = rows.find((r) => r.id === id)
  if (!row) throw new Error(`Unknown ${kind} ${id}`)
  return row
}
export const seriesClaim = (id: string) => find(seriesClaims, id, 'claim')
export const seriesConflict = (id: string) => find(seriesConflicts, id, 'conflict')
export const seriesSource = (id: string) => find(seriesSources, id, 'source')
export const seriesEvent = (id: string) => find(data.events, id, 'event')

export const evidenceText: Record<EvidenceClass, string> = {
  verified_primary_fact: 'Primary record',
  corroborated_fact: 'Corroborated',
  interpretation: 'Interpretation',
  estimate: 'Estimate',
  community_recollection: 'Recollection',
  unverified_assertion: 'Unverified',
  speculation: 'Speculation',
  unknown: 'Unknown',
}

// ---- Dates -----------------------------------------------------------------------------------------
const months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
/** "1924-10-04" → "October 4, 1924"; "1924-12" → "December 1924"; "1913" → "1913". */
export function dayText(date: string) {
  const [y, m, d] = date.split('-')
  if (d) return `${months[+m - 1]} ${+d}, ${y}`
  if (m) return `${months[+m - 1]} ${y}`
  return y
}
/** The day before an exclusive ISO end, at the same precision. */
function lastIncluded(end: string) {
  const parts = end.split('-').map(Number)
  if (parts.length === 3) {
    const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] - 1))
    return d.toISOString().slice(0, 10)
  }
  if (parts.length === 2) return parts[1] === 1 ? `${parts[0] - 1}-12` : `${parts[0]}-${String(parts[1] - 1).padStart(2, '0')}`
  return String(parts[0] - 1)
}
/**
 * An event's date as a reader says it. Intervals are inclusive of the start and exclusive of the end,
 * so a "range" from 1924-10-13 to 1924-10-15 reads "October 13 to 14, 1924".
 */
export function eventDate(start: string, end: string | null, precision: string) {
  if (precision === 'approximate') return 'About ' + dayText(start)
  if (precision !== 'range' || !end) return dayText(start)
  const last = lastIncluded(end)
  if (last === start) return dayText(start)
  const [y1, m1, d1] = start.split('-')
  const [y2, m2, d2] = last.split('-')
  if (d1 && d2 && y1 === y2 && m1 === m2) return `${months[+m1 - 1]} ${+d1} to ${+d2}, ${y1}`
  if (d1 && d2 && y1 === y2) return `${months[+m1 - 1]} ${+d1} to ${months[+m2 - 1]} ${+d2}, ${y1}`
  return `${dayText(start)} to ${dayText(last)}`
}
export const precisionText: Record<string, string> = {
  day: 'Exact day',
  month: 'Month',
  year: 'Year',
  range: 'Range',
  approximate: 'Approximate',
  unknown: 'Unknown',
}

// ---- Photographs -----------------------------------------------------------------------------------
export type SeriesPhoto = {
  id: string
  src: string
  alt: string
  title: string
  creator: string
  /** The date to show, as the record gives it. */
  date: string
  /** How the date was reached, where it needs saying. */
  dateNote: string
  repository: string
  identifier: string
  rightsLabel: string
  /** A Creative Commons licence's deed, for attribution. */
  license: string | null
  credit: string
  /** The photograph's page at its repository. */
  page: string
  /** The claim that says what the photograph shows, if any. */
  claim?: string
}
// The claim behind what each photograph is said to show.
const photoClaims: Record<string, string> = {
  'ast-9901': 'clm-9907',
  'ast-9902': 'clm-9908',
  'ast-9903': 'clm-9919',
  'ast-9904': 'clm-9919',
  'ast-9905': 'clm-9919',
  'ast-9906': 'clm-9919',
  'ast-9907': 'clm-9919',
  'ast-9908': 'clm-9928',
  'ast-0030': 'clm-0107',
  'ast-0019': 'clm-0108',
  'ast-2204': 'clm-2211',
  'ast-0043': 'clm-0106',
  'ast-0036': 'clm-0099',
  'ast-0038': 'clm-0100',
  'ast-9746': 'clm-9918',
  'ast-9747': 'clm-9918',
  'ast-9748': 'clm-9918',
}
// Dates that need more than the catalog's own words. Each repeats its cited record.
const dateWords: Record<string, string> = {
  'ast-9901': 'Received December 1924. Taken before October 1924, by what it shows (interpretation, clm-9907).',
  'ast-9902': 'Received December 1924. Taken before October 1924, by what it shows (interpretation, clm-9908).',
  'ast-0036': 'Inscribed July 7, 1928. The library catalog gives July 10, 1928 (cfl-0021).',
  'ast-0038': 'June 16, 1926. Identified as the Bay Isle Building by its shape (interpretation, clm-0100).',
}
const packCredit = (p: (typeof data.photos)[number]) =>
  p.license
    ? `Photograph by ${p.creator}, ${p.rightsLabel}, via Wikimedia Commons`
    : p.kind === 'pack'
      ? `${p.creator}. ${p.rightsLabel}. ${p.repository}`
      : `${p.creator}. ${p.rightsStatement}`

export function photo(id: string): SeriesPhoto {
  const compiled = data.photos.find((p) => p.id === id)
  if (compiled) {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(compiled.date) && compiled.date > '2000'
      ? 'Photographed ' + dayText(compiled.date)
      : dayText(compiled.date)
    return {
      id,
      src: compiled.src,
      alt: compiled.title,
      title: compiled.title,
      creator: compiled.creator,
      date: dateWords[id] ?? date,
      // A date that needs explaining is explained once, in `date`.
      dateNote: dateWords[id] ? '' : compiled.dateNote,
      repository: compiled.repository,
      identifier: compiled.identifier,
      rightsLabel: compiled.rightsLabel,
      license: compiled.license,
      credit: packCredit(compiled),
      page: compiled.page,
      claim: photoClaims[id],
    }
  }
  // Advertising and postcards from "Selling the Dream", through the branding pipeline.
  const item = itemById(id)
  if (!item || item.display !== 'image' || !item.image_url)
    throw new Error('No rights-cleared picture for ' + id)
  return {
    id,
    src: item.image_url,
    alt: item.title,
    title: item.title,
    creator: item.creator ?? 'Unknown',
    date: item.date_label,
    dateNote: '',
    repository: item.repository,
    identifier: '',
    rightsLabel: item.rights_label,
    license: null,
    credit: item.credit_line,
    page: item.source_url,
    claim: photoClaims[id],
  }
}

// ---- Chapters --------------------------------------------------------------------------------------
/** Any research id: clm-, cfl-, evt-, ast- or src-. */
export type Ref = string
export type Account = { who: string; text: string; refs: Ref[] }
export type Block =
  | { kind: 'text'; heading?: string; paragraphs: string[]; refs: Ref[] }
  | { kind: 'figure'; photos: string[] }
  | { kind: 'quote'; text: string; source: string; refs: Ref[] }
  | {
      kind: 'myth'
      /** What is often said. */
      myth: string
      /** What the records say. */
      record: string
      body: string[]
      refs: Ref[]
      link?: { href: string; label: string }
    }
  | {
      kind: 'accounts'
      heading: string
      intro: string
      groups: { label: string; accounts: Account[] }[]
      note: string
      refs: Ref[]
    }
  | {
      kind: 'figures'
      heading: string
      items: { value: string; label: string }[]
      note: string
      refs: Ref[]
    }
  | { kind: 'acreage' }

export type Era = 'before' | '1924' | '1925' | '1926' | 'after'
export type Chapter = {
  n: number
  slug: string
  title: string
  period: string
  deck: string
  /** The photographs that open the chapter. */
  lead: string[]
  blocks: Block[]
  /** The part of the master timeline the chapter's drawer opens on. */
  era: Era
  related?: { href: string; label: string }[]
}

export const series = {
  slug: 'creation-1924-1926',
  title: 'Creation & Land Boom',
  years: '1924 to 1926',
  deck: 'How two muddy islands in Hillsborough Bay became Davis Islands: the law, the dredges, the sale, the first buildings, and the bust that followed.',
  href: '/stories/creation-1924-1926',
}
export const chapterHref = (c: Chapter) => `${series.href}/${c.slug}`

/** The acreage figures, smallest first. Each cites its own claim. */
export const acreage: {
  label: string
  basis: string
  acres: number
  shown: string
  evidence: EvidenceClass
  refs: Ref[]
}[] = [
  {
    label: 'Natural islands, 1912 to 1921 charts',
    basis: 'GIS measurement of digitized charts',
    acres: 113.5,
    shown: '113.5',
    evidence: 'verified_primary_fact',
    refs: ['clm-9906'],
  },
  {
    label: 'Natural islands, 1874 to 1879 charts',
    basis: 'GIS measurement of digitized charts',
    acres: 129.7,
    shown: '129.7',
    evidence: 'verified_primary_fact',
    refs: ['clm-9906'],
  },
  {
    label: 'Hurst v. D. P. Davis Properties, 1934',
    basis: 'Federal court: the plan was to fill “about 800 acres”',
    acres: 800,
    shown: 'about 800',
    evidence: 'verified_primary_fact',
    refs: ['clm-9912'],
  },
  {
    label: 'Covington, 1978',
    basis: 'Secondary history, with 11.5 miles of seawall',
    acres: 825,
    shown: '825',
    evidence: 'unverified_assertion',
    refs: ['clm-0046'],
  },
  {
    label: '1927 G. F. Young plan',
    basis: 'GIS measurement, canals included, plus or minus 50 acres',
    acres: 851.8,
    shown: '851.8',
    evidence: 'estimate',
    refs: ['clm-9914'],
  },
  {
    label: 'Modern shoreline, OpenStreetMap',
    basis: 'GIS measurement, after later airport and seawall changes',
    acres: 862.4,
    shown: '862.4',
    evidence: 'estimate',
    refs: ['clm-9914'],
  },
  {
    label: 'Modern web pages',
    basis: 'Repeated without a primary survey',
    acres: 875,
    shown: '875',
    evidence: 'unverified_assertion',
    refs: ['clm-9913'],
  },
]

export const chapters: Chapter[] = [
  {
    n: 1,
    slug: 'two-muddy-islands',
    title: 'Two Muddy Islands',
    period: 'Before October 1924',
    deck: 'Before the dredges, two low islands sat in the mud flats off the mouth of the Hillsborough River.',
    lead: ['ast-9901', 'ast-9902'],
    era: 'before',
    blocks: [
      {
        kind: 'text',
        heading: 'What the charts called them',
        paragraphs: [
          'There was no single island here before 1924. Two small natural islands rose out of shallow mud flats in Hillsborough Bay. Federal charts and the 1924 Florida Supreme Court called them Grassy Island, to the north, and Depot Key, to the south.',
          'Local photo captions by 1920 used other names: Little Grassy Island and Big Island.',
        ],
        refs: ['clm-9901', 'clm-0004', 'clm-0005', 'evt-0005', 'cfl-0001'],
      },
      {
        kind: 'quote',
        text: '“two small islands, namely: Grassy Island and Depot Key”',
        source: 'The 1899 grant to Tampa, as recited in State ex rel. Buford v. City of Tampa (1924)',
        refs: ['clm-9901', 'src-9901'],
      },
      {
        kind: 'myth',
        myth: 'Big and Little Grassy Key',
        record: 'Grassy Island and Depot Key',
        body: [
          'The 1899 grant and the 1924 court opinion name Grassy Island and Depot Key. Photo captions by 1920 say Little Grassy Island and Big Island. Covington and Kite-Powell write Big Grassy and Little Grassy.',
          'The name “Grassy Key” has not been found in any period record. The conflict register keeps the question open until period newspapers and deeds are searched.',
        ],
        refs: ['cfl-0001', 'clm-9901', 'clm-0004', 'clm-0005'],
      },
      {
        kind: 'text',
        heading: 'Small, low and wet',
        paragraphs: [
          'Charts in this archive measure 129.7 acres of natural island land in 1874 to 1879: 113.4 acres on Depot Key and 16.3 acres on Grassy Island. By 1912 to 1921 the total was 113.5 acres.',
          'In their sworn 1924 court answer, the City of Tampa and D. P. Davis said water over roughly half the contract area ran from 4 inches to 5.4 feet deep. Most of it was under 2 feet of water. At very low tide the flats lay almost bare. Spoil from earlier federal channel dredging sat on them too.',
        ],
        refs: ['clm-9906', 'clm-9905'],
      },
      {
        kind: 'text',
        heading: 'The photographs',
        paragraphs: [
          'The two aerials at the top of this chapter were received at Maxwell Field in December 1924. Neither shows the wooden bridge that opened on November 8, 1924, or any dredged fill joining the islands. That points to photographs taken before October 1924. The date is a reading of what the pictures show, not a stamp on them.',
        ],
        refs: ['clm-9907', 'clm-9908', 'ast-9901', 'ast-9902'],
      },
      {
        kind: 'text',
        heading: 'Twenty-five years of law',
        paragraphs: [
          'On June 1, 1899, the Florida Legislature gave Tampa title to state-held submerged land and bay bottom inside city limits, in Chapter 4882.',
          'Chapter 6781, in 1913, added a 1,000-year grant to widen channels and fill shoals and flats. Chapter 7304, in 1917, dealt with state title to shallow tidal islands. Chapter 8537, the Riparian Rights Act of 1921, confirmed a waterfront owner’s right to fill out to the channel edge.',
        ],
        refs: ['clm-9901', 'clm-9902', 'evt-9901', 'evt-9902', 'evt-9903'],
      },
      {
        kind: 'text',
        heading: 'The deal',
        paragraphs: [
          'Tampa already owned part of the land. A park referendum in June 1920 passed 694 to 692, and the city bought Little Grassy Island on May 9, 1921. Private owners held the rest of Depot Key, and Davis bought it from them.',
          'In February 1924, Davis and the city signed a development contract. There was protest on Bayshore first. The city accepted his offer on March 4, 1924, and voters ratified it 1,128 to 59 on April 22, 1924.',
        ],
        refs: ['evt-0006', 'evt-0007', 'evt-0008', 'evt-0009', 'evt-0010', 'evt-9904', 'clm-9903'],
      },
      {
        kind: 'text',
        heading: 'The terms',
        paragraphs: [
          'Davis agreed to pay Tampa $200,000 within four years, or to build and hand over a permanent bridge and public parks instead. No part of the north end could come closer than 700 feet to the mainland.',
        ],
        refs: ['clm-9903'],
      },
      {
        kind: 'quote',
        text: '“a concrete wall or bulkhead along the entire Westerly line of sufficient strength and height to support a fill of said premises to a height of not less than seven feet above mean low tide”',
        source: 'The 1924 contract, as recited in State ex rel. Buford v. City of Tampa',
        refs: ['clm-9904', 'src-9901'],
      },
      {
        kind: 'text',
        paragraphs: [
          'Florida’s attorney general, Rivers H. Buford, sued to void the deal. On September 9, 1924, the Florida Supreme Court upheld the contract, 3 to 2. The Army Corps of Engineers had approved the bridge plan on August 7, 1924. Within a month, the first lots were on sale.',
        ],
        refs: ['evt-0013', 'clm-0039', 'evt-0011', 'src-9901', 'evt-0016'],
      },
    ],
  },
  {
    n: 2,
    slug: 'the-promoter-and-the-machine',
    title: 'The Promoter and the Machine',
    period: 'Summer to fall 1924',
    deck: 'A Florida-born salesman, a dredging company from Minneapolis, and the people Davis hired to sell a neighborhood that was still under water.',
    lead: ['ast-9746'],
    era: '1924',
    related: [{ href: '/branding', label: 'See the advertising in Selling the Dream' }],
    blocks: [
      {
        kind: 'text',
        heading: 'Born in Green Cove Springs',
        paragraphs: [
          'David Paul Davis was born on November 29, 1885, in Green Cove Springs, Florida. His family moved to Tampa around 1894 or 1895. He grew up in Tampa, but he was not born there, as modern summaries often say.',
          'He worked in Jacksonville real estate and married Marjorie Merritt in 1915. From about 1918 to 1922 he made his first fortune selling subdivisions in Miami. In 1924 he came back to Tampa.',
        ],
        refs: ['clm-9909', 'cfl-0015'],
      },
      {
        kind: 'text',
        heading: 'One company, two projects',
        paragraphs: [
          'In 1924 he incorporated D. P. Davis Properties, Inc. It ran the Tampa project. From 1925 it also ran Davis Shores, a 1,500-acre submerged-land project at St. Augustine.',
          'Federal court testimony later showed the two projects kept separate offices and separate books. Both lived on installment payments from lot buyers.',
        ],
        refs: ['clm-9910'],
      },
      {
        kind: 'text',
        heading: 'The machine',
        paragraphs: [
          'On August 25, 1924, Davis signed a $2,000,000 dredging contract with the Northern Dredge and Dock Company of Minneapolis. That is about $38.9 million in 2026 dollars. The company’s president was Lucien Merritt.',
        ],
        refs: ['clm-9911', 'evt-0012', 'src-9909'],
      },
      {
        kind: 'text',
        heading: 'The team',
        paragraphs: [
          'After the court ruling of September 9, 1924, Davis hired J. P. White of Chicago to run sales and F. W. Montayne of Connecticut to run advertising.',
          'In November 1924, Miami architect Martin L. Hampton signed on to design the first Mediterranean Revival buildings. Tampa architect Franklin O. Adams, Jr. represented him locally from December 1924.',
        ],
        refs: ['clm-2217', 'clm-9401', 'clm-9402', 'clm-9920', 'evt-9905'],
      },
      {
        kind: 'text',
        heading: 'The pitch',
        paragraphs: [
          'Tampa’s booster magazine, Suniland, ran 14 issues from October 1924 to March 1926. Full-page D. P. Davis Properties ads in it called the islands “Tampa in the Bay.” They called the whole scheme a “$30,000,000 project,” about $570 million in 2026 dollars.',
        ],
        refs: ['clm-9918', 'clm-9703', 'src-9905', 'src-9909'],
      },
      {
        kind: 'quote',
        text: '“Shrewd investors are buying now as the $30,000,000 project unfolds”',
        source: 'D. P. Davis Properties advertisement, Suniland, March 1925',
        refs: ['clm-9703'],
      },
      { kind: 'figure', photos: ['ast-9756'] },
    ],
  },
  {
    n: 3,
    slug: 'raising-an-island',
    title: 'Raising an Island From the Bay',
    period: '1924 to 1927',
    deck: 'Dredges pumped sand and shell from the bay behind a growing wall. The north end rose first. How big the island became depends on who measured.',
    lead: ['ast-0030'],
    era: '1924',
    blocks: [
      {
        kind: 'text',
        heading: 'Pumping began',
        paragraphs: [
          'Hydraulic dredging began in early October 1924, days after the first lots went on sale. Histories differ on the day. Meyer gives October 6. Covington says five dredges were at work from October 10.',
          'The dredges pumped sand and shell from Hillsborough Bay day and night, behind timber and concrete bulkheads.',
        ],
        refs: ['evt-0017', 'clm-0044', 'clm-0045', 'cfl-0008'],
      },
      {
        kind: 'text',
        heading: 'North first, south last',
        paragraphs: [
          'The island grew from north to south. The Hyde Park and Bay Circle sections at the north end were filled first. Their plats were recorded on November 26, 1924.',
          'The aerial above was taken on February 13, 1926. The north is filled and built on. To the south, a perimeter dike holds open water. Dredging was still going on at the south end in June 1927. It finished in late 1927, under Stone & Webster.',
        ],
        refs: ['clm-9915', 'evt-0020', 'cfl-0010', 'evt-0031', 'clm-0107', 'clm-0108'],
      },
      { kind: 'figure', photos: ['ast-0019'] },
      {
        kind: 'text',
        heading: 'The wall',
        paragraphs: [
          'The 1924 contract set the standard. A concrete wall or bulkhead had to run the whole western line, strong enough to hold fill at least seven feet above mean low tide.',
        ],
        refs: ['clm-9904'],
      },
      {
        kind: 'text',
        heading: 'How much sand?',
        paragraphs: [
          'Covington and Meyer cite about 9 million cubic yards of fill. The 1989 National Register study prints “8,000,000 cubic feet.” That is almost certainly a unit slip: 8 million cubic feet is under 300,000 cubic yards.',
          'Some modern web articles repeat “89 million cubic feet” with no source. No dredging ledger has been examined yet.',
        ],
        refs: ['clm-0043', 'clm-9913', 'cfl-0005', 'src-0011'],
      },
      {
        kind: 'text',
        heading: 'How big is the island?',
        paragraphs: [
          'Every source gives a different size. They measured different things at different times. No single round number should be read as an exact survey made at the time.',
        ],
        refs: ['cfl-0007'],
      },
      { kind: 'acreage' },
      {
        kind: 'myth',
        myth: '875 acres',
        record: '800 to 862 acres, by what was measured',
        body: [
          'Modern city and real estate pages often say Davis Islands covers 875 acres. None of them cites a survey.',
          'The 1934 federal court said “about 800 acres.” Covington gives 825. The 1927 plan measures 851.8 acres with its canals, give or take 50. Today’s shoreline measures 862.4 acres.',
        ],
        refs: ['cfl-0007', 'clm-9913', 'clm-9912', 'clm-0046', 'clm-9914'],
      },
    ],
  },
  {
    n: 4,
    slug: 'three-hours-on-franklin-street',
    title: 'Three Hours on Franklin Street',
    period: 'October 4, 1924',
    deck: 'Buyers lined up overnight downtown. Prices were fixed, the limit was two lots, and the totals were paper.',
    lead: ['ast-2204'],
    era: '1924',
    related: [
      { href: '/stories/first-land-sale', label: 'Sold twice before the land was dry' },
      { href: '/stories/1954-city-auction', label: 'The park Tampa sold by the lot' },
    ],
    blocks: [
      {
        kind: 'text',
        heading: 'A name and a showroom',
        paragraphs: [
          'On September 24, 1924, Davis announced the names Davis Islands and Marjorie Park. Marjorie was his wife.',
          'His sales office was at 502 Franklin Street, downtown. Meyer and Covington describe it fitted out to look like “the lounging room of a millionaire’s club,” with a model of the islands in a glass cabinet. By January 1925 a large illuminated “DAVIS ISLANDS” sign stood on its roof.',
        ],
        refs: ['evt-0014', 'clm-2205', 'cfl-2204', 'clm-2209', 'clm-2211'],
      },
      {
        kind: 'text',
        heading: 'The rules',
        paragraphs: [
          'Prices, plats and terms were given out in advance. Lots sold at fixed prices, first come, first served, from the plats. Each buyer could take two lots at most.',
          'The ads and the two-lot limit drew a line to the office doors the day before the sale. People waited through Friday night, October 3, for an early pick, and for a contract they might sell again.',
        ],
        refs: ['clm-2201', 'clm-9917', 'clm-2225', 'evt-0016'],
      },
      {
        kind: 'figures',
        heading: 'Saturday, October 4, 1924',
        items: [
          { value: '$1,683,582', label: 'Contract face value of the Hyde Park Section sale' },
          { value: '$32.7M', label: 'The same sum in 2026 dollars' },
          { value: '20%', label: 'Cash down. Notes covered the rest.' },
        ],
        note: 'Reports citing the Tampa Morning Tribune. Covington and Kite-Powell count 300 lots sold in three hours. A Tribune count cited by Meyer gives 306.',
        refs: ['clm-9916', 'clm-0055', 'cfl-2201', 'src-9909'],
      },
      {
        kind: 'text',
        heading: 'Face value, not cash',
        paragraphs: [
          'The 1934 federal court record explains what those totals were. Lots were sold on executory contracts: 20 percent cash down, and purchase-money notes for the installments still to come. The famous figures were the face value of contracts. They were not cash in the bank.',
        ],
        refs: ['clm-9916', 'src-9902'],
      },
      {
        kind: 'text',
        heading: 'More sales',
        paragraphs: [
          'On October 13, 1924, the Bay Circle Section sold $1,028,200 on its first day. Meyer puts the two sales together at $2,711,782. By October 24, 1925, every platted lot had been reported sold.',
        ],
        refs: ['clm-2241', 'clm-2242', 'cfl-0009', 'evt-0018', 'evt-0022'],
      },
      { kind: 'figure', photos: ['ast-9747', 'ast-9748'] },
      {
        kind: 'myth',
        myth: 'The great Davis Islands auction',
        record: 'A fixed-price sale with a two-lot limit',
        body: [
          'Every account of the Davis sales describes prices set in advance and a limit of two lots per buyer. It was not an auction.',
          'The only documented land auction on Davis Islands came much later. On August 10 and 11, 1954, the City of Tampa auctioned lots from the former Spanish War Memorial Park tract. By one account, 56 of the 73 lots offered were sold.',
        ],
        refs: ['clm-2201', 'clm-2203', 'clm-9917', 'clm-2273'],
        link: { href: '/stories/1954-city-auction', label: 'Read about the 1954 city auction' },
      },
    ],
  },
  {
    n: 5,
    slug: 'stucco-arches-and-a-bridge',
    title: 'Stucco, Arches, and a Bridge',
    period: '1925 to 1926',
    deck: 'Hotels, apartments and a dance hall rose along Davis Boulevard. A wooden bridge carried the first cars. Then the permits fell away.',
    lead: ['ast-9903', 'ast-9904', 'ast-9905', 'ast-9906', 'ast-9907'],
    era: '1925',
    related: [
      { href: '/stories/two-hotel-sites', label: 'The hotel that vanished from the picture' },
      { href: '/stories/davis-islands-coliseum', label: 'The last crowd at the Davis Islands Coliseum' },
    ],
    blocks: [
      {
        kind: 'text',
        heading: 'Still standing',
        paragraphs: [
          'The five buildings above survive. They were photographed between 2006 and 2013 and shared under Creative Commons licences. Each credit is under its picture.',
        ],
        refs: ['clm-9919', 'src-9906', 'ast-9903', 'ast-9904', 'ast-9905', 'ast-9906', 'ast-9907'],
      },
      {
        kind: 'text',
        heading: 'The first buildings',
        paragraphs: [
          'The D. P. Davis Properties Administration Building at 32 Davis Boulevard was working by March 1, 1925.',
          'Most early houses were hollow clay tile covered in stucco, in Mediterranean Revival styles. Martin L. Hampton prepared designs for 20 Davis Islands buildings, 17 of which survived in 1989. Franklin O. Adams, Jr. designed 29 buildings that were still standing when they were counted in 1989. In all, Davis employed 19 architects.',
        ],
        refs: ['evt-0021', 'clm-9405', 'clm-9401', 'clm-9402'],
      },
      {
        kind: 'figures',
        heading: 'Building permits on Davis Islands',
        items: [
          { value: '64', label: 'Permits by the end of 1925' },
          { value: '14', label: 'Permits in all of 1926' },
        ],
        note: 'From city permit records cited in the 1989 National Register study. Two house nominations count 55 houses built in the first year. That likely counts houses only (cfl-9404).',
        refs: ['clm-9920', 'clm-9404', 'cfl-9404'],
      },
      {
        kind: 'text',
        heading: 'Hotels and apartments',
        paragraphs: [
          'The Palace of Florence Apartments, 28 units, went up in 1925 and is on the National Register. The seven-story Mirasol Hotel at 86 East Davis Boulevard was under construction by August 1925.',
          'The Palmerin Hotel at 115 East Davis Boulevard dates from 1926. The Spanish Apartments rose in 1925 to 1926.',
        ],
        refs: ['clm-9919', 'clm-0106', 'ast-9903', 'ast-9904', 'ast-9905'],
      },
      { kind: 'figure', photos: ['ast-0043'] },
      {
        kind: 'text',
        heading: 'Bay Isle',
        paragraphs: [
          'At 238 East Davis Boulevard, the Bay Isle Commercial Building was begun in August 1925 and ready in April 1926. A Burgert photograph shows it in scaffolding on January 13, 1926, and another shows it finished on June 16, 1926. Who designed it is still open.',
        ],
        refs: ['clm-9919', 'clm-0100', 'evt-0030', 'cfl-0012'],
      },
      { kind: 'figure', photos: ['ast-0038'] },
      {
        kind: 'accounts',
        heading: 'Who designed Bay Isle?',
        intro: 'Two accounts name different architects. No primary record of the architect has been found yet.',
        groups: [
          {
            label: 'Architect',
            accounts: [
              {
                who: 'National Register nomination, 1989',
                text: 'Martin L. Hampton, with Franklin O. Adams Jr. supervising. It cites three Tribune issues.',
                refs: ['cfl-0012', 'src-0012'],
              },
              {
                who: 'Tampa Bay History Center blog, 2024, and Kite-Powell',
                text: 'M. Leo Elliott, completed in 1925. Covington says Elliott planned a $300,000 office building with 300 offices at the same corner.',
                refs: ['cfl-0012'],
              },
            ],
          },
        ],
        note: 'One possible reading: Elliott’s larger scheme was announced and dropped, and Hampton’s smaller design was built. That is a hypothesis in the conflict register, not a finding.',
        refs: ['cfl-0012'],
      },
      {
        kind: 'text',
        heading: 'The hotel that never rose',
        paragraphs: [
          'Construction of the Davis Arms Hotel began in 1925 at Biscayne Avenue and Blanca Street. It was abandoned. A Burgert negative inscribed July 7, 1928 shows the site as open, vacant land. The 1989 National Register study reads the Mirasol as the Davis Arms under a new name. Dated photographs of both sites point to two separate projects.',
        ],
        refs: ['clm-9919', 'clm-0098', 'clm-0099', 'cfl-0011', 'cfl-0021', 'evt-0029'],
      },
      { kind: 'figure', photos: ['ast-0036'] },
      {
        kind: 'text',
        heading: 'Places to gather',
        paragraphs: [
          'The Davis Islands Coliseum opened in 1925 at Chesapeake and Danube avenues. It was a stock-financed hall of 40,000 square feet for dances, conventions and exhibitions. A fire gutted it on January 26, 1967.',
          'The Davis Islands Country Club opened in December 1926. Martin L. Hampton designed it, at a reported $150,000, with a roof that slid open over the dance floor. A nine-hole golf course followed. Davis also organized a Davis Islands Yacht Club in 1925 for regattas. Its planned clubhouse was never built.',
        ],
        refs: ['clm-9923', 'clm-8245', 'clm-8252', 'clm-9921', 'evt-9908'],
      },
      { kind: 'figure', photos: ['ast-9754'] },
      {
        kind: 'myth',
        myth: 'Tampa Yacht & Country Club, on Davis Islands',
        record: 'Davis Islands Country Club, a separate club',
        body: [
          'The Tampa Yacht & Country Club was founded in 1904. It is on the mainland at Ballast Point, not on Davis Islands.',
          'The island had its own Davis Islands Country Club, opened in December 1926, and a Davis Islands Yacht Club organized in 1925. These are three separate organizations.',
        ],
        refs: ['cfl-9901', 'clm-9921'],
      },
      {
        kind: 'text',
        heading: 'Two bridges',
        paragraphs: [
          'A temporary wooden bridge from De Leon Street on Bayshore Boulevard opened on November 8, 1924. Sources disagree on what it cost, $5,000 or $25,000, and on whether two different spans were involved.',
          'The permanent concrete Davis Islands Bridge cost about $200,000, or $3.88 million in 2026 dollars. It was dedicated on May 16, 1928, and carried traffic from Bayshore to Davis Boulevard and Columbia Drive. One later essay gives 1929. The catalog record and a Burgert photograph of the dedication give 1928.',
        ],
        refs: ['clm-9922', 'cfl-0006', 'evt-0019', 'evt-0026', 'cfl-9501', 'src-9909'],
      },
      {
        kind: 'myth',
        myth: 'The Columbus Drive bridge',
        record: 'The Davis Islands Bridge, to Columbia Drive',
        body: [
          'Columbia Drive is on Davis Islands. Columbus Drive is a different street, miles north in West Tampa and Ybor City.',
          'The 1924 wooden bridge left from De Leon Street. The 1928 concrete bridge is the Davis Islands Bridge.',
        ],
        refs: ['cfl-9902', 'clm-9922'],
      },
    ],
  },
  {
    n: 6,
    slug: 'one-third-built-and-gone-at-sea',
    title: 'One-Third Built, and Gone at Sea',
    period: '1926 to 1928',
    deck: 'Buyers stopped paying. A Boston firm took over. Davis sailed for Europe and did not arrive.',
    lead: ['ast-9908'],
    era: '1926',
    related: [
      { href: '/stories/disappearance-of-d-p-davis', label: 'The disappearance of D. P. Davis' },
      { href: '/stories/1926-real-estate-bust', label: 'The year Davis Islands ran out of buyers' },
    ],
    blocks: [
      {
        kind: 'text',
        heading: 'The money stopped',
        paragraphs: [
          'By the summer of 1926, the Florida land boom had broken. Prices fell. Buyers at Davis Islands and at Davis Shores stopped paying their installments. Without that cash, D. P. Davis Properties could not finish the seawalls, streets and fill it had promised.',
        ],
        refs: ['clm-9924', 'evt-9907'],
      },
      {
        kind: 'quote',
        text: '“only about one-third completed”',
        source: 'The promised improvements on Davis Islands in summer 1926, in Hurst v. D. P. Davis Properties (1934)',
        refs: ['clm-9924', 'src-9902'],
      },
      {
        kind: 'text',
        heading: 'Stone & Webster',
        paragraphs: [
          'On August 2, 1926, a takeover was announced. Stone & Webster, the Boston engineering and finance firm, and its associates formed Island Investment Company. It paid $2,500,000 for 51 percent of a new operating company, Davis Islands, Inc., and took on all the island’s development debts.',
          'D. P. Davis Properties kept 49 percent. It also got an option to buy back the rest, at a price that would give Stone & Webster a $5,000,000 profit. Kite-Powell names the financing company differently, as Davis Islands Investment Company.',
        ],
        refs: ['clm-9925', 'evt-0023', 'cfl-0003'],
      },
      {
        kind: 'figures',
        heading: 'Finishing the island',
        items: [
          { value: '$2.5M', label: 'Paid for 51 percent of Davis Islands, Inc.' },
          { value: '$9M', label: 'Cost to complete the improvements' },
          { value: '1/3', label: 'Share of that cost recovered from lot contracts' },
        ],
        note: 'From the 1934 federal court record. $9,000,000 is about $169 million in 2026 dollars.',
        refs: ['clm-9925', 'clm-9926', 'src-9909'],
      },
      {
        kind: 'text',
        paragraphs: [
          'Davis Islands, Inc. finished the work for about $9,000,000. Only a third of that came back from existing lot contracts. Hydraulic dredging and the main improvements were done by late 1927.',
        ],
        refs: ['clm-9926', 'clm-9915', 'evt-9909'],
      },
      {
        kind: 'text',
        heading: 'Aboard the Majestic',
        paragraphs: [
          'On October 9, 1926, Davis sailed from New York for Europe on White Star’s RMS Majestic, with his ten-year-old son George and his attorney, Le Roy Delaney.',
          'In the early hours of October 12 to 13, he went overboard in the North Atlantic. The ship turned back to search. His body was never recovered.',
        ],
        refs: ['clm-9928', 'evt-7201', 'evt-0024', 'ast-9908'],
      },
      {
        kind: 'accounts',
        heading: 'What happened to D. P. Davis?',
        intro: 'The accounts disagree on the day and on the cause. Surviving records cannot settle either, so they stand here side by side.',
        groups: [
          {
            label: 'The day',
            accounts: [
              {
                who: 'Rodney Kite-Powell',
                text: 'October 12, 1926.',
                refs: ['clm-8215', 'cfl-8211'],
              },
              {
                who: 'Mark Chirnside, and the Associated Press',
                text: 'The alarm at about 5 a.m. on Wednesday, October 13, 1926, ship’s time.',
                refs: ['clm-8216', 'cfl-8211'],
              },
            ],
          },
          {
            label: 'The cause',
            accounts: [
              {
                who: 'Lucille Zehring and Le Roy Delaney',
                text: 'An accidental fall through the open porthole of sitting room D42. Chirnside spells her name Lucile Gehring.',
                refs: ['clm-9929', 'clm-8218', 'clm-8219'],
              },
              {
                who: 'The ship’s captain, as reported',
                text: 'He suspected suicide.',
                refs: ['clm-9929', 'clm-8222'],
              },
              {
                who: 'Press rumors at the time',
                text: 'Foul play, or a staged disappearance.',
                refs: ['clm-9929', 'clm-8222'],
              },
            ],
          },
        ],
        note: 'None of these accounts was ever proven. No one recovered a body.',
        refs: ['cfl-9903', 'clm-9928', 'clm-9929'],
      },
      {
        kind: 'text',
        heading: 'Receivership',
        paragraphs: [
          'In late 1926, D. P. Davis Properties pledged its 49 percent of Davis Islands, Inc. to secure a $200,000 note. Covington and Kite-Powell give $250,000. The company could not pay when the note came due.',
          'It went into receivership in 1927. The court approved passing the 49 percent to Island Investment Company to settle the debt.',
        ],
        refs: ['clm-9927', 'cfl-0004', 'evt-0025'],
      },
      {
        kind: 'text',
        heading: 'Two storms nearby',
        paragraphs: [
          'The hurricane of September 18, 1926 passed about 56 nautical miles west of Tampa. The hurricane of September 17, 1928 crossed about 22 nautical miles east.',
          'No gauge or damage record shows severe storm surge on Davis Islands from either one. The disasters at Miami in 1926 and Lake Okeechobee in 1928 did hasten the end of Florida’s boom.',
        ],
        refs: ['clm-9930', 'evt-1202', 'evt-1203'],
      },
      {
        kind: 'text',
        heading: 'In court',
        paragraphs: [
          'On February 16, 1934, the Fifth Circuit decided Hurst v. D. P. Davis Properties. Its findings, which it said the evidence disclosed “without substantial conflict,” are the source for much of this chapter.',
        ],
        refs: ['evt-9910', 'src-9902'],
      },
      { kind: 'figure', photos: ['ast-9758'] },
    ],
  },
]

export const chapterBySlug = (slug: string) => chapters.find((c) => c.slug === slug)

/** Every research id a chapter cites, photographs included, by kind. */
export function chapterRefs(c: Chapter) {
  const refs = new Set<string>()
  const photos = new Set<string>(c.lead)
  for (const b of c.blocks) {
    if ('refs' in b) b.refs.forEach((r) => refs.add(r))
    if (b.kind === 'figure') b.photos.forEach((p) => photos.add(p))
    if (b.kind === 'accounts') b.groups.forEach((g) => g.accounts.forEach((a) => a.refs.forEach((r) => refs.add(r))))
    if (b.kind === 'acreage') acreage.forEach((row) => row.refs.forEach((r) => refs.add(r)))
  }
  for (const p of photos) {
    refs.delete(p)
    const claim = photo(p).claim
    if (claim && seriesClaims.some((c) => c.id === claim)) refs.add(claim)
  }
  const list = [...refs]
  const claims = list.filter((r) => r.startsWith('clm-')).sort()
  const conflicts = list.filter((r) => r.startsWith('cfl-')).sort()
  const events = list.filter((r) => r.startsWith('evt-')).sort()
  const direct = list.filter((r) => r.startsWith('src-'))
  const sources = [
    ...new Set([
      ...direct,
      ...claims.flatMap((id) => seriesClaim(id).source_refs),
      ...events.flatMap((id) => timeline.find((e) => e.id === id)?.sources ?? []),
      ...[...photos].flatMap((id) => data.photos.find((p) => p.id === id)?.sources ?? []),
    ]),
  ]
    .filter((id) => seriesSources.some((s) => s.id === id))
    .sort()
  return { claims, conflicts, events, sources, photos: [...photos] }
}

/** Where a year falls on the master timeline's filter. */
export function eraOf(start: string): Era {
  const y = Number(start.slice(0, 4))
  if (y < 1924) return 'before'
  if (y > 1926) return 'after'
  return String(y) as Era
}
export const eras: { key: Era | 'all'; label: string }[] = [
  { key: 'all', label: 'All years' },
  { key: 'before', label: 'Before 1924' },
  { key: '1924', label: '1924' },
  { key: '1925', label: '1925' },
  { key: '1926', label: '1926' },
  { key: 'after', label: '1927 to 1934' },
]
