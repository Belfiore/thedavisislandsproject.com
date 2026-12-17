import { Feather, Compass, X, ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { Evidence } from './evidence'
import { Photo } from './archive'
import { Share } from './share'
import { recordAt, bay, present, photos, type PhotoId } from '@/content/records'
import { atPlace } from '@/content/photographs'
import type { View } from '@/atlas/scene'
import { centre, heightOf } from '@/atlas/geo'
import { facing } from '@/atlas/street/outline'
import { building as villageBuilding } from '@/content/village'
import type { IslandBuilding } from '@/content/island'
import { BuildingRecord } from './village'
// The outline layers of the island's measured buildings, in plain words.
const layers: Record<string, string> = { 'city-footprints': 'City of Tampa building footprints', osm: 'OpenStreetMap, where the City has no outline' }
/** How a measured building on the island map is drawn, and from what: height, outline, roof and what is weak. */
function Measured({ b }: { b: IslandBuilding }) {
  const lidar = b.height.method === 'lidar-median'
  const roll = b.height.method === 'storeys-estimate'
  return (
    <>
      <p className="summary" data-measured={b.id}>
        {lidar ? 'Roof height' : roll ? 'Estimated height' : 'Assumed height'} · {b.height.value.toFixed(1)} m
        <br />
        {lidar
          ? 'Median roof return in the 2025 lidar survey, above the ground beside the building.'
          : roll
            ? `${b.storeys} ${b.storeys === 1 ? 'storey' : 'storeys'} at 3.2 m, from the County roll. Not measured.`
            : 'One storey assumed. No height is on record for this building yet.'}
      </p>
      <p className="summary">
        Outline · {layers[b.outline.source] ?? b.outline.source}
        {b.outline.date ? ', ' + b.outline.date : ''}
        <br />
        Roof · {b.roof.type === 'unknown' ? 'form not read' : `${b.roof.type}, ${b.roof.confidence} confidence`}
        <br />
        Overall · {b.confidence}
      </p>
      {b.flags.map((flag) => (
        <p className="caution" key={flag}>
          {flag}
        </p>
      ))}
    </>
  )
}
export function Panel({ view, photo, close, measured }: { view: View; photo?: PhotoId; close: () => void; measured?: IslandBuilding }) {
  const { place: p, building: b, year } = view
  const record = p && recordAt(p, year)
  const elevation = b && facing(b.id)
  // An East Davis building with a research record, selected directly or through its place.
  const research = view.village ? facing(b?.id ?? p?.building ?? -1)?.building : undefined
  const site = research ? villageBuilding(research) : undefined
  const prints = p && record ? atPlace(p.id).filter((item) => item.year <= year) : []
  const suggested = photo ?? (year === present ? p?.photo : record?.photo)
  const index = Math.max(
    0,
    prints.findIndex((item) => item.id === suggested),
  )
  const image = prints[index]?.id
  function browse(offset: number) {
    const query = new URLSearchParams(location.search)
    query.set('photo', String(prints[(index + offset + prints.length) % prints.length].id))
    window.history.pushState(null, '', '?' + query)
  }
  return (
    <section className="panel" aria-label="Selected place" aria-live="polite">
      <div className="bar">
        <p className="eyebrow">{p?.kind ?? (site ? 'Village building' : measured ? (measured.height.method === 'lidar-median' ? 'Measured building' : 'Surveyed outline') : 'Mapped footprint')}</p>
        <button aria-label="Close details" onClick={close}>
          <X />
        </button>
      </div>
      <h2>{record?.name ?? p?.name ?? (site ? site.name || site.address : 'Building')}</h2>
      {p && (
        <>
          <p className="address">
            {year !== present && 'Map reference · '}
            {p.address}
          </p>
          {image && (
            <div className="mapPhotos">
              <Photo id={image} compact linked />
              <div className="photoControls">
                {prints.length > 1 && (
                  <button aria-label="Previous photograph" onClick={() => browse(-1)}>
                    <ChevronLeft size={18} />
                  </button>
                )}
                <Link href={'/archive/' + image}>
                  {photos[image][1]} <ArrowUpRight size={13} />
                </Link>
                {prints.length > 1 && (
                  <button aria-label="Next photograph" onClick={() => browse(1)}>
                    <ChevronRight size={18} />
                  </button>
                )}
              </div>
            </div>
          )}
          {p === bay && year === 1952 ? (
            <Evidence id="clm-0101" />
          ) : p === bay && year === 1926 ? (
            <Evidence id="cfl-0012" />
          ) : (
            <p className="summary">
              {year === present
                ? p.gap
                : 'Unknown · No cataloged observation for this place in the selected year.'}
            </p>
          )}
          {p.id === 'P001' && year === present && (
            <p className="caution">
              The pool outlines are mapped. Architecture and deck details are illustrative.
            </p>
          )}
          {p.district && !site && <p className="caution">Building match approximate · Units unverified</p>}
          <Link className="primary" href={'/places/' + p.slug}>
            Full place record <ArrowUpRight size={18} />
          </Link>
          <Link className="secondary panelMemory" href={'/community?place=' + p.slug}>
            <Feather size={16} /> Share a memory
          </Link>
        </>
      )}
      {site && <BuildingRecord id={site.id} year={year} />}
      {b && !site && (
        <>
          <p className="address">
            {centre(b)
              .reverse()
              .map((n) => n.toFixed(5))
              .join(', ')}
          </p>
          <p className="summary">
            {elevation
              ? 'Illustrative street elevation. The mapped outline is approximate. Individual unit boundaries are unverified.'
              : 'Construction date and use are unknown in this map record.'}
          </p>
          <p className="summary">
            {elevation ? (
              <>
                Approximate roof height · {elevation.height.toFixed(1)} m<br />
                Street model estimate
              </>
            ) : measured ? (
              `Drawn on its surveyed outline at its ${measured.height.method === 'lidar-median' ? 'measured' : measured.height.method === 'storeys-estimate' ? 'estimated' : 'assumed'} height. Nothing is known of its walls or colours, so they are left plain.`
            ) : (
              <>
                Mapped height · {heightOf(b).toFixed(1)} m<br />
                {b.height ? 'From the map, unverified. Not drawn.' : 'Illustrative estimate. Not drawn.'}
              </>
            )}
          </p>
          {measured && !elevation && <Measured b={measured} />}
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
