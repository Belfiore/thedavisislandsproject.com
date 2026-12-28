import Link from 'next/link'
import { sources } from '@/content/evidence'
import { geoSources } from '@/content/island-state'
import { timelineData } from '@/content/timeline'
import { Reveal } from '@/components/reveal'
export const metadata = {
  title: 'Sources',
  description:
    'The books, articles, photographs, maps and records this website is based on.',
  alternates: { canonical: '/sources' },
}
// The timeline's "View sources" links every source it cites here. Those the sections above
// already list keep their entry there; the rest get one below.
const listed = new Set([...sources.map((s) => s.id), ...geoSources.map((g) => g.id)])
const timelineSources = Object.values(timelineData.sources)
  .filter((s) => !listed.has(s.id))
  .sort((a, b) => a.id.localeCompare(b.id))
// Catalog titles sometimes carry a dash or a note to ourselves.
const plain = (title: string) => title.replace(/\s*—\s*/g, ': ').replace(/ \(full text examined\)|, re-examined for [\d-]+ entries/, '')
/** The library, court or office that holds a source. A path inside the project's own files is not one. */
const holder = (name?: string | null) => (name && !/^research\/|\brepo$/.test(name) ? plain(name) : null)
// The project's own map files, which the catalog knows only by their path.
const fileTitles: Record<string, string> = {
  'research/datasets/timeline/geometry/roads-2026-wgs84.geojson': 'Roads on Davis Islands, 2026',
}
/** Rights lines that research wrote for its own files, in a reader's words. */
const rightsLine = (text: string) =>
  text
    .replace(/^Public domain \(NoC-US\) for verified .*$/, 'The Burgert Brothers photographs from before 1963 that we use from here are in the public domain.')
    .replace(/^Secondary compilation; corroborated .*$/, 'A later account, checked against Burgert Brothers photographs and Tampa Bay History Center essays.')
export default function Sources() {
  return (
    <article className="wrap reading">
      <h1>Sources</h1>
      <p className="deck">
        The books, articles, photographs, maps and records this website is based on.
      </p>
      {sources
        .slice()
        .sort((a, b) => a.id.localeCompare(b.id))
        .map((s) => (
          <section className="sourceEntry" key={s.id} id={s.id}>
            <h2>{plain(s.title)}</h2>
            <p>{[s.creator, s.date, holder(s.repository)].filter(Boolean).join(' · ')}</p>
            {s.href.startsWith('https:') && (
              <a className="textlink" href={s.href}>
                Open source
              </a>
            )}
          </section>
        ))}
      <h2 id="maps-of-the-land">Maps of the land</h2>
      <p>
        The shape of the island in each year comes from these maps.
      </p>
      {geoSources
        .filter((g) => !sources.some((s) => s.id === g.id))
        .map((s) => (
          <section className="sourceEntry" key={s.id} id={s.id}>
            <h2>{fileTitles[s.id] ?? plain(s.title)}</h2>
            <p>{fileTitles[s.id] ? 'The Davis Islands Project' : [s.creator, s.date].filter(Boolean).join(' · ')}</p>
            {s.href.startsWith('https:') && (
              <a className="textlink" href={s.href}>
                {s.href.endsWith('.tif') ? 'Download the scan (GeoTIFF)' : 'Open source'}
              </a>
            )}
            {(s.note || s.rights) && (
              <Reveal label="Map details and rights">
                {s.note && <p>{s.note}</p>}
                {s.rights && <p>{rightsLine(s.rights)}</p>}
              </Reveal>
            )}
          </section>
        ))}
      {timelineSources.length > 0 && (
        <>
          <h2 id="island-timeline-sources">More sources for the timeline</h2>
          <p>
            The{' '}
            <Link className="textlink" href="/timeline">
              timeline
            </Link>{' '}
            also uses these.
          </p>
          {timelineSources.map((s) => (
            <section className="sourceEntry" key={s.id} id={s.id}>
              <h2>{plain(s.title)}</h2>
              <p>{[s.creator, s.date, holder(s.repository ?? s.publisher)].filter(Boolean).join(' · ')}</p>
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
