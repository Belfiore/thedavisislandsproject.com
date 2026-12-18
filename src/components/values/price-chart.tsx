'use client'
// Ninety years of island prices: the median qualified single-family sale each year, its median
// price per square foot, or the number of qualified sales, in 2026 dollars (BLS CPI-U) or as
// recorded. Years with fewer than ten single-family sales are drawn as open dots, off the line.
import { useEffect, useRef, useState } from 'react'
import { type AnnualRow, money, count } from '@/content/property-values'

type Metric = 'price' | 'ppsf' | 'volume'
const MIN_N = 10
const FROM = 1924
const TO = 2026
const events = [
  { at: 1924.76, label: '1924 opening sale', kind: 'line' as const },
  { at: 2007, to: 2011.9, label: '2008 crash', kind: 'band' as const },
  { at: 2020, to: 2024.6, label: '2020–24 boom', kind: 'band' as const },
  { at: 2024.74, label: 'Helene', kind: 'line' as const },
]

function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

const nice = (max: number) => {
  const p = 10 ** Math.floor(Math.log10(max))
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= max) return m * p
  return 10 * p
}

export function PriceChart({ annual, anchor }: { annual: AnnualRow[]; anchor: { nominal: number; real: number; lots: number } }) {
  const [metric, setMetric] = useState<Metric>('price')
  const [real, setReal] = useState(true)
  const [focus, setFocus] = useState<number | null>(null)
  const [box, width] = useWidth()
  const w = Math.max(width, 300)
  const narrow = w < 640
  const h = narrow ? 300 : 380
  const m = { t: 34, r: narrow ? 12 : 24, b: 30, l: narrow ? 46 : 62 }

  const value = (r: AnnualRow): number | null =>
    metric === 'volume' ? r.sales : metric === 'price' ? (real ? r.medianReal : r.median) : real ? r.ppsfReal : r.ppsf
  const n = (r: AnnualRow) => (metric === 'ppsf' ? r.ppsfN : metric === 'price' ? r.sfSales : r.sales)
  const rows = annual.filter((r) => value(r) != null && n(r) > 0)
  const lotAvg = (real ? anchor.real : anchor.nominal) / anchor.lots
  const top = nice(Math.max(...rows.map((r) => value(r)!), metric === 'price' ? lotAvg : 0) * 1.05)
  const x = (yr: number) => m.l + ((yr - FROM) / (TO + 1 - FROM)) * (w - m.l - m.r)
  const y = (v: number) => h - m.b - (v / top) * (h - m.t - m.b)
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * top)
  const fmt = (v: number) => (metric === 'volume' ? count(v) : metric === 'ppsf' ? '$' + Math.round(v) : money(v))

  // The line runs only through consecutive years with a fair sample.
  const segments: AnnualRow[][] = []
  for (const r of rows) {
    if (metric === 'volume' || n(r) < MIN_N) continue
    const last = segments.at(-1)
    if (last && r.year - last.at(-1)!.year === 1) last.push(r)
    else segments.push([r])
  }
  const f = focus != null ? rows.find((r) => r.year === focus) : null
  const years = rows.map((r) => r.year)
  const step = (dir: number) => {
    const i = focus == null ? (dir > 0 ? -1 : years.length) : years.indexOf(focus)
    const next = years[Math.max(0, Math.min(years.length - 1, i + dir))]
    setFocus(next)
  }
  const bar = Math.max(1.5, (w - m.l - m.r) / (TO + 1 - FROM) - 1.5)
  const caption =
    metric === 'price'
      ? 'Median qualified single-family sale price'
      : metric === 'ppsf'
        ? 'Median single-family sale price per square foot of heated area'
        : 'Qualified arm’s-length sales, all property types'
  const fair = rows.filter((r) => metric === 'volume' || n(r) >= MIN_N)
  const peak = fair.reduce((a, b) => (value(b)! > value(a)! ? b : a), fair[0])
  const summary = fair.length
    ? `${caption}: ${fmt(value(fair[0])!)} in ${fair[0].year}, a high of ${fmt(value(peak)!)} in ${peak.year}, and ${fmt(value(fair.at(-1)!)!)} in ${fair.at(-1)!.year}.`
    : ''

  return (
    <figure className="priceChart">
      <div className="vControls">
        <div className="segmented" role="group" aria-label="Measure">
          {(
            [
              ['price', 'Price'],
              ['ppsf', '$/sq ft'],
              ['volume', 'Sales volume'],
            ] as const
          ).map(([id, label]) => (
            <button key={id} aria-pressed={metric === id} onClick={() => setMetric(id)}>
              {label}
            </button>
          ))}
        </div>
        <div className="segmented" role="group" aria-label="Dollars">
          <button aria-pressed={real} disabled={metric === 'volume'} onClick={() => setReal(true)}>
            2026 $
          </button>
          <button aria-pressed={!real} disabled={metric === 'volume'} onClick={() => setReal(false)}>
            Nominal $
          </button>
        </div>
      </div>
      <figcaption id="priceCaption">
        {caption}
        {metric !== 'volume' && (real ? ', in 2026 dollars (BLS CPI-U)' : ', in dollars of the day')}
      </figcaption>
      <div className="vChartBox" ref={box}>
        {width > 0 && (
          <svg
            width={w}
            height={h}
            role="img"
            tabIndex={0}
            aria-labelledby="priceCaption"
            aria-describedby="priceSummary"
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') (e.preventDefault(), step(1))
              if (e.key === 'ArrowLeft') (e.preventDefault(), step(-1))
              if (e.key === 'Escape') setFocus(null)
            }}
            onBlur={() => setFocus(null)}
            onPointerLeave={() => setFocus(null)}
            onPointerMove={(e) => {
              const r = (e.currentTarget as SVGElement).getBoundingClientRect()
              const yr = FROM + ((e.clientX - r.left - m.l) / (w - m.l - m.r)) * (TO + 1 - FROM)
              let best: number | null = null
              for (const v of years) if (best == null || Math.abs(v + 0.5 - yr) < Math.abs(best + 0.5 - yr)) best = v
              setFocus(best != null && Math.abs(best + 0.5 - yr) < 3 ? best : null)
            }}
          >
            {events.map((ev) =>
              ev.kind === 'band' ? (
                <g key={ev.label} className="event">
                  <rect x={x(ev.at)} width={x(ev.to!) - x(ev.at)} y={m.t} height={h - m.t - m.b} className="eventBand" />
                  {!narrow && (
                    <text x={x(ev.at) + 3} y={m.t - 8} className="eventLabel">
                      {ev.label}
                    </text>
                  )}
                </g>
              ) : (
                <g key={ev.label} className="event">
                  <line x1={x(ev.at)} x2={x(ev.at)} y1={m.t - 4} y2={h - m.b} className="eventLine" />
                  <text
                    x={ev.label === 'Helene' ? x(ev.at) + 4 : x(ev.at) + 4}
                    y={ev.label === 'Helene' ? m.t + 10 : m.t - 8}
                    className="eventLabel"
                  >
                    {ev.label === 'Helene' ? 'Helene' : narrow ? '1924 sale' : ev.label}
                  </text>
                </g>
              ),
            )}
            {ticks.map((v) => (
              <g key={v} className="vGrid">
                <line x1={m.l} x2={w - m.r} y1={y(v)} y2={y(v)} />
                <text x={m.l - 8} y={y(v) + 4} textAnchor="end">
                  {v === 0 ? (metric === 'volume' ? '0' : '$0') : fmt(v)}
                </text>
              </g>
            ))}
            {[1930, 1950, 1970, 1990, 2010, 2026].map((yr) => (
              <text key={yr} x={x(yr + 0.5)} y={h - m.b + 19} textAnchor="middle" className="vAxis">
                {yr}
              </text>
            ))}
            {rows[0] && rows[0].year >= 1936 && (
              <text x={x(1937)} y={y(top * 0.5)} className="gapNote">
                {narrow ? 'Few deeds on file' : 'Few deeds before 1950 are in the county’s digital file'}
              </text>
            )}
            {metric === 'volume'
              ? rows.map((r) => (
                  <rect
                    key={r.year}
                    x={x(r.year) + 0.75}
                    width={bar}
                    y={y(r.sales)}
                    height={Math.max(0, y(0) - y(r.sales))}
                    rx={Math.min(2, bar / 2)}
                    className={'volumeBar' + (focus === r.year ? ' isOn' : '')}
                  />
                ))
              : segments.map((s) => (
                  <path
                    key={s[0].year}
                    className="priceLine"
                    d={s.map((r, i) => (i ? 'L' : 'M') + x(r.year + 0.5).toFixed(1) + ',' + y(value(r)!).toFixed(1)).join('')}
                  />
                ))}
            {metric !== 'volume' &&
              rows
                .filter((r) => n(r) < MIN_N)
                .map((r) => <circle key={r.year} cx={x(r.year + 0.5)} cy={y(value(r)!)} r={3.2} className="thinDot" />)}
            {metric === 'price' && (
              <g className="anchorMark">
                <path d={`M${x(1924.76)},${y(lotAvg) - 6}l6,6l-6,6l-6,-6z`} />
                <text x={x(1924.76) + 10} y={y(lotAvg) - 6}>
                  {money(lotAvg)}
                </text>
              </g>
            )}
            {f && (
              <g className="focus">
                <line x1={x(f.year + 0.5)} x2={x(f.year + 0.5)} y1={m.t} y2={h - m.b} />
                {metric !== 'volume' && <circle cx={x(f.year + 0.5)} cy={y(value(f)!)} r={5} />}
              </g>
            )}
          </svg>
        )}
        {f && (
          <div
            className="vTip"
            style={{
              // Beside the crosshair, on the side with more room, clear of the line.
              left: x(f.year + 0.5) > w / 2 ? x(f.year + 0.5) - 192 : x(f.year + 0.5) + 12,
              top: m.t + 4,
            }}
          >
            <strong>{f.year}</strong>
            <span>{fmt(value(f)!)}</span>
            <small>
              {metric === 'volume'
                ? `${count(f.sfSales)} single-family`
                : `${count(n(f))} single-family sale${n(f) === 1 ? '' : 's'}${n(f) < MIN_N ? ' · thin sample' : ''}`}
            </small>
          </div>
        )}
      </div>
      <ul className="chartKey">
        {metric !== 'volume' && (
          <>
            <li>
              <i className="keyLine" /> Median, years with {MIN_N}+ sales
            </li>
            <li>
              <i className="keyDot" /> Fewer than {MIN_N} sales
            </li>
          </>
        )}
        {narrow && (
          <li>
            <i className="keyBand" /> 2007–11 crash, 2020–24 boom
          </li>
        )}
        {metric === 'price' && (
          <li>
            <i className="keyDiamond" /> 1924: opening-day average per lot, unbuilt ({money(anchor.nominal)} for {anchor.lots} lots)
          </li>
        )}
      </ul>
      <p id="priceSummary" className="vSr">
        {summary}{' '}
        Use the left and right arrow keys to read each year.
      </p>
      <details className="vTable">
        <summary>Show the numbers</summary>
        <div className="vScroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Year</th>
                <th scope="col">Qualified sales</th>
                <th scope="col">Single-family</th>
                <th scope="col">Median single-family</th>
                <th scope="col">In 2026 $</th>
                <th scope="col">Median $/sq ft</th>
              </tr>
            </thead>
            <tbody>
              {annual
                .slice()
                .reverse()
                .map((r) => (
                  <tr key={r.year}>
                    <th scope="row">{r.year}</th>
                    <td>{r.sales}</td>
                    <td>{r.sfSales}</td>
                    <td>{money(r.median, { exact: true })}</td>
                    <td>{money(r.medianReal, { exact: true })}</td>
                    <td>{r.ppsf != null && r.ppsfN >= MIN_N ? '$' + Math.round(r.ppsf) : '—'}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  )
}
