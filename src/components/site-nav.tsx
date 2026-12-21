'use client'
// The header's links. On a wide screen they sit in one row, and Stories is a button that shows
// its three addresses underneath. On a narrow screen the row is the menu panel the header's
// Menu button opens, and the Stories addresses are always listed there under a "Stories" label,
// so a phone reaches each in one tap.
//
// It is a disclosure (a button with aria-expanded and plain links), not an ARIA menu: Tab moves
// through the links as it does anywhere else. Escape, a click or tap outside, or focus leaving
// the group closes it; so does any change of page. Without scripts, Stories is a link to the
// Stories overview.
import Link from 'next/link'
import { ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

export const storyLinks = [
  { title: 'Stories overview', href: '/stories', note: 'Both collections on one page' },
  { title: 'Island Stories', href: '/stories/island', note: 'Researched histories, with their sources' },
  { title: 'Resident Stories', href: '/stories/residents', note: 'Memories in residents’ own words' },
] as const

type Item = readonly [title: string, href: string] | 'stories'
const items: Item[] = [
  ['Home', '/'],
  ['Explore', '/explore'],
  ['The Village', '/village'],
  ['DPD Houses', '/houses'],
  ['Values', '/values'],
  ['Branding', '/branding'],
  'stories',
  ['Storms', '/storms'],
  ['Places', '/places'],
  ['Archive', '/archive'],
  ['About', '/about'],
]

const within = (route: string, path: string) => route === path || route.startsWith(path + '/')

/**
 * Which Stories link a page belongs to: "page" on the link's own address, "true" on a page inside
 * its collection (an Island Story or chapter, a resident story or the writing pages).
 */
function storyCurrent(route: string, href: string): 'page' | 'true' | undefined {
  if (route === href) return 'page'
  if (href === '/stories/residents')
    return within(route, '/stories/residents') || within(route, '/stories/write') ? 'true' : undefined
  if (href === '/stories/island')
    return route.startsWith('/stories/') && !within(route, '/stories/residents') && !within(route, '/stories/write')
      ? 'true'
      : undefined
  return undefined
}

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
        item === 'stories' ? (
          <StoriesGroup key="stories" route={route} onNavigate={onNavigate} />
        ) : (
          <Link
            aria-current={within(route, item[1]) ? 'page' : undefined}
            key={item[1]}
            href={item[1]}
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

function StoriesGroup({ route, onNavigate }: { route: string; onNavigate: () => void }) {
  const [expanded, setExpanded] = useState(false)
  const group = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const here = within(route, '/stories')
  // Until scripts run, Stories is a plain link to the overview, which links both collections.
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
      if (group.current?.contains(document.activeElement)) button.current?.focus()
    }
    function press(e: PointerEvent) {
      if (!group.current?.contains(e.target as Node)) setExpanded(false)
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
      ref={group}
      className="navGroup"
      data-nav-group="stories"
      data-open={expanded || undefined}
      data-current={here || undefined}
      onBlur={(e) => {
        if (!group.current?.contains(e.relatedTarget as Node | null)) setExpanded(false)
      }}
    >
      {ready ? (
        <button
          ref={button}
          type="button"
          className="navGroupButton"
          aria-expanded={expanded}
          aria-controls="nav-stories"
          onClick={() => setExpanded((v) => !v)}
        >
          Stories
          <ChevronDown size={16} aria-hidden className="navGroupChevron" />
        </button>
      ) : (
        <Link className="navGroupButton" href="/stories">
          Stories
          <ChevronDown size={16} aria-hidden className="navGroupChevron" />
        </Link>
      )}
      <span className="navGroupLabel" id="nav-stories-label">
        Stories
      </span>
      <ul className="navGroupPanel" id="nav-stories" aria-labelledby="nav-stories-label">
        {storyLinks.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              aria-current={storyCurrent(route, l.href)}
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
