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
/** The years with a dated record, as the ruler marks them. */
const written = markText(documentedYears)
const recordMarks = documentedYears.map((y, i) => ({
  year: y,
  kinds: [outlineYears.has(y) ? 'map' : 'event'],
  text: y === lastYear ? 'Today' : written[i],
  name: yearText(y),
  title: outlineYears.has(y) ? 'Dated map of the land' : 'Dated record',
}))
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
    ? `${yearText(year)}. ${statusWord[state.land.status]}: ${landLabel(state.land)}. ${standing} of the catalogued landmarks standing.`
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
        title="Previous dated record (Page Up)"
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
              <i className="map" /> Dated map of the land
            </span>
            <span>
              <i className="event" /> Dated record
            </span>
          </span>
        </div>
      </div>
      <button
        className="dockRecord"
        aria-label={state.next ? `Next dated record, ${yearText(state.next)}` : 'No later record'}
        title="Next dated record (Page Down)"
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
 * The note over the map in an earlier year: the year, the kind of land drawn, its accuracy and the key
 * to its hatching. Today's island needs none: its accuracy is in the sidebar's year panel. The switches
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
        <small> · ±{land.uncertainty} m</small>
      </b>
      <span>{landLabel(land)}</span>
      <Key state={state} compare={compare} />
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
      return 'Today’s shoreline measured from the 2025 lidar survey, with the City of Tampa’s building outlines at their measured heights.'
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
