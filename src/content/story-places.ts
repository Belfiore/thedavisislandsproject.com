// Where each Island Story is set on the 3D map: one table, read by the map's Stories layer, by the
// records that name their stories (a landmark's, a place's, an event's) and by the place pages.
//
// A story is pinned only where its own telling sets it at one place the map already draws: a
// landmark or an event. It is pinned beside that place's pin, in the years that pin is drawn. A
// story may also be named in the record of another place it tells of, without a second pin. A story
// about a time, a question or the whole island is not pinned; the owner decided which on
// 21 December 2026, and every story must be in one list or the other (tests/story-places.test.ts).
import { stories, type Story, type StoryId } from './stories'

/** The pin a story stands beside: a landmark's, or an event's. */
export type StoryAnchor = { landmark: string } | { event: string }
/** Other records that name the story: a landmark, an event, or one of the site's own places, by slug. */
export type StoryMention = StoryAnchor | { place: string }
export type StorySite = { story: StoryId; at: StoryAnchor; also?: StoryMention[] }

export const storySites: StorySite[] = [
  // Roy Jenkins Pool, the pool above the street.
  { story: 'S002', at: { landmark: 'roy-jenkins-pool' } },
  // The airport the airlines left, and the C-17 that landed there by mistake in 2012.
  { story: 'S004', at: { landmark: 'peter-o-knight-airport' }, also: [{ event: 'c-17-wrong-airport-landing-2012' }] },
  // The storefronts of East Davis; the story names the sign on the corner of Biscayne.
  { story: 'S003', at: { landmark: 'the-village-east-davis-blvd' }, also: [{ place: 'bay-isle-building' }] },
  // The Coliseum's dancers, skaters and bowlers, and the fire of 1967.
  { story: 'S009', at: { landmark: 'davis-islands-coliseum' }, also: [{ event: 'coliseum-fire-1967' }] },
  // Evacuating the hospital for Elena and Irma.
  { story: 'S007', at: { landmark: 'tampa-general-hospital' } },
  // The Phantom that came down on Geneva Place.
  { story: 'S013', at: { event: 'f-4c-phantom-crash-1966' } },
]

/**
 * The stories not pinned, and why. A pin would say a story happened at one point; these do not.
 * Helen Wainwright's swim is not pinned: she is drawn as a swimmer in the 1926 view only.
 */
export const unpinned: Record<Exclude<StoryId, (typeof storySites)[number]['story']>, string> = {
  S001: 'How the whole island took shape: a time, not one place',
  S005: 'Asks whether the Davis Arms became the Mirasol; one pin or two would answer it',
  S006: 'About the first sale of lots, not one place the map draws',
  S008: 'D. P. Davis was lost from a ship at sea, not on the island',
  S010: 'A swim around the islands; the report of it gives no surveyed course (clm-8264)',
  S011: 'A park that was never built is not a place the map draws',
  S012: 'The bust touched the whole island; not pinned yet, at the owner’s choice',
  S014: 'The first houses stood on several streets; one pin would hide the rest',
  S015: 'Helene and Milton were island-wide storms, not one place the map draws',
  S016: 'The Village and the old golf course cover more than one place on the map',
}

const bySlug = (slug: string) => stories.find((s) => s.slug === slug)
const byId = (id: StoryId) => stories.find((s) => s.id === id)!
export const storyBySlug = (slug?: string | null) => (slug ? bySlug(slug) : undefined)
/** Where a story is pinned, if it is. */
export const siteOf = (story: Story) => storySites.find((s) => s.story === story.id)

const anchorKey = (a: StoryMention) =>
  'landmark' in a ? 'landmark:' + a.landmark : 'event' in a ? 'event:' + a.event : 'place:' + a.place
/** The stories a record names: those pinned at it, then those that tell of it. */
export function storiesFor(record: { landmark?: string; event?: string; place?: string }): Story[] {
  const keys = new Set(
    [record.landmark && 'landmark:' + record.landmark, record.event && 'event:' + record.event, record.place && 'place:' + record.place].filter(Boolean),
  )
  const pinned = storySites.filter((s) => keys.has(anchorKey(s.at)))
  const told = storySites.filter((s) => !pinned.includes(s) && (s.also ?? []).some((a) => keys.has(anchorKey(a))))
  return [...pinned, ...told].map((s) => byId(s.story))
}

/**
 * The stories set in a year, by a year their own record gives: the year a story opens the atlas in,
 * or the year of the event it is pinned at. No year is read from a title or guessed.
 */
export function storiesIn(year: number, eventYear: (slug: string) => number | undefined): Story[] {
  return stories.filter((s) => {
    if (s.year === year) return true
    const at = siteOf(s)?.at
    return !!at && 'event' in at && eventYear(at.event) === year
  })
}
