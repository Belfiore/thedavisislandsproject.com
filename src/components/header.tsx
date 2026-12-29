'use client'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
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
// Only the type. This file is in every page's first load, so it imports nothing from @/content:
// the catalog and its search are in header-search.ts, fetched when Search is first used.
import type { Found } from './header-search'
type SearchCatalog = (term: string) => Found
const nothing: Found = { places: [], businesses: [], stories: [], series: [], moments: [], prints: [] }
// One download in a visit, shared by every use of Search. One that fails is forgotten, so the next
// use asks again.
let fetching: Promise<SearchCatalog> | undefined
function fetchSearch() {
  return (fetching ??= import('./header-search').then(
    (module) => module.searchCatalog,
    (error: unknown) => {
      fetching = undefined
      throw error
    },
  ))
}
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
/**
 * `unsearched` is what the catalog answers to an empty search box: the list an open search shows
 * before anything is typed. The layout works it out on the server.
 */
export function Header({ unsearched }: { unsearched: Found }) {
  const pathname = usePathname()
  // The Village is a view of the map (`/village`, and `/explore?view=village`): there the header marks The Village.
  // Undefined until ViewOf has read the address.
  const [view, setView] = useState<string | null | undefined>(undefined)
  const route = pathname === '/village' || (pathname === '/explore' && view === 'village') ? '/village' : pathname
  const [open, toggle] = useState(false),
    [term, set] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  // The catalog's search, once it has arrived. `failed` is true while the last download has failed
  // and none has succeeded since.
  const [search, setSearch] = useState<SearchCatalog | null>(null)
  const [failed, setFailed] = useState(false)
  // Asks for the search, or does nothing if it is here or on its way. Called when Search is
  // pointed at, focused or pressed, so that it is usually here before the first letter, and again
  // when Search is opened and on every letter until it has come.
  const load = useCallback(() => {
    fetchSearch().then(
      (found) => {
        setSearch(() => found)
        setFailed(false)
      },
      () => setFailed(true),
    )
  }, [])
  // Something is typed and the catalog has not been asked about it yet.
  const unanswered = !search && term.trim() !== ''
  // It cannot be asked: the download failed. The list gives way to a line that says so.
  const stuck = unanswered && failed
  // Until the search has come, the list stays as it was when the box was empty. It is never said
  // that a word has no matches before the catalog has been asked.
  const { places, businesses, stories, series, moments, prints } = search ? search(term) : stuck ? nothing : unsearched
  const told = useResidentSearch(term)
  // Residents' stories wait for the catalog's answer, so the list always answers one search.
  const residents = unanswered ? null : told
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
        onPointerEnter={load}
        onPointerDown={load}
        onFocus={load}
        onClick={() => {
          load()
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
              onChange={(e) => {
                if (!search) load()
                set(e.target.value)
              }}
            />
            <button aria-label="Close search" onClick={close}>
              <X />
            </button>
          </label>
          <div className="results" aria-live="polite">
            {stuck && <p>The search did not load. Check the connection, then type again.</p>}
            {places.length > 0 && <p className="eyebrow">Places</p>}
            {places.map((p) => (
              <Link key={p.href} href={p.href} onClick={close}>
                <MapPin size={18} />
                <span>
                  {p.name}
                  <small>{p.address}</small>
                </span>
                <ArrowUpRight />
              </Link>
            ))}
            {!!businesses.length && <p className="eyebrow">Early businesses</p>}
            {businesses.map((o) => (
              <Link key={o.id} href={'/village/records#' + o.id} onClick={close}>
                <Store size={18} />
                <span>
                  {o.name}
                  <small>{o.where}</small>
                </span>
                <ArrowUpRight />
              </Link>
            ))}
            {!!(stories.length || series.length) && <p className="eyebrow">Island Stories</p>}
            {stories.map((s) => (
              <Link key={s.slug} href={'/stories/' + s.slug} onClick={close}>
                <BookOpen size={18} />
                {s.title}
                <ArrowUpRight />
              </Link>
            ))}
            {series.map((s) => (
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
                href={e.href}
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
                  <small>{e.date}</small>
                </span>
                <ArrowUpRight />
              </Link>
            ))}
            <ResidentSearchResults found={residents} term={term} onNavigate={close} />
            {prints.length > 0 && <p className="eyebrow">Photographs</p>}
            {prints.map((p) => (
              <Link key={p.id} href={'/archive/' + p.id} onClick={close}>
                <Images size={18} />
                <span>
                  {p.title}
                  <small>{p.date}</small>
                </span>
                <ArrowUpRight />
              </Link>
            ))}
            {!stuck && !places.length && !businesses.length && !stories.length && !series.length && !prints.length && !residents?.stories.length && !moments.length && (
              <p>No matches. Try “pool” or “East Davis”.</p>
            )}
          </div>
        </div>
      </dialog>
    </header>
  )
}
