'use client'
import { useEffect, useState, type KeyboardEvent } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { first, moments, present } from '@/content/village'

export type Period = 'past' | 'present' | 'future'
const periods: [Period, string][] = [
  ['past', 'Past'],
  ['present', 'Present'],
  ['future', 'Future'],
]
const marks = moments.filter((m) => m.year >= first && m.year <= present)
const place = (y: number) => ((y - first) / (present - first)) * 100 + '%'
const clamp = (y: number) => Math.min(present, Math.max(first, y))

/**
 * The Village's one control for time, pinned along the bottom of the map: the period, the year, a
 * scrubber marked with storms, land sales and building events, and a step either way. Left and right
 * step a year from anywhere in the dock; Home and End go to 1925 and today.
 */
export function TimeDock({
  year,
  period,
  count,
  onYear,
  onPeriod,
}: {
  year: number
  period: Period
  /** Buildings standing in the year, for the spoken summary. */
  count: number
  onYear: (year: number) => void
  onPeriod: (period: Period) => void
}) {
  const future = period === 'future'
  const label = future ? 'Proposed' : year === present ? 'Today' : String(year)
  // Spoken once the year settles, so a drag is not read out year by year.
  const [spoken, setSpoken] = useState('')
  const summary = future
    ? 'Future. Today’s buildings and any development proposed on record.'
    : `${year === present ? `Today, ${year}` : year}. ${count ? `${count} ${count === 1 ? 'building' : 'buildings'}` : 'No buildings yet'}.`
  useEffect(() => {
    const timer = setTimeout(() => setSpoken(summary), 350)
    return () => clearTimeout(timer)
  }, [summary])
  function key(e: KeyboardEvent<HTMLDivElement>) {
    // The slider steps on its own; elsewhere in the dock the same keys move the year.
    if ((e.target as HTMLElement).matches('input[type=range]') || e.altKey || e.ctrlKey || e.metaKey) return
    const to =
      e.key === 'ArrowLeft' ? year - 1 : e.key === 'ArrowRight' ? year + 1 : e.key === 'Home' ? first : e.key === 'End' ? present : undefined
    if (to === undefined) return
    e.preventDefault()
    if (clamp(to) !== year || future) onYear(clamp(to))
  }
  return (
    <div className="timeDock" role="group" aria-label="The Village through time" onKeyDown={key} data-period={period}>
      <div className="dockModes" role="group" aria-label="Period">
        {periods.map(([key, title]) => (
          <button key={key} aria-pressed={period === key} onClick={() => onPeriod(key)}>
            {title}
          </button>
        ))}
      </div>
      <output className="dockYear" htmlFor="village-year">
        {label}
      </output>
      <div className="dockTrack">
        <div className="ticks" aria-hidden="true">
          {marks.map((m) => (
            <i key={m.id} className={m.kind} style={{ left: place(m.year) }} />
          ))}
        </div>
        <input
          id="village-year"
          type="range"
          aria-label="Year"
          aria-valuetext={future ? 'Future, proposed' : year === present ? `Today, ${year}` : String(year)}
          min={first}
          max={present}
          step={1}
          value={year}
          onChange={(e) => onYear(Number(e.target.value))}
        />
        <div className="dockLegend" aria-hidden="true">
          <span className="dockScale">
            {[first, 1950, 1975, 2000, present].map((y) => (
              <span key={y} style={{ left: place(y) }}>
                {y === present ? 'Today' : y}
              </span>
            ))}
          </span>
          <span className="dockKey">
            <i className="storm" /> Storm <i className="sale" /> Land sale <i className="building" /> Building
          </span>
        </div>
      </div>
      <div className="dockSteps">
        <button aria-label="Previous year" title="Previous year (←)" disabled={year <= first} onClick={() => onYear(clamp(year - 1))}>
          <ChevronLeft size={19} />
        </button>
        <button aria-label="Next year" title="Next year (→)" disabled={year >= present} onClick={() => onYear(clamp(year + 1))}>
          <ChevronRight size={19} />
        </button>
      </div>
      <p className="srOnly" aria-live="polite">
        {spoken}
      </p>
    </div>
  )
}
