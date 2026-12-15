import { Compass, X, ArrowUpRight } from 'lucide-react'
import Link from 'next/link'
import { Photo } from './archive'
import { Share } from './share'
import { recordAt, sources, present } from '@/content/records'
import type { View } from '@/atlas/scene'
import { centre, heightOf } from '@/atlas/geo'
export function Panel({ view, close }: { view: View; close: () => void }) {
  const { place: p, building: b, year } = view
  const record = p && recordAt(p, year)
  const image = year === present ? p?.photo : record?.photo
  return (
    <section className="panel" aria-label="Selected place" aria-live="polite">
      <div className="bar">
        <p className="eyebrow">{p?.kind ?? 'Mapped footprint'}</p>
        <button aria-label="Close details" onClick={close}>
          <X />
        </button>
      </div>
      <h2>{record?.name ?? p?.name ?? 'Building'}</h2>
      {p && (
        <>
          <p className="address">{p.address}</p>
          {image && <Photo id={image} compact />}
          <p className="summary">
            {record
              ? year === present
                ? p.overview
                : record.summary
              : 'We don’t have a record for this location at the selected date. Its present position is shown for orientation.'}
          </p>
          {p.district && <p className="caution">Building match approximate · Units unverified</p>}
          {record && (
            <a className="citation" href={sources[record.source][1]}>
              {sources[record.source][0]} <ArrowUpRight size={13} />
            </a>
          )}
          <Link className="primary" href={'/places/' + p.slug}>
            Full place record <ArrowUpRight size={18} />
          </Link>
        </>
      )}
      {b && (
        <>
          <p className="address">
            {centre(b)
              .reverse()
              .map((n) => n.toFixed(5))
              .join(', ')}
          </p>
          <p className="summary">
            This building has a mapped outline. Its construction date and use haven’t been
            researched yet.
          </p>
          <p className="summary">
            Model height · {heightOf(b).toFixed(1)} m<br />
            {b.height ? 'From the map, unverified' : 'Illustrative estimate'}
          </p>
          <a className="citation" href={'https://www.openstreetmap.org/way/' + b.id}>
            OpenStreetMap · Way {b.id} <ArrowUpRight size={14} />
          </a>
        </>
      )}
      <div className="bar">
        <Share />
        <button className="secondary" onClick={close}>
          <Compass size={18} />
          Overview
        </button>
      </div>
    </section>
  )
}
