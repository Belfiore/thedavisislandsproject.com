// Shared pieces of the D. P. Davis houses pages and map layer. Plain components, so the server pages
// and the client map can both use them.
import Link from 'next/link'
import { Print } from '@/components/print'
import { ViewSources } from '@/components/reveal'
import {
  type House,
  type HouseMedia,
  type Source,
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

/** Whose house it is, as a badge. Only Tier 1 says "D. P. Davis house". */
export function TierBadge({ house }: { house: House }) {
  return (
    <span className={'tierBadge ' + tierClass(house)} data-tier={house.tier}>
      {tierBadge(house)}
    </span>
  )
}

export function StatusPill({ house }: { house: House }) {
  return (
    <span className={'statusPill ' + (isGone(house) ? 'gone' : 'standing')}>
      <i aria-hidden="true" />
      {statusText(house)}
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
        <Print src={item.image_url} alt={item.title} eager={eager} missing="Photograph unavailable here" />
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
 * The house's year, address and what is known of its design as a title block, for a house with no
 * photograph. Never a grey box, and never a row that says a fact is missing.
 */
export function SpecPlate({ house, as = 'div' }: { house: House; as?: 'div' | 'header' }) {
  const Tag = as
  const facts = [
    ['Architect', house.architect],
    ['Cost', costText(house)],
    ['Style', house.style],
  ].filter(([, value]) => value)
  return (
    <Tag className={'specPlate ' + tierClass(house) + (isGone(house) ? ' gone' : '')}>
      <span className="specYear">{house.year_built}</span>
      <span className="specAddress">{house.address}</span>
      {facts.length > 0 && (
        <dl>
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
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
            <Print src={hero.image_url} alt={hero.title} missing="Photograph unavailable here" />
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
            {house.architect && <span>{house.architect}</span>}
            {costText(house) && <span>{costText(house)}</span>}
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

/** The records behind a section, folded under View sources. */
export function HouseSources({
  ids,
  id,
  children,
}: {
  ids: string[]
  id?: string
  children?: React.ReactNode
}) {
  return (
    <ViewSources
      id={id}
      items={[...new Set(ids)].sort().flatMap((key) => {
        const s = sourceOf(key)
        return s ? [{ id: s.id, title: sourceTitle(s), href: s.href, detail: sourceDetail(s) }] : []
      })}
    >
      {children}
    </ViewSources>
  )
}
/** A source by the name a reader would know it by. */
const plainTitles: Record<string, string> = {
  'src-0011': 'Mediterranean Revival Style Buildings of Davis Islands, National Register form',
  'src-0095': 'Hillsborough County parcel records, 2026',
  'src-1213': 'Hillsborough County permit records',
  'src-9420': 'Report on the Historic Preservation Commission meeting of July 15, 2025',
  'src-9421': 'City of Tampa building outlines and addresses',
  'src-9423': 'Photographs of the houses, 2007',
  'src-9424': 'City of Tampa list of historic designations',
}
function sourceTitle(s: Source) {
  const form = s.title.match(/^(House at .+) \(National Register/)
  return plainTitles[s.id] ?? (form ? form[1] + ', National Register form' : s.title)
}
const sourceDetail = (s: Source) => [s.repository, s.date.slice(0, 4)].filter(Boolean).join(', ') || undefined
