// The site's date helpers (src/content/dates.ts) for the compilers. The compilers run in plain Node,
// which cannot import TypeScript, so this file is dates.ts without its types, and
// scripts/compile-timeline.mjs and scripts/compile-dp-davis-houses.mjs both import it.
// tests/dates.test.ts holds every function here that dates.ts also has to the same text as the site.
//
// Research dates are ISO strings at their precision: "1924", "1924-10" or "1924-10-04". An interval
// includes its start and excludes its end, so an end is the first day, month or year after the event.
// nextUnit and PRECISIONS, at the end, are not in dates.ts: only the compilers use them.

export const months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

/** "1924-10-04" → "October 4, 1924"; "1924-12" → "December 1924"; "1913" → "1913". */
export function dayText(date) {
  const [y, m, d] = date.split('-')
  if (d) return `${months[+m - 1]} ${+d}, ${y}`
  if (m) return `${months[+m - 1]} ${y}`
  return y
}

/** The day before an exclusive ISO end, at the same precision. */
export function lastIncluded(end) {
  const parts = end.split('-').map(Number)
  if (parts.length === 3) {
    const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] - 1))
    return d.toISOString().slice(0, 10)
  }
  if (parts.length === 2) return parts[1] === 1 ? `${parts[0] - 1}-12` : `${parts[0]}-${String(parts[1] - 1).padStart(2, '0')}`
  return String(parts[0] - 1)
}

/**
 * An event's date as a reader says it. The end is exclusive at any precision, so a range from
 * 1924-10-13 to 1924-10-15 reads "October 13 to 14, 1924", months 1926-06 to 1926-09 read "June to
 * August 1926", and an end that covers only the start's own unit (or comes before it) shows the start.
 */
export function eventDate(start, end, precision) {
  if (precision === 'approximate') return 'About ' + dayText(start)
  if (precision === 'decade') return 'The ' + start.slice(0, 3) + '0s'
  if (!end || precision === 'unknown') return dayText(start)
  const last = lastIncluded(end)
  const n = Math.min(last.length, start.length)
  if (last.slice(0, n) <= start.slice(0, n)) return dayText(start)
  const [y1, m1, d1] = start.split('-')
  const [y2, m2, d2] = last.split('-')
  if (d1 && d2 && y1 === y2 && m1 === m2) return `${months[+m1 - 1]} ${+d1} to ${+d2}, ${y1}`
  if (d1 && d2 && y1 === y2) return `${months[+m1 - 1]} ${+d1} to ${months[+m2 - 1]} ${+d2}, ${y1}`
  if (m1 && m2 && !d1 && !d2 && y1 === y2) return `${months[+m1 - 1]} to ${months[+m2 - 1]} ${y1}`
  return `${dayText(start)} to ${dayText(last)}`
}

/**
 * A day the accounts dispute between two candidates, stored as a range from the first to the day after
 * the second: 1924-10-06 to 1924-10-11 reads "October 6 or 10, 1924", not "October 6 to 10". Both ends
 * must be days. Only the island timeline uses it, and only on a card that shows the open conflict.
 */
export function eitherDate(start, end) {
  const last = lastIncluded(end)
  const [y1, m1, d1] = start.split('-')
  const [y2, m2, d2] = last.split('-')
  if (y1 === y2 && m1 === m2) return `${months[+m1 - 1]} ${+d1} or ${+d2}, ${y1}`
  if (y1 === y2) return `${months[+m1 - 1]} ${+d1} or ${months[+m2 - 1]} ${+d2}, ${y1}`
  return `${dayText(start)} or ${dayText(last)}`
}

/** A start at any precision as a full day for sorting: "1925" → "1925-01-01", "1926-06" → "1926-06-01". */
export function sortKey(start) {
  const [y, m = '1', d = '1'] = start.slice(0, 10).split('-')
  return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
}

/**
 * The first day, month or year after a date at its own precision, so the exclusive end of an interval
 * that holds only that date: "1926" → "1927", "1927-12" → "1928-01". lastIncluded undoes it.
 */
export function nextUnit(date) {
  const parts = date.split('-').map(Number)
  if (parts.length === 3) return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + 1)).toISOString().slice(0, 10)
  if (parts.length === 2) return parts[1] === 12 ? `${parts[0] + 1}-01` : `${parts[0]}-${String(parts[1] + 1).padStart(2, '0')}`
  return String(parts[0] + 1)
}

/** The precisions research gives a date, in the order of precisionText in src/content/dates.ts. */
export const PRECISIONS = ['day', 'month', 'year', 'range', 'approximate', 'decade', 'unknown']
