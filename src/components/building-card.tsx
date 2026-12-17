import Link from 'next/link'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import {
  alongStreet,
  occupantLine,
  photographDate,
  photographsOf,
  tally,
  titleOf,
  type Building,
  type Photograph,
} from '@/content/village'
import { Carousel } from './carousel'
import { Print } from './print'

/** The credit and rights statement a photograph must carry, with links to the record and licence. */
export function PhotoCredit({ photo }: { photo: Photograph }) {
  return (
    <span className="photoCredit" data-asset-id={photo.id}>
      <a href={photo.href} title={photo.title} target="_blank" rel="noreferrer">
        {photo.licence.href && <>{photo.title} · </>}
        {photo.credit} <ArrowUpRight size={11} />
      </a>{' '}
      ·{' '}
      {photo.licence.href ? (
        <a rel="license noreferrer" target="_blank" href={photo.licence.href}>
          {photo.licence.name}
        </a>
      ) : (
        photo.licence.name
      )}
    </span>
  )
}

/**
 * A building's picture: a photograph taken by the year shown, always marked with its own date, or a
 * plain plate with the address. A later photograph is never used for an earlier year.
 */
export function BuildingPicture({
  site,
  photo,
  eager,
}: {
  site: Building
  photo?: Photograph
  eager?: boolean
}) {
  const [number, ...street] = site.address.split(' ')
  return (
    <div className="photo buildingPicture">
      {photo ? (
        <>
          <Print src={photo.image} alt={photo.title} eager={eager} />
          <span className="photoDate">{photographDate(photo)}</span>
        </>
      ) : (
        <span
          className="addressPlate"
          role="img"
          aria-label={'No photograph we can show · ' + site.address}
        >
          <b>{number}</b>
          <span>{street.join(' ')}</span>
        </span>
      )}
    </div>
  )
}

/** The strip opens here: the Bay Isle building, since the first three on the street have no photograph we can show. */
const openAt = alongStreet.findIndex((b) => b.id === 'bld-0005') + 1

/** The Village on the home page: every building, in the order of a walk down the street. */
export function VillageStrip() {
  return (
    <section className="wrap featured villageStrip" aria-labelledby="village-strip">
      <div className="sectionHead">
        <h2 id="village-strip">The Village</h2>
        <Link href="/village">
          View all buildings <ArrowRight size={18} />
        </Link>
      </div>
      <Carousel label="Village buildings, in street order" count={alongStreet.length} first={openAt}>
        {alongStreet.map((site) => {
          const photo = photographsOf(site.id)[0]
          const { label, names } = occupantLine(site.id)
          return (
            <li key={site.id}>
              <article data-building={site.id}>
                <div className="compact">
                  <BuildingPicture site={site} photo={photo} />
                </div>
                <p className="eyebrow">{site.address}</p>
                <h3>
                  <Link href={'/village?building=' + site.id}>
                    {titleOf(site)}
                    <ArrowUpRight size={22} />
                  </Link>
                </h3>
                <p className="cardNow">
                  {label} {names.join(', ')}
                </p>
                <p className="cardCount">{tally(site.id).text}</p>
                {photo && (
                  <p className="cardCredit">
                    <PhotoCredit photo={photo} />
                  </p>
                )}
              </article>
            </li>
          )
        })}
      </Carousel>
    </section>
  )
}
