'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Search, X, Menu, MapPin, BookOpen, ArrowUpRight } from 'lucide-react'
import { Brand } from './brand'
import { findPlaces, mapUrl } from '@/content/records'
import { stories } from '@/content/stories'
const pages = [
  ['Home', '/'],
  ['Explore', '/explore'],
  ['The Village', '/village'],
  ['Stories', '/stories'],
  ['Places', '/places'],
  ['About', '/about'],
]
export function Header() {
  const route = usePathname()
  const [open, toggle] = useState(false),
    [term, set] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const matches = findPlaces(term)
  const reads = stories.filter((s) =>
    (s.title + ' ' + s.topic).toLowerCase().includes(term.toLowerCase().trim()),
  )
  function close() {
    dialog.current?.close()
    toggle(false)
  }
  useEffect(() => {
    close()
  }, [route])
  return (
    <header className="header">
      <Brand />
      <nav aria-label="Main" className={open ? 'open' : ''} id="navigation">
        {pages.map(([title, path]) => (
          <Link
            aria-current={route === path || route.startsWith(path + '/') ? 'page' : undefined}
            key={path}
            href={path}
            onClick={close}
          >
            {title}
          </Link>
        ))}
      </nav>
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
      <button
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
              placeholder="Search places, addresses and stories"
              aria-label="Search places, addresses and stories"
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
            {!!reads.length && <p className="eyebrow">Stories</p>}
            {reads.map((s) => (
              <Link key={s.id} href={'/stories/' + s.slug} onClick={close}>
                <BookOpen size={18} />
                {s.title}
                <ArrowUpRight />
              </Link>
            ))}
            {!matches.length && !reads.length && (
              <p>No matches in this small collection yet. Try “pool” or “East Davis”.</p>
            )}
          </div>
        </div>
      </dialog>
    </header>
  )
}
