import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { BusinessRecord, UnitRegister } from '@/components/commercial'
import { observationsIn } from '@/content/evidence'
import { villageHref } from '@/content/village'
export const metadata = {
  title: 'Business & unit records',
  description:
    'Who was here on East Davis Boulevard: each Village business and unit, with the dated sightings the record holds and the gaps it does not fill.',
  alternates: { canonical: '/village/records' },
}
export default function Records() {
  return (
    <article className="wrap commercial">
      <Link href={villageHref()} className="back">
        <ArrowLeft size={17} /> The Village
      </Link>
      <p className="eyebrow">The Village · Commercial archive</p>
      <h1>Who was here?</h1>
      <p className="deck">
        Follow a name from a sign or a photograph to its building. Each date is a single
        observation. Occupancy between sightings, current tenants and vacancies are unknown.
      </p>
      {observationsIn().map((item) => (
        <BusinessRecord key={item.id} item={item} />
      ))}
      <UnitRegister />
      <Link className="textlink" href="/places/bay-isle-building">
        Read the Bay Isle record
      </Link>
    </article>
  )
}
