'use client'
// The island atlas through time: the timeline along the bottom of the map, the note over the map
// that says what kind of land is drawn, and the year panel in the sidebar that says what it rests on.
// All three read src/content/island-state.ts, so they can never disagree with the map.
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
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
import { buildoutSources, builtRange, lotsAt, lotSnapshots, lotTotal, nearestLots, type LotSnapshot } from '@/content/buildout'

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

/** What is drawn on the map for an earlier year, as swatches. */
function Key({ state, compare, lots }: { state: IslandState; compare: boolean; lots: LotSnapshot | null }) {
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
  if (lots) items.push(['lotBuilt', 'Lot built'], ['lotEmpty', 'Lot empty'], ['lotUnclear', 'Lot unclear'])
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

export type Switches = {
  compare: boolean
  pins: boolean
  lots: boolean
  onCompare: (on: boolean) => void
  onPins: (on: boolean) => void
  onLots: (on: boolean) => void
}
/** The map's switches: today's coast over an earlier year, the landmark pins, and a year's lot reading. */
function LandSwitches({ today, reading, compare, pins, lots, onCompare, onPins, onLots }: Switches & { today: boolean; reading: boolean }) {
  return (
    <div className="landSwitches">
      {!today && (
        <label>
          <input type="checkbox" checked={compare} onChange={(e) => onCompare(e.target.checked)} /> Compare with today
        </label>
      )}
      <label>
        <input type="checkbox" checked={pins} onChange={(e) => onPins(e.target.checked)} /> Landmarks
      </label>
      {reading && (
        <label>
          <input type="checkbox" checked={lots} onChange={(e) => onLots(e.target.checked)} /> Lots
        </label>
      )}
    </div>
  )
}

/**
 * The note over the map: the year, the kind of land drawn and its accuracy, the key and the switches.
 * On a phone only its first line stays over the map; the key and switches are in the year panel.
 */
export function LandNote({ year, ...switches }: { year: number } & Switches) {
  const state = islandState(year)
  const land = state.land
  if (!land) return null
  const today = land.status === 'today'
  const reading = today ? null : lotsAt(year)
  return (
    <div className="mapNote landNote" data-status={land.status} data-land={land.solid.id}>
      <b>
        {today ? 'Today' : `${yearText(year)} · ${statusWord[land.status]}`}
        <small> · ±{land.uncertainty} m</small>
      </b>
      <span>{today ? 'Today’s coast and surveyed building outlines' : landLabel(land)}</span>
      {!today && <Key state={state} compare={switches.compare} lots={switches.lots ? reading : null} />}
      <LandSwitches today={today} reading={!!reading} {...switches} />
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
 * The lots of a year with an aerial reading: how many of today's lots held a building, how sure the
 * reading is and what disagrees with it. In other years, the nearest readings, with nothing carried.
 */
function Lots({ year, reading }: { year: number; reading: LotSnapshot | null }) {
  if (!reading) {
    const { before, after } = nearestLots(year)
    return (
      <div className="yearLots" data-lots="none">
        <h3>Lots</h3>
        <p>
          No aerial reading of the lots is known for {year}.{' '}
          {before && after
            ? `The nearest are of ${before.when} and ${after.when}.`
            : after
              ? `The first is of ${after.when}.`
              : before
                ? `The last is of ${before.when}.`
                : ''}{' '}
          Lots were read for {lotSnapshots.map((r) => r.years.join('-')).join(', ')}.
        </p>
      </div>
    )
  }
  const { built, vacant, unclear, notRead } = reading.counts
  const [low, high] = builtRange(reading.counts)
  const fdot = reading.image.startsWith('FDOT')
  return (
    <div className="yearLots" data-lots={reading.id}>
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
      <p className="yearLotsMethod">
        <span className="evidence">{evidenceLabel.interpretation}</span> A model trained on lots read by eye agreed with those
        readings {reading.agreement}% of the time. The photograph was fitted to today’s street corners within about{' '}
        {reading.registration_m} m. The lines are today’s lot lines, drawn for every reading: they are not the lots of the time,
        and no building’s shape is drawn. {fdot ? 'The photograph is not shown until FDOT’s terms for reuse are known.' : 'The photograph itself is not shown here.'}
      </p>
      {reading.conflicts.map((c) => (
        <p key={c.id} className="yearLotsConflict" data-conflict-id={c.id}>
          Disagreement: {c.title}. {c.status}
        </p>
      ))}
      <GeoSources ids={reading.claim.source_refs} />
    </div>
  )
}

/** The year panel: what Davis Islands was in the year shown, and what that rests on. */
export function YearPanel({ year, switches, children }: { year: number; switches: Switches; children?: ReactNode }) {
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
  const reading = today ? null : lotsAt(year)
  return (
    <section className="yearPanel" aria-labelledby="yearPanelTitle" data-status={land.status}>
      <p className="eyebrow">{today ? 'Davis Islands today' : `Davis Islands at the end of ${year}`}</p>
      <h2 id="yearPanelTitle">{today ? 'Today’s island' : landLabel(land)}</h2>
      <p className="yearLead">{lead(state)}</p>
      <div className="yearKey">
        {!today && <Key state={state} compare={switches.compare} lots={switches.lots ? reading : null} />}
        <LandSwitches today={today} reading={!!reading} {...switches} />
      </div>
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
      {!today && year >= 1928 && <Lots year={year} reading={reading} />}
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
          drawn island-wide: dated landmarks and records stand as pins.
        </p>
        {sourceIds.length > 0 && <GeoSources ids={sourceIds} />}
      </details>
    </section>
  )
}
