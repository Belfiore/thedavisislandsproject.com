'use client'
import { useState } from 'react'
import { record, ticks, scale, cumulative, monthLabel } from '@/content/storms'
import { useWidth, Tip, stepKeys } from './chart'
import { ScrollRegion } from '@/components/scroll-region'

const { byYear, baseline, postHelene } = record.demolitions
const peakYear = byYear.find((r) => r.year === 2025)!
const lastDay = new Date(postHelene.to + 'T16:00:00Z').toLocaleDateString('en-US', {
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
})
/** The two years the permits do not cover in full. */
const partYear = (year: number) =>
  year === 2005
    ? 'Few permits on file before 2006'
    : year === +postHelene.to.slice(0, 4)
      ? 'Through ' + lastDay
      : ''

/** Lots with a full-demolition permit each year, 2005 to 2026, against the earlier average. */
export function DemolitionsByYear() {
  const [box, width] = useWidth<HTMLDivElement>()
  const [focus, setFocus] = useState<number | null>(null)
  const height = width < 560 ? 260 : 320
  const m = { top: 26, right: 12, bottom: 30, left: 40 }
  const top = Math.max(...byYear.map((r) => r.parcels))
  const yMax = Math.ceil(top / 50) * 50
  const y = scale([0, yMax], [height - m.bottom, m.top])
  const band = (width - m.left - m.right) / byYear.length
  const bar = Math.min(24, band - 2)
  const x = (i: number) => m.left + band * i + (band - bar) / 2
  const r = Math.min(4, bar / 2)
  // A column with a rounded top and a square foot.
  const column = (i: number, v: number) => {
    const [x0, x1, y0, y1] = [x(i), x(i) + bar, y(0), y(v)]
    const rr = Math.min(r, (y0 - y1) / 2)
    return `M${x0},${y0}V${y1 + rr}Q${x0},${y1} ${x0 + rr},${y1}H${x1 - rr}Q${x1},${y1} ${x1},${y1 + rr}V${y0}Z`
  }
  const row = focus == null ? null : byYear[focus]
  return (
    <figure className="rebuild">
      <figcaption id="byYearCaption">Lots with a demolition permit, by year</figcaption>
      <ul className="legend" aria-label="Legend">
        <li>
          <i className="swatch before" /> Before Helene
        </li>
        <li>
          <i className="swatch after" /> 2024 to 2026
        </li>
        <li>
          <i className="keyReference" /> {baseline.from} to {baseline.to} average
        </li>
      </ul>
      <div className="chartBox" ref={box}>
        <svg
          width={width}
          height={height}
          role="img"
          tabIndex={0}
          aria-labelledby="byYearCaption"
          aria-describedby="byYearSummary"
          onPointerLeave={() => setFocus(null)}
          onKeyDown={stepKeys(focus, byYear.length, setFocus)}
          onBlur={() => setFocus(null)}
        >
          {ticks(0, yMax, 3).map((v) => (
            <g key={v} className="grid">
              <line x1={m.left} x2={width - m.right} y1={y(v)} y2={y(v)} />
              <text x={m.left - 8} y={y(v) + 4} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          {byYear.map((d, i) => (
            <g key={d.year} onPointerEnter={() => setFocus(i)}>
              <rect
                x={m.left + band * i}
                y={m.top}
                width={band}
                height={height - m.top - m.bottom}
                className="hit"
              />
              <path
                d={column(i, d.parcels)}
                className={
                  'column' +
                  (d.year >= 2024 ? ' after' : '') +
                  (d.note ? ' partial' : '') +
                  (focus === i ? ' on' : '')
                }
              />
              {(d.year === 2025 || d.year === 2024 || d.year === 2026) && (
                <text x={x(i) + bar / 2} y={y(d.parcels) - 7} textAnchor="middle" className="value">
                  {d.parcels}
                </text>
              )}
              {(width >= 560
                ? d.year % 2 === 1 || d.year === 2026
                : d.year % 5 === 0 || d.year === 2026) &&
                d.year !== 2025 && (
                  <text
                    x={x(i) + bar / 2}
                    y={height - m.bottom + 18}
                    textAnchor="middle"
                    className="axis"
                  >
                    {width >= 560 ? d.year : "'" + String(d.year).slice(2)}
                  </text>
                )}
            </g>
          ))}
          <line
            x1={m.left}
            x2={width - m.right}
            y1={y(baseline.perYear)}
            y2={y(baseline.perYear)}
            className="reference"
          />
          {/* Over the low years 2009 to 2011, clear of the columns. */}
          <text x={x(4)} y={y(baseline.perYear) - 6} className="referenceLabel">
            {width < 560 ? 'Average ' + baseline.perYear : `Average ${baseline.perYear} a year`}
          </text>
        </svg>
        {row && (
          <Tip x={x(focus!) + bar / 2} y={y(row.parcels)} width={width}>
            <strong>
              {row.parcels} {row.parcels === 1 ? 'lot' : 'lots'}
            </strong>
            <span>{row.year}</span>
            {row.stormWording > 0 && <span>{row.stormWording} permits mention the storm</span>}
            {partYear(row.year) && <span className="minor">{partYear(row.year)}</span>}
          </Tip>
        )}
      </div>
      <p className="chartNote" id="byYearSummary">
        2025 had {(peakYear.parcels / baseline.perYear).toFixed(1)} times the {baseline.from} to{' '}
        {baseline.to} average. 2026 runs through {lastDay}.
      </p>
      <details className="tableView">
        <summary>Demolition permits by year as a table</summary>
        <ScrollRegion className="tableScroll" label="Demolition permits by year">
          <table>
            <thead>
              <tr>
                <th scope="col">Year</th>
                <th scope="col">Lots</th>
                <th scope="col">Permit names the whole building</th>
                <th scope="col">Permit mentions the storm</th>
                <th scope="col">Note</th>
              </tr>
            </thead>
            <tbody>
              {byYear.map((r) => (
                <tr key={r.year}>
                  <th scope="row">{r.year}</th>
                  <td>{r.parcels}</td>
                  <td>{r.explicit}</td>
                  <td>{r.stormWording}</td>
                  <td>{partYear(r.year)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      </details>
    </figure>
  )
}

/** Since Helene, month by month: lots with a first demolition permit, and with a new-house permit after it. */
export function RebuildSinceHelene() {
  const [box, width] = useWidth<HTMLDivElement>()
  const [focus, setFocus] = useState<number | null>(null)
  const months = postHelene.byMonth
  const down = cumulative(months.map((m) => m.demolitions))
  const up = cumulative(months.map((m) => m.newConstruction))
  const height = width < 560 ? 250 : 290
  const m = { top: 16, right: width < 560 ? 96 : 150, bottom: 30, left: 40 }
  const x = scale([0, months.length - 1], [m.left, width - m.right])
  const y = scale([0, 200], [height - m.bottom, m.top])
  const line = (values: number[]) =>
    values.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(v).toFixed(1)).join('')
  const end = months.length - 1
  return (
    <figure className="rebuild">
      <figcaption id="sinceCaption">Lots with a permit since Helene, running total</figcaption>
      <div className="chartBox" ref={box}>
        <svg
          width={width}
          height={height}
          role="img"
          tabIndex={0}
          aria-labelledby="sinceCaption"
          aria-describedby="sinceSummary"
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            const i = Math.round(((e.clientX - r.left - m.left) / (width - m.left - m.right)) * end)
            setFocus(Math.max(0, Math.min(end, i)))
          }}
          onPointerLeave={() => setFocus(null)}
          onKeyDown={stepKeys(focus, months.length, setFocus)}
          onBlur={() => setFocus(null)}
        >
          {[0, 50, 100, 150, 200].map((v) => (
            <g key={v} className="grid">
              <line x1={m.left} x2={width - m.right} y1={y(v)} y2={y(v)} />
              <text x={m.left - 8} y={y(v) + 4} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          {months.map(
            (mm, i) =>
              mm.month.endsWith('-01') && (
                <text
                  key={mm.month}
                  x={x(i)}
                  y={height - m.bottom + 18}
                  textAnchor="middle"
                  className="axis"
                >
                  {mm.month.slice(0, 4)}
                </text>
              ),
          )}
          <path d={line(down)} className="seriesDown" />
          <path d={line(up)} className="seriesUp" />
          <circle cx={x(end)} cy={y(down[end])} r={4.5} className="endDown" />
          <circle cx={x(end)} cy={y(up[end])} r={4.5} className="endUp" />
          <text x={x(end) + 10} y={y(down[end]) + 4} className="endLabel">
            {down[end]} demolition
          </text>
          <text x={x(end) + 10} y={y(up[end]) + 4} className="endLabel">
            {up[end]} new house
          </text>
          {focus != null && (
            <line
              x1={x(focus)}
              x2={x(focus)}
              y1={m.top}
              y2={height - m.bottom}
              className="crosshairLine"
            />
          )}
        </svg>
        {focus != null && (
          <Tip x={x(focus)} y={y(down[focus])} width={width}>
            <strong>{monthLabel(months[focus].month)}</strong>
            <span>
              <i className="keyDown" /> {down[focus]} with a demolition permit (
              {months[focus].demolitions} that month)
            </span>
            <span>
              <i className="keyUp" /> {up[focus]} with a new-house permit (
              {months[focus].newConstruction} that month)
            </span>
          </Tip>
        )}
      </div>
      <p className="chartNote" id="sinceSummary">
        In December 2026 the county’s property map showed no building on {postHelene.clearedOnRoll}{' '}
        of the {postHelene.parcels} lots. The other {postHelene.standingOnRoll} still had one.
      </p>
    </figure>
  )
}
