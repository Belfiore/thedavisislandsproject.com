'use client'
import { useRef, useState, type ReactNode } from 'react'
import { Feather, ArrowUpRight, Clock } from 'lucide-react'
import Link from 'next/link'
import { Evidence } from './evidence'
import { Share } from './share'
import { recordAt, bay, present, photos, type PhotoId } from '@/content/records'
import { atPlace, collection } from '@/content/photographs'
import type { View } from '@/atlas/scene'
import { centre, heightOf } from '@/atlas/geo'
import { facing } from '@/atlas/street/outline'
import type { IslandBuilding } from '@/content/island'
import { Invite } from '@/community/invite'
import { OldTampaPhotos } from './old-tampa-photos'
import { entryBySlug } from '@/content/directory'
import { stories } from '@/content/stories'
import { LinkedVideos } from './linked-videos'
import { PhotoCollection } from './gallery/collection'
import { SheetBar, useScrolledPast } from './sheet-bar'
import type { GalleryItem } from './gallery/types'
import './landmarks/landmarks.css'
// The outline layers of the island's measured buildings, in plain words.
const layers: Record<string, string> = {
  'city-footprints': 'City of Tampa building footprints',
  osm: 'OpenStreetMap, where the City has no outline',
}
const rightsWords: Record<string, string> = {
  public_domain: 'Public domain',
  credited_link: 'Credit and link required',
}

/** A photograph of the reviewed library selection as the sidebar and the gallery show it. */
function asItem(p: (typeof collection)[number]): GalleryItem {
  return {
    id: p.assetId,
    src: p.image,
    alt: p.title,
    date: photos[p.id][1],
    year: p.year,
    title: p.title,
    note: p.assetId === 'ast-0036' ? 'Disputed catalog date' : undefined,
    credit: p.credit,
    rights: rightsWords[p.rights] ?? undefined,
    source: p.url,
    sourceLabel: 'See the original at the library',
    page: '/archive/' + p.id,
  }
}

/** How a measured building on the island map is drawn, and from what: height, outline, roof and what is weak. */
function Measured({ b }: { b: IslandBuilding }) {
  const lidar = b.height.method === 'lidar-median'
  const roll = b.height.method === 'storeys-estimate'
  return (
    <>
      <dl className="landmarkFacts" data-measured={b.id}>
        <div>
          <dt>{lidar ? 'Roof height' : roll ? 'Estimated height' : 'Assumed height'}</dt>
          <dd>
            {b.height.value.toFixed(1)} m.{' '}
            {lidar
              ? 'Median roof return in the 2025 lidar survey, above the ground beside the building.'
              : roll
                ? `${b.storeys} ${b.storeys === 1 ? 'storey' : 'storeys'} at 3.2 m, from the County roll. Not measured.`
                : 'One storey assumed. No height is on record for this building yet.'}
          </dd>
        </div>
        <div>
          <dt>Outline</dt>
          <dd>
            {layers[b.outline.source] ?? b.outline.source}
            {b.outline.date ? ', ' + b.outline.date : ''}
          </dd>
        </div>
        <div>
          <dt>Roof</dt>
          <dd>
            {b.roof.type === 'unknown'
              ? 'Form not read'
              : `${b.roof.type}, ${b.roof.confidence} confidence`}
          </dd>
        </div>
        <div>
          <dt>Overall</dt>
          <dd>{b.confidence}</dd>
        </div>
      </dl>
      {b.flags.map((flag) => (
        <p className="caution" key={flag}>
          {flag}
        </p>
      ))}
    </>
  )
}

/**
 * The selected place or building beside the map. A place leads with its name, where it is and its
 * photographs, then what the record says for the year shown; a building, which has no record yet,
 * says so plainly and keeps how it is drawn in a section of its own.
 */
export function Panel({
  view,
  photo,
  close,
  measured,
  story,
  children,
}: {
  view: View
  photo?: PhotoId
  close: () => void
  measured?: IslandBuilding
  /** Opens the landmark story for this place, when it has one. */
  story?: () => void
  /** Anything the page adds at the end of the sheet, such as the storm surge control. */
  children?: ReactNode
}) {
  const { place: p, building: b, year } = view
  const [expanded, setExpanded] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const scrolled = useScrolledPast(heading, p?.id ?? b?.id)
  const record = p && recordAt(p, year)
  const elevation = b && facing(b.id)
  // The photographs research associates with the place, taken by the year the map shows.
  const prints = p && record ? atPlace(p.id).filter((item) => item.year <= year) : []
  const suggested = photo ?? (year === present ? p?.photo : record?.photo)
  const featured = Math.max(
    0,
    prints.findIndex((item) => item.id === suggested),
  )
  const items = prints.map(asItem)
  const lead = items[featured]
  const note =
    lead && year !== present && lead.year !== year
      ? `Photographed in ${lead.year}. The map is set to ${year}.`
      : undefined
  const name = record?.name ?? p?.name ?? 'Building'
  const kind =
    p?.kind ??
    (measured
      ? measured.height.method === 'lidar-median'
        ? 'Measured building'
        : 'Surveyed outline'
      : 'Mapped footprint')
  return (
    <section
      className={'panel placeSheet lmDrawer explore' + (expanded ? ' expanded' : '')}
      aria-labelledby="place-sheet-title"
    >
      <SheetBar
        back="All places"
        onClose={close}
        closeLabel="Close details"
        title={name}
        scrolled={scrolled}
        expanded={expanded}
        onExpand={setExpanded}
      />
      <header className="lmHead">
        <p className="lmKind">{kind}</p>
        <h2 id="place-sheet-title" ref={heading}>
          {name}
        </h2>
        {p && (
          <p className="address">
            {year !== present && 'Map reference · '}
            {p.address}
          </p>
        )}
        {year !== present && (
          <p className="lmYearNote">
            <Clock size={15} aria-hidden="true" /> The map shows {year}.
          </p>
        )}
      </header>
      <div className="lmBody">
        {p && (
          <>
            <PhotoCollection
              key={p.id + ':' + year}
              title={name}
              items={items}
              featured={featured}
              note={note}
            />
            <section className="lmSection" aria-labelledby="place-record-title">
              <h3 id="place-record-title">
                {year === present ? 'What the record shows' : `The record for ${year}`}
              </h3>
              <div className="placeRecord" aria-live="polite">
                {p === bay && year === 1952 ? (
                  <Evidence id="clm-0101" />
                ) : p === bay && year === 1926 ? (
                  <Evidence id="cfl-0012" />
                ) : (
                  <p className="summary">
                    {year === present || (record && p.since !== undefined)
                      ? p.gap
                      : 'Unknown · No cataloged observation for this place in the selected year.'}
                  </p>
                )}
                {p.id === 'P001' && year === present && (
                  <p className="caution">
                    The pool outlines are mapped. Architecture and deck details are illustrative.
                  </p>
                )}
                {p.district && (
                  <p className="caution">Building match approximate · Units unverified</p>
                )}
              </div>
            </section>
            <div className="lmActions">
              {story && (
                <button className="primary" onClick={story}>
                  Read the landmark story <ArrowUpRight size={18} aria-hidden="true" />
                </button>
              )}
              <Link className={story ? 'secondary' : 'primary'} href={'/places/' + p.slug}>
                Full place record <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
              <Share />
            </div>
            <LinkedVideos slug={p.slug} embed compact />
            {stories
              .filter((s) => s.eventPlace === p.slug)
              .map((s) => (
                <p key={s.id}>
                  <Link className="textlink" href={'/stories/' + s.slug}>
                    Read the story: {s.title}
                  </Link>
                </p>
              ))}
            <OldTampaPhotos
              placeSlug={p.slug}
              gazetteerId={entryBySlug(p.slug)?.gazetteerId}
              researchId={p.researchId}
              eventId={p.researchId?.startsWith('evt-') ? p.researchId : undefined}
              landmark={entryBySlug(p.slug)?.landmark}
            />
            <div className="lmRecords">
              <Invite className="secondary" href={'/community?place=' + p.slug}>
                <Feather size={16} aria-hidden="true" /> Share a memory
              </Invite>
            </div>
          </>
        )}
        {b && (
          <>
            <p className="summary">
              {elevation
                ? 'Illustrative street elevation. The mapped outline is approximate. Individual unit boundaries are unverified.'
                : 'No history is on record for this building yet: its construction date and use are unknown.'}
            </p>
            <div className="lmDisclosures">
              <details className="lmDetails" data-technical>
                <summary>Measurements and map notes</summary>
                <dl className="landmarkFacts">
                  <div>
                    <dt>Position</dt>
                    <dd>
                      {centre(b)
                        .reverse()
                        .map((n) => n.toFixed(5))
                        .join(', ')}
                    </dd>
                  </div>
                  {elevation ? (
                    <div>
                      <dt>Approximate roof height</dt>
                      <dd>{elevation.height.toFixed(1)} m · street model estimate</dd>
                    </div>
                  ) : !measured ? (
                    <div>
                      <dt>Mapped height</dt>
                      <dd>
                        {heightOf(b).toFixed(1)} m ·{' '}
                        {b.height
                          ? 'from the map, unverified. Not drawn.'
                          : 'illustrative estimate. Not drawn.'}
                      </dd>
                    </div>
                  ) : null}
                </dl>
                {measured && !elevation && (
                  <>
                    <p className="caution">
                      Drawn on its surveyed outline at its{' '}
                      {measured.height.method === 'lidar-median'
                        ? 'measured'
                        : measured.height.method === 'storeys-estimate'
                          ? 'estimated'
                          : 'assumed'}{' '}
                      height. Nothing is known of its walls or colours: the tones, windows and roof
                      details drawn are scene dressing, not a record.
                    </p>
                    <Measured b={measured} />
                  </>
                )}
              </details>
              <details className="lmDetails lmSources">
                <summary>Sources and references (1)</summary>
                <ul>
                  <li>
                    <a className="citation" href={'https://www.openstreetmap.org/way/' + b.id}>
                      OpenStreetMap · Way {b.id} <ArrowUpRight size={14} aria-hidden="true" />
                    </a>
                    <small>Mapped outline</small>
                  </li>
                </ul>
              </details>
            </div>
            <div className="lmActions">
              <Share />
            </div>
          </>
        )}
        {children}
      </div>
    </section>
  )
}
