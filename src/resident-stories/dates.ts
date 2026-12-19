// "When did this happen?" A contributor is never made to give an exact date. Each choice is stored
// as an interval, inclusive start and exclusive end (AGENTS.md), with its precision kept separately
// and a plain label for readers.
import type { DatePrecision, StoryDate } from './types'

export type DateInput = {
  precision: DatePrecision
  /** yyyy-mm-dd, for exact. */
  exact?: string
  /** For year and approximate. */
  year?: number | string
  /** First year of the decade, e.g. 1960. */
  decade?: number | string
  from?: number | string
  to?: number | string
}

export const EARLIEST_YEAR = 1850
export const latestYear = (now = new Date()) => now.getUTCFullYear()

export class DateError extends Error {}

const iso = (y: number, m = 1, d = 1) =>
  `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`

function year(value: unknown, now: Date): number {
  const n = typeof value === 'string' ? Number(value.trim()) : value
  if (typeof n !== 'number' || !Number.isInteger(n) || n < EARLIEST_YEAR || n > latestYear(now))
    throw new DateError(`Enter a year between ${EARLIEST_YEAR} and ${latestYear(now)}.`)
  return n
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

export function toStoryDate(input: DateInput, now = new Date()): StoryDate {
  switch (input.precision) {
    case 'exact': {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.exact ?? '')
      if (!m) throw new DateError('Choose a day, or pick a less exact option.')
      const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
      const date = new Date(Date.UTC(y, mo - 1, d))
      if (date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) throw new DateError('That day does not exist.')
      year(y, now)
      if (date.getTime() > now.getTime()) throw new DateError('That day is in the future.')
      const next = new Date(date.getTime() + 86400000)
      return {
        date_precision: 'exact',
        date_start: iso(y, mo, d),
        date_end: iso(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate()),
        date_label: `${MONTHS[mo - 1]} ${d}, ${y}`,
      }
    }
    case 'year':
    case 'approximate': {
      const y = year(input.year, now)
      return {
        date_precision: input.precision,
        date_start: iso(y),
        date_end: iso(y + 1),
        date_label: input.precision === 'year' ? String(y) : `About ${y}`,
      }
    }
    case 'decade': {
      const d = year(input.decade, now)
      if (d % 10 !== 0) throw new DateError('Choose a decade.')
      return { date_precision: 'decade', date_start: iso(d), date_end: iso(d + 10), date_label: `The ${d}s` }
    }
    case 'range': {
      const a = year(input.from, now)
      const b = year(input.to, now)
      if (b < a) throw new DateError('The end year comes before the start year.')
      if (a === b) return toStoryDate({ precision: 'year', year: a }, now)
      return { date_precision: 'range', date_start: iso(a), date_end: iso(b + 1), date_label: `${a} to ${b}` }
    }
    case 'unknown':
      return { date_precision: 'unknown', date_start: null, date_end: null, date_label: 'Date not known' }
    default:
      throw new DateError('Choose when this happened.')
  }
}

/** The editor's fields for a stored date, so a draft reopens as it was left. */
export function toDateInput(d: StoryDate): DateInput {
  const y = d.date_start ? Number(d.date_start.slice(0, 4)) : undefined
  const end = d.date_end ? Number(d.date_end.slice(0, 4)) - 1 : undefined
  switch (d.date_precision) {
    case 'exact':
      return { precision: 'exact', exact: d.date_start ?? '' }
    case 'year':
    case 'approximate':
      return { precision: d.date_precision, year: y }
    case 'decade':
      return { precision: 'decade', decade: y }
    case 'range':
      return { precision: 'range', from: y, to: end }
    default:
      return { precision: 'unknown' }
  }
}

export const unknownDate = (): StoryDate => toStoryDate({ precision: 'unknown' })

/** The decades a story touches, for the decade filter. */
export function decadesOf(d: Pick<StoryDate, 'date_start' | 'date_end'>): number[] {
  if (!d.date_start || !d.date_end) return []
  const a = Math.floor(Number(d.date_start.slice(0, 4)) / 10) * 10
  // date_end is exclusive: a story ending 1970-01-01 does not touch the 1970s.
  const endDay = new Date(Date.parse(d.date_end + 'T00:00:00Z') - 86400000)
  const b = Math.floor(endDay.getUTCFullYear() / 10) * 10
  const out: number[] = []
  for (let x = a; x <= b && out.length < 20; x += 10) out.push(x)
  return out
}
