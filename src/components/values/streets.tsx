'use client'
import { useState } from 'react'
import { ArrowDown, ArrowUp, MapPin } from 'lucide-react'
import { type Spotlight, type StreetRow, money } from '@/content/property-values'
import { useValues } from './provider'

type Key = 'median' | 'ppsf' | 'landShare' | 'waterfront' | 'homes' | 'street'
const columns: { key: Key; label: string; short: string }[] = [
  { key: 'homes', label: 'Homes', short: 'Homes' },
  { key: 'median', label: 'Median value', short: 'Median' },
  { key: 'ppsf', label: '$/sq ft', short: '$/sq ft' },
  { key: 'landShare', label: 'Land share', short: 'Land' },
  { key: 'waterfront', label: 'Waterfront', short: 'Water' },
]

/** Streets with five or more single-family homes, sortable; a street lights up on the map. */
export function StreetLeaderboard({ streets }: { streets: StreetRow[] }) {
  const { showStreet, street: picked } = useValues()
  const [sort, setSort] = useState<{ key: Key; desc: boolean }>({ key: 'median', desc: true })
  const [all, setAll] = useState(false)
  const sorted = streets.slice().sort((a, b) => {
    const d = sort.key === 'street' ? a.street.localeCompare(b.street) : a[sort.key] - b[sort.key]
    return sort.desc ? -d : d
  })
  const rows = all ? sorted : sorted.slice(0, 10)
  const by = (key: Key) => setSort((s) => ({ key, desc: s.key === key ? !s.desc : key !== 'street' }))
  const aria = (key: Key) => (sort.key === key ? (sort.desc ? 'descending' : 'ascending') : undefined)
  const Arrow = sort.desc ? ArrowDown : ArrowUp
  return (
    <div className="leaderboard">
      <div className="vScroll">
        <table>
          <caption className="vSr">
            Streets with five or more single-family homes, sorted by {columns.find((c) => c.key === sort.key)?.label ?? 'street'}
          </caption>
          <thead>
            <tr>
              <th scope="col" aria-sort={aria('street')}>
                <button onClick={() => by('street')}>
                  Street {sort.key === 'street' && <Arrow size={13} aria-hidden="true" />}
                </button>
              </th>
              {columns.map((c) => (
                <th key={c.key} scope="col" aria-sort={aria(c.key)} className={'num' + (c.key === 'homes' ? ' colHomes' : '')}>
                  {/* Named by the heading that is shown: the long one, or on a phone the short one. A fixed aria-label
                      named the long one at every width, and "Water" is not a word of "Sort by waterfront". */}
                  <button onClick={() => by(c.key)}>
                    <span className="vSr">Sort by </span>
                    <span className="long">{c.label}</span>
                    <span className="short">{c.short}</span>
                    {sort.key === c.key && <Arrow size={13} aria-hidden="true" />}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((s, i) => (
              <tr key={s.street} className={picked === s.street ? 'isPicked' : ''}>
                <th scope="row">
                  <span className="streetCell">
                    <span className="rank">{i + 1}</span>
                    <button className="vStreetLink" onClick={() => showStreet(s.street)} aria-label={`Show ${s.street} on the map`}>
                      {s.street}
                      <MapPin size={14} aria-hidden="true" />
                    </button>
                  </span>
                </th>
                <td className="num colHomes">{s.homes}</td>
                <td className="num strong">
                  <span className="cellBar" style={{ width: (s.median / streets.reduce((m, x) => Math.max(m, x.median), 0)) * 100 + '%' }} aria-hidden="true" />
                  {money(s.median)}
                </td>
                <td className="num">${Math.round(s.ppsf)}</td>
                <td className="num">{Math.round(s.landShare)}%</td>
                <td className="num">{Math.round(s.waterfront)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {streets.length > 10 && (
        <button className="textButton" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? 'Show the top 10' : `Show all ${streets.length} streets`}
        </button>
      )}
    </div>
  )
}

export function SpotlightChips({ items }: { items: Spotlight[] }) {
  const { open } = useValues()
  return (
    <ul className="spotlights" aria-label="Four addresses, first and latest sale">
      {items.map((s) => (
        <li key={s.folio}>
          <button onClick={() => open(s.folio, { reveal: true })}>
            <strong>{s.address}</strong>
            <span>
              {money(s.first.amount)} <small>{s.first.date.slice(0, 4)}</small>
              {' → '}
              {money(s.last.amount)} <small>{s.last.date.slice(0, 4)}</small>
            </span>
            <em>{s.count} sales</em>
          </button>
        </li>
      ))}
    </ul>
  )
}
