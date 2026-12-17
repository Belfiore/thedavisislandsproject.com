import { useEffect, useRef } from 'react'
import { ChevronRight, Search, X } from 'lucide-react'
import {
  alongStreet,
  findBuildings,
  occupantLine,
  photographsOf,
  present,
  tally,
} from '@/content/village'
import { BuildingPicture, PhotoCredit } from './building-card'

/** Every Village building in street order, with a filter over all its businesses, past and present. */
export function BuildingList({
  year,
  query,
  onQuery,
  hovered,
  onHover,
  open,
}: {
  year: number
  query: string
  onQuery: (text: string) => void
  /** The building under the pointer, and whether the pointer is on the map. */
  hovered?: { id: string; map: boolean }
  onHover: (id?: string) => void
  open: (id: string) => void
}) {
  const list = useRef<HTMLUListElement>(null)
  const found = findBuildings(query)
  const credited = found.flatMap(({ building }) => photographsOf(building.id, year).slice(0, 1))
  useEffect(() => {
    // A building pointed at on the map is brought into view in the list, without moving the page.
    const row = hovered?.map && list.current?.querySelector('[data-building="' + hovered.id + '"]')
    const box = list.current?.closest('.legend')
    if (!row || !box || box.scrollHeight <= box.clientHeight) return
    const a = row.getBoundingClientRect(),
      b = box.getBoundingClientRect()
    if (a.top < b.top) box.scrollTop += a.top - b.top - 12
    else if (a.bottom > b.bottom) box.scrollTop += a.bottom - b.bottom + 12
  }, [hovered])
  return (
    <section className="buildingList" aria-label="Village buildings">
      <label className="buildingSearch">
        <Search size={17} />
        <input
          type="search"
          aria-label="Filter buildings by business, address or category"
          placeholder="Business, address or category"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
        />
        {query && (
          <button aria-label="Clear the filter" onClick={() => onQuery('')}>
            <X size={17} />
          </button>
        )}
      </label>
      <p className="listCount" role="status">
        {query
          ? `${found.length} of ${alongStreet.length} buildings`
          : `${found.length} buildings, north to south`}
      </p>
      <ul ref={list} onMouseLeave={() => onHover()}>
        {found.map(({ building: site, matches }) => {
          const { label, names } = occupantLine(site.id, year)
          return (
            <li key={site.id}>
              <button
                className={hovered?.id === site.id ? 'buildingRow pointed' : 'buildingRow'}
                data-building={site.id}
                onMouseEnter={() => onHover(site.id)}
                onFocus={() => onHover(site.id)}
                onBlur={() => onHover()}
                onClick={() => open(site.id)}
              >
                <BuildingPicture site={site} photo={photographsOf(site.id, year)[0]} />
                <span className="rowText">
                  <strong>{site.address}</strong>
                  <span className="rowNow">
                    {label} {names.length > 0 && <b>{names.join(', ')}</b>}
                  </span>
                  <small>{tally(site.id).text}</small>
                  {query && matches.length > 0 && (
                    <small className="rowMatch">Matches {matches.join(', ')}</small>
                  )}
                </span>
                <ChevronRight size={17} />
              </button>
            </li>
          )
        })}
      </ul>
      {!found.length && (
        <p className="summary">
          No building matches. Try a shop name, a street number or a trade such as “bank”.
        </p>
      )}
      {credited.length > 0 && (
        <details className="listCredits">
          <summary>Photograph credits</summary>
          {credited.map((photo) => (
            <PhotoCredit key={photo.id} photo={photo} />
          ))}
        </details>
      )}
      {year !== present && (
        <p className="listNote">Photographs are dated and none is later than {year}.</p>
      )}
    </section>
  )
}
