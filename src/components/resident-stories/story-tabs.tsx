import Link from 'next/link'
import { Check, ChevronRight } from 'lucide-react'

// Where a reader is among the Stories: the way back to the Stories overview, then the two
// collections side by side. Each collection is its own address, so this is navigation (links with
// aria-current), not an in-page tab widget, and it works without scripts. The open collection is
// marked by a tick, heavier type and a filled background, not by colour alone. On a page inside a
// collection (one story, the guidelines) the collection is marked as the current section, not as
// the current page.
const collections = [
  ['island', 'Island Stories', '/stories/island'],
  ['residents', 'Resident Stories', '/stories/residents'],
] as const

export function StoryTabs({ current, inside = false }: { current: 'island' | 'residents'; inside?: boolean }) {
  return (
    <nav className="storyTabs" aria-label="Story collections">
      <Link className="storyTabsHome" href="/stories">
        Stories
      </Link>
      <ChevronRight className="storyTabsSep" size={16} aria-hidden />
      <ul>
        {collections.map(([key, label, href]) => (
          <li key={key}>
            <Link href={href} aria-current={current === key ? (inside ? 'true' : 'page') : undefined}>
              {current === key && <Check size={16} strokeWidth={2.6} aria-hidden />}
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
