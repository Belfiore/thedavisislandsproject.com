import type { Metadata } from 'next'
import { Timeline } from '@/components/timeline/timeline'
import { timelineMemories, type Memories } from '@/components/timeline/memories'
import { timelineData } from '@/content/timeline'

// Static, with neighbors' memories from the shared Resident Stories cache: a newly published story
// appears within ten minutes without a rebuild. The page never reads the request (no searchParams):
// the legend's ?show= is read in the browser.
export const revalidate = 600

const description = timelineData.intro.lede
// The share image: the island from the air on July 17, 1926, after the first dredging.
const image = {
  url: 'https://digitalcollections.hcplc.org/iiif/2/p15391coll1:4335/full/full/0/default.jpg',
  width: 708,
  height: 577,
  alt: 'Davis Islands from the air on July 17, 1926, after the first dredging. Burgert Brothers, Tampa-Hillsborough County Public Library System.',
}

export const metadata: Metadata = {
  title: 'Timeline',
  description,
  alternates: { canonical: '/timeline' },
  // A page that sets openGraph replaces the site's whole openGraph object, so it says everything.
  openGraph: {
    siteName: 'The Davis Islands Project',
    type: 'website',
    url: '/timeline',
    title: 'Timeline',
    description,
    images: [image],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Timeline',
    description,
    images: [{ url: image.url, alt: image.alt }],
  },
}

export default async function TimelinePage() {
  // An outage throws rather than caching "no stories"; the legend then says the stories are not
  // available right now, and the rest of the page is unchanged.
  let memories: Memories
  try {
    memories = await timelineMemories()
  } catch {
    memories = { available: false, rows: [] }
  }
  return <Timeline memories={memories} />
}
