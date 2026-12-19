import type { ReactNode } from 'react'
import { MemoriesPanel } from '@/components/resident-stories/memories-panel'
import type { MemoryGroup } from '@/resident-stories/types'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CloudLightning,
  Feather,
} from 'lucide-react'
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
  photographsOf,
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
  villageSource,
  when,
  yearOf,
  type Business,
  type EvidenceClass,
  type Observation,
  type Occupancy,
  type Source,
  type Tenant,
} from '@/content/village'
import { front } from '@/atlas/street/record'
import { places } from '@/content/records'
import { BuildingPicture, PhotoCredit } from './building-card'
import { HowDrawn, Refs } from './village'
import { Share } from './share'
import { Invite } from '@/community/invite'
import { OldTampaPhotos } from './old-tampa-photos'
import { BusinessPhotos, HistoryPhotos, MainPhoto, PhotoTimeline, ViewAll } from './village-media'
import { otherNames } from '@/content/village-media'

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
              {obs.source && <Refs ids={[obs.source]} />}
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

/**
 * One business in the building's timeline, as a card: its years, its name, what it was. Opening it
 * shows its notes, every dated record and the sources. Its photographs stand on the card itself.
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
  const sources = [
    ...new Set([...o.sources, ...o.observations.flatMap((obs) => obs.source ?? [])]),
  ].filter((id) => villageSource(id))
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
          <h5>Sources</h5>
          <Refs ids={sources} max={99} />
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
    <section aria-label="Who is here">
      <h3>{year === present ? 'In the building now' : `In the building in ${year}`}</h3>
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
              </span>
              <Refs
                ids={[...o.sources, ...o.observations.flatMap((obs) => obs.source ?? [])]}
                max={2}
              />
            </li>
          ))}
        </ul>
      )}
      <p className="caution">
        Dates are sightings unless an opening or closing was reported. A gap is not a vacancy.
      </p>
    </section>
  )
}

function Beside({
  id,
  open,
  names = false,
}: {
  id: string
  open: (id: string) => void
  names?: boolean
}) {
  const { previous, next } = beside(id)
  return (
    <div
      className={names ? 'beside named' : 'beside'}
      role="group"
      aria-label={names ? 'Continue along the street' : 'Along the street'}
    >
      <button
        disabled={!previous}
        aria-label={'Previous building' + (previous ? ' · ' + previous.address : '')}
        onClick={() => previous && open(previous.id)}
      >
        <ChevronLeft size={18} /> {names && previous?.address}
      </button>
      <button
        disabled={!next}
        aria-label={'Next building' + (next ? ' · ' + next.address : '')}
        onClick={() => next && open(next.id)}
      >
        {names && next?.address} <ChevronRight size={18} />
      </button>
    </div>
  )
}

function SourceList({ of }: { of: Source[] }) {
  return (
    <ul>
      {of.map((s) => (
        <li key={s.id}>
          {s.href ? (
            <a href={s.href} data-source-id={s.id} target="_blank" rel="noreferrer">
              {s.title} <ArrowUpRight size={12} />
            </a>
          ) : (
            s.title
          )}
          {s.repository && <small>{s.repository}</small>}
        </li>
      ))}
    </ul>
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
  const start = built(id)
  const lead = photographsOf(id, year)[0]
  const tenants = tenantsAt(id, year)
  const decades = byDecade(id)
  const summary = summaryOf(id)
  const unpictured = decades.some(({ stays }) =>
    stays.some(({ occupancy: o }) => !o.pictures.length && !o.pictureLinks.length),
  )
  const changes = buildingHistory(id)
  const gaps = gapsOf(id)
  const sources = sourcesOf(id)
  const place = places.find((p) => p.district && front(id)?.ways.includes(p.building ?? -1))
  const change = (c: (typeof changes.main)[number], i: number) => (
    <li key={i} className="moment building">
      <span className="momentKind">{c.when}</span>
      <span>
        {c.text} <Label of={c.evidence_class} />
      </span>
      <Refs ids={c.sources} max={2} />
    </li>
  )
  return (
    <section
      className="panel buildingStory"
      aria-label="Selected building"
      data-building={id}
      tabIndex={-1}
    >
      <div className="bar">
        <button className="backToList" onClick={close}>
          <ArrowLeft size={18} /> All buildings
        </button>
        <Beside id={id} open={open} />
      </div>
      <header className="storyHead">
        <div>
          <p className="eyebrow">Village building</p>
          <h2>{titleOf(site)}</h2>
          {otherNames(id).length > 0 && (
            <p className="otherNames">Also known as {otherNames(id).join(' · ')}</p>
          )}
          <p className="builtLine">
            {start.text} <Label of={start.evidence_class} />
            {start.basis && <small>{start.basis}</small>}
            <Refs ids={start.sources} />
          </p>
          <p className="builtLine">{tally(id).text}</p>
        </div>
        <div className="leadMedia">
          {/* Today the main photo leads, live from Street View where no archival one is chosen. An
              earlier year shows only a photograph taken by then. */}
          {year === present ? (
            <MainPhoto id={id} title={titleOf(site)} />
          ) : (
            <figure className="leadPhoto">
              <BuildingPicture site={site} photo={lead} eager />
              <figcaption>
                {lead ? (
                  <PhotoCredit photo={lead} />
                ) : photographsOf(id).length ? (
                  `The photographs we can show are later than ${year}.`
                ) : (
                  'No photograph of this building can be shown yet.'
                )}
              </figcaption>
            </figure>
          )}
          <ViewAll id={id} title={titleOf(site)} />
        </div>
      </header>
      <p className="storySummary">{summary.text}</p>
      <Occupants id={id} year={year} />
      {children}
      <section aria-label="Businesses over time">
        <h3>What came before</h3>
        {decades.length ? (
          <>
            <p className="summary">
              Every business on record here, by the decade it was last recorded, newest first. Open
              a card for its notes and sources.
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
                Have an old photo of a business here? Archival photos are added as we verify them.
              </p>
            )}
          </>
        ) : (
          <p className="summary">Unknown · Research has found no business at this address.</p>
        )}
      </section>
      {memories && (
        <MemoriesPanel
          key={id}
          groups={memories}
          from={'/village?building=' + id}
          title="Remembered here"
        />
      )}
      <section aria-label="Building history">
        <h3>Building history</h3>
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
      </section>
      <PhotoTimeline id={id} title={titleOf(site)} />
      <OldTampaPhotos buildingId={id} />
      <section aria-label="Gaps in the record">
        <h3>Gaps in the record</h3>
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
            Every year since {gaps.since} falls between the first and last record of some business.
          </p>
        )}
        <p className="summary">
          Presence between two records of one business is not verified, and other shops in the
          building may be missing.
        </p>
      </section>
      <section aria-label="On the map">
        <h3>On the map{year === present ? ' today' : ' in ' + year}</h3>
        <HowDrawn id={id} year={year} />
      </section>
      <section aria-label="Sources">
        <h3>Sources</h3>
        <details className="allSources">
          <summary>
            {summary.sources.length} sources behind the summary at the top of this page
          </summary>
          <SourceList of={sources.filter((s) => summary.sources.includes(s.id))} />
        </details>
        <details className="allSources">
          <summary>All {sources.length} sources for this building</summary>
          <SourceList of={sources} />
        </details>
        {place && (
          <Link className="primary" href={'/places/' + place.slug}>
            Full place record <ArrowUpRight size={18} />
          </Link>
        )}
        <Invite
          className="secondary panelMemory"
          href={'/community' + (place ? '?place=' + place.slug : '')}
        >
          <Feather size={16} /> Share a memory
        </Invite>
      </section>
      <Beside id={id} open={open} names />
      <div className="bar">
        <Share />
        <button className="secondary" onClick={close}>
          All buildings
        </button>
      </div>
    </section>
  )
}
