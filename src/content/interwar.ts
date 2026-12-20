// The 1927 to 1945 series: five chapters inside /stories.
//
// Every paragraph lists the research records behind it. Those ids come from
// research/stories/interwar-1927-1945/ and the catalogs it builds on, compiled by
// scripts/compile-interwar.mjs. tests/interwar.test.ts checks that each id exists, that each
// number in a paragraph appears in a record it cites, and that the copy keeps the house voice.
import data from './interwar.generated.json'
import {
  dayText,
  eventDate,
  evidenceText,
  precisionText,
  type EvidenceClass,
} from './creation'
import type { SeriesPhoto as ViewPhoto } from '@/components/creation/photos'

export { dayText, eventDate, evidenceText, precisionText }
export type { EvidenceClass }

export type SeriesClaim = (typeof data.claims)[number] & { evidence_class: EvidenceClass }
export type SeriesConflict = (typeof data.conflicts)[number]
export type SeriesSource = (typeof data.sources)[number]
export type TimelineEvent = (typeof data.timeline)[number] & { evidence_class: EvidenceClass }
export type SeriesLink = (typeof data.links)[number]

export const seriesClaims = data.claims as SeriesClaim[]
export const seriesConflicts = data.conflicts
export const seriesSources = data.sources
export const timeline = data.timeline as TimelineEvent[]
export const packSources = data.packSources
export const seriesLinks = data.links as SeriesLink[]

const find = <T extends { id: string }>(rows: T[], id: string, kind: string) => {
  const row = rows.find((r) => r.id === id)
  if (!row) throw new Error(`Unknown ${kind} ${id}`)
  return row
}
export const seriesClaim = (id: string) => find(seriesClaims, id, 'claim')
export const seriesConflict = (id: string) => find(seriesConflicts, id, 'conflict')
export const seriesSource = (id: string) => find(seriesSources, id, 'source')
export const seriesLink = (id: string) => find(seriesLinks, id, 'link')

export type SeriesPhoto = ViewPhoto & { credit: string; claim?: string }

const photoClaims: Record<string, string> = {
  'ast-12002': 'clm-12015',
  'ast-12003': 'clm-12015',
  'ast-9326': 'clm-12018',
  'ast-12007': 'clm-12018',
  'ast-9318': 'clm-12023',
  'ast-9525': 'clm-9514',
}

export function photo(id: string): SeriesPhoto {
  const compiled = data.photos.find((p) => p.id === id)
  if (!compiled) throw new Error('No rights-cleared picture for ' + id)
  const date = /^\d{4}-\d{2}-\d{2}$/.test(compiled.date) ? dayText(compiled.date) : dayText(compiled.date)
  return {
    id,
    src: compiled.src,
    alt: compiled.title,
    title: compiled.title,
    creator: compiled.creator,
    date,
    dateNote: compiled.dateNote,
    repository: compiled.repository,
    identifier: compiled.identifier,
    rightsLabel: compiled.rightsLabel,
    license: compiled.license,
    credit: `${compiled.creator}. ${compiled.rightsLabel}. ${compiled.repository}`,
    page: compiled.page,
    claim: photoClaims[id],
  }
}

export type Ref = string
export type Account = { who: string; text: string; refs: Ref[] }
export type Block =
  | { kind: 'text'; heading?: string; paragraphs: string[]; refs: Ref[] }
  | { kind: 'figure'; photos: string[] }
  | { kind: 'links'; ids: string[] }
  | { kind: 'quote'; text: string; source: string; refs: Ref[] }
  | {
      kind: 'myth'
      myth: string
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

export type Era = '1926' | '1927' | '1928' | '1930s' | 'war'
export type Chapter = {
  n: number
  slug: string
  title: string
  period: string
  deck: string
  lead: string[]
  blocks: Block[]
  era: Era
  related?: { href: string; label: string }[]
}

export const series = {
  slug: 'interwar-1927-1945',
  title: 'After the Boom',
  years: '1927 to 1945',
  deck: 'The island declared finished, a city hospital on the park, a concrete bridge, a golf course and a pool, a downtown airport, and the years of war.',
  href: '/stories/interwar-1927-1945',
}
export const chapterHref = (c: Chapter) => `${series.href}/${c.slug}`

export const chapters: Chapter[] = [
  {
    n: 1,
    slug: 'finished-on-paper',
    title: 'Finished on Paper',
    period: '1927',
    deck: 'In November 1927 the company finishing Davis Islands told readers the dredging was done. The permanent causeway was still under construction.',
    lead: ['ast-9302'],
    era: '1927',
    related: [
      { href: '/stories/creation-1924-1926', label: 'Creation and Land Boom, 1924 to 1926' },
      { href: '/stories/making-the-islands', label: 'How the islands took shape' },
    ],
    blocks: [
      {
        kind: 'text',
        heading: 'The announcement',
        paragraphs: [
          'On November 2, 1927, Life on Davis Islands told its readers that the physical island was finished. Dredging was complete. Every lot was out of the water. The seawall and the yacht basins were finished.',
          'The permanent causeway was still under construction. The paper was the company’s own, published by Davis Islands, Incorporated, the Stone and Webster company that had taken over the work.',
        ],
        refs: ['clm-12001', 'src-12001', 'evt-12001', 'ast-12001'],
      },
      { kind: 'links', ids: ['ast-12001'] },
      {
        kind: 'quote',
        text: '“Completed!”',
        source: 'A Tampa Daily Times editorial reprinted in Life on Davis Islands, November 2, 1927',
        refs: ['clm-12004', 'src-12001'],
      },
      {
        kind: 'text',
        heading: 'What the paper counted',
        paragraphs: [
          'The same issue described the completed property as 832 acres. A reprinted press notice said dredging of 12,000,000 cubic yards of earth had been completed.',
          'The Tampa Daily Times editorial said the reinforced concrete seawall around 10 3/4 miles of waterfront was complete.',
        ],
        refs: ['clm-12002', 'clm-12003', 'clm-12004', 'src-12001'],
      },
      {
        kind: 'text',
        heading: 'Announcements, not a survey',
        paragraphs: [
          'These figures are what the company and the reprinted papers said in 1927. They are not a measured survey of the finished island.',
          'Other accounts still give other sizes, from about 800 acres to 875. The earlier dredging contract was for about 9 million cubic yards. The 12 million yard notice sits beside that older figure, and neither has been checked against a dredging ledger.',
        ],
        refs: ['cfl-1215', 'cfl-0007', 'cfl-1214', 'cfl-0005', 'clm-0043', 'clm-12002', 'clm-12003'],
      },
      {
        kind: 'figures',
        heading: 'The causeway still being built',
        items: [
          { value: '837 feet', label: 'Length given for the permanent causeway' },
          { value: '82 feet', label: 'Width, with a 42-foot roadway' },
          { value: '8 feet', label: 'Sidewalks on each side, as described' },
        ],
        note: 'Life on Davis Islands, November 2, 1927. The new span was to replace a wooden bridge 26 feet wide.',
        refs: ['clm-12005', 'src-12001'],
      },
      {
        kind: 'text',
        heading: 'Work still listed',
        paragraphs: [
          'Howard G. Philbrook, president of Davis Islands, Incorporated, listed what remained. New streets, paving, utilities, the causeway, one remaining Grand Canal bridge, the country-club golf course, and further planting were still ahead.',
          'The photograph above shows Tampa Municipal Hospital on October 20, 1927, with downtown behind it. The hospital’s own story is the next chapter. In this autumn the island was being called complete, and the road onto it was not yet open.',
        ],
        refs: ['src-12001', 'ast-9302', 'clm-12001', 'clm-12005'],
      },
      {
        kind: 'text',
        heading: 'A film that was announced',
        paragraphs: [
          'The same issue announced a moving picture titled Story of Tampa, including views of Davis Islands. Its first showing was set for the Davis Islands Coliseum on November 5, 1927.',
          'The film itself has not been located. The notice is a record that a showing was advertised. It is not footage this site can show.',
        ],
        refs: ['clm-12034', 'evt-12005', 'ast-12010', 'src-12001'],
      },
      { kind: 'links', ids: ['ast-12010'] },
      {
        kind: 'text',
        heading: 'The company that finished the fill',
        paragraphs: [
          'The year 1927 was also the year D. P. Davis Properties went into receivership. The island work continued under Davis Islands, Incorporated.',
          'By late 1927 the hydraulic dredging and the main improvements were being described as done. What the paper called finished still left a bridge, a golf course, and a hospital dedication on the calendar.',
        ],
        refs: ['evt-0025', 'clm-12001', 'src-12001'],
      },
    ],
  },
  {
    n: 2,
    slug: 'a-hospital-on-the-park',
    title: 'A Hospital on the Park',
    period: '1926 to 1927',
    deck: 'Tampa built a municipal hospital on land in Marjorie Park. The opening week was announced in November 1927. The bed count and the cost still disagree.',
    lead: ['ast-12002', 'ast-9302'],
    era: '1927',
    related: [{ href: '/stories/tampa-general-in-a-hurricane', label: 'How do you evacuate a hospital on an island?' }],
    blocks: [
      {
        kind: 'text',
        heading: 'A city hospital, not a sales feature',
        paragraphs: [
          'Tampa Municipal Hospital was a city project. It was not one of the buildings D. P. Davis had used to sell lots.',
          'Tampa General Hospital’s timeline says Davis deeded the hospital land to the city, and that a $1 million bond issue was approved on March 19, 1925. An earlier waterfront record gives the same deed and the same bond.',
        ],
        refs: ['clm-12014', 'clm-9301', 'src-12019'],
      },
      {
        kind: 'accounts',
        heading: 'The bond',
        intro: 'The bond figure and the year do not match across the accounts. They stay side by side.',
        groups: [
          {
            label: 'Amount and year',
            accounts: [
              {
                who: 'Tampa General Hospital, and Kite-Powell',
                text: 'A $1 million bond approved on March 19, 1925, with the deed of the hospital land.',
                refs: ['clm-12014', 'clm-9301', 'cfl-1213'],
              },
              {
                who: 'Wikipedia',
                text: 'A $215,000 bond in 1924.',
                refs: ['clm-12035', 'cfl-1213'],
              },
            ],
          },
        ],
        note: 'City bond records for 1924 and 1925 have not been read for this series.',
        refs: ['cfl-1213'],
      },
      {
        kind: 'text',
        heading: 'Building on Marjorie Park',
        paragraphs: [
          'Life on Davis Islands says construction began on March 30, 1926. The paper placed the hospital in the northeast portion of Marjorie Park, a 55-acre tract owned by the city.',
          'Burgert Brothers photographed the unfinished hospital on November 16, 1926, and again on March 9, 1927, from Hyde Park and from the Platt Street Bridge.',
        ],
        refs: ['clm-12006', 'clm-12013', 'clm-12015', 'evt-12002', 'evt-12003', 'ast-9301', 'ast-12002', 'ast-12003'],
      },
      { kind: 'figure', photos: ['ast-9301', 'ast-12003'] },
      {
        kind: 'text',
        heading: 'Who designed and built it',
        paragraphs: [
          'The 1927 dedication program named Stevens and Lee, with Edward F. Lee, as architects. M. Leo Elliott was associate architect. Fleisher Engineering Corporation were the builders.',
        ],
        refs: ['clm-12012', 'src-12001'],
      },
      {
        kind: 'text',
        heading: 'Dedication set for Sunday',
        paragraphs: [
          'On November 2, 1927, the paper announced formal dedication the following Sunday. The public could inspect the building from 3 to 5 p.m. There would be a dinner at the Mirasol, and a program at the municipal auditorium in Plant Park.',
          'The Sunday after November 2, 1927, was November 6. The paper itself does not print that calendar date. No newspaper report of the ceremony was examined, so the dedication day is taken from the announcement, not confirmed as held.',
        ],
        refs: ['clm-12007', 'src-12001', 'evt-12001', 'cfl-4202'],
      },
      {
        kind: 'myth',
        myth: 'The hospital opened on a known dedication day',
        record: 'Dedication was announced for Sunday. The ceremony itself is not yet confirmed.',
        body: [
          'Life on Davis Islands set dedication for the Sunday after November 2, 1927, and said patients would be received about November 15.',
          'Superintendent Dr. Bert Caldwell’s date is an announced plan. It is not a record that patients were admitted that day. A 1931 Sanborn sheet labels the building “Built 1926,” which can sit beside a 1927 opening.',
        ],
        refs: ['clm-12007', 'clm-12008', 'evt-12004', 'cfl-4202'],
      },
      {
        kind: 'text',
        paragraphs: [
          'By October 20, 1927, Burgert Brothers photographed the hospital with downtown Tampa behind it. That picture is the one at the top of this chapter, beside the March view of the unfinished walls.',
        ],
        refs: ['ast-9302', 'ast-12002'],
      },
      {
        kind: 'accounts',
        heading: 'How many beds?',
        intro: 'Three figures are still in print. None of them has been checked against a city hospital report.',
        groups: [
          {
            label: 'Opening capacity',
            accounts: [
              {
                who: 'Life on Davis Islands, November 2, 1927',
                text: '180 beds, about 90 of them for private patients.',
                refs: ['clm-12010', 'cfl-1211'],
              },
              {
                who: 'Tampa General Hospital timeline',
                text: 'Opened in 1927 with 186 beds, alongside the Gordon Keller School of Nursing.',
                refs: ['clm-12011', 'clm-9302', 'cfl-1211'],
              },
              {
                who: 'Kite-Powell and Wikipedia',
                text: '250 beds.',
                refs: ['clm-12035', 'cfl-1211'],
              },
            ],
          },
        ],
        note: 'Design capacity, opening capacity, and a later count may have been mixed. The question stays open.',
        refs: ['cfl-1211'],
      },
      {
        kind: 'accounts',
        heading: 'What it cost',
        intro: 'The 1927 paper and a modern encyclopedia give very different totals.',
        groups: [
          {
            label: 'Construction cost',
            accounts: [
              {
                who: 'Life on Davis Islands, November 2, 1927',
                text: 'Completed at a cost of $1,571,930, with furniture and equipment at an additional $113,000.',
                refs: ['clm-12009', 'cfl-1212'],
              },
              {
                who: 'Wikipedia',
                text: 'A final construction cost of $300,000.',
                refs: ['clm-12035', 'cfl-1212'],
              },
            ],
          },
        ],
        note: 'The 1927 contemporary figure is the stronger announcement. The conflict is still open.',
        refs: ['cfl-1212'],
      },
      {
        kind: 'text',
        heading: 'A memorial name',
        paragraphs: [
          'Tampa General Hospital says the hospital opened as a memorial to Gordon Keller and was fully accredited by the American College of Surgeons.',
          'In 1931 the city placed it under a hospital board, according to the same timeline.',
        ],
        refs: ['clm-12011', 'clm-12036', 'evt-12009', 'src-12019'],
      },
      { kind: 'figure', photos: ['ast-9303', 'ast-9304'] },
      {
        kind: 'text',
        heading: 'Later views',
        paragraphs: [
          'Burgert Brothers photographed the hospital and grounds on October 15, 1928, and the north facade across the water on May 29, 1930. A December 1, 1934 view shows the completed building seven years after the opening year.',
          'A 1930 postcard looks from the hospital toward the Tampa skyline. A March 4, 1934 photograph from Hillsborough Bay is held by the county library, and a related USF copy of that date is linked rather than shown.',
        ],
        refs: ['ast-9303', 'ast-9304', 'ast-12004', 'ast-9713', 'ast-9305', 'ast-12005'],
      },
      { kind: 'figure', photos: ['ast-12004', 'ast-9713', 'ast-9305'] },
      { kind: 'links', ids: ['ast-12005'] },
    ],
  },
  {
    n: 3,
    slug: 'bridge-golf-and-the-pool',
    title: 'Bridge, Golf, and the Pool',
    period: '1928 to 1929',
    deck: 'A concrete bridge opened the island to Bayshore. A nine-hole golf course and a swimming pool followed. Building on the lots themselves stayed slow.',
    lead: ['ast-9525', 'ast-12007'],
    era: '1928',
    related: [
      { href: '/stories/upstairs-for-a-swim', label: 'Roy Jenkins Pool, nearly a century above street level' },
      { href: '/places/roy-jenkins-pool', label: 'The pool on the map' },
    ],
    blocks: [
      {
        kind: 'text',
        heading: 'The permanent bridge',
        paragraphs: [
          'The wooden bridge that had carried the first cars was 26 feet wide. The permanent causeway described in November 1927 was 837 feet long and 82 feet wide, with a 42-foot roadway and 8-foot sidewalks.',
          'The catalog record and a Burgert photograph place the dedication of that permanent Davis Islands Bridge on May 16, 1928. Mayor D. B. McKay and other dignitaries stand on the new bridge in that picture.',
        ],
        refs: ['clm-12005', 'clm-9514', 'clm-0086', 'evt-0026', 'ast-9525', 'cfl-9501'],
      },
      {
        kind: 'myth',
        myth: 'The permanent bridge was dedicated in 1929',
        record: 'The catalog and the dedication photograph give May 16, 1928',
        body: [
          'One Civic Association reprint gives 1929. The catalog record and the Burgert photograph of the dedication give 1928.',
          'The year stays open until the May 17, 1928 Tampa Tribune coverage is transcribed. Until then the photograph and the catalog are the closer records.',
        ],
        refs: ['cfl-9501', 'clm-9514', 'ast-9525', 'evt-0026'],
      },
      {
        kind: 'text',
        heading: 'Nine holes',
        paragraphs: [
          'Rodney Kite-Powell reports that A. W. Tillinghast designed a nine-hole course of 3,060 yards. Construction began in late January 1927, and opening festivities were held on December 31, 1928.',
          'The Grand Canal crossed the second hole. The country-club clubhouse, already open, stood between the first and ninth fairways. The Life on Davis Islands issue that carried the headline “Golf Course is Begun” was not examined for this series.',
        ],
        refs: ['clm-12016', 'clm-9512', 'evt-12006', 'evt-12007'],
      },
      {
        kind: 'text',
        heading: 'A pool at a reduced plan',
        paragraphs: [
          'Kite-Powell reports that Davis Islands, Incorporated, completed the swimming pool in 1929 for $75,000 at Columbia Drive and Bosphorus Avenue.',
          'Kite-Powell, citing the Tampa Morning Tribune of September 15, 1929, says the company substituted ready-built metal lockers for wooden lockers. The same account describes alum, lime, chlorine, and rapid sand filters.',
        ],
        refs: ['clm-12017', 'evt-12008', 'src-12020'],
      },
      {
        kind: 'text',
        paragraphs: [
          'A children’s pool, a sunken pool, and extra dressing rooms were planned and mostly not built. The 1929 Tribune page was not read directly. No opening day was found.',
        ],
        refs: ['clm-12017', 'src-12020'],
      },
      {
        kind: 'text',
        heading: 'The pool in photographs',
        paragraphs: [
          'Burgert Brothers photographed the pool and garden on October 10, 1930. In June 1932 they photographed the garden entrance, with a diver on the diving tower.',
          'A USF copy of the 1930 pool negative is linked rather than shown. The county library copies are the pictures on this page.',
        ],
        refs: ['clm-12018', 'ast-9326', 'ast-12007', 'ast-12006', 'ast-9530'],
      },
      { kind: 'figure', photos: ['ast-9326'] },
      { kind: 'links', ids: ['ast-12006', 'ast-9530'] },
      {
        kind: 'text',
        heading: 'A slower pace of building',
        paragraphs: [
          'Kite-Powell’s reading of the 1931 directories is 115 structures, including 92 homes. Only 17 of 51 streets appeared in the 1931 city directory.',
          'These counts remain secondary until the directories themselves are read. The island had a bridge, a course, and a pool, and still had many empty streets.',
        ],
        refs: ['clm-12019', 'clm-0087'],
      },
    ],
  },
  {
    n: 4,
    slug: 'the-downtown-airport',
    title: 'The Downtown Airport',
    period: '1934 to 1938',
    deck: 'A municipal airport rose at the south end of the island. When it opened is still unsettled. The limestone terminal was finished in 1938.',
    lead: ['ast-9318', 'ast-9319'],
    era: '1930s',
    related: [
      { href: '/stories/an-airport-on-the-bay', label: 'The day a giant jet landed at Peter O. Knight by mistake' },
      { href: '/places/peter-o-knight-airport', label: 'The airport on the map' },
    ],
    blocks: [
      {
        kind: 'text',
        heading: 'A field at the south end',
        paragraphs: [
          'Construction of the municipal airport at the south end of the island began in June 1934.',
          'The field was named for Peter O. Knight.',
          'Knight’s scrapbooks at the University of Florida name Davis Islands and the municipal airport. The finding aid was examined. The scrapbooks themselves were not read.',
        ],
        refs: ['clm-12020', 'clm-0088', 'evt-0027', 'src-12010', 'src-12018'],
      },
      {
        kind: 'accounts',
        heading: 'When did the airport open?',
        intro: 'The opening year is still unsettled. Dedication, first operations, and first airline service are different events.',
        groups: [
          {
            label: 'Opening year',
            accounts: [
              {
                who: 'USF’s WPA photograph note, and Wikipedia',
                text: '1935. Wikipedia says the field was Tampa’s main airport from 1935 to 1945.',
                refs: ['clm-12026', 'cfl-0014'],
              },
              {
                who: 'Covington',
                text: 'Opened in 1936.',
                refs: ['clm-0088', 'cfl-0014'],
              },
              {
                who: 'Kite-Powell',
                text: 'Operational in early 1937, with 1937 revenues of $195, mostly from hangar rentals.',
                refs: ['clm-12021', 'cfl-0014'],
              },
            ],
          },
        ],
        note: 'The WPA year-end report and the 1937 dedication program were not examined. A 1936 aerial shows runways and does not settle the service date.',
        refs: ['cfl-0014', 'clm-12021', 'clm-12022', 'clm-12026'],
      },
      {
        kind: 'myth',
        myth: 'Peter O. Knight Airport opened in 1935',
        record: 'The opening year is not settled',
        body: [
          'Some modern summaries give 1935. Covington gives 1936. Kite-Powell gives early 1937, and cites a dedication celebration on November 27, 28 and 29, 1937.',
          'A dedication is not the same as first commercial service. Until the WPA records and the Tribune for 1936 to 1938 are read, the year stays open.',
        ],
        refs: ['cfl-0014', 'clm-12022', 'clm-12026', 'evt-12010'],
      },
      {
        kind: 'text',
        heading: 'The administration building',
        paragraphs: [
          'The Tony Jannus Administration Building, faced with Florida Keys limestone, was completed in 1938. A WPA photograph of the administration building is dated March 3, 1938.',
          'Burgert Brothers photographed the building across the bay on July 9, 1938, and the front facade and parking lot on February 27, 1939.',
        ],
        refs: ['clm-12023', 'evt-12011', 'ast-9317', 'ast-9318', 'ast-9319'],
      },
      { kind: 'links', ids: ['ast-9317'] },
      {
        kind: 'text',
        paragraphs: [
          'The present site’s “coquina” wording still needs a source. Florida Keys limestone and coquina are often confused.',
        ],
        refs: ['clm-12023', 'cfl-0014', 'src-12010'],
      },
      {
        kind: 'figures',
        heading: 'What the work cost',
        items: [
          { value: '$426,264', label: 'Overall construction cost in the HCAA master plan' },
          { value: '$105,343', label: 'WPA share given by secondary accounts' },
        ],
        note: 'The master-plan figure includes dredging for runways and filling of a western canal. Neither total has been checked against a WPA ledger.',
        refs: ['clm-12024', 'clm-12025', 'src-12010'],
      },
      {
        kind: 'text',
        heading: 'A park that was never built',
        paragraphs: [
          'Later, the city acquired waterfront land near the airport for a Spanish-American War park and museum.',
          'Kite-Powell reports that Congress authorized the project and that the memorial was never built. The city later auctioned lots from that tract.',
        ],
        refs: ['clm-12037'],
      },
      {
        kind: 'text',
        heading: 'The field in 1940',
        paragraphs: [
          'On December 20, 1940, Burgert Brothers photographed an airplane on the runway. A Florida Memory postcard of the airport, catalogued as about 1940, is linked only, because its rights field was blank.',
        ],
        refs: ['ast-9320', 'ast-12009'],
      },
      { kind: 'figure', photos: ['ast-9320'] },
      { kind: 'links', ids: ['ast-12009'] },
    ],
  },
  {
    n: 5,
    slug: 'the-island-in-wartime',
    title: 'The Island in Wartime',
    period: '1941 to 1945',
    deck: 'The civilian airport stayed open. Hotels took in trainees. In 1945 the Mirasol Plaza and the island company both changed hands.',
    lead: ['ast-9320'],
    era: 'war',
    related: [
      { href: '/stories/1954-city-auction', label: 'The park Tampa sold by the lot' },
      { href: '/stories/two-hotel-sites', label: 'The hotel that vanished from the picture' },
    ],
    blocks: [
      {
        kind: 'text',
        heading: 'More houses than before the war',
        paragraphs: [
          'Kite-Powell reports that by 1941 Davis Islands had 203 structures: 175 homes, 15 apartment and hotel buildings, and 13 commercial and public buildings.',
          'That count is secondary until the directories are read. It is the picture of the island on the eve of the war.',
        ],
        refs: ['clm-12027'],
      },
      {
        kind: 'text',
        heading: 'The civilian airport stayed open',
        paragraphs: [
          'After the Army Air Corps took Drew and Henderson fields, Peter O. Knight remained Tampa’s civilian airport, according to Kite-Powell.',
          'A proposed closure for the duration was opposed by the Tampa Aero Club. Passenger and private flying continued.',
        ],
        refs: ['clm-12028', 'src-12016'],
      },
      {
        kind: 'text',
        heading: 'Hotels for trainees',
        paragraphs: [
          'Kite-Powell reports that Davis Islands apartments and hotels, particularly the Mirasol and the Mirasol Plaza, housed military personnel training in Tampa.',
        ],
        refs: ['clm-12031', 'src-12016'],
      },
      {
        kind: 'text',
        heading: 'Civil Air Patrol at the terminal',
        paragraphs: [
          'Flying Minute Men says Civil Air Patrol Patrol Force 13 opened at Peter Knight Airport, using part of the terminal building, and later moved to Sarasota. The examined passage gives no start date and no move date.',
          'Wikipedia calls the unit Coastal Patrol Base 13. The same page says the field served as an auxiliary fighter landing field for Clearwater, Drew, and MacDill. Those military roles stay unverified until orders or airfield directories are read.',
        ],
        refs: ['clm-12029', 'clm-12030', 'evt-12014', 'src-12011', 'src-12013'],
      },
      {
        kind: 'text',
        heading: 'A MacDill article, only partly read',
        paragraphs: [
          'Abraham Scherr’s article on MacDill Field was identified for these years. Only the landing page and a search snippet were read.',
          'Its wartime details are not used here as settled facts.',
        ],
        refs: ['src-12012'],
      },
      {
        kind: 'text',
        heading: 'The 1944 map',
        paragraphs: [
          'The 1944 USGS Tampa quadrangle was compiled from 1942 aerial photographs. It is the best public-domain map lead for the wartime island and airport.',
          'The catalog record was examined. The sheet was not georeferenced for this series, and the map image is not shown here. The link opens the USGS catalog.',
        ],
        refs: ['ast-12008', 'src-12008', 'evt-12013'],
      },
      { kind: 'links', ids: ['ast-12008'] },
      {
        kind: 'text',
        heading: 'A film that names another crossing',
        paragraphs: [
          'A 1942 home movie on YouTube is described as naming the Davis Causeway. That crossing is not the Davis Islands bridge.',
          'The film was not watched frame by frame. It is not shown here as footage of Davis Islands.',
        ],
        refs: ['ast-12011', 'src-12017'],
      },
      { kind: 'links', ids: ['ast-12011'] },
      {
        kind: 'text',
        heading: 'Two sales in 1945',
        paragraphs: [
          'Kite-Powell reports that on January 10, 1945, Mr. and Mrs. Melvin Hudson bought the Mirasol Plaza Hotel at 115 East Davis Boulevard, formerly the Palmerin. It then became known as Hudson Manor.',
          'On October 22, 1945, W. Howard Frankland and three partners acquired Davis Islands, Incorporated, including 800 to 1,000 lots and the Davis Islands Country Club. Both dates rest on Kite-Powell citing the Tampa Morning Tribune. The newspaper pages were not read directly.',
        ],
        refs: ['clm-12033', 'clm-12032', 'clm-0089', 'evt-12012', 'evt-0028'],
      },
      {
        kind: 'accounts',
        heading: 'When did the airlines leave?',
        intro: 'The year the island stopped being Tampa’s main airline field is still unsettled.',
        groups: [
          {
            label: 'Last years of airline use',
            accounts: [
              {
                who: 'USF’s WPA photograph note, and Old Tampa Photos',
                text: 'Eastern and National flew from Peter O. Knight until 1946.',
                refs: ['clm-12038', 'cfl-1216'],
              },
              {
                who: 'Wikipedia',
                text: 'The field was Tampa’s main airport until 1945.',
                refs: ['clm-12026', 'clm-12038', 'cfl-1216'],
              },
            ],
          },
        ],
        note: 'Airline timetables for 1945 and 1946 have not been read.',
        refs: ['cfl-1216'],
      },
      {
        kind: 'text',
        heading: 'What the war years leave open',
        paragraphs: [
          'The civilian field stayed in use. The hotels took in trainees. The island company changed hands before the war was over.',
          'The opening day of the hospital, the opening year of the airport, and any surviving film of Davis Islands from these years are still unfinished questions.',
        ],
        refs: ['clm-12028', 'clm-12032', 'cfl-0014', 'cfl-4202', 'ast-12010', 'ast-12011'],
      },
    ],
  },
]

export const chapterBySlug = (slug: string) => chapters.find((c) => c.slug === slug)

export function chapterRefs(c: Chapter) {
  const refs = new Set<string>()
  const photos = new Set<string>(c.lead)
  const links = new Set<string>()
  for (const b of c.blocks) {
    if ('refs' in b) b.refs.forEach((r) => refs.add(r))
    if (b.kind === 'figure') b.photos.forEach((p) => photos.add(p))
    if (b.kind === 'links') b.ids.forEach((id) => links.add(id))
    if (b.kind === 'accounts') b.groups.forEach((g) => g.accounts.forEach((a) => a.refs.forEach((r) => refs.add(r))))
  }
  for (const p of photos) {
    refs.delete(p)
    const claim = photo(p).claim
    if (claim && seriesClaims.some((row) => row.id === claim)) refs.add(claim)
  }
  for (const id of links) refs.add(id)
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
      ...[...links].flatMap((id) => data.links.find((p) => p.id === id)?.sources ?? []),
    ]),
  ]
    .filter((id) => seriesSources.some((s) => s.id === id))
    .sort()
  return { claims, conflicts, events, sources, photos: [...photos], links: [...links] }
}

export function eraOf(start: string): Era {
  const y = Number(start.slice(0, 4))
  if (y <= 1926) return '1926'
  if (y === 1927) return '1927'
  if (y <= 1929) return '1928'
  if (y <= 1940) return '1930s'
  return 'war'
}
export const eras: { key: Era | 'all'; label: string }[] = [
  { key: 'all', label: 'All years' },
  { key: '1926', label: '1926' },
  { key: '1927', label: '1927' },
  { key: '1928', label: '1928 to 1929' },
  { key: '1930s', label: '1930 to 1940' },
  { key: 'war', label: '1941 to 1945' },
]
