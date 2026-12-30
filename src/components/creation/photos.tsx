'use client'
// The series' photographs. Each one is whole on the page (never cropped) with its creator, date,
// repository and rights under it, and opens in the site's one photo viewer (components/viewer): the
// picture fitted whole, a click to zoom where clicked, the zoom following the mouse, Esc to zoom
// out and Esc again to close. Without scripts the picture links to its page at the repository.
import { createContext, useContext, useState, type ReactNode } from 'react'
import { ArrowUpRight, Maximize2 } from 'lucide-react'
import { Lightbox, ZoomImage } from '@/components/viewer/lightbox'
import { fullResolution } from '@/components/viewer/full-resolution'
import { useLibraryPicture } from '@/components/viewer/library-picture'
/** The credit fields a series photograph carries, whichever series it belongs to. */
export type SeriesPhoto = {
  id: string
  src: string
  alt: string
  title: string
  creator: string
  date: string
  dateNote: string
  repository: string
  identifier: string
  rightsLabel: string
  license: string | null
  page: string
}

type Viewer = { photos: SeriesPhoto[]; open: (id: string) => void }
const ViewerContext = createContext<Viewer | null>(null)

/** One chapter's photographs, in reading order, and the viewer that steps through them. */
export function SeriesViewer({ photos, title, children }: { photos: SeriesPhoto[]; title: string; children: ReactNode }) {
  const [index, setIndex] = useState<number | null>(null)
  const open = (id: string) => setIndex(Math.max(0, photos.findIndex((p) => p.id === id)))
  const item = index == null ? null : photos[index]
  const many = photos.length > 1
  return (
    <ViewerContext.Provider value={{ photos, open }}>
      {children}
      <Lightbox
        open={item != null}
        label={`Photographs in ${title}`}
        onClose={() => setIndex(null)}
        onStep={many ? (by) => setIndex((i) => ((i ?? 0) + by + photos.length) % photos.length) : undefined}
        className="photoViewer seriesViewer"
        count={many && index != null ? `${index + 1} of ${photos.length}` : 'One photograph'}
        caption={item && <Credit photo={item} full />}
      >
        {item && (
          <ZoomImage
            key={item.id}
            src={item.src}
            full={fullResolution(item.src)}
            alt={item.alt}
            fallback={
              <span className="pvMissing">
                Photograph unavailable here. Its credit and the link to the original are below.
              </span>
            }
          />
        )}
      </Lightbox>
    </ViewerContext.Provider>
  )
}

/** Creator, date, repository and rights: the same words under the picture and in the viewer. */
export function Credit({ photo, full = false }: { photo: SeriesPhoto; full?: boolean }) {
  return (
    <div className={full ? 'pvCaption seriesCredit inViewer' : 'seriesCredit'} data-asset={photo.id}>
      {full && <p className="pvDate">{photo.date}</p>}
      <p className={full ? 'pvText' : 'creditTitle'}>{photo.title}</p>
      <p className={full ? 'pvCredit' : 'creditLine'}>
        <span data-credit="creator">{photo.creator}</span>
        {!full && (
          <>
            {' · '}
            <span data-credit="date">{photo.date}</span>
          </>
        )}
        {' · '}
        <span data-credit="repository">
          {photo.repository}
          {photo.identifier && !photo.identifier.startsWith('File:') && ` (${photo.identifier})`}
        </span>
        {' · '}
        {photo.license ? (
          <a data-credit="license" href={photo.license} target="_blank" rel="license noreferrer">
            {photo.rightsLabel}
          </a>
        ) : (
          <span data-credit="license">{photo.rightsLabel}</span>
        )}
        {' · '}
        <a href={photo.page} target="_blank" rel="noreferrer">
          Original <ArrowUpRight size={12} aria-hidden />
        </a>
        <span className="assetKey"> {photo.id}</span>
      </p>
      {full && photo.dateNote && <p className="pvCredit">{photo.dateNote}</p>}
    </div>
  )
}

/** What a figure shows in place of a photograph that did not load. */
const missing = 'Photograph unavailable here. Open it at its archive.'

/** A photograph on the page, whole, with its credit. A click opens the viewer. */
export function SeriesFigure({ id, eager = false, size = 'wide' }: { id: string; eager?: boolean; size?: 'wide' | 'tile' }) {
  const viewer = useContext(ViewerContext)
  const photo = viewer?.photos.find((p) => p.id === id)
  const picture = useLibraryPicture(photo?.src ?? '')
  if (!photo) throw new Error('A series figure needs its photograph in the chapter viewer: ' + id)
  return (
    <figure className={'seriesFigure ' + size} data-asset={id}>
      <a
        className="seriesPicture"
        href={photo.page}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return
          e.preventDefault()
          viewer!.open(id)
        }}
        // The words that stand in for a picture that did not load are in the name too (WCAG 2.5.3).
        aria-label={'Open photograph: ' + photo.title + (picture.failed ? ' · ' + missing : '')}
      >
        {picture.failed ? (
          <span className="seriesMissing">{missing}</span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={picture.shown}
            src={picture.shown}
            alt={photo.alt}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            referrerPolicy="no-referrer"
            ref={(node) => {
              if (node?.complete && node.naturalWidth === 0) picture.refuse()
            }}
            onError={picture.refuse}
            onLoad={(event) => {
              if (event.currentTarget.naturalWidth === 0) picture.refuse()
            }}
          />
        )}
        <span className="seriesEnlarge" aria-hidden>
          <Maximize2 size={15} />
        </span>
      </a>
      <figcaption>
        <Credit photo={photo} />
      </figcaption>
    </figure>
  )
}
