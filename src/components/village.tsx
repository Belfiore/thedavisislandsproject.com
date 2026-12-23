import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { Invite } from '@/community/invite'
import { ArrowUpRight, Camera, CloudLightning, Pause, Play } from 'lucide-react'
import {
  building,
  depthAt,
  moments,
  momentsIn,
  openWallsOf,
  present,
  surge,
  surgePeak,
  tenantsAt,
  village,
  villageAsset,
  villageSource,
  when,
  type Moment,
} from '@/content/village'
import { appearance, appearances, furnished, monthText, streetscape } from '@/atlas/street/looks'
import { type View } from '@/atlas/street/record'
import { dateText, observationYears, observationsIn } from '@/content/evidence'
import { BusinessRecord } from './commercial'
import { Reveal, ViewSources, type SourceLink } from './reveal'

const panoLink = (id: string) => 'https://www.google.com/maps/@?api=1&map_action=pano&pano=' + id
const kinds: Record<Moment['kind'], string> = { storm: 'Storm', sale: 'Land sale', building: 'Building' }

/** Sources as "View sources" lists them. */
const sourceLinks = (ids: string[]): SourceLink[] =>
  [...new Set(ids)].flatMap((id) => {
    const s = villageSource(id)
    return s
      ? { id: s.id, title: s.title, href: s.href, detail: [s.creator || s.repository, s.date].filter(Boolean).join(', ') }
      : []
  })
/** Links to the sources behind a statement. */
function Refs({ ids }: { ids: string[] }) {
  return (
    <span className="sourceLinks">
      {sourceLinks(ids).map((s) =>
        s.href ? (
          <a key={s.id} data-source-id={s.id} href={s.href} target="_blank" rel="noreferrer">
            {s.title} <ArrowUpRight size={12} />
          </a>
        ) : (
          <span key={s.id}>{s.title}</span>
        ),
      )}
    </span>
  )
}

function Event({ m }: { m: Moment }) {
  return (
    <li className={'moment ' + m.kind}>
      <span className="momentKind">
        {m.kind === 'storm' && <CloudLightning size={13} />}
        {kinds[m.kind]} · {when(m.date, true)}
      </span>
      <span>{m.title}</span>
    </li>
  )
}

/** The Village in one year: what happened, who was here, and how the map draws it. */
export function VillageYear({
  year,
  onYear,
  open,
  children,
}: {
  year: number
  onYear: (y: number) => void
  open: (building: string) => void
  children?: ReactNode
}) {
  const drawn = appearances(year)
  const count = (...shown: string[]) => drawn.filter((a) => shown.includes(a.shown)).length
  const dated = count('observed', 'carried'),
    plain = count('unknown'),
    earlier = count('earlier')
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
  const buildings = (n: number) => `${n} ${n === 1 ? 'building' : 'buildings'}`
  return (
    <section className="villageSnapshot">
      {events.length > 0 && (
        <>
          <h3>What happened in {year}</h3>
          <ul className="moments">
            {events.map((m) => (
              <Event key={m.id} m={m} />
            ))}
          </ul>
        </>
      )}
      {children}
      <label>
        Early photographs, by year
        <select
          value={observationYears.includes(year) ? year : ''}
          onChange={(e) => e.target.value && onYear(Number(e.target.value))}
        >
          <option value="">Choose a year</option>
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
          <h3>Here in {year}</h3>
          <ul className="tenantRows">{here.map(row)}</ul>
        </>
      )}
      {maybe.length > 0 && (
        <details>
          <summary>
            Here around {year} · {maybe.length}
          </summary>
          <p>We know of these from the years on either side of {year}.</p>
          <ul className="tenantRows">{maybe.map(row)}</ul>
        </details>
      )}
      <Reveal label={`How the map draws ${year}`} className="drawnSummary">
        <p>
          {dated > 0 && `${buildings(dated)} ${dated === 1 ? 'is' : 'are'} drawn from dated pictures. `}
          {plain > 0 &&
            `${buildings(plain)} stood here, but we have no picture from ${year}, so ${plain === 1 ? 'it is a plain block' : 'they are plain blocks'}. `}
          {earlier > 0 && `${earlier} ${earlier === 1 ? 'lot' : 'lots'} held an earlier building, which is not drawn. `}
          {!furnished(year) && `Parking, planting and lighting are drawn from ${monthText(streetscape.from)} on.`}
        </p>
      </Reveal>
      <ViewSources items={sourceLinks(events.flatMap((m) => m.sources))} />
      <Link className="more" href="/village/records">
        Early businesses <ArrowUpRight size={16} />
      </Link>
    </section>
  )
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
/** How the map draws one East Davis building in one year, and from which pictures. */
export function HowDrawn({ id, year }: { id: string; year: number }) {
  const b = building(id)!
  const a = appearance(id, year)
  return (
      <section aria-label="How this building is drawn">
        <p className={'drawnAs ' + a.shown}>{a.label}</p>
        <p className="summary">{a.detail}</p>
        {a.look && (
          <>
            {a.height && (
              <p className="summary">
                Drawn {a.height.value.toFixed(1)} m high. {a.height.basis}
              </p>
            )}
            {a.shared.length > 0 && (
              <p className="sharedWalls">
                The city’s building outline leaves a gap of up to{' '}
                {Math.max(...a.shared.map((w) => w.moved)).toFixed(1)} m beside{' '}
                {a.shared.map((w) => building(w.with)?.address.replace(' E Davis Blvd', '')).join(' and ')}. We close it on the
                map and draw the shared {a.shared.length > 1 ? 'walls' : 'wall'} on the county’s parcel line.{' '}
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
                    The map keeps the gap of {w.cityGap?.toFixed(1)} m beside{' '}
                    {building(w.a === b.id ? w.b : w.a)?.address.replace(' E Davis Blvd', '')} that the city’s outline shows. A
                    field note says the walls touch, but the street survey found open ground in part of the gap. <Refs ids={w.sources.slice(0, 2)} />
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
 * estimated from it, and the words say which is which wherever they appear.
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
        The East Bay tide gauge read <strong>{now.ft.toFixed(1)} ft</strong> on {hourText(now.at)}.
      </p>
      <p>
        {wet.length ? (
          <>
            That puts water at about{' '}
            <strong>
              {wet.length} of {depths.length}
            </strong>{' '}
            Village buildings, up to about <strong>{Math.max(...wet).toFixed(1)} ft</strong> deep.
          </>
        ) : (
          'At this level the water is below every Village building.'
        )}
      </p>
      <Reveal label="How the water is estimated">
        <p>
          The gauge reading is a measurement ({surge.station}), in feet above NAVD88, the zero that surveyors measure
          heights from. The depth at each building is an estimate: the gauge reading less the height of the ground in the
          2025 lidar survey. The real water came in through low seawalls and drains and left more slowly. The map does not
          show how deep it was in the street.
        </p>
        <Refs ids={[surge.source]} />
      </Reveal>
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
