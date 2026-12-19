import { stories } from '@/content/stories'
import { StoryList } from '@/components/archive'
import { SeriesCard } from '@/components/creation/series'
import '@/components/creation/creation.css'
export const metadata = {
  title: 'Island stories',
  description:
    'Read about the disappearance of D. P. Davis, the Coliseum, Helen Wainwright, Roy Jenkins Pool and the people behind Tampa’s island neighborhood.',
  alternates: { canonical: '/stories' },
}
export default function Stories() {
  return (
    <section className="wrap collection">
      <p className="eyebrow">Davis Islands · Tampa</p>
      <h1>Island stories</h1>
      <SeriesCard />
      <StoryList items={stories} collection />
    </section>
  )
}
