import { stories } from '@/content/stories'
import { StoryList } from '@/components/archive'
import { SeriesCard } from '@/components/creation/series'
import { SeriesCard as After1945Card } from '@/components/after-1945/series'
import '@/components/creation/creation.css'
import '@/components/after-1945/after-1945.css'
import { StoryTabs } from '@/components/resident-stories/story-tabs'
export const metadata = {
  title: 'Island stories',
  description:
    'Read about the disappearance of D. P. Davis, the Coliseum, Helen Wainwright, Roy Jenkins Pool and the people behind Tampa’s island neighborhood.',
  alternates: { canonical: '/stories' },
}
export default function Stories() {
  return (
    <>
      <StoryTabs current="island" />
      <section className="wrap collection">
        <p className="eyebrow">Davis Islands · Tampa</p>
        <h1>Island stories</h1>
        <SeriesCard />
        <After1945Card />
        <StoryList items={stories} collection />
      </section>
    </>
  )
}
