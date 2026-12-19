'use client'
// Historical event pins on /explore. Separate from the 24 landmark pins.
import { islandEvents } from '@/content/old-tampa-photos'

/** Display offsets so an event pin does not sit on a landmark pin at the same recorded point. */
const offsets: Record<string, [number, number]> = {
  'tampa-police-helicopter-crash-1971': [0.00055, 0.00035],
  'c-17-wrong-airport-landing-2012': [-0.00055, 0.00035],
  'coliseum-fire-1967': [0.0004, -0.00028],
}

/** The year an event happened: the first year its record names. */
export const eventYear = (e: { years: string }) => Number(e.years.match(/\d{4}/)?.[0] ?? Infinity)

/** Pins for the events that had happened by the end of the year shown. */
export function EventPins({
  year,
  active,
  onSelect,
}: {
  year: number
  active?: string
  onSelect: (slug: string) => void
}) {
  return (
    <>
      {islandEvents.filter((e) => eventYear(e) <= year).map((e) => (
        <button
          key={e.slug}
          className={'lmPin eventPin' + (e.slug === active ? ' active' : '')}
          data-event-pin={e.slug}
          data-lon={e.point[0] + (offsets[e.slug]?.[0] ?? 0)}
          data-lat={e.point[1] + (offsets[e.slug]?.[1] ?? 0)}
          data-rank={2}
          data-state="standing"
          data-match="1"
          data-filtered="0"
          data-active={e.slug === active ? '1' : '0'}
          aria-label={`${e.name}, ${e.date_label}`}
          aria-pressed={e.slug === active}
          onClick={() => onSelect(e.slug)}
        >
          <i aria-hidden="true" />
          <span className="lmPinLabel" aria-hidden="true">
            {e.name}
          </span>
        </button>
      ))}
    </>
  )
}
