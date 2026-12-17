import { stories } from '@/content/stories'
import { StoryList } from '@/components/archive'
export const metadata = {
  title: 'Island stories',
  description:
    'Read the histories of Roy Jenkins Pool, the first land sale, Tampa General and the storefronts of East Davis Boulevard.',
  alternates: { canonical: '/stories' },
}
export default function Stories() {
  return (
    <section className="wrap collection">
      <p className="eyebrow">Davis Islands · Tampa</p>
      <h1>Island stories</h1>
      <StoryList items={stories} collection />
    </section>
  )
}
