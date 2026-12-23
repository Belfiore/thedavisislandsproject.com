// The five early businesses the photograph catalog names, on /village/records and in the Village's
// year panel. A reader sees the name, the address and the dates; the catalog's own statement, its
// evidence label, its codes and any conflicting caption are inside "View sources".
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { assets, building, dateText, observationsIn, units } from '@/content/evidence'
import { AddressConflict, Evidence, Observation, SourceLinks } from './evidence'
import { Photo } from './archive'
import { ViewSources } from './reveal'

type Occupancy = ReturnType<typeof observationsIn>[number]
/** One sentence on a business, where its dates alone do not say what it was. */
const about: Record<string, string> = {
  'occ-0001': 'Its sign was over the left arcade of the building.',
  'occ-0002':
    'The National Register form says the firm set up its offices here after it took over the development of the islands, a deal announced on August 2, 1926.',
}
const dates = (item: Occupancy) =>
  item.observations.flatMap((obs, i) => {
    if (!obs.date) return []
    const asset = assets.find((a) => a.assetId === obs.assetId)
    return [
      asset ? (
        <a key={i} href={asset.url}>
          {dateText(obs.date)} <ArrowUpRight size={13} />
        </a>
      ) : (
        <span key={i}>{dateText(obs.date)}</span>
      ),
    ]
  })

export function BusinessRecord({ item, compact = false }: { item: Occupancy; compact?: boolean }) {
  const site = building(item.buildingId)
  const siteName = site.name.split(',')[0]
  const location = [siteName !== item.name && siteName, item.address?.split(';')[0].split(' / ')[0]]
    .filter(Boolean)
    .join(' · ')
  const print = assets.find((a) => item.observations.some((obs) => obs.assetId === a.assetId))
  const seen = dates(item)
  return (
    <article
      className={'businessRecord' + (compact ? ' brief' : '')}
      id={item.id}
      data-business={item.businessId}
      data-building={item.buildingId}
      data-unit={item.unitId ?? undefined}
    >
      {!compact && print && <Photo id={print.id} compact linked plain />}
      <div>
        <h3>{item.name}</h3>
        <p className="businessSite">{location}</p>
        {seen.length > 0 && (
          <div className="sightings">
            {!compact && <span>Photographed</span>}
            {seen}
          </div>
        )}
        {!compact && about[item.id] && <p>{about[item.id]}</p>}
        {!compact && item.id === 'occ-0004' && (
          <Link className="textlink" href="/stories/two-hotel-sites">
            Read about the two hotels
          </Link>
        )}
        <ViewSources items={[]}>
          <Observation id={item.claimId}>
            {item.name}, {item.address ?? site.name}
            {item.observations.some((obs) => obs.date) &&
              ' · ' + item.observations.flatMap((obs) => (obs.date ? dateText(obs.date) : [])).join('; ')}
          </Observation>
          {item.id === 'occ-0002' && <Evidence id="clm-0073" plain />}
          {item.id === 'occ-0004' && (
            <>
              <p>
                One library caption gives this hotel’s address as 115 Davis Boulevard, which was the
                Palmerin’s.
              </p>
              <AddressConflict plain />
            </>
          )}
        </ViewSources>
      </div>
    </article>
  )
}
export function UnitRegister() {
  return (
    <section className="unitRegister">
      <h2>Inside the Bay Isle Building</h2>
      <p>The ground floor was built with six shops, with offices on the floor above.</p>
      <ViewSources items={[]}>
        {units.map((unit) => (
          <div className="unitRow" key={unit.id} data-building={unit.building_ref}>
            <span>
              Floor {unit.floor}
              <br />
              {unit.id} · {unit.building_ref}
            </span>
            <SourceLinks ids={unit.source_refs} />
          </div>
        ))}
      </ViewSources>
    </section>
  )
}
