import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Compass, MapPin } from 'lucide-react'
import {
  architectText,
  builderText,
  conflictOf,
  costText,
  dateText,
  demolitionText,
  distanceText,
  heroOf,
  houseBySlug,
  houseHref,
  houses,
  isGone,
  mapHref,
  statusText,
  streetEmbedUrl,
  tierBadge,
  tierLabel,
  TIER3_LABEL,
  type House,
} from '@/content/houses'
import { HouseFigure, MediaCredit, SourceList, SourceRefs, SpecPlate, StatusPill, TierBadge } from '@/components/houses/parts'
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
    description: h.summary,
    alternates: { canonical: houseHref(h) },
  }
}

/** Why the house sits in its tier, in one or two sentences. */
function tierReason(h: House) {
  if (h.tier === 1)
    return 'The record ties this house directly to D. P. Davis, his company, its officers or its successor, Davis Islands, Inc.: by permit, by occupancy or by promotion as a model home.'
  if (h.tier === 2)
    return 'Built in Davis’s years under his company’s design rules, but by a private buyer or builder, not by Davis. Its history comes from the 1989 National Register forms, which draw on the City’s building permit ledgers.'
  return 'Only the county’s parcel record dates this house to the Davis years. Its builder, architect and first owner have not been checked in the 1925-1926 City permit ledgers, so it is not attributed to Davis or his company.'
}

export default async function HousePage(props: Props) {
  const h = await get(props)
  const hero = heroOf(h)
  const gone = isGone(h)
  const embed = !gone ? streetEmbedUrl(h) : null
  const near = h.neighbors.map((n) => ({ ...n, house: houseBySlug(n.slug)! }))
  const conflicts = h.conflicts.map((id) => conflictOf(id)!)
  const json = {
    '@context': 'https://schema.org',
    '@type': 'LandmarksOrHistoricalBuildings',
    name: h.tier === 3 ? `${TIER3_LABEL}, ${h.address}` : h.name,
    address: { '@type': 'PostalAddress', streetAddress: h.address, addressLocality: 'Tampa', addressRegion: 'FL' },
    geo: { '@type': 'GeoCoordinates', longitude: h.point[0], latitude: h.point[1] },
  }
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
            <TierBadge house={h} long />
            <h1>{h.address}</h1>
            {h.tier !== 3 && <p className="dossierName">{h.name}</p>}
            <p className="dossierAddresses">
              {h.address_historic !== h.address && <span>Historic address · {h.address_historic}</span>}
              {h.address_note && <span>Today · {h.address_note}</span>}
              <span>Davis Islands, Tampa</span>
            </p>
            <div className="dossierStatus">
              <StatusPill house={h} />
              {h.demolition && <span className="dossierDemolition">{demolitionText(h)}</span>}
            </div>
            <dl className="factStrip">
              <div>
                <dt>Year built</dt>
                <dd>{h.year_built}</dd>
                <small>{h.year_built_basis}</small>
              </div>
              <div>
                <dt>Original cost</dt>
                <dd>{costText(h)}</dd>
                <small>{h.cost.source ?? 'No examined source states it'}</small>
              </div>
              <div>
                <dt>Architect</dt>
                <dd>{architectText(h)}</dd>
              </div>
              <div>
                <dt>Builder</dt>
                <dd>{builderText(h)}</dd>
              </div>
              <div className="owners">
                <dt>First owners and occupants</dt>
                <dd>
                  {h.first_owners.length ? (
                    <ul>
                      {h.first_owners.map((o) => (
                        <li key={o}>{o}</li>
                      ))}
                    </ul>
                  ) : (
                    'Not yet researched'
                  )}
                </dd>
                <small>To 1935. Later owners are not published.</small>
              </div>
            </dl>
            <div className="actions">
              <Link className="primary" href={mapHref(h)}>
                <Compass size={20} />
                Fly to house on 3D map
              </Link>
              <Link className="textlink" href="/houses#collection">
                All documented houses
              </Link>
            </div>
          </div>
          <div className="dossierLead">
            {hero ? <HouseFigure item={hero} eager /> : <SpecPlate house={h} as="header" />}
          </div>
        </div>
        {h.tier === 3 && (
          <p className="unverifiedNote" role="note">
            <strong>{TIER3_LABEL}.</strong> This is not a documented D. P. Davis house. {tierReason(h)}
          </p>
        )}
      </header>

      {(h.media.length > 0 || embed) && (
        <section className="dossierSection" aria-labelledby="picturesTitle">
          <div className="housesIntro">
            <p className="eyebrow">Photographs, oldest first</p>
            <h2 id="picturesTitle">The house over time</h2>
          </div>
          <ol className="mediaStrip">
            {h.media.map((m) => (
              <li key={m.asset_id}>
                <figure className="houseFigure" data-depicts={m.depicts}>
                  <a className="houseImage" href={m.page_url} rel="noreferrer">
                    <Print src={m.image_url} alt={m.title} missing="Preview unavailable · See the source record" />
                    {m.depicts === 'street' && <span className="streetTag">Street scene</span>}
                  </a>
                  <figcaption>
                    <span className="mediaYear">{m.date_label}</span>
                    <span className="mediaTitle">{m.title}</span>
                    <MediaCredit item={m} compact />
                    {m.depicts === 'street' && (
                      <small className="streetNote">
                        Research ties this view of {m.address_shown} to the house; the house itself may not be identifiable in it.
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
                    <span className="mediaTitle">Google Street View near the parcel centre</span>
                    <small className="streetNote">
                      Opens at the nearest panorama and may not face the house. Not stored by this site.
                    </small>
                  </figcaption>
                </figure>
              </li>
            )}
          </ol>
        </section>
      )}

      <section className="dossierSection dossierBody" aria-labelledby="historyTitle">
        <div className="dossierColumn">
          <p className="eyebrow">History</p>
          <h2 id="historyTitle">What the record says</h2>
          <p className="dossierSummary">{h.summary}</p>
          <dl className="recordList">
            {h.style && (
              <div>
                <dt>Style</dt>
                <dd>{h.style}</dd>
              </div>
            )}
            <div>
              <dt>Evidence</dt>
              <dd>
                {tierLabel(h)}. {tierReason(h)}
              </dd>
            </div>
            <div>
              <dt>Position</dt>
              <dd>
                {h.coordinate_basis}, good to about {h.precision_m} m.
              </dd>
            </div>
          </dl>
          <SourceRefs ids={h.sources} />
          <LinkedVideos slug={h.slug} embed />
        </div>
        <div className="dossierColumn">
          <p className="eyebrow">Preservation</p>
          <h2>Protection and loss</h2>
          <dl className="recordList">
            <div>
              <dt>Today</dt>
              <dd>
                {statusText(h)}
                {h.demolition ? '. ' + demolitionText(h) + '.' : ', as of December 2026.'}
              </dd>
            </div>
            <div>
              <dt>National Register</dt>
              <dd>
                {h.nrhp
                  ? `Listed ${h.nrhp.listed_on ? dateText(h.nrhp.listed_on) : ''}${h.nrhp.nris_id ? ` (NRIS ${h.nrhp.nris_id})` : ''}. Listing records a building; it does not prevent its demolition.`
                  : 'Not listed.'}
              </dd>
            </div>
            <div>
              <dt>Local landmark</dt>
              <dd>
                {h.local_landmark
                  ? 'Yes.'
                  : 'No. Davis Islands has no local historic district, and no single-family house on the island is a City of Tampa landmark.'}
              </dd>
            </div>
          </dl>
          <SourceRefs ids={['src-9424']} label="Source" />
          {conflicts.map((c) => (
            <aside className="conflictNote" key={c.id} id={c.id}>
              <span className="conflictTag">Open question · {c.id}</span>
              <p>
                <strong>{c.title}.</strong> {c.what}
              </p>
              <p>{c.status}</p>
              <SourceRefs ids={c.sources} />
            </aside>
          ))}
        </div>
      </section>

      <section className="dossierSection walkNearby" aria-labelledby="nearbyTitle">
        <div className="housesIntro">
          <p className="eyebrow">Walk nearby</p>
          <h2 id="nearbyTitle">The three nearest documented houses</h2>
        </div>
        <ol className="nearbyList">
          {near.map(({ house: n, distance_m }) => {
            const picture = heroOf(n)
            return (
              <li key={n.slug} className={'tier' + n.tier + (isGone(n) ? ' gone' : '')}>
                <Link href={houseHref(n)}>
                  {picture ? (
                    <span className="nearbyPicture">
                      <Print src={picture.image_url} alt={picture.title} missing="Preview unavailable" />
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
        <p className="walkNote">Straight-line distance between parcel centres.</p>
      </section>

      <section className="dossierSection" aria-labelledby="sourcesTitle">
        <div className="housesIntro">
          <p className="eyebrow">Sources</p>
          <h2 id="sourcesTitle">Cited on this page</h2>
        </div>
        <SourceList ids={[...h.sources, 'src-9424', ...conflicts.flatMap((c) => c.sources)]} />
        {hero && (
          <p className="walkNote">
            Lead photograph: <MediaCredit item={hero} />
          </p>
        )}
      </section>
    </article>
  )
}
