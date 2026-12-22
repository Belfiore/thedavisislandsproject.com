// The list of island timeline cards for client components: the header search, the Explore year
// link and the saved shelf. Safe to import anywhere: it reads only the small index file that
// scripts/compile-timeline.mjs writes beside timeline.generated.json, and the date helpers.
import index from './timeline-index.generated.json'
import { sortKey } from './dates'

export type TimelineIndexEntry = {
  slug: string
  title: string
  start: string
  /** Exclusive, like every end in the research. */
  end: string | null
  precision: string
  /** The date as the timeline prints it, including the "October 6 or 10, 1924" form for a disputed day. */
  text: string
  era: 'before' | 'making' | 'bust' | 'filling' | 'settled' | 'storms'
  sortKey: string
  /** The card's one or two sentences, for the header search. */
  summary: string
}

export const timelineIndex = index as TimelineIndexEntry[]

export const timelineHref = (slug: string) => '/timeline#' + slug

/**
 * The cards whose interval contains any day of the year: the start comes before the next year and
 * the exclusive end comes after the year begins, so a card ending "2026-05" is in 2026 and one ending
 * "1880" is not in 1880. A card with no end (or an end not after its start, which eventDate also
 * ignores) belongs to its start year.
 */
export function cardsInYear(year: number) {
  const from = `${year}-01-01`
  const next = `${year + 1}-01-01`
  return timelineIndex.filter((e) => {
    const start = sortKey(e.start)
    const end = e.end && sortKey(e.end) > start ? sortKey(e.end) : null
    return end ? start < next && end > from : Number(e.start.slice(0, 4)) === year
  })
}

/** The card's date as a reader says it, exactly as the timeline prints it. */
export const dateOf = (e: Pick<TimelineIndexEntry, 'text'>) => e.text
