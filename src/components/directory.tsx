'use client'
// The neighbourhood directory on /places: a search and the category chips that stay in reach as the
// list scrolls, a Present / Lost / All switch, and every place grouped by category, A to Z. The
// filters live in the address (`?q=`, `?category=`, `?status=`), so a filtered list can be shared
// and Back undoes a change. Rows are plain links, so the list works before its script has run.
import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ArrowUpRight, Compass, Search, X } from 'lucide-react'
import {
  chipCounts,
  fold,
  inCategory,
  inStatus,
  isLost,
  type CategoryKey,
  type Status,
  type StatusFilter,
} from '@/content/directory-filter'

/** What a row needs, prepared on the server. */
export type Row = {
  id: string
  slug: string
  name: string
  aliases: string[]
  address?: string
  years?: string
  category: Exclude<CategoryKey, 'lost'>
  status: Status
  lostNote?: string
  map?: string
  /** Folded name, other names and address, for the search. */
  text: string
}
type Category = { key: CategoryKey; label: string }

const statuses: { key: StatusFilter; label: string }[] = [
  { key: 'present', label: 'Present' },
  { key: 'lost', label: 'Lost' },
  { key: 'all', label: 'All' },
]

type Filters = { q: string; category: CategoryKey | 'all'; status: StatusFilter }
function read(params: URLSearchParams | null, categories: Category[]): Filters {
  const c = params?.get('category') ?? 'all'
  const s = params?.get('status') ?? 'all'
  return {
    q: params?.get('q') ?? '',
    category: categories.some((x) => x.key === c) ? (c as CategoryKey) : 'all',
    status: statuses.some((x) => x.key === s) ? (s as StatusFilter) : 'all',
  }
}
function write(f: Filters, push: boolean) {
  const query = new URLSearchParams(location.search)
  for (const [key, value, empty] of [
    ['q', f.q.trim(), ''],
    ['category', f.category, 'all'],
    ['status', f.status, 'all'],
  ] as const)
    if (value === empty) query.delete(key)
    else query.set(key, value)
  const search = query.toString()
  const url = location.pathname + (search ? '?' + search : '')
  if (url !== location.pathname + location.search) window.history[push ? 'pushState' : 'replaceState'](null, '', url)
}

/** The directory, reading its filters from the address. */
export function Directory(props: { rows: Row[]; categories: Category[] }) {
  const params = useSearchParams()
  return <DirectoryList {...props} initial={read(params, props.categories)} />
}

/** The same list with no filters, shown before the address can be read. */
export function DirectoryFallback(props: { rows: Row[]; categories: Category[] }) {
  return <DirectoryList {...props} initial={{ q: '', category: 'all', status: 'all' }} />
}

function DirectoryList({ rows, categories, initial }: { rows: Row[]; categories: Category[]; initial: Filters }) {
  const [f, setF] = useState(initial)
  // Back and Forward bring the filters back.
  useEffect(() => {
    const back = () => setF(read(new URLSearchParams(location.search), categories))
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [categories])
  const query = useDeferredValue(f.q)
  const update = (change: Partial<Filters>, push = true) => {
    const next = { ...f, ...change }
    setF(next)
    write(next, push)
  }
  const words = fold(query).split(' ').filter(Boolean)
  const searched = useMemo(() => rows.filter((r) => words.every((w) => r.text.includes(w))), [rows, words.join(' ')])
  // A chip counts what it would show with the search and the Present / Lost switch as they are.
  const counts = useMemo(() => chipCounts(searched, f.status), [searched, f.status])
  // Categories with nothing in them at all are not offered.
  const offered = categories.filter((c) => rows.some((r) => inCategory(r, c.key)))
  // A search also reads other names and addresses, so a place whose own name matches is listed first.
  const named = (r: Row) => words.length > 0 && words.every((w) => fold(r.name).includes(w))
  const namedFirst = (a: boolean, b: boolean) => Number(b) - Number(a)
  const shown = searched
    .filter((r) => inStatus(r, f.status) && inCategory(r, f.category))
    .sort((a, b) => namedFirst(named(a), named(b)))
  const groups =
    f.category === 'lost'
      ? [{ key: 'lost' as CategoryKey, label: 'Lost places', rows: shown }]
      : categories
          .filter((c) => c.key !== 'lost')
          .map((c) => ({ ...c, rows: shown.filter((r) => r.category === c.key) }))
          .filter((g) => g.rows.length)
          .sort((a, b) => namedFirst(a.rows.some(named), b.rows.some(named)))
  const filtered = !!f.q.trim() || f.category !== 'all' || f.status !== 'all'
  return (
    <div className="placesDirectory">
      <div className="pdControls">
        <div className="pdSearchRow">
          <label className="pdSearch">
            <Search size={20} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search places by name or address"
              placeholder="Name, former name or address"
              value={f.q}
              onChange={(e) => update({ q: e.target.value }, false)}
            />
            {f.q && (
              <button type="button" aria-label="Clear the search" onClick={() => update({ q: '' })}>
                <X size={18} aria-hidden="true" />
              </button>
            )}
          </label>
          <div className="pdStatus" role="group" aria-label="Show places">
            {statuses.map((s) => (
              <button key={s.key} type="button" aria-pressed={f.status === s.key} onClick={() => update({ status: s.key })}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
        <div className="pdChips" role="group" aria-label="Category">
          <button type="button" aria-pressed={f.category === 'all'} onClick={() => update({ category: 'all' })}>
            All <span>{counts.get('all') ?? 0}</span>
          </button>
          {offered.map((c) => (
            <button
              key={c.key}
              type="button"
              data-category={c.key}
              aria-pressed={f.category === c.key}
              className={c.key === 'lost' ? 'lost' : undefined}
              onClick={() => update({ category: f.category === c.key ? 'all' : c.key })}
            >
              {c.label} <span>{counts.get(c.key) ?? 0}</span>
            </button>
          ))}
        </div>
      </div>
      <p className="pdSummary" aria-live="polite">
        {shown.length === rows.length ? `${rows.length} places` : `${shown.length} of ${rows.length} places`}
        {filtered && shown.length > 0 && (
          <button type="button" className="textlink" onClick={() => update({ q: '', category: 'all', status: 'all' })}>
            Clear filters
          </button>
        )}
      </p>
      {shown.length === 0 ? (
        <div className="pdEmpty">
          <p>No places match. Try another category or clear the search.</p>
          <button type="button" className="secondary" onClick={() => update({ q: '', category: 'all', status: 'all' })}>
            Clear filters
          </button>
        </div>
      ) : (
        groups.map((g) => (
          <section className="pdGroup" key={g.key} aria-labelledby={'pd-' + g.key}>
            <h2 id={'pd-' + g.key}>
              {g.label} <span>{g.rows.length}</span>
            </h2>
            <ul>
              {g.rows.map((r) => (
                <PlaceRow key={r.id} row={r} />
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  )
}

function PlaceRow({ row: r }: { row: Row }) {
  return (
    <li className={'pdRow' + (isLost(r) ? ' isLost' : '')} data-place-row={r.slug}>
      <Link className="pdOpen" href={'/places/' + r.slug}>
        <span className="pdName">
          {r.name}
          {isLost(r) && <span className="pdLost">{r.status === 'never_built' ? 'Never built' : 'Lost'}</span>}
        </span>
        {r.aliases.length > 0 && <span className="pdAlias">Also known as {r.aliases.slice(0, 2).join('; ')}</span>}
        <span className="pdMeta">
          {r.address && <span>{r.address}</span>}
          {r.years && <span>{r.years}</span>}
        </span>
      </Link>
      {r.map ? (
        <Link className="pdMap" href={r.map} aria-label={`${r.name} on the 3D map`}>
          <Compass size={16} aria-hidden="true" /> Map
        </Link>
      ) : (
        <span className="pdMap none" aria-hidden="true" />
      )}
      <ArrowUpRight className="pdArrow" size={18} aria-hidden="true" />
    </li>
  )
}
