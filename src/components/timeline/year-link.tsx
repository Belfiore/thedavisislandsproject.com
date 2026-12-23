// "This year on the timeline" in the Explore year panel: a link to each island timeline card
// whose dates include the year shown, and nothing in a year with none. Safe in client
// components: it reads only the small card index, never the compiled timeline. Its look comes
// from the year panel's own list styles (src/atlas/atlas.css), so the atlas loads no timeline
// CSS.
import Link from 'next/link'
import { cardsInYear, dateOf, timelineHref } from '@/content/timeline-index'

export function TimelineYear({ year }: { year: number }) {
  const cards = cardsInYear(year)
  if (!cards.length) return null
  return (
    <div className="yearTimeline" data-timeline-year={year}>
      <h3>This year on the timeline</h3>
      <ul className="yearStatements">
        {cards.map((e) => (
          <li key={e.slug}>
            <Link className="textlink" href={timelineHref(e.slug)} prefetch={false}>
              {e.title}
            </Link>
            <small>{dateOf(e)}</small>
          </li>
        ))}
      </ul>
    </div>
  )
}
