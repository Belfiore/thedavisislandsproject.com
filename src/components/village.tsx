import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { Invite } from '@/community/invite'
import { ArrowUpRight, Camera, ChevronLeft, ChevronRight, CloudLightning, Pause, Play } from 'lucide-react'
import {
  building,
  changesOf,
  classLabel,
  depthAt,
  first,
  history,
  moments,
  momentsIn,
  openWallsOf,
  present,
  surge,
  surgePeak,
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
  children,
}: {
  year: number
  future: boolean
  onYear: (y: number) => void
  open: (building: string) => void
  children?: ReactNode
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
    return (
      <li key={t.occupancy.id}>
        <button onClick={() => open(t.site.id)}>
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
      {children}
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
/** How the map draws one East Davis building in one year, and on what evidence. */
export function HowDrawn({ id, year }: { id: string; year: number }) {
  const b = building(id)!
  const a = appearance(id, year)
  return (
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
            {a.shared.length > 0 && (
              <p className="sharedWalls">
                <span className="classTag estimate">Interpretation</span> The city outline leaves a gap of up to{' '}
                {Math.max(...a.shared.map((w) => w.moved)).toFixed(1)} m beside{' '}
                {a.shared.map((w) => building(w.with)?.address.replace(' E Davis Blvd', '')).join(' and ')}. The shared{' '}
                {a.shared.length > 1 ? 'walls are' : 'wall is'} drawn on the assessor’s parcel line so the buildings touch.{' '}
                {a.shared
                  .map((w) => {
                    const beside = building(w.with)?.address.replace(' E Davis Blvd', '')
                    // Each wall is closed from the year of its own evidence, so the evidence is named with its date.
                    return w.seenBy === 'street view'
                      ? `Beside ${beside} the two were seen touching in a street view of ${monthText(w.since)}.`
                      : w.seenBy === 'lidar'
                        ? `Beside ${beside} the lidar survey of ${monthText(w.since)} shows roof across the gap.`
                        : `Beside ${beside} the owner noted them touching in ${monthText(w.since)}.`
                  })
                  .join(' ')}{' '}
                <Refs ids={[...new Set(a.shared.map((w) => w.source))]} />
              </p>
            )}
            {year === present &&
              openWallsOf(b.id)
                .filter((w) => w.disputed)
                .map((w) => (
                  <p className="sharedWalls" key={w.a + w.b}>
                    <span className="classTag unknown">Not settled</span> The gap of {w.cityGap?.toFixed(1)} m beside{' '}
                    {building(w.a === b.id ? w.b : w.a)?.address.replace(' E Davis Blvd', '')} is drawn as the city outline gives
                    it. A field note says the walls touch. The street survey found open ground in part of the gap and could not
                    confirm it. <Refs ids={w.sources.slice(0, 2)} />
                  </p>
                ))}
            <p className="sourceLinks matched">
              {a.look.views.map((v, i) => (
                <ViewLink key={i} view={v} />
              ))}
            </p>
          </>
        )}
        {a.shown === 'unknown' && (
          <Invite plain className="photoWanted" href="/community" title="A dated photograph would let this year be drawn">
            <Camera size={13} /> Photo wanted for {year}
          </Invite>
        )}
      </section>
  )
}

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** "2024-09-26T20:00-04:00" reads as "Sep 26, 8 PM EDT". The gauge file is already in local time. */
const hourText = (at: string) => {
  const [, month, day, h] = /^\d{4}-(\d{2})-(\d{2})T(\d{2})/.exec(at)!.map(Number)
  return `${months[month - 1]} ${day}, ${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'} EDT`
}
/**
 * Hurricane Helene in the Village. The gauge curve is measured. The depth at each building is
 * modelled from it, and the two are labelled apart wherever they appear.
 */
export function Surge({ hour, onHour }: { hour?: number; onHour: (hour?: number) => void }) {
  const [playing, setPlaying] = useState(false)
  const last = surge.hours.length - 1
  useEffect(() => {
    if (!playing || hour === undefined) return
    if (hour >= last) {
      setPlaying(false)
      return
    }
    const timer = setTimeout(() => onHour(hour + 1), 320)
    return () => clearTimeout(timer)
  }, [playing, hour, last, onHour])
  if (hour === undefined)
    return (
      <section className="surge" aria-label="Hurricane Helene water level">
        <h3>Hurricane Helene · September 2024</h3>
        <button className="secondary" onClick={() => onHour(surgePeak)}>
          <CloudLightning size={16} /> Show the water level
        </button>
      </section>
    )
  const now = surge.hours[hour]
  const depths = village.buildings.map((b) => depthAt(b.id, now.ft) ?? 0)
  const wet = depths.filter((d) => d > 0)
  const top = Math.max(...surge.hours.map((h) => h.ft))
  const x = (i: number) => (i / last) * 300,
    y = (ft: number) => 56 - (Math.max(0, ft) / top) * 50
  return (
    <section className="surge" aria-label="Hurricane Helene water level">
      <h3>Hurricane Helene · September 2024</h3>
      <svg viewBox="0 0 300 60" role="img" aria-label={`Measured water level at the East Bay gauge, peaking at ${top.toFixed(1)} feet`}>
        <polyline points={surge.hours.map((h, i) => `${x(i).toFixed(1)},${y(h.ft).toFixed(1)}`).join(' ')} />
        <line x1={x(hour)} x2={x(hour)} y1="2" y2="58" />
        <circle cx={x(hour)} cy={y(now.ft)} r="3.5" />
      </svg>
      <input
        type="range"
        aria-label="Time during Hurricane Helene"
        aria-valuetext={hourText(now.at)}
        min={0}
        max={last}
        value={hour}
        onChange={(e) => {
          setPlaying(false)
          onHour(Number(e.target.value))
        }}
      />
      <p>
        <span className="classTag measured">Measured</span> <strong>{now.ft.toFixed(1)} ft</strong> above NAVD88 ·{' '}
        {hourText(now.at)}. {surge.station}. <Refs ids={[surge.source]} />
      </p>
      <p>
        <span className="classTag estimate">Modelled</span>{' '}
        {wet.length ? (
          <>
            Water at{' '}
            <strong>
              {wet.length} of {depths.length}
            </strong>{' '}
            Village buildings, up to <strong>{Math.max(...wet).toFixed(1)} ft</strong> deep.
          </>
        ) : (
          'No Village building has water at this level.'
        )}{' '}
        Modeled from tide gauge and 2025 lidar. Real water entered through low seawalls and drains and drained more
        slowly. Street depth is not drawn.
      </p>
      <div className="surgeButtons">
        <button
          className="secondary surgePlay"
          onClick={() => {
            if (!playing && hour >= last) onHour(0)
            setPlaying(!playing)
          }}
        >
          {playing ? <Pause size={15} /> : <Play size={15} />} {playing ? 'Pause' : 'Play'}
        </button>
        <button
          className="secondary"
          onClick={() => {
            setPlaying(false)
            onHour(undefined)
          }}
        >
          Hide
        </button>
      </div>
    </section>
  )
}
