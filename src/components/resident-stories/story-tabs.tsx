import Link from 'next/link'

// Two collections under Stories. Each is its own address, so the bar is navigation (links with
// aria-current), not an in-page tab widget, and both pages work without scripts.
export function StoryTabs({ current }: { current: 'island' | 'residents' }) {
  return (
    <nav className="storyTabs" aria-label="Story collections">
      <Link href="/stories" aria-current={current === 'island' ? 'page' : undefined}>
        Island Stories
      </Link>
      <Link href="/stories/residents" aria-current={current === 'residents' ? 'page' : undefined}>
        Resident Stories
      </Link>
    </nav>
  )
}
