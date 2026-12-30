// Builds the island timeline (/timeline): the editorial cards and the compact rows the legend adds,
// joined to the research records behind them.
//
// Reads, never writes: every research catalog (claims, events, sources, assets), the conflict
// register research/reports/conflicts.md and its public wording src/content/conflict-wording.json,
// the editorial inputs in src/content/timeline/ (milestones.json, eras.json and claims.json from the
// editors, rows.json and copy-rules.json) and the compiled content of the other pages (see
// loadInputs). Writes only src/content/timeline.generated.json and
// src/content/timeline-index.generated.json. Runs after every page it reads in `npm run catalog`.
//
// View sources quotes research to readers, so the register's working notes and research ids stay
// behind: the public wording, which the chapter drawers of the two story series share
// (scripts/conflict-wording.mjs), words an entry for readers where the register's words are for the
// researchers, claims.json does the same for a claim, `titles` in rows.json for a row, and withoutIds
// takes the ids out of the rest. New words for a claim or a row may hold no number that research does
// not give.
//
// It stops the build, naming the record, when a card cites a missing or regraded claim, dates itself
// differently from its first event, sits in the wrong era, shows a photograph whose rights are not
// cleared, breaks the copy rules, states a number that no cited record gives, leaves an open conflict
// unmentioned or links to something that does not exist; when a published event is neither a card, a
// suppression with a reason, nor a row in exactly one category; when the public wording words a
// dispute no page shows, no longer matches the register or breaks the copy rules; when a note to the
// editors is left in a dispute the page shows; and when a research id is left in any text the page
// shows. Resident Stories never enter this file: Neighbors' memories are read at request time by
// src/components/timeline/memories.ts.
//
// compileTimeline() is pure (parsed inputs in, both files out) so tests/timeline.test.ts can run it
// on mutated copies of the real inputs. main() only runs when the file is executed directly.
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { dayText, eitherDate, eventDate, lastIncluded, nextUnit, PRECISIONS, sortKey } from './dates.mjs'
import {
  assertNoEditorNotes,
  checkWording,
  parseRegister,
  publicConflict,
  REGISTER,
  WORDED,
  WORDING,
} from './conflict-wording.mjs'

export { parseRegister }

// ---- Research loader (the same as scripts/compile-creation.mjs) ------------------------------------
const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
function walk(dir, name, out = []) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) walk(path, name, out)
    else if (path.endsWith('catalog/' + name + '.json')) out.push(path)
  }
  return out
}
function everything(name) {
  const rows = new Map()
  for (const file of walk('research', name))
    for (const row of read(file)) {
      assert.ok(!rows.has(row.id), 'Duplicate ' + row.id)
      rows.set(row.id, row)
    }
  return rows
}

// ---- Dates (the helpers are scripts/dates.mjs, the compilers' copy of src/content/dates.ts) --------
const ISO = /^\d{4}(?:-\d{2}(?:-\d{2})?)?$/
const whenOf = (start, end, precision) => ({
  start,
  end: end ?? null,
  precision,
  text: eventDate(start, end ?? null, precision),
  sortKey: sortKey(start),
})

// ---- Evidence --------------------------------------------------------------------------------------
/** A copy of evidenceText in src/content/creation.ts. A unit test asserts the two are equal. */
export const evidenceText = {
  verified_primary_fact: 'Primary record',
  corroborated_fact: 'Corroborated',
  interpretation: 'Interpretation',
  estimate: 'Estimate',
  community_recollection: 'Recollection',
  unverified_assertion: 'Unverified',
  speculation: 'Speculation',
  unknown: 'Unknown',
}
/** Most certain first. */
export const strength = [
  'verified_primary_fact',
  'corroborated_fact',
  'estimate',
  'interpretation',
  'community_recollection',
  'unverified_assertion',
  'speculation',
  'unknown',
]
/** The most cautious of these classes. `what` names the record in a failure. */
export function labelOf(classes, what = 'A record') {
  assert.ok(classes.length, `${what} has no evidence class to grade it`)
  for (const c of classes) assert.ok(strength.includes(c), `${what} has unknown evidence class ${c}`)
  return classes.reduce((worst, c) => (strength.indexOf(c) > strength.indexOf(worst) ? c : worst))
}
/** The storms page words an unknown island effect this way. */
const stormEvidence = (c) => (c === 'unknown' ? 'No island record found' : evidenceText[c])

// ---- Rights ----------------------------------------------------------------------------------------
/** Cleared for display, exactly: no NC or ND licence, no link-only or unchecked record. */
export function isCleared(status) {
  return /^(?:public_domain|public_domain \(NoC-US\)|NoC-US|no_known_copyright_restrictions|CC BY \d\.\d|CC BY-SA \d\.\d)$/.test(
    status ?? '',
  )
}
const isCC = (status) => /^CC /.test(status)
const isPublicDomain = (status) => /^(?:public_domain|NoC-US)/.test(status)

// ---- Copy ------------------------------------------------------------------------------------------
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const phrase = (p) =>
  new RegExp('(?<![\\p{L}\\p{N}])' + escape(p).replace(/'/g, "['\u2019]") + '(?![\\p{L}\\p{N}])', 'iu')
/**
 * Banned phrases (whole words, any case, straight or curly apostrophe) and dashes in a piece of copy.
 * A phrase broken by a line break, a tab, two spaces or a no-break space is the same phrase.
 */
export function bannedHits(text, rules) {
  const hits = []
  for (const dash of rules.dashes) if (text.includes(dash)) hits.push(dash === '\u2014' ? 'an em dash' : 'an en dash')
  const flat = text.replace(/\s+/g, ' ')
  for (const p of rules.banned) if (phrase(p).test(flat)) hits.push('"' + p + '"')
  return hits
}
export const words = (text) => text.trim().split(/\s+/).filter(Boolean)
/**
 * The sentences of a text, each with its own closing mark. Initials ("D. P.", "U.S."), times ("a.m.")
 * and the abbreviations the cards use ("Inc.", "Co.", "St.", "Jr.", "No.") do not end a sentence; a
 * full stop, question mark or exclamation mark followed by a space and a capital or a digit does.
 */
function sentenceList(text) {
  const masked = String(text ?? '')
    .trim()
    .replace(/\b(?:a\.m|p\.m|Inc|Co|St|Jr|Sr|No|Dr|Mr|Mrs|Ms|Ave|Blvd|Ft)\./g, (m) => m.replace(/\./g, '\u0000'))
    .replace(/\b([A-Z])\./g, '$1\u0000')
  if (!masked) return []
  return masked
    .split(/(?<=[.!?]["\u201d]?)\s+(?=["\u201c]?[A-Z0-9$])/)
    .filter((x) => x.trim())
    .map((x) => x.replace(/\u0000/g, '.'))
}
/** How many sentences a card's text has (see sentenceList). */
export function sentences(text) {
  return sentenceList(text).length
}
const allNumbers = (text) => (text.match(/\d[\d,]*(?:[.:]\d+)*/g) ?? []).map((t) => t.replace(/,/g, ''))
/** The numbers a reader would check: commas removed, 10 or more, or with a decimal point or colon. */
export const numberTokens = (text) => allNumbers(text).filter((t) => /[.:]/.test(t) || Number(t) >= 10)
/**
 * A research id: a conflict, claim, event, source or asset; a building, building state, unit,
 * business, occupancy, person, place, organization, parcel or landmark of the catalogs; a reading of
 * the aerial photographs (snap-1957); or an item of the acquisition queue (A9401). Four digits or
 * more after a prefix, and exactly four after an "A" with no hyphen before it, so a golf course's
 * "par-72", a short label such as "A12" and the end of a county folio ("-000000-A0000.0") stay words.
 */
const RESEARCH_ID = /\b(?:cfl|clm|evt|src|ast|bld|bst|unt|biz|occ|per|plc|org|par|lm|snap)-\d{4,}\b|(?<!-)\bA\d{4}\b/
/** An id that labels the whole text, with its colon: "snap-1957: " in "snap-1957: 1311 parcels ...". */
const ID_LABEL = new RegExp('^(?:' + RESEARCH_ID.source + ')(?:-\\d+)*:\\s+')
/**
 * A published title without its references to research ids: a parenthetical made only of ids goes,
 * and so does any clause (split on ";") that names one. The rest is kept verbatim.
 */
export function cleanTitle(title) {
  let out = title.replace(/\s*\(([^()]*)\)/g, (whole, inner) => {
    if (!RESEARCH_ID.test(inner)) return whole
    const kept = inner
      .split(';')
      .map((s) => s.trim())
      .filter((s) => s && !RESEARCH_ID.test(s))
    return kept.length ? ` (${kept.join('; ')})` : ''
  })
  if (RESEARCH_ID.test(out))
    out = out
      .split(/;\s*/)
      .filter((s) => !RESEARCH_ID.test(s))
      .join('; ')
  out = out.replace(/\s{2,}/g, ' ').trim()
  assert.ok(out && !RESEARCH_ID.test(out), 'Could not remove the research ids from the title: ' + title)
  return out
}
/**
 * Register or claim text as View sources shows it, without the research ids that point researchers to
 * their records. In a parenthetical that names an id, the pieces between semicolons, then between
 * commas, that name one go and the others stay, so "(ast-0037, ast-0038; identification by massing,
 * interpretation)" keeps "(identification by massing, interpretation)"; a parenthetical left with
 * nothing goes, with the space before it. A comma inside a number ("$1,683,582") parts nothing. An id
 * that labels the whole text goes with its colon. Text with no id is returned as it is, and an id
 * anywhere else stays for assertNoResearchIds to name: a sentence built around an id needs new words
 * (src/content/conflict-wording.json for a register entry), not a cut.
 */
export function withoutIds(text) {
  const s = String(text ?? '')
  if (!RESEARCH_ID.test(s)) return s
  return s
    .replace(/(\s*)\(([^()]*)\)/g, (whole, space, inner) => {
      if (!RESEARCH_ID.test(inner)) return whole
      const kept = inner
        .split(';')
        .map((clause) =>
          clause
            .split(/,(?!\d)/)
            .map((piece) => piece.trim())
            .filter((piece) => piece && !RESEARCH_ID.test(piece))
            .join(', '),
        )
        .filter(Boolean)
      return kept.length ? `${space}(${kept.join('; ')})` : ''
    })
    .trim()
    .replace(ID_LABEL, '')
}

// ---- What the site never publishes ------------------------------------------------------------------
/**
 * A source the site never publishes: an internal project message, or a message or recollection from the
 * site owner. The Village rewords the owner's recollections; the timeline leaves them out, and with them
 * every claim that cites one, because such a claim's value repeats the message.
 */
export function isPrivateSource(source) {
  return (
    /^internal\b/i.test(String(source?.rights ?? '').trim()) ||
    /^(?:owner decision|personal communication|personal recollection)$/i.test(String(source?.source_type ?? '').trim())
  )
}
/** A claim that cites any private source. */
export const isPrivateClaim = (claim, ctx) => (claim?.source_refs ?? []).some((id) => isPrivateSource(ctx.sources.get(id)))
/** Stops when a private source, a private claim or the words of either reached the compiled timeline. */
function assertNothingPrivate(generated, ctx) {
  for (const id of Object.keys(generated.sources))
    assert.ok(!isPrivateSource(ctx.sources.get(id)), `Private source ${id} reached the timeline`)
  for (const id of Object.keys(generated.claims))
    assert.ok(!isPrivateClaim(ctx.claims.get(id), ctx), `Claim ${id} cites a private source and reached the timeline`)
  const serial = JSON.stringify(generated)
  for (const s of ctx.sources.values())
    if (isPrivateSource(s))
      for (const text of [s.title, s.creator]) assert.ok(!text || !serial.includes(text), `The words of private source ${s.id} reached the timeline`)
  for (const [id, c] of ctx.claims)
    if (isPrivateClaim(c, ctx)) assert.ok(!c.value || !serial.includes(String(c.value)), `The words of private claim ${id} reached the timeline`)
}

/** Every conflict attached to these claims: their own conflict_refs and register entries that list them. */
export function attachedConflicts(claimIds, ctx) {
  const out = new Set()
  for (const id of claimIds) {
    for (const c of ctx.claims.get(id)?.conflict_refs ?? []) out.add(c)
    for (const c of ctx.byClaim.get(id) ?? []) out.add(c)
  }
  for (const id of out) assert.ok(ctx.conflicts.has(id), 'Missing register entry ' + id + ' (attached to a cited claim)')
  return [...out].sort()
}

// ---- Plain words for claims and rows ---------------------------------------------------------------
/**
 * The numbers in new words that the record behind them does not give. `notes` explains a number the
 * record writes another way (00:42 as 12:42).
 */
function strayNumbers(text, known, notes = {}) {
  const have = new Set()
  for (const k of known)
    for (const t of allNumbers(String(k ?? ''))) {
      have.add(t)
      if (t.includes('.')) have.add(String(Number(t)))
    }
  return numberTokens(text).filter((t) => !have.has(t) && !have.has(String(Number(t))) && !Object.hasOwn(notes, t))
}
/**
 * The editors' plain words for a claim View sources quotes (src/content/timeline/claims.json), keyed
 * by claim id: `words`, and `number_notes` for a number the claim writes another way. The claim's own
 * value, class and sources stay in research, and the cards' checks read those. Stops on a claim no
 * card shows, on words that break the copy rules and on a number the claim does not give.
 */
function checkClaimWords(wording, claimIds, ctx) {
  const fail = (message) => {
    throw new Error('Timeline claims.json: ' + message)
  }
  if (!wording || typeof wording !== 'object' || Array.isArray(wording)) fail('must be an object keyed by claim id')
  for (const [id, entry] of Object.entries(wording)) {
    if (!claimIds.has(id)) fail(`${id} is worded, but no card shows it; remove the stale entry`)
    for (const k of Object.keys(entry ?? {})) if (!['words', 'number_notes'].includes(k)) fail(`${id} has unknown field ${k}`)
    if (typeof entry?.words !== 'string' || !entry.words.trim()) fail(`${id} needs words`)
    const hits = bannedHits(entry.words, ctx.rules)
    if (hits.length) fail(`${id} uses ${hits.join(', ')}`)
    const stray = strayNumbers(entry.words, [ctx.claims.get(id).value], entry.number_notes)
    if (stray.length) fail(`${id} gives ${stray.join(', ')}, which the claim does not (number_notes can explain it)`)
  }
  return wording
}

// ---- Dates against events --------------------------------------------------------------------------
const COARSER = ['day', 'month', 'year', 'decade']
/**
 * A card's date agrees with its first event when start and precision are equal, or when the card is
 * coarser (day < month < year < decade) and the event's start begins with the card's. Ranges and
 * approximate dates must match exactly.
 */
export function agreesWithEvent(date, event) {
  if (date.start === event.start && date.precision === event.precision) return true
  const exact = ['range', 'approximate']
  if (exact.includes(date.precision) || exact.includes(event.precision)) return false
  const card = COARSER.indexOf(date.precision)
  const evt = COARSER.indexOf(event.precision)
  return evt >= 0 && card > evt && String(event.start ?? '').startsWith(date.start)
}
export const eraOf = (key, eras) =>
  eras.find((e) => (e.start == null || sortKey(e.start) <= key) && (e.end == null || key < sortKey(e.end)))

// ---- Context ---------------------------------------------------------------------------------------
const landmarkList = (index) => (Array.isArray(index) ? index : index.landmarks)
export function contextOf(inputs) {
  const { research, compiled } = inputs
  const conflicts = parseRegister(inputs.register)
  // A conflict's members (the sides View sources shows) are the claims its entry lists, then, in id
  // order, every claim whose own conflict_refs name it.
  const referring = new Map()
  for (const [id, claim] of research.claims)
    for (const ref of claim.conflict_refs ?? []) {
      if (!referring.has(ref)) referring.set(ref, [])
      referring.get(ref).push(id)
    }
  const byNumber = (a, b) => Number(a.replace(/^\D+/, '')) - Number(b.replace(/^\D+/, ''))
  for (const [ref, ids] of referring) {
    const entry = conflicts.get(ref)
    if (entry) entry.members = [...new Set([...entry.members, ...ids.sort(byNumber)])]
  }
  const byClaim = new Map()
  for (const c of conflicts.values())
    for (const m of c.members) {
      if (!byClaim.has(m)) byClaim.set(m, new Set())
      byClaim.get(m).add(c.id)
    }
  return {
    claims: research.claims,
    events: research.events,
    sources: research.sources,
    assets: research.assets,
    conflicts,
    byClaim,
    eras: inputs.eras,
    rules: inputs.copyRules,
    corrected: inputs.corrected,
    landmarkSlugs: new Set(landmarkList(compiled.landmarkIndex).map((l) => l.slug)),
    placeSlugs: new Set(compiled.otp.events.map((e) => e.slug)),
    houseSlugs: new Set(compiled.houses.houses.map((h) => h.slug)),
    archiveIds: new Set(compiled.catalog.assets.map((a) => String(a.id))),
    snapshots: new Map(compiled.buildout.snapshots.map((s) => [s.id, s])),
    storms: compiled.storms,
    prices: compiled.prices,
    naturalIslands: compiled.naturalIslands,
    land: compiled.atlas.land,
  }
}

// ---- One card --------------------------------------------------------------------------------------
const hcplcId = (text) => /p15391coll1(?::|\/id\/)(\d+)/.exec(text ?? '')?.[1]
/**
 * The research note on a photograph's date, unless it only says the catalog date stands. A sentence
 * that names a research id ("Preview of ast-0057.") is a note between researchers and is left out,
 * and a note left with nothing is no note.
 */
export function dateNoteOf(asset) {
  const note = (asset.date_assessment ?? '').trim()
  if (!note || /^as cataloged/i.test(note) || /^[a-z_]+$/.test(note)) return null
  if (!RESEARCH_ID.test(note)) return note
  const kept = sentenceList(note).filter((s) => !RESEARCH_ID.test(s))
  return kept.length ? kept.join(' ') : null
}
/**
 * A catalogue date the research calls a placeholder, as the branding postcards' "catalog date is a
 * placeholder (1900); period circa 1900s": the placeholder and the period the note gives, or null.
 */
export function placeholderDate(asset) {
  const note = asset.date_assessment ?? ''
  if (!/\bdate is a placeholder\b/i.test(note)) return null
  return {
    date: /placeholder \((\d{4}(?:-\d{2}){0,2})\)/i.exec(note)?.[1] ?? asset.date_as_cataloged ?? null,
    period: /\bperiod ([^;]+)/i.exec(note)?.[1]?.trim() ?? null,
  }
}
/** Copy that shows a placeholder date: "1900" or "1900." but not the decade "1900s". */
const showsDate = (text, date) => new RegExp('(?<![\\d-])' + date + '(?![\\d-]|s\\b)').test(text ?? '')
export function mapHref(map) {
  const q = []
  if (map.year !== undefined) q.push('year=' + map.year)
  if (map.place) q.push('place=' + encodeURIComponent(map.place))
  else if (map.landmark) q.push('landmark=' + encodeURIComponent(map.landmark))
  else if (map.layer === 'houses') q.push('layer=houses', 'house=' + encodeURIComponent(map.house))
  return q.length ? '/explore?' + q.join('&') : '/explore'
}
const GAUGE_CLAIM = /^([\d.]+) ft above MHHW = ([\d.]+) ft NAVD88 at (\d{4}-\d{2}-\d{2}T\d{2}:\d{2})Z/
const round2 = (n) => Math.round(n * 100) / 100
const round1 = (n) => Math.round(n * 10) / 10

// ---- Charts ----------------------------------------------------------------------------------------
// Each chart's numbers come from the compiled records the other pages draw, never from the event's own
// file, and are checked against the claims the event cites. src/components/timeline/figures.tsx draws
// them on the server.
const FIGURES = {
  /** The two natural islands as charted 1874 to 1879, over today's shoreline, in metres. */
  islands({ ctx, claims, need }) {
    const id = 'clm-9906'
    need(claims.includes(id), `the islands map needs ${id}`)
    const words = String(ctx.claims.get(id).value)
    // Metres from the scene's origin, x east and y south, as SVG draws; a small island is flat enough.
    const metres = ([lon, lat]) => [
      Math.round((lon + 82.458) * 111320 * Math.cos((27.922 * Math.PI) / 180)),
      Math.round((27.922 - lat) * 110790),
    ]
    const islands = ['depot-key-1879', 'grassy-island-1879'].map((key) => {
      const f = ctx.naturalIslands.features.find((x) => x.id === key)
      need(!!f, `${key} is missing from natural-islands.geojson`)
      const name = key.startsWith('depot') ? 'Depot Key' : 'Grassy Island'
      const acres = new RegExp(name + ' ([\\d.]+) acres').exec(words)?.[1]
      need(!!acres && Math.abs(Number(acres) - f.properties.area_acres) < 0.2, `${id} and the outline disagree on ${name}'s acres`)
      return { name, acres: Number(acres), ring: f.geometry.coordinates[0].map(metres) }
    })
    // Today's outline is drawn as an outline only and labelled as today's (never backdated).
    const today = ctx.land.map((ring) => ring.map(metres))
    return { islands, today, claim: id }
  },
  /** Today's lots with a building, read from seven aerial photographs. */
  buildout({ ctx, claims, need }) {
    const readings = [...ctx.snapshots.values()].map((snap) => {
      const c = snap.counts
      const total = c.built + c.vacant + c.unclear
      need(claims.includes(snap.claim.id), `the figure's claim ${snap.claim.id} is not cited`)
      need(snap.claim.value.includes(`of ${total} parcels`), `the figure's total ${total} is not in ${snap.claim.id}`)
      return { year: snap.years.at(-1), label: snap.id === 'snap-1938-39' ? '1938-39' : String(snap.years.at(-1)), built: c.built, unclear: c.unclear, vacant: c.vacant, total, claim: snap.claim.id }
    })
    need(readings.length > 1 && readings.every((r) => r.total === readings[0].total), 'the buildout readings do not share one total')
    return { total: readings[0].total, readings }
  },
  'gauge-helene'({ ctx, claims, need }) {
    const storms = ctx.storms
    const station = storms.stations.find((s) => s.id === storms.islandGauge)
    need(!!station, 'the island gauge is missing from storms-compiled.json')
    const claimId = claims.find((id) => GAUGE_CLAIM.test(String(ctx.claims.get(id).value)))
    need(!!claimId, 'the Helene figure needs a cited claim giving the peak in ft above MHHW and ft NAVD88')
    const [, value, navd88, time] = GAUGE_CLAIM.exec(String(ctx.claims.get(claimId).value))
    const peak = storms.peaks.find((p) => p.storm === 'helene' && p.station === station.id)
    need(!!peak, 'the Helene peak at the island gauge is missing from storms-compiled.json')
    need(
      Math.abs(peak.max - Number(navd88)) < 0.01 && peak.maxTime === time + ':00Z',
      `${claimId} (${navd88} ft NAVD88 at ${time}Z) disagrees with the gauge record (${peak.max} at ${peak.maxTime})`,
    )
    // Three days of Eastern time, September 26 to 28, 2024 (EDT is UTC minus 4 hours).
    const from = Date.parse('2024-09-26T04:00:00Z')
    const to = Date.parse('2024-09-29T04:00:00Z')
    const hours = storms.hourly.helene
    const level = hours.series[station.id].level
    const points = hours.times
      .map((t, i) => [t, level[i]])
      .filter(([t, v]) => v != null && Date.parse(t) >= from && Date.parse(t) < to)
      .map(([t, v]) => [t, round2(v - station.offset)])
    need(points.length > 0, 'no hourly readings for the Helene figure')
    return {
      station: station.name,
      unit: 'ft MHHW',
      points,
      peak: { time: time + ':00Z', value: Number(value), navd88: Number(navd88) },
      claim: claimId,
    }
  },
  /** The highest and lowest water at one gauge in each storm it has recorded since 2022, to a tenth of a foot. */
  'storm-levels'({ ctx, need }) {
    const storms = ctx.storms
    const station = storms.stations.find((s) => s.id === storms.islandGauge)
    need(!!station, 'the island gauge is missing from storms-compiled.json')
    const names = { ian: 'Ian', idalia: 'Idalia', debby: 'Debby', helene: 'Helene', milton: 'Milton' }
    const levels = storms.peaks
      .filter((p) => p.station === station.id)
      .map((p) => {
        need(!!names[p.storm], `no name for the storm ${p.storm}`)
        const at = p.maxTime < p.minTime ? p.maxTime : p.minTime
        return { storm: names[p.storm], month: dayText(at.slice(0, 7)), at, high: round1(p.max - station.offset), low: round1(p.min - station.offset) }
      })
      .sort((a, b) => (a.at < b.at ? -1 : 1))
      .map(({ at, ...level }) => level)
    need(levels.length === Object.keys(names).length, 'a storm is missing from the gauge record')
    return { station: station.name, unit: 'ft MHHW', levels }
  },
  /** Parcels given a full demolition permit, by year. 2005 is left out: its permit history is thin. */
  demolitions({ ctx, need }) {
    const years = ctx.storms.demolitions.byYear.filter((y) => y.year >= 2006).map((y) => ({ year: y.year, parcels: y.parcels }))
    need(years.length > 10, 'the demolition permits by year are missing from storms-compiled.json')
    return { years, partial: Number(ctx.storms.asOf.slice(0, 4)) }
  },
  /** The median price of a house sold each year, in 2026 dollars, for years with 20 or more sales. */
  prices({ ctx, need }) {
    const years = ctx.prices.annual
      .filter((y) => y.sfSales >= 20 && y.medianReal)
      .map((y) => ({ year: y.year, median: Math.round(y.medianReal), sales: y.sfSales }))
    need(years.length > 20, 'the yearly prices are missing from the property insights')
    return { years, dollars: 2026 }
  },
}
/** A chart with its numbers. Its title says what it shows, and every number in its words is one of its own. */
function checkFigure(f, { ctx, claims, need, fail }) {
  if (!Object.hasOwn(FIGURES, f.kind)) fail(`unknown figure kind ${f.kind}`)
  for (const k of ['title', 'caption', 'alt'])
    need(typeof f[k] === 'string' && f[k].trim() !== '', `figure ${f.kind} needs a ${k}`)
  const data = FIGURES[f.kind]({ ctx, claims, need })
  const known = new Set(allNumbers(JSON.stringify(data)))
  for (const id of claims) for (const t of allNumbers(String(ctx.claims.get(id).value))) known.add(t)
  for (const t of numberTokens([f.title, f.caption, f.alt].join(' ')))
    need(
      known.has(t) || known.has(String(Number(t))) || Object.hasOwn(f.number_notes ?? {}, t),
      `the number ${t} in the words of figure ${f.kind} is not in its data or a cited claim (its number_notes can explain it)`,
    )
  return { kind: f.kind, title: f.title, caption: f.caption, alt: f.alt, data }
}

/** The kinds of picture, chart, film and link an event can show, in the order its media list gives. */
const MEDIA_TYPES = ['photo', 'figure', 'video', 'link']
// 7 and 8. A photograph is cleared, credited and described. Also used for the still on a video.
function checkPhoto(p, ctx, need) {
  need(typeof p.asset_ref === 'string' && ctx.assets.has(p.asset_ref), `unknown asset ${p.asset_ref}`)
  const asset = ctx.assets.get(p.asset_ref)
  const status = asset.rights_status
  const credit = p.credit ?? {}
  need(isCleared(status), `photo ${p.asset_ref} has rights "${status}", which are not cleared for display`)
  if (isCC(status)) {
    need(credit.licence === status, `photo credit licence "${credit.licence}" is not the asset's "${status}"`)
    need(!!credit.licence_url, `photo ${p.asset_ref} is ${status} and needs credit.licence_url`)
    need(!!credit.title, `photo ${p.asset_ref} is ${status} and needs credit.title`)
    need(!!credit.page_url, `photo ${p.asset_ref} is ${status} and needs credit.page_url`)
  } else if (isPublicDomain(status))
    need(/^Public domain/.test(credit.licence ?? ''), `photo credit licence must start "Public domain"`)
  else need(!!credit.licence, `photo ${p.asset_ref} needs a credit licence`)
  // The credit under every photograph: creator, date as catalogued, repository, licence, record page.
  for (const k of ['creator', 'date', 'repository', 'page_url'])
    need(typeof credit[k] === 'string' && credit[k].trim() !== '', `photo ${p.asset_ref} needs credit.${k}`)
  need(/^https:\/\//.test(credit.page_url), `photo ${p.asset_ref} credit.page_url must be an https address`)
  need(typeof p.alt === 'string' && p.alt.trim() !== '', 'photo has no alt text')
  need(typeof p.caption === 'string' && p.caption.trim() !== '', 'photo has no caption')
  const placeholder = placeholderDate(asset)
  if (placeholder) {
    // A placeholder catalogue date is never shown: "Postcard, undated" or the period the research gives.
    if (placeholder.date)
      for (const [what, text] of [['credit.date', credit.date], ['caption', p.caption], ['alt', p.alt]])
        need(
          !showsDate(text, placeholder.date),
          `photo ${p.asset_ref} has the placeholder catalogue date ${placeholder.date}, which its ${what} must not show`,
        )
    const period = placeholder.period
    need(
      /\bundated\b/i.test(credit.date) || (!!period && credit.date.toLowerCase().includes(period.toLowerCase())),
      `photo ${p.asset_ref} has a placeholder catalogue date: credit.date must say "Postcard, undated"` +
        (period ? ` or give the period "${period}"` : ''),
    )
  } else {
    // The date in the site's reviewed corrections comes before the catalog's: the catalog may have only a year, or the wrong one.
    const given = ctx.corrected[p.asset_ref]?.date ?? asset.date_as_cataloged ?? ''
    const shown = ISO.test(given) ? dayText(given) : ctx.corrected[p.asset_ref]?.date
    if (shown)
      need(
        credit.date.includes(shown),
        `photo ${p.asset_ref} credit.date "${credit.date}" does not give the date as catalogued, ${shown}`,
      )
  }
  need(!/^(?:photo|image|picture) of/i.test(p.alt.trim()), 'photo alt starts with "Photo of", "Image of" or "Picture of"')
  need(
    Number.isInteger(p.width) && p.width > 0 && Number.isInteger(p.height) && p.height > 0,
    'photo width and height must be positive integers',
  )
  need(typeof p.src === 'string' && p.src !== '', 'photo has no src')
  const library = hcplcId(p.src) ?? hcplcId(credit.page_url)
  return {
    asset: p.asset_ref,
    src: p.src,
    width: p.width,
    height: p.height,
    alt: p.alt,
    caption: p.caption,
    credit: {
      creator: credit.creator,
      date: credit.date,
      repository: credit.repository,
      licence: credit.licence,
      licenceUrl: credit.licence_url ?? null,
      pageUrl: credit.page_url,
      title: credit.title ?? null,
    },
    archive: library && ctx.archiveIds.has(library) ? '/archive/' + library : null,
    // The editors' plain words for the photograph's date, else the research note.
    dateNote: p.date_note ?? dateNoteOf(asset),
  }
}

/** Checks one card against the research and returns it as the page will read it. Throws on a problem. */
export function checkMilestone(m, ctx) {
  const fail = (message) => {
    throw new Error(`Timeline card ${m.slug}: ${message}`)
  }
  const need = (ok, message) => {
    if (!ok) fail(message)
  }
  const events = m.event_refs ?? []
  const claims = m.claim_refs ?? []
  const refs = m.conflict_refs ?? []
  const waivers = m.conflicts_waived ?? {}
  const expected = m.expected_classes ?? {}
  const notes = m.number_notes ?? {}
  need(events.length > 0, 'cites no event')
  need(claims.length > 0, 'cites no claim')

  // 1. Every id it uses exists.
  for (const id of events) need(ctx.events.has(id), `unknown event ${id}`)
  for (const id of claims) need(ctx.claims.has(id), `unknown claim ${id}`)
  for (const id of claims)
    need(!isPrivateClaim(ctx.claims.get(id), ctx), `cites ${id}, which rests on a private source (an owner or internal project message)`)
  for (const id of [...refs, ...Object.keys(waivers)])
    need(ctx.conflicts.has(id), `unknown conflict ${id} (no entry in research/reports/conflicts.md)`)

  // 2. Each cited claim is graded as the card expects, and every expectation is cited.
  for (const id of claims) {
    const actual = ctx.claims.get(id).evidence_class
    need(actual === expected[id], `claim ${id} is graded ${actual}, but the card expects ${expected[id] ?? 'no grade'}`)
  }
  for (const id of Object.keys(expected)) need(claims.includes(id), `expects a grade for ${id}, which it does not cite`)

  // 3. The date agrees with the first event, and an end comes after the start.
  const d = m.date ?? {}
  need(PRECISIONS.includes(d.precision), `unknown date precision ${d.precision}`)
  need(ISO.test(d.start ?? ''), `bad start date ${d.start}`)
  if (d.end != null) {
    need(ISO.test(d.end), `bad end date ${d.end}`)
    need(sortKey(d.end) > sortKey(d.start), `ends (${d.end}) before it starts (${d.start})`)
  }
  const first = ctx.events.get(events[0])
  need(
    agreesWithEvent(d, first),
    `date ${d.start} (${d.precision}) disagrees with its first event ${first.id} (${first.start}, ${first.precision})`,
  )
  const when = whenOf(d.start, d.end, d.precision)
  // An end must come from the record: an end of one of its events or cited claims, or the unit after its
  // latest event (a card from November 2024 whose last event is in August 2025 ends 2025-09).
  if (d.end != null) {
    const evs = events.map((id) => ctx.events.get(id))
    const ends = new Set([...evs.map((e) => e.end), ...claims.map((id) => ctx.claims.get(id).end)].filter(Boolean))
    const latest = evs.map((e) => sortKey(String(e.start ?? ''))).sort().at(-1).slice(0, d.start.length)
    need(
      ends.has(d.end) || d.end === nextUnit(latest),
      `ends ${d.end}, which is neither the end of one of its events or cited claims nor the ${d.start.length === 4 ? 'year' : d.start.length === 7 ? 'month' : 'day'} after its latest event (${nextUnit(latest)})`,
    )
  }
  // A day the accounts dispute reads "October 6 or 10, 1924". Only for a range between two days, and only
  // on a card that shows an open conflict.
  if (d.either != null) {
    need(d.either === true, 'date.either must be true or left out')
    need(
      d.precision === 'range' && /^\d{4}-\d{2}-\d{2}$/.test(d.start) && /^\d{4}-\d{2}-\d{2}$/.test(d.end ?? ''),
      'date.either needs a range from one day to the day after another',
    )
    need(lastIncluded(d.end) > d.start, 'date.either needs two different days')
    need(
      refs.some((id) => ctx.conflicts.get(id)?.open),
      'date.either is only for a date the accounts dispute, and the card shows no open conflict',
    )
    when.text = eitherDate(d.start, d.end)
    when.either = true
  }

  // 4. The era follows from the date.
  const era = eraOf(when.sortKey, ctx.eras)
  need(era?.key === m.era, `is dated ${d.start}, which falls in era ${era?.key}, not ${m.era}`)

  // 6. The media list: photographs, charts, videos and links, in the order the page shows them. An
  // event with nothing to show has an empty list.
  need(Array.isArray(m.media), 'needs a media list (empty when there is nothing to show)')
  const seenMedia = new Set()
  const media = m.media.map((item) => {
    need(MEDIA_TYPES.includes(item.type), `unknown media type ${item.type}`)
    const id = item.asset_ref ?? item.kind ?? item.video ?? item.href
    need(!!id && !seenMedia.has(id), `shows ${id} twice, or an item with no asset, chart, video or address`)
    seenMedia.add(id)
    if (item.type === 'photo') return { type: 'photo', ...checkPhoto(item, ctx, need) }
    if (item.type === 'figure') return { type: 'figure', ...checkFigure(item, { ctx, claims, need, fail }) }
    if (item.type === 'video') {
      // The video itself is looked up in src/content/linked-videos.ts when the page is built
      // (timeline.ts). Its still is one of the site's own cleared photographs, never YouTube's.
      need(/^[a-z0-9-]+$/.test(item.video ?? ''), `bad video ${item.video}`)
      return { type: 'video', video: item.video, still: item.still ? checkPhoto(item.still, ctx, need) : null }
    }
    need(/^https:\/\//.test(item.href ?? ''), 'a link needs an https href')
    need(typeof item.holder === 'string' && item.holder.trim() !== '', 'a link needs a holder')
    return { type: 'link', href: item.href, holder: item.holder }
  })

  // 9. Copy: title and text length, punctuation, dashes and banned phrases. The title says what
  // happened; the short name is what the list beside the timeline shows.
  const titleWords = words(m.title ?? '').length
  need(titleWords >= 4 && titleWords <= 14, `title has ${titleWords} words (4 to 14)`)
  need(!/[:?!]/.test(m.title), 'title contains a colon, question mark or exclamation mark')
  need(!/\.$/.test(m.title), 'title ends with a period')
  const short = m.short ?? ''
  need(short.trim() !== '' && short.length <= 32, `short name "${short}" must be 1 to 32 characters`)
  need(!/[:?!.]$/.test(short), 'short name ends with punctuation')
  const paragraphs = m.text
  need(
    Array.isArray(paragraphs) && paragraphs.length >= 1 && paragraphs.length <= 3 && paragraphs.every((p) => typeof p === 'string' && p.trim() === p && p !== ''),
    'text must be a list of one to three paragraphs',
  )
  const text = paragraphs.join(' ')
  const textWords = words(text).length
  need(textWords >= 40 && textWords <= 140, `text has ${textWords} words (40 to 140)`)
  // The search index carries only the first sentence, so it says what happened by itself.
  const summary = sentenceList(paragraphs[0])[0]
  need(words(summary).length <= 40, `the first sentence has ${words(summary).length} words (40 at most)`)
  const page = m.links?.page ?? null
  const copy = [
    ['title', m.title],
    ['short name', short],
    ['text', text],
    ...m.media.flatMap((item) => [
      ['photo alt', item.alt ?? item.still?.alt],
      ['photo caption', item.caption ?? item.still?.caption],
      ['photo date_note', item.date_note ?? item.still?.date_note],
      ['figure title', item.title],
      ['link holder', item.holder],
    ]),
    ['page link text', page?.text],
    ...Object.entries(waivers).map(([id, reason]) => ['waiver of ' + id, reason]),
  ]
  for (const [what, text] of copy) {
    if (text == null) continue
    const hits = bannedHits(String(text), ctx.rules)
    need(!hits.length, `${what} uses ${hits.join(', ')}`)
  }

  // 10. Every number a reader would check is in a cited claim, a cited event title or the date.
  const known = new Set()
  const learn = (text) => {
    for (const t of allNumbers(String(text ?? ''))) {
      known.add(t)
      if (t.includes('.')) known.add(String(Number(t)))
    }
  }
  for (const id of claims) learn(ctx.claims.get(id).value)
  for (const id of events) learn(ctx.events.get(id).title)
  learn(when.text)
  for (const t of numberTokens(m.title + ' ' + text)) {
    const found = known.has(t) || (t.includes('.') && known.has(String(Number(t))))
    need(
      found || Object.hasOwn(notes, t),
      `the number ${t} is in no cited claim, cited event title or the card's date (number_notes can explain it)`,
    )
  }

  // 11. Conflicts: every open one attached through a cited claim is shown or waived with a reason.
  const attached = attachedConflicts(claims, ctx)
  for (const id of attached)
    if (ctx.conflicts.get(id).open)
      need(refs.includes(id) || Object.hasOwn(waivers, id), `open conflict ${id} is attached to a cited claim but neither shown nor waived`)
  for (const id of refs) need(attached.includes(id), `shows conflict ${id}, which none of its cited claims carries`)
  for (const [id, reason] of Object.entries(waivers)) {
    need(attached.includes(id), `waives conflict ${id}, which none of its cited claims carries`)
    need(typeof reason === 'string' && reason.trim() !== '', `waiver of ${id} has no reason`)
  }

  // 12. Link targets exist.
  const map = m.links?.map ?? {}
  const allowed = ['year', 'place', 'landmark', 'layer', 'house']
  for (const k of Object.keys(map)) need(allowed.includes(k), `unknown map link field ${k}`)
  if (map.year !== undefined)
    need(Number.isInteger(map.year) && map.year >= 1879 && map.year <= 2026, `map year ${map.year} is outside Explore's 1879 to 2026`)
  need(['place', 'landmark', 'layer'].filter((k) => map[k] !== undefined).length <= 1, 'map link names more than one target')
  if (map.landmark !== undefined) need(ctx.landmarkSlugs.has(map.landmark), `unknown landmark ${map.landmark}`)
  if (map.place !== undefined) need(ctx.placeSlugs.has(map.place), `unknown place ${map.place}`)
  if (map.layer !== undefined) {
    need(map.layer === 'houses', `unknown map layer ${map.layer}`)
    need(ctx.houseSlugs.has(map.house), `unknown house ${map.house}`)
  } else need(map.house === undefined, 'a house link needs layer "houses"')
  const story = m.links?.story ?? null
  let storyLink = null
  if (story) {
    // A chapter of one of the Island Stories series ("after-1945/the-island-fills-up"), or a story.
    // The chapter itself is looked up when the page is built (storyLink in src/content/timeline.ts).
    const chapter = /^(creation-1924-1926|interwar-1927-1945|after-1945)\/([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(story)
    need(!!chapter || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(story), `bad story link ${story}`)
    storyLink = chapter
      ? { kind: 'chapter', series: chapter[1], slug: chapter[2], href: '/stories/' + story }
      : { kind: 'story', slug: story, href: '/stories/' + story }
  }
  if (page) {
    need(typeof page.href === 'string' && page.href.startsWith('/'), `page link ${page.href} must be a site path`)
    need(typeof page.text === 'string' && page.text.trim() !== '', 'page link has no text')
  }
  const evidenceClass = labelOf(
    claims.map((id) => ctx.claims.get(id).evidence_class),
    'Timeline card ' + m.slug,
  )
  return {
    slug: m.slug,
    era: m.era,
    events,
    when,
    title: m.title,
    short,
    text,
    paragraphs,
    summary,
    claims,
    evidence_class: evidenceClass,
    evidence: evidenceText[evidenceClass],
    accountsDiffer: refs.some((id) => ctx.conflicts.get(id).open),
    conflicts: refs,
    waived: Object.entries(waivers).map(([id, reason]) => ({ id, reason })),
    media,
    // The event's first photograph, for the pages that show one picture of it (the homepage).
    photo: media.find((item) => item.type === 'photo') ?? null,
    links: { map: mapHref(map), story: storyLink, page: page ? { href: page.href, text: page.text } : null },
  }
}

// ---- The list of cards and the eras ----------------------------------------------------------------
const ERA_KEYS = ['before', 'making', 'bust', 'filling', 'settled', 'storms']
function checkEras(eras, rules) {
  assert.deepEqual(
    eras.map((e) => e.key),
    ERA_KEYS,
    'eras.json must list the six eras in order',
  )
  eras.forEach((e, i) => {
    if (i === 0) assert.equal(e.start, null, 'The first era must start open')
    else assert.equal(e.start, eras[i - 1].end, `Era ${e.key} must start where ${eras[i - 1].key} ends`)
    for (const field of ['title', 'span', 'sentence', 'intro']) {
      assert.ok(typeof e[field] === 'string' && e[field].trim(), `Era ${e.key} has no ${field}`)
      const hits = bannedHits(e[field], rules)
      assert.ok(!hits.length, `Era ${e.key} ${field} uses ${hits.join(', ')}`)
    }
  })
  assert.equal(eras.at(-1).end, null, 'The last era must run to today')
}
/** An era's introduction sums up its own events: at least three of them, and no number they do not give. */
function checkEraIntros(eras, milestones) {
  for (const e of eras) {
    const own = milestones.filter((m) => m.era === e.key)
    assert.ok(own.length >= 3, `Era ${e.key} has ${own.length} events; every era needs at least three`)
    const n = sentenceList(e.intro).length
    assert.ok(n >= 2 && n <= 4, `Era ${e.key} intro has ${n} sentences (2 to 4)`)
    const known = new Set(own.flatMap((m) => allNumbers([m.when.text, m.title, m.text].join(' '))))
    for (const t of numberTokens(e.intro)) assert.ok(known.has(t), `Era ${e.key} intro gives ${t}, which none of its events says`)
  }
}
function checkList(milestones) {
  assert.ok(
    milestones.length >= 30 && milestones.length <= 45,
    `The timeline has ${milestones.length} cards; keep it between 30 and 45`,
  )
  const seen = new Set()
  milestones.forEach((m, i) => {
    assert.ok(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(m.slug), `Timeline card slug ${m.slug} is not a plain slug`)
    assert.ok(!seen.has(m.slug), `Timeline card slug ${m.slug} repeats`)
    seen.add(m.slug)
    if (i > 0)
      assert.ok(
        milestones[i - 1].when.sortKey <= m.when.sortKey,
        `Timeline card ${m.slug} (${m.when.start}) comes after ${milestones[i - 1].slug} (${milestones[i - 1].when.start}); keep the cards in date order`,
      )
  })
}

// ---- Rows ------------------------------------------------------------------------------------------
export const CATEGORIES = [
  { key: 'main', name: 'Main events', mark: 'dot' },
  { key: 'storms', name: 'Storms', mark: 'ring' },
  { key: 'landmarks', name: 'Landmarks and buildings', mark: 'square-ink' },
  { key: 'village', name: 'The Village', mark: 'square-gold' },
  { key: 'davis', name: 'D. P. Davis and his houses', mark: 'diamond' },
  { key: 'sky', name: 'Sky and water', mark: 'triangle' },
  { key: 'law', name: 'Land and law', mark: 'line' },
  { key: 'maps', name: 'Maps and aerial photographs', mark: 'circle' },
  { key: 'memories', name: "Neighbors' memories", mark: 'dot-hollow' },
]
const ROW_CATEGORIES = CATEGORIES.map((c) => c.key).filter((k) => k !== 'main' && k !== 'memories')
// The village moments in src/content/village.ts: the same regex and titles (a unit test compares them).
const VILLAGE_MAJOR = /^(construction|fire|demolition|earlier building|permit: (facade or exterior|demolition \(partial\)|storm repair))/
const villageTitle = (c, address) =>
  c.text && !c.type.startsWith('construction (')
    ? `${address}: ${c.text}`
    : c.type === 'construction (assessor year)'
      ? `${address}: assessor’s year built`
      : `${address}: ${c.type}`
const slugOf = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
const precisionOf = (date) => ['year', 'month', 'day'][date.split('-').length - 1]
/** A village research date: "1926-01-13", "1926-04", "1935", or a span "1925-08/1926-04". */
function villageDate(date) {
  const [a, b] = date.split('/')
  assert.ok(ISO.test(a) && (b === undefined || ISO.test(b)), 'Unreadable village date ' + date)
  if (b === undefined) return { start: a, end: null, precision: precisionOf(a) }
  assert.equal(a.length, b.length, 'Village span with mixed precision ' + date)
  return { start: a, end: nextUnit(b), precision: precisionOf(a) }
}

function buildRows(inputs, ctx, milestones) {
  const { compiled } = inputs
  const cfg = inputs.rows
  const bySlug = new Map(milestones.map((m) => [m.slug, m]))
  const fail = (message) => {
    throw new Error('Timeline rows: ' + message)
  }

  // Main: every event a card names, plus those rows.json marks as covered by a card.
  const main = new Set(milestones.flatMap((m) => m.events))
  const covered = new Map()
  for (const c of cfg.covered) {
    if (!bySlug.has(c.card)) fail(`${c.id} is covered by an unknown card ${c.card}`)
    if (!c.reason?.trim()) fail(`${c.id} is covered with no reason`)
    covered.set(c.id, c)
    if (c.id.startsWith('evt-')) main.add(c.id)
  }

  // Suppressed rows, each with its reason; every suppression must match something.
  const suppressed = new Map()
  for (const s of cfg.suppressed) {
    if (suppressed.has(s.id)) fail(`${s.id} is suppressed twice`)
    if (!s.reason?.trim()) fail(`${s.id} is suppressed with no reason`)
    const hits = bannedHits(s.reason, ctx.rules)
    if (hits.length) fail(`the reason for suppressing ${s.id} uses ${hits.join(', ')}`)
    suppressed.set(s.id, s.reason)
  }
  const usedSuppressions = new Set()

  // One category per event.
  const categoryOf = new Map()
  for (const [category, ids] of Object.entries(cfg.categories)) {
    if (!ROW_CATEGORIES.includes(category)) fail(`unknown category ${category}`)
    for (const id of ids) {
      if (categoryOf.has(id)) fail(`${id} is in two categories, ${categoryOf.get(id)} and ${category}`)
      categoryOf.set(id, category)
    }
  }

  // What the site already publishes, by research id, from the first source in priority order. The
  // series timelines are the creation series' (1860 to 1934) and After the Boom's (1926 to 1945); an
  // event both publish keeps its creation row.
  const published = new Map()
  const publish = (source, list) => {
    for (const rec of list) if (!published.has(rec.id)) published.set(rec.id, { source, rec })
  }
  publish('storms', compiled.storms.storms)
  publish('creation', compiled.creation.timeline)
  publish('interwar', compiled.interwar.timeline)
  publish('houses', compiled.houses.timeline)
  publish('village-sales', compiled.village.sales)
  publish('old-tampa-photos', compiled.otp.events)
  for (const id of categoryOf.keys())
    if (!published.has(id)) fail(`${id} is given a category, but no compiled page publishes it`)
  for (const id of suppressed.keys())
    if (id.startsWith('evt-') && !published.has(id)) fail(`${id} is suppressed, but no compiled page publishes it`)

  const claimClasses = (ids, what) => {
    if (!ids?.length) fail(`${what} has no claims to grade it`)
    return ids.map((id) => {
      const c = ctx.claims.get(id)
      if (!c) fail(`${what} cites unknown claim ${id}`)
      return c.evidence_class
    })
  }
  const eventClaims = (id) => {
    const e = ctx.events.get(id)
    if (!e) fail(`unknown research event ${id}`)
    return claimClasses(e.claim_refs, 'research event ' + id)
  }
  const rows = []
  const add = (row) => {
    for (const dash of ctx.rules.dashes)
      if (row.title.includes(dash)) fail(`row ${row.id} title contains a dash: ${row.title}`)
    if (!row.evidence) fail(`row ${row.id} has no evidence word`)
    if (!row.href.startsWith('/')) fail(`row ${row.id} links outside the site: ${row.href}`)
    rows.push({ ...row, era: eraOf(row.when.sortKey, ctx.eras).key, thumb: null })
  }

  // Events from the compiled pages.
  for (const [id, { source, rec }] of published) {
    if (main.has(id)) {
      if (categoryOf.has(id) || suppressed.has(id)) fail(`${id} is on a card and also given a category or suppressed`)
      continue
    }
    if (suppressed.has(id)) {
      if (categoryOf.has(id)) fail(`${id} is suppressed and also given a category`)
      usedSuppressions.add(id)
      continue
    }
    const category = categoryOf.get(id)
    if (!category) fail(`${id} (published by ${source}) is neither on a card, suppressed with a reason, nor in a category`)
    if (source === 'storms') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(rec.start) || (rec.end && !/^\d{4}-\d{2}-\d{2}$/.test(rec.end)))
        fail(`storm ${id} is not dated to the day`)
      add({
        id,
        category,
        when: whenOf(rec.start, rec.end, 'day'),
        title: cleanTitle(rec.title),
        evidence_class: rec.evidence,
        evidence: stormEvidence(rec.evidence),
        href: '/storms?event=' + id,
        source,
        events: [id],
      })
    } else if (source === 'creation') {
      add({
        id,
        category,
        when: whenOf(rec.start, rec.end, rec.precision),
        title: cleanTitle(rec.title),
        evidence_class: rec.evidence_class,
        evidence: evidenceText[rec.evidence_class],
        href: '/stories/creation-1924-1926#timeline-' + id,
        source,
        events: [id],
      })
    } else if (source === 'interwar') {
      add({
        id,
        category,
        when: whenOf(rec.start, rec.end, rec.precision),
        title: cleanTitle(rec.title),
        evidence_class: rec.evidence_class,
        evidence: evidenceText[rec.evidence_class],
        href: '/stories/interwar-1927-1945#timeline-' + id,
        source,
        events: [id],
      })
    } else if (source === 'houses') {
      const cls = labelOf(eventClaims(id), 'Timeline row ' + id)
      add({
        id,
        category,
        when: whenOf(rec.start, rec.end, rec.precision),
        title: cleanTitle(rec.title),
        evidence_class: cls,
        evidence: evidenceText[cls],
        href: '/houses#event-' + id,
        source,
        events: [id],
      })
    } else if (source === 'village-sales') {
      const cls = labelOf(claimClasses(rec.claims, 'village sale ' + id), 'Timeline row ' + id)
      const year = Number(rec.start.slice(0, 4))
      const href = cfg.villageSales[id] ?? (year >= 1925 ? '/village?year=' + year : null)
      if (!href) fail(`village sale ${id} (${year}) has no story page, and the Village starts in 1925`)
      add({
        id,
        category,
        when: whenOf(rec.start, rec.until, rec.precision),
        title: cleanTitle(rec.title),
        evidence_class: cls,
        evidence: evidenceText[cls],
        href,
        source,
        events: [id],
      })
    } else {
      const e = ctx.events.get(id)
      if (!e) fail(`unknown research event ${id}`)
      const cls = labelOf(eventClaims(id), 'Timeline row ' + id)
      add({
        id,
        category,
        when: whenOf(e.start, e.end, e.precision),
        title: cleanTitle(rec.name),
        evidence_class: cls,
        evidence: evidenceText[cls],
        href: '/places/' + rec.slug,
        source,
        events: [id],
      })
    }
  }
  for (const id of Object.keys(cfg.villageSales))
    if (!rows.some((r) => r.id === id && r.source === 'village-sales')) fail(`villageSales names ${id}, which is no village sale row`)

  // Village building changes, titled as the Village page titles them.
  const vc = cfg.villageChanges
  const buildings = new Map(compiled.village.buildings.map((b) => [b.id, b]))
  const villageIds = new Set()
  for (const c of compiled.village.changes) {
    if (!VILLAGE_MAJOR.test(c.type) || c.type.startsWith('permit')) continue
    const date = villageDate(c.date)
    if (sortKey(date.start) < sortKey(vc.from)) continue
    const id = `vlg-${c.building}-${c.date}-${slugOf(c.type)}`
    if (villageIds.has(id)) fail(`two village changes share the id ${id}`)
    villageIds.add(id)
    if (suppressed.has(id)) {
      usedSuppressions.add(id)
      continue
    }
    add({
      id,
      category: vc.category,
      when: whenOf(date.start, date.end, date.precision),
      // An assessor's year is the only date for most of these buildings, so the row says whose it is.
      title:
        c.type === 'construction (assessor year)'
          ? `${buildings.get(c.building).address} ${vc.assessorYear}`
          : villageTitle(c, buildings.get(c.building)?.address ?? 'Davis Islands Coliseum'),
      evidence_class: c.evidence_class,
      evidence: evidenceText[c.evidence_class],
      href: '/village?year=' + date.start.slice(0, 4),
      source: 'village-changes',
      events: [],
    })
  }

  // Buildout readings of the aerial photographs.
  const bo = cfg.buildout
  const wanted = new Map(bo.rows.map((r) => [r.id, r]))
  const fmt = (n) => n.toLocaleString('en-US')
  for (const snap of compiled.buildout.snapshots) {
    if (covered.has(snap.id)) continue
    const r = wanted.get(snap.id)
    if (!r) fail(`buildout reading ${snap.id} is neither a row nor covered by a card`)
    wanted.delete(snap.id)
    const c = snap.counts
    const total = c.built + c.vacant + c.unclear
    if (!snap.claim.value.includes(`of ${total} parcels`)) fail(`${snap.id}: ${total} parcels is not in ${snap.claim.id}`)
    const date = r.date ?? { start: snap.start, end: null, precision: 'day' }
    if (date.start !== snap.start) fail(`${snap.id} starts ${snap.start}, not ${date.start}`)
    if (!ISO.test(date.start) || precisionOf(date.start) !== (date.precision === 'month' ? 'month' : date.precision))
      fail(`${snap.id} date ${date.start} does not match precision ${date.precision}`)
    // The research event of the flight the reading was made from: the same day (or a coarser date
    // that contains it) and, when the reading names its flight, the same flight.
    const flight = /\bflight (\w+)/i.exec(snap.image ?? '')?.[1]
    for (const e of r.events ?? []) {
      const event = ctx.events.get(e)
      if (!event) fail(`${snap.id} names unknown event ${e}`)
      if (!snap.start.startsWith(event.start)) fail(`${snap.id} (${snap.start}) names ${e}, dated ${event.start}`)
      if (flight && !new RegExp(`\\bflight ${flight}\\b`, 'i').test(event.title))
        fail(`${snap.id} reads flight ${flight}, but ${e} is "${event.title}"`)
    }
    add({
      id: snap.id,
      category: bo.category,
      when: whenOf(date.start, date.end, date.precision),
      title: `From the air, ${fmt(c.built)} to ${fmt(c.built + c.unclear)} of ${fmt(total)} parcels have a building`,
      evidence_class: snap.claim.evidence_class,
      evidence: evidenceText[snap.claim.evidence_class],
      href: '/explore?year=' + date.start.slice(0, 4),
      source: 'buildout',
      events: r.events ?? [],
    })
  }
  if (wanted.size) fail(`buildout rows name unknown readings: ${[...wanted.keys()].join(', ')}`)
  for (const c of covered.keys())
    if (c.startsWith('snap-') && !ctx.snapshots.has(c)) fail(`covered reading ${c} is not in buildout.generated.json`)

  // Waterfront milestones from the landmark pages, joined to research events by year.
  const wf = cfg.waterfront
  const wfRows = new Map(wf.rows.map((r) => [r.id, r]))
  const wfIntake = new Set(wf.intake)
  const intake = []
  const wfSlug = (key) => {
    const slug = wf.slugs[key]
    if (!slug || !ctx.landmarkSlugs.has(slug)) fail(`waterfront landmark ${key} has no landmark-index slug`)
    return slug
  }
  const joined = (r, year) => {
    if (!r.events?.length) fail(`${r.id} joins no research event`)
    for (const e of r.events) {
      const event = ctx.events.get(e)
      if (!event) fail(`${r.id} joins unknown event ${e}`)
      if (Number(event.start.slice(0, 4)) !== year) fail(`${r.id} joins ${e}, dated ${event.start}, not ${year}`)
    }
    const date = r.date ?? ctx.events.get(r.events[0])
    if (!r.date && r.events.length > 1) fail(`${r.id} joins several events and needs its own date`)
    return whenOf(date.start, date.end, date.precision)
  }
  const wfClass = (r) => labelOf((r.events ?? []).flatMap((e) => eventClaims(e)), 'waterfront row ' + r.id)
  const wfIds = new Set()
  for (const l of compiled.landmarks.landmarks)
    for (const ms of l.milestones) {
      const id = `wf-${l.id}-${ms.year}`
      if (wfIds.has(id)) fail(`two waterfront milestones share the id ${id}`)
      wfIds.add(id)
      if (suppressed.has(id)) {
        usedSuppressions.add(id)
        continue
      }
      if (wfIntake.has(id)) {
        intake.push({
          ref: id,
          what: `${l.name}: ${ms.text} (${ms.date})`,
          reason: 'Published waterfront milestone with no research event or grade. Needs intake review.',
        })
        wfIntake.delete(id)
        continue
      }
      const r = wfRows.get(id)
      if (!r) fail(`waterfront milestone ${id} (${l.name}, ${ms.date}) is neither a row, suppressed nor intake`)
      if (r.framing) fail(`${id} is a landmark milestone, not a framing entry`)
      wfRows.delete(id)
      const cls = wfClass(r)
      add({
        id,
        category: r.category,
        when: joined(r, ms.year),
        title: `${l.name}: ${ms.text}`,
        evidence_class: cls,
        evidence: evidenceText[cls],
        href: `/explore?landmark=${wfSlug(l.id)}&year=${ms.year}`,
        source: 'waterfront',
        events: r.events,
      })
    }
  // Framing landmarks (the garden club): a fact the landmark pages publish, joined to its event.
  for (const r of [...wfRows.values()]) {
    if (!r.framing) continue
    const f = compiled.landmarks.framing.find((x) => x.id === r.framing)
    if (!f) fail(`${r.id} names framing landmark ${r.framing}, which landmarks.generated.json does not publish`)
    const year = Number(/-(\d{4})$/.exec(r.id)?.[1])
    if (!f.summary.includes(String(year))) fail(`${r.id}: the published ${f.name} summary does not give ${year}`)
    const slug = wfSlug(r.framing)
    if (!(compiled.landmarkStories[slug]?.highlights ?? []).includes(r.text))
      fail(`${r.id}: "${r.text}" is not a published highlight of ${slug}`)
    wfRows.delete(r.id)
    const cls = wfClass(r)
    add({
      id: r.id,
      category: r.category,
      when: joined(r, year),
      title: `${f.name}: ${r.text}`,
      evidence_class: cls,
      evidence: evidenceText[cls],
      href: `/explore?landmark=${slug}&year=${year}`,
      source: 'waterfront',
      events: r.events,
    })
  }
  if (wfRows.size) fail(`waterfront rows name unknown milestones: ${[...wfRows.keys()].join(', ')}`)
  if (wfIntake.size) fail(`waterfront intake names unknown milestones: ${[...wfIntake].join(', ')}`)

  for (const id of suppressed.keys()) if (!usedSuppressions.has(id)) fail(`${id} is suppressed but matches no row`)
  for (const r of rows) if (!ROW_CATEGORIES.includes(r.category)) fail(`row ${r.id} has unknown category ${r.category}`)
  const ids = new Set()
  for (const r of rows) {
    if (ids.has(r.id)) fail(`row id ${r.id} repeats`)
    ids.add(r.id)
  }

  // Plain titles for rows whose published title is written for researchers. Research keeps its own
  // title, and every number in the new one must be in that title, in the row's date or in a claim of
  // its events.
  for (const [id, title] of Object.entries(cfg.titles)) {
    const row = rows.find((r) => r.id === id)
    if (!row) fail(`titles words ${id}, which is no row`)
    if (typeof title !== 'string' || !title.trim()) fail(`the title of ${id} is empty`)
    const hits = bannedHits(title, ctx.rules)
    if (hits.length) fail(`the title of ${id} uses ${hits.join(', ')}`)
    const events = row.events.map((e) => ctx.events.get(e))
    const known = [
      row.title,
      row.when.text,
      ...events.flatMap((e) => [e.title, ...(e.claim_refs ?? []).map((c) => ctx.claims.get(c)?.value)]),
    ]
    const stray = strayNumbers(title, known)
    if (stray.length) fail(`the title of ${id} gives ${stray.join(', ')}, which its record does not`)
    row.title = title
  }

  // Thumbnails, only for rows that show the event itself, only with a known size.
  let thumbs = 0
  for (const t of cfg.thumbs) {
    const row = rows.find((r) => r.id === t.row)
    if (!row) fail(`thumbnail for unknown row ${t.row}`)
    const asset = ctx.assets.get(t.asset)
    if (!asset) fail(`thumbnail for ${t.row} names unknown asset ${t.asset}`)
    if (!isCleared(asset.rights_status)) fail(`thumbnail ${t.asset} has rights "${asset.rights_status}", which are not cleared`)
    if (!isPublicDomain(asset.rights_status)) fail(`thumbnail ${t.asset} needs a public domain credit line`)
    // The one-line credit prints the catalogue date, so it must be a real one.
    const placeholder = placeholderDate(asset)
    if (placeholder) fail(`thumbnail ${t.asset} has a placeholder catalogue date (${placeholder.date ?? 'unknown'}), which its credit line would print`)
    if (!ISO.test(asset.date_as_cataloged ?? '')) fail(`thumbnail ${t.asset} has no catalogue date for its credit line`)
    if (!/Burgert/.test(`${asset.creator ?? ''} ${asset.repository ?? ''}`)) fail(`thumbnail ${t.asset} is not a Burgert Brothers photograph`)
    if (!t.alt?.trim() || /^(?:photo|image|picture) of/i.test(t.alt)) fail(`thumbnail ${t.asset} needs plain alt text`)
    const credit = `Burgert Brothers, ${dayText(asset.date_as_cataloged)}. Tampa-Hillsborough County Public Library System. Public domain (NoC-US).`
    for (const [what, text] of [['alt', t.alt], ['credit', credit]]) {
      const hits = bannedHits(text, ctx.rules)
      if (hits.length) fail(`thumbnail ${t.asset} ${what} uses ${hits.join(', ')}`)
    }
    const media = Object.values(compiled.landmarkStories)
      .flatMap((s) => s.media ?? [])
      .find((m) => m.asset_id === t.asset)
    const library = hcplcId(asset.image_url) ?? hcplcId(asset.url)
    const src = media?.thumb_url ?? (library ? `https://digitalcollections.hcplc.org/iiif/2/p15391coll1:${library}/full/480,/0/default.jpg` : null)
    // A real size only: the one given here, or the asset's own pixel size scaled to 480 wide.
    const native = asset.image_dimensions_px
    const size =
      t.width && t.height
        ? { width: t.width, height: t.height }
        : Array.isArray(native) && native[0] > 0 && native[1] > 0
          ? { width: 480, height: Math.round((480 * native[1]) / native[0]) }
          : null
    if (!src || !size) continue
    row.thumb = { src, width: size.width, height: size.height, alt: t.alt, credit }
    thumbs += 1
  }

  // Held events (the spec's list) and the facts that need intake review.
  const held = cfg.held.map((h) => {
    const e = ctx.events.get(h.id)
    if (!e) fail(`held event ${h.id} is not in the research catalogs`)
    if (!h.reason?.trim()) fail(`held event ${h.id} has no reason`)
    for (const text of [h.reason, h.title ?? '']) {
      const hits = bannedHits(text, ctx.rules)
      if (hits.length) fail(`held event ${h.id} uses ${hits.join(', ')}`)
    }
    return { id: h.id, title: h.title ?? e.title, reason: h.reason }
  })
  const heldIds = new Set(held.map((h) => h.id))
  const rowEvents = new Set(rows.flatMap((r) => r.events))
  const listed = new Set(cfg.intake.events)
  for (const id of cfg.intake.events) {
    const e = ctx.events.get(id)
    if (!e) fail(`intake event ${id} is not in the research catalogs`)
    if (e.claim_refs?.length) fail(`intake event ${id} has claims; give it a row instead`)
    if (main.has(id) || heldIds.has(id) || rowEvents.has(id)) fail(`intake event ${id} is already on a card, held or a row`)
    intake.push({
      ref: id,
      what: `${e.title} (${eventDate(e.start, e.end ?? null, e.precision)})`,
      reason: 'Research event with no claim. Needs intake review.',
    })
  }
  const num = (id) => Number(id.slice(4))
  const { from, to } = cfg.intake.landmarkEvents
  for (const id of ctx.events.keys())
    if (/^evt-\d+$/.test(id) && num(id) >= num(from) && num(id) <= num(to) && !main.has(id) && !heldIds.has(id) && !listed.has(id))
      fail(`landmark event ${id} is neither on a card, held nor listed for intake review`)
  if (cfg.intake.landmarkIndexYears)
    for (const l of landmarkList(compiled.landmarkIndex)) {
      if (l.year_built == null && l.year_demolished == null) continue
      const years = [l.year_built != null && `built ${l.year_built}`, l.year_demolished != null && `demolished ${l.year_demolished}`]
      intake.push({
        ref: 'landmark-index:' + l.slug,
        what: `${l.name}: ${years.filter(Boolean).join(', ')}`,
        reason: 'Landmark catalog year, published without a research event. Needs intake review.',
      })
    }

  // Every other research event: an event that sits only in a raw research file is listed for intake
  // review, never shown (the spec, section 9), unless rows.json leaves its range out with a reason.
  const excluded = (cfg.intake.excluded ?? []).map((x) => {
    for (const end of [x.from, x.to]) if (!ctx.events.has(end)) fail(`excluded range ends at unknown event ${end}`)
    if (!x.reason?.trim()) fail(`excluded range ${x.from} to ${x.to} has no reason`)
    const hits = bannedHits(x.reason, ctx.rules)
    if (hits.length) fail(`the reason for leaving out ${x.from} to ${x.to} uses ${hits.join(', ')}`)
    return x
  })
  const leftOut = (id) => excluded.some((x) => num(id) >= num(x.from) && num(id) <= num(x.to))
  const accounted = new Set([...main, ...heldIds, ...rowEvents, ...rows.map((r) => r.id), ...suppressed.keys(), ...listed])
  for (const [id, e] of [...ctx.events].sort(([a], [b]) => num(a) - num(b))) {
    if (!/^evt-\d+$/.test(id) || accounted.has(id) || leftOut(id)) continue
    // A card may already cite the event's claims; say so, so the review can start there.
    const cited = milestones
      .map((m) => [m.slug, (e.claim_refs ?? []).filter((c) => m.claims.includes(c))])
      .filter(([, claims]) => claims.length)
      .map(([slug, claims]) => `${slug} (${claims.join(', ')})`)
    intake.push({
      ref: id,
      what: `${e.title} (${eventDate(e.start, e.end ?? null, e.precision)})`,
      reason:
        'Research event that no compiled selection publishes.' +
        (cited.length ? ` A card already cites its claims: ${cited.join('; ')}.` : '') +
        ' Needs intake review.',
    })
  }

  // Date, then the legend's order, then id by code point (the same on every machine, whatever its locale).
  const order = (r) => ROW_CATEGORIES.indexOf(r.category)
  const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0)
  rows.sort((a, b) => byCode(a.when.sortKey, b.when.sortKey) || order(a) - order(b) || byCode(a.id, b.id))
  return {
    rows,
    suppressed: cfg.suppressed.map((s) => ({ id: s.id, reason: s.reason })),
    held,
    intake,
    thumbs: { shown: thumbs, asked: cfg.thumbs.length },
  }
}

// ---- Nothing from Resident Stories ----------------------------------------------------------------
const STORY_KEYS = new Set(['byline', 'isFamilyStory', 'dateLabel', 'datePrecision', 'dateStart', 'dateEnd', 'excerpt', 'photoCount'])
function assertNoResidentStories(value, path = '$') {
  if (Array.isArray(value)) value.forEach((v, i) => assertNoResidentStories(v, `${path}[${i}]`))
  else if (value && typeof value === 'object')
    for (const [k, v] of Object.entries(value)) {
      assert.ok(!STORY_KEYS.has(k), `Resident Stories field ${k} at ${path}`)
      assertNoResidentStories(v, `${path}.${k}`)
    }
  else if (typeof value === 'string') assert.ok(!value.includes('/stories/residents'), `Resident Stories link at ${path}`)
}

// ---- No research id on the page --------------------------------------------------------------------
/**
 * Every piece of text the page shows from the compiled file, with where it is: each card's words, its
 * photograph's and figure's (the research's date note among them), the claims and disputes View
 * sources quotes, the sources they cite (listed on the sources page too), the rows and the eras. Ids,
 * links and the lists the page never shows (held, intake, suppressed) are not text a reader sees.
 */
function shownText(generated) {
  const out = []
  const add = (where, text) => {
    if (typeof text === 'string') out.push([where, text])
  }
  for (const m of generated.milestones) {
    const card = `card ${m.slug}`
    add(`title of ${card}`, m.title)
    add(`text of ${card}`, m.text)
    add(`short name of ${card}`, m.short)
    for (const item of m.media) {
      const photo = item.type === 'photo' ? item : item.type === 'video' ? item.still : null
      if (photo) {
        add(`photograph alt text of ${card}`, photo.alt)
        add(`photograph caption of ${card}`, photo.caption)
        add(`photograph date note of ${card} (from ${photo.asset})`, photo.dateNote)
        for (const k of ['creator', 'date', 'repository', 'licence', 'title']) add(`photograph credit ${k} of ${card}`, photo.credit[k])
      }
      if (item.type === 'figure') for (const k of ['title', 'caption', 'alt']) add(`figure ${k} of ${card}`, item[k])
      if (item.type === 'link') add(`photograph holder of ${card}`, item.holder)
    }
    add(`page link of ${card}`, m.links.page?.text)
    for (const w of m.waived) add(`waiver of ${w.id} on ${card}`, w.reason)
  }
  for (const c of Object.values(generated.claims)) add(`words of claim ${c.id}`, c.value)
  for (const c of Object.values(generated.conflicts)) for (const k of WORDED) add(`${k} of conflict ${c.id}`, c[k])
  for (const s of Object.values(generated.sources))
    for (const k of ['title', 'creator', 'publisher', 'date', 'repository']) add(`${k} of source ${s.id}`, s[k])
  for (const r of generated.rows) {
    add(`title of row ${r.id}`, r.title)
    add(`thumbnail alt text of row ${r.id}`, r.thumb?.alt)
    add(`thumbnail credit of row ${r.id}`, r.thumb?.credit)
  }
  for (const e of generated.eras) for (const k of ['title', 'span', 'sentence', 'intro']) add(`${k} of era ${e.key}`, e[k])
  return out
}
/**
 * Stops when a research id is left in any text the page shows, naming where. withoutIds takes ids out
 * of parentheticals; one anywhere else means the words were written for researchers, so a register
 * entry like that needs public wording before a card can show or waive it.
 */
function assertNoResearchIds(generated) {
  for (const [where, text] of shownText(generated)) {
    const id = RESEARCH_ID.exec(text)?.[0]
    if (!id) continue
    const fix = where.includes(' of conflict ') ? ` Give the entry public wording in ${WORDING}.` : ''
    throw new Error(`Research id ${id} is in the ${where}, which the timeline shows.${fix}`)
  }
}

// ---- The whole timeline ----------------------------------------------------------------------------
export function compileTimeline(inputs) {
  const ctx = contextOf(inputs)
  checkEras(inputs.eras, ctx.rules)
  const milestones = inputs.milestones.map((m) => checkMilestone(m, ctx))
  checkList(milestones)
  checkEraIntros(inputs.eras, milestones)
  const { rows, suppressed, held, intake, thumbs } = buildRows(inputs, ctx, milestones)
  if (rows.some((r) => r.category === 'memories')) throw new Error('Timeline rows: memories are never compiled')

  // View sources: the cited claims, the conflicts the cards show and their members, and their sources.
  // A conflict a card waives is in View sources too, with all its sides: the card quotes one of them
  // (a waiver needs a cited claim that carries the conflict), and a reader who sees one account of a
  // dispute sees the others. Only the Accounts differ mark stays off.
  const claimIds = new Set(milestones.flatMap((m) => m.claims))
  const conflictIds = [...new Set(milestones.flatMap((m) => [...m.conflicts, ...m.waived.map((w) => w.id)]))].sort()
  // A side that rests on a private source is left out, as the owner's decision that closed cfl-0040.
  for (const id of conflictIds)
    for (const member of ctx.conflicts.get(id).members) if (!isPrivateClaim(ctx.claims.get(member), ctx)) claimIds.add(member)
  const plain = checkClaimWords(inputs.claimWords, claimIds, ctx)
  const claims = {}
  const sourceIds = new Set()
  for (const id of [...claimIds].sort()) {
    const c = ctx.claims.get(id)
    assert.ok(c, `Conflict member ${id} is not in any research catalog`)
    assert.ok(strength.includes(c.evidence_class), `Claim ${id} has unknown evidence class ${c.evidence_class}`)
    const sources = c.source_refs ?? []
    for (const s of sources) {
      assert.ok(ctx.sources.has(s), `Claim ${id} cites unknown source ${s}`)
      sourceIds.add(s)
    }
    // The editors' plain words for the claim, else its own without research ids. The cards' number
    // check read the research's own words.
    const value = Object.hasOwn(plain, id) ? plain[id].words : withoutIds(String(c.value ?? ''))
    claims[id] = { id, value, evidence_class: c.evidence_class, evidence: evidenceText[c.evidence_class], sources }
  }
  // A dispute in the editors' public wording where it gives one, field by field, else in the
  // register's words; either way without research ids. Whether it is open stays the register's own:
  // section() read that from the entry's status before any wording, so new words can never open or
  // close a dispute, nor add or drop a card's Accounts differ, and checkWording stops on a worded
  // status that reads the other way. The wording is shared with the chapter drawers of the two story
  // series, so an entry is stale only when neither the cards nor a chapter shows it.
  const shownAnywhere = new Set([
    ...conflictIds,
    ...inputs.compiled.creation.conflicts.map((c) => c.id),
    ...inputs.compiled.interwar.conflicts.map((c) => c.id),
  ])
  const wording = checkWording(inputs.conflicts, {
    register: ctx.conflicts,
    shown: shownAnywhere,
    hits: (text) => bannedHits(text, ctx.rules),
  })
  const conflicts = Object.fromEntries(
    conflictIds.map((id) => {
      const c = ctx.conflicts.get(id)
      const words = publicConflict(c, wording)
      const shown = Object.fromEntries(WORDED.map((k) => [k, withoutIds(words[k])]))
      return [id, { id, ...shown, open: c.open, members: c.members.filter((m) => claimIds.has(m)) }]
    }),
  )
  const sources = {}
  for (const id of [...sourceIds].sort()) {
    const s = ctx.sources.get(id)
    sources[id] = {
      id,
      title: s.title ?? id,
      creator: s.creator ?? null,
      publisher: s.publisher ?? null,
      date: s.date_published ?? s.date ?? null,
      url: s.url ?? null,
      repository: s.repository ?? null,
    }
  }

  const firstYear = Number(milestones[0].when.start.slice(0, 4))
  const intro = {
    h1: `The history of Davis Islands, ${firstYear} to today`,
    lede: `${milestones.length} events in six parts, from the two small islands that were here first to the repairs after Hurricane Helene.`,
  }
  for (const text of Object.values(intro)) {
    const hits = bannedHits(text, ctx.rules)
    assert.ok(!hits.length, `Timeline intro uses ${hits.join(', ')}`)
  }
  const eras = inputs.eras.map((e) => {
    const first = milestones.find((m) => m.era === e.key)
    return {
      key: e.key,
      title: e.title,
      span: e.span,
      start: e.start,
      end: e.end,
      sentence: e.sentence,
      intro: e.intro,
      firstYear: first ? Number(first.when.start.slice(0, 4)) : null,
    }
  })
  const counts = Object.fromEntries(ROW_CATEGORIES.map((k) => [k, rows.filter((r) => r.category === k).length]))
  const categories = CATEGORIES.map((c) => ({
    ...c,
    count: c.key === 'main' ? milestones.length : c.key === 'memories' ? null : counts[c.key],
  }))
  // As of: the newest recorded_on of the claims the cards cite, or failing that, the newest input.
  const recorded = [...new Set(milestones.flatMap((m) => m.claims))]
    .map((id) => ctx.claims.get(id).recorded_on)
    .filter((d) => /^\d{4}-\d{2}-\d{2}/.test(d ?? ''))
  const inputDates = Object.values(inputs.compiled)
    .map((c) => (c && !Array.isArray(c) ? c.asOf : null))
    .filter((d) => /^\d{4}-\d{2}-\d{2}/.test(d ?? ''))
  const dates = (recorded.length ? recorded : inputDates).map((d) => d.slice(0, 10)).sort()
  assert.ok(dates.length, 'No date to give the timeline')

  const generated = {
    asOf: dates.at(-1),
    intro,
    eras,
    categories,
    milestones,
    rows,
    claims,
    conflicts,
    sources,
    suppressed,
    held,
    intake,
  }
  assertNoResidentStories(generated)
  assertNothingPrivate(generated, ctx)
  assertNoResearchIds(generated)
  assertNoEditorNotes(Object.values(generated.conflicts), 'the timeline')
  const index = milestones.map((m) => ({
    slug: m.slug,
    title: m.title,
    start: m.when.start,
    end: m.when.end,
    precision: m.when.precision,
    text: m.when.text,
    era: m.era,
    sortKey: m.when.sortKey,
    // The card's first sentence, which says what happened: the header search finds "Phantom" or
    // "Majestic" by it, and the longer text stays out of every page's scripts.
    summary: m.summary,
  }))
  const summary =
    `Timeline compiled · ${milestones.length} cards · ${rows.length} rows (` +
    ROW_CATEGORIES.map((k) => `${k} ${counts[k]}`).join(', ') +
    `) · ${Object.keys(claims).length} claims · ${Object.keys(sources).length} sources · ` +
    `${held.length} held · ${intake.length} intake · ${thumbs.shown} of ${thumbs.asked} row thumbnails`
  return { generated, index, summary }
}

// ---- Files -----------------------------------------------------------------------------------------
export function loadInputs() {
  return {
    milestones: read('src/content/timeline/milestones.json'),
    eras: read('src/content/timeline/eras.json'),
    rows: read('src/content/timeline/rows.json'),
    copyRules: read('src/content/timeline/copy-rules.json'),
    corrected: read('data/tour/photo-corrections.json'),
    // The public wording of register entries (checkWording), shared with the chapter drawers; the
    // register itself is `register`.
    conflicts: read(WORDING),
    // Plain words for claims written in a researcher's shorthand (checkClaimWords).
    claimWords: read('src/content/timeline/claims.json'),
    research: {
      claims: everything('claims'),
      events: everything('events'),
      sources: everything('sources'),
      assets: everything('assets'),
    },
    register: readFileSync(REGISTER, 'utf8'),
    compiled: {
      creation: read('src/content/creation.generated.json'),
      interwar: read('src/content/interwar.generated.json'),
      storms: read('src/content/storms-compiled.json'),
      houses: read('src/content/dp-davis-houses-compiled.json'),
      village: read('src/content/village.generated.json'),
      otp: read('src/content/old-tampa-photos.generated.json'),
      landmarks: read('src/content/landmarks.generated.json'),
      landmarkIndex: read('src/content/landmark-index.generated.json'),
      landmarkStories: read('src/content/landmark-stories.generated.json'),
      buildout: read('src/content/buildout.generated.json'),
      catalog: read('src/content/catalog.generated.json'),
      // For the timeline's own charts: yearly prices, the charted natural islands and today's shoreline.
      prices: read('public/data/property/insights.json'),
      naturalIslands: read('research/geography/predevelopment/natural-islands.geojson'),
      atlas: read('public/atlas.json'),
    },
  }
}
function write(path, value) {
  const json = JSON.stringify(value) + '\n'
  if (!existsSync(path) || readFileSync(path, 'utf8') !== json) writeFileSync(path, json)
}
function main() {
  const { generated, index, summary } = compileTimeline(loadInputs())
  write('src/content/timeline.generated.json', generated)
  write('src/content/timeline-index.generated.json', index)
  console.log(summary)
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main()
