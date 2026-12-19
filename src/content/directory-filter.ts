// The Places directory's categories, filters, search and chip counts. No data is imported here, so the
// client list can use it without pulling the gazetteer or the catalogs into the browser bundle.

export type CategoryKey =
  | 'parks'
  | 'sports'
  | 'water'
  | 'hotels'
  | 'clubs'
  | 'schools'
  | 'churches'
  | 'civic'
  | 'aviation'
  | 'businesses'
  | 'events'
  | 'lost'
/** The gazetteer README's eleven display categories, in its order. "Lost places" is a filter across the others. */
export const categories: { key: CategoryKey; label: string }[] = [
  { key: 'parks', label: 'Parks & green space' },
  { key: 'sports', label: 'Sports & recreation' },
  { key: 'water', label: 'Water' },
  { key: 'hotels', label: 'Hotels & lodging' },
  { key: 'clubs', label: 'Clubs & gathering places' },
  { key: 'schools', label: 'Schools' },
  { key: 'churches', label: 'Churches' },
  { key: 'civic', label: 'Civic & health' },
  { key: 'aviation', label: 'Aviation' },
  { key: 'businesses', label: 'Businesses' },
  { key: 'events', label: 'Events' },
  { key: 'lost', label: 'Lost places' },
]
export const categoryLabel = (key: CategoryKey) => categories.find((c) => c.key === key)!.label

export type Status = 'present' | 'lost' | 'never_built' | 'unknown'
export type StatusFilter = 'all' | 'present' | 'lost'
/** What the filters read from an entry or a row. */
export type Filterable = { category: Exclude<CategoryKey, 'lost'>; status: Status }

export const isLost = (e: Pick<Filterable, 'status'>) => e.status === 'lost' || e.status === 'never_built'
export const inCategory = (e: Filterable, key: CategoryKey | 'all') =>
  key === 'all' ? true : key === 'lost' ? isLost(e) : e.category === key
export const inStatus = (e: Filterable, s: StatusFilter) =>
  s === 'all' ? true : s === 'lost' ? isLost(e) : e.status === 'present'

/** Lower case, no accents, street words shortened, so "East Davis Boulevard" finds "E Davis Blvd". */
export const fold = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(east|e)\b/g, 'e')
    .replace(/boulevard/g, 'blvd')
    .replace(/avenue/g, 'ave')
    .replace(/drive/g, 'dr')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
/** Every word of the query is somewhere in the folded haystack. */
export const matches = (haystack: string, query: string) => {
  const q = fold(query)
  return !q || q.split(' ').every((word) => haystack.includes(word))
}

/**
 * What each chip would show with the search and the Present / Lost switch as they are: one count per
 * category, one for "Lost places" across them, and one for "All".
 */
export function chipCounts(rows: Filterable[], status: StatusFilter) {
  const n = new Map<CategoryKey | 'all', number>()
  for (const r of rows) {
    if (!inStatus(r, status)) continue
    n.set(r.category, (n.get(r.category) ?? 0) + 1)
    if (isLost(r)) n.set('lost', (n.get('lost') ?? 0) + 1)
    n.set('all', (n.get('all') ?? 0) + 1)
  }
  return n
}
