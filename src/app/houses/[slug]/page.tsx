import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Compass, MapPin } from 'lucide-react'
import {
  builderText,
  conflictOf,
  costText,
  dateText,
  demolitionText,
  distanceText,
  familiesOf,
  heroOf,
  houseBySlug,
  houseHref,
  houses,
  isGone,
  mapHref,
  noteText,
  storyOf,
  streetEmbedUrl,
  tierBadge,
  TIER3_LABEL,
} from '@/content/houses'
import { HouseFigure, HouseSources, MediaCredit, SpecPlate, StatusPill, TierBadge } from '@/components/houses/parts'
import { Print } from '@/components/print'
import { LinkedVideos } from '@/components/linked-videos'
import '../houses.css'

type Props = { params: Promise<{ slug: string }> }
async function get({ params }: Props) {
  return houseBySlug((await params).slug) ?? notFound()
}
export const generateStaticParams = () => houses.map(({ slug }) => ({ slug }))
export const dynamicParams = false
export async function generateMetadata(props: Props) {
  const h = await get(props)
  return {
    title: `${h.address} · ${tierBadge(h)}`,
    description: storyOf(h),
    alternates: { canonical: houseHref(h) },
  }
}

export default async function HousePage(props: Props) {
  const h = await get(props)
  const hero = heroOf(h)
  const gone = isGone(h)
  const embed = !gone ? streetEmbedUrl(h) : null
  const near = h.neighbors.map((n) => ({ ...n, house: houseBySlug(n.slug)! }))
  const conflicts = h.conflicts.map((id) => conflictOf(id)!)
  const families = familiesOf(h)
  // Only what is known: a fact nobody has found is left out rather than announced.
  const facts: [string, string | null][] = [
    ['Built', String(h.year_built)],
    ['Original cost', costText(h)],
    ['Architect', h.architect],
    ['Builder', builderText(h)],
    ['Style', h.style],
    ['National Register', h.nrhp ? (h.nrhp.listed_on ? 'Listed ' + dateText(h.nrhp.listed_on) : 'Listed') : null],
  ]
  const json = {
    '@context': 'https://schema.org',
    '@type': 'LandmarksOrHistoricalBuildings',
    name: h.tier === 3 ? `${TIER3_LABEL}, ${h.address}` : h.name,
    address: { '@type': 'PostalAddress', streetAddress: h.address, addressLocality: 'Tampa', addressRegion: 'FL' },
    geo: { '@type': 'GeoCoordinates', longitude: h.point[0], latitude: h.point[1] },
  }
  // The lead photograph is already at the top, so the strip is only for a house with more than one view.
  const strip = h.media.length > 1 || (h.media.length > 0 && !hero) || embed
  return (
    <article className={'houseDossier tier' + h.tier + (gone ? ' gone' : '')}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(json).replace(/</g, '\\u003c') }} />
      <header className="wrap dossierHead">
        <Link className="back" href="/houses">
          <ArrowLeft size={17} />
          DPD Houses
        </Link>
        <div className="dossierTop">
          <div className="dossierTitle">
            <TierBadge house={h} />
            <h1>{h.address}</h1>
            <div className="dossierStatus">
              <StatusPill house={h} />
              {h.demolition?.confirmed && <span className="dossierDemolition">{demolitionText(h)}</span>}
            </div>
            <p className="dossierSummary">{storyOf(h)}</p>
            <dl className="factStrip">
              {facts.map(
                ([label, value]) =>
                  value && (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ),
              )}
              {families.length > 0 && (
                <div className="owners">
                  <dt>{families.length === 1 ? 'First owner' : 'First owners'}</dt>
                  <dd>
                    {families.length === 1 ? (
                      families[0]
                    ) : (
                      <ul>
                        {families.map((o) => (
                          <li key={o}>{o}</li>
                        ))}
                      </ul>
                    )}
                  </dd>
                </div>
              )}
            </dl>
            <div className="actions">
              <Link className="primary" href={mapHref(h)}>
                <Compass size={20} />
                See it on the 3D map
              </Link>
              <Link className="textlink" href="/houses#collection">
                All the houses
              </Link>
            </div>
            <HouseSources ids={[...h.sources, 'src-9424', ...conflicts.flatMap((c) => c.sources)]}>
              {(h.demolition?.permit || conflicts.length > 0) && (
                <p>
                  {h.demolition?.permit && `The demolition permit is number ${h.demolition.permit}. `}
                  {conflicts.map(noteText).join(' ')}
                </p>
              )}
            </HouseSources>
          </div>
          <div className="dossierLead">
            {hero ? <HouseFigure item={hero} eager /> : <SpecPlate house={h} as="header" />}
          </div>
        </div>
        <LinkedVideos slug={h.slug} embed />
      </header>

      {strip && (
        <section className="dossierSection" aria-labelledby="picturesTitle">
          <div className="housesIntro">
            <h2 id="picturesTitle">Photographs</h2>
          </div>
          <ol className="mediaStrip">
            {h.media.map((m) => (
              <li key={m.asset_id}>
                <figure className="houseFigure" data-depicts={m.depicts}>
                  <a className="houseImage" href={m.page_url} rel="noreferrer">
                    <Print src={m.image_url} alt={m.title} missing="Photograph unavailable here" />
                    {m.depicts === 'street' && <span className="streetTag">Street scene</span>}
                  </a>
                  <figcaption>
                    <span className="mediaYear">{m.date_label}</span>
                    <span className="mediaTitle">{m.title}</span>
                    <MediaCredit item={m} compact />
                    {m.depicts === 'street' && (
                      <small className="streetNote">
                        A view of the street, {m.address_shown.replace(/ \(incl\..*\)$/, '')}.
                      </small>
                    )}
                  </figcaption>
                </figure>
              </li>
            ))}
            {embed && (
              <li className="liveStreet">
                <figure className="houseFigure">
                  <iframe
                    className="streetEmbed"
                    src={embed}
                    title={`Google Street View near ${h.address}`}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    allowFullScreen
                  />
                  <figcaption>
                    <span className="mediaYear">Today, live</span>
                    <span className="mediaTitle">Google Street View</span>
                    <small className="streetNote">You may need to turn the view to face the house.</small>
                  </figcaption>
                </figure>
              </li>
            )}
          </ol>
        </section>
      )}

      <section className="dossierSection walkNearby" aria-labelledby="nearbyTitle">
        <div className="housesIntro">
          <h2 id="nearbyTitle">Houses nearby</h2>
        </div>
        <ol className="nearbyList">
          {near.map(({ house: n, distance_m }) => {
            const picture = heroOf(n)
            return (
              <li key={n.slug} className={'tier' + n.tier + (isGone(n) ? ' gone' : '')}>
                <Link href={houseHref(n)}>
                  {picture ? (
                    <span className="nearbyPicture">
                      <Print src={picture.image_url} alt={picture.title} missing="Photograph unavailable here" />
                    </span>
                  ) : (
                    <span className="nearbyPicture plate">{n.year_built}</span>
                  )}
                  <span className="nearbyText">
                    <span className="nearbyDistance">
                      <MapPin size={14} /> {distanceText(distance_m)} away
                    </span>
                    <strong>{n.address}</strong>
                    <span>{tierBadge(n)}</span>
                    <StatusPill house={n} />
                  </span>
                </Link>
              </li>
            )
          })}
        </ol>
      </section>
    </article>
  )
}
