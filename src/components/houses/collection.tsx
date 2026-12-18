'use client'
import { useSearchParams } from 'next/navigation'
import {
  architectOptions,
  decadeOptions,
  documented,
  filterHouses,
  readFilters,
  statusOptions,
  tierOptions,
  type Filters,
} from '@/content/houses'
import { HouseCard } from './parts'

const groups: { key: keyof Filters; label: string; options: { value: string; label: string }[] }[] = [
  { key: 'tier', label: 'Evidence', options: tierOptions },
  { key: 'status', label: 'Today', options: statusOptions },
  { key: 'architect', label: 'Architect', options: architectOptions },
  { key: 'decade', label: 'Built', options: decadeOptions },
]

/** The twenty documented houses, filtered by pills that live in the address (`?tier=&status=`). */
export function Collection() {
  const params = useSearchParams()
  const filters = readFilters((k) => params.get(k))
  const shown = filterHouses(filters)
  const active = Object.values(filters).some(Boolean)
  function set(key: keyof Filters, value: string) {
    const query = new URLSearchParams(location.search)
    if (value && filters[key] !== value) query.set(key, value)
    else query.delete(key)
    const search = query.toString()
    window.history.replaceState(null, '', location.pathname + (search ? '?' + search : '') + '#collection')
  }
  return (
    <>
      <div className="houseFilters" role="group" aria-label="Filter the documented houses">
        {groups.map((g) => (
          <div className="pillGroup" key={g.key} role="group" aria-label={g.label}>
            <span className="pillLabel">{g.label}</span>
            <div className="pills">
              <button aria-pressed={!filters[g.key]} onClick={() => set(g.key, '')}>
                All
              </button>
              {g.options.map((o) => (
                <button key={o.value} aria-pressed={filters[g.key] === o.value} onClick={() => set(g.key, o.value)}>
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="collectionCount" aria-live="polite">
        {shown.length === documented.length
          ? `All ${documented.length} documented houses: D. P. Davis houses first, then by year built`
          : `${shown.length} of ${documented.length} documented houses`}
        {active && (
          <button className="textlink" onClick={() => window.history.replaceState(null, '', location.pathname + '#collection')}>
            Clear filters
          </button>
        )}
      </p>
      {shown.length ? (
        <div className="houseGrid">
          {shown.map((h) => (
            <HouseCard key={h.id} house={h} />
          ))}
        </div>
      ) : (
        <p className="emptyCollection">No documented house matches all of these filters.</p>
      )}
    </>
  )
}

/** Before the address is read (and without script): every documented house, unfiltered. */
export function CollectionFallback() {
  return (
    <>
      <p className="collectionCount">All {documented.length} documented houses: D. P. Davis houses first, then by year built</p>
      <div className="houseGrid">
        {documented.map((h) => (
          <HouseCard key={h.id} house={h} />
        ))}
      </div>
    </>
  )
}
