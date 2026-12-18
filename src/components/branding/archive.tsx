'use client'
// The complete archive: one control bar (category pills, a search box, a quiet featured toggle)
// over a grid of gallery-quiet cards that carry only the picture, a short title and a date.
import { useId, useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'
import { filterItems, groups, items, type Group } from '@/content/branding'
import { Artwork, ItemLink } from './exhibit'

export function Archive() {
  const [group, setGroup] = useState<Group | ''>('')
  const [query, setQuery] = useState('')
  const [featured, setFeatured] = useState(false)
  const shown = useMemo(() => filterItems({ group, query, featured }), [group, query, featured])
  const sequence = useMemo(() => shown.map((i) => i.id), [shown])
  const searchId = useId()
  const filtered = group || query.trim() || featured
  const pills: { key: Group | ''; label: string; count: number }[] = [
    { key: '', label: 'All', count: items.length },
    ...groups,
  ]
  return (
    <>
      <div className="archiveBar" role="search" aria-label="Filter the archive">
        <div className="archivePills" role="group" aria-label="Category">
          {pills.map((p) => (
            <button
              type="button"
              key={p.key || 'all'}
              aria-pressed={group === p.key}
              onClick={() => setGroup(p.key)}
            >
              {p.label}
              <span className="pillCount">{p.count}</span>
            </button>
          ))}
        </div>
        <label className="archiveSearch" htmlFor={searchId}>
          <Search size={17} aria-hidden />
          <span className="srOnly">Search the archive</span>
          <input
            id={searchId}
            type="search"
            value={query}
            placeholder="Search titles, captions, makers"
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button type="button" aria-label="Clear search" onClick={() => setQuery('')}>
              <X size={16} aria-hidden />
            </button>
          )}
        </label>
        <label className="archiveToggle">
          <input
            type="checkbox"
            checked={featured}
            onChange={(e) => setFeatured(e.target.checked)}
          />
          <span className="toggleTrack" aria-hidden />
          Featured only
        </label>
      </div>
      <p className="archiveCount" aria-live="polite">
        {filtered
          ? `${shown.length} of ${items.length} items`
          : `${items.length} items, oldest first`}
        {filtered && (
          <button
            type="button"
            className="textlink"
            onClick={() => {
              setGroup('')
              setQuery('')
              setFeatured(false)
            }}
          >
            Show everything
          </button>
        )}
      </p>
      {shown.length ? (
        <ul className="archiveGrid">
          {shown.map((i) => (
            <li key={i.id}>
              <ItemLink id={i.id} sequence={sequence} className="archiveCard">
                <span className={'mat' + (i.display === 'link_only' ? ' linkOnly' : '')}>
                  <Artwork item={i} />
                </span>
                <span className="cardTitle">{i.short_title}</span>
                <span className="cardDate">{i.date_label}</span>
              </ItemLink>
            </li>
          ))}
        </ul>
      ) : (
        <p className="archiveEmpty">
          Nothing in the archive matches. Try “Mirasol”, “bus” or “linen”.
        </p>
      )}
    </>
  )
}
