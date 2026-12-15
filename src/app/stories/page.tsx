import { stories } from '@/content/stories'
import { StoryList } from '@/components/archive'
export const metadata = { title: 'Island stories', alternates: { canonical: '/stories' } }
export default function Stories() {
  return (
    <section className="wrap collection">
      <p className="eyebrow">Davis Islands · Tampa</p>
      <h1>Island stories</h1>
      <StoryList items={stories} />
    </section>
  )
}
