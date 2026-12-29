// Server only. The island timeline (/timeline): the editorial cards and the legend's compact rows,
// compiled with the research behind them by scripts/compile-timeline.mjs into
// timeline.generated.json. Client components import timeline-index.ts instead, which carries only
// the list of cards.
//
// Neighbors' memories are not here: they are read from published Resident Stories at request time
// (src/components/timeline/memories.ts) and never compiled.
import data from './timeline.generated.json'
import { chapterHref, chapters } from './creation'
import { chapterHref as interwarHref, chapters as interwarChapters } from './interwar'
import { chapterHref as afterHref, chapters as afterChapters } from './after-1945'
import { sortKey } from './dates'
import { allLinkedVideos, type LinkedVideo } from './linked-videos'
import { stories } from './stories'

export type EvidenceClass =
  | 'verified_primary_fact'
  | 'corroborated_fact'
  | 'interpretation'
  | 'estimate'
  | 'community_recollection'
  | 'unverified_assertion'
  | 'speculation'
  | 'unknown'
export type Precision = 'day' | 'month' | 'year' | 'range' | 'approximate' | 'decade' | 'unknown'
export type EraKey = 'before' | 'making' | 'bust' | 'filling' | 'settled' | 'storms'
export type CategoryKey =
  'storms' | 'landmarks' | 'village' | 'davis' | 'sky' | 'law' | 'maps' | 'memories'
export type RowCategory = Exclude<CategoryKey, 'memories'>
export type Mark =
  | 'dot'
  | 'ring'
  | 'square-ink'
  | 'square-gold'
  | 'diamond'
  | 'triangle'
  | 'line'
  | 'circle'
  | 'dot-hollow'
/**
 * A date as stored (inclusive start, exclusive end), as a reader says it, and padded for sorting.
 * `either` marks a card whose day the accounts dispute: its text reads "October 6 or 10, 1924".
 */
export type When = {
  start: string
  end: string | null
  precision: Precision
  text: string
  sortKey: string
  either?: true
}

export type TimelineEra = {
  key: EraKey
  title: string
  span: string
  start: string | null
  end: string | null
  /** One sentence. */
  sentence: string
  /** Two to four sentences under the era's name on /timeline. */
  intro: string
  /** The start year of the era's first card, or null if it has none. */
  firstYear: number | null
}
export type TimelineCategory = {
  key: 'main' | CategoryKey
  name: string
  mark: Mark
  /** Rows the category adds. Null for Neighbors' memories, which are counted at request time. */
  count: number | null
}
export type MilestonePhoto = {
  asset: string
  src: string
  width: number
  height: number
  alt: string
  caption: string
  credit: {
    creator: string
    date: string
    repository: string
    licence: string
    licenceUrl: string | null
    pageUrl: string
    title: string | null
  }
  /** '/archive/<id>' when the photograph is in the site's archive, else null. */
  archive: string | null
  /** The research note on the photograph's date, when there is more to say than the catalog date. */
  dateNote: string | null
}
type FigureOf<Kind extends string, Data> = {
  kind: Kind
  /** What the chart shows, as a sentence. */
  title: string
  caption: string
  alt: string
  data: Data
}
/** A point in metres from the scene's origin, x east and y south. */
export type MapPoint = [number, number]
export type IslandsFigure = FigureOf<
  'islands',
  {
    islands: { name: string; acres: number; ring: MapPoint[] }[]
    today: MapPoint[][]
    claim: string
  }
>
export type BuildoutFigure = FigureOf<
  'buildout',
  {
    total: number
    readings: {
      year: number
      label: string
      built: number
      unclear: number
      vacant: number
      total: number
      claim: string
    }[]
  }
>
export type GaugeFigure = FigureOf<
  'gauge-helene',
  {
    station: string
    unit: 'ft MHHW'
    /** Hourly readings, ISO time in UTC and feet above MHHW to 2 decimals. */
    points: [string, number][]
    peak: { time: string; value: number; navd88: number }
    claim: string
  }
>
export type StormLevelsFigure = FigureOf<
  'storm-levels',
  {
    station: string
    unit: 'ft MHHW'
    levels: { storm: string; month: string; high: number; low: number }[]
  }
>
export type DemolitionsFigure = FigureOf<
  'demolitions',
  {
    years: { year: number; parcels: number }[]
    /** The year whose count is not complete. */ partial: number
  }
>
export type PricesFigure = FigureOf<
  'prices',
  { years: { year: number; median: number; sales: number }[]; dollars: number }
>
export type Figure =
  | IslandsFigure
  | BuildoutFigure
  | GaugeFigure
  | StormLevelsFigure
  | DemolitionsFigure
  | PricesFigure
/** One thing an event shows, in the order the page shows them. */
export type MediaItem =
  | ({ type: 'photo' } & MilestonePhoto)
  | ({ type: 'figure' } & Figure)
  /** A video from linked-videos.ts, with one of the site's own photographs as its still, if any. */
  | { type: 'video'; video: string; still: MilestonePhoto | null }
  | { type: 'link'; href: string; holder: string }
export type Milestone = {
  slug: string
  era: EraKey
  events: string[]
  when: When
  /** What happened, in one line: who did what. */
  title: string
  /** The name the list beside the timeline shows. */
  short: string
  /** The whole text, its paragraphs joined by spaces. */
  text: string
  paragraphs: string[]
  /** The first sentence, which the header search uses. */
  summary: string
  claims: string[]
  evidence_class: EvidenceClass
  /** The evidence word, from the most cautious cited claim. Kept as data; the card does not print it. */
  evidence: string
  /** True when a conflict the card shows is still open. */
  accountsDiffer: boolean
  /** The conflicts the card shows in View sources, in order. */
  conflicts: string[]
  waived: { id: string; reason: string }[]
  media: MediaItem[]
  /** The event's first photograph, for pages that show one picture of it (the homepage). */
  photo: MilestonePhoto | null
  links: {
    /** '/explore?...' or '/explore'. */
    map: string
    story:
      | null
      | { kind: 'story'; slug: string; href: string }
      | { kind: 'chapter'; series: ChapterSeries; slug: string; href: string }
    page: null | { href: string; text: string }
  }
}
export type TimelineRow = {
  /** An evt id, 'snap-...', 'vlg-<building>-<date>-<type>' or 'wf-<landmark>-<year>'. */
  id: string
  category: RowCategory
  era: EraKey
  when: When
  title: string
  evidence_class: EvidenceClass | null
  /** The evidence word. A storm with no island record reads "No island record found". */
  evidence: string
  href: string
  source:
    | 'storms'
    | 'creation'
    | 'interwar'
    | 'houses'
    | 'village-sales'
    | 'village-changes'
    | 'old-tampa-photos'
    | 'buildout'
    | 'waterfront'
  /** The research events behind the row (none for village changes and buildout readings). */
  events: string[]
  thumb: null | { src: string; width: number; height: number; alt: string; credit: string }
}
export type TimelineClaim = {
  id: string
  value: string
  evidence_class: EvidenceClass
  evidence: string
  sources: string[]
}
export type TimelineConflict = {
  id: string
  title: string
  sides: string
  reason: string
  status: string
  open: boolean
  members: string[]
}
export type TimelineSource = {
  id: string
  title: string
  creator: string | null
  publisher: string | null
  date: string | null
  url: string | null
  repository: string | null
}
export type TimelineData = {
  asOf: string
  intro: { h1: string; lede: string }
  eras: TimelineEra[]
  categories: TimelineCategory[]
  milestones: Milestone[]
  rows: TimelineRow[]
  claims: Record<string, TimelineClaim>
  conflicts: Record<string, TimelineConflict>
  sources: Record<string, TimelineSource>
  suppressed: { id: string; reason: string }[]
  held: { id: string; title: string; reason: string }[]
  intake: { ref: string; what: string; reason: string }[]
}

export const timelineData = data as unknown as TimelineData
export const milestones = timelineData.milestones
export const rows = timelineData.rows
export const timelineEras = timelineData.eras
export const categories = timelineData.categories
/** The legend's order, which is also the order of rows that share a date. */
export const categoryOrder: CategoryKey[] = [
  'storms',
  'landmarks',
  'village',
  'davis',
  'sky',
  'law',
  'maps',
  'memories',
]

function required<T>(map: Record<string, T>, id: string, kind: string): T {
  const value = map[id]
  if (!value) throw new Error(`Unknown timeline ${kind} ${id}`)
  return value
}
export const claimById = (id: string) => required(timelineData.claims, id, 'claim')
export const conflictById = (id: string) => required(timelineData.conflicts, id, 'conflict')
export const sourceById = (id: string) => required(timelineData.sources, id, 'source')

/**
 * The name a reader would know a source by, where the register's title is written for researchers
 * (layer names, item numbers, what was examined). The sources page keeps the register's own title.
 */
export const plainSourceNames: Record<string, string> = {
  'src-0009': 'Davis Islands Reaches Historic Milestone, Davis Islands Civic Association, 2004',
  'src-0011': 'Mediterranean Revival Style Buildings of Davis Islands, National Register form',
  'src-0012': 'Bay Isle Commercial Building, National Register form',
  'src-0013': 'State ex rel. Buford v. City of Tampa, Florida Supreme Court, 1924',
  'src-0020': 'Burgert Brothers Photographic Collection',
  'src-0027': 'Life on Davis Islands, November 2, 1927',
  'src-0028': 'City of Tampa building permit ledgers, 1925 to 1932',
  'src-0031': 'City of Tampa web page on Davis Islands',
  'src-0095': 'Hillsborough County parcel records, 2026',
  'src-0099': 'Gandy Photograph Collection',
  'src-0188': 'Raised on Davis Island, a public Facebook group',
  'src-0196':
    'Davis Islands Coliseum Bowling Demolition, Tampa, photograph, University of South Florida',
  'src-11001': 'Davis Islands Vintage Photos, Old Tampa Photos',
  'src-11022': 'Crash of McDonnell Douglas F-4C Phantom II on Davis Islands, Old Tampa Photos',
  'src-11033': 'McDonnell Douglas F-4C Phantom II crash on Davis Islands, Old Tampa Photos',
  'src-12001': 'Life on Davis Islands, November 2, 1927',
  'src-1201': 'Tropical Cyclone Report: Hurricane Helene',
  'src-12015': 'Davis Islands and the Depression, by Rodney Kite-Powell',
  'src-12019': 'History of Tampa General Hospital, the hospital’s own timeline',
  'src-1206': 'Atlantic hurricane database, 1851 to 2025',
  'src-1207': 'NOAA tide gauge records for Tampa Bay',
  'src-1213': 'Hillsborough County permit records',
  'src-1219': 'City of Tampa Vulnerability Assessment Report, 2025',
  'src-13007': 'D. P. Davis Drowns on Way to Europe, The Evening Star, October 13, 1926',
  'src-13008': 'Ship reports on D. P. Davis, The Washington Times, October 14, 1926',
  'src-13101': 'Travel article on Tampa, The Evening Star, October 21, 1925',
  'src-13102': 'Few Realize How Florida Is Growing, The Evening Star, November 1, 1925',
  'src-13103': 'Article on D. P. Davis, The Washington Times, December 10, 1925',
  'src-2201': 'In Search of David Paul Davis, master’s thesis by Rodney Kite-Powell, 2003',
  'src-2206': 'From Grocery Clerk to Millionaire Developer, Suniland magazine, February 1925',
  'src-2207': 'Burgert Brothers photographs of the Davis sales office, 1924 to 1926',
  'src-2208': 'Burgert Brothers photographs of the Davis office and buses',
  'src-2209': 'Hurst v. D. P. Davis Properties, U.S. Court of Appeals, 1934',
  'src-4201': 'Aerial photographs of Hillsborough County, 1957, University of Florida',
  'src-4208': 'U.S. Geological Survey maps of Tampa, 1944 and 1947',
  'src-4212': 'Sanborn insurance maps of Tampa, 1931',
  'src-9301': 'History of Tampa General Hospital, the hospital’s own timeline',
  'src-9302': 'Tampa General Hospital page on the Taneja Tower',
  'src-9309': 'Peter O. Knight Airport Administration Building, photograph, March 3, 1938',
  'src-9420': 'Report on the Historic Preservation Commission meeting of July 2025',
  'src-9421': 'City of Tampa building outlines and addresses',
  'src-9501': 'Palace of Florence Apartments, National Register form',
  'src-9504': 'The Davis Islands Coliseum, Tampa Bay History Center essay',
  'src-9506': 'The Davis Islands Swimming Pool, Tampa Bay History Center essay',
  'src-9508':
    'The Davis Islands Bridge, the Mirasol and the Tennis Courts, Davis Islands Civic Association',
  'src-9513': 'The Coliseum and the Tennis Club, Old Tampa Photos',
  'src-9514': 'Burgert Brothers photographs of Davis Islands landmarks',
  'src-9515': 'Hillsborough County parcel records, 2026',
  'src-9516': 'City of Tampa list of historic designations',
  'src-9901': 'State ex rel. Buford v. City of Tampa, Florida Supreme Court, 1924',
  'src-9902': 'Hurst v. D. P. Davis Properties, U.S. Court of Appeals, 1934',
  'src-9906': 'Photographs of 1920s buildings on Davis Islands, Wikimedia Commons',
  'src-9907': 'The Majestic leaving Southampton, September 2, 1925, photograph by Agence Rol',
  'src-9908': 'Our measurements of the old charts',
  'src-9909': 'U.S. consumer price index, 1924 to 2026',
  'src-9910': 'City and real estate web pages that give 875 acres',
}
/** A source's name in View sources: the plain one, else the register's title without its dashes. */
export function sourceName(id: string): string {
  const { title } = sourceById(id)
  const house = /^(House at .+) \(National Register/.exec(title)
  if (house) return house[1] + ', National Register form'
  return plainSourceNames[id] ?? title.replace(/\s+[\u2013\u2014]\s+/g, ': ')
}
/** The linked video an event shows. A missing one stops the build. */
export function videoById(id: string): LinkedVideo {
  const video = allLinkedVideos.find((v) => v.id === id)
  if (!video) throw new Error('The timeline shows the unknown video ' + id)
  return video
}
for (const m of milestones)
  for (const item of m.media) if (item.type === 'video') videoById(item.video)

export const milestoneBySlug = (slug: string) => milestones.find((m) => m.slug === slug)

/** The era a padded date falls in: start inclusive, end exclusive. */
export function eraOfSortKey(key: string): EraKey {
  const era = timelineEras.find(
    (e) =>
      (e.start === null || sortKey(e.start) <= key) && (e.end === null || key < sortKey(e.end)),
  )
  if (!era) throw new Error('No timeline era for ' + key)
  return era.key
}

/** The Island Stories series whose chapters a card can link to, by the series' slug. */
export type ChapterSeries = 'creation-1924-1926' | 'interwar-1927-1945' | 'after-1945'
/** Each series' chapters, as a card's story link names them: slug, title and page. */
export const seriesChapters: Record<
  ChapterSeries,
  { slug: string; title: string; href: string }[]
> = {
  'creation-1924-1926': chapters.map((c) => ({
    slug: c.slug,
    title: c.title,
    href: chapterHref(c),
  })),
  'interwar-1927-1945': interwarChapters.map((c) => ({
    slug: c.slug,
    title: c.title,
    href: interwarHref(c),
  })),
  'after-1945': afterChapters.map((c) => ({ slug: c.slug, title: c.title, href: afterHref(c) })),
}

/** The cards whose story link names this Island Story, in timeline order. The story's page links back to each. */
export const cardsForStory = (slug: string) =>
  milestones.filter((m) => m.links.story?.kind === 'story' && m.links.story.slug === slug)

/** The cards whose story link names this chapter of a series, in timeline order. The chapter links back to each. */
export const cardsForChapter = (series: ChapterSeries, slug: string) =>
  milestones.filter((m) => {
    const link = m.links.story
    return link?.kind === 'chapter' && link.series === series && link.slug === slug
  })

/** The card that tells a research event, if any: the storms page links to the card for evt-1222. */
export const cardWithEvent = (id: string) => milestones.find((m) => m.events.includes(id))

/** The Island Story or series chapter a card links to, with its title for the link's name. */
export function storyLink(m: Milestone): { href: string; title: string } | null {
  const link = m.links.story
  if (!link) return null
  if (link.kind === 'chapter') {
    const chapter = seriesChapters[link.series]?.find((c) => c.slug === link.slug)
    if (!chapter)
      throw new Error(
        `Timeline card ${m.slug} links to unknown chapter ${link.series}/${link.slug}`,
      )
    return { href: chapter.href, title: chapter.title }
  }
  const story = stories.find((s) => s.slug === link.slug)
  if (!story) throw new Error(`Timeline card ${m.slug} links to unknown story ${link.slug}`)
  return { href: '/stories/' + story.slug, title: story.title }
}
