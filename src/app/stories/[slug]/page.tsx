import { Save } from '@/components/bookmark'
import { stories } from '@/content/stories'
import { mapUrl } from '@/content/records'
import { Photo } from '@/components/archive'
import { Evidence } from '@/components/evidence'
import { Share } from '@/components/share'
import { Compass, ArrowLeft } from 'lucide-react'
import { notFound } from 'next/navigation'
import Link from 'next/link'
type Props = { params: Promise<{ slug: string }> }
async function get({ params }: Props) {
  const { slug } = await params
  return stories.find((s) => s.slug === slug) ?? notFound()
}
export const generateStaticParams = () => stories.map(({ slug }) => ({ slug }))
export async function generateMetadata(props: Props) {
  const s = await get(props)
  return { title: s.title, description: s.deck, alternates: { canonical: '/stories/' + s.slug } }
}
export default async function Read(props: Props) {
  const s = await get(props)
  return (
    <article className="reading wrap">
      <Link href="/stories" className="back">
        <ArrowLeft size={17} />
        Island stories
      </Link>
      <p className="eyebrow">{s.topic}</p>
      <h1>{s.title}</h1>
      <p className="deck">{s.deck}</p>
      {s.photo && <Photo id={s.photo} />}
      <div className="storyEvidence">
        {s.sections.map((id, i) => (
          <div key={id}>
            {i === 1 && s.second && <Photo id={s.second} />}
            <Evidence id={id} />
          </div>
        ))}
        {!s.sections.length && <p>{s.place?.gap}</p>}
        {s.place && (
          <Link className="textlink" href={'/places/' + s.place.slug}>
            Visit the place record for {s.place.name}
          </Link>
        )}
        {['S003', 'S005'].includes(s.id) && (
          <Link className="textlink" href="/village/records">
            Browse dated business records
          </Link>
        )}
        <div className="actions">
          <Link
            className="primary"
            href={
              s.place ? mapUrl(s.place, s.year) : s.year ? '/explore?year=' + s.year : '/explore'
            }
          >
            <Compass size={20} />
            {s.year ? 'Open ' + s.year + ' in the atlas' : 'Explore the island today'}
          </Link>
          <Save id={s.id} />
          <Share />
        </div>
      </div>
    </article>
  )
}
