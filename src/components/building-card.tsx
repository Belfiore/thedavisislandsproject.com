import Link from 'next/link'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import {
  alongStreet,
  occupantLine,
  photographDate,
  tally,
  titleName,
  titleOf,
  villageHref,
  type Building,
  type Photograph,
} from '@/content/village'
import { Carousel } from './carousel'
// From village-parts.tsx and not village-media.tsx: the strip is on the home page, and that file
// reads the Village's records in the browser. Here the server reads them and hands each card what
// it prints.
import { CardPicture, MediaCredit, StreetButton } from './village-parts'
import { cardPhoto, otherNames, streetOf } from '@/content/village-media'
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
 * plain plate with the building's name. A later photograph is never used for an earlier year.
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
  return (
    <div className="photo buildingPicture">
      {photo ? (
        <>
          <Print src={photo.image} alt={photo.title} eager={eager} />
          <span className="photoDate">{photographDate(photo)}</span>
        </>
      ) : (
        <span
          className="addressPlate titlePlate"
          role="img"
          aria-label={titleOf(site)}
        >
          <b>{titleName(site)}</b>
          <span>{site.address}</span>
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
        <Link href={villageHref()}>
          View all buildings <ArrowRight size={18} />
        </Link>
      </div>
      <Carousel label="Village buildings, in street order" count={alongStreet.length} first={openAt}>
        {alongStreet.map((site) => {
          // An embed per card would be too heavy here: the card shows a photograph, or offers the street.
          const photo = cardPhoto(site.id)
          const street = streetOf(site.id)
          const { label, names } = occupantLine(site.id)
          return (
            <li key={site.id}>
              <article data-building={site.id}>
                <div className="compact cardPicture">
                  <CardPicture picture={photo} name={titleName(site)} address={site.address} />
                  {!photo && street && <StreetButton sv={street} title={titleOf(site)} className="onPicture" />}
                </div>
                <h3>
                  <Link href={villageHref(site.id)}>
                    {titleOf(site)}
                    <ArrowUpRight size={22} />
                  </Link>
                </h3>
                {otherNames(site.id).length > 0 && <p className="otherNames">{otherNames(site.id).join(' · ')}</p>}
                {names.length > 0 && (
                  <p className="cardNow">
                    {label} {names.join(', ')}
                  </p>
                )}
                {tally(site.id).count > 0 && <p className="cardCount">{tally(site.id).text}</p>}
                {photo && (
                  <p className="cardCredit">
                    <MediaCredit credit={photo.credit} href={photo.href} licence={photo.licence} />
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
