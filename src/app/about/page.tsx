import Link from 'next/link'
export const metadata = { title: 'About', alternates: { canonical: '/about' } }
export default function About() {
  return (
    <article className="wrap reading">
      <p className="eyebrow">Tampa, Florida</p>
      <h1>About the project</h1>
      <p className="deck">
        The Davis Islands Project is an independent atlas of one Tampa neighborhood.
      </p>
      <div className="prose">
        <p>
          Start with <Link href="/places/roy-jenkins-pool">a pool on Columbia Drive</Link>. Explore
          the
          <Link href="/archive"> photo archive</Link>, or turn toward the shops on East Davis
          Boulevard. We’re bringing photographs, maps and local research together so you can follow
          a familiar place through time.
        </p>
        <h2 id="map">Reading the map</h2>
        <p>
          The cover is an AI-assisted illustration based on the island outline. Buildings, boats and
          labels are artistic interpretations. The <Link href="/explore">3D atlas</Link> uses mapped
          footprints, with approximate heights where measurements are missing. Roof colors and
          landscaping are illustrative.
        </p>
        <p>
          Earlier views distinguish approximate chart traces, a proposed outline and a modern coast
          for orientation. The earliest record here may be later than a place’s opening. We’re still
          tracing how the land and buildings changed.
        </p>
        <p>
          Map data ©{' '}
          <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. The{' '}
          <a href="/atlas.json" download>
            adapted geographic dataset
          </a>{' '}
          is available under the{' '}
          <a href="https://opendatacommons.org/licenses/odbl/1-0/">Open Database License</a>.
        </p>
        <h2>The photographs</h2>
        <p>
          Our first collection comes from the{' '}
          <a href="https://hcplc.org/research/burgert">Burgert Brothers Photographic Collection</a>.
          Select the credit under any photograph to see the library’s original record.
        </p>
      </div>
    </article>
  )
}
