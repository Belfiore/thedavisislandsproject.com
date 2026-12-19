import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { StoryTabs } from '@/components/resident-stories/story-tabs'
import { ResidentStoryReader } from '@/components/resident-stories/story-reader'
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
    openGraph: { type: 'article', title: story.title, description: story.excerpt, images: story.cover ? [{ url: story.cover.src, alt: story.cover.alt }] : undefined },
  }
}

// A permanent address for one published story. Anything not published is simply not found.
export default async function ResidentStoryPage({ params }: Props) {
  const story = await publishedStory((await params).slug)
  if (!story) notFound()
  return (
    <>
      <StoryTabs current="residents" />
      <ResidentStoryReader story={story} />
    </>
  )
}
