'use client'
// The 24 landmarks on /explore: the pins over the 3D map and the one directory that lists them.
// Pins are placed by the scene (scene.ts, placeLandmarks) each time the view moves; this file only
// says what each pin is. The directory gives every landmark without the map.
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
import type { MemoryGroup } from '@/resident-stories/types'
import './landmarks-layer.css'

export type Filter = { group: string; query: string }
export const allLandmarks: Filter = { group: 'all', query: '' }
type Memories = Record<string, MemoryGroup> | undefined
/** The "Resident Stories" pill: landmarks with at least one published memory. */
const MEMORIES = 'memories'
const storiesAt = (l: CatalogLandmark, m: Memories) => m?.[l.slug]?.count ?? 0
const wanted = (l: CatalogLandmark, f: Filter, m?: Memories) =>
  (f.group === MEMORIES ? storiesAt(l, m) > 0 : inGroup(l, f.group)) && matches(l, f.query)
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
 * The one directory of landmarks: a search, the category pills, and every landmark with its status
 * in the year shown. On a phone it folds to a pill over the map, so the map has the screen.
 */
export function LandmarkDirectory({
  variant,
  year,
  filter,
  onFilter,
  active,
  onSelect,
  onHover,
  memories,
}: {
  variant: 'panel' | 'floating'
  year: number
  filter: Filter
  onFilter: (f: Filter) => void
  active?: string
  onSelect: (slug: string) => void
  onHover: (slug?: string) => void
  memories?: Memories
}) {
  const [open, setOpen] = useState(false)
  const list = sorted.filter((l) => wanted(l, filter, memories))
  // The pill appears only once a landmark has a published memory: no empty filter.
  const told = catalog.filter((l) => storiesAt(l, memories) > 0).length
  const shownNow = list.filter((l) => stateAt(l, year) !== 'unbuilt').length
  const body = (
    <>
      <label className="lmSearch">
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          value={filter.query}
          onChange={(e) => onFilter({ ...filter, query: e.target.value })}
          placeholder="Search landmarks"
          aria-label="Search landmarks"
        />
        {filter.query && (
          <button onClick={() => onFilter({ ...filter, query: '' })} aria-label="Clear the search">
            <X size={15} />
          </button>
        )}
      </label>
      <div className="lmGroups" role="group" aria-label="Landmark categories">
        {groups.map((g) => (
          <button key={g.id} aria-pressed={filter.group === g.id} onClick={() => onFilter({ ...filter, group: g.id })}>
            {g.label}
          </button>
        ))}
        {told > 0 && (
          <button
            className="lmGroupMemories"
            aria-pressed={filter.group === MEMORIES}
            onClick={() => onFilter({ ...filter, group: filter.group === MEMORIES ? 'all' : MEMORIES })}
          >
            Resident Stories
          </button>
        )}
      </div>
      <p className="lmCount" aria-live="polite">
        {list.length === catalog.length ? `${catalog.length} landmarks` : `${list.length} of ${catalog.length} landmarks`}
        {year < 2026 && ` · ${shownNow} standing or remembered in ${year}`}
      </p>
      <ul className="lmRows">
        {list.map((l) => {
          const state = stateAt(l, year)
          return (
            <li key={l.slug}>
              <button
                className={'lmRow ' + state}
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
        {!list.length && <li className="lmNone">No landmark matches. Try another word or “All”.</li>}
      </ul>
    </>
  )
  if (variant === 'panel')
    return (
      <section className="lmDirectory panel-variant" aria-label="Landmark directory">
        <h2 className="lmDirectoryTitle">Landmarks</h2>
        {body}
      </section>
    )
  return (
    <section className={'lmDirectory floating' + (open ? ' open' : '')} aria-label="Landmark directory">
      <button className="lmFold" aria-expanded={open} onClick={() => setOpen(!open)}>
        <LandmarkIcon size={15} aria-hidden="true" />
        {catalog.length} Landmarks
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && <div className="lmFloatingBody">{body}</div>}
    </section>
  )
}
