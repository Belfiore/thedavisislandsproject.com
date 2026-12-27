'use client'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  Search,
  X,
  Menu,
  Bookmark,
  Images,
  Store,
  MapPin,
  BookOpen,
  History,
  ArrowUpRight,
} from 'lucide-react'
import { Brand } from './brand'
import { SiteNav } from './site-nav'
import { AccountArea, NavAccount } from './resident-stories/account'
import { ResidentSearchResults, useResidentSearch } from './resident-stories/search-results'
import { findPlaces, mapUrl, photos } from '@/content/records'
import { stories } from '@/content/stories'
import { chapterHref, chapters, series } from '@/content/creation'
import { chapterHref as interwarHref, chapters as interwarChapters, series as interwar } from '@/content/interwar'
import { chapterHref as afterHref, chapters as afterChapters, series as afterSeries } from '@/content/after-1945'
import { occupancies, claim } from '@/content/evidence'
import { collection } from '@/content/photographs'
import { cardsInYear, dateOf, timelineHref, timelineIndex } from '@/content/timeline-index'
/**
 * Reports the address's `view`. A prerendered page knows its query only in the browser, so this is
 * read apart from the header, which is never redrawn from scratch for it.
 */
function ViewOf({ onView }: { onView: (view: string | null) => void }) {
  const view = useSearchParams().get('view')
  // Layout, not a later effect: the header should mark the Village on the first painted frame.
  useLayoutEffect(() => onView(view), [view, onView])
  return null
}
// The island timeline's cards, each searchable by its title, its sentences, its date as the
// timeline prints it, and every year it covers: the years whose Explore panel lists it under "This
// year on the timeline".
const timelineMoments = timelineIndex.map((entry) => {
  const years: string[] = []
  const last = Number((entry.end ?? entry.start).slice(0, 4))
  for (let year = Number(entry.start.slice(0, 4)); year <= last; year++)
    if (cardsInYear(year).includes(entry)) years.push(String(year))
  const fields = [entry.title, entry.summary, dateOf(entry), ...years]
  return { entry, fields: fields.map((text) => text.toLowerCase()) }
})
export function Header() {
  const pathname = usePathname()
  // The Village is a view of the map (`/village`, and `/explore?view=village`): there the header marks The Village.
  // Undefined until ViewOf has read the address.
  const [view, setView] = useState<string | null | undefined>(undefined)
  const route = pathname === '/village' || (pathname === '/explore' && view === 'village') ? '/village' : pathname
  const [open, toggle] = useState(false),
    [term, set] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const matches = findPlaces(term)
  const businesses = term.trim()
    ? occupancies.filter((o) =>
        [o.name, o.businessId, o.id].some((text) =>
          text.toLowerCase().includes(term.trim().toLowerCase()),
        ),
      )
    : []
  const needle = term.toLowerCase().replace(/[.\s]/g, '')
  const reads = stories.filter((s) =>
    (s.title + ' ' + s.topic + ' ' + s.deck)
      .toLowerCase()
      .replace(/[.\s]/g, '')
      .includes(needle),
  )
  const seriesReads = term.trim()
    ? [
        { href: series.href, title: series.title + ', ' + series.years, hay: series.title + ' ' + series.deck },
        ...chapters.map((c) => ({ href: chapterHref(c), title: c.title, hay: series.title + ' ' + c.title + ' ' + c.deck })),
        { href: interwar.href, title: interwar.title + ', ' + interwar.years, hay: interwar.title + ' ' + interwar.deck },
        ...interwarChapters.map((c) => ({
          href: interwarHref(c),
          title: c.title,
          hay: interwar.title + ' ' + c.title + ' ' + c.deck,
        })),
        { href: afterSeries.href, title: afterSeries.title + ', ' + afterSeries.years, hay: afterSeries.title + ' ' + afterSeries.deck },
        ...afterChapters.map((c) => ({
          href: afterHref(c),
          title: c.title,
          hay: afterSeries.title + ' ' + c.title + ' ' + c.deck,
        })),
      ].filter((s) => s.hay.toLowerCase().replace(/[.\s]/g, '').includes(needle))
    : []
  const prints = term.trim()
    ? collection.filter((p) =>
        (photos[p.id].join(' ') + ' ' + p.collection + ' ' + p.print + ' ' + p.negative)
          .toLowerCase()
          .includes(term.trim().toLowerCase()),
      )
    : []
  // The whole query, never its single words: "No such place" must not find the card "A jet falls
  // on Geneva Place".
  const query = term.trim().toLowerCase()
  const moments = query
    ? timelineMoments
        .filter((m) => m.fields.some((text) => text.includes(query)))
        .map((m) => m.entry)
    : []
  const residents = useResidentSearch(term)
  function close() {
    dialog.current?.close()
    toggle(false)
  }
  // A change of page closes the search and the phone menu. Only a change does: a page that closed them
  // as it became interactive would shut a dialog the reader had just opened. Until `view` is read the
  // route may be wrong, so finding that the map's page is the Village is not a change either.
  const shown = useRef<string>(undefined)
  useEffect(() => {
    if (view === undefined) return
    if (shown.current !== undefined && shown.current !== route) close()
    shown.current = route
  }, [route, view])
  // Escape closes the phone menu and puts focus back on its button.
  const menu = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    function key(e: KeyboardEvent) {
      if (e.key !== 'Escape' || dialog.current?.open) return
      toggle(false)
      menu.current?.focus()
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [open])
  return (
    <header className="header">
      <Suspense fallback={null}>
        <ViewOf onView={setView} />
      </Suspense>
      <Brand />
      <SiteNav route={route} open={open} onNavigate={close}>
        <NavAccount onNavigate={close} />
      </SiteNav>
      <button
        className="searchTrigger"
        aria-label="Search"
        onClick={() => {
          toggle(false)
          set('')
          dialog.current?.showModal()
        }}
      >
        <Search size={21} />
        <span>Search</span>
      </button>
      <Link
        href="/saved"
        aria-label="Saved items"
        className="savedLink"
        title="Saved items"
        onClick={close}
      >
        <Bookmark size={21} />
      </Link>
      <AccountArea />
      <button
        ref={menu}
        aria-controls="navigation"
        aria-label={open ? 'Close navigation' : 'Open navigation'}
        aria-expanded={open}
        className="menu"
        onClick={() => toggle(!open)}
      >
        {open ? <X /> : <Menu />}
      </button>
      <dialog
        ref={dialog}
        aria-label="Search the project"
        onClick={(e) => {
          if (e.target === dialog.current) close()
        }}
      >
        <div className="searchBody">
          <label>
            <Search />
            <input
              autoFocus
              type="search"
              value={term}
              placeholder="Search places, businesses, stories, photos and dates"
              aria-label="Search places, businesses, stories, photos and dates"
              onChange={(e) => set(e.target.value)}
            />
            <button aria-label="Close search" onClick={close}>
              <X />
            </button>
          </label>
          <div className="results" aria-live="polite">
            {matches.length > 0 && <p className="eyebrow">Places in the atlas</p>}
            {matches.map((p) => (
              <Link key={p.id} href={mapUrl(p)} onClick={close}>
                <MapPin size={18} />
                <span>
                  {p.name}
                  <small>{p.address}</small>
                </span>
                <ArrowUpRight />
              </Link>
            ))}
            {!!businesses.length && <p className="eyebrow">Village records</p>}
            {businesses.map((o) => (
              <Link key={o.id} href={'/village/records#' + o.id} onClick={close}>
                <Store size={18} />
                <span>
                  {o.name}
                  <small>{claim(o.claimId).label || 'View observations'}</small>
                </span>
                <ArrowUpRight />
              </Link>
            ))}
            {!!(reads.length || seriesReads.length) && <p className="eyebrow">Island Stories</p>}
            {reads.map((s) => (
              <Link key={s.id} href={'/stories/' + s.slug} onClick={close}>
                <BookOpen size={18} />
                {s.title}
                <ArrowUpRight />
              </Link>
            ))}
            {seriesReads.map((s) => (
              <Link key={s.href} href={s.href} onClick={close}>
                <BookOpen size={18} />
                {s.title}
                <ArrowUpRight />
              </Link>
            ))}
            {moments.length > 0 && <p className="eyebrow">Timeline</p>}
            {moments.map((e) => (
              <Link
                key={e.slug}
                href={timelineHref(e.slug)}
                onClick={(ev) => {
                  close()
                  // Already on the timeline: change only the hash. The legend's ?show= stays, and
                  // the page (listening for hashchange) takes the reader to the card and its title.
                  if (route !== '/timeline' || ev.button !== 0) return
                  if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return
                  ev.preventDefault()
                  if (location.hash === '#' + e.slug) dispatchEvent(new HashChangeEvent('hashchange'))
                  else location.hash = e.slug
                }}
              >
                <History size={18} />
                <span>
                  {e.title}
                  <small>{dateOf(e)}</small>
                </span>
                <ArrowUpRight />
              </Link>
            ))}
            <ResidentSearchResults found={residents} term={term} onNavigate={close} />
            {prints.length > 0 && <p className="eyebrow">Photographs</p>}
            {prints.map(({ id, assetId }) => (
              <Link key={id} href={'/archive/' + id} onClick={close}>
                <Images size={18} />
                <span>
                  {photos[id][0]}
                  <small>
                    {assetId === 'ast-0036' ? 'Disputed date · ' : 'Catalog · '}
                    {photos[id][1]}
                  </small>
                </span>
                <ArrowUpRight />
              </Link>
            ))}
            {!matches.length && !businesses.length && !reads.length && !seriesReads.length && !prints.length && !residents?.stories.length && !moments.length && (
              <p>No matches in this small collection yet. Try “pool” or “East Davis”.</p>
            )}
          </div>
        </div>
      </dialog>
    </header>
  )
}
