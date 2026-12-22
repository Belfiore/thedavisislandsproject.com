import Link from 'next/link'
import { sources } from '@/content/evidence'
import { geoSources } from '@/content/island-state'
import { timelineData } from '@/content/timeline'
export const metadata = {
  title: 'Source register',
  description:
    'The sources behind the atlas: the creator, date and holding library of each record, and the maps the island’s outlines are traced from.',
  alternates: { canonical: '/sources' },
}
// The island timeline's "How we know" links every source it cites here. Those the sections above
// already list keep their entry there; the rest get one below.
const listed = new Set([...sources.map((s) => s.id), ...geoSources.map((g) => g.id)])
const timelineSources = Object.values(timelineData.sources)
  .filter((s) => !listed.has(s.id))
  .sort((a, b) => a.id.localeCompare(b.id))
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
      <h2 id="maps-of-the-land">Maps of the land</h2>
      <p>
        The dated outlines of the island in the atlas are traced from these scans, or taken from the
        research files named. Each outline&rsquo;s method and accuracy are given in the atlas for its year.
      </p>
      {geoSources
        .filter((g) => !sources.some((s) => s.id === g.id))
        .map((s) => (
          <section className="sourceEntry" key={s.id} id={s.id}>
            <p className="eyebrow">{s.id.startsWith('geo-') ? s.id : 'Research file'}</p>
            <h2>{s.title}</h2>
            <p>{[s.creator, s.date, s.rights].filter(Boolean).join(' · ')}</p>
            {s.note && <p>{s.note}</p>}
            {s.href.startsWith('https:') && (
              <a className="textlink" href={s.href}>
                {s.href.endsWith('.tif') ? 'Download the scan (GeoTIFF)' : 'Open source'}
              </a>
            )}
          </section>
        ))}
      {timelineSources.length > 0 && (
        <>
          <h2 id="island-timeline-sources">Sources for the island timeline</h2>
          <p>
            The{' '}
            <Link className="textlink" href="/timeline">
              island timeline
            </Link>{' '}
            also cites these records.
          </p>
          {timelineSources.map((s) => (
            <section className="sourceEntry" key={s.id} id={s.id}>
              <p className="eyebrow">{s.id}</p>
              <h2>{s.title}</h2>
              <p>{[s.creator, s.date, s.repository ?? s.publisher].filter(Boolean).join(' · ')}</p>
              {s.url?.startsWith('https:') && (
                <a className="textlink" href={s.url}>
                  Open source
                </a>
              )}
            </section>
          ))}
        </>
      )}
    </article>
  )
}
