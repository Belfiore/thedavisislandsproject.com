'use client'
import Link from 'next/link'
import { useState } from 'react'
import { houseBySlug, houseHref, timeline, type TimelineEvent } from '@/content/houses'
import { shortTitle } from './parts'

const eras = [
  { key: 'build', label: 'Building the islands', from: 1924, until: 1927 },
  { key: 'bust', label: 'After the bust', from: 1927, until: 1989 },
  { key: 'listed', label: 'National Register', from: 1989, until: 2015 },
  { key: 'loss', label: 'The losses', from: 2015, until: 2027 },
]
const eraOf = (e: TimelineEvent) => eras.find((era) => e.year >= era.from && e.year < era.until)!

// The ribbon spends its width where the events are: the boom years wide, the quiet decades folded.
const segments = [
  { from: 1924, until: 1927, width: 50 },
  { from: 1927, until: 1931, width: 12 },
  { gap: true, width: 4 },
  { from: 1989, until: 1990, width: 6 },
  { gap: true, width: 4 },
  { from: 2015, until: 2026, width: 24 },
] as const
/** A date's place on the ribbon, as a percentage of its width. */
export function ribbonAt(start: string) {
  const [y, m = 6, d = 15] = start.split('-').map(Number)
  const t = y + (m - 1) / 12 + (d - 1) / 365
  let left = 0
  for (const s of segments) {
    if ('gap' in s) {
      left += s.width
      continue
    }
    if (t < s.until) return left + (Math.max(0, t - s.from) / (s.until - s.from)) * s.width
    left += s.width
  }
  return 100
}
const ticks = [1924, 1925, 1926, 1927, 1989, 2015, 2020, 2025]

/** The program's dated milestones, 1924 to 2025, from research's timeline. */
export function Timeline() {
  const [era, setEra] = useState('')
  const [picked, setPicked] = useState<string>()
  const shown = timeline.filter((e) => !era || eraOf(e).key === era)
  function pick(id: string) {
    setPicked(id)
    setEra('')
    requestAnimationFrame(() => document.getElementById('event-' + id)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
  }
  return (
    <div className="houseTimeline">
      <div className="ribbon" aria-hidden="true">
        <div className="ribbonTrack">
          {segments.map((s, i) => (
            <span key={i} className={'gap' in s ? 'ribbonGap' : 'ribbonSpan'} style={{ width: s.width + '%' }} />
          ))}
        </div>
        {ticks.map((y) => (
          <span key={y} className="ribbonTick" style={{ left: ribbonAt(String(y) + '-01-01') + '%' }}>
            {y}
          </span>
        ))}
        {timeline.map((e) => (
          <button
            key={e.id}
            tabIndex={-1}
            className={'ribbonDot ' + eraOf(e).key + (picked === e.id ? ' picked' : '')}
            style={{ left: ribbonAt(e.start) + '%' }}
            title={e.label + ': ' + e.title}
            onClick={() => pick(e.id)}
          />
        ))}
      </div>
      <div className="pills eraPills" role="group" aria-label="Show a period">
        <button aria-pressed={!era} onClick={() => setEra('')}>
          All {timeline.length}
        </button>
        {eras.map((x) => (
          <button key={x.key} aria-pressed={era === x.key} onClick={() => setEra(x.key)}>
            {x.label}
          </button>
        ))}
      </div>
      <ol className="eventList">
        {shown.map((e) => (
          <li key={e.id} id={'event-' + e.id} className={eraOf(e).key + (picked === e.id ? ' picked' : '')}>
            <time dateTime={e.start}>{e.label}</time>
            <div>
              <p>{e.title}</p>
              {!!e.houses.length && (
                <p className="eventHouses">
                  {e.houses.map((slug) => {
                    const h = houseBySlug(slug)!
                    return (
                      <Link key={slug} href={houseHref(h)}>
                        {h.address}
                      </Link>
                    )
                  })}
                </p>
              )}
              <p className="eventSources">
                {e.sources.map((id) => (
                  <a key={id} href={'#' + id}>
                    {shortTitle(id)}
                  </a>
                ))}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
