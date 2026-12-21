'use client'
// A record's pictures, the same way in every drawer:
//
// - Reviewed photographs the site may show lead: one large, a strip of previews, "View all", and
//   the site's one full-window viewer (zoom, arrows, swipe, Esc). Historical photographs come
//   before modern ones and before Street View; a record's own come before those of related records.
// - Photographs the site may not reproduce (link only) are cards that say where the original can be
//   seen and whose it is. Nothing is copied, fetched or shown from them.
// - Modern views (Street View) are offered after the historical photographs, never instead of them.
// - A record with none of these draws nothing: no empty frame, no placeholder.
import { useState, type ReactNode } from 'react'
import { ArrowUpRight, ImageOff } from 'lucide-react'
import { PhotoCollection } from '@/components/gallery/collection'
import type { GalleryItem } from '@/components/gallery/types'
import { useRecordView } from './drawer'

/** A photograph held by an archive whose terms do not allow the site to show it. */
export type ExternalPhoto = {
  /** The research asset or index entry id, kept on the card as `data-external`. */
  id: string
  title: string
  date?: string
  /** Who holds it and decides its use: "Old Tampa Photos". */
  holder: string
  /** Where the original can be seen. */
  url: string
  /** What research says about it. */
  note?: string
  /** The holder's terms, in short. */
  rights?: string
  /** The same view in an open archive, linked (research's cross-references). */
  also?: { title: string; url: string; credit: string }[]
}

export function ExternalPhotos({
  items,
  heading,
  limit = 2,
}: {
  items: ExternalPhoto[]
  heading?: string
  limit?: number
}) {
  const [all, setAll] = useState(false)
  if (!items.length) return null
  const shown = all || items.length <= limit + 1 ? items : items.slice(0, limit)
  const holders = [...new Set(items.map((i) => i.holder))]
  return (
    <section
      className="rdExternal"
      aria-label={heading ?? 'Photographs held elsewhere'}
      data-external-count={items.length}
    >
      <p className="rdExternalLead">
        <ImageOff size={16} aria-hidden="true" />
        <span>
          {heading ??
            (items.length === 1
              ? 'A photograph held elsewhere'
              : `${items.length} photographs held elsewhere`)}
          <small>
            {holders.join(' and ')} {holders.length === 1 ? 'does' : 'do'} not permit copies, so{' '}
            {items.length === 1 ? 'it is' : 'they are'} not shown here. Each opens at the original.
          </small>
        </span>
      </p>
      <ul>
        {shown.map((i) => (
          <li key={i.id} data-external={i.id}>
            <a href={i.url} target="_blank" rel="noreferrer">
              <span className="rdExternalTitle">{i.title}</span>
              <span className="rdExternalMeta">
                {[i.date, i.holder].filter(Boolean).join(' · ')}
                <span className="rdExternalGo">
                  View at {i.holder} <ArrowUpRight size={13} aria-hidden="true" />
                </span>
              </span>
              <span className="visuallyHidden"> (opens in a new tab)</span>
            </a>
            {i.note && <p>{i.note}</p>}
            {i.also?.map((a) => (
              <p key={a.url} className="rdExternalAlso">
                Also in an open archive:{' '}
                <a href={a.url} target="_blank" rel="noreferrer" title={a.credit}>
                  {a.title} <ArrowUpRight size={12} aria-hidden="true" />
                </a>
              </p>
            ))}
          </li>
        ))}
      </ul>
      {shown.length < items.length && (
        <button
          type="button"
          className="rdTextButton"
          onClick={() => setAll(true)}
          aria-expanded={false}
        >
          Show {items.length - shown.length} more
        </button>
      )}
    </section>
  )
}

/** Link-only photographs after the overview, for a record that has photographs of its own above. */
export function Elsewhere({
  photos,
  external,
}: {
  /** How many photographs the record shows above. */
  photos: number
  external: ExternalPhoto[]
}) {
  const { full } = useRecordView()
  if (!photos || !external.length) return null
  return (
    <div className="rdElsewhere">
      <ExternalPhotos items={external} limit={full ? 8 : 2} />
    </div>
  )
}

/**
 * The media module at the top of a record. `items` are shown here, oldest first as research ordered
 * them, with `featured` leading, then `modern` (a Street View button). `external` cards stand here only
 * when the record has no photograph of its own; otherwise `Elsewhere` places them after the overview.
 */
export function RecordMedia({
  title,
  items,
  featured = 0,
  note,
  external = [],
  modern,
}: {
  title: string
  items: GalleryItem[]
  featured?: number
  note?: string
  external?: ExternalPhoto[]
  modern?: ReactNode
}) {
  const { full } = useRecordView()
  if (!items.length && !external.length && !modern) return null
  return (
    <div className="rdMedia" data-media-count={items.length}>
      {items.length > 0 && (
        <PhotoCollection
          key={title + ':' + featured}
          title={title}
          items={items}
          featured={featured}
          note={note}
          previews={full ? 5 : 3}
          large={full}
        />
      )}
      {modern && <div className="rdModern">{modern}</div>}
      {/* With photographs of its own, the record's link-only cards follow its overview (Elsewhere). */}
      {!items.length && <ExternalPhotos items={external} limit={full ? 8 : 2} />}
    </div>
  )
}
