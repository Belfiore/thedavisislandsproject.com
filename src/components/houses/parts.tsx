// Shared pieces of the D. P. Davis houses pages and map layer. Plain components, so the server pages
// and the client map can both use them.
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { Print } from '@/components/print'
import {
  type House,
  type HouseMedia,
  architectText,
  costText,
  heroOf,
  houseHref,
  isGone,
  sourceOf,
  statusText,
  tierBadge,
  tierClass,
} from '@/content/houses'
import './parts.css'

/** The evidence tier, as a badge. Only Tier 1 says "D. P. Davis house". */
export function TierBadge({ house, long = false }: { house: House; long?: boolean }) {
  return (
    <span className={'tierBadge ' + tierClass(house)} data-tier={house.tier}>
      {long && house.tier !== 3 ? house.tier_label : tierBadge(house)}
    </span>
  )
}

export function StatusPill({ house, detail = false }: { house: House; detail?: boolean }) {
  const gone = isGone(house)
  return (
    <span className={'statusPill ' + (gone ? 'gone' : 'standing') + (house.status === 'demolished_unconfirmed' ? ' unsure' : '')}>
      <i aria-hidden="true" />
      {statusText(house)}
      {detail && house.demolition?.permit && <small> · permit {house.demolition.permit}</small>}
    </span>
  )
}

/** The credit line every picture carries: creator, repository and licence, linked to its record. */
export function MediaCredit({ item, compact = false }: { item: HouseMedia; compact?: boolean }) {
  return (
    <span className="mediaCreditLine">
      {!compact && <span className="mediaDate">{item.date_label}</span>}
      <a href={item.page_url} rel="noreferrer">
        {item.licence ? `${item.creator} · ${item.repository}` : item.creator}
      </a>
      {item.licence ? (
        <>
          {' · '}
          <a href={item.licence.href} rel="license noreferrer">
            {item.licence.name}
          </a>
        </>
      ) : (
        ' · Courtesy, Tampa-Hillsborough County Public Library System'
      )}
    </span>
  )
}

/** A picture from its repository, never a copy. A street scene says it is one. */
export function HouseFigure({
  item,
  eager = false,
  caption = true,
  className = '',
}: {
  item: HouseMedia
  eager?: boolean
  caption?: boolean
  className?: string
}) {
  return (
    <figure className={'houseFigure ' + className} data-asset={item.asset_id} data-depicts={item.depicts}>
      <div className="houseImage">
        <Print src={item.image_url} alt={item.title} eager={eager} missing="Preview unavailable · See the source record" />
        {item.depicts === 'street' && <span className="streetTag">Street scene</span>}
      </div>
      {caption && (
        <figcaption>
          <span className="mediaTitle">{item.title}</span>
          <MediaCredit item={item} />
        </figcaption>
      )}
    </figure>
  )
}

/**
 * The architectural record as a title block, for a house with no photograph. Never a grey box.
 */
export function SpecPlate({ house, as = 'div' }: { house: House; as?: 'div' | 'header' }) {
  const Tag = as
  return (
    <Tag className={'specPlate ' + tierClass(house) + (isGone(house) ? ' gone' : '')} aria-label={'Architectural record of ' + house.address}>
      <span className="specYear">{house.year_built}</span>
      <span className="specAddress">{house.address}</span>
      <dl>
        <div>
          <dt>Architect</dt>
          <dd>{architectText(house)}</dd>
        </div>
        <div>
          <dt>Cost</dt>
          <dd>{costText(house)}</dd>
        </div>
        <div>
          <dt>Style</dt>
          <dd>{house.style ?? 'Not yet surveyed'}</dd>
        </div>
      </dl>
      <span className="specNote">No archival photograph in the record</span>
    </Tag>
  )
}

/**
 * A house in the collection. Two layouts: led by its photograph, or by its architectural record.
 */
export function HouseCard({ house }: { house: House }) {
  const hero = heroOf(house)
  return (
    <article className={'houseCard ' + tierClass(house) + (isGone(house) ? ' gone' : '') + (hero ? ' photoCard' : ' specCard')} data-house={house.slug}>
      <Link href={houseHref(house)} className="houseCardLink">
        {hero ? (
          <div className="houseCardPicture">
            <Print src={hero.image_url} alt={hero.title} missing="Preview unavailable · See the source record" />
            {hero.depicts === 'street' && <span className="streetTag">Street scene</span>}
            {isGone(house) && <span className="lossRibbon">{statusText(house)}</span>}
          </div>
        ) : (
          <SpecPlate house={house} />
        )}
        <div className="houseCardText">
          <TierBadge house={house} />
          <h3>{house.address}</h3>
          <p className="houseCardName">{house.name}</p>
          <p className="houseCardFacts">
            <span>{house.year_built}</span>
            <span>{architectText(house)}</span>
            <span>{costText(house)}</span>
          </p>
        </div>
      </Link>
      {hero && (
        <p className="houseCardCredit">
          {hero.date_label} · <MediaCredit item={hero} compact />
        </p>
      )}
    </article>
  )
}

/** Source ids as short links to the sources list at the foot of the page. */
export function SourceRefs({ ids, label = 'Sources' }: { ids: string[]; label?: string }) {
  const unique = [...new Set(ids)]
  if (!unique.length) return null
  return (
    <p className="houseCite">
      <span>{label}</span>
      {unique.map((id) => (
        <a key={id} href={'#' + id}>
          {shortTitle(id)}
        </a>
      ))}
    </p>
  )
}
/** "House at 116 West Davis Boulevard (National Register …)" reads "NRHP form, 116 W Davis Blvd". */
export function shortTitle(id: string) {
  const s = sourceOf(id)
  if (!s) return id
  const form = s.title.match(/^House at (.+) \(National Register/)
  if (form)
    return (
      'NRHP form, ' +
      form[1]
        .replace('West ', 'W ')
        .replace(/Avenue$/, 'Ave')
        .replace(/Boulevard$/, 'Blvd')
        .replace(/Street$/, 'St')
        .replace(/Drive$/, 'Dr')
        .replace(/Circle$/, 'Cir')
    )
  const known: Record<string, string> = {
    'src-0011': 'NRHP Multiple Property form (1989)',
    'src-0095': 'County parcel record, 2026',
    'src-1213': 'County permit history',
    'src-9420': 'Preservation Commission report, 2025',
    'src-9421': 'City of Tampa building outlines',
    'src-9422': 'Burgert Brothers collection',
    'src-9423': 'Wikimedia Commons photographs',
    'src-9424': 'City of Tampa designations, 2024',
  }
  return known[id] ?? s.title
}

/** The full source list, each entry an anchor the short links point at. */
export function SourceList({ ids }: { ids: string[] }) {
  return (
    <ol className="houseSources">
      {[...new Set(ids)].sort().map((id) => {
        const s = sourceOf(id)
        if (!s) return null
        return (
          <li key={id} id={id}>
            <span className="sourceId">{id}</span>
            {s.href ? (
              <a href={s.href} rel="noreferrer">
                {s.title}
                <ArrowUpRight size={14} />
              </a>
            ) : (
              s.title
            )}
            <small>
              {[s.creator, s.repository, s.date, s.identifier].filter(Boolean).join(' · ')}
            </small>
          </li>
        )
      })}
    </ol>
  )
}
