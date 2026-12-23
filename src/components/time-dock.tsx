'use client'
import { useEffect, useState, type KeyboardEvent, type RefObject } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { first, moments, present } from '@/content/village'
import { YearRuler, type RulerHandle, type RulerMark } from './year-ruler'

export type Period = 'past' | 'present'
const periods: [Period, string][] = [
  ['past', 'Past'],
  ['present', 'Present'],
]
/** One mark for each year with something on record: a dot for each kind of it, and what it was as its tooltip. */
const marks: RulerMark[] = Array.from({ length: present - first + 1 }, (_, i) => first + i).flatMap((year) => {
  const then = moments.filter((m) => m.year === year)
  if (!then.length) return []
  return [{ year, kinds: [...new Set(then.map((m) => m.kind))], title: `${year}: ${[...new Set(then.map((m) => m.title))].join('; ')}` }]
})
const clamp = (y: number) => Math.min(present, Math.max(first, y))

/**
 * The Village's one control for time, pinned along the bottom of the map: the period, the same long
 * ruler of years as the island's (year-ruler.tsx), marked with storms, land sales and building
 * events, and a step either way. From anywhere in the dock left and right step a year, Page Up goes
 * back to the last marked year and Page Down on to the next, and Home and End go to 1925 and today.
 */
export function TimeDock({
  ruler,
  year,
  period,
  count,
  onYear,
  onPeriod,
}: {
  /** The page's hold on the ruler, to stop a throw when it goes to a year itself. */
  ruler: RefObject<RulerHandle | null>
  year: number
  period: Period
  /** Buildings standing in the year, for the spoken summary. */
  count: number
  onYear: (year: number) => void
  onPeriod: (period: Period) => void
}) {
  const label = year === present ? 'Today' : String(year)
  // Spoken once the year settles, so a drag is not read out year by year.
  const [spoken, setSpoken] = useState('')
  const summary = `${year === present ? `Today, ${year}` : year}. ${count ? `${count} ${count === 1 ? 'building' : 'buildings'}` : 'No buildings yet'}.`
  useEffect(() => {
    const timer = setTimeout(() => setSpoken(summary), 350)
    return () => clearTimeout(timer)
  }, [summary])
  /** A year chosen beside the ruler is the last word, also while the ruler still runs from a throw. */
  function choose(to: number) {
    ruler.current?.stop()
    if (clamp(to) !== year) onYear(clamp(to))
  }
  function key(e: KeyboardEvent<HTMLDivElement>) {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const paged =
      e.key === 'PageUp'
        ? (marks.findLast((mark) => mark.year < year)?.year ?? first)
        : e.key === 'PageDown'
          ? (marks.find((mark) => mark.year > year)?.year ?? present)
          : undefined
    // The slider does the rest on its own; elsewhere in the dock the same keys move the year.
    const slider = (e.target as HTMLElement).matches('input[type=range]')
    const stepped = { ArrowLeft: year - 1, ArrowRight: year + 1, Home: first, End: present }[e.key]
    const to = paged ?? (slider ? undefined : stepped)
    if (to === undefined) return
    e.preventDefault()
    choose(to)
  }
  return (
    <div className="timeDock" role="group" aria-label="The Village through time" onKeyDown={key} data-period={period}>
      <div className="dockModes" role="group" aria-label="Period">
        {periods.map(([key, title]) => (
          <button key={key} aria-pressed={period === key} onClick={() => {
              ruler.current?.stop()
              onPeriod(key)
            }}>
            {title}
          </button>
        ))}
      </div>
      <div className="dockTrack">
        <YearRuler
          ref={ruler}
          id="village-year"
          first={first}
          last={present}
          year={year}
          marks={marks}
          text={label}
          valueText={year === present ? `Today, ${year}` : String(year)}
          onYear={onYear}
        />
        <div className="dockLegend" aria-hidden="true">
          <span className="dockKey">
            <span>
              <i className="storm" /> Storm
            </span>
            <span>
              <i className="sale" /> Land sale
            </span>
            <span>
              <i className="building" /> Building
            </span>
          </span>
        </div>
      </div>
      <div className="dockSteps">
        <button aria-label="Previous year" title="Previous year (←)" disabled={year <= first} onClick={() => choose(year - 1)}>
          <ChevronLeft size={19} />
        </button>
        <button aria-label="Next year" title="Next year (→)" disabled={year >= present} onClick={() => choose(year + 1)}>
          <ChevronRight size={19} />
        </button>
      </div>
      <p className="srOnly" aria-live="polite">
        {spoken}
      </p>
    </div>
  )
}
