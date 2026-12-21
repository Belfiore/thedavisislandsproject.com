// One historical event as its record drawer tells it: what happened, from the published catalog's
// claims about it; the photographs of it the site may show; the photographs of it held elsewhere;
// where the sources disagree; and the stories, places and landmarks connected to it.
//
// Nothing is reworded. A claim's own words are its paragraph and its evidence label (Unverified,
// Recollection) travels with it. A claim in a dispute is never told alone: it is shown with the
// other accounts, under the dispute's question.
import {
  claims,
  conflicts,
  disputes,
  source as catalogSource,
  sources as catalogSources,
  type Claim,
  type Dispute,
} from './evidence'
import {
  entriesFor,
  eventBySlug,
  photosOfEvent,
  type EventPhoto,
  type IslandEvent,
  type OtpEntry,
} from './old-tampa-photos'
import type { Story } from './stories'
import { storiesFor } from './story-places'

/**
 * The claims an event's overview opens with, where the Island Story about it chose them for its own
 * opening passage (src/content/essays.ts, S013). Otherwise the first claims in catalog order.
 */
const leadClaims: Record<string, string[]> = { 'evt-11001': ['clm-11035', 'clm-11038'] }

export type EventDispute = { id: string; question: string; accounts: Claim[] }
export type EventRecord = {
  event: IslandEvent
  /** The catalog's claims about the event that are told on their own: the lead claims, then catalog order. */
  told: Claim[]
  /** Accounts that disagree, each under its question. */
  disputes: EventDispute[]
  /** Photographs of the event the site may show. */
  photos: EventPhoto[]
  /** Photographs of it held by archives that do not allow copies. */
  elsewhere: OtpEntry[]
  /** Island Stories told about the event. */
  stories: Story[]
}

const knownSource = (id: string) => catalogSources.some((s) => s.id === id)
/** A catalog source by id, or the event's own source of that id (its index page). */
export function eventSource(e: IslandEvent, id: string) {
  if (knownSource(id)) return catalogSource(id)
  const own = e.sources.find((s) => s.id === id)
  return own
    ? { id: own.id, title: own.title, href: own.url ?? '', creator: '', repository: '', date: '' }
    : undefined
}

/** The record of an event, by its slug (`f-4c-phantom-crash-1966`), or nothing for another slug. */
export function eventRecord(slug: string): EventRecord | undefined {
  const event = eventBySlug(slug)
  if (!event) return undefined
  const about = claims.filter(
    (c) => c.subject === event.id || (c.eventIds as string[]).includes(event.id),
  )
  const disputed = [...new Set(about.flatMap((c) => c.conflict_refs as string[]))]
  const disputesOf = disputed.flatMap((id) => {
    const register = conflicts.find((c) => c.id === id)
    if (!register) return []
    const accounts = register.members.flatMap((m) => claims.find((c) => c.id === m) ?? [])
    return [{ id, question: disputes[id as Dispute]?.heading ?? 'The sources disagree', accounts }]
  })
  const told = about.filter((c) => !c.conflict_refs.length)
  const lead = leadClaims[event.id] ?? []
  const rank = (id: string) => (lead.includes(id) ? lead.indexOf(id) : lead.length)
  return {
    event,
    told: told
      .map((c, i) => ({ c, i }))
      .sort((a, b) => rank(a.c.id) - rank(b.c.id) || a.i - b.i)
      .map(({ c }) => c),
    disputes: disputesOf,
    photos: photosOfEvent(event.id),
    elsewhere: entriesFor({ eventId: event.id }),
    stories: storiesFor({ event: slug }),
  }
}

/** "1966-05-26" to "May 26, 1966"; an event's own label ("26 May 1966, about 8:00 AM") is month first too. */
export const eventDate = (label: string) =>
  label.replace(
    /^(\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December) (\d{4})/,
    '$2 $1, $3',
  )
