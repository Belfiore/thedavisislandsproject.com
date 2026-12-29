'use client'
// The island atlas through time: the timeline along the bottom of the map, the note over the map
// that says what kind of land is drawn, and the year panel in the sidebar that says what it rests on.
// All three read src/content/island-state.ts, so they can never disagree with the map.
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, Clock3 } from 'lucide-react'
import { YearRuler, type RulerHandle } from '@/components/year-ruler'
import { markText } from '@/components/ruler-motion'
import { dayAt, otherDay, reading, skyOf, sliderStep, spoken, type Showing } from './day-clock'
import { eventLine, eventsAt } from './calendar'
import {
  documentedYears,
  firstYear,
  geoClaim,
  geoFeature,
  geoFeatures,
  geoSource,
  islandState,
  landLabel,
  lastYear,
  outlineYear,
  type GeoClaim,
  type GeoFeature,
  type IslandState,
  type LandStatus,
} from '@/content/island-state'
import { sources as catalogSources } from '@/content/evidence'
import spatial from '@/content/spatial.generated.json'
import { Reveal, ViewSources, type SourceLink } from '@/components/reveal'
import { directoryCount, lotConflictText, outlineMethod, plainTitle, statementText, usDate } from '@/content/island-copy'
import {
  buildoutSources,
  builtRange,
  directoryCounts,
  directoryCountsBy,
  lotSnapshots,
  lotSpanAt,
  lotStep,
  lotTotal,
  type LotSpan,
} from '@/content/buildout'

const clamp = (y: number) => Math.min(lastYear, Math.max(firstYear, y))
const yearText = (y: number) => (y === lastYear ? 'Today' : String(y))
const outlineYears = new Set(geoFeatures.filter((f) => f.role === 'land').map(outlineYear))
/**
 * The years with a dated record, as the ruler marks them. A year that follows a marked year is written as its last
 * two figures, and the ruler names its button by them and then by the year: "82: 1982".
 */
const written = markText(documentedYears)
const recordMarks = documentedYears.map((y, i) => ({
  year: y,
  kinds: [outlineYears.has(y) ? 'map' : 'event'],
  text: y === lastYear ? 'Today' : written[i],
  name: yearText(y),
  title: outlineYears.has(y) ? 'A map of the land from this year' : 'A record from this year',
}))
const acres = (n: number) => Math.round(n).toLocaleString('en-US')

/** The word or two for the land of a year. */
export const statusWord: Record<LandStatus, string> = {
  observed: 'Mapped',
  carried: 'From the last map',
  dredging: 'Being made',
  inferred: 'Pieced together',
  today: 'Today',
}
/**
 * The island's control for time, along the bottom of the map: every year from the 1879 chart to
 * today on one long ruler (components/year-ruler.tsx) that slides under a marker, with the years
 * that have a dated record marked on it and a step either way to the last or the next of them. Left
 * and right step a year; Page Up goes back to the last record and Page Down on to the next; Home
 * and End go to 1879 and today. The chosen year is read out once it settles.
 */
export function IslandDock({
  ruler,
  year,
  onYear,
  onRecord,
}: {
  /** The page's hold on the ruler, to stop a throw when it goes to a year itself. */
  ruler: RefObject<RulerHandle | null>
  year: number
  onYear: (year: number) => void
  onRecord: (year: number) => void
}) {
  const state = islandState(year)
  const [spoken, setSpoken] = useState('')
  const standing = state.landmarks.filter((l) => l.shown === 'standing').length
  const summary = state.land
    ? `${yearText(year)}. ${statusWord[state.land.status]}: ${landLabel(state.land)}. ${standing} landmarks standing.`
    : yearText(year)
  useEffect(() => {
    const timer = setTimeout(() => setSpoken(summary), 350)
    return () => clearTimeout(timer)
  }, [summary])
  /** A year chosen beside the ruler is the last word, also while the ruler still runs from a throw. */
  function choose(to: number, how = onRecord) {
    ruler.current?.stop()
    how(to)
  }
  function key(e: KeyboardEvent<HTMLDivElement>) {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const slider = (e.target as HTMLElement).matches('input[type=range]')
    const to =
      e.key === 'PageUp'
        ? state.previous
        : e.key === 'PageDown'
          ? state.next
          : slider
            ? undefined
            : e.key === 'ArrowLeft'
              ? year - 1
              : e.key === 'ArrowRight'
                ? year + 1
                : e.key === 'Home'
                  ? firstYear
                  : e.key === 'End'
                    ? lastYear
                    : undefined
    if (to === undefined) return
    // Also where there is no record further on: the browser's own Page Up would jump fifteen years.
    e.preventDefault()
    if (to !== null && clamp(to) !== year) choose(clamp(to), e.key.startsWith('Page') ? onRecord : onYear)
  }
  return (
    <div className="timeDock islandDock" role="group" aria-label="Davis Islands through time" onKeyDown={key} data-status={state.land?.status}>
      <button
        className="dockRecord"
        aria-label={state.previous ? `Previous dated record, ${yearText(state.previous)}` : 'No earlier record'}
        title="Back to the last marked year (Page Up)"
        disabled={!state.previous}
        onClick={() => state.previous && choose(state.previous)}
      >
        <ChevronLeft size={19} />
      </button>
      <div className="dockTrack">
        <YearRuler
          ref={ruler}
          id="island-year"
          first={firstYear}
          last={lastYear}
          year={year}
          marks={recordMarks}
          text={yearText(year)}
          valueText={year === lastYear ? `Today, ${year}` : `End of ${year}`}
          onYear={onYear}
          onMark={onRecord}
          marksLabel="Years with dated records"
        />
        <div className="dockLegend" aria-hidden="true">
          <span className="dockKey">
            <span>
              <i className="map" /> Map of the land
            </span>
            <span>
              <i className="event" /> Other records
            </span>
          </span>
        </div>
      </div>
      <button
        className="dockRecord"
        aria-label={state.next ? `Next dated record, ${yearText(state.next)}` : 'No later record'}
        title="On to the next marked year (Page Down)"
        disabled={!state.next}
        onClick={() => state.next && choose(state.next)}
      >
        <ChevronRight size={19} />
      </button>
      <p className="srOnly" aria-live="polite">
        {spoken}
      </p>
    </div>
  )
}

/** The land drawn for an earlier year, as swatches. The layers' own keys are under their switches (map-layers.tsx). */
function Key({ state, compare }: { state: IslandState; compare: boolean }) {
  const land = state.land!
  const items: [string, string][] = []
  if (land.status === 'dredging') items.push(['muted', 'Natural islands'])
  else items.push([land.status === 'inferred' ? 'inferred' : 'land', 'Land'])
  if (land.making.length) items.push(['making', 'Being made'])
  if (land.changes.some((c) => c.kind === 'gained')) items.push(['gained', 'Made by the next map'])
  if (land.changes.some((c) => c.kind === 'lost')) items.push(['lost', 'Water by the next map'])
  if (land.plan) items.push(['plan', '1927 plan'])
  if (state.bridges.length) items.push(['bridge', state.bridges.some((b) => b.bridge.geometry_class === 'location_marker') ? 'Bridge, roughly placed' : 'Bridge'])
  if (compare) items.push(['today', 'Today’s coast'])
  return (
    <ul className="landKey">
      {items.map(([kind, text]) => (
        <li key={kind}>
          <i className={kind} aria-hidden="true" />
          {text}
        </li>
      ))}
    </ul>
  )
}

/**
 * The note over the map in an earlier year: the year, the kind of land drawn and the key to its
 * hatching. Today's island needs none. How closely the shore is known is in the year panel. The switches
 * for what is drawn on it are in the sidebar (map-layers.tsx). On a phone
 * it is not over the map: the Time sheet has the year panel, which holds the same and the key.
 */
export function LandNote({ year, compare }: { year: number; compare: boolean }) {
  const state = islandState(year)
  const land = state.land
  if (!land || land.status === 'today') return null
  return (
    <div className="mapNote landNote" data-status={land.status} data-land={land.solid.id}>
      <b>
        {yearText(year)} · {statusWord[land.status]}
      </b>
      <span>{landLabel(land)}</span>
      <Key state={state} compare={compare} />
    </div>
  )
}

const known = new Map([...buildoutSources, ...catalogSources].map((s) => [s.id, s]))
/** The sources behind an outline, a count or a statement: the catalog's, or the map scans'. */
const sourceLinks = (ids: string[]): SourceLink[] =>
  [...new Set(ids)].flatMap((id) => {
    const s = known.get(id) ?? geoSource(id)
    if (!s) return []
    return {
      id,
      title: plainTitle(s.title),
      href: s.href.startsWith('https:') ? s.href : '/sources#' + id,
      detail: s.date && !s.title.includes(s.date.slice(0, 4)) ? s.date.slice(0, 4) : undefined,
    }
  })

const dateOf = (c: GeoClaim) => {
  if (!c.start) return ''
  const [y, m, d] = c.start.split('-')
  if (c.precision === 'range' && c.end) return `${y} to ${c.end.slice(0, 4)}`
  if (!m) return y
  const month = new Date(Date.UTC(+y, +m - 1, 1)).toLocaleString('en-US', { month: 'long', timeZone: 'UTC' })
  return d ? `${month} ${+d}, ${y}` : `${month} ${y}`
}
function Statement({ claim }: { claim: GeoClaim }) {
  const date = dateOf(claim)
  return (
    <li className="statement" data-claim-id={claim.id} data-evidence={claim.evidence_class}>
      {date && <small>{date}</small>}
      <span>{statementText[claim.id] ?? claim.value}</span>
    </li>
  )
}

/** The sentence that says what the land of a year is drawn from. */
function lead(state: IslandState): ReactNode {
  const land = state.land!
  const f = land.solid
  const next = land.next
  const nextYear = next ? (next.role === 'land' ? outlineYear(next) : +next.start!.slice(0, 4)) : null
  switch (land.status) {
    case 'today':
      return 'Today’s shoreline comes from a 2025 laser survey, and the buildings are the City of Tampa’s outlines at their measured heights.'
    case 'observed':
      return f.map_date
        ? `The land as it stood in ${outlineYear(f)}, from a map of ${f.map_date}.`
        : 'The natural islands, before any dredging.'
    case 'carried':
      return `We have no map from ${state.year}, so this is the land as it stood in ${outlineYear(f)}.${
        land.changes.length ? ` Hatching marks what had changed by the next map${nextYear ? `, of ${nextYear}` : ''}.` : ''
      }`
    case 'dredging':
      return 'The islands were being dredged and filled. The map shows the natural islands in a muted color, the land made by 1928 hatched, and the 1927 plan as a dashed line.'
    case 'inferred':
      return `We have no map of the land between 1928 and 1941. This is the island on the 1942 map, without the pieces missing from the 1927 plan.${
        land.making.length ? ' Those pieces are hatched from June 1934, when land was being made for the airport.' : ''
      }`
  }
}

const n = (x: number) => x.toLocaleString('en-US')
/**
 * The lots of a year: in a year with an aerial photograph, how many of today's lots held a building.
 * Between two photographs, the earlier one as drawn and how many more the next shows; after the
 * last, the last. Before the first, nothing. How the lots were read is folded beneath.
 */
function Lots({ year, span }: { year: number; span: LotSpan | null }) {
  if (!span) return null
  const reading = lotSnapshots[span.at]
  const { built, vacant, unclear, notRead } = reading.counts
  const next = span.kind === 'between' ? lotSnapshots[span.next] : undefined
  const [low, high] = builtRange(reading.counts)
  const taken = usDate(reading.when)
  return (
    <div className="yearLots" data-lots={reading.id} data-next={next?.id} data-span={span.kind}>
      <h3>Built lots in {span.kind === 'reading' ? year : reading.years[0]}</h3>
      {span.kind === 'reading' ? (
        <p className="yearLotsCount" data-claim-id={reading.claim.id}>
          <b>
            {n(low)} to {n(high)}
          </b>{' '}
          of today’s {n(lotTotal(reading.counts))} lots held a building
        </p>
      ) : (
        <p>
          {next ? `We have no aerial photograph of ${year}` : 'This is the last aerial photograph we have read'}, so the map
          shows the lots as they were in {reading.years[0]}. <b>{n(next ? lotStep(span.at)!.kept : built)}</b> had a building.
        </p>
      )}
      {next && (
        <p className="yearLotsCount">
          <b>{n(lotStep(span.at)!.gained)}</b> more had one by {usDate(next.when)}, drawn in gold.
        </p>
      )}
      <Reveal label="How the lots were counted">
        <p>
          The lots were read from an aerial photograph ({reading.image}, {taken}): {n(built)} built, {n(vacant)} empty and{' '}
          {n(unclear)} too hard to read{notRead ? `, including ${notRead} large parcels that were left out` : ''}.
        </p>
        <p>
          A computer model did the reading. It agreed with lots read by eye {reading.agreement}% of the time. The photograph
          was lined up with today’s street corners to within about {Math.round(reading.registration_m)} m. The map uses today’s lot lines
          and does not show the shape of any building. The photograph itself is not shown here.
        </p>
        {reading.conflicts.map((c) => (
          <p key={c.id} className="yearLotsConflict" data-conflict-id={c.id}>
            {lotConflictText[c.id] ?? c.title}
          </p>
        ))}
      </Reveal>
      <ViewSources items={sourceLinks([...reading.claim.source_refs, ...(next?.claim.source_refs ?? [])])} />
    </div>
  )
}

/** The city directories' island-wide counts, 1931 to 1961, to the year shown. */
const lastCount = directoryCounts.at(-1)?.year ?? 0
const countsUntil = lotSnapshots.find((r) => r.years[0] > lastCount)?.years[0] ?? lastYear
function Directories({ year }: { year: number }) {
  const rows = directoryCountsBy(year)
  if (!rows.length || year >= countsUntil) return null
  return (
    <div className="yearDirectories" data-directories={rows.length}>
      <h3>Counted in the city directories</h3>
      <ul>
        {rows.map((r, i) => (
          <li key={r.year} className={i === rows.length - 1 ? 'latest' : undefined} data-claim-id={r.claims[0]}>
            <b>{r.year}</b> <span>{directoryCount(r.count)}</span>
          </li>
        ))}
      </ul>
      <ViewSources items={sourceLinks(rows.flatMap((r) => r.sources))}>
        <p>
          Rodney Kite-Powell made these counts from the Tampa city directories. They count listed addresses, so they do not
          match the lots on the map.
        </p>
      </ViewSources>
    </div>
  )
}

/** The year panel: what Davis Islands was in the year shown. How it is drawn, and from what, is folded. */
export function YearPanel({ year, compare, children }: { year: number; compare: boolean; children?: ReactNode }) {
  const state = islandState(year)
  const land = state.land
  if (!land) return null
  const standing = state.landmarks.filter((l) => l.shown === 'standing')
  const unsure = standing.filter((l) => l.ground === 'water')
  const changed = state.landmarks.filter((l) => l.changed)
  // Statements: the dredging, the inferred land and the airport works while they last, a bridge in
  // the year it opened or closed, and anything dated within the year.
  const features: GeoFeature[] = [
    ...(land.transition ? [land.transition] : []),
    ...(land.status === 'inferred' ? [land.solid] : []),
    ...land.making.filter((m) => m.role === 'zone'),
    ...state.bridges.filter((b) => b.opened).map((b) => b.bridge),
    ...state.bridgesEnded,
  ]
  const ids = [...new Set([...features.flatMap((f) => f.claims ?? []), ...state.claims.map((c) => c.id)])]
  const statements = ids.map(geoClaim).sort((a, b) => (a.start ?? '').localeCompare(b.start ?? ''))
  const drawnFrom = [land.solid, ...land.making, ...(land.plan ? [land.plan] : []), ...land.changes]
  const sourceIds = [...new Set(drawnFrom.flatMap((f) => f.source_refs ?? []))].filter((id) => !id.startsWith('research/'))
  const today = land.status === 'today'
  return (
    <section className="yearPanel" aria-labelledby="yearPanelTitle" data-status={land.status}>
      <p className="eyebrow">{today ? 'Davis Islands today' : `Davis Islands at the end of ${year}`}</p>
      <h2 id="yearPanelTitle">{today ? 'Today’s island' : landLabel(land)}</h2>
      <p className="yearLead">{lead(state)}</p>
      {!today && (
        <div className="yearKey">
          <Key state={state} compare={compare} />
        </div>
      )}
      <p className="yearFact">
        {land.status === 'dredging' ? (
          <>
            The two natural islands came to about <b>{acres(land.acres)} acres</b>.
          </>
        ) : (
          <>
            Davis Islands {today ? 'is' : 'was'} about <b>{acres(land.acres)} acres</b>
            {land.madeAcres !== null && !today && `, with ${acres(land.madeAcres)} of them made since 1921`}.
          </>
        )}
      </p>
      {standing.length > 0 && !today && (
        <p className="yearFact">
          <b>{standing.length}</b> of the {state.landmarks.length} landmarks on our map {standing.length === 1 ? 'was' : 'were'} standing.
        </p>
      )}
      {(state.bridges.some((b) => b.opened) || state.bridgesEnded.length > 0 || changed.length > 0 || land.changes.length > 0) && (
        <ul className="yearChanges">
          {state.bridges
            .filter((b) => b.opened)
            .map((b) => (
              <li key={b.bridge.id} data-bridge={b.bridge.id}>
                Opened: {b.bridge.title}
              </li>
            ))}
          {state.bridgesEnded.map((b) => (
            <li key={b.id} data-bridge={b.id}>
              Replaced: {b.title}
            </li>
          ))}
          {changed.map((l) => (
            <li key={l.landmark.slug} data-landmark={l.landmark.slug}>
              {l.landmark.year_demolished === year ? 'Demolished' : 'Built or opened'}: {l.landmark.name}
            </li>
          ))}
          {land.changes.map((c) => (
            <li key={c.id} data-change={c.id}>
              {c.kind === 'gained' ? 'Made' : 'Lost to water'} by {outlineYear(geoFeature(c.to!))}: {acres(c.area_acres ?? 0)} acres in {c.pieces.length}{' '}
              {c.pieces.length === 1 ? 'place' : 'places'}
            </li>
          ))}
        </ul>
      )}
      {!today && year >= 1928 && <Lots year={year} span={lotSpanAt(year)} />}
      {!today && <Directories year={year} />}
      {statements.length > 0 && (
        <>
          <h3>What the records say</h3>
          <ul className="yearStatements">
            {statements.map((c) => (
              <Statement key={c.id} claim={c} />
            ))}
          </ul>
        </>
      )}
      {children}
      <Reveal label={today ? 'How the map is drawn' : 'How this year is drawn'} className="yearMethod">
        <p>The shoreline is drawn to within about {land.uncertainty} m. Acres are measured from the outline drawn.</p>
        {land.status === 'dredging' && (
          <p>
            The hatched land is about {acres(land.making[0]?.area_acres ?? 0)} acres, all that had been made by 1928. We have no
            outline of how far the work had come in {year}.
          </p>
        )}
        {unsure.map((l) => (
          <p key={l.landmark.slug} data-landmark={l.landmark.slug}>
            {l.landmark.name} was here by {year}, though the outline drawn here shows water at its spot.
          </p>
        ))}
        {!today && (
          <p>
            Each year is drawn as it stood on December 31, from the last map made by then. We know the shapes and heights of
            the buildings only for today, so earlier years show landmarks as pins and, from November 1938, the lots that had a
            building.
          </p>
        )}
        {[land.solid, ...(land.plan ? [land.plan] : [])].map(
          (f) => outlineMethod[f.id] && <p key={f.id}>{outlineMethod[f.id]}</p>,
        )}
        {land.plan && (
          <p>
            Where it fits, the dashed line is within about {land.plan.positional_uncertainty_m} m ({spatial.rms} m RMS on the
            closest 70% of the shore, {spatial.allRms} m across all points).
          </p>
        )}
      </Reveal>
      <ViewSources items={sourceLinks([...sourceIds, ...statements.flatMap((c) => c.source_refs)])}>
        {statements.some((c) => c.evidence_class === 'unverified_assertion') ? (
          <p>Some of the statements above have not been checked against an original record.</p>
        ) : undefined}
      </ViewSources>
    </section>
  )
}

/** Along the slider's track, `share` of the way from midnight to midnight, where the thumb's middle stands. */
const along = (share: number) => `calc(var(--thumb) / 2 + (100% - var(--thumb)) * ${share.toFixed(4)})`

/**
 * The time of day, apart from the years: one bar at the top left of the map, or on a phone in the Time sheet, with
 * the time, a slider through the day and "Now". Nothing opens. It is shown only while the year is
 * today's.
 *
 * It changes only what time the map is drawn at: the slider holds the clock at an instant, and "Now"
 * lets it follow the real time in Tampa again. The date is the address's (`?at=`), or today's, and
 * is written beside the time only where it is not today. Every time shown is the island's own clock,
 * and the part of the day, sunrise and sunset are worked out for the date (sun-times.ts): the track
 * is coloured by them. On the slider, left and right move five minutes, Page Up and Page Down an
 * hour, Home and End go to the ends of the day. With `still` there is no map to light, and it is a
 * line of text.
 */
export function DayClock({
  showing,
  now,
  still,
  onShow,
}: {
  /** The time the map is drawn at: a chosen one, the real one, or none under the fixed sun (`?at=fixed`). */
  showing: Showing
  /** The real instant: where "today" is, and the twelve months either side that may be chosen. */
  now: number
  still?: boolean
  onShow: (next: Showing) => void
}) {
  const at = showing.mode === 'held' ? showing.at : now
  const live = showing.mode === 'live'
  const fixed = showing.mode === 'fixed'
  // What was shown when a finger came down on the slider: a swipe that turns out to be the page's gives it back.
  const before = useRef(showing)
  const [said, setSaid] = useState('')
  const read = reading(at)
  const date = otherDay(at, now)
  const hold = (minutes: number, step = false) => onShow({ mode: 'held', at: dayAt(at, minutes, now, step) })
  const on = eventsAt(at)
  // The time is read out when it settles, and once when the map goes live: not every minute after.
  const settled = live ? -1 : Math.floor(at / 60000)
  useEffect(() => {
    if (fixed) return
    const timer = setTimeout(() => setSaid(spoken(live ? Date.now() : at, live)), 350)
    return () => clearTimeout(timer)
    // `at` moves every minute while live; `settled` does not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settled, live, fixed])
  const events = on.length > 0 && (
    <div className="dayEvents">
      {on.map((event) => (
        <p key={event.id} className="dayEvent" role={still ? undefined : 'status'}>
          {eventLine(event)}
        </p>
      ))}
    </div>
  )
  if (still)
    return (
      <div className="dayClock dayStill" role="group" aria-label="Time of day in Tampa">
        <p className="dayBar">
          <Clock3 size={16} aria-hidden="true" /> {read.time} in Tampa · {read.phase}
        </p>
        {events}
      </div>
    )
  function key(e: KeyboardEvent<HTMLInputElement>) {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const m = read.minutes
    const snap = (to: number) => Math.round(to / sliderStep) * sliderStep
    const to =
      e.key === 'ArrowLeft' || e.key === 'ArrowDown'
        ? snap(m - sliderStep)
        : e.key === 'ArrowRight' || e.key === 'ArrowUp'
          ? snap(m + sliderStep)
          : e.key === 'PageDown'
            ? m - 60
            : e.key === 'PageUp'
              ? m + 60
              : e.key === 'Home'
                ? 0
                : e.key === 'End'
                  ? 1439
                  : undefined
    if (to === undefined) return
    e.preventDefault()
    hold(to, true)
  }
  const sky = skyOf(read)
    .map((stop) => `${stop.colour} ${along(stop.share)}`)
    .join(', ')
  return (
    <div className="dayClock" role="group" aria-label="Time of day in Tampa" data-mode={fixed ? 'fixed' : live ? 'live' : 'held'}>
      <div className="dayBar">
        {/* A date in another year is the longest thing written here. Not read out by itself: live, it would
            speak every minute, and the slider and the line below say it when it is chosen. */}
        <output className={date?.includes(',') ? 'dayRead long' : 'dayRead'} htmlFor="time-of-day" aria-live="off">
          <span className="dayTime">{fixed ? 'Fixed light' : read.time}</span>
          <span className="dayPart">
            <span className="dayPhase">{fixed ? 'No time of day' : read.phase}</span>
            {!fixed && date && <span className="dayDate">{date}</span>}
          </span>
        </output>
        <input
          id="time-of-day"
          className="daySlider"
          type="range"
          aria-label="Time of day"
          aria-valuetext={fixed ? 'Fixed light, no time of day' : `${read.time}, ${read.phase}${date ? ', ' + date : ''}`}
          title={read.sunrise && read.sunset && !fixed ? `Sunrise ${read.sunrise}, sunset ${read.sunset}` : undefined}
          min={0}
          max={1439}
          step={1}
          value={read.minutes}
          style={{ '--sky': fixed ? undefined : `linear-gradient(90deg, ${sky})` } as CSSProperties}
          onKeyDown={key}
          onPointerDown={() => (before.current = showing)}
          onPointerCancel={() => onShow(before.current)}
          // To the nearest five minutes, as the arrow keys go.
          onChange={(e) => hold(Math.round(Number(e.target.value) / sliderStep) * sliderStep)}
        />
        <button className="dayNow" aria-pressed={live} aria-label="Now: follow the time in Tampa" title="Follow the time in Tampa" onClick={() => onShow({ mode: 'live' })}>
          Now
        </button>
      </div>
      {events}
      <p className="srOnly" aria-live="polite">
        {said}
      </p>
    </div>
  )
}
