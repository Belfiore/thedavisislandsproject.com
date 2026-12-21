import type { Metadata } from 'next'
import { stories } from '@/content/stories'
import { StoryList } from '@/components/archive'
import { SeriesCard } from '@/components/creation/series'
import { SeriesCard as InterwarCard } from '@/components/interwar/series'
import { SeriesCard as After1945Card } from '@/components/after-1945/series'
import '@/components/after-1945/after-1945.css'
import '@/components/creation/creation.css'
import '../stories.css'
import { StoryTabs } from '@/components/resident-stories/story-tabs'

// The full Island Stories collection, in the order content/stories.ts gives it. Each story keeps
// its own address at /stories/<slug>.
export const metadata: Metadata = {
  title: 'Island Stories',
  description:
    'Researched stories of Davis Islands: the disappearance of D. P. Davis, the Coliseum, Helen Wainwright, Roy Jenkins Pool and the people behind Tampa’s island neighborhood.',
  alternates: { canonical: '/stories/island' },
}

export default function IslandStories() {
  return (
    <>
      <StoryTabs current="island" />
      <section className="wrap collection">
        <p className="eyebrow">Davis Islands · Tampa</p>
        <h1>Island Stories</h1>
        <p className="collectionLede">
          Researched histories of Davis Islands. Each story shows the photographs and records it rests on, and says
          where the record is uncertain.
        </p>
        <SeriesCard />
        <InterwarCard />
        <After1945Card />
        <StoryList items={stories} collection />
      </section>
    </>
  )
}
