import { Review } from '@/community/review'
export const metadata = { title: 'Editorial review', robots: { index: false, follow: false } }
export default function Admin() {
  return (
    <section className="wrap communityPage admin">
      <p className="eyebrow">Local edition</p>
      <h1>Editorial review</h1>
      <Review />
    </section>
  )
}
