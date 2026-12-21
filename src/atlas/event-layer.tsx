'use client'
// Historical events on /explore (two crashes, a fire, a wrong-airport landing): their pins over the
// map and their rows in the place directory. They are not landmarks: they have their own switch
// (`?events=0` hides them), their own category in the directory, and a diamond in place of a dot.
// An event is pinned from its own year on, and never where the land of the year is water.
import { islandEvents, type IslandEvent } from '@/content/old-tampa-photos'
import { eventGroundAt, landAt } from '@/content/island-state'
import { matchesText } from '@/content/landmark-catalog'
import type { Filter } from './landmark-layer'
import type { Story } from '@/content/stories'

/** Display offsets so an event pin does not sit on a landmark pin at the same recorded point. */
const offsets: Record<string, [number, number]> = {
  'tampa-police-helicopter-crash-1971': [0.00055, 0.00035],
  'c-17-wrong-airport-landing-2012': [-0.00055, 0.00035],
  'coliseum-fire-1967': [0.0004, -0.00028],
}

/** The year an event happened: the first year its record names. */
export const eventYear = (e: { years: string }) => Number(e.years.match(/\d{4}/)?.[0] ?? Infinity)
/** Every event, oldest first. */
export const events = [...islandEvents].sort((a, b) => eventYear(a) - eventYear(b))
/** Whether an event had happened by the end of a year. */
export const happened = (e: IslandEvent, year: number) => eventYear(e) <= year
/** Whether an event answers the list's category and search. A point chosen on the map lists only the places there. */
export const eventWanted = (e: IslandEvent, f: Filter) =>
  !f.spot && (f.group === 'all' || f.group === 'events') && matchesText([e.name, e.address, e.date_label, e.years].join(' '), f.query)

const counted = ['a', 'two', 'three', 'four', 'five']
/** What the events of a year were, from their names: "a crash and a fire", "two crashes, a fire and a landing". */
export function eventKinds(list: { name: string }[]) {
  const kinds: [RegExp, string, string][] = [
    [/crash/i, 'crash', 'crashes'],
    [/fire/i, 'fire', 'fires'],
    [/landing/i, 'landing', 'landings'],
  ]
  const words = kinds.flatMap(([re, one, many]) => {
    const k = list.filter((e) => re.test(e.name)).length
    return k === 0 ? [] : [k === 1 ? 'a ' + one : (counted[k - 1] ?? String(k)) + ' ' + many]
  })
  const other = list.filter((e) => !kinds.some(([re]) => re.test(e.name))).length
  if (other) words.push(other === 1 ? 'another event' : `${counted[other - 1] ?? other} other events`)
  return words.length > 1 ? words.slice(0, -1).join(', ') + ' and ' + words.at(-1) : (words[0] ?? '')
}

/** Pins for the events that had happened by the end of the year shown. */
export function EventPins({
  year,
  filter,
  active,
  hovered,
  onSelect,
  onHover,
  tales,
}: {
  year: number
  filter: Filter
  active?: string
  hovered?: string
  onSelect: (slug: string) => void
  onHover: (slug?: string) => void
  /** The Island Stories set at an event, while the Stories layer is on. */
  tales?: (slug: string) => Story[]
}) {
  const filtered = filter.group !== 'all' || !!filter.query.trim() || !!filter.spot
  const land = landAt(year)
  return (
    <>
      {events
        .filter((e) => happened(e, year))
        .map((e) => {
          const on = e.slug === active
          const pointed = e.slug === hovered
          const label = `${e.name} · ${eventYear(e)}`
          const set = tales?.(e.slug) ?? []
          return (
            <button
              key={e.slug}
              className={'lmPin eventPin' + (on ? ' active' : '') + (pointed ? ' hovered' : '') + (set.length ? ' storied' : '')}
              data-event-pin={e.slug}
              data-lon={e.point[0] + (offsets[e.slug]?.[0] ?? 0)}
              data-lat={e.point[1] + (offsets[e.slug]?.[1] ?? 0)}
              data-rank={2}
              data-state="standing"
              data-ground={eventGroundAt(e.slug, year, land)}
              data-match={eventWanted(e, filter) ? '1' : '0'}
              data-filtered={filtered ? '1' : '0'}
              data-active={on ? '1' : '0'}
              data-hovered={pointed ? '1' : '0'}
              aria-label={`${label}. Event, ${e.date_label}` + set.map((s) => '. Island Story: ' + s.title).join('')}
              aria-pressed={on}
              onClick={() => onSelect(e.slug)}
              onPointerEnter={(ev) => ev.pointerType === 'mouse' && onHover(e.slug)}
              onPointerLeave={(ev) => ev.pointerType === 'mouse' && onHover()}
              onFocus={() => onHover(e.slug)}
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

/** One event in the place directory: a diamond, its name and date, and whether it has happened yet. */
export function EventRow({
  event: e,
  year,
  active,
  pointed,
  onSelect,
  onHover,
}: {
  event: IslandEvent
  year: number
  active?: boolean
  pointed?: boolean
  onSelect: (slug: string) => void
  onHover: (slug?: string) => void
}) {
  const later = !happened(e, year)
  return (
    <button
      className={'lmRow eventRow' + (later ? ' unbuilt' : '') + (pointed ? ' pointed' : '')}
      data-event-row={e.slug}
      aria-current={active ? 'true' : undefined}
      onClick={() => onSelect(e.slug)}
      onPointerEnter={(ev) => ev.pointerType === 'mouse' && onHover(e.slug)}
      onPointerLeave={(ev) => ev.pointerType === 'mouse' && onHover()}
    >
      <span className="lmThumb eventThumb" aria-hidden="true">
        <i />
      </span>
      <span className="lmRowText">
        <b>{e.name}</b>
        <small>{later ? `${e.date_label} · after ${year}, opens in ${eventYear(e)}` : e.date_label}</small>
      </span>
      <span className="lmStatus event small">
        <i aria-hidden="true" />
        Event
      </span>
    </button>
  )
}
