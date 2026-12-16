import { sources } from '@/content/evidence'
export const metadata = { title: 'Source register', alternates: { canonical: '/sources' } }
export default function Sources() {
  return (
    <article className="wrap reading">
      <p className="eyebrow">The research behind the atlas</p>
      <h1>Source register</h1>
      <p className="deck">
        Each reference identifies a record in the research catalog. Where an online copy is
        unavailable, use the publication details below.
      </p>
      {sources
        .slice()
        .sort((a, b) => a.id.localeCompare(b.id))
        .map((s) => (
          <section className="sourceEntry" key={s.id} id={s.id}>
            <p className="eyebrow">{s.id}</p>
            <h2>{s.title}</h2>
            <p>{[s.creator, s.date, s.repository].filter(Boolean).join(' · ')}</p>
            {s.href.startsWith('https:') && (
              <a className="textlink" href={s.href}>
                Open source
              </a>
            )}
          </section>
        ))}
    </article>
  )
}
