'use client'
// The records that open beside the map from a place, an event or a bare map footprint. Each is the
// shared record drawer (./record) with the modules its record has:
//
// - An event: its photographs (and those of the landmark it happened at), what happened in the
//   catalog's own words with numbered sources, where the sources disagree, the stories told about
//   it, and photographs held elsewhere as cards.
// - A place: its dated photographs up to the map's year, its history or what is dated to that year,
//   the landmark story told about it, and its sources.
// - A footprint the map draws but research has no record of: plainly that, and how it is drawn.
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { Clock, Feather } from 'lucide-react'
import { recordAt, bay, present, type PhotoId, type Place } from '@/content/records'
import { atPlace, collection, photoDate } from '@/content/photographs'
import type { View } from '@/atlas/scene'
import { centre, heightOf, type Building } from '@/atlas/geo'
import { facing } from '@/atlas/street/outline'
import type { IslandBuilding } from '@/content/island'
import { Invite } from '@/community/invite'
import { entryBySlug, precisionWords, statusWords, type DirectoryEntry } from '@/content/directory'
import { placeHistory, placeInYear, type HistoryLine } from '@/content/place-copy'
import { summaryOf, village as villageRecord, villageSource } from '@/content/village'
import { entriesFor } from '@/content/old-tampa-photos'
import { claim, conflicts, disputes, group, type Dispute } from '@/content/evidence'
import { eventDate, eventRecord, eventSource, type EventRecord } from '@/content/event-records'
import { landmarkBySlug } from '@/content/landmark-catalog'
import { loadStory } from '@/content/landmark-stories'
import { storiesFor } from '@/content/story-places'
import { LinkedVideos } from './linked-videos'
import type { GalleryItem } from './gallery/types'
import { asItem as landmarkItem } from './landmarks/photos'
import { RecordDrawer } from './record/drawer'
import { CitationScope, SourceNotes } from './record/citations'
import { Elsewhere, RecordMedia } from './record/media'
import {
  ActionLink,
  Disclosure,
  Facts,
  FullRecordButton,
  Overview,
  RecordFoot,
  RecordLinks,
  RecordSection,
  Related,
  type Passage,
  type RelatedItem,
} from './record/parts'
import { DisputeBlock, asSource, catalogNote, claimPassage, otpCard } from './record/catalog'
import { dateWords, orderSources, type RecordSource } from './record/sources'

const rightsWords: Record<string, string> = {
  public_domain: 'Public domain',
  credited_link: 'Credit and link required',
}
// The outline layers of the island's measured buildings, in plain words.
const layers: Record<string, string> = {
  'city-footprints': 'City of Tampa building footprints',
  osm: 'OpenStreetMap',
}

/** A photograph of the reviewed library selection as the sidebar and the gallery show it. */
function libraryItem(p: (typeof collection)[number]): GalleryItem {
  return {
    id: p.assetId,
    src: p.image,
    alt: p.title,
    date: photoDate(p.id),
    year: p.year,
    title: p.title,
    credit: p.credit,
    rights: rightsWords[p.rights] ?? undefined,
    source: p.url,
    sourceLabel: 'See the original at the library',
    page: '/archive/' + p.id,
  }
}

function YearNote({ year }: { year: number }) {
  if (year === present) return null
  return (
    <p className="lmYearNote">
      <Clock size={15} aria-hidden="true" /> The map shows {year}.
    </p>
  )
}

/** The memory invitation every place and event record ends with. */
const Memory = ({ slug }: { slug: string }) => (
  <Invite className="secondary" href={'/community?place=' + slug}>
    <Feather size={16} aria-hidden="true" /> Share a memory
  </Invite>
)

/** The photographs of the landmarks an event happened at, fetched with their stories. */
function useLandmarkPhotos(slugs: string[]) {
  const [items, setItems] = useState<GalleryItem[]>([])
  const key = slugs.join(' ')
  useEffect(() => {
    let live = true
    setItems([])
    Promise.all(
      key
        .split(' ')
        .filter(Boolean)
        .map((s) => loadStory(s).then((story) => ({ s, story }))),
    )
      .then((rows) => {
        if (!live) return
        setItems(
          rows.flatMap(({ s, story }) =>
            (story?.media ?? []).map((m) => ({
              ...landmarkItem(m),
              note: landmarkBySlug(s)?.name,
            })),
          ),
        )
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [key])
  return items
}

/** A historical event: an air crash, a fire, a landing. */
function EventSheet({
  record,
  year,
  close,
  back,
  openLandmark,
  children,
}: {
  record: EventRecord
  year: number
  close: () => void
  back: string
  openLandmark?: (slug: string) => void
  children?: ReactNode
}) {
  const { event: e, told, disputes: argued, photos: own, elsewhere, stories: told_in } = record
  const nearby = useLandmarkPhotos(e.landmark_slugs)
  const items: GalleryItem[] = [
    ...own.map((p) => ({
      id: p.asset_id,
      src: p.image_url,
      alt: p.title + ', ' + dateWords(p.date),
      date: dateWords(p.date),
      year: Number(p.date.slice(0, 4)),
      title: p.title,
      creator: p.creator,
      credit: p.credit,
      rights: p.licence.name,
      rightsHref: p.licence.href,
      source: p.page_url,
      sourceLabel: 'See the original at USF Digital Commons',
    })),
    ...nearby,
  ]
  const ownCount = own.length
  const note =
    !ownCount && nearby.length
      ? `These photographs show ${nearby[0].note}, where it happened.`
      : undefined
  // The overview is the catalog's own account when it has one, else research's summary of the event.
  const lead: Passage[] = told.length
    ? told.slice(0, 2).map(claimPassage)
    : [{ key: e.id, text: e.description, cite: e.sources.map((s) => s.id) }]
  const more = told.slice(2).map(claimPassage)
  const disputePassages = argued.map((d) => ({ ...d, accounts: d.accounts.map(claimPassage) }))
  const sources = useMemo(
    () =>
      orderSources(
        [
          ...lead.map((p) => p.cite),
          ...more.map((p) => p.cite),
          ...disputePassages.flatMap((d) => d.accounts.map((a) => a.cite)),
          own.flatMap((p) => p.source_ids),
        ],
        (id) => {
          const s = eventSource(e, id)
          return s ? asSource(s) : undefined
        },
        e.sources.map((s) => s.id),
      ),
    // The record is fixed for its event.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [e.id],
  )
  const related: RelatedItem[] = [
    ...told_in.map((s) => ({
      key: s.id,
      title: s.title,
      detail: 'Island Story · ' + s.deck,
      href: '/stories/' + s.slug,
      data: { 'data-related-story': s.slug } as Record<`data-${string}`, string>,
    })),
    ...e.landmark_slugs.flatMap((slug) => {
      const l = landmarkBySlug(slug)
      return l
        ? [
            {
              key: slug,
              title: l.name,
              detail: 'Landmark · where it happened',
              onSelect: openLandmark ? () => openLandmark(slug) : undefined,
              href: '/explore?landmark=' + slug,
            },
          ]
        : []
    }),
  ]
  const extra = more.length + disputePassages.length
  return (
    <CitationScope prefix={'event-' + e.id} sources={sources}>
      <RecordDrawer
        id="place-sheet"
        recordKey={e.id}
        where="explore"
        kind="Historical event"
        title={e.name}
        meta={[eventDate(e.date_label), e.address]}
        notice={<YearNote year={year} />}
        back={back}
        onClose={close}
        closeLabel="Close details"
        className="placeSheet eventSheet"
        data={{ 'data-event': e.slug }}
      >
        {(full) => (
          <>
            <RecordMedia
              title={e.name}
              items={items}
              note={note}
              external={elsewhere.map(otpCard)}
            />
            <Overview passages={lead} more={more} />
            <LinkedVideos slug={e.slug} embed={e.slug === 'c-17-wrong-airport-landing-2012'} />
            {told_in.map((s) => (
              <p key={s.id}>
                <Link className="textlink" href={'/stories/' + s.slug}>
                  Read the story: {s.title}
                </Link>
              </p>
            ))}
            <FullRecordButton
              rest={
                extra
                  ? [
                      more.length && 'the rest of what happened',
                      disputePassages.length && 'where the accounts differ',
                    ]
                      .filter(Boolean)
                      .join(' and ')
                  : undefined
              }
            />
            <Elsewhere photos={items.length} external={elsewhere.map(otpCard)} />
            {full && disputePassages.length > 0 && (
              <RecordSection id="event-disputes" title="Where the accounts differ">
                {disputePassages.map((d) => (
                  <DisputeBlock key={d.id} id={d.id} question={d.question} accounts={d.accounts} />
                ))}
              </RecordSection>
            )}
            {full && (
              <RecordSection id="event-facts" title="Details">
                <Facts
                  facts={[
                    { label: 'When', value: eventDate(e.date_label) },
                    {
                      label: 'Where',
                      value: e.address,
                      note: `The pin marks ${precisionWords[e.precision] ?? 'roughly where it happened'}.`,
                    },
                    {
                      label: 'Photographs',
                      value: ownCount
                        ? `${ownCount} here from ${own[0].repository}` +
                          (elsewhere.length ? `, and ${elsewhere.length} at Old Tampa Photos` : '')
                        : elsewhere.length
                          ? `${elsewhere.length} at Old Tampa Photos`
                          : undefined,
                    },
                  ]}
                />
              </RecordSection>
            )}
            {related.length > 0 && (
              <RecordSection id="event-related" title="Related stories and places">
                <Related items={related} />
              </RecordSection>
            )}
            <RecordLinks>
              <Memory slug={e.slug} />
              {full && <ActionLink href={'/places/' + e.slug}>More about this event</ActionLink>}
            </RecordLinks>
            <RecordFoot>
              <SourceNotes unchecked={[...lead, ...more].some((x) => x.unchecked)} />
            </RecordFoot>
            {children}
          </>
        )}
      </RecordDrawer>
    </CitationScope>
  )
}

/** The sources behind a line of a place's history: a claim's, or a Village building's or business's. */
function lineSources(line: HistoryLine): string[] {
  return line.records.flatMap((id) => {
    if (id.startsWith('clm-')) return claim(id).source_refs
    if (id.startsWith('bld-')) return summaryOf(id).sources
    return villageRecord.occupancies.find((o) => o.id === id)?.sources ?? []
  })
}
/** The disputes of a place's record for the year shown. */
function placeDisputes(p: Place, year: number) {
  const ids = p === bay && year === 1926 ? ['cfl-0012'] : year === present ? p.sections : []
  return ids.filter((id) => id.startsWith('cfl-') && conflicts.some((c) => c.id === id))
}

/** A place: one of the site's own, or a neighbourhood directory entry shown at its cited point. */
function PlaceSheet({
  p,
  year,
  photo,
  close,
  back,
  story,
  children,
}: {
  p: Place
  year: number
  photo?: PhotoId
  close: () => void
  back: string
  story?: () => void
  children?: ReactNode
}) {
  const record = recordAt(p, year)
  const entry: DirectoryEntry | undefined = entryBySlug(p.slug)
  // The photographs research associates with the place, taken by the year the map shows.
  const prints = record ? atPlace(p.id).filter((item) => item.year <= year) : []
  const suggested = photo ?? (year === present ? p.photo : record?.photo)
  const featured = Math.max(
    0,
    prints.findIndex((item) => item.id === suggested),
  )
  const items = prints.map(libraryItem)
  const leadPhoto = items[featured]
  const note =
    leadPhoto && year !== present && leadPhoto.year !== year
      ? `Photographed in ${leadPhoto.year}. The map is set to ${year}.`
      : undefined
  const argued = placeDisputes(p, year).map((id) => ({
    id,
    question: disputes[id as Dispute]?.heading ?? 'Accounts differ',
    accounts: group(id).map(claimPassage),
  }))
  const lines = (year === present ? placeHistory[p.slug] : placeInYear[p.slug]?.[year]) ?? []
  const told: Passage[] = lines.map((line) => ({ key: line.text, text: line.text, cite: lineSources(line) }))
  const own = !!placeHistory[p.slug]
  // A directory place's description is research's summary, cited to the entry's sources.
  const described: Passage[] =
    !own && record && entry?.description
      ? [{ key: entry.id, text: entry.description, cite: entry.sources.map((s) => s.id) }]
      : []
  const lead = told.length ? told.slice(0, 2) : described
  const more = told.slice(2)
  const nothing = !lead.length && year !== present ? `Nothing we have on this place dates from ${year}.` : undefined
  const elsewhere = entriesFor({
    placeSlug: p.slug,
    gazetteerId: entry?.gazetteerId,
    researchId: p.researchId,
    landmark: entry?.landmark,
  }).map(otpCard)
  const entrySource = (id: string): RecordSource | undefined => {
    const s = entry?.sources.find((x) => x.id === id)
    return s ? { id: s.id, title: s.title, url: s.url } : undefined
  }
  const sources = orderSources(
    [
      ...lead.map((x) => x.cite),
      ...more.map((x) => x.cite),
      ...argued.flatMap((d) => d.accounts.map((a) => a.cite)),
    ],
    (id) => {
      const v = villageSource(id)
      return catalogNote(id) ?? entrySource(id) ?? (v && asSource(v))
    },
    entry?.sources.map((s) => s.id) ?? [],
  )
  // The Island Stories set at this place or telling of it (story-places.ts).
  const told_in = storiesFor({ place: p.slug, landmark: entry?.landmark })
  const status = entry && entry.status !== 'present' ? statusWords[entry.status] : undefined
  const question = own && year === present ? p.gap : ''
  const expandable = more.length > 0 || argued.length > 0 || told_in.length > 0 || !!question
  return (
    <CitationScope prefix={'place-' + p.id + '-' + year} sources={sources}>
      <RecordDrawer
        id="place-sheet"
        recordKey={p.id + ':' + year}
        where="explore"
        kind={p.kind}
        title={record?.name ?? p.name}
        meta={[entry?.years, p.address, status]}
        notice={<YearNote year={year} />}
        back={back}
        onClose={close}
        closeLabel="Close details"
        className="placeSheet"
        expandable={expandable}
        data={{ 'data-place': p.slug }}
      >
        {(full) => (
          <>
            <RecordMedia
              key={p.id + ':' + year}
              title={record?.name ?? p.name}
              items={items}
              featured={featured}
              note={note}
              external={elsewhere}
            />
            <div className="placeRecord" aria-live="polite">
              <Overview passages={lead} more={more} />
              {nothing && <p className="summary">{nothing}</p>}
              {p.id === 'P001' && year === present && (
                <p className="caution">
                  The pool’s outline is mapped. The deck, towers and landscaping are illustrative.
                </p>
              )}
            </div>
            {expandable && <FullRecordButton />}
            <Elsewhere photos={items.length} external={elsewhere} />
            {full && argued.length > 0 && (
              <RecordSection id="place-disputes" title="Where the accounts differ">
                {argued.map((d) => (
                  <DisputeBlock key={d.id} id={d.id} question={d.question} accounts={d.accounts} />
                ))}
              </RecordSection>
            )}
            {full && question && (
              <RecordSection id="place-gap" title="Can you help?">
                <p className="summary">{question}</p>
              </RecordSection>
            )}
            {(story || told_in.length > 0) && (
              <RecordSection id="place-related" title="Related stories">
                <Related
                  items={[
                    ...(story
                      ? [
                          {
                            key: 'landmark',
                            title: 'The landmark story',
                            detail: 'Photographs, timeline and nearby places',
                            onSelect: story,
                          },
                        ]
                      : []),
                    ...told_in.map((s) => ({
                      key: s.id,
                      title: s.title,
                      detail: 'Island Story',
                      href: '/stories/' + s.slug,
                    })),
                  ]}
                />
              </RecordSection>
            )}
            <RecordLinks>
              <ActionLink href={'/places/' + p.slug}>More about this place</ActionLink>
              <Memory slug={p.slug} />
            </RecordLinks>
            <RecordFoot>
              <SourceNotes />
            </RecordFoot>
            {children}
          </>
        )}
      </RecordDrawer>
    </CitationScope>
  )
}

/** How a measured building on the island map is drawn, and from what: height, outline and roof. */
function Measured({ b }: { b: IslandBuilding }) {
  const lidar = b.height.method === 'lidar-median'
  const roll = b.height.method === 'storeys-estimate'
  return (
    <>
      <dl className="landmarkFacts" data-measured={b.id}>
        <div>
          <dt>{lidar ? 'Roof height' : 'Estimated height'}</dt>
          <dd>
            {b.height.value.toFixed(1)} m.{' '}
            {lidar
              ? 'The middle height of the roof above the ground beside it, from a 2025 laser survey.'
              : roll
                ? `County records give ${b.storeys} ${b.storeys === 1 ? 'story' : 'stories'}, drawn at 3.2 m each.`
                : 'Drawn as one story.'}
          </dd>
        </div>
        <div>
          <dt>Outline</dt>
          <dd>
            {layers[b.outline.source] ?? b.outline.source}
            {b.outline.date ? ', ' + b.outline.date : ''}
          </dd>
        </div>
        {b.roof.type !== 'unknown' && (
          <div>
            <dt>Roof shape</dt>
            <dd>
              {b.roof.type[0].toUpperCase() + b.roof.type.slice(1)},{' '}
              {b.roof.confidence === 'low' ? 'our best reading of the laser survey' : 'read from the laser survey'}
            </dd>
          </div>
        )}
      </dl>
      {b.flags.map((flag) => (
        <p className="caution" key={flag}>
          {flag}
        </p>
      ))}
    </>
  )
}

/** A footprint the map draws, with no history of its own: said plainly, with how it is drawn. */
function FootprintSheet({
  b,
  measured,
  close,
  back,
  children,
}: {
  b: Building
  measured?: IslandBuilding
  close: () => void
  back: string
  children?: ReactNode
}) {
  const elevation = facing(b.id)
  const lidar = measured?.height.method === 'lidar-median'
  const sources: RecordSource[] = [
    {
      id: 'osm-' + b.id,
      title: 'OpenStreetMap · Way ' + b.id,
      url: 'https://www.openstreetmap.org/way/' + b.id,
      note: 'Mapped outline',
    },
  ]
  return (
    <CitationScope prefix={'way-' + b.id} sources={sources}>
      <RecordDrawer
        id="place-sheet"
        recordKey={'way-' + b.id}
        where="explore"
        kind="On today’s map"
        title="Building"
        meta={[]}
        back={back}
        onClose={close}
        closeLabel="Close details"
        className="placeSheet"
        expandable={false}
        data={{ 'data-way': String(b.id) }}
      >
        <p className="summary">
          We have no history for this building yet.{' '}
          {elevation
            ? 'The street front you see is an illustration.'
            : measured &&
              (lidar
                ? 'Its outline is mapped and its height is measured. The colors, windows and roof details are drawn for looks.'
                : 'Its outline is mapped and its height is estimated. The colors, windows and roof details are drawn for looks.')}
        </p>
        <RecordFoot>
          <Disclosure summary="Measurements and map notes" technical>
            <dl className="landmarkFacts">
              <div>
                <dt>Position</dt>
                <dd>
                  {centre(b)
                    .reverse()
                    .map((n) => n.toFixed(5))
                    .join(', ')}
                </dd>
              </div>
              {elevation ? (
                <div>
                  <dt>Estimated roof height</dt>
                  <dd>{elevation.height.toFixed(1)} m</dd>
                </div>
              ) : !measured ? (
                <div>
                  <dt>Estimated height</dt>
                  <dd>
                    {heightOf(b).toFixed(1)} m
                    {b.height ? ', from OpenStreetMap' : ''}
                  </dd>
                </div>
              ) : null}
            </dl>
            {measured && !elevation && <Measured b={measured} />}
          </Disclosure>
          <SourceNotes />
        </RecordFoot>
        {children}
      </RecordDrawer>
    </CitationScope>
  )
}

/**
 * The selected place, event or footprint beside the map, in the shared record drawer. The kind of
 * record decides what it shows; the drawer behaves the same for all of them.
 */
export function Panel({
  view,
  photo,
  close,
  measured,
  story,
  openLandmark,
  children,
}: {
  view: View
  photo?: PhotoId
  close: () => void
  measured?: IslandBuilding
  /** Opens the landmark story for this place, when it has one. */
  story?: () => void
  /** Opens a landmark's story on the map, from an event that happened there. */
  openLandmark?: (slug: string) => void
  /** Anything the page adds at the end of the record, such as the storm surge control. */
  children?: ReactNode
}) {
  const { place: p, building: b, year, village } = view
  const back = village ? 'All buildings' : 'All places'
  const event = p ? eventRecord(p.slug) : undefined
  if (event)
    return (
      <EventSheet record={event} year={year} close={close} back={back} openLandmark={openLandmark}>
        {children}
      </EventSheet>
    )
  if (p)
    return (
      <PlaceSheet p={p} year={year} photo={photo} close={close} back={back} story={story}>
        {children}
      </PlaceSheet>
    )
  if (b)
    return (
      <FootprintSheet b={b} measured={measured} close={close} back={back}>
        {children}
      </FootprintSheet>
    )
  return null
}
