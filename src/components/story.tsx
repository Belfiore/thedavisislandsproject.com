'use client'
// A Village building in the shared record drawer (components/record): who is in it, every business
// before them and what happened to the building. The building's own modules are here; how the drawer
// behaves, cites and shows photographs is the same as every other record's.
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
  type Observation,
  type Occupancy,
  titleName,
  type Building,
  type Gap,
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
} from './village-media'
import { StreetButton } from './village-parts'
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

const kinds: Record<string, string> = {
  observed: 'Seen here',
  inspection: 'State inspection',
  photo: 'Photographed',
  permit: 'Permit issued',
  ownership_change: 'License or ownership record',
  opened: 'Reported opening',
  closed: 'Reported closing',
  incorporated: 'Company registered',
  corp_dissolved: 'Company dissolved',
  assessor_dba: 'Named in county records',
  listing: 'Listed online',
}
const basis = {
  name: 'What it sold or did is taken from its name.',
  listing: 'What it sold or did is taken from online listings.',
  recollection: 'What it sold or did is as a resident remembers it.',
}
/** A memory is dated by the day it was shared, unless it names an earlier year. */
const observationText = (obs: Observation) =>
  obs.type === 'recollection'
    ? (yearOf(obs.date) ?? present) >= 2020
      ? ['Remembered by a resident', obs.date ? 'shared ' + when(obs.date, true) : '']
      : ['Remembered by a resident', 'about ' + when(obs.date!)]
    : [
        kinds[obs.type] ?? 'Recorded',
        // The library gives some photographs an approximate year only.
        obs.date
          ? (village.photographs.some((p) => p.id === obs.asset && p.circa) ? 'about ' : '') +
            when(obs.date, true)
          : '',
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
              {date && ' · ' + date}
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
    name.alternates.length > 0 && `Other names: ${name.alternates.join(', ')}.`,
  ].filter((text): text is string => !!text)
  const sources = sourcesOfStay(o)
  const kind = [name.category !== 'unknown' && name.category, placeOf(o)].filter(Boolean).join(' · ')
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
            <ChevronDown className="entryChevron" size={18} aria-hidden />
          </span>
          <strong className="entryName">{name.name}</strong>
          {kind && <span className="entryKind">{kind}</span>}
          <span className="entryBasis">{stayText(o)}</span>
          {now && year !== present && (
            <em className="entryHere">
              {now.presence === 'definite' ? `Here in ${year}` : `Here around ${year}`}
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
          <h5>Where the dates come from</h5>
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

/**
 * Who is in the building: now, or in the year on the timeline. A business known only from the years
 * on either side stands apart, with the date it was seen. With no one to name, nothing is drawn.
 */
function Occupants({ id, year }: { id: string; year: number }) {
  type Row = { o: Occupancy; business: Business; text: string; presence: string }
  let title = 'In the building now'
  let rows: Row[]
  if (year === present) {
    const now = latest(id)
    if (!now.current) title = now.stays.length > 1 ? 'The last businesses we know of' : 'The last business we know of'
    rows = now.stays.map((s) => ({
      o: s.occupancy,
      business: s.business,
      text: 'As of ' + when(s.asOf),
      presence: now.current ? 'definite' : 'possible',
    }))
  } else {
    const tenants = tenantsAt(id, year)
    title = `In the building ${tenants.some((t) => t.presence === 'definite') ? 'in' : 'around'} ${year}`
    rows = tenants.map((t) => ({
      o: t.occupancy,
      business: t.business,
      text: t.why,
      presence: t.presence,
    }))
  }
  if (!rows.length) return null
  const definite = rows.filter((r) => r.presence === 'definite')
  const others = rows.filter((r) => r.presence !== 'definite')
  const list = (some: Row[]) => (
    <ul className="stays">
      {some.map(({ o, business, text, presence }) => (
        <li key={o.id} className={'stay ' + presence}>
          <span className="stayName">
            <strong>{business.name}</strong>
          </span>
          <span className="stayDates">
            {[
              text.replace(/\.$/, ''),
              business.category !== 'unknown' && business.category,
              placeOf(o),
            ]
              .filter(Boolean)
              .join(' · ')}
            <Cite ids={sourcesOfStay(o)} />
          </span>
        </li>
      ))}
    </ul>
  )
  return (
    <RecordSection id={'village-now-' + id} title={title} className="villageNow">
      {definite.length > 0 && list(definite)}
      {definite.length > 0 && others.length > 0 && <h4>Around {year}</h4>}
      {others.length > 0 && list(others)}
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
 * One Village building from its first record to the present: who is there, everyone before them, and
 * what happened to the building itself.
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
  /** Resident stories about this building and the businesses in it, when switched on. */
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
  // The longest run of years with no business in it: a question a reader may be able to answer.
  const gap = gapsOf(id).runs.reduce<Gap | undefined>(
    (a, b) => (!a || b.to - b.from > a.to - a.from ? b : a),
    undefined,
  )
  const place = places.find((p) => p.district && front(id)?.ways.includes(p.building ?? -1))
  const { previous, next } = beside(id)
  const dates = changes.main.length + changes.other.length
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
        {c.text}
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
            {tally(id).count > 0 && <span>{tally(id).text}</span>}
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
        {decades.length > 0 && (
          <RecordSection
            id={'village-before-' + id}
            title="What came before"
            className="villageBefore"
          >
            <p className="summary">
              Every business we know of here, newest first. Open a card for its notes and sources.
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
          </RecordSection>
        )}
        {(unpictured || (gap && gap.to - gap.from >= 10)) && (
          <p className="photoNote">
            {gap && gap.to - gap.from >= 10 && `Do you know who was here from ${gap.text}? `}
            {unpictured && 'Have an old photo of a business here? '}
            We would like to hear from you.
          </p>
        )}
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
          count={dates === 1 ? '1 date' : dates + ' dates'}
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
                  About {site.helene.depthFt.toFixed(1)} ft of water at this building, estimated from
                  the tide gauge at its peak and the height of the ground here.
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
        {/* How the map draws this building in the year shown, and from which pictures. */}
        <Fold
          id={'village-map-' + id}
          title={`How the map draws it ${year === present ? 'today' : 'in ' + year}`}
          className="villageMap"
        >
          <HowDrawn id={id} year={year} />
        </Fold>
        <RecordLinks>
          {place && <ActionLink href={'/places/' + place.slug}>More about this place</ActionLink>}
          <Invite
            className="secondary panelMemory"
            href={'/community' + (place ? '?place=' + place.slug : '')}
          >
            <Feather size={16} /> Share a memory
          </Invite>
        </RecordLinks>
        <RecordFoot>
          <SourceNotes unchecked={stays.some((o) => o.evidence_class === 'unverified_assertion')}>
            {start.basis && <p>{start.basis}</p>}
          </SourceNotes>
        </RecordFoot>
      </RecordDrawer>
    </CitationScope>
  )
}
