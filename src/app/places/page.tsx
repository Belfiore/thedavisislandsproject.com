import { Directory } from '@/components/directory'
export const metadata = { title: 'Places', alternates: { canonical: '/places' } }
export default function Places() {
  return (
    <section className="wrap collection">
      <p className="eyebrow">A neighborhood directory</p>
      <h1>Places</h1>
      <Directory />
    </section>
  )
}
