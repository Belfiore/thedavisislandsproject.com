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
export type CategoryKey = 'storms' | 'landmarks' | 'village' | 'davis' | 'sky' | 'law' | 'maps' | 'memories'
export type RowCategory = Exclude<CategoryKey, 'memories'>
export type Mark = 'dot' | 'ring' | 'square-ink' | 'square-gold' | 'diamond' | 'triangle' | 'line' | 'circle' | 'dot-hollow'
/**
 * A date as stored (inclusive start, exclusive end), as a reader says it, and padded for sorting.
 * `either` marks a card whose day the accounts dispute: its text reads "October 6 or 10, 1924".
 */
export type When = { start: string; end: string | null; precision: Precision; text: string; sortKey: string; either?: true }

export type TimelineEra = {
  key: EraKey
  title: string
  span: string
  start: string | null
  end: string | null
  sentence: string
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
export type BuildoutFigure = {
  kind: 'buildout-1957'
  caption: string
  alt: string
  data: { total: number; built: number; unclear: number; vacant: number; notRead: number; claim: string }
}
export type GaugeFigure = {
  kind: 'gauge-helene'
  caption: string
  alt: string
  data: {
    station: string
    unit: 'ft MHHW'
    /** Hourly readings, ISO time in UTC and feet above MHHW to 2 decimals. */
    points: [string, number][]
    peak: { time: string; value: number; navd88: number }
    claim: string
  }
}
export type Milestone = {
  slug: string
  era: EraKey
  events: string[]
  when: When
  title: string
  text: string
  claims: string[]
  evidence_class: EvidenceClass
  /** The evidence word, from the most cautious cited claim. */
  evidence: string
  /** True when a conflict the card shows is still open. */
  accountsDiffer: boolean
  /** The conflicts the card shows in How we know, in order. */
  conflicts: string[]
  waived: { id: string; reason: string }[]
  photoState: 'photo' | 'figure' | 'link_out' | 'wanted'
  photo: MilestonePhoto | null
  figure: BuildoutFigure | GaugeFigure | null
  linkOut: { href: string; holder: string } | null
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
export type TimelineClaim = { id: string; value: string; evidence_class: EvidenceClass; evidence: string; sources: string[] }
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
export const categoryOrder: CategoryKey[] = ['storms', 'landmarks', 'village', 'davis', 'sky', 'law', 'maps', 'memories']

function required<T>(map: Record<string, T>, id: string, kind: string): T {
  const value = map[id]
  if (!value) throw new Error(`Unknown timeline ${kind} ${id}`)
  return value
}
export const claimById = (id: string) => required(timelineData.claims, id, 'claim')
export const conflictById = (id: string) => required(timelineData.conflicts, id, 'conflict')
export const sourceById = (id: string) => required(timelineData.sources, id, 'source')
export const milestoneBySlug = (slug: string) => milestones.find((m) => m.slug === slug)

/** The era a padded date falls in: start inclusive, end exclusive. */
export function eraOfSortKey(key: string): EraKey {
  const era = timelineEras.find(
    (e) => (e.start === null || sortKey(e.start) <= key) && (e.end === null || key < sortKey(e.end)),
  )
  if (!era) throw new Error('No timeline era for ' + key)
  return era.key
}

/** The Island Stories series whose chapters a card can link to, by the series' slug. */
export type ChapterSeries = 'creation-1924-1926' | 'interwar-1927-1945' | 'after-1945'
/** Each series' chapters, as a card's story link names them: slug, title and page. */
export const seriesChapters: Record<ChapterSeries, { slug: string; title: string; href: string }[]> = {
  'creation-1924-1926': chapters.map((c) => ({ slug: c.slug, title: c.title, href: chapterHref(c) })),
  'interwar-1927-1945': interwarChapters.map((c) => ({ slug: c.slug, title: c.title, href: interwarHref(c) })),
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
    if (!chapter) throw new Error(`Timeline card ${m.slug} links to unknown chapter ${link.series}/${link.slug}`)
    return { href: chapter.href, title: chapter.title }
  }
  const story = stories.find((s) => s.slug === link.slug)
  if (!story) throw new Error(`Timeline card ${m.slug} links to unknown story ${link.slug}`)
  return { href: '/stories/' + story.slug, title: story.title }
}
