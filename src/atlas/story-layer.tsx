'use client'
// The Island Stories on /explore. Each story set at one place on the map (story-places.ts) has a
// small pin beside that place's pin, drawn in the years the place's pin is drawn; the scene stands it
// just beside (scene.ts, placeLandmarks). On a phone the story pins give way to a mark on the place's
// own pin, whose record names its stories. A story opens in a card over the map (`?story=<slug>`),
// which says where it is set and leads to the whole story. Stories about a time are listed in the
// year they are set, under "About {year}".
import Link from 'next/link'
import { BookOpen } from 'lucide-react'
import { landmarkBySlug, stateAt, viewOf, type LandmarkView } from '@/content/landmark-catalog'
import { eventGroundAt, landAt, landmarksAt } from '@/content/island-state'
import { siteOf, storiesIn, storySites, type StoryAnchor } from '@/content/story-places'
import { swimCaption, swimSlug, swimYear } from './wainwright'
import { stories, type Story } from '@/content/stories'
import { RecordDrawer } from '@/components/record/drawer'
import { RecordSection, Related } from '@/components/record/parts'
import { local } from './geo'
import { events, eventYear, happened } from './event-layer'
import './stories-layer.css'

const storyOf = (id: string) => stories.find((s) => s.id === id)!
const eventOf = (slug: string) => events.find((e) => e.slug === slug)

/** Where a story's pin stands in a year: beside its place's pin, while that pin is drawn. */
export function storyPinAt(at: StoryAnchor, year: number) {
  if ('landmark' in at) {
    const l = landmarkBySlug(at.landmark)
    if (!l || stateAt(l, year) === 'unbuilt') return undefined
    const ground = landmarksAt(year).find((v) => v.landmark === l)?.ground
    return { point: l.point, state: stateAt(l, year), ground, name: l.name }
  }
  const e = eventOf(at.event)
  if (!e || !happened(e, year)) return undefined
  return { point: e.point, state: 'standing' as const, ground: eventGroundAt(e.slug, year, landAt(year)), name: e.name }
}

/** The stories pinned on the map of a year. */
export const pinnedIn = (year: number) => storySites.filter((s) => storyPinAt(s.at, year)).map((s) => storyOf(s.story))

/** The view the map flies to for a story: its landmark's own view, or one over its event's point. */
export function storyView(story: Story): LandmarkView | undefined {
  const at = siteOf(story)?.at
  if (!at) return undefined
  if ('landmark' in at) {
    const l = landmarkBySlug(at.landmark)
    return l ? viewOf(l) : undefined
  }
  const e = eventOf(at.event)
  return e ? { at: local(e.point), span: 420, bearing: 330, tilt: 55 } : undefined
}

/** The stories told at each pin, for its mark on a phone and its accessible name. */
export function toldAt(kind: 'landmark' | 'event', slug: string, year: number): Story[] {
  return storySites
    .filter((s) => (kind === 'landmark' ? 'landmark' in s.at && s.at.landmark === slug : 'event' in s.at && s.at.event === slug))
    .filter((s) => storyPinAt(s.at, year))
    .map((s) => storyOf(s.story))
}

export function StoryPins({
  year,
  match,
  active,
  hovered,
  onSelect,
  onHover,
}: {
  year: number
  /** Whether the list's category and search keep a story's place: its pin follows its place's. */
  match: (at: StoryAnchor) => boolean
  /** The story open, by slug. */
  active?: string
  hovered?: string
  onSelect: (slug: string) => void
  onHover: (id?: string) => void
}) {
  return (
    <>
      {storySites.map((site) => {
        const pin = storyPinAt(site.at, year)
        if (!pin) return null
        const s = storyOf(site.story)
        const on = s.slug === active
        const id = 'story:' + s.slug
        const pointed = hovered === id
        return (
          <button
            key={s.slug}
            className={'lmPin storyPin' + (on ? ' active' : '') + (pointed ? ' hovered' : '')}
            data-story-pin={s.slug}
            data-lon={pin.point[0]}
            data-lat={pin.point[1]}
            data-rank={4}
            data-state="standing"
            data-ground={pin.ground}
            data-match={on || match(site.at) ? '1' : '0'}
            data-filtered="0"
            data-active={on ? '1' : '0'}
            data-hovered={pointed ? '1' : '0'}
            aria-label={`Island Story: ${s.title}. Set at ${pin.name}`}
            aria-pressed={on}
            onClick={() => onSelect(s.slug)}
            onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(id)}
            onPointerLeave={(e) => e.pointerType === 'mouse' && onHover()}
            onFocus={() => onHover(id)}
            onBlur={() => onHover()}
            style={{ visibility: 'hidden' }}
          >
            <i aria-hidden="true">
              <BookOpen size={11} strokeWidth={2.4} />
            </i>
            <span className="lmPinLabel" aria-hidden="true">
              Island Story · {s.title}
            </span>
          </button>
        )
      })}
    </>
  )
}

/** A story's card over the map: what it is about, where it is set, and the way to the whole story. */
export function StoryCard({
  story,
  year,
  close,
  openLandmark,
  openEvent,
}: {
  story: Story
  year: number
  close: () => void
  openLandmark: (slug: string) => void
  openEvent: (slug: string) => void
}) {
  const at = siteOf(story)?.at
  const pin = at && storyPinAt(at, year)
  const where =
    at && 'landmark' in at
      ? { name: landmarkBySlug(at.landmark)?.name ?? '', detail: 'Landmark', open: () => openLandmark(at.landmark), data: { 'data-story-landmark': at.landmark } as Record<`data-${string}`, string> }
      : at
        ? {
            name: eventOf(at.event)?.name ?? '',
            detail: 'Event · ' + (eventOf(at.event)?.date_label ?? ''),
            open: () => openEvent(at.event),
            data: { 'data-story-event': at.event } as Record<`data-${string}`, string>,
          }
        : undefined
  return (
    <RecordDrawer
      id="storyCard"
      recordKey={story.slug}
      where="explore"
      kind="Island Story"
      title={story.title}
      meta={[story.topic, story.year && `Set in ${story.year}`]}
      notice={
        at && !pin ? (
          <p className="drawerNote">
            {'event' in at
              ? `It happened in ${eventYear(eventOf(at.event)!)}, after ${year}: its pin is on the map from then.`
              : `Its place is not yet built in ${year}: its pin is on the map from then.`}
          </p>
        ) : undefined
      }
      back="All places"
      onClose={close}
      closeLabel="Close story"
      expandable={false}
      className="storyCard"
      data={{ 'data-story-card': story.slug }}
    >
      <p className="storyDeck">{story.deck}</p>
      {story.slug === swimSlug && (
        <p className="drawerNote" data-wainwright-story>
          {year === swimYear
            ? swimCaption
            : 'She is drawn on the 1926 map only, as a swimmer around the islands. The newspaper report gives no surveyed course, and its date is the paper\'s, not the swim\'s.'}
        </p>
      )}
      <p className="storyActions">
        <Link className="primary" href={'/stories/' + story.slug} data-story-read={story.slug}>
          <BookOpen size={18} aria-hidden="true" /> Read the story
        </Link>
      </p>
      {where && (
        <RecordSection id="story-where" title="Where it is set">
          <Related
            items={[
              {
                key: 'where',
                title: where.name,
                detail: where.detail,
                onSelect: where.open,
                data: where.data,
              },
            ]}
          />
        </RecordSection>
      )}
    </RecordDrawer>
  )
}

/** The Island Stories set in the year shown, under "About {year}": a year their own record gives. */
export function YearStories({ year, onOpen }: { year: number; onOpen: (slug: string) => void }) {
  const set = storiesIn(year, (slug) => {
    const e = eventOf(slug)
    return e ? eventYear(e) : undefined
  })
  if (!set.length) return null
  return (
    <section className="yearStories" aria-labelledby="yearStoriesTitle" data-year-stories={year}>
      <h3 id="yearStoriesTitle">Island Stories set in {year}</h3>
      <ul>
        {set.map((s) => (
          <li key={s.slug}>
            <button className="linkButton" onClick={() => onOpen(s.slug)} data-year-story={s.slug}>
              {s.title}
            </button>
            <small>{s.topic}</small>
          </li>
        ))}
      </ul>
    </section>
  )
}
