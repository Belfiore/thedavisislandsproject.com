'use client'
import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  record,
  storms,
  helene,
  easternTime,
  easternDate,
  evidenceLabel,
  ticks,
  type Storm,
  type TrackPoint,
} from '@/content/storms'
import { LayerTag, shortSource } from './common'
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
// Two framings: the whole region, and 150 nautical miles around the island.
const views = {
  region: { label: 'Region', box: [0, 0, map.width, map.height] },
  near: {
    label: 'Within 150 nm',
    box: [
      ix - 150 * map.unitsPerNm,
      iy - 150 * map.unitsPerNm,
      300 * map.unitsPerNm,
      300 * map.unitsPerNm,
    ],
  },
} as const
type View = keyof typeof views

const path = (line: number[][]) => 'M' + line.map((p) => p.join(',')).join('L')
const yearMin = 1920
const yearMax = 2026
const nmMax = 150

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
          <i className="keyTrack" /> Selected track <i className="keyOther" /> Other storms{' '}
          <i className="keyRing" /> 50 and 100 nm
        </span>
      </div>
      <div className="trackLayout">
        <figure className="trackMap">
          <svg
            viewBox={`${bx} ${by} ${bw} ${bh}`}
            role="img"
            aria-label={`Map of storm tracks near Tampa Bay. Selected: ${storm.label}${storm.closestNm != null ? `, closest approach ${storm.closestNm} nautical miles ${storm.side} of the island` : ''}.`}
            preserveAspectRatio="xMidYMid meet"
          >
            <rect x={bx} y={by} width={bw} height={bh} className="sea" />
            <path d={map.land} className="land" />
            <path d={map.lakes} className="lake" />
            {[50, 100].map((nm) => (
              <circle key={nm} cx={ix} cy={iy} r={nm * map.unitsPerNm} className="ring" />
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
              <strong>{hover.wind != null ? hover.wind + ' kt' : 'No wind estimate'}</strong>
              <span>{status[hover.status] ?? hover.status}</span>
              <span>{easternTime(hover.time)}</span>
              {hover.nm != null && <span>{hover.nm} nm from the island</span>}
            </div>
          )}
          <figcaption>
            Six-hourly best-track positions within 300 nm (larger dots at hurricane strength). Land:{' '}
            {map.basemap.replace(/ \(.*\)/, '')}. <LayerTag layer="estimate" />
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
          <dl className="facts">
            <div>
              <dt>Closest approach</dt>
              <dd>
                {storm.closestNm != null
                  ? `${storm.closestNm} nm (${storm.closestMi} mi) ${storm.side} of the island`
                  : 'No best track: not a tropical cyclone'}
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
                <dt>Wind then</dt>
                <dd>{storm.windKt} kt maximum sustained</dd>
              </div>
            )}
            <div>
              <dt>Tampa Bay water</dt>
              <dd>{storm.waterLevels}</dd>
            </div>
            <div>
              <dt>On the island</dt>
              <dd>
                {storm.effects}{' '}
                <span className={'evidence ' + storm.evidence}>
                  {evidenceLabel[storm.evidence]}
                </span>
              </dd>
            </div>
          </dl>
          <p className="cite">
            <span>Sources</span>
            {storm.sources.map((id) => (
              <a key={id} href={'#' + id}>
                {shortSource(id)}
              </a>
            ))}
          </p>
        </section>
      </div>

      <Strip selected={selected} select={select} />

      <StormAccounts storm={storm} data={accounts} />

      <details className="tableView">
        <summary>All {storms.length} storms as a table</summary>
        <div className="tableScroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Storm</th>
                <th scope="col">Closest</th>
                <th scope="col">Side</th>
                <th scope="col">Wind (kt)</th>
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
                  <td>{s.closestNm != null ? s.closestNm + ' nm' : 'No track'}</td>
                  <td>{s.side ?? ''}</td>
                  <td>{s.windKt ?? ''}</td>
                  <td>{evidenceLabel[s.evidence]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

/** Every storm on one strip: year across, distance from the island down. */
function Strip({ selected, select }: { selected: string; select: (id: string) => void }) {
  const x = (year: number) => ((year - yearMin) / (yearMax - yearMin)) * 100
  // The island along the top, 0 to 150 nm below it, and a last row for a storm with no track.
  const y = (s: Storm) =>
    s.closestNm == null ? 93 : 8 + (Math.min(s.closestNm, nmMax) / nmMax) * 74
  return (
    <figure className="strip">
      <figcaption id="stripCaption">
        How close each storm came, in nautical miles, 1921 to 2024. Filled dots have a documented
        effect on the island.
      </figcaption>
      <div className="stripPlot" role="group" aria-labelledby="stripCaption">
        <div className="stripIsland">
          <span>Island</span>
        </div>
        {[50, 100, 150].map((nm) => (
          <div key={nm} className="stripGrid" style={{ top: 8 + (nm / nmMax) * 74 + '%' }}>
            <span>{nm}</span>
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
            aria-label={`${s.label}${s.closestNm != null ? `, ${s.closestNm} nautical miles` : ', no best track'}`}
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
