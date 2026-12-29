// The sources of one record, numbered as a reader meets them. Pure functions, shared by every drawer
// and tested in tests/record-drawer.test.ts.
//
// - A source is numbered once per record, at its first citation, however often it is cited again.
// - The list at the foot of the record is in that order, so note 1 is the first one read.
// - A source cited nowhere in the text (a record's general reading list) follows the cited ones.

/** One source as the numbered list shows it. Everything but the id and title is optional. */
export type RecordSource = {
  /** The research source id (`src-…`), kept on the page as `data-source-id`. */
  id: string
  title: string
  /** The author, photographer or creator. */
  author?: string
  /** The institution, publisher or repository. */
  publisher?: string
  /** The publication or record date, at the precision the record gives it. */
  date?: string
  /** The external address. None for a source with no public address. */
  url?: string | null
  /** An archival identifier: a folio, a negative number, a catalog id. */
  identifier?: string
  /** What the source supports, or how reliable it is. */
  note?: string
  /** For a photograph: its rights statement or licence. */
  rights?: string
}

/** Every id once, in the order first met: the reading order of the citations. */
export function orderIds(groups: readonly (readonly string[] | undefined | null | false)[]): string[] {
  const seen = new Set<string>()
  for (const group of groups) if (group) for (const id of group) if (id) seen.add(id)
  return [...seen]
}

/**
 * The record's sources in reading order: the cited groups first, then any uncited sources the
 * record lists. Ids with no source are dropped, never shown as a blank note.
 */
export function orderSources(
  cited: readonly (readonly string[] | undefined | null | false)[],
  lookup: (id: string) => RecordSource | undefined,
  uncited: readonly string[] = [],
): RecordSource[] {
  return orderIds([...cited, uncited]).flatMap((id) => lookup(id) ?? [])
}

/** Note numbers by source id, from 1. */
export function numbering(sources: readonly RecordSource[]) {
  return new Map(sources.map((s, i) => [s.id, i + 1]))
}

/** The note numbers of a citation, ascending and unique. Ids not in the record are left out. */
export function citeNumbers(ids: readonly string[], numbers: ReadonlyMap<string, number>) {
  return [...new Set(ids.flatMap((id) => numbers.get(id) ?? []))].sort((a, b) => a - b)
}

/** Runs of consecutive numbers: [1, 2, 3, 5] is [[1, 3], [5, 5]]. */
export function runs(numbers: readonly number[]): [number, number][] {
  const out: [number, number][] = []
  for (const n of numbers) {
    const last = out.at(-1)
    if (last && n === last[1] + 1) last[1] = n
    else out.push([n, n])
  }
  return out
}

/** A citation's numbers as they are written, one by one: a run of three or more is a range, "1–4". */
const written = (numbers: readonly number[]) =>
  runs(numbers).flatMap(([a, b]) => (b - a >= 2 ? [`${a}–${b}`] : a === b ? [String(a)] : [String(a), String(b)]))

/** "1", "1, 2", "1–4, 6": a run of three or more is written as a range. */
export function citeText(numbers: readonly number[]) {
  return written(numbers).join(', ')
}

/**
 * What a citation is called: "Source 2", "Sources 1, 2 and 4", "Sources 1–6". Each number and each range is in the
 * name exactly as citeText writes it, so that the figures a link shows can be said to voice control (WCAG 2.5.3).
 * A range was once named "1 to 6", so that it would be read aloud as one. That reworded what is shown: see "A
 * control is named by what it shows" in DECISIONS.md.
 */
export function citeLabel(numbers: readonly number[]) {
  if (numbers.length === 1) return `Source ${numbers[0]}`
  const parts = written(numbers)
  return 'Sources ' + (parts.length === 1 ? parts[0] : parts.slice(0, -1).join(', ') + ' and ' + parts.at(-1))
}

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/**
 * A record date in words at its own precision: "1966-05-26" is "May 26, 1966", "1966-05" is
 * "May 1966", anything else (a year, "c. 1926", "1950s") is kept as written.
 */
export function dateWords(date?: string | null) {
  if (!date) return ''
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(date)
  if (!m) return date
  const month = months[Number(m[2]) - 1]
  if (!month) return date
  return m[3] ? `${month} ${Number(m[3])}, ${m[1]}` : `${month} ${m[1]}`
}

/** The line under a source's title: author, institution and date, without repeats. */
export function sourceByline(s: RecordSource) {
  const parts = [s.author, s.publisher && s.publisher !== s.author ? s.publisher : undefined, dateWords(s.date)]
  return parts.filter(Boolean).join(' · ')
}
