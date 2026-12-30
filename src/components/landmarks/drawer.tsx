'use client'
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Clock, Feather, MapPin, Navigation } from 'lucide-react'
import {
  exploreHref,
  isLost,
  landmarkBySlug,
  placeOf,
  statusLabel,
  type CatalogLandmark,
} from '@/content/landmark-catalog'
import { loadStory, type LandmarkStory } from '@/content/landmark-stories'
import { landmarkNotes, landmarkStory } from '@/content/landmark-copy'
import { present } from '@/content/records'
import { standingYear } from '@/content/island-state'
import { entriesFor, eventsForLandmark } from '@/content/old-tampa-photos'
import { eventDate } from '@/content/event-records'
import { storiesFor } from '@/content/story-places'
// Not from village.ts: that would fetch the Village's whole record, 577 kB, for one address.
import { villageHref } from '@/content/village-href'
import { LinkedVideos } from '@/components/linked-videos'
import { useLocalEdition } from '@/community/client'
import { StatusDot } from './parts'
import { MemoriesPanel } from '@/components/resident-stories/memories-panel'
import type { MemoryGroup } from '@/resident-stories/types'
import { RecordDrawer } from '@/components/record/drawer'
import { CitationScope, SourceNotes } from '@/components/record/citations'
import { Elsewhere, RecordMedia } from '@/components/record/media'
import {
  ActionLink,
  Disclosure,
  FullRecordButton,
  Overview,
  RecordFoot,
  RecordLinks,
  RecordSection,
  Related,
  Timeline,
  type RelatedItem,
} from '@/components/record/parts'
import { otpCard } from '@/components/record/catalog'
import type { RecordSource } from '@/components/record/sources'
import { asItem, leadOf, looselyDated, monthFirst } from './photos'
export { asItem, leadOf, monthFirst }

/** The address of a landmark, full screen when it is shown so. */
export const shareHref = (slug: string, full: boolean) => exploreHref(slug) + (full ? '&view=full' : '')

const precisionWords: Record<string, string> = {
  parcel_centroid: 'the centre of today’s parcel',
  block_approximate:
    'the block where the building stood, since the lot lines have changed',
  basin_centroid: 'the middle of the basin',
  bridge_midpoint: 'the middle of the bridge',
  osm_feature_centroid: 'the middle of the mapped park',
  faa_arp: 'the FAA’s airport reference point',
}
/** Research's categories, in words a visitor would use. */
const kinds: Record<string, string> = {
  social_nightlife: 'Social club',
  lost_landmark: 'Lost landmark',
  historic_hotel_apartments: 'Historic building',
  gateway_bridge: 'Bridge and gateway',
  commercial_village: 'Shops and main street',
  park_recreation: 'Park and recreation',
  civic_hospital: 'Civic and community',
  marina_waterfront: 'Waterfront',
  aviation: 'Aviation',
}
const distance = (m: number) =>
  m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`
const miles = (mi: number) => `${mi < 0.1 ? mi.toFixed(2) : mi.toFixed(1)} mi`

/**
 * The record of one landmark, shared by the home page and /explore, in the site's record drawer.
 * Its order is a reader's: what and where it is, its photographs, a short introduction, the facts
 * people remember and its dates, then the places and events round it, and only then the
 * measurements, the notes on how the map draws it and the sources. "View full record" opens the
 * whole story over the map, for reading.
 *
 * Research wrote each landmark's story from a list of sources without tying paragraphs to them, so
 * the story is cited as a whole (1–n). The waterfront records' facts are cited the same way.
 */
export default function StoryDrawer({
  slug,
  where,
  year,
  close,
  select,
  seeYear,
  openPlace,
  openEvent,
  memories,
}: {
  slug: string
  /** `home`: a sheet over the page. `explore`: the panel beside the 3D map. */
  where: 'home' | 'explore'
  /** The year the map shows, on /explore. */
  year?: number
  close: () => void
  /** Opens another landmark in the same drawer. */
  select: (slug: string) => void
  /** On /explore: moves the year slider, keeping the landmark open. */
  seeYear?: (year: number) => void
  /** On /explore: opens the site's own place record on the map. */
  openPlace?: (slug: string) => void
  /** On /explore: opens an event that happened here, on the map of its year. */
  openEvent?: (slug: string) => void
  /** Published resident stories about this landmark, when Resident Stories is on. */
  memories?: MemoryGroup
}) {
  // Only a landmark with a stable id can collect stories. Others keep the general invitation.
  if (memories && !memories.refs.length) memories = undefined
  const l = landmarkBySlug(slug)
  const local = useLocalEdition()
  const [story, setStory] = useState<LandmarkStory>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    setStory(undefined)
    setFailed(false)
    loadStory(slug)
      .then((s) => live && (s ? setStory(s) : setFailed(true)))
      .catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [slug])
  const items = useMemo(() => (story ? story.media.map(asItem) : []), [story])
  const sources = useMemo<RecordSource[]>(
    () =>
      (story?.sources ?? []).map((s) => ({
        id: s.id,
        title: s.title,
        publisher: s.publisher || undefined,
        date: s.date ?? undefined,
        url: s.url,
      })),
    [story],
  )
  if (!l) return null
  const ids = sources.map((s) => s.id)
  const mapYear = where === 'explore' ? year : undefined
  const lead = story ? leadOf(story.media, story.lead, mapYear) : -1
  const leadPhoto = lead >= 0 ? story!.media[lead] : undefined
  const yearNote =
    leadPhoto && mapYear !== undefined && mapYear < present && leadPhoto.year !== mapYear
      ? `Photographed ${leadPhoto.date_note ? looselyDated(leadPhoto.date) : 'in ' + leadPhoto.year}. The map is set to ${mapYear}.`
      : undefined
  const place = placeOf(l)
  const lost = isLost(l)
  // A lost landmark is shown in the last year it stood on land drawn from a map of that time.
  const thenYear = lost ? standingYear(l) : null
  const then = where === 'explore' && seeYear && thenYear !== null
  const shownIn = year ?? 0
  const told = story ? landmarkStory(l.slug, story) : undefined
  const [intro, ...rest] = told
    ? told.record
      ? [told.record.summary, ...told.paragraphs]
      : told.paragraphs
    : []
  const dates = told?.record
    ? told.record.milestones
    : lost && l.year_built !== null && l.year_demolished !== null
      ? [
          { date: String(l.year_built), year: l.year_built, text: 'Built' },
          { date: String(l.year_demolished), year: l.year_demolished, text: 'Demolished' },
        ]
      : []
  // What the map's year means for this landmark. Today, for a standing landmark, goes without saying.
  const yearLine =
    where !== 'explore' || year === undefined
      ? undefined
      : l.year_built !== null && shownIn < l.year_built
        ? `Not yet built in ${shownIn}. It dates from ${l.year_built}.`
        : l.year_built === null && shownIn < present
          ? `The map shows it today only, not in ${shownIn}.`
          : lost && l.year_demolished !== null && shownIn >= l.year_demolished
            ? `Gone by ${shownIn}. It was demolished in ${l.year_demolished}, and a faint ring marks where it stood.`
            : lost
              ? `Standing in ${shownIn}. Demolished ${l.year_demolished}.`
              : shownIn < present
                ? `Standing in ${shownIn}, the year the map shows.`
                : undefined
  const lifespan = l.era_label.replace(/\s*\(Lost\)$/, '')
  const events = eventsForLandmark(l.slug)
  const related: RelatedItem[] = [
    ...events.map((ev) => ({
      key: ev.id,
      title: ev.name,
      detail: 'Event · ' + eventDate(ev.date_label),
      onSelect: openEvent ? () => openEvent(ev.slug) : undefined,
      href: '/places/' + ev.slug,
      marker: <i className="rdEventMark" aria-hidden="true" />,
      data: { 'data-related-event': ev.slug } as Record<`data-${string}`, string>,
    })),
    ...l.nearest.map((n) => ({
      key: n.slug,
      title: n.name,
      detail: `${distance(n.distance_m)} · ${miles(n.distance_mi)} away`,
      onSelect: () => select(n.slug),
      marker: <StatusDot status={n.status} />,
      data: { 'data-nearby': n.slug } as Record<`data-${string}`, string>,
    })),
  ]
  // The Island Stories set at this landmark or telling of it (story-places.ts).
  const tales: RelatedItem[] = storiesFor({ landmark: l.slug }).map((s) => ({
    key: s.id,
    title: s.title,
    detail: 'Island Story · ' + s.topic,
    href: '/stories/' + s.slug,
    data: { 'data-related-story': s.slug } as Record<`data-${string}`, string>,
  }))
  const elsewhere = entriesFor({ landmark: l.slug }).map(otpCard)
  const mapAction =
    where === 'home' ? (
      <Link className="secondary" href={exploreHref(l.slug)}>
        <Navigation size={17} aria-hidden="true" /> Fly to on 3D map
      </Link>
    ) : then ? (
      shownIn === thenYear ? (
        <button className="secondary" onClick={() => seeYear!(present)}>
          <Clock size={17} aria-hidden="true" /> See the site today
        </button>
      ) : (
        <button className="secondary" onClick={() => seeYear!(thenYear!)}>
          <Clock size={17} aria-hidden="true" /> See it in {thenYear}
        </button>
      )
    ) : null
  return (
    <CitationScope prefix={'lm-' + l.slug} sources={sources}>
      <RecordDrawer
        id="lm-drawer"
        recordKey={l.slug}
        where={where}
        kind={kinds[l.category]}
        title={l.name}
        meta={[
          <>
            <MapPin size={15} aria-hidden="true" className="rdMetaIcon" /> {l.address}
          </>,
        ]}
        status={
          <p className={'lmState ' + l.status}>
            <StatusDot status={l.status} />
            <span>
              {statusLabel(l)} · {lifespan}
            </span>
          </p>
        }
        notice={
          yearLine && (
            <p className="lmYearNote" data-year-note>
              <Clock size={15} aria-hidden="true" />
              {yearLine}
            </p>
          )
        }
        back={where === 'explore' ? 'All landmarks' : undefined}
        onClose={close}
        closeLabel="Close landmark story"
        shareUrl={where === 'home' ? () => location.origin + exploreHref(l.slug) : undefined}
        className={'landmarkSheet' + (lost ? ' lost' : '')}
        data={{ 'data-landmark-drawer': l.slug }}
      >
        {(full) => (
          <>
            {story ? (
              <RecordMedia title={l.name} items={items} featured={lead} note={yearNote} external={elsewhere} />
            ) : (
              !failed && l.cover && <div className="lmPhotoWait" aria-hidden="true" />
            )}
            {mapAction && <div className="lmActions rdMapAction">{mapAction}</div>}
            {!story && !failed && <p className="lmIntro lmLoading">{l.pin_summary}</p>}
            {failed && (
              <p className="lmIntro lmLoading">
                {l.pin_summary} <Link href={exploreHref(l.slug)}>Open it on the map</Link>
              </p>
            )}
            {told && intro && (
              <Overview
                passages={[{ key: 'intro', text: intro, cite: ids }]}
                more={rest.map((text, i) => ({ key: 'p' + i, text }))}
              />
            )}
            {l.slug === 'tampa-general-hospital' && (
              <p>
                <Link className="textlink" href="/stories/interwar-1927-1945/a-hospital-on-the-park">
                  Read how Tampa Municipal Hospital opened on the park.
                </Link>
              </p>
            )}
            {l.slug === 'peter-o-knight-airport' && (
              <p>
                <Link className="textlink" href="/stories/interwar-1927-1945/the-downtown-airport">
                  Read the downtown airport story.
                </Link>
              </p>
            )}
            <LinkedVideos slug={l.slug} compact />
            {story && (
              <FullRecordButton
                rest={rest.length ? 'The whole story, with larger photographs' : undefined}
              />
            )}
            {/* The Island Stories set here come first after the overview: on a phone the pin's mark leads here. */}
            {tales.length > 0 && (
              <RecordSection id="lm-stories" title="Island Stories">
                <Related items={tales} />
              </RecordSection>
            )}
            {told && told.highlights.length > 0 && (
              <RecordSection id="lm-facts" title="Key facts">
                <ul className="lmFacts">
                  {told.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              </RecordSection>
            )}
            {dates.length > 1 && (
              <RecordSection id="lm-dates" title="Timeline">
                <Timeline
                  moments={dates.map((m) => ({
                    key: m.date + m.text,
                    date: m.date,
                    text: m.text,
                    past: mapYear !== undefined && mapYear < present && m.year <= mapYear,
                  }))}
                />
              </RecordSection>
            )}
            <Elsewhere photos={items.length} external={elsewhere} />
            <RecordSection id="lm-nearby" title={events.length ? 'Events and places nearby' : 'Nearby places'}>
              <Related items={related} />
            </RecordSection>
            {memories && (
              <div className="lmSection lmMemories">
                <MemoriesPanel
                  key={l.slug}
                  groups={[memories]}
                  from={exploreHref(l.slug)}
                  invite={`Do you remember ${l.name}?`}
                />
              </div>
            )}
            <section className="lmSection lmCommunity" aria-labelledby="lm-more">
              <h3 id="lm-more">{local && !memories ? 'Know this place?' : 'More about this place'}</h3>
              {local && !memories && (
                <p>
                  Send us a memory, a family photograph or a correction. We read everything before it
                  goes on the site.
                </p>
              )}
              <RecordLinks>
                {local && !memories && (
                  <Link className="secondary" href={'/community' + (place ? '?place=' + place.slug : '')}>
                    <Feather size={16} aria-hidden="true" /> Share a memory
                  </Link>
                )}
                {place &&
                  (openPlace ? (
                    <button className="secondary" onClick={() => openPlace(place.slug)}>
                      Open this place on the map
                    </button>
                  ) : (
                    <ActionLink href={'/places/' + place.slug}>More about this place</ActionLink>
                  ))}
                {l.slug === 'the-village-east-davis-blvd' && (
                  <ActionLink href={villageHref()}>Every Village building and business</ActionLink>
                )}
                {where === 'home' && <ActionLink href={exploreHref(l.slug)}>See it on the 3D map</ActionLink>}
              </RecordLinks>
            </section>
            <RecordFoot>
              {told && (
                <Disclosure summary={told.record ? 'Measurements and map notes' : 'How the map shows it'} technical>
                  {told.record && (
                    <>
                                            <dl className="landmarkFacts">
                        {told.record.facts.map(([label, value]) => (
                          <div key={label}>
                            <dt>{label}</dt>
                            <dd>{value}</dd>
                          </div>
                        ))}
                      </dl>
                      <h4>What is measured and what is drawn for looks</h4>
                      {told.record.cautions.map((c) => (
                        <p className="caution" key={c}>
                          {c}
                        </p>
                      ))}
                    </>
                  )}
                  <p className="caution">
                    The pin marks {precisionWords[l.precision] ?? 'roughly where it is'}.
                  </p>
                </Disclosure>
              )}
              <SourceNotes>
                {landmarkNotes(l.slug).map((note) => (
                  <p key={note}>{note}</p>
                ))}
              </SourceNotes>
            </RecordFoot>
          </>
        )}
      </RecordDrawer>
    </CitationScope>
  )
}

export type { CatalogLandmark }
