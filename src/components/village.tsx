import Link from 'next/link'
import { ArrowUpRight, Camera, ChevronLeft, ChevronRight, CloudLightning } from 'lucide-react'
import {
  building,
  changesOf,
  classLabel,
  first,
  history,
  moments,
  momentsIn,
  present,
  tenantsAt,
  unitsOf,
  village,
  villageAsset,
  villageSource,
  wantsPhoto,
  yearOf,
  type EvidenceClass,
  type Moment,
  type Occupancy,
  type Tenant,
} from '@/content/village'
import { appearance, appearances, furnished, monthText, streetscape } from '@/atlas/street/looks'
import { front, type Level, type View } from '@/atlas/street/record'
import { assets as archive, dateText, observationYears, observationsIn } from '@/content/evidence'
import { Photo } from './archive'
import { BusinessRecord } from './commercial'

const panoLink = (id: string) => 'https://www.google.com/maps/@?api=1&map_action=pano&pano=' + id
const kinds: Record<Moment['kind'], string> = { storm: 'Storm', sale: 'Land sale', building: 'Building' }

/** A fixed label for the evidence class of a statement. Verified facts carry none. */
export function Class({ of }: { of: EvidenceClass }) {
  if (of === 'verified_primary_fact' || of === 'corroborated_fact') return null
  return <span className={'classTag ' + of}>{classLabel[of]}</span>
}
/** Links to the sources behind a statement. */
export function Refs({ ids, max = 3 }: { ids: string[]; max?: number }) {
  const rows = [...new Set(ids)].flatMap((id) => villageSource(id) ?? [])
  if (!rows.length) return null
  return (
    <span className="sourceLinks">
      {rows.slice(0, max).map((s) =>
        s.href ? (
          <a key={s.id} data-source-id={s.id} href={s.href} title={s.title} target="_blank" rel="noreferrer">
            {s.repository || s.creator || s.title} <ArrowUpRight size={12} />
          </a>
        ) : (
          <span key={s.id} title={s.title}>
            {s.repository || s.creator || s.title}
          </span>
        ),
      )}
      {rows.length > max && <span>+{rows.length - max} more</span>}
    </span>
  )
}

const eventYears = [...new Set(moments.map((m) => m.year))].filter((y) => y >= first && y <= present)
/** The Village year control: every year from 1925, with storms, land sales and building events marked. */
export function VillageTimeline({ year, onYear }: { year: number; onYear: (y: number) => void }) {
  const before = eventYears.filter((y) => y < year).at(-1)
  const after = eventYears.find((y) => y > year)
  const place = (y: number) => ((y - first) / (present - first)) * 100 + '%'
  return (
    <div className="timeline" role="group" aria-label="The Village through time">
      <div className="timelineHead">
        <button aria-label="Previous recorded event" disabled={before === undefined} onClick={() => onYear(before!)}>
          <ChevronLeft size={18} />
        </button>
        <output aria-live="polite" htmlFor="village-year">
          {year === present ? 'Today' : year}
        </output>
        <button aria-label="Next recorded event" disabled={after === undefined} onClick={() => onYear(after!)}>
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="timelineTrack">
        <div className="ticks" aria-hidden="true">
          {moments
            .filter((m) => m.year >= first && m.year <= present)
            .map((m) => (
              <i key={m.id} className={m.kind} style={{ left: place(m.year) }} />
            ))}
        </div>
        <input
          id="village-year"
          type="range"
          aria-label="Year"
          aria-valuetext={String(year)}
          min={first}
          max={present}
          step={1}
          value={year}
          onChange={(e) => onYear(Number(e.target.value))}
        />
      </div>
      <div className="timelineScale" aria-hidden="true">
        {[first, 1950, 1975, 2000, present].map((y) => (
          <span key={y} style={{ left: place(y) }}>
            {y}
          </span>
        ))}
      </div>
      <p className="timelineKey" aria-hidden="true">
        <i className="storm" /> Storm <i className="sale" /> Land sale <i className="building" /> Building
      </p>
    </div>
  )
}

function Event({ m }: { m: Moment }) {
  return (
    <li className={'moment ' + m.kind}>
      <span className="momentKind">
        {m.kind === 'storm' && <CloudLightning size={13} />}
        {kinds[m.kind]} · {/^\d{4}-\d{2}/.test(m.date) ? dateText(m.date) : m.date}
      </span>
      <span>
        {m.title} <Class of={m.evidence_class} />
      </span>
      <Refs ids={m.sources} max={2} />
    </li>
  )
}

/** What the record holds for the Village in one year: what is drawn, what happened, who was seen. */
export function VillageYear({
  year,
  future,
  onYear,
  open,
}: {
  year: number
  future: boolean
  onYear: (y: number) => void
  open: (way: number) => void
}) {
  if (future)
    return (
      <section className="villageSnapshot">
        <p>
          <strong>Unknown</strong> · No upcoming openings or projects have catalog evidence.
        </p>
        <Link className="more" href="/village/records">
          Business &amp; unit records <ArrowUpRight size={16} />
        </Link>
      </section>
    )
  const drawn = appearances(year)
  const count = (...shown: string[]) => drawn.filter((a) => shown.includes(a.shown)).length
  const dated = count('observed', 'carried'),
    plain = count('unknown'),
    earlier = count('earlier'),
    none = count('absent', 'unrecorded')
  const events = momentsIn(year)
  const photographed = observationYears.includes(year) ? observationsIn(year) : []
  const listed = new Set(photographed.map((o) => o.id))
  const tenants = village.buildings.flatMap((b) => tenantsAt(b.id, year).map((t) => ({ ...t, site: b })))
  const here = tenants.filter((t) => t.presence === 'definite' && !listed.has(t.occupancy.id))
  const maybe = tenants.filter((t) => t.presence === 'possible')
  const row = (t: (typeof tenants)[number]) => {
    const way = front(t.site.id)?.ways[0]
    return (
      <li key={t.occupancy.id}>
        <button onClick={() => way && open(way)}>
          <strong>{t.business.name}</strong>
          <span>{t.site.address.replace(' E Davis Blvd', ' East Davis')}</span>
        </button>
      </li>
    )
  }
  return (
    <section className="villageSnapshot">
      <p className="drawnSummary">
        {dated > 0 && (
          <>
            <strong>{dated}</strong> {dated === 1 ? 'building' : 'buildings'} drawn from dated views.{' '}
          </>
        )}
        {plain > 0 && (
          <>
            <strong>{plain}</strong> stood here with no dated view, shown as plain blocks.{' '}
          </>
        )}
        {earlier > 0 && (
          <>
            <strong>{earlier}</strong> {earlier === 1 ? 'lot' : 'lots'} held an earlier building of unknown form.{' '}
          </>
        )}
        {none > 0 && (
          <>
            <strong>{none}</strong> not yet recorded.{' '}
          </>
        )}
        {!furnished(year) && `Parking, planting and lighting are drawn from ${monthText(streetscape.from)} on.`}
      </p>
      {events.length > 0 && (
        <>
          <h3>Recorded in {year}</h3>
          <ul className="moments">
            {events.map((m) => (
              <Event key={m.id} m={m} />
            ))}
          </ul>
        </>
      )}
      <label>
        Observation year
        <select
          value={observationYears.includes(year) ? year : ''}
          onChange={(e) => e.target.value && onYear(Number(e.target.value))}
        >
          <option value="">Years with dated photographs</option>
          {observationYears.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      </label>
      {photographed.map((o) => (
        <BusinessRecord key={o.id} item={o} compact />
      ))}
      {here.length > 0 && (
        <>
          <h3>Seen here in {year}</h3>
          <ul className="tenantRows">{here.map(row)}</ul>
        </>
      )}
      {maybe.length > 0 && (
        <details>
          <summary>Possibly here · {maybe.length}</summary>
          <p>Reported or seen in nearby years. Not confirmed for {year}.</p>
          <ul className="tenantRows">{maybe.map(row)}</ul>
        </details>
      )}
      <p>
        {here.length + photographed.length
          ? 'Unknown · Other occupants. A sighting does not establish continuous operation.'
          : year === present
            ? 'Unknown · Current occupancy is unknown. A missing record does not mean a shop is vacant.'
            : `Unknown · No business has a dated sighting in ${year}. A gap in the record is not a vacancy.`}
      </p>
      <Link className="more" href="/village/records">
        Business &amp; unit records <ArrowUpRight size={16} />
      </Link>
    </section>
  )
}

const parts: [keyof ReturnType<typeof appearance>['confidence'], string][] = [
  ['outline', 'Footprint'],
  ['height', 'Height'],
  ['facade', 'Facade'],
  ['colour', 'Colour'],
  ['signage', 'Signs'],
]
const levelText: Record<Level, string> = {
  measured: 'measured',
  observed: 'from a dated view',
  approximate: 'approximate',
  unknown: 'unknown',
}
function ViewLink({ view }: { view: View }) {
  if (view.kind === 'pano')
    return (
      <a href={panoLink(view.id)} target="_blank" rel="noreferrer">
        Street view · {monthText(view.month)} <ArrowUpRight size={12} />
      </a>
    )
  if (view.kind === 'supplied') return <span>{view.note} · undated</span>
  const asset = villageAsset(view.id)
  return asset ? (
    <a href={asset.href} target="_blank" rel="noreferrer" title={asset.title}>
      Photograph · {dateText(view.date)} <ArrowUpRight size={12} />
    </a>
  ) : null
}
const span = (o: Occupancy, range?: { first: number; last: number }) =>
  range ? (range.first === range.last ? String(range.first) : `${range.first} to ${range.last}`) : o.opened || o.closed ? 'reported only' : 'undated'

function Stay({ o, name, range, now }: { o: Occupancy; name: string; range?: { first: number; last: number }; now?: Tenant }) {
  const unit = village.units.find((u) => u.id === o.unit)
  const sources = [...o.sources, ...o.observations.flatMap((obs) => obs.source ?? [])]
  return (
    <li className={now ? 'stay ' + now.presence : 'stay'} data-occupancy={o.id}>
      <span className="stayName">
        <Link href={'/village/records#' + o.id}>{name}</Link>
        {now && <em>{now.presence === 'definite' ? 'seen this year' : 'possibly here'}</em>}
      </span>
      <span className="stayDates">
        {range ? 'Seen ' : ''}
        {span(o, range)}
        {unit ? ' · ' + unit.label : ''} <Class of={o.evidence_class} />
      </span>
      {(yearOf(o.opened) || yearOf(o.closed)) && (
        <span className="stayDates">
          {yearOf(o.opened) ? `Reported opening ${yearOf(o.opened)}` : ''}
          {yearOf(o.opened) && yearOf(o.closed) ? ' · ' : ''}
          {yearOf(o.closed) ? `Reported closing ${yearOf(o.closed)}` : ''} <Class of={yearOf(o.opened) ? o.startClass : o.endClass} />
        </span>
      )}
      <Refs ids={sources} max={2} />
      {wantsPhoto(o.business) && (
        <Link className="photoWanted" href={'/community?business=' + o.business} title="No dated photograph of this business is in the archive yet">
          <Camera size={13} /> Photo wanted
        </Link>
      )}
    </li>
  )
}

const rank = (t?: Tenant) => (t?.presence === 'definite' ? 0 : t ? 1 : 2)
/** One East Davis building in one year: how it is drawn, who was there, what happened to it. */
export function BuildingRecord({ id, year }: { id: string; year: number }) {
  const b = building(id)!
  const a = appearance(id, year)
  const tenants = tenantsAt(id, year)
  const stays = history(id)
  const changes = changesOf(id).filter((c) => (yearOf(c.date) ?? 0) <= year)
  const units = unitsOf(id)
  const prints = [...new Set((a.look?.views ?? []).flatMap((v) => (v.kind === 'asset' ? v.id : [])))]
    .flatMap((ref) => archive.find((p) => p.assetId === ref) ?? [])
    .slice(0, 1)
  return (
    <div className="buildingRecord" data-building={id}>
      <p className="address">
        {b.address} · {year === present ? 'today' : year}
      </p>
      {prints.map((p) => (
        <div className="mapPhotos" key={p.id}>
          <Photo id={p.id} compact linked />
        </div>
      ))}
      <section aria-label="How this building is drawn">
        <p className={'drawnAs ' + a.shown}>{a.label}</p>
        <p className="summary">{a.detail}</p>
        {a.look && (
          <>
            <ul className="levels" aria-label="Confidence">
              {parts.map(([key, name]) => (
                <li key={key} className={a.confidence[key]} title={key === 'height' ? a.height?.basis : undefined}>
                  {name}
                  <em>
                    {key === 'height' && a.height ? a.height.value.toFixed(1) + ' m · ' : ''}
                    {levelText[a.confidence[key]]}
                  </em>
                </li>
              ))}
            </ul>
            <p className="sourceLinks matched">
              {a.look.views.map((v, i) => (
                <ViewLink key={i} view={v} />
              ))}
            </p>
          </>
        )}
        {a.shown === 'unknown' && (
          <Link className="photoWanted" href="/community" title="A dated photograph would let this year be drawn">
            <Camera size={13} /> Photo wanted for {year}
          </Link>
        )}
      </section>
      <section aria-label="Businesses">
        <h3>Businesses at this address</h3>
        {stays.length ? (
          <>
            <p className="summary">
              {tenants.some((t) => t.presence === 'definite')
                ? `Seen here in ${year}:`
                : `Unknown · No business has a dated sighting here in ${year}.`}
            </p>
            {/* Whoever the record places here in the year shown comes first. The rest follow in date order. */}
            <ul className="stays">
              {[...stays]
                .map((stay) => ({ ...stay, now: tenants.find((t) => t.occupancy.id === stay.occupancy.id) }))
                .sort((x, y) => rank(x.now) - rank(y.now))
                .map(({ occupancy, business, span: range, now }) => (
                  <Stay key={occupancy.id} o={occupancy} name={business.name} range={range} now={now} />
                ))}
            </ul>
          </>
        ) : (
          <p className="summary">Unknown · No business is recorded at this address yet.</p>
        )}
        <p className="caution">
          Dates are sightings, not openings or closings. A gap is not a vacancy.
          {units.length > 0 && !units.every((u) => u.boundariesKnown) && ' Unit boundaries are unverified.'}
        </p>
      </section>
      {(changes.length > 0 || b.helene?.depthFt != null) && (
        <section aria-label="Building events">
          <h3>Recorded changes{year === present ? '' : ' to ' + year}</h3>
          <ul className="moments">
            {changes.map((c, i) => (
              <li key={i} className="moment building">
                <span className="momentKind">{/^\d{4}-\d{2}-\d{2}$/.test(c.date) ? dateText(c.date) : c.date}</span>
                <span>
                  {c.text || c.type.replace(/^permit: /, 'Permit issued · ')} <Class of={c.evidence_class} />
                </span>
                <Refs ids={c.sources} max={2} />
              </li>
            ))}
            {b.helene?.depthFt != null && year >= 2024 && (
              <li className="moment storm">
                <span className="momentKind">
                  <CloudLightning size={13} /> Hurricane Helene · September 2024
                </span>
                <span>
                  About {b.helene.depthFt.toFixed(1)} ft of water at this building <span className="classTag estimate">Modelled</span>
                </span>
                <span className="stayDates">Estimated from the peak tide gauge and ground height. Not a measurement at this address.</span>
              </li>
            )}
          </ul>
        </section>
      )}
    </div>
  )
}
