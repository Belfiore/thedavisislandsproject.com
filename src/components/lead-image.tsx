'use client'
/**
 * A picture its page shows as soon as it opens: the homepage illustration, a story's lead
 * photograph. It is a Client Component so that only its own page preloads it.
 *
 * When a Server Component draws an <img> that is not lazy, React writes a preload hint for it into
 * the route's payload, and Next prefetches that payload from any page with a link to the route in
 * view. The hint then downloads the picture on a page that never shows it. Drawn here, the <img> is
 * still in its own page's HTML, which preloads it as before, and the payload carries only these
 * props. A picture below the fold needs none of this: loading="lazy" keeps it out of both.
 */
export function LeadImage(props: {
  src: string
  alt: string
  width?: number
  height?: number
  loading?: 'eager'
  fetchPriority?: 'high'
}) {
  return <img {...props} />
}
