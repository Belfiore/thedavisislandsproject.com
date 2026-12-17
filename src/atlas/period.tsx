import Link from 'next/link'
import spatial from '@/content/spatial.generated.json'
import { Evidence, SourceLinks } from '@/components/evidence'
import { claim } from '@/content/evidence'
import { Photo } from '@/components/archive'
export function MapNote({ year }: { year: number }) {
  const layer = spatial.layers.find((l) => l.start <= year && l.end > year)
  if (!layer)
    return (
      <div className="mapNote">
        {year === 2026
          ? 'Modern map · Surveyed building outlines'
          : 'Modern coast · ' + year + ' records'}
      </div>
    )
  return (
    <div
      className="mapNote historicNote"
      data-layer={layer.id}
      data-claim-id={year === 1927 ? 'clm-0109' : year === 1879 ? 'clm-0013' : 'clm-0014'}
    >
      {year === 1927 ? (
        <>
          <b>Approximate · Young plan, 1927</b>
          <span>
            Interpretation · Preview only · {spatial.rms} m RMS on the closest 70% of the modern
            coast
          </span>
          <SourceLinks ids={claim('clm-0109').source_refs} />
        </>
      ) : (
        <>
          <b>Approximate · {year} shoreline traces</b>
          <span>Estimated uncertainty ±{layer.uncertainty} m</span>
          <SourceLinks ids={layer.sources} />
        </>
      )}
    </div>
  )
}
export function PeriodRecord({ year }: { year: number }) {
  if (year === 1879 || year === 1921)
    return (
      <div className="periodRecord">
        <h2 data-claim-id={year === 1879 ? 'clm-0001' : 'clm-0002'}>{claim('clm-0001').value}</h2>
        <SourceLinks ids={claim(year === 1879 ? 'clm-0001' : 'clm-0002').source_refs} />
        <Evidence id={year === 1879 ? 'clm-0013' : 'clm-0014'} />
        <h2 data-claim-id={year === 1879 ? 'clm-0008' : 'clm-0020'}>
          {year === 1879 ? claim('clm-0008').value : 'North island'}
        </h2>
        {year === 1879 && <SourceLinks ids={claim('clm-0008').source_refs} />}
        <Evidence id="clm-0010" />
        <Evidence id={year === 1879 ? 'clm-0019' : 'clm-0020'} />
        <Link className="textlink" href="/stories/making-the-islands">
          Compare the recorded names
        </Link>
      </div>
    )
  if (year === 1927)
    return (
      <div className="periodRecord">
        <Photo id={2390} compact linked />
        <h2>The planned outline</h2>
        <p>
          Red shows the approximate plan. Green shows the modern coast. The plan alone cannot
          establish how much land was complete.
        </p>
        <Evidence id="clm-0109" />
        <p data-claim-id="clm-0109">
          Approximate · Based on a {spatial.pixels.join(' × ')} pixel preview. Fit across all points
          was {spatial.allRms} m RMS. The trimmed fit is unsuitable for locating individual lots.
          <br />
          <SourceLinks ids={claim('clm-0109').source_refs} />
        </p>
        <Evidence id="clm-0108" />
      </div>
    )
  if (year === 1926)
    return (
      <div className="periodRecord">
        <Photo id={4262} compact linked />
        <Evidence id="clm-0107" />
        <Evidence id="cfl-0012" />
      </div>
    )
  if (year === 1928)
    return (
      <div className="periodRecord">
        <Photo id={6428} compact linked />
        <Evidence id="cfl-0011" />
      </div>
    )
  if (year === 1938)
    return (
      <div className="periodRecord">
        <Evidence id="cfl-0014" />
      </div>
    )
  if (year === 1952)
    return (
      <div className="periodRecord">
        <Photo id={7769} compact linked />
        <Evidence id="clm-0101" />
      </div>
    )
  return null
}
