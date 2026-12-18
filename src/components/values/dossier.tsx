'use client'
// One parcel's financial record: a side drawer on a wide screen, a bottom sheet on a phone.
// Three things always show (the 2026 value with its land and building split, the qualified sales,
// three nearby recent sales); assessment, size and storm figures sit behind one disclosure.
import { useEffect, useMemo, useRef, useState } from 'react'
import { X, ChevronRight } from 'lucide-react'
import {
  type Parcel,
  type Sale,
  deedLabel,
  eraLabel,
  money,
  perSqft,
  saleDate,
  toSale,
} from '@/content/property-values'
import { useValues } from './provider'

const years = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return y + (m - 1) / 12 + (d - 1) / 365
}

function SplitBar({ p }: { p: Parcel }) {
  const total = p.land + p.building + p.extra
  if (total <= 0) return null
  const parts = [
    { key: 'land', label: 'Land', v: p.land },
    { key: 'building', label: 'Building', v: p.building },
    { key: 'extra', label: 'Other improvements', v: p.extra },
  ].filter((x) => x.v > 0)
  return (
    <div className="splitBar">
      <div className="splitTrack" role="img" aria-label={parts.map((x) => `${x.label} ${money(x.v)}, ${Math.round((x.v / total) * 100)}%`).join('; ')}>
        {parts.map((x) => (
          <span key={x.key} className={x.key} style={{ flexGrow: x.v / total }} />
        ))}
      </div>
      <ul className="splitKey">
        {parts.map((x) => (
          <li key={x.key}>
            <i className={x.key} aria-hidden="true" />
            {x.label} <strong>{money(x.v)}</strong> <span>{Math.round((x.v / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Qualified sales over time, in 2026 dollars and as recorded. */
function Sparkline({ sales }: { sales: Sale[] }) {
  if (!sales.length) return null
  const w = 360
  const h = 74
  const m = { l: 4, r: 58, t: 8, b: 16 }
  const xs = sales.map((s) => years(s.date))
  const x0 = Math.min(...xs)
  const x1 = Math.max(...xs, x0 + 1)
  const yMax = Math.max(...sales.map((s) => s.real))
  const x = (v: number) => m.l + ((v - x0) / (x1 - x0)) * (w - m.l - m.r)
  const y = (v: number) => h - m.b - (v / yMax) * (h - m.t - m.b)
  const line = (key: 'real' | 'amount') => sales.map((s, i) => (i ? 'L' : 'M') + x(xs[i]).toFixed(1) + ',' + y(s[key]).toFixed(1)).join('')
  const last = sales.at(-1)!
  const apart = Math.abs(y(last.real) - y(last.amount)) > 12
  return (
    <svg className="sparkline" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Qualified sales from ${saleDate(sales[0].date, sales[0].precision)} to ${saleDate(last.date, last.precision)}, highest ${money(yMax)} in 2026 dollars`}>
      <line x1={m.l} x2={w - m.r} y1={h - m.b} y2={h - m.b} className="base" />
      {sales.length > 1 && <path d={line('amount')} className="nominal" />}
      {sales.length > 1 && <path d={line('real')} className="real" />}
      {sales.map((s, i) => (
        <g key={i}>
          <circle cx={x(xs[i])} cy={y(s.amount)} r={2.5} className="nominalDot" />
          <circle cx={x(xs[i])} cy={y(s.real)} r={3.2} className="realDot" />
        </g>
      ))}
      <text x={w - m.r + 6} y={y(last.real) + 4} className="label">
        2026 $
      </text>
      {apart && (
        <text x={w - m.r + 6} y={y(last.amount) + 4} className="label muted">
          Nominal
        </text>
      )}
      <text x={m.l} y={h - 2} className="vAxis">
        {Math.floor(x0)}
      </text>
      <text x={w - m.r} y={h - 2} className="vAxis" textAnchor="end">
        {Math.floor(x1)}
      </text>
    </svg>
  )
}

function SalesHistory({ p }: { p: Parcel }) {
  const { sales } = useValues()
  const [all, setAll] = useState(false)
  const rows = useMemo(() => (sales ? (sales[p.folio] ?? []).map(toSale) : null), [sales, p.folio])
  useEffect(() => setAll(false), [p.folio])
  if (!rows) return <p className="dossierMuted">Loading the sales record…</p>
  const qualified = rows.filter((s) => s.qualified)
  const other = rows.length - qualified.length
  const shown = (all ? rows : qualified).slice().reverse()
  return (
    <>
      {qualified.length ? (
        <Sparkline sales={qualified} />
      ) : (
        <p className="dossierMuted">No qualified arm’s-length sale is recorded for this parcel since 1936.</p>
      )}
      {shown.length > 0 && (
        <table className="salesTable">
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Price</th>
              <th scope="col">In 2026 $</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((s, i) => (
              <tr key={i} className={s.qualified ? '' : 'transfer'}>
                <td>
                  {saleDate(s.date, s.precision)}
                  {!s.qualified && <small>{deedLabel(s.deed)} · not a market sale</small>}
                  {s.qualified && s.vacant && <small>Sold as a vacant lot</small>}
                </td>
                <td>{money(s.amount, { exact: s.amount < 1e6 })}</td>
                <td>{s.qualified ? money(s.real) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {other > 0 && (
        <button className="textButton" aria-pressed={all} onClick={() => setAll(!all)}>
          {all ? 'Hide non-sale transfers' : `Show non-sale transfers (${other})`}
        </button>
      )}
    </>
  )
}

function Comps({ p }: { p: Parcel }) {
  const { byFolio, open } = useValues()
  if (!p.comps.length)
    return <p className="dossierMuted">Nearby sales are compared for homes, condos and lots only.</p>
  return (
    <ol className="compList">
      {p.comps.map(([folio, date, amount, metres]) => {
        const c = byFolio.get(folio)
        return (
          <li key={folio}>
            <button onClick={() => open(folio)}>
              <span className="compAddress">{c?.address ?? 'Lot without a street number'}</span>
              <span className="compMeta">
                {saleDate(date)} · {metres < 1000 ? Math.round(metres / 10) * 10 + ' m away' : (metres / 1000).toFixed(1) + ' km away'}
                {c && c.waterfront !== p.waterfront ? (c.waterfront ? ' · waterfront' : ' · interior') : ''}
              </span>
              <strong>{money(amount)}</strong>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </li>
        )
      })}
    </ol>
  )
}

function Details({ p, medianPpsf }: { p: Parcel; medianPpsf: number }) {
  const lotSqft = p.acres ? Math.round(p.acres * 43560) : null
  return (
    <details className="dossierDetails">
      <summary>Tax &amp; storm details</summary>
      <dl>
        <dt>Assessed value</dt>
        <dd>
          {money(p.assessed, { exact: true })}
          {p.assessed < p.value && (
            <small>
              {Math.round((1 - p.assessed / p.value) * 100)}% under market value. Florida’s Save Our Homes cap holds a homestead’s
              assessment to 3% a year (10% for other property) until it sells.
            </small>
          )}
        </dd>
        <dt>Taxable value</dt>
        <dd>
          {money(p.taxable, { exact: true })}
          {p.taxable < p.assessed && <small>After exemptions, such as the homestead exemption.</small>}
        </dd>
        <dt>Heated area</dt>
        <dd>{p.sqft ? p.sqft.toLocaleString('en-US') + ' sq ft' : 'None on the roll'}</dd>
        {(p.beds || p.baths) && (
          <>
            <dt>Bedrooms, bathrooms</dt>
            <dd>
              {p.beds ?? '—'} bed · {p.baths ?? '—'} bath
            </dd>
          </>
        )}
        <dt>Lot</dt>
        <dd>{p.acres ? `${p.acres} acres (${lotSqft!.toLocaleString('en-US')} sq ft)` : 'Not recorded'}</dd>
        <dt>Year built</dt>
        <dd>
          {p.built ?? 'No building or not recorded'}
          {p.built && <small>{eraLabel(p.era)}. The county’s “actual year built”, which a major rebuild can reset.</small>}
        </dd>
        <dt>Waterfront</dt>
        <dd>
          {p.waterfront ? 'On the bay or a canal' : 'Interior'}
          {p.shoreM != null && <small>{p.shoreM <= 12 ? 'Within 12 m of the shoreline' : `${Math.round(p.shoreM)} m from the shoreline`}. Estimate from mapped outlines.</small>}
        </dd>
        <dt>Helene flood depth</dt>
        <dd>
          {p.depthFt != null ? (p.depthFt > 0 ? `${p.depthFt.toFixed(1)} ft` : 'Dry') : 'Not modeled'}
          <small>
            Modeled: the East Bay gauge’s 8.05 ft peak over the lot’s median ground
            {p.groundFt != null ? ` (${p.groundFt.toFixed(1)} ft, NAVD88)` : ''}. Not a surveyed high-water mark.
          </small>
        </dd>
        <dt>Demolition permit</dt>
        <dd>
          {p.demolition != null ? (p.demolition ? 'Issued ' + saleDate(p.demolition) : 'Issued after Helene') : 'None since Helene'}
          {p.demolition != null && <small>A permit’s issue date, not the date the house came down.</small>}
        </dd>
        {p.ppsf != null && (
          <>
            <dt>Value per sq ft</dt>
            <dd>
              {perSqft(p.ppsf)}
              <small>Island single-family median {perSqft(medianPpsf)}.</small>
            </dd>
          </>
        )}
        <dt>County folio</dt>
        <dd>{p.folio}</dd>
      </dl>
    </details>
  )
}

export function Dossier({ medianPpsf, salesTo }: { medianPpsf: number; salesTo: string }) {
  const { selected: p, close } = useValues()
  const heading = useRef<HTMLHeadingElement>(null)
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!p) return
    panel.current?.scrollTo({ top: 0 })
    heading.current?.focus({ preventScroll: true })
  }, [p?.folio])
  useEffect(() => {
    if (!p) return
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [p, close])
  if (!p) return null
  const diff = p.ppsf ? (p.ppsf / medianPpsf - 1) * 100 : null
  return (
    <aside className="dossier" ref={panel} aria-labelledby="dossierTitle">
      <div className="dossierHandle" aria-hidden="true" />
      <header className="dvHead">
        <p className="eyebrow">
          {p.use}
          {p.family !== 'other' && (p.waterfront ? ' · Waterfront' : ' · Interior')}
        </p>
        <h2 id="dossierTitle" ref={heading} tabIndex={-1}>
          {p.address ?? 'Lot without a street number'}
        </h2>
        <button className="dossierClose" onClick={close} aria-label="Close the property record">
          <X size={20} />
        </button>
      </header>

      <section className="dossierBlock" aria-labelledby="dvValue">
        <h3 id="dvValue" className="dossierLabel">
          2026 market value
        </h3>
        <p className="dossierValue">
          {money(p.value)}
          {p.teardown && <span className="badge teardown">Teardown signal</span>}
        </p>
        <SplitBar p={p} />
        {p.teardown && <p className="dossierNote">Land is {Math.round(p.landShare)}% of the value and the house dates from {p.built}: the pattern of lots bought to rebuild.</p>}
        {diff != null && (
          <p className="dossierCompare">
            <strong>{perSqft(p.ppsf)}</strong> of heated area,{' '}
            {Math.abs(diff) < 2 ? 'level with' : `${Math.round(Math.abs(diff))}% ${diff > 0 ? 'above' : 'below'}`} the island’s single-family median of {perSqft(medianPpsf)}.
          </p>
        )}
      </section>

      <section className="dossierBlock" aria-labelledby="dvSales">
        <h3 id="dvSales" className="dossierLabel">
          Sales history <span>qualified arm’s-length sales</span>
        </h3>
        <SalesHistory p={p} />
      </section>

      <section className="dossierBlock" aria-labelledby="dvComps">
        <h3 id="dvComps" className="dossierLabel">
          Nearby recent sales <span>last 24 months</span>
        </h3>
        <Comps p={p} />
      </section>

      <Details p={p} medianPpsf={medianPpsf} />
      <p className="dossierSource">
        Hillsborough County Property Appraiser: 2026 roll (values as of January 1, 2026) and deeds recorded through {saleDate(salesTo)}. 2026 dollars use the BLS CPI-U.
      </p>
    </aside>
  )
}
