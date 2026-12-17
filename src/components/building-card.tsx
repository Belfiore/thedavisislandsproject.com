import Link from 'next/link'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import {
  building,
  occupantLine,
  photographDate,
  photographsOf,
  tally,
  titleOf,
  type Building,
  type Photograph,
} from '@/content/village'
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

// Three buildings with a photograph that may be reused, as many as the stories above them.
const featured = ['bld-0005', 'bld-0028', 'bld-0031']
/** The Village on the home page, set as a pair with Island stories. */
export function VillageStrip() {
  return (
    <section className="wrap featured villageStrip" aria-labelledby="village-strip">
      <div className="sectionHead">
        <h2 id="village-strip">The Village</h2>
        <Link href="/village">
          View all buildings <ArrowRight size={18} />
        </Link>
      </div>
      <div className="stories">
        {featured.map((id) => {
          const site = building(id)!
          const photo = photographsOf(id)[0]
          const { label, names } = occupantLine(id)
          return (
            <article key={id} data-building={id}>
              <figure className="compact">
                <BuildingPicture site={site} photo={photo} />
                {photo && (
                  <figcaption>
                    <PhotoCredit photo={photo} />
                  </figcaption>
                )}
              </figure>
              <div>
                <p className="eyebrow">{site.address}</p>
                <h3>
                  <Link href={'/village?building=' + id}>
                    {titleOf(site)}
                    <ArrowUpRight size={22} />
                  </Link>
                </h3>
                <p className="cardNow">
                  {label} {names.join(', ')}
                </p>
                <p className="cardCount">{tally(id).text}</p>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
