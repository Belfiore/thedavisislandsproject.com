'use client'
import './landmarks.css'
// Only the types of the catalog: this file is drawn on the home page, and what it imports from the
// catalog would bring the landmark index to the browser with it (landmark-status.ts).
import type { CatalogLandmark } from '@/content/landmark-catalog'
import { isLost, statusLabel, type LandmarkStatus } from '@/content/landmark-status'
import { sourceSet } from '../viewer/source-set'
import { useLibraryPicture } from '../viewer/library-picture'

/** "Standing", "Transformed" or "Lost · Demolished 1967", in its own colour. */
export function StatusPill({ landmark, small = false }: { landmark: Pick<CatalogLandmark, 'status' | 'year_demolished'>; small?: boolean }) {
  return (
    <span className={'lmStatus ' + landmark.status + (small ? ' small' : '')}>
      <i aria-hidden="true" />
      {statusLabel(landmark)}
    </span>
  )
}
export function EraBadge({ era }: { era: string }) {
  return <span className="lmEra">{era}</span>
}
/** A dot in a landmark's status colour, for nearby lists. */
export const StatusDot = ({ status }: { status: LandmarkStatus }) => <i className={'lmDot ' + status} aria-hidden="true" />

/**
 * A typographic plate in place of a photograph: the landmark's name, years and address. Shown when
 * a landmark has no verified photograph, and when its photograph cannot load in this browser.
 */
export function Plate({
  landmark,
  note,
  compact = false,
  caption,
}: {
  landmark: Pick<CatalogLandmark, 'name' | 'era_label' | 'address' | 'status'>
  note?: string
  /** Beside a printed title and years: only the note, as the site's other cards do. */
  compact?: boolean
  /** In place of the name and address: what the missing photograph shows, and when. */
  caption?: { text: string; date: string }
}) {
  return (
    <span
      className={'lmPlate ' + landmark.status + (compact ? ' compact' : '') + (caption ? ' captioned' : '')}
      role="img"
      aria-label={[caption ? caption.text : landmark.name, note].filter(Boolean).join('. ')}
    >
      {!compact && <small>{caption ? caption.date : landmark.era_label}</small>}
      {!compact && !caption && <b>{landmark.name}</b>}
      {!compact && !caption && <em>{landmark.address.replace(/, Tampa, FL \d{5}$/, '')}</em>}
      {caption && <em>{caption.text}</em>}
      {note && <span>{note}</span>}
    </span>
  )
}

/**
 * A photograph from its repository's own address, lazily and without a referrer. When it cannot
 * load, the plate stands in, and the credit and record link beside it still work.
 */
export function Photo({
  src,
  srcSet,
  sizes,
  alt,
  landmark,
  eager = false,
  compact = false,
  caption,
}: {
  src: string
  srcSet?: string
  sizes?: string
  alt: string
  landmark: Pick<CatalogLandmark, 'name' | 'era_label' | 'address' | 'status'>
  eager?: boolean
  /** Beside a printed title, the stand-in plate gives only a note. */
  compact?: boolean
  /** The stand-in plate names what the photograph shows instead of the landmark. */
  caption?: { text: string; date: string }
}) {
  const picture = useLibraryPicture(src)
  if (picture.failed) return <Plate landmark={landmark} compact={compact} caption={caption} note="Photograph unavailable here" />
  return (
    <img
      key={picture.shown}
      // An image that failed before hydration has no handler attached: catch it here.
      ref={(node) => {
        if (node?.complete && node.naturalWidth === 0 && node.currentSrc) picture.refuse()
      }}
      src={picture.shown}
      srcSet={picture.retried ? undefined : srcSet}
      sizes={sizes}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={picture.refuse}
    />
  )
}
/** A srcset for a picture that has a smaller rendition of the same item. */
export const setOf = (p: { thumb_url: string; image_url: string }) => sourceSet(p.thumb_url, p.image_url)
export const lostWords = (l: CatalogLandmark) => (isLost(l) ? 'Lost landmark' : '')
