'use client'
// The island atlas through time: the timeline along the bottom of the map, the note over the map
// that says what kind of land is drawn, and the year panel in the sidebar that says what it rests on.
// All three read src/content/island-state.ts, so they can never disagree with the map.
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, Clock3 } from 'lucide-react'
import { atMinutes, instantOf, shiftDays, wallOf, yearAround } from './clock'
import { reading, sliderStep, spoken } from './day-clock'
import { illustrative } from './day-rhythm'
import { eventLine, eventsAt } from './calendar'
import { quickPicks } from './sun-times'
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

const percent = (y: number) => ((y - firstYear) / (lastYear - firstYear)) * 100 + '%'
const clamp = (y: number) => Math.min(lastYear, Math.max(firstYear, y))
const yearText = (y: number) => (y === lastYear ? 'Today' : String(y))
const outlineYears = new Set(geoFeatures.filter((f) => f.role === 'land').map(outlineYear))
const acres = (n: number) => Math.round(n).toLocaleString('en-US')

/** The one word for the land of a year. */
export const statusWord: Record<LandStatus, string> = {
  observed: 'Mapped',
  carried: 'Carried from the last map',
  dredging: 'Being made',
  inferred: 'Inferred',
  today: 'Today',
}
const evidenceLabel: Record<string, string> = {
  verified_primary_fact: 'Primary record',
  corroborated_fact: 'Corroborated',
  interpretation: 'Interpretation',
  estimate: 'Approximate',
  unverified_assertion: 'Unverified',
}

/**
 * The island's control for time, along the bottom of the map: every year from the 1879 chart to
 * today on one scrubber, with a step either way to the previous or next year that has a dated
 * record. Left and right step a year; Page Up and Page Down jump between records; Home and End go
 * to 1879 and today. The chosen year is read out once it settles.
 */
export function IslandDock({ year, onYear, onRecord }: { year: number; onYear: (year: number) => void; onRecord: (year: number) => void }) {
  const state = islandState(year)
  const [spoken, setSpoken] = useState('')
  const standing = state.landmarks.filter((l) => l.shown === 'standing').length
  const summary = state.land
    ? `${yearText(year)}. ${statusWord[state.land.status]}: ${landLabel(state.land)}. ${standing} of the catalogued landmarks standing.`
    : yearText(year)
  useEffect(() => {
    const timer = setTimeout(() => setSpoken(summary), 350)
    return () => clearTimeout(timer)
  }, [summary])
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
    if (to === undefined || to === null) return
    e.preventDefault()
    if (clamp(to) !== year) (e.key.startsWith('Page') ? onRecord : onYear)(clamp(to))
  }
  return (
    <div className="timeDock islandDock" role="group" aria-label="Davis Islands through time" onKeyDown={key} data-status={state.land?.status}>
      <button
        className="dockRecord"
        aria-label={state.previous ? `Previous dated record, ${yearText(state.previous)}` : 'No earlier record'}
        title="Previous dated record (Page Up)"
        disabled={!state.previous}
        onClick={() => state.previous && onRecord(state.previous)}
      >
        <ChevronLeft size={19} />
      </button>
      <output className="dockYear" htmlFor="island-year">
        {yearText(year)}
      </output>
      <div className="dockTrack">
        <div className="ticks" aria-hidden="true">
          {documentedYears.map((y) => (
            <i key={y} className={outlineYears.has(y) ? 'map' : 'event'} style={{ left: percent(y) }} />
          ))}
        </div>
        <input
          id="island-year"
          type="range"
          aria-label="Year"
          aria-valuetext={year === lastYear ? `Today, ${year}` : `End of ${year}`}
          min={firstYear}
          max={lastYear}
          step={1}
          value={year}
          onChange={(e) => onYear(Number(e.target.value))}
        />
        <div className="dockLegend" aria-hidden="true">
          <span className="dockScale">
            {[firstYear, 1900, 1925, 1950, 1975, 2000, lastYear].map((y) => (
              <span key={y} style={{ left: percent(y) }}>
                {yearText(y)}
              </span>
            ))}
          </span>
          <span className="dockKey">
            <i className="map" /> Dated map of the land <i className="event" /> Dated record
          </span>
        </div>
      </div>
      <button
        className="dockRecord"
        aria-label={state.next ? `Next dated record, ${yearText(state.next)}` : 'No later record'}
        title="Next dated record (Page Down)"
        disabled={!state.next}
        onClick={() => state.next && onRecord(state.next)}
      >
        <ChevronRight size={19} />
      </button>
      <p className="srOnly" aria-live="polite">
        {spoken}
      </p>
    </div>
  )
}

/** Buttons for the years with a dated record, above the dock. */
export function RecordYears({ year, onRecord }: { year: number; onRecord: (year: number) => void }) {
  // Where the strip scrolls (a phone, a narrow window), the year chosen is kept in view.
  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = strip.current
    const on = el?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!el || !on || el.scrollWidth <= el.clientWidth) return
    el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2
  }, [year])
  return (
    <div className="years recordYears" role="group" aria-label="Years with dated records" ref={strip}>
      {documentedYears.map((y) => (
        <button key={y} aria-pressed={year === y} data-map={outlineYears.has(y) || undefined}
          title={outlineYears.has(y) ? 'Dated map of the land' : undefined}
          onClick={() => onRecord(y)}>
          {yearText(y)}
        </button>
      ))}
    </div>
  )
}

/** The land drawn for an earlier year, as swatches. The layers' own keys are under their switches (map-layers.tsx). */
function Key({ state, compare }: { state: IslandState; compare: boolean }) {
  const land = state.land!
  const items: [string, string][] = []
  if (land.status === 'dredging') items.push(['muted', 'Natural islands'])
  else items.push([land.status === 'inferred' ? 'inferred' : 'land', land.status === 'inferred' ? 'Inferred land' : 'Land'])
  if (land.making.length) items.push(['making', 'Being made'])
  if (land.changes.some((c) => c.kind === 'gained')) items.push(['gained', 'Made by the next map'])
  if (land.changes.some((c) => c.kind === 'lost')) items.push(['lost', 'Water by the next map'])
  if (land.plan) items.push(['plan', '1927 plan'])
  if (state.bridges.length) items.push(['bridge', state.bridges.some((b) => b.bridge.geometry_class === 'location_marker') ? 'Bridge (line approximate)' : 'Bridge'])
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
 * The note over the map: the year, the kind of land drawn, its accuracy and its key. The switches for
 * what is drawn on it are in the sidebar (map-layers.tsx). On a phone only its first line stays over
 * the map; the key is in the year panel.
 */
export function LandNote({ year, compare }: { year: number; compare: boolean }) {
  const state = islandState(year)
  const land = state.land
  if (!land) return null
  const today = land.status === 'today'
  return (
    <div className="mapNote landNote" data-status={land.status} data-land={land.solid.id}>
      <b>
        {today ? 'Today' : `${yearText(year)} · ${statusWord[land.status]}`}
        <small> · ±{land.uncertainty} m</small>
      </b>
      <span>{today ? 'Today’s coast and surveyed building outlines' : landLabel(land)}</span>
      {!today && <Key state={state} compare={compare} />}
    </div>
  )
}

/** Links to the sources behind an outline or a statement: the catalog's, or the map scans'. */
export function GeoSources({ ids }: { ids: string[] }) {
  const known = new Map([...buildoutSources, ...catalogSources].map((s) => [s.id, s]))
  return (
    <span className="sourceLinks">
      {ids.map((id) => {
        const s = known.get(id) ?? geoSource(id)
        if (!s) return null
        const external = s.href.startsWith('https:')
        return (
          <a key={id} data-source-id={id} href={external ? s.href : '/sources#' + id} title={s.title} target={external ? '_blank' : undefined} rel="noreferrer">
            {s.title}
            {s.date && !s.title.includes(s.date.slice(0, 4)) ? ' · ' + s.date.slice(0, 4) : ''} <ArrowUpRight size={12} />
          </a>
        )
      })}
    </span>
  )
}

const dateOf = (c: GeoClaim) => {
  if (!c.start) return 'Undated'
  const [y, m, d] = c.start.split('-')
  if (c.precision === 'range' && c.end) return `${y} to ${c.end.slice(0, 4)}`
  if (!m) return y
  const month = new Date(Date.UTC(+y, +m - 1, 1)).toLocaleString('en-US', { month: 'long', timeZone: 'UTC' })
  return d ? `${+d} ${month} ${y}` : `${month} ${y}`
}
function Statement({ claim }: { claim: GeoClaim }) {
  return (
    <li className="statement" data-claim-id={claim.id} data-evidence={claim.evidence_class}>
      <small>
        {dateOf(claim)} · {evidenceLabel[claim.evidence_class]}
      </small>
      <span>{claim.value}</span>
      <GeoSources ids={claim.source_refs} />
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
      return 'Today’s shoreline from OpenStreetMap (December 2026), with the City of Tampa’s building outlines at their measured heights.'
    case 'observed':
      return f.map_date
        ? `The land as the ${f.short_source} draws it. Its shore is taken as it stood in ${outlineYear(f)}, and is within about ${f.positional_uncertainty_m} m by the map’s accuracy standard.`
        : `${f.title}, traced by the project’s research from the ${f.short_source}. No dredging had begun: these are the natural islands.`
    case 'carried':
      return `No map of the land in ${state.year} is known. The outline shown is the ${outlineYear(f)} one, carried forward${nextYear ? ` until the next record in ${nextYear}` : ''}.${
        land.changes.length ? ' Hatching marks what the next map shows changed; when it changed between the two maps is not known.' : ''
      }`
    case 'dredging':
      return 'The islands were being dredged and filled. No outline of the fill in progress is known, so the natural islands are drawn muted, the land the dredging reached by 1928 is hatched, and the 1927 plan is dashed. The statements below say how far it had come.'
    case 'inferred':
      return `No map of the land between 1928 and 1941 is known. The land shown is the 1942 map’s outline, less the pieces the 1927 plan does not have${
        land.making.length ? ', which are hatched as made for the airport from June 1934' : ''
      }.`
  }
}

const n = (x: number) => x.toLocaleString('en-US')
/**
 * The lots of a year: in a year with an aerial reading, how many of today's lots held a building, how
 * sure the reading is and what disagrees with it. Between two readings, the earlier one as drawn and
 * how many more the next shows built; after the last, the last, carried. Before the first, none.
 */
function Lots({ year, span }: { year: number; span: LotSpan | null }) {
  const years = lotSnapshots.map((r) => r.years.join('-')).join(', ')
  if (!span) {
    return (
      <div className="yearLots" data-lots="none">
        <h3>Lots</h3>
        <p>
          No aerial reading of the lots is known for {year}. The first is of {lotSnapshots[0].when}. Lots were read for {years}.
        </p>
      </div>
    )
  }
  const reading = lotSnapshots[span.at]
  const { built, vacant, unclear, notRead } = reading.counts
  const fdot = reading.image.startsWith('FDOT')
  const method = (
    <p className="yearLotsMethod">
      <span className="evidence">{evidenceLabel.interpretation}</span> A model trained on lots read by eye agreed with those
      readings {reading.agreement}% of the time. The photograph was fitted to today’s street corners within about{' '}
      {reading.registration_m} m. The lines are today’s lot lines, drawn for every reading: they are not the lots of the time,
      and no building’s shape is drawn. {fdot ? 'The photograph is not shown until FDOT’s terms for reuse are known.' : 'The photograph itself is not shown here.'}
    </p>
  )
  const conflicts = reading.conflicts.map((c) => (
    <p key={c.id} className="yearLotsConflict" data-conflict-id={c.id}>
      Disagreement: {c.title}. {c.status}
    </p>
  ))
  if (span.kind === 'between') {
    const next = lotSnapshots[span.next]
    const step = lotStep(span.at)!
    return (
      <div className="yearLots" data-lots={reading.id} data-next={next.id} data-span="between">
        <h3>Lots in {year}</h3>
        <p>
          No aerial photograph of {year} has been read. The map shows the lots as the {reading.image} read them, {reading.when}:{' '}
          <b>{n(step.kept)}</b> built, {n(vacant)} empty and {n(unclear)} that could not be told.
        </p>
        <p className="yearLotsCount">
          <b>{n(step.gained)}</b> more were built by {next.when}, the next reading, drawn in gold. When each was built between the two
          is not known, so none is counted for {year}.
        </p>
        {method}
        {conflicts}
        <GeoSources ids={[...new Set([...reading.claim.source_refs, ...next.claim.source_refs])]} />
      </div>
    )
  }
  if (span.kind === 'after') {
    return (
      <div className="yearLots" data-lots={reading.id} data-span="after">
        <h3>Lots in {year}</h3>
        <p>
          No aerial photograph after {reading.when} has been read. The map shows the lots as that one read them: <b>{n(built)}</b>{' '}
          built, {n(vacant)} empty and {n(unclear)} that could not be told. Today’s measured buildings are drawn for {lastYear} only.
        </p>
        {method}
        <GeoSources ids={reading.claim.source_refs} />
      </div>
    )
  }
  const [low, high] = builtRange(reading.counts)
  return (
    <div className="yearLots" data-lots={reading.id} data-span="reading">
      <h3>Lots in {reading.when}</h3>
      <p className="yearLotsCount" data-claim-id={reading.claim.id}>
        <b>
          {n(low)} to {n(high)}
        </b>{' '}
        of today’s {n(lotTotal(reading.counts))} lots held a building
      </p>
      <p>
        Read from the {reading.image}, {reading.when}: {n(built)} lots built, {n(vacant)} empty and {n(unclear)} that could not be
        told{notRead ? `, among them ${notRead} large parcels the reading left out` : ''}.
      </p>
      {method}
      {conflicts}
      <GeoSources ids={reading.claim.source_refs} />
    </div>
  )
}

/** The city directories' island-wide counts, 1931 to 1961, to the year shown: secondary, and labelled so. */
const lastCount = directoryCounts.at(-1)?.year ?? 0
const countsUntil = lotSnapshots.find((r) => r.years[0] > lastCount)?.years[0] ?? lastYear
function Directories({ year }: { year: number }) {
  const rows = directoryCountsBy(year)
  if (!rows.length || year >= countsUntil) return null
  return (
    <div className="yearDirectories" data-directories={rows.length}>
      <h3>Counted in city directories</h3>
      <ul>
        {rows.map((r, i) => (
          <li key={r.year} className={i === rows.length - 1 ? 'latest' : undefined} data-claim-id={r.claims[0]}>
            <b>{r.year}</b> <span>{r.count}</span>
          </li>
        ))}
      </ul>
      <p className="yearLotsMethod">
        <span className="evidence">{evidenceLabel.unverified_assertion}</span> Secondary counts from the Tampa city directories,
        tabulated by Rodney Kite-Powell. They count listed addresses, not buildings standing, and are not the lot readings.
      </p>
      <GeoSources ids={[...new Set(rows.flatMap((r) => r.sources))]} />
    </div>
  )
}

/** The year panel: what Davis Islands was in the year shown, and what that rests on. */
export function YearPanel({ year, compare, children }: { year: number; compare: boolean; children?: ReactNode }) {
  const state = islandState(year)
  const land = state.land
  if (!land) return null
  const standing = state.landmarks.filter((l) => l.shown === 'standing')
  const lost = state.landmarks.filter((l) => l.shown === 'lost')
  const unbuilt = state.landmarks.filter((l) => l.shown === 'unbuilt')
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
      <dl className="yearFacts">
        <div>
          <dt>{land.status === 'dredging' ? 'Natural islands' : 'Land drawn'}</dt>
          <dd>
            {acres(land.acres)} acres
            {land.madeAcres !== null && !today && <small>{acres(land.madeAcres)} of them made since 1921</small>}
            {land.status === 'dredging' && (
              <small>
                About {acres(land.making[0]?.area_acres ?? 0)} acres by 1928, inferred. How much stood at this date is not known.
              </small>
            )}
          </dd>
        </div>
        <div>
          <dt>Shoreline accuracy</dt>
          <dd>±{land.uncertainty} m</dd>
        </div>
        <div>
          <dt>Catalogued landmarks</dt>
          <dd>
            {standing.length} standing
            <small>
              {lost.length} gone · {unbuilt.length} not yet built, of {state.landmarks.length} in the catalog
            </small>
          </dd>
        </div>
      </dl>
      <p className="yearCaveat">
        Areas are of the outline drawn, measured in Florida Albers. Landmark counts are the project’s catalog, not a census of
        buildings.
      </p>
      {(state.bridges.some((b) => b.opened) || state.bridgesEnded.length > 0 || changed.length > 0 || land.changes.length > 0 || unsure.length > 0) && (
        <ul className="yearChanges">
          {state.bridges
            .filter((b) => b.opened)
            .map((b) => (
              <li key={b.bridge.id} data-bridge={b.bridge.id}>
                Opened: {b.bridge.title}
                {b.bridge.geometry_class === 'location_marker' && ' (its line is approximate)'}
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
              {c.kind === 'gained' ? 'Made' : 'Lost to water'} by the {outlineYear(geoFeature(c.to!))} map: {acres(c.area_acres ?? 0)} acres in{' '}
              {c.pieces.length} {c.pieces.length === 1 ? 'place' : 'places'}, date unknown
            </li>
          ))}
          {unsure.map((l) => (
            <li key={l.landmark.slug} className="unsure" data-landmark={l.landmark.slug}>
              Uncertain: {l.landmark.name} is dated to this year, but the land drawn here has water at its point.
            </li>
          ))}
        </ul>
      )}
      {!today && year >= 1928 && <Lots year={year} span={lotSpanAt(year)} />}
      {!today && <Directories year={year} />}
      {statements.length > 0 && (
        <>
          <h3>Dated statements</h3>
          <ul className="yearStatements">
            {statements.map((c) => (
              <Statement key={c.id} claim={c} />
            ))}
          </ul>
        </>
      )}
      {children}
      <details className="yearMethod">
        <summary>How this year is drawn</summary>
        <p>{land.solid.method}</p>
        {land.solid.depicted_basis && <p>Date of the land shown: {land.solid.depicted_basis}</p>}
        {land.solid.shoreline_definition && <p>Shoreline: {land.solid.shoreline_definition}</p>}
        {land.solid.positional_uncertainty_note && <p>{land.solid.positional_uncertainty_note}</p>}
        {land.making.map((m) => (
          <p key={m.id}>
            {m.title}: {m.method}
          </p>
        ))}
        {land.plan && (
          <p>
            {land.plan.title}: {land.plan.note} {land.plan.method} About ±{land.plan.positional_uncertainty_m} m where it
            fits: {spatial.rms} m RMS on the closest 70% of the modern coast, {spatial.allRms} m across all points.
          </p>
        )}
        <p>
          A year is drawn as it stood on 31 December. An outline is used for the years its source depicts and carried forward,
          labelled, until the next record; a later outline is never drawn for an earlier year. Buildings before 2026 are not
          drawn island-wide, because no outline or height of them is known: from November 1938 the lots read on aerial
          photographs are drawn instead, and dated landmarks and records stand as pins.
        </p>
        {sourceIds.length > 0 && <GeoSources ids={sourceIds} />}
      </details>
    </section>
  )
}

/**
 * The time of day, apart from the years: a small clock over the map that opens into a slider
 * from 12:00 AM to 11:59 PM, six quick times, a step to the day before and after, and "Now".
 * It is shown only while the year is today's, and it is a different shape in a different place
 * from the timeline of years so that the two are not mistaken for each other.
 *
 * It changes only what time the map is drawn at: `onTime` holds the clock at an instant and
 * `onNow` lets it follow the real time in Tampa again. Every time shown is the island's own
 * clock, and sunrise, sunset and the part of the day are worked out for the date (sun-times.ts).
 * On the slider, left and right move five minutes, Page Up and Page Down an hour, Home and End
 * go to the ends of the day. With `still` there is no map to light, and it is a line of text.
 */
/** What the map life switch turns on and off, for a reader who cannot see the map and as its tooltip. */
const lifeNote = 'Cars, boats, people and aircraft that move on today’s island, as an illustration'

export function DayClock({
  at,
  now,
  live,
  fixed,
  still,
  life,
  onLife,
  onTime,
  onNow,
  plain,
}: {
  /** The instant the map is drawn at. */
  at: number
  /** The real instant: where "today" is, and the twelve months either side that may be chosen. */
  now: number
  live: boolean
  /** The map is under the fixed sun, with no time of day (`?at=fixed`). */
  fixed: boolean
  still?: boolean
  /** Whether map life is drawn: the cars, boats, people and aircraft that move on today's island. */
  life?: boolean
  onLife?: (on: boolean) => void
  onTime: (ms: number) => void
  onNow: () => void
  /** In the phone Time sheet the clock is already open: the slider is the control, not a chip over the map. */
  plain?: boolean
}) {
  const [open, setOpen] = useState(!!plain)
  useEffect(() => {
    if (plain) setOpen(true)
  }, [plain])
  const [said, setSaid] = useState('')
  const panel = useId()
  const chip = useRef<HTMLButtonElement>(null)
  const read = reading(at)
  // Arrow keys can arrive faster than React re-renders. Each step is taken from the minute the
  // last step chose, not from the minute of the last paint, or a run of keys loses some of them.
  const minutesNow = useRef(read.minutes)
  // The minute last asked for. A paint of an earlier minute is the parent catching up, and must
  // not put the next arrow back to that earlier minute.
  const asked = useRef<number | null>(null)
  const wall = wallOf(at)
  const today = wallOf(now)
  const bounds = yearAround(now)
  const hold = (ms: number) => {
    const next = Math.min(bounds.to, Math.max(bounds.from, ms))
    asked.current = reading(next).minutes
    minutesNow.current = asked.current
    onTime(next)
  }
  const on = eventsAt(at)
  // The time is read out when it settles, and once when the map goes live: not every minute after.
  const settled = live ? -1 : Math.floor(at / 60000)
  useEffect(() => {
    if (live || asked.current === null || read.minutes === asked.current) {
      minutesNow.current = read.minutes
      asked.current = null
    }
  }, [read.minutes, live])
  useEffect(() => {
    if (fixed) return
    const timer = setTimeout(() => setSaid(spoken(at, live)), 350)
    return () => clearTimeout(timer)
    // `at` moves every minute while live; `settled` does not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settled, live, fixed])
  if (still)
    return (
      <div className="dayClock dayStill" role="group" aria-label="Time of day in Tampa">
        <p>
          <Clock3 size={16} aria-hidden="true" /> {read.time} in Tampa · {read.phase}
        </p>
        {on.map((event) => (
          <p key={event.id} className="dayEvent">
            {eventLine(event)}
          </p>
        ))}
      </div>
    )
  const day = (by: number) => instantOf(shiftDays(wall, by))
  function key(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape' && open) {
      // Escape closes the clock and nothing else: the Village's own Escape leaves the building open.
      e.preventDefault()
      e.stopPropagation()
      setOpen(false)
      chip.current?.focus()
      return
    }
    if (!(e.target as HTMLElement).matches('input[type=range]') || e.altKey || e.ctrlKey || e.metaKey) return
    const m = minutesNow.current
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
    hold(instantOf(atMinutes(wall, Math.min(1439, Math.max(0, to)))))
  }
  const state = fixed ? 'Fixed light' : live ? 'Live' : 'Chosen time'
  // The note in full on a wide screen; on a phone, as far as its colon.
  const [lead, rest = ''] = illustrative.split(': ')
  return (
    <div className={'dayClock' + (plain ? ' dayPlain' : '')} role="group" aria-label="Time of day in Tampa" data-open={plain || open} data-mode={fixed ? 'fixed' : live ? 'live' : 'held'} onKeyDown={key}>
      {!plain && <div className="dayBar">
        <button ref={chip} className="dayChip" aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)} title="Time of day">
          <Clock3 size={18} aria-hidden="true" />
          <span className="dayRead">
            <span className="dayTime">{fixed ? 'Fixed light' : read.time}</span>
            {!fixed && (
              <span className="dayPhase">
                {read.phase}
                {/* On a phone the badge is this one word, under the time. */}
                <span className="dayWord"> · {live ? 'live' : 'chosen'}</span>
              </span>
            )}
          </span>
          <span className="dayMode">
            <span className="srOnly">, </span>
            {fixed ? 'No time of day' : state}
          </span>
        </button>
        {!live && (
          <button className="dayNow" onClick={onNow} aria-label="Now: follow the time in Tampa">
            Now
          </button>
        )}
      </div>}
      {on.map((event) => (
        <p key={event.id} className="dayEvent" role="status">
          {eventLine(event)}
        </p>
      ))}
      {(plain || open) && (
        <div className="dayPanel" id={panel}>
          <p className="dayHead">
            <b>{plain && !fixed ? read.time : 'Time of day in Tampa'}</b>
            <span>{live ? 'Live: following the real time' : fixed ? 'Fixed light: no time of day is drawn' : 'Showing a chosen time'}</span>
          </p>
          <div className="dayTrack">
            <div className="dayMarks" aria-hidden="true">
              {read.rises !== undefined && <i style={{ left: (read.rises / 1439) * 100 + '%' }} title={'Sunrise ' + read.sunrise} />}
              {read.sets !== undefined && <i style={{ left: (read.sets / 1439) * 100 + '%' }} title={'Sunset ' + read.sunset} />}
            </div>
            <input
              type="range"
              aria-label="Time of day"
              aria-valuetext={`${read.time}, ${read.phase}`}
              min={0}
              max={1439}
              step={1}
              value={read.minutes}
              onChange={(e) => hold(instantOf(atMinutes(wall, Number(e.target.value))))}
            />
            <div className="dayScale" aria-hidden="true">
              {['12 AM', '6 AM', 'Noon', '6 PM', '12 AM'].map((text, i) => (
                <span key={i} style={{ left: i * 25 + '%' }}>
                  {text}
                </span>
              ))}
            </div>
          </div>
          {/* The day's two facts, and beside them the one switch for what moves: on a phone the open clock lies over
              the map it changes, so the switch shares their line and adds no height. */}
          <div className="dayFacts">
            {read.sunrise && read.sunset && (
              <p className="daySun">
                Sunrise {read.sunrise} · Sunset {read.sunset}
              </p>
            )}
            {!fixed && onLife && (
              <label className="dayLife" title={lifeNote}>
                <b id={panel + 'life'}>Map life</b>
                <input type="checkbox" role="switch" checked={life !== false} aria-labelledby={panel + 'life'} aria-describedby={panel + 'lifeNote'} onChange={(e) => onLife(e.target.checked)} />
                <span className="switchTrack" aria-hidden="true" />
                <small id={panel + 'lifeNote'} className="srOnly">
                  {lifeNote}
                </small>
              </label>
            )}
          </div>
          <div className="dayPicks" role="group" aria-label="Quick times">
            {quickPicks(wall).map((pick) => (
              <button key={pick.key} aria-pressed={!live && !fixed && Math.floor(pick.at / 60000) === Math.floor(at / 60000)} onClick={() => hold(pick.at)}>
                {pick.label}
              </button>
            ))}
          </div>
          <div className="dayDate" role="group" aria-label="Date">
            <button aria-label="Previous day" title="Previous day" disabled={day(-1) < bounds.from} onClick={() => hold(day(-1))}>
              <ChevronLeft size={19} />
            </button>
            <output>{read.day}</output>
            <button aria-label="Next day" title="Next day" disabled={day(1) > bounds.to} onClick={() => hold(day(1))}>
              <ChevronRight size={19} />
            </button>
            <button
              className="dayToday"
              disabled={wall.year === today.year && wall.month === today.month && wall.day === today.day}
              onClick={() => hold(instantOf({ year: today.year, month: today.month, day: today.day, hour: wall.hour, minute: wall.minute }))}
            >
              Today
            </button>
          </div>
          <div className="dayFoot">
            <button className="dayLive" aria-pressed={live} onClick={onNow}>
              Now
            </button>
            <p className="dayNote">
              The buildings are today’s on every date. {lead}
              <span className="dayMore">: {rest.replace(/\.$/, '')}</span>.
            </p>
          </div>
        </div>
      )}
      <p className="srOnly" aria-live="polite">
        {said}
      </p>
    </div>
  )
}
