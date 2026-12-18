import { useEffect, useRef, useState } from 'react'
import { ChevronRight, Search, X } from 'lucide-react'
import {
  alongStreet,
  builtText,
  findBuildings,
  firstOnStreet,
  latest,
  lotAt,
  occupantLine,
  photographsOf,
  present,
  tally,
  tenantsAt,
  titleName,
  titleOf,
  type Building,
} from '@/content/village'
import { cardPhoto, otherNames, streetOf } from '@/content/village-media'
import { BuildingPicture, PhotoCredit } from './building-card'
import { CardPicture, MediaCredit, StreetButton } from './village-media'

/** How long a row takes to come or go. Kept under 200 ms. */
const fade = 180
const order = new Map(alongStreet.map((b, i) => [b.id, i]))

/** "restaurant (Italian)" reads "Restaurant". */
const tradeWord = (category: string) => {
  const word = category.replace(/\s*\(.*\)$/, '')
  return word[0].toUpperCase() + word.slice(1)
}
/** What a lot was used for in the year: the trades on record then, or the latest on record today. */
export function lotUse(id: string, year: number) {
  const businesses =
    year === present ? latest(id).stays.map((s) => s.business) : tenantsAt(id, year).map((t) => t.business)
  const words = [...new Set(businesses.filter((b) => b.category !== 'unknown').map((b) => tradeWord(b.category)))]
  return words.length ? words.slice(0, 2).join(' · ') : 'Use not recorded'
}
/** The business on a row: who was there in the year shown, or who is there now. */
export function rowBusiness(id: string, year: number) {
  if (year === present) return occupantLine(id)
  const tenants = tenantsAt(id, year)
  const definite = tenants.filter((t) => t.presence === 'definite').map((t) => t.business.name)
  if (definite.length) return { label: `In ${year}:`, names: definite }
  const possible = tenants.map((t) => t.business.name)
  if (possible.length) return { label: `In ${year}, possibly:`, names: possible }
  return { label: `No business on record in ${year}`, names: [] }
}

/** The list's header: how many buildings stood in the year, and how many the filter keeps. */
export function listHeader(shown: number, standing: number, year: number, query: string) {
  const when = year === present ? 'today' : `in ${year}`
  return query
    ? `${shown} of ${standing} ${standing === 1 ? 'building' : 'buildings'} ${when}`
    : `${standing} ${standing === 1 ? 'building' : 'buildings'} ${when}, north to south`
}
/** Said when the year is before the first building on the street. */
export function emptyText() {
  const opener = firstOnStreet()
  return opener
    ? `The Village had no buildings yet. The first, the ${titleName(opener.building)}, opened in ${opener.year}.`
    : 'The Village had no buildings yet.'
}

/** A lot with no photograph we can show: the street number large, its use small. Never a broken image. */
function Plate({ site, use }: { site: Building; use: string }) {
  return (
    <div className="photo buildingPicture">
      <span className="addressPlate quietPlate" role="img" aria-label={`No photograph yet · ${site.address}`}>
        <b>{parseInt(site.address)}</b>
        <span>{use}</span>
      </span>
    </div>
  )
}

/**
 * Rows that have just left the list stay a moment while they fade and fold, then go. A reader who
 * asks for less motion sees the list change at once.
 */
function useLeaving(rows: Building[]) {
  const [gone, setGone] = useState<Building[]>([])
  const before = useRef<Building[] | undefined>(undefined)
  const [entering, setEntering] = useState<Set<string>>(new Set())
  const key = rows.map((b) => b.id).join()
  useEffect(() => {
    const previous = before.current
    before.current = rows
    if (!previous || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const now = new Set(rows.map((b) => b.id))
    const was = new Set(previous.map((b) => b.id))
    const left = previous.filter((b) => !now.has(b.id))
    const came = rows.filter((b) => !was.has(b.id)).map((b) => b.id)
    setGone((g) => [...g.filter((b) => !now.has(b.id) && !left.some((l) => l.id === b.id)), ...left])
    setEntering(new Set(came))
    const timer = setTimeout(() => {
      setGone((g) => g.filter((b) => !left.includes(b)))
      setEntering(new Set())
    }, fade + 20)
    return () => clearTimeout(timer)
    // The rows are compared by their IDs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return { gone, entering }
}

/** Every Village building standing in the year, in street order, with a filter over all its businesses. */
export function BuildingList({
  year,
  future = false,
  query,
  onQuery,
  hovered,
  onHover,
  open,
}: {
  year: number
  /** The future: today's buildings, and any development proposed on record. */
  future?: boolean
  query: string
  onQuery: (text: string) => void
  /** The building under the pointer, and whether the pointer is on the map. */
  hovered?: { id: string; map: boolean }
  onHover: (id?: string) => void
  open: (id: string) => void
}) {
  const list = useRef<HTMLUListElement>(null)
  const standing = alongStreet.filter((b) => lotAt(b.id, year) !== 'none')
  const found = findBuildings(query).filter(({ building }) => lotAt(building.id, year) !== 'none')
  const { gone, entering } = useLeaving(found.map((f) => f.building))
  const rows = [
    ...found.map((f) => ({ ...f, leaving: false })),
    ...gone.filter((b) => !found.some((f) => f.building.id === b.id)).map((building) => ({ building, matches: [] as string[], leaving: true })),
  ].sort((a, b) => order.get(a.building.id)! - order.get(b.building.id)!)
  // Today a card shows its main photograph; an earlier year only a photograph taken by then.
  const today = year === present
  const credited = today ? [] : found.flatMap(({ building }) => (lotAt(building.id, year) === 'standing' ? photographsOf(building.id, year).slice(0, 1) : []))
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
      {standing.length > 0 && (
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
      )}
      <p className={standing.length ? 'listCount' : 'listCount listEmpty'} role="status">
        {standing.length ? listHeader(found.length, standing.length, year, query) : emptyText()}
      </p>
      <ul ref={list} onMouseLeave={() => onHover()}>
        {rows.map(({ building: site, matches, leaving }) => {
          const lot = lotAt(site.id, year)
          const earlier = lot === 'earlier'
          const { label, names } = rowBusiness(site.id, year)
          const photo = earlier ? undefined : today ? cardPhoto(site.id) : photographsOf(site.id, year)[0]
          const street = today && !photo ? streetOf(site.id) : undefined
          const built = builtText(site.id)
          const count = tally(site.id)
          // Before today a row is named by its address: today's name, often a business, is said apart.
          const title = today ? titleOf(site) : site.address
          if (leaving)
            return (
              <li key={site.id} className="rowGone" aria-hidden="true" inert>
                <div className="rowFold">
                  <div className="buildingRowShape">
                    <Plate site={site} use="" />
                    <span className="rowText">
                      <strong>{title}</strong>
                    </span>
                  </div>
                </div>
              </li>
            )
          return (
            <li
              key={site.id}
              className={'buildingRow' + (hovered?.id === site.id ? ' pointed' : '') + (entering.has(site.id) ? ' rowCame' : '')}
              data-building={site.id}
              data-lot={lot}
              onMouseEnter={() => onHover(site.id)}
            >
              <div className="rowFold">
                <div className="buildingRowShape">
                  {photo && today ? (
                    <CardPicture picture={cardPhoto(site.id)} name={titleName(site)} address={site.address} />
                  ) : photo && !today ? (
                    <BuildingPicture site={site} photo={photographsOf(site.id, year)[0]} />
                  ) : (
                    <Plate site={site} use={earlier ? 'Earlier building' : lotUse(site.id, year)} />
                  )}
                  <span className="rowText">
                    {/* The title opens the record. Its hit area covers the whole row. */}
                    <button
                      className="rowOpen"
                      onFocus={() => onHover(site.id)}
                      onBlur={() => onHover()}
                      onClick={() => open(site.id)}
                    >
                      <strong>{title}</strong>
                    </button>
                    {earlier && <small className="earlierTag">Earlier building on this site</small>}
                    {today ? (
                      otherNames(site.id).length > 0 && <small className="otherNames">{otherNames(site.id).join(' · ')}</small>
                    ) : (
                      <small className="otherNames">
                        Today: {titleName(site)}
                        {earlier && built ? `, ${built.replace('Built', 'built')}` : ''}
                      </small>
                    )}
                    <span className="rowNow">
                      {label} {names.length > 0 && <b>{names.join(', ')}</b>}
                    </span>
                    {(count.count > 0 || (built && !earlier) || street) && (
                      <small className="rowMeta">
                        {built && !earlier && <span>{built}</span>}
                        {count.count > 0 && <span>{count.text}</span>}
                        {street && <StreetButton sv={street} title={titleOf(site)} className="rowStreet" />}
                      </small>
                    )}
                    {query && matches.length > 0 && <small className="rowMatch">Matches {matches.join(', ')}</small>}
                  </span>
                  <ChevronRight size={17} aria-hidden="true" />
                </div>
              </div>
            </li>
          )
        })}
      </ul>
      {standing.length > 0 && !found.length && (
        <p className="summary">No building matches. Try a shop name, a street number or a trade such as “bank”.</p>
      )}
      {future && (
        <section className="proposedList" aria-label="Proposed development">
          <p className="proposedTag">Proposed</p>
          <p>
            No planned development for the Village is on record. A proposal will be listed here only with a source,
            and marked as proposed, not built.
          </p>
        </section>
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
      {year !== present && standing.length > 0 && <p className="listNote">Photographs are dated and none is later than {year}.</p>}
    </section>
  )
}
