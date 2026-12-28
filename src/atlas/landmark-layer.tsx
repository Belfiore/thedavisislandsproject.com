'use client'
// The places on /explore: the 24 landmarks' pins over the 3D map, a small dot for every other place
// of the neighbourhood directory that has a point (PlaceDots), and the one list that gives
// them all with the events (event-layer.tsx), with or without the map. Its categories and search are
// those of /places. Pins and dots are placed by the scene (scene.ts, placeLandmarks and placeDots)
// each time the view moves; this file only says what each is. The list's category and search choose
// which pins and dots stand out; a search also shows the dots it finds before the map is close.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronDown, MapPin, Search, X } from 'lucide-react'
import { catalog, rankOf, stateAt, type CatalogLandmark, type Shown } from '@/content/landmark-catalog'
import { landmarksAt } from '@/content/island-state'
import { categories as directoryCategories, categoryLabel, inCategory, type CategoryKey } from '@/content/directory-filter'
import type { DirectoryEntry } from '@/content/directory'
import {
  landmarkWanted,
  morePlaces,
  placeWanted,
  seenAt,
  spotKey,
  spotsAt,
  type PlaceFilter,
} from '@/content/place-layer'
import { present } from '@/content/records'
import { Photo, Plate, StatusPill } from '@/components/landmarks/parts'
import { EventRow, eventWanted, events, happened } from './event-layer'
import type { MemoryGroup } from '@/resident-stories/types'
import type { Story } from '@/content/stories'
import './landmarks-layer.css'

/** The list's category (a /places category, `lost`, `events`, `memories` or `all`), its search, and a point chosen on the map. */
export type Filter = PlaceFilter
export const everyPlace: Filter = { group: 'all', query: '' }
type Memories = Record<string, MemoryGroup> | undefined
/** The "Resident Stories" pill: landmarks with at least one published memory. */
const MEMORIES = 'memories'
const storiesAt = (l: CatalogLandmark, m: Memories) => m?.[l.slug]?.count ?? 0
/** The list's categories: All, then those of /places in their order, Events and Lost places among them. */
const categories: { id: string; label: string }[] = [
  { id: 'all', label: 'All' },
  ...directoryCategories.map((c) => ({ id: c.key as string, label: c.label })),
]
const storyWords = (n: number) => (n === 1 ? '1 resident story' : `${n} resident stories`)
const searching = (f: Filter) => !!f.query.trim()

/** The list runs A to Z, ignoring a leading "The". */
const az = (a: string, b: string) => a.replace(/^The /, '').localeCompare(b.replace(/^The /, ''))
const sorted = [...catalog].sort((a, b) => az(a.name, b.name))
const sortedPlaces = [...morePlaces].sort((a, b) => az(a.name, b.name))
const stateWord: Record<Shown, string> = { unbuilt: 'not yet built', standing: 'standing', lost: 'lost' }

/** How many of each kind answer a category: landmarks, events and the other places. */
function countIn(id: string, m: Memories) {
  if (id === MEMORIES) return catalog.filter((l) => storiesAt(l, m) > 0).length
  const probe: Filter = { group: id, query: '' }
  return (
    catalog.filter((l) => landmarkWanted(l, probe, m)).length +
    events.filter((e) => eventWanted(e, probe)).length +
    (id === 'all' ? morePlaces.length : id === 'events' ? 0 : morePlaces.filter((e) => inCategory(e, id as CategoryKey)).length)
  )
}

/** The pins: a dot for every landmark standing in the year, a dashed ghost ring for one that is gone. */
export function LandmarkPins({
  year,
  filter,
  active,
  hovered,
  onSelect,
  onHover,
  memories,
  tales,
  without,
}: {
  year: number
  filter: Filter
  active?: string
  hovered?: string
  onSelect: (slug: string) => void
  onHover: (slug?: string) => void
  /** Published memories by landmark: a small mark on the pin, never a pin of its own. */
  memories?: Memories
  /** The Island Stories set at a landmark, while the Stories layer is on: named on the pin, and marked on it on a phone. */
  tales?: (slug: string) => Story[]
  /** A landmark not pinned: the Village's own, in the Village view. */
  without?: string
}) {
  const filtered = filter.group !== 'all' || searching(filter) || !!filter.spot
  // A landmark dated to a year whose land has water at its point is not pinned on the water.
  const ground = new Map(landmarksAt(year).map((v) => [v.landmark.slug, v.ground]))
  return (
    <>
      {catalog.map((l) => {
        if (l.slug === without) return null
        const state = stateAt(l, year)
        const on = l.slug === active
        const told = storiesAt(l, memories)
        const set = tales?.(l.slug) ?? []
        const label = state === 'lost' ? l.name.replace(/^Davis Islands /, '') + ' · lost' : l.short_label.replace(/\s*\(\d{4}[–-]\d{2}\)$/, '')
        // The visible label leads the accessible name wherever the name does not already contain it (WCAG 2.5.3).
        const name = `${l.name}, ${l.era_label}, ${state === 'unbuilt' && l.year_built === null ? 'on the map today only' : `${stateWord[state]} in ${year}`}`
        const spoken = name.toLowerCase().includes(label.toLowerCase()) ? name : `${label}. ${name}`
        return (
          <button
            key={l.slug}
            className={'lmPin ' + state + (on ? ' active' : '') + (l.slug === hovered ? ' hovered' : '') + (told ? ' told' : '') + (set.length ? ' storied' : '')}
            data-memories={told || undefined}
            data-lm-pin={l.slug}
            data-lon={l.point[0]}
            data-lat={l.point[1]}
            data-rank={rankOf(l)}
            data-state={state}
            data-ground={ground.get(l.slug)}
            data-match={landmarkWanted(l, filter, memories) ? '1' : '0'}
            data-filtered={filtered ? '1' : '0'}
            data-active={on ? '1' : '0'}
            data-hovered={l.slug === hovered ? '1' : '0'}
            aria-label={spoken + (told ? ', ' + storyWords(told) : '') + set.map((s) => '. Island Story: ' + s.title).join('')}
            aria-pressed={on}
            tabIndex={state === 'unbuilt' ? -1 : 0}
            onClick={() => onSelect(l.slug)}
            onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(l.slug)}
            onPointerLeave={(e) => e.pointerType === 'mouse' && onHover()}
            onFocus={() => onHover(l.slug)}
            onBlur={() => onHover()}
            style={{ visibility: 'hidden' }}
          >
            <i aria-hidden="true" />
            <span className="lmPinLabel" aria-hidden="true">
              {label}
            </span>
          </button>
        )
      })}
    </>
  )
}

/** The list's and the map's name for a place pointed at, so the two never take a landmark's slug. */
export const placeHover = (slug: string) => 'place:' + slug
export const spotHover = (key: string) => 'spot:' + key

/**
 * The small dots of the other places on the map of the year: one to a point, with the number of
 * places when several share it. The scene shows them only once the map is close; a place open,
 * pointed at in the list, or found by a search shows at any distance.
 */
export function PlaceDots({
  year,
  filter,
  active,
  hovered,
  onSelect,
  onSpot,
  onHover,
}: {
  year: number
  filter: Filter
  /** The place open, by slug. */
  active?: string
  hovered?: string
  onSelect: (slug: string) => void
  /** Lists the places that share a point. */
  onSpot: (key: string) => void
  onHover: (id?: string) => void
}) {
  const filtered = filter.group !== 'all' || searching(filter)
  return (
    <>
      {spotsAt(year).map((s) => {
        const one = s.entries.length === 1 ? s.entries[0] : undefined
        const found = s.entries.filter((e) => placeWanted(e, { ...filter, spot: undefined }))
        const chosen = s.entries.some((e) => e.slug === active)
        const pointed = hovered === spotHover(s.key) || s.entries.some((e) => hovered === placeHover(e.slug))
        // A point chosen on the map narrows the list only: the map keeps every dot, and the chosen one shows at any distance.
        const always = chosen || pointed || filter.spot === s.key || (searching(filter) && found.length > 0)
        const match = always || !filtered || found.length > 0
        const id = one ? placeHover(one.slug) : spotHover(s.key)
        const names = s.entries.map((e) => e.name)
        const label = one
          ? `${one.name}, ${categoryLabel(one.category).toLowerCase()}`
          : `${names.length} places at this point, among them ${names.slice(0, 2).join(' and ')}. Lists them all`
        return (
          <button
            key={s.key}
            className={'placeDot' + (one ? '' : ' many') + (chosen ? ' active' : '') + (pointed ? ' hovered' : '')}
            data-place-dot={s.key}
            data-lon={s.point[0]}
            data-lat={s.point[1]}
            data-count={s.entries.length}
            data-always={always ? '1' : '0'}
            data-match={match ? '1' : '0'}
            aria-label={label}
            aria-pressed={one ? chosen : undefined}
            onClick={() => (one ? onSelect(one.slug) : onSpot(s.key))}
            onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(id)}
            onPointerLeave={(e) => e.pointerType === 'mouse' && onHover()}
            onFocus={() => onHover(id)}
            onBlur={() => onHover()}
            style={{ visibility: 'hidden' }}
          >
            <i aria-hidden="true">{one ? null : names.length}</i>
            <span className="placeDotLabel" aria-hidden="true">
              {one ? one.name : `${names.length} places`}
            </span>
          </button>
        )
      })}
    </>
  )
}

/** The years research gives for a place, in a few words, unless the reason it is not on the map says them. */
function spanOf(e: DirectoryEntry) {
  if (e.from !== undefined && e.to !== undefined) return `${e.from}–${e.to}`
  if (e.from !== undefined) return `from ${e.from}`
  if (e.to !== undefined) return `until ${e.to}`
  return ''
}

/** One of the other places in the list: a small dot, its name, its category and years, and why it is not on the map. */
function PlaceRow({
  entry: e,
  year,
  active,
  pointed,
  onSelect,
  onHover,
}: {
  entry: DirectoryEntry
  year: number
  active?: boolean
  pointed?: boolean
  onSelect: (slug: string) => void
  onHover: (id?: string) => void
}) {
  const seen = seenAt(e, year)
  const said = !seen.on && /^(From|Lost by|Until) /.test(seen.why ?? '')
  const lost = e.status === 'lost' || e.status === 'never_built'
  const small = [categoryLabel(e.category), said ? '' : spanOf(e), seen.on ? '' : seen.why].filter(Boolean).join(' · ')
  const text = (
    <>
      <span className={'lmThumb placeThumb' + (lost ? ' lost' : '')} aria-hidden="true">
        <i />
      </span>
      <span className="lmRowText">
        <b>{e.name}</b>
        <small>{small}</small>
      </span>
      {lost && (
        <span className="lmStatus demolished small">
          <i aria-hidden="true" />
          {e.status === 'never_built' ? 'Never built' : 'Lost'}
        </span>
      )}
    </>
  )
  // A place research gives no point for has its record on /places, and no place on the map.
  if (!e.point)
    return (
      <Link className="lmRow placeRow unplaced" href={'/places/' + e.slug} data-more-row={e.slug}>
        {text}
      </Link>
    )
  return (
    <button
      className={'lmRow placeRow' + (seen.on ? '' : ' unbuilt') + (pointed ? ' pointed' : '')}
      data-more-row={e.slug}
      aria-current={active ? 'true' : undefined}
      onClick={() => onSelect(e.slug)}
      onPointerEnter={(ev) => ev.pointerType === 'mouse' && onHover(placeHover(e.slug))}
      onPointerLeave={(ev) => ev.pointerType === 'mouse' && onHover()}
    >
      {text}
    </button>
  )
}

/**
 * The one list of places on the map: a search, the categories of /places, every landmark with its
 * status in the year shown, every event with its date, and every other place of the neighbourhood
 * directory, those on the map of the year first. On a phone it is in the Places sheet. The `floating`
 * variant, the pill it folded to over the map, is shown at no width since then (phone.css).
 */
export function LandmarkDirectory({
  variant,
  year,
  filter,
  onFilter,
  active,
  hovered,
  onSelect,
  onSelectEvent,
  onSelectPlace,
  onHover,
  hidden,
  onShow,
  memories,
}: {
  variant: 'panel' | 'floating'
  year: number
  filter: Filter
  onFilter: (f: Filter) => void
  /** The landmark, event or place open, by slug. */
  active?: string
  /** The pin, dot or row pointed at. */
  hovered?: string
  onSelect: (slug: string) => void
  onSelectEvent: (slug: string) => void
  onSelectPlace: (slug: string) => void
  onHover: (id?: string) => void
  /** Kinds whose pins are switched off on the map, to say so beside their rows. */
  hidden?: { landmarks?: boolean; events?: boolean; places?: boolean }
  /** Switches a kind's pins back on. */
  onShow?: (kind: 'landmarks' | 'events' | 'places') => void
  memories?: Memories
}) {
  const [open, setOpen] = useState(false)
  // A point chosen on the map opens the list where it is folded.
  useEffect(() => {
    if (filter.spot) setOpen(true)
  }, [filter.spot])
  const list = sorted.filter((l) => landmarkWanted(l, filter, memories))
  const found = filter.spot ? [] : events.filter((e) => eventWanted(e, filter))
  const others = sortedPlaces.filter((e) => placeWanted(e, filter))
  const onMapNow = others.filter((e) => e.point && seenAt(e, year).on)
  const offMap = others.filter((e) => e.point && !seenAt(e, year).on)
  const unplaced = others.filter((e) => !e.point)
  const total = catalog.length + events.length + morePlaces.length
  const shown = list.length + found.length + others.length
  const today = year === present
  const inYear = today ? 'today' : `in ${year}`
  // Only the pins and dots actually drawn: a kind switched off on the map is not counted.
  const onMap =
    (hidden?.landmarks ? 0 : list.filter((l) => stateAt(l, year) !== 'unbuilt').length) +
    (hidden?.events ? 0 : found.filter((e) => happened(e, year)).length) +
    (hidden?.places ? 0 : onMapNow.length)
  const counts = new Map(categories.map((c) => [c.id, countIn(c.id, memories)]))
  // The pill appears only once a landmark has a published memory: no empty filter.
  const told = countIn(MEMORIES, memories)
  const choose = (change: Partial<Filter>) => onFilter({ ...filter, ...change, spot: undefined })
  const hiddenNote = (kind: 'landmarks' | 'events' | 'places') =>
    hidden?.[kind] && (
      <p className="lmHidden">
        {kind === 'landmarks' ? 'Landmark pins are' : kind === 'events' ? 'Event pins are' : 'Place dots are'} off on the map.{' '}
        {onShow && (
          <button className="linkButton" onClick={() => onShow(kind)}>
            Show them
          </button>
        )}
      </p>
    )
  const row = (e: DirectoryEntry) => (
    <li key={e.slug}>
      <PlaceRow
        entry={e}
        year={year}
        active={e.slug === active}
        pointed={hovered === placeHover(e.slug) || (!!e.point && hovered === spotHover(spotKey(e.point)))}
        onSelect={(slug) => {
          setOpen(false)
          onSelectPlace(slug)
        }}
        onHover={onHover}
      />
    </li>
  )
  const sections = [list.length, found.length, others.length].filter(Boolean).length
  const body = (
    <>
      <label className="lmSearch">
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          value={filter.query}
          onChange={(e) => choose({ query: e.target.value })}
          placeholder="Search every place and event"
          aria-label="Search every place and event"
        />
        {filter.query && (
          <button onClick={() => choose({ query: '' })} aria-label="Clear the search">
            <X size={15} />
          </button>
        )}
      </label>
      <div className="lmGroups" role="group" aria-label="Place categories">
        {categories
          .filter((g) => g.id === 'all' || g.id === filter.group || (counts.get(g.id) ?? 0) > 0)
          .map((g) => (
            <button
              key={g.id}
              aria-pressed={!filter.spot && filter.group === g.id}
              data-group={g.id}
              onClick={() => choose({ group: g.id })}
            >
              {g.id === 'events' && <i className="chipDiamond" aria-hidden="true" />}
              {g.label}
              <span className="chipCount" aria-hidden="true">
                {counts.get(g.id)}
              </span>
            </button>
          ))}
        {told > 0 && (
          <button
            className="lmGroupMemories"
            aria-pressed={!filter.spot && filter.group === MEMORIES}
            data-group={MEMORIES}
            onClick={() => choose({ group: filter.group === MEMORIES ? 'all' : MEMORIES })}
          >
            Resident Stories
            <span className="chipCount" aria-hidden="true">
              {told}
            </span>
          </button>
        )}
      </div>
      {filter.spot ? (
        <p className="lmSpot" aria-live="polite">
          {onMapNow.length} {onMapNow.length === 1 ? 'place' : 'places'} at this point on the map {inYear}
          {offMap.length > 0 && `, and ${offMap.length} more recorded there`}.{' '}
          <button className="linkButton" onClick={() => choose({})}>
            Show every place
          </button>
        </p>
      ) : (
        <p className="lmCount" aria-live="polite">
          {shown === total
            ? `${catalog.length} landmarks · ${events.length} events · ${morePlaces.length} more places`
            : `${shown} of ${total} places`}
          {!today && ` · ${onMap} on the map in ${year}`}
        </p>
      )}
      {list.length > 0 && (
        <>
          {sections > 1 && <h3 className="lmRowsTitle">Landmarks</h3>}
          {hiddenNote('landmarks')}
          <ul className="lmRows">
            {list.map((l) => {
              const state = stateAt(l, year)
              return (
                <li key={l.slug}>
                  <button
                    className={'lmRow ' + state + (l.slug === hovered ? ' pointed' : '')}
                    data-landmark-row={l.slug}
                    aria-current={l.slug === active ? 'true' : undefined}
                    onClick={() => {
                      setOpen(false)
                      onSelect(l.slug)
                    }}
                    onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(l.slug)}
                    onPointerLeave={(e) => e.pointerType === 'mouse' && onHover()}
                  >
                    <span className="lmThumb">
                      {l.cover ? <Photo src={l.cover.thumb_url} alt="" landmark={l} compact /> : <Plate landmark={l} compact note="" />}
                    </span>
                    <span className="lmRowText">
                      <b>{l.name}</b>
                      <small>
                        {/* Where no source gives a first year, the row claims none. */}
                        {state === 'unbuilt' && l.year_built !== null ? `Not yet built in ${year} · ${l.era_label}` : l.era_label}
                        {storiesAt(l, memories) > 0 && <span className="lmRowStories"> · {storyWords(storiesAt(l, memories))}</span>}
                      </small>
                    </span>
                    <StatusPill landmark={l} small />
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
      {found.length > 0 && (
        <>
          {sections > 1 && <h3 className="lmRowsTitle">Events</h3>}
          {hiddenNote('events')}
          <ul className="lmRows">
            {found.map((e) => (
              <li key={e.slug}>
                <EventRow
                  event={e}
                  year={year}
                  active={e.slug === active}
                  pointed={e.slug === hovered}
                  onSelect={(slug) => {
                    setOpen(false)
                    onSelectEvent(slug)
                  }}
                  onHover={onHover}
                />
              </li>
            ))}
          </ul>
        </>
      )}
      {others.length > 0 && (
        <>
          {sections > 1 && <h3 className="lmRowsTitle">More places</h3>}
          {hiddenNote('places')}
          {onMapNow.length > 0 && (
            <>
              <h4 className="lmRowsSub">
                On the map {inYear} · {onMapNow.length}
              </h4>
              <ul className="lmRows" data-places="on">
                {onMapNow.map(row)}
              </ul>
            </>
          )}
          {offMap.length > 0 && (
            <>
              <h4 className="lmRowsSub">
                Not on the map {inYear} · {offMap.length}
              </h4>
              <ul className="lmRows" data-places="off">
                {offMap.map(row)}
              </ul>
            </>
          )}
          {unplaced.length > 0 && (
            <details className="lmUnplaced" open={searching(filter) || filter.group !== 'all' ? true : undefined}>
              <summary>
                Without a map pin · {unplaced.length}
                <small>Each has a page of its own</small>
              </summary>
              <ul className="lmRows" data-places="unplaced">
                {unplaced.map(row)}
              </ul>
            </details>
          )}
        </>
      )}
      {!shown && <p className="lmNone">Nothing matches. Try another word or “All”.</p>}
    </>
  )
  if (variant === 'panel')
    return (
      <section className="lmDirectory panel-variant" aria-label="Every place on the map">
        {body}
      </section>
    )
  return (
    <section className={'lmDirectory floating' + (open ? ' open' : '')} aria-label="Every place on the map">
      <button className="lmFold" aria-expanded={open} onClick={() => setOpen(!open)}>
        <MapPin size={15} aria-hidden="true" />
        {total} places
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && <div className="lmFloatingBody">{body}</div>}
    </section>
  )
}
