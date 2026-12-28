import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { BusinessRecord, UnitRegister } from '@/components/commercial'
import { observationsIn } from '@/content/evidence'
import { villageHref } from '@/content/village'
export const metadata = {
  title: 'Early businesses',
  description:
    'Two hotels, a garage, a supermarket and the developers’ offices on Davis Islands, with the dates of the photographs that show them.',
  alternates: { canonical: '/village/records' },
}
export default function Records() {
  return (
    <article className="wrap commercial">
      <Link href={villageHref()} className="back">
        <ArrowLeft size={17} /> The Village
      </Link>
      <h1>Early businesses</h1>
      <p className="deck">
        Two hotels, a garage, a supermarket and the developers’ offices, with the dates of the
        photographs that show them.
      </p>
      {observationsIn().map((item) => (
        <BusinessRecord key={item.id} item={item} />
      ))}
      <UnitRegister />
      <Link className="textlink" href="/places/bay-isle-building">
        More about the Bay Isle Building
      </Link>
    </article>
  )
}
