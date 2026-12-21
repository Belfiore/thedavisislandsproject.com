import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { StoryTabs } from '@/components/resident-stories/story-tabs'
import { ResidentStoryReader } from '@/components/resident-stories/story-reader'
import { ResearchForStory } from '@/components/resident-stories/research-links'
import { publishedStory } from '@/resident-stories/queries'

export const dynamic = 'force-dynamic'
type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const story = await publishedStory((await params).slug).catch(() => null)
  if (!story) return { title: 'Story not found' }
  return {
    title: story.title,
    description: story.excerpt || 'A resident story from Davis Islands.',
    alternates: { canonical: '/stories/residents/' + story.slug },
    // A page that sets openGraph loses the site's image unless it names one, so name it.
    openGraph: {
      type: 'article',
      title: story.title,
      description: story.excerpt,
      publishedTime: story.publishedAt,
      modifiedTime: story.updatedAt,
      authors: [story.byline],
      images: [story.cover ? { url: story.cover.src, alt: story.cover.alt } : SITE_IMAGE],
    },
    twitter: { card: 'summary_large_image', title: story.title, description: story.excerpt, images: [story.cover ? story.cover.src : SITE_IMAGE.url] },
  }
}

const SITE_IMAGE = { url: '/opengraph-image.png', alt: 'The Davis Islands Project' }

/** schema.org Article: a personal account by its byline, published when an editor approved it. */
function articleJson(story: NonNullable<Awaited<ReturnType<typeof publishedStory>>>) {
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://davisislandsproject.com'
  const url = new URL('/stories/residents/' + story.slug, origin).href
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: story.title,
    description: story.excerpt,
    url,
    mainEntityOfPage: url,
    datePublished: story.publishedAt,
    dateModified: story.updatedAt ?? story.publishedAt,
    author: { '@type': 'Person', name: story.byline },
    image: [new URL(story.cover ? story.cover.src : SITE_IMAGE.url, origin).href],
    isPartOf: { '@type': 'CollectionPage', name: 'Resident stories', url: new URL('/stories/residents', origin).href },
    publisher: { '@type': 'Organization', name: 'The Davis Islands Project', url: origin },
    about: story.links.filter((l) => l.href).map((l) => ({ '@type': 'Thing', name: l.label, url: new URL(l.href!, origin).href })),
  }
}

// A permanent address for one published story. Anything not published is simply not found.
export default async function ResidentStoryPage({ params }: Props) {
  const story = await publishedStory((await params).slug)
  if (!story) notFound()
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJson(story)).replace(/</g, '\\u003c') }} />
      <StoryTabs current="residents" inside />
      <ResidentStoryReader story={story} />
      <ResearchForStory links={story.links} />
    </>
  )
}
