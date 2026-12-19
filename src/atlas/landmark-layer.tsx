'use client'
// The 24 landmarks on /explore: the pins over the 3D map, and the one place directory that lists them
// with the events (event-layer.tsx). Pins are placed by the scene (scene.ts, placeLandmarks) each time
// the view moves; this file only says what each pin is. The directory gives every landmark and event
// without the map, and its category and search choose which pins stand out.
import { useState } from 'react'
import { ChevronDown, Landmark as LandmarkIcon, Search, X } from 'lucide-react'
import {
  catalog,
  groups,
  inGroup,
  matches,
  rankOf,
  stateAt,
  type CatalogLandmark,
  type Shown,
} from '@/content/landmark-catalog'
import { landmarksAt } from '@/content/island-state'
import { Photo, Plate, StatusPill } from '@/components/landmarks/parts'
import { EventRow, eventWanted, events, happened } from './event-layer'
import type { MemoryGroup } from '@/resident-stories/types'
import './landmarks-layer.css'

/** The directory's category (a landmark group, `events`, or `all`) and its search. */
export type Filter = { group: string; query: string }
export const allLandmarks: Filter = { group: 'all', query: '' }
type Memories = Record<string, MemoryGroup> | undefined
/** The "Resident Stories" pill: landmarks with at least one published memory. */
const MEMORIES = 'memories'
const storiesAt = (l: CatalogLandmark, m: Memories) => m?.[l.slug]?.count ?? 0
/** The directory's categories: the landmark groups, then the events. */
const categories = [...groups, { id: 'events', label: 'Events' }]
/** A landmark answers every category but the events; the Resident Stories pill keeps those with a story. */
const wanted = (l: CatalogLandmark, f: Filter, m?: Memories) =>
  f.group !== 'events' && (f.group === MEMORIES ? storiesAt(l, m) > 0 : inGroup(l, f.group)) && matches(l, f.query)
const storyWords = (n: number) => (n === 1 ? '1 resident story' : `${n} resident stories`)

/** The directory runs A to Z, ignoring a leading "The". */
const sorted = [...catalog].sort((a, b) => a.name.replace(/^The /, '').localeCompare(b.name.replace(/^The /, '')))
const stateWord: Record<Shown, string> = { unbuilt: 'not yet built', standing: 'standing', lost: 'lost' }

/** The pins: a dot for every landmark standing in the year, a dashed ghost ring for one that is gone. */
export function LandmarkPins({
  year,
  filter,
  active,
  hovered,
  onSelect,
  onHover,
  memories,
}: {
  year: number
  filter: Filter
  active?: string
  hovered?: string
  onSelect: (slug: string) => void
  onHover: (slug?: string) => void
  /** Published memories by landmark: a small mark on the pin, never a pin of its own. */
  memories?: Memories
}) {
  const filtered = filter.group !== 'all' || !!filter.query.trim()
  // A landmark dated to a year whose land has water at its point is not pinned on the water.
  const ground = new Map(landmarksAt(year).map((v) => [v.landmark.slug, v.ground]))
  return (
    <>
      {catalog.map((l) => {
        const state = stateAt(l, year)
        const on = l.slug === active
        const told = storiesAt(l, memories)
        const label = state === 'lost' ? l.name.replace(/^Davis Islands /, '') + ' · lost' : l.short_label.replace(/\s*\(\d{4}[–-]\d{2}\)$/, '')
        // The visible label leads the accessible name wherever the name does not already contain it (WCAG 2.5.3).
        const name = `${l.name}, ${l.era_label}, ${stateWord[state]} in ${year}`
        const spoken = name.toLowerCase().includes(label.toLowerCase()) ? name : `${label}. ${name}`
        return (
          <button
            key={l.slug}
            className={'lmPin ' + state + (on ? ' active' : '') + (l.slug === hovered ? ' hovered' : '') + (told ? ' told' : '')}
            data-memories={told || undefined}
            data-lm-pin={l.slug}
            data-lon={l.point[0]}
            data-lat={l.point[1]}
            data-rank={rankOf(l)}
            data-state={state}
            data-ground={ground.get(l.slug)}
            data-match={wanted(l, filter, memories) ? '1' : '0'}
            data-filtered={filtered ? '1' : '0'}
            data-active={on ? '1' : '0'}
            data-hovered={l.slug === hovered ? '1' : '0'}
            aria-label={spoken + (told ? ', ' + storyWords(told) : '')}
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

/**
 * The one directory of places on the map: a search, the category pills, and every landmark with its
 * status in the year shown, then every event with its date. On a phone it folds to a pill over the
 * map, so the map has the screen.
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
  onHover,
  hidden,
  onShow,
  memories,
}: {
  variant: 'panel' | 'floating'
  year: number
  filter: Filter
  onFilter: (f: Filter) => void
  /** The landmark or event open, by slug. */
  active?: string
  /** The pin or row pointed at, by slug. */
  hovered?: string
  onSelect: (slug: string) => void
  onSelectEvent: (slug: string) => void
  onHover: (slug?: string) => void
  /** Kinds whose pins are switched off on the map, to say so beside their rows. */
  hidden?: { landmarks?: boolean; events?: boolean }
  /** Switches a kind's pins back on. */
  onShow?: (kind: 'landmarks' | 'events') => void
  memories?: Memories
}) {
  const [open, setOpen] = useState(false)
  const list = sorted.filter((l) => wanted(l, filter, memories))
  const found = events.filter((e) => eventWanted(e, filter))
  const total = catalog.length + events.length
  const shown = list.length + found.length
  // Only the pins actually drawn: a kind switched off on the map is not counted.
  const onMap =
    (hidden?.landmarks ? 0 : list.filter((l) => stateAt(l, year) !== 'unbuilt').length) +
    (hidden?.events ? 0 : found.filter((e) => happened(e, year)).length)
  const count = (id: string) =>
    id === 'all' ? total : id === 'events' ? events.length : catalog.filter((l) => inGroup(l, id)).length
  // The pill appears only once a landmark has a published memory: no empty filter.
  const told = catalog.filter((l) => storiesAt(l, memories) > 0).length
  const hiddenNote = (kind: 'landmarks' | 'events') =>
    hidden?.[kind] && (
      <p className="lmHidden">
        {kind === 'landmarks' ? 'Landmark' : 'Event'} pins are off on the map.{' '}
        {onShow && (
          <button className="linkButton" onClick={() => onShow(kind)}>
            Show them
          </button>
        )}
      </p>
    )
  const body = (
    <>
      <label className="lmSearch">
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          value={filter.query}
          onChange={(e) => onFilter({ ...filter, query: e.target.value })}
          placeholder="Search landmarks and events"
          aria-label="Search landmarks and events"
        />
        {filter.query && (
          <button onClick={() => onFilter({ ...filter, query: '' })} aria-label="Clear the search">
            <X size={15} />
          </button>
        )}
      </label>
      <div className="lmGroups" role="group" aria-label="Place categories">
        {categories.map((g) => (
          <button
            key={g.id}
            aria-pressed={filter.group === g.id}
            data-group={g.id}
            onClick={() => onFilter({ ...filter, group: g.id })}
          >
            {g.id === 'events' && <i className="chipDiamond" aria-hidden="true" />}
            {g.label}
            <span className="chipCount" aria-hidden="true">
              {count(g.id)}
            </span>
          </button>
        ))}
        {told > 0 && (
          <button
            className="lmGroupMemories"
            aria-pressed={filter.group === MEMORIES}
            data-group={MEMORIES}
            onClick={() => onFilter({ ...filter, group: filter.group === MEMORIES ? 'all' : MEMORIES })}
          >
            Resident Stories
            <span className="chipCount" aria-hidden="true">
              {told}
            </span>
          </button>
        )}
      </div>
      <p className="lmCount" aria-live="polite">
        {shown === total ? `${catalog.length} landmarks · ${events.length} events` : `${shown} of ${total} places`}
        {year < 2026 && ` · ${onMap} on the map in ${year}`}
      </p>
      {list.length > 0 && (
        <>
          {found.length > 0 && <h3 className="lmRowsTitle">Landmarks</h3>}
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
                        {state === 'unbuilt' ? `Not yet built in ${year} · ${l.era_label}` : l.era_label}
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
          {list.length > 0 && <h3 className="lmRowsTitle">Events</h3>}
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
      {!shown && <p className="lmNone">Nothing matches. Try another word or “All”.</p>}
    </>
  )
  if (variant === 'panel')
    return (
      <section className="lmDirectory panel-variant" aria-label="Landmarks and events">
        {body}
      </section>
    )
  return (
    <section className={'lmDirectory floating' + (open ? ' open' : '')} aria-label="Landmarks and events">
      <button className="lmFold" aria-expanded={open} onClick={() => setOpen(!open)}>
        <LandmarkIcon size={15} aria-hidden="true" />
        {catalog.length} Landmarks · {events.length} Events
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && <div className="lmFloatingBody">{body}</div>}
    </section>
  )
}
