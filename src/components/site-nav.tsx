'use client'
// The header's links. On a wide screen they sit in one row, and Explore and Stories are buttons
// that show their addresses underneath. On a narrow screen the row is the menu panel the header's
// Menu button opens, and each group's addresses are always listed there under its label, so a
// phone reaches each in one tap.
//
// A group is a disclosure (a button with aria-expanded and plain links), not an ARIA menu: Tab
// moves through the links as it does anywhere else. Escape, a click or tap outside, or focus
// leaving the group closes it; so does any change of page. Without scripts, a group's button is a
// link to its first address.
//
// Explore gathers the ways into the island's places: the 3D map, the Village on it, the same
// places as a list that works without the map, and the self-guided tour. Each link carries a line
// saying how it differs.
import Link from 'next/link'
import { ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

type GroupLink = { readonly title: string; readonly href: string; readonly note: string }
type Current = 'page' | 'true' | undefined

const within = (route: string, path: string) => route === path || route.startsWith(path + '/')

export const exploreLinks = [
  { title: 'The 3D map', href: '/explore', note: 'The island in 3D, from 1879 to today' },
  { title: 'The Village', href: '/village', note: 'The shops on East Davis Boulevard, from 1925 to today' },
  { title: 'Every place, as a list', href: '/places', note: 'All the places in one list' },
  { title: 'Self-guided tour', href: '/tour', note: 'Fourteen stops on foot, or eighteen by cart or car' },
] as const

export const storyLinks = [
  { title: 'Stories overview', href: '/stories', note: 'Both collections on one page' },
  { title: 'Island Stories', href: '/stories/island', note: 'Researched histories, with their sources' },
  { title: 'Resident Stories', href: '/stories/residents', note: 'Memories in residents’ own words' },
] as const

/**
 * Which Explore link a page belongs to: "page" on the link's own address, "true" on a page inside
 * it (a place's record under the list, the Village's business records under the Village).
 */
function exploreCurrent(route: string, href: string): Current {
  if (route === href) return 'page'
  return href !== '/explore' && within(route, href) ? 'true' : undefined
}

/**
 * Which Stories link a page belongs to: "page" on the link's own address, "true" on a page inside
 * its collection (an Island Story or chapter, a resident story or the writing pages).
 */
function storyCurrent(route: string, href: string): Current {
  if (route === href) return 'page'
  if (href === '/stories/residents')
    return within(route, '/stories/residents') || within(route, '/stories/write') ? 'true' : undefined
  if (href === '/stories/island')
    return route.startsWith('/stories/') && !within(route, '/stories/residents') && !within(route, '/stories/write')
      ? 'true'
      : undefined
  return undefined
}

type Group = {
  key: 'explore' | 'stories'
  label: string
  links: readonly GroupLink[]
  current: (route: string, href: string) => Current
}
const groups: Record<Group['key'], Group> = {
  explore: { key: 'explore', label: 'Explore', links: exploreLinks, current: exploreCurrent },
  stories: { key: 'stories', label: 'Stories', links: storyLinks, current: storyCurrent },
}

type Item = readonly [title: string, href: string] | Group['key']
const items: Item[] = [
  ['Home', '/'],
  'explore',
  ['Timeline', '/timeline'],
  ['DPD Houses', '/houses'],
  ['Values', '/values'],
  ['Branding', '/branding'],
  'stories',
  ['Storms', '/storms'],
  ['Archive', '/archive'],
  ['About', '/about'],
]

export function SiteNav({
  route,
  open,
  onNavigate,
  children,
}: {
  route: string
  open: boolean
  onNavigate: () => void
  children?: ReactNode
}) {
  return (
    <nav aria-label="Main" className={open ? 'open' : ''} id="navigation">
      {items.map((item) =>
        typeof item === 'string' ? (
          <NavGroup key={item} group={groups[item]} route={route} onNavigate={onNavigate} />
        ) : (
          <Link
            aria-current={within(route, item[1]) ? 'page' : undefined}
            key={item[1]}
            href={item[1]}
            // The timeline is by far the largest page to prefetch: it loads when chosen, not on every
            // page that shows the header.
            prefetch={item[1] === '/timeline' ? false : undefined}
            onClick={onNavigate}
          >
            {item[0]}
          </Link>
        ),
      )}
      {children}
    </nav>
  )
}

function NavGroup({ group, route, onNavigate }: { group: Group; route: string; onNavigate: () => void }) {
  const [expanded, setExpanded] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const here = group.links.some((l) => group.current(route, l.href))
  const panel = 'nav-' + group.key
  // Until scripts run, the group's button is a plain link to its first address.
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])

  // A new page closes the list.
  useEffect(() => setExpanded(false), [route])

  // While open: Escape closes and returns focus to the button; a press outside closes.
  useEffect(() => {
    if (!expanded) return
    function key(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      setExpanded(false)
      if (box.current?.contains(document.activeElement)) button.current?.focus()
    }
    function press(e: PointerEvent) {
      if (!box.current?.contains(e.target as Node)) setExpanded(false)
    }
    document.addEventListener('keydown', key)
    document.addEventListener('pointerdown', press)
    return () => {
      document.removeEventListener('keydown', key)
      document.removeEventListener('pointerdown', press)
    }
  }, [expanded])

  return (
    <div
      ref={box}
      className="navGroup"
      data-nav-group={group.key}
      data-open={expanded || undefined}
      data-current={here || undefined}
      onBlur={(e) => {
        if (!box.current?.contains(e.relatedTarget as Node | null)) setExpanded(false)
      }}
    >
      {ready ? (
        <button
          ref={button}
          type="button"
          className="navGroupButton"
          aria-expanded={expanded}
          aria-controls={panel}
          onClick={() => setExpanded((v) => !v)}
        >
          {group.label}
          <ChevronDown size={16} aria-hidden className="navGroupChevron" />
        </button>
      ) : (
        // Never prefetched. With scripts this link lasts one render. Where the browser drew a frame
        // in that time, Next saw the link in view and began to prefetch Explore's page, from any
        // page at a desk's width, for a link that was already a button (DECISIONS.md). The list's
        // own links prefetch while the list is open.
        <Link className="navGroupButton" href={group.links[0].href} prefetch={false}>
          {group.label}
          <ChevronDown size={16} aria-hidden className="navGroupChevron" />
        </Link>
      )}
      <span className="navGroupLabel" id={panel + '-label'}>
        {group.label}
      </span>
      <ul className="navGroupPanel" id={panel} aria-labelledby={panel + '-label'}>
        {group.links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              aria-current={group.current(route, l.href)}
              onClick={() => {
                setExpanded(false)
                onNavigate()
              }}
            >
              <span className="navGroupTitle">{l.title}</span>
              <span className="navGroupNote">{l.note}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
