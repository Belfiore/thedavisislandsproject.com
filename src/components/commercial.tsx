import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { assets, building, dateText, observationsIn, units } from '@/content/evidence'
import { AddressConflict, Evidence, Observation, SourceLinks } from './evidence'
import { Photo } from './archive'

type Occupancy = ReturnType<typeof observationsIn>[number]
export function BusinessRecord({ item, compact = false }: { item: Occupancy; compact?: boolean }) {
  const site = building(item.buildingId)
  const siteName = site.name.split(',')[0]
  const location = [siteName !== item.name && siteName, item.address?.split(';')[0]]
    .filter(Boolean)
    .join(' · ')
  const print = assets.find((a) => item.observations.some((obs) => obs.assetId === a.assetId))
  return (
    <article
      className={'businessRecord' + (compact ? ' brief' : '')}
      id={item.id}
      data-business={item.businessId}
      data-building={item.buildingId}
      data-unit={item.unitId ?? undefined}
    >
      {!compact && print && <Photo id={print.id} compact linked />}
      <div>
        <Observation id={item.claimId}>
          <h3>{item.name}</h3>
          <p className="businessSite">{location}</p>
          <div className="sightings">
            {item.observations.map((obs, i) => {
              const asset = assets.find((a) => a.assetId === obs.assetId)
              const label = obs.date ? dateText(obs.date) : 'Date unknown'
              return asset ? (
                <a key={i} href={asset.url}>
                  {label} <ArrowUpRight size={13} />
                </a>
              ) : (
                <span key={i}>{label}</span>
              )
            })}
          </div>
        </Observation>
        {item.id === 'occ-0004' && <AddressConflict />}
        {!compact && (
          <>
            <p className="recordCodes">
              {item.businessId} · {item.id} · {item.buildingId}
              {item.unitId && ' · ' + item.unitId}
            </p>
            {item.id === 'occ-0001' && (
              <p>
                Unknown · The sign does not establish the individual unit, opening date or closing
                date.
              </p>
            )}
            {item.id === 'occ-0002' && (
              <>
                <p>Unknown · The occupancy entry gives no reliable observation date or suite.</p>
                <Evidence id="clm-0073" />
              </>
            )}
            {item.id === 'occ-0004' && (
              <Link className="textlink" href="/stories/two-hotel-sites">
                Compare the hotel records
              </Link>
            )}
          </>
        )}
      </div>
    </article>
  )
}
export function UnitRegister() {
  return (
    <section className="unitRegister">
      <h2>Bay Isle unit records</h2>
      <p>
        Unknown · Individual suites and their boundaries have not been established. Each entry
        groups spaces under one catalog ID.
      </p>
      {units.map((unit) => (
        <div className="unitRow" key={unit.id} data-building={unit.building_ref}>
          <span>
            Catalog group · Floor {unit.floor}
            <br />
            {unit.id} · {unit.building_ref}
          </span>
          <SourceLinks ids={unit.source_refs} />
        </div>
      ))}
    </section>
  )
}
