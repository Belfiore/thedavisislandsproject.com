// What the photographs and maps of one marked year show, in the year panel: a sentence or two and a
// picture, with the catalog's own statements inside "View sources".
import Link from 'next/link'
import type { ReactNode } from 'react'
import spatial from '@/content/spatial.generated.json'
import { Evidence, EvidenceList, SourceLinks } from '@/components/evidence'
import { claim } from '@/content/evidence'
import { Photo } from '@/components/archive'
import { ViewSources } from '@/components/reveal'

type Period = { photo?: number; text?: ReactNode; sources: string[]; notes?: ReactNode }
const periods: Record<number, Period> = {
  1926: {
    photo: 4262,
    sources: ['clm-0107', 'cfl-0012'],
  },
  1927: {
    photo: 2390,
    sources: ['clm-0108', 'clm-0109'],
    notes: (
      <>
        <p>A plan is not proof of how much land was finished.</p>
        <p>
          The dashed line was traced from a {spatial.pixels.join(' × ')} pixel preview of the plan, using a trimmed (70%) ICP
          fit to the modern coast. Across all points it is within {spatial.allRms} m RMS, which is too rough to place a
          single lot.
        </p>
      </>
    ),
  },
  1928: {
    photo: 6428,
    text: 'This open corner was the proposed site of the Davis Arms Hotel. It was photographed in July 1928.',
    sources: ['cfl-0011'],
  },
  1938: { sources: ['cfl-0014'] },
  1952: {
    photo: 7769,
    text: 'The sign of the Davis Island Super Market was on the Bay Isle Building when this photograph was taken on February 28, 1952.',
    sources: ['clm-0101'],
  },
}

export function PeriodRecord({ year }: { year: number }) {
  // The two natural islands, on the last charts before the dredging.
  if (year === 1879 || year === 1921) {
    const first = year === 1879
    const name = first ? 'clm-0001' : 'clm-0002'
    return (
      <div className="periodRecord">
        <h3>The two natural islands</h3>
        {first ? (
          <p>
            The chart names the larger one <b data-claim-id="clm-0001">Depot Key</b>, about 114 acres. The small one to its
            north, about 16 acres, has no name on it. A Florida court opinion of 1924 calls it{' '}
            <b data-claim-id="clm-0008">Grassy Island</b>.
          </p>
        ) : (
          <p>
            The map names the larger one <b data-claim-id="clm-0002">Depot Key</b>, about 95 acres. The small island to its
            north, about 19 acres, has no name on it.
          </p>
        )}
        <Link className="textlink" href="/stories/making-the-islands">
          Read how the islands were made
        </Link>
        <ViewSources items={[]}>
          <SourceLinks
            ids={[...new Set([...claim(name).source_refs, ...(first ? claim('clm-0008').source_refs : [])])]}
          />
          <EvidenceList
            plain
            ids={first ? ['clm-0013', 'clm-0010', 'clm-0019'] : ['clm-0014', 'clm-0010', 'clm-0020']}
          />
        </ViewSources>
      </div>
    )
  }
  const period = periods[year]
  if (!period) return null
  return (
    <div className="periodRecord">
      {period.photo && <Photo id={period.photo} compact linked plain />}
      {period.text && <p>{period.text}</p>}
      <ViewSources items={[]}>
        {period.notes}
        {period.sources.map((id) => (
          <Evidence key={id} id={id} plain />
        ))}
      </ViewSources>
    </div>
  )
}
