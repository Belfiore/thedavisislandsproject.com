'use client'
import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  record,
  storms,
  helene,
  easternTime,
  easternDate,
  miles,
  mph,
  ticks,
  type Storm,
  type TrackPoint,
} from '@/content/storms'
import { stormCopy, accountWords } from '@/content/storm-copy'
import { StormSources } from './common'
import { ScrollRegion } from '@/components/scroll-region'
import { StormAccounts, type StormAccountsData } from '@/components/resident-stories/storm-accounts'

const status: Record<string, string> = {
  HU: 'Hurricane',
  TS: 'Tropical storm',
  TD: 'Tropical depression',
  EX: 'Extratropical',
  SS: 'Subtropical storm',
  SD: 'Subtropical depression',
  LO: 'Low',
  DB: 'Disturbance',
  WV: 'Tropical wave',
}
const { map } = record
const [ix, iy] = map.island
// Two framings: the whole region, and 175 miles around the island.
const unitsPerMile = map.unitsPerNm / 1.15078
const nearMiles = 175
const views = {
  region: { label: 'Region', box: [0, 0, map.width, map.height] },
  near: {
    label: `Within ${nearMiles} miles`,
    box: [
      ix - nearMiles * unitsPerMile,
      iy - nearMiles * unitsPerMile,
      2 * nearMiles * unitsPerMile,
      2 * nearMiles * unitsPerMile,
    ],
  },
} as const
type View = keyof typeof views

const path = (line: number[][]) => 'M' + line.map((p) => p.join(',')).join('L')
const yearMin = 1920
const yearMax = 2026
const mileMax = 175

export function TrackViewer({ accounts }: { accounts?: StormAccountsData } = {}) {
  const [selected, select] = useState(helene.id)
  // `/storms?event=evt-1223` opens on that storm. Read after hydration, so the static page stays
  // the same for everyone; anything that is not a storm here is ignored.
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get('event')
    if (asked && asked !== helene.id && storms.some((s) => s.id === asked)) select(asked)
  }, [])
  const [view, setView] = useState<View>('region')
  const [hover, setHover] = useState<TrackPoint | null>(null)
  const storm = storms.find((s) => s.id === selected)!
  const copy = stormCopy[storm.id] ?? {}
  const [bx, by, bw, bh] = views[view].box
  // Marks keep their size on screen whichever framing is shown.
  const unit = bw / map.width
  const ordered = useMemo(() => storms.slice().sort((a, b) => a.start.localeCompare(b.start)), [])
  const position = ordered.indexOf(storm)

  return (
    <div className="trackViewer">
      <div className="trackControls" role="group" aria-label="Map framing">
        {(Object.keys(views) as View[]).map((v) => (
          <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>
            {views[v].label}
          </button>
        ))}
        <span className="mapKey">
          <i className="keyTrack" /> Chosen storm <i className="keyOther" /> Other storms{' '}
          <i className="keyRing" /> 50 and 100 miles from the island
        </span>
      </div>
      <div className="trackLayout">
        <figure className="trackMap">
          <svg
            viewBox={`${bx} ${by} ${bw} ${bh}`}
            role="img"
            aria-label={`Map of storm tracks near Tampa Bay. Selected: ${storm.label}${storm.closestMi != null ? `, ${storm.closestMi} miles ${storm.side} of the island at its closest` : ''}.`}
            preserveAspectRatio="xMidYMid meet"
          >
            <rect x={bx} y={by} width={bw} height={bh} className="sea" />
            <path d={map.land} className="land" />
            <path d={map.lakes} className="lake" />
            {[50, 100].map((mi) => (
              <circle key={mi} cx={ix} cy={iy} r={mi * unitsPerMile} className="ring" />
            ))}
            {storms.map(
              (s) =>
                s.track &&
                s.id !== selected && (
                  <g key={s.id} className="otherTrack" onClick={() => select(s.id)}>
                    <path d={path(s.track.line)} className="hit" />
                    <path d={path(s.track.line)} className="line">
                      <title>{s.label}</title>
                    </path>
                  </g>
                ),
            )}
            {storm.track && (
              <g className="selectedTrack">
                <path d={path(storm.track.line)} className="line" />
                {storm.track.closest && (
                  <line
                    x1={ix}
                    y1={iy}
                    x2={storm.track.closest[0]}
                    y2={storm.track.closest[1]}
                    className="approach"
                  />
                )}
                {storm.track.points.map((p) => (
                  <circle
                    key={p.time}
                    cx={p.x}
                    cy={p.y}
                    r={(p.status === 'HU' ? 1.05 : 0.75) * unit}
                    className={'fix ' + (p.status === 'HU' ? 'hu' : 'weak')}
                    onPointerEnter={() => setHover(p)}
                    onPointerLeave={() => setHover(null)}
                  />
                ))}
                {storm.track.closest && (
                  <circle
                    cx={storm.track.closest[0]}
                    cy={storm.track.closest[1]}
                    r={1.5 * unit}
                    className="closest"
                  />
                )}
              </g>
            )}
            <circle cx={ix} cy={iy} r={1.1 * unit} className="island" />
            <text
              x={ix + 1.8 * unit}
              y={iy + 0.8 * unit}
              className="islandLabel"
              style={{ fontSize: 3.4 * unit }}
            >
              Davis Islands
            </text>
          </svg>
          {hover && (
            <div className="mapTip" role="status">
              <strong>{status[hover.status] ?? hover.status}</strong>
              {hover.wind != null && <span>{mph(hover.wind)} mph winds</span>}
              <span>{easternTime(hover.time)}</span>
              {hover.nm != null && <span>{miles(hover.nm)} miles from the island</span>}
            </div>
          )}
          <figcaption>
            Each dot is where the storm was every six hours. Larger dots mark hurricane strength.
          </figcaption>
        </figure>

        <section className="stormDetail" aria-live="polite" aria-labelledby="stormName">
          <div className="stepper">
            <button
              aria-label="Earlier storm"
              disabled={position === 0}
              onClick={() => select(ordered[position - 1].id)}
            >
              <ChevronLeft size={18} />
            </button>
            <span>
              {position + 1} of {ordered.length}
            </span>
            <button
              aria-label="Later storm"
              disabled={position === ordered.length - 1}
              onClick={() => select(ordered[position + 1].id)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <p className="eyebrow">{easternDate(storm.start + 'T16:00:00Z')}</p>
          <h3 id="stormName">{storm.label}</h3>
          {copy.note && <p className="stormNote">{copy.note}</p>}
          <dl className="facts">
            <div>
              <dt>Closest to the island</dt>
              <dd>
                {storm.closestMi != null
                  ? `${storm.closestMi} miles ${storm.side} of the island`
                  : 'No hurricane track. This was not a tropical storm.'}
              </dd>
            </div>
            {storm.closestTime && (
              <div>
                <dt>When</dt>
                <dd>{easternTime(storm.closestTime)}</dd>
              </div>
            )}
            {storm.windKt != null && (
              <div>
                <dt>Its strongest winds then</dt>
                <dd>About {mph(storm.windKt)} mph</dd>
              </div>
            )}
            {copy.water && (
              <div>
                <dt>Water in the bay</dt>
                <dd>{copy.water}</dd>
              </div>
            )}
          </dl>
          {/* Closed again for each storm. */}
          <StormSources key={storm.id} ids={storm.sources}>
            {[accountWords[storm.evidence], ...(copy.sources ?? [])].filter(Boolean).map((text) => (
              <p key={text}>{text}</p>
            ))}
          </StormSources>
        </section>
      </div>

      <Strip selected={selected} select={select} />

      <StormAccounts storm={storm} data={accounts} />

      <details className="tableView">
        <summary>All {storms.length} storms as a table</summary>
        <ScrollRegion className="tableScroll" label={`All ${storms.length} storms`}>
          <table className="stormTable">
            <thead>
              <tr>
                <th scope="col">Storm</th>
                <th scope="col">Closest</th>
                <th scope="col">Winds then</th>
                <th scope="col">On the island</th>
              </tr>
            </thead>
            <tbody>
              {ordered.map((s) => (
                <tr key={s.id}>
                  <th scope="row">
                    <button className="textlink" onClick={() => select(s.id)}>
                      {s.label}
                    </button>
                  </th>
                  <td>{s.closestMi != null ? `${s.closestMi} miles ${s.side}` : 'No track'}</td>
                  <td>{s.windKt != null ? mph(s.windKt) + ' mph' : ''}</td>
                  <td>{stormCopy[s.id]?.note ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      </details>
    </div>
  )
}

/** Every storm on one strip: year across, distance from the island down. */
function Strip({ selected, select }: { selected: string; select: (id: string) => void }) {
  const x = (year: number) => ((year - yearMin) / (yearMax - yearMin)) * 100
  // The island along the top, 0 to 175 miles below it, and a last row for a storm with no track.
  const y = (s: Storm) =>
    s.closestMi == null ? 93 : 8 + (Math.min(s.closestMi, mileMax) / mileMax) * 74
  return (
    <figure className="strip">
      <figcaption id="stripCaption">
        How close each storm came, in miles. Filled dots are the storms known to have affected the
        island.
      </figcaption>
      <div className="stripPlot" role="group" aria-labelledby="stripCaption">
        <div className="stripIsland">
          <span>Island</span>
        </div>
        {[50, 100, 150].map((mi) => (
          <div key={mi} className="stripGrid" style={{ top: 8 + (mi / mileMax) * 74 + '%' }}>
            <span>{mi}</span>
          </div>
        ))}
        <div className="stripGrid none" style={{ top: '93%' }}>
          <span>No track</span>
        </div>
        {storms.map((s) => (
          <button
            key={s.id}
            className={
              'stripDot' +
              (s.id === selected ? ' on' : '') +
              (s.evidence === 'unknown' ? ' none' : '')
            }
            style={{ left: x(s.year + (+s.start.slice(5, 7) - 0.5) / 12) + '%', top: y(s) + '%' }}
            aria-pressed={s.id === selected}
            aria-label={`${s.label}${s.closestMi != null ? `, ${s.closestMi} miles` : ', no hurricane track'}`}
            title={s.label}
            onClick={() => select(s.id)}
          >
            <i />
          </button>
        ))}
      </div>
      <div className="stripAxis" aria-hidden>
        {ticks(yearMin, yearMax, 5).map((t) => (
          <span key={t} style={{ left: x(t) + '%' }}>
            {t}
          </span>
        ))}
      </div>
    </figure>
  )
}
