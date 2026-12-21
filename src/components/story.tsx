'use client'
// A Village building in the shared record drawer (components/record): who is in it, every business
// before them, what happened to the building, and what is not known. The building's own modules are
// here; how the drawer behaves, cites and shows photographs is the same as every other record's.
import type { ReactNode } from 'react'
import { MemoriesPanel } from '@/components/resident-stories/memories-panel'
import type { MemoryGroup } from '@/resident-stories/types'
import { ArrowUpRight, ChevronDown, CloudLightning, Feather } from 'lucide-react'
import {
  beforeBuilding,
  beside,
  building,
  buildingHistory,
  built,
  byDecade,
  dateConflicts,
  evidenceLabel,
  gapsOf,
  latest,
  noteOf,
  present,
  sourcesOf,
  spanText,
  stayText,
  summaryOf,
  tally,
  tenantsAt,
  titleOf,
  village,
  villageAsset,
  villageHref,
  villageSource,
  when,
  yearOf,
  type Business,
  type EvidenceClass,
  type Observation,
  type Occupancy,
  titleName,
  type Building,
  type Tenant,
} from '@/content/village'
import { front } from '@/atlas/street/record'
import { places } from '@/content/records'
import { HowDrawn } from './village'
import { Invite } from '@/community/invite'
import {
  BusinessPhotos,
  HistoryPhotos,
  MainPhoto,
  PhotoTimeline,
  rightsText,
  StreetButton,
} from './village-media'
import {
  dateLead,
  galleryOf,
  mediaOf,
  otherNames,
  showsImage,
  streetOf,
  type MediaItem,
} from '@/content/village-media'
import { entriesFor } from '@/content/old-tampa-photos'
import { RecordDrawer } from './record/drawer'
import { CitationScope, Cite, SourceNotes } from './record/citations'
import { Elsewhere, RecordMedia } from './record/media'
import {
  ActionLink,
  Fold,
  FullRecordButton,
  Overview,
  RecordFoot,
  RecordLinks,
  RecordSection,
} from './record/parts'
import { orderSources, type RecordSource } from './record/sources'
import { otpCard } from './record/catalog'
import { monthFirst } from './landmarks/photos'
import type { GalleryItem } from './gallery/types'

/** The evidence label of a statement. In a building's story every statement carries one. */
export function Label({ of }: { of: EvidenceClass }) {
  return <span className={'classTag ' + of}>{evidenceLabel[of]}</span>
}
const kinds: Record<string, string> = {
  observed: 'Seen',
  inspection: 'State inspection',
  photo: 'Photographed',
  permit: 'Permit issued',
  ownership_change: 'License or ownership record',
  opened: 'Reported opening',
  closed: 'Reported closing',
  incorporated: 'Company registered',
  corp_dissolved: 'Company dissolved',
  assessor_dba: 'Named in the assessor’s record',
  listing: 'Listed online',
}
const basis = {
  name: 'The type of business is read from its name.',
  listing: 'The type of business comes from online listings.',
  recollection: 'The type of business is as a resident remembers it.',
}
/** A memory is dated by the day it was shared, unless it names an earlier year. */
const observationText = (obs: Observation) =>
  obs.type === 'recollection'
    ? (yearOf(obs.date) ?? present) >= 2020
      ? ['Recalled by a resident', obs.date ? 'shared ' + when(obs.date, true) : '']
      : ['Recalled by a resident', 'about ' + when(obs.date!)]
    : [
        kinds[obs.type] ?? 'Recorded',
        // The library gives some photographs an approximate year only.
        (village.photographs.some((p) => p.id === obs.asset && p.circa) ? 'about ' : '') +
          (obs.date ? when(obs.date, true) : 'no date'),
      ]

function Records({ o }: { o: Occupancy }) {
  const rows = [...o.observations].sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))
  return (
    <ul className="records">
      {rows.map((obs, i) => {
        const [kind, date] = observationText(obs)
        const picture = obs.asset ? villageAsset(obs.asset) : undefined
        return (
          <li key={i}>
            <span>
              {kind}
              {date && ' · ' + date} <Label of={obs.evidence_class} />
            </span>
            <span className="sourceLinks">
              <Cite ids={obs.source ? [obs.source] : []} />
              {picture?.href && (
                <a href={picture.href} title={picture.title} target="_blank" rel="noreferrer">
                  See the photograph <ArrowUpRight size={12} />
                </a>
              )}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
/** Where in the building a business was. The building's own address is not repeated. */
const placeOf = (o: Occupancy) =>
  [o.stay.address !== building(o.building)!.address && o.stay.address, o.stay.unit]
    .filter(Boolean)
    .join(', ')
/** Every source behind one business here: its own, then those of its dated records. */
const sourcesOfStay = (o: Occupancy) =>
  [...new Set([...o.sources, ...o.observations.flatMap((obs) => obs.source ?? [])])].filter((id) =>
    villageSource(id),
  )

/**
 * One business in the building's timeline, as a card: its years, its name, what it was. Opening it
 * shows its notes, every dated record and the sources, by number. Its photographs stand on the card.
 */
function Entry({
  o,
  name,
  now,
  year,
}: {
  o: Occupancy
  name: Business
  now?: Tenant
  year: number
}) {
  const remarks = [
    noteOf(o.id),
    ...dateConflicts(o),
    beforeBuilding(o),
    name.categoryBasis && basis[name.categoryBasis],
    name.alternates.length > 0 && `Also recorded as ${name.alternates.join(', ')}.`,
  ].filter((text): text is string => !!text)
  const sources = sourcesOfStay(o)
  return (
    <li
      className={'stayEntry' + (now && year !== present ? ' here' : '')}
      data-occupancy={o.id}
      data-evidence={o.evidence_class}
    >
      <details>
        <summary>
          <span className="entryTop">
            <span className="entrySpan">{spanText(o)}</span>
            <Label of={o.evidence_class} />
            <ChevronDown className="entryChevron" size={18} aria-hidden />
          </span>
          <strong className="entryName">{name.name}</strong>
          <span className="entryKind">
            {name.category === 'unknown' ? 'Type of business unknown' : name.category}
            {placeOf(o) && ' · ' + placeOf(o)}
          </span>
          <span className="entryBasis">{stayText(o)}</span>
          {now && year !== present && (
            <em className="entryHere">
              {now.presence === 'definite' ? `Here in ${year}` : `Possibly here in ${year}`}
            </em>
          )}
          <span className="entryMeta">
            {sources.length} {sources.length === 1 ? 'source' : 'sources'}
            {remarks.length > 0 && ' · Notes'}
          </span>
        </summary>
        <div className="entryMore">
          {remarks.map((text) => (
            <p key={text}>{text}</p>
          ))}
          <h5>Every record of it here</h5>
          <Records o={o} />
          <p className="entrySources">
            Sources
            <Cite ids={sources} />
          </p>
        </div>
      </details>
      {/* Research ties these pictures to this business (batch 92xx), each within its dates. */}
      <BusinessPhotos building={o.building} occupancy={o.id} title={name.name} />
    </li>
  )
}

/** Who is in the building: now, or in the year on the timeline. */
function Occupants({ id, year }: { id: string; year: number }) {
  const rows: { o: Occupancy; business: Business; text: string; tag?: string; presence: string }[] =
    []
  let summary = ''
  if (year === present) {
    const now = latest(id)
    summary = now.current
      ? ''
      : now.stays.length
        ? `Unknown · No business has been seen here in ${present}. The last one recorded:`
        : 'Unknown · No business is recorded at this address yet.'
    for (const s of now.stays)
      rows.push({
        o: s.occupancy,
        business: s.business,
        text: (now.current ? 'As of ' : 'Last recorded ') + when(s.asOf),
        presence: now.current ? 'definite' : 'possible',
      })
  } else {
    const tenants = tenantsAt(id, year)
    if (!tenants.some((t) => t.presence === 'definite'))
      summary = `Unknown · No business has a dated sighting here in ${year}.`
    for (const t of tenants)
      rows.push({
        o: t.occupancy,
        business: t.business,
        text: t.why,
        tag: t.presence === 'definite' ? 'seen this year' : 'possibly here',
        presence: t.presence,
      })
  }
  return (
    <RecordSection
      id={'village-now-' + id}
      title={year === present ? 'In the building now' : `In the building in ${year}`}
      className="villageNow"
    >
      {summary && <p className="summary">{summary}</p>}
      {rows.length > 0 && (
        <ul className="stays">
          {rows.map(({ o, business, text, tag, presence }) => (
            <li key={o.id} className={'stay ' + presence}>
              <span className="stayName">
                <strong>{business.name}</strong>
                {tag && <em>{tag}</em>}
              </span>
              <span className="stayDates">
                {[
                  text.replace(/\.$/, ''),
                  business.category !== 'unknown' && business.category,
                  placeOf(o),
                ]
                  .filter(Boolean)
                  .join(' · ')}{' '}
                <Label of={o.evidence_class} />
                <Cite ids={sourcesOfStay(o)} />
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="caution">
        Dates are sightings unless an opening or closing was reported. A gap is not a vacancy.
      </p>
    </RecordSection>
  )
}

/** A Village source as the numbered list shows it. */
const asSource = (id: string): RecordSource | undefined => {
  const s = villageSource(id)
  return s
    ? {
        id: s.id,
        title: s.title,
        author: s.creator || undefined,
        publisher: s.repository || undefined,
        date: s.date || undefined,
        url: s.href || null,
      }
    : undefined
}

/** A Village picture the site may show, for the shared photo collection. */
const asItem = (i: MediaItem, title: string): GalleryItem => ({
  id: i.asset_id,
  src: i.image_url!,
  alt: i.caption || title,
  date: monthFirst(dateLead(i.date_label)),
  year: yearOf(i.sort_date) ?? 0,
  title: i.caption || title,
  credit: i.credit,
  rights: rightsText(i) || undefined,
  rightsHref: i.licence?.href,
  source: i.url ?? undefined,
})

/**
 * The building's photographs: historical first, as research ordered them, then recent ones; Street
 * View is offered after them. Today the chosen main photograph leads. An earlier year leads with the
 * latest photograph taken by then, and never calls a later one a view of that year. A building with
 * no photograph the site may show leads with the live street view today, and with nothing before.
 */
function BuildingMedia({ site, year, title }: { site: Building; year: number; title: string }) {
  const id = site.id
  const main = mediaOf(id)?.main_photo
  const items = galleryOf(id)
    .filter(showsImage)
    .filter((i, n, all) => all.findIndex((x) => x.asset_id === i.asset_id) === n)
    .map((i) => asItem(i, title))
  const street = streetOf(id)
  const modern = street && <StreetButton sv={street} title={titleOf(site)} />
  const external = entriesFor({ buildingId: id }).map(otpCard)
  if (!items.length)
    return (
      <div className="rdMedia villageMedia" data-media-count={0}>
        {year === present && <MainPhoto id={id} title={titleOf(site)} />}
        <p className="rdMediaNote">No historical photograph of this building can be shown yet.</p>
        {year !== present && modern && <div className="rdModern">{modern}</div>}
        <RecordMedia title={title} items={[]} external={external} />
      </div>
    )
  let featured = 0
  let note: string | undefined
  if (year === present) {
    const at = main?.type === 'archival_photo' ? items.findIndex((i) => i.id === main.asset_id) : -1
    featured = Math.max(at, 0)
  } else {
    const by = items.map((i, n) => [i, n] as const).filter(([i]) => i.year && i.year <= year)
    if (by.length) featured = by.at(-1)![1]
    else note = `The photographs we can show are later than ${year}.`
  }
  return (
    <RecordMedia
      title={title}
      items={items}
      featured={featured}
      note={note}
      external={external}
      modern={modern}
    />
  )
}

/**
 * One Village building from its first record to the present: who is there, everyone before them,
 * what happened to the building itself, and what is not known.
 */
export function BuildingStory({
  id,
  year,
  open,
  close,
  children,
  memories,
}: {
  id: string
  year: number
  open: (id: string) => void
  close: () => void
  children?: ReactNode
  /** Resident stories about this building and the businesses on record in it, when switched on. */
  memories?: MemoryGroup[]
}) {
  const site = building(id)!
  const title = titleName(site)
  const start = built(id)
  const tenants = tenantsAt(id, year)
  const decades = byDecade(id)
  const summary = summaryOf(id)
  const unpictured = decades.some(({ stays }) =>
    stays.some(({ occupancy: o }) => !o.pictures.length && !o.pictureLinks.length),
  )
  const changes = buildingHistory(id)
  const gaps = gapsOf(id)
  const place = places.find((p) => p.district && front(id)?.ways.includes(p.building ?? -1))
  const { previous, next } = beside(id)
  const names = otherNames(id)
  const external = entriesFor({ buildingId: id }).map(otpCard)
  const items = galleryOf(id).filter(showsImage)
  // Numbered as read: the building's date, the summary, who is here, every business, the building's
  // history; then every other source on record for the building.
  const stays = decades.flatMap((d) => d.stays.map((s) => s.occupancy))
  const sources = orderSources(
    [
      start.sources,
      summary.sources,
      ...tenants.map((t) => sourcesOfStay(t.occupancy)),
      ...stays.map(sourcesOfStay),
      ...changes.main.map((c) => c.sources),
      ...changes.other.map((c) => c.sources),
    ],
    asSource,
    sourcesOf(id).map((s) => s.id),
  )
  const change = (c: (typeof changes.main)[number], i: number) => (
    <li key={i} className="moment building">
      <span className="momentKind">{c.when}</span>
      <span>
        {c.text} <Label of={c.evidence_class} />
        <Cite ids={c.sources} />
      </span>
    </li>
  )
  const neighbour = (b?: Building) =>
    b && { label: b.address + ' · ' + titleName(b), go: () => open(b.id) }
  return (
    <CitationScope prefix={'village-' + id} sources={sources}>
      <RecordDrawer
        id="village-record"
        recordKey={id}
        where="explore"
        kind="Village building"
        title={title}
        meta={[
          <>
            {start.text}
            <Cite ids={start.sources} />
          </>,
          site.address,
        ]}
        status={
          <p className="lmState villageStatus">
            <Label of={start.evidence_class} />
            {start.basis && <small>{start.basis}</small>}
            <span>{tally(id).text}</span>
            {names.length > 0 && (
              <span className="otherNames">Also known as {names.join(' · ')}</span>
            )}
          </p>
        }
        back="All buildings"
        onClose={close}
        closeLabel="Close building"
        previous={neighbour(previous)}
        next={neighbour(next)}
        neighbourLabel="building"
        className="buildingStory"
        data={{ 'data-building': id }}
      >
        <BuildingMedia site={site} year={year} title={title} />
        <Overview passages={[{ text: summary.text, cite: summary.sources, key: 'summary' }]} />
        <Elsewhere photos={items.length} external={external} />
        <Occupants id={id} year={year} />
        {children}
        <FullRecordButton rest="Every business, the building's history and its photographs, larger" />
        <RecordSection
          id={'village-before-' + id}
          title="What came before"
          className="villageBefore"
        >
          {decades.length ? (
            <>
              <p className="summary">
                Every business on record here, by the decade it was last recorded, newest first.
                Open a card for its notes and sources.
              </p>
              <div className="entries">
                {decades.map(({ decade, stays }) => (
                  <div className="decade" key={decade}>
                    <h4>{decade}</h4>
                    <ol>
                      {stays.map(({ occupancy, business }) => (
                        <Entry
                          key={occupancy.id}
                          o={occupancy}
                          name={business}
                          year={year}
                          now={tenants.find((t) => t.occupancy.id === occupancy.id)}
                        />
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
              {unpictured && (
                <p className="photoNote">
                  Have an old photo of a business here? Archival photos are added as we verify
                  them.
                </p>
              )}
            </>
          ) : (
            <p className="summary">Unknown · Research has found no business at this address.</p>
          )}
        </RecordSection>
        <RecordSection id={'village-gaps-' + id} title="Gaps in the record" className="villageGaps">
          {gaps.runs.length ? (
            <>
              <p className="summary">
                No business is on record here in these years. They may have been occupied.
              </p>
              <ul className="gaps">
                {gaps.runs.map((g) => (
                  <li key={g.from}>{g.text}</li>
                ))}
              </ul>
            </>
          ) : (
            <p className="summary">
              Every year since {gaps.since} falls between the first and last record of some
              business.
            </p>
          )}
          <p className="summary">
            Presence between two records of one business is not verified, and other shops in the
            building may be missing.
          </p>
        </RecordSection>
        {/* The map draws the Village from dated evidence: how this building is drawn in the year
            shown, and what that rests on, is part of its record. */}
        <RecordSection
          id={'village-map-' + id}
          title={`On the map ${year === present ? 'today' : 'in ' + year}`}
          className="villageMap"
        >
          <HowDrawn id={id} year={year} />
        </RecordSection>
        {memories && (
          <MemoriesPanel
            key={id}
            groups={memories}
            from={villageHref(id)}
            title="Remembered here"
          />
        )}
        <Fold
          id={'village-history-' + id}
          title="Building history"
          count={changes.main.length + changes.other.length + ' dated records'}
          className="villageHistory"
        >
          <HistoryPhotos id={id} title={titleOf(site)} />
          <ul className="moments">
            {changes.main.map(change)}
            {site.helene?.depthFt != null && (
              <li className="moment storm">
                <span className="momentKind">
                  <CloudLightning size={13} /> Hurricane Helene · September 2024
                </span>
                <span>
                  About {site.helene.depthFt.toFixed(1)} ft of water at this building{' '}
                  <Label of="estimate" />
                </span>
                <span className="stayDates">
                  Modelled from the peak tide gauge and ground height. Not a measurement at this
                  address.
                </span>
              </li>
            )}
          </ul>
          {changes.other.length > 0 && (
            <details className="otherRecords">
              <summary>Surveys and other permits · {changes.other.length}</summary>
              <ul className="moments">{changes.other.map(change)}</ul>
            </details>
          )}
        </Fold>
        <Fold
          id={'village-photos-' + id}
          title="Photographs over time"
          count={galleryOf(id).length + ' photographs, views and aerials'}
          className="villagePhotos"
        >
          <PhotoTimeline id={id} title={titleOf(site)} bare />
        </Fold>
        <RecordLinks>
          {place && <ActionLink href={'/places/' + place.slug}>Full place record</ActionLink>}
          <Invite
            className="secondary panelMemory"
            href={'/community' + (place ? '?place=' + place.slug : '')}
          >
            <Feather size={16} /> Share a memory
          </Invite>
        </RecordLinks>
        <RecordFoot>
          <SourceNotes>
            <p>
              The summary rests on {summary.sources.length}{' '}
              {summary.sources.length === 1 ? 'source' : 'sources'}; the rest are behind the dates
              of each business and of the building.
            </p>
          </SourceNotes>
        </RecordFoot>
      </RecordDrawer>
    </CitationScope>
  )
}
