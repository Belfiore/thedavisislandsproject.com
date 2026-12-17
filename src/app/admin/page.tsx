import { localOnly, localTitle } from '@/community/local'
import { Review } from '@/community/review'
export const generateMetadata = localTitle({
  title: 'Editorial review',
  robots: { index: false, follow: false },
})
export default async function Admin() {
  await localOnly()
  return (
    <section className="wrap communityPage admin">
      <p className="eyebrow">Local edition</p>
      <h1>Editorial review</h1>
      <Review />
    </section>
  )
}
