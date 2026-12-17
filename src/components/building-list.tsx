import { useEffect, useRef } from 'react'
import { ChevronRight, Search, X } from 'lucide-react'
import {
  alongStreet,
  findBuildings,
  occupantLine,
  photographsOf,
  present,
  tally,
  titleName,
  titleOf,
} from '@/content/village'
import { cardPhoto, otherNames, streetOf } from '@/content/village-media'
import { BuildingPicture, PhotoCredit } from './building-card'
import { CardPicture, MediaCredit, StreetButton } from './village-media'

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
  // Today a card shows its main photograph; an earlier year only a photograph taken by then.
  const today = year === present
  const credited = today ? [] : found.flatMap(({ building }) => photographsOf(building.id, year).slice(0, 1))
  const credits = today ? found.flatMap(({ building }) => cardPhoto(building.id) ?? []) : []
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
          const photo = today ? cardPhoto(site.id) : undefined
          const street = today && !photo ? streetOf(site.id) : undefined
          return (
            <li key={site.id} className={street ? 'withStreet' : undefined}>
              <button
                className={hovered?.id === site.id ? 'buildingRow pointed' : 'buildingRow'}
                data-building={site.id}
                onMouseEnter={() => onHover(site.id)}
                onFocus={() => onHover(site.id)}
                onBlur={() => onHover()}
                onClick={() => open(site.id)}
              >
                {today ? (
                  <CardPicture picture={photo} name={titleName(site)} address={site.address} />
                ) : (
                  <BuildingPicture site={site} photo={photographsOf(site.id, year)[0]} />
                )}
                <span className="rowText">
                  <strong>{titleOf(site)}</strong>
                  {otherNames(site.id).length > 0 && <small className="otherNames">{otherNames(site.id).join(' · ')}</small>}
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
              {/* A button may not sit inside the row's button, so it lies over the picture beside it. */}
              {street && <StreetButton sv={street} title={titleOf(site)} className="onPicture" />}
            </li>
          )
        })}
      </ul>
      {!found.length && (
        <p className="summary">
          No building matches. Try a shop name, a street number or a trade such as “bank”.
        </p>
      )}
      {credited.length + credits.length > 0 && (
        <details className="listCredits">
          <summary>Photograph credits</summary>
          {credited.map((photo) => (
            <PhotoCredit key={photo.id} photo={photo} />
          ))}
          {credits.map((photo) => (
            <span key={photo.asset_id} data-asset-id={photo.asset_id}>
              <MediaCredit credit={photo.credit} href={photo.href} licence={photo.licence} />
            </span>
          ))}
        </details>
      )}
      {year !== present && (
        <p className="listNote">Photographs are dated and none is later than {year}.</p>
      )}
    </section>
  )
}
