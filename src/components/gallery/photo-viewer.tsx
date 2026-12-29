'use client'
// A place's or landmark's photographs in the site's one photo viewer (components/viewer): the whole
// picture, a click to zoom where clicked, the zoom following the mouse, a second click or Esc to
// zoom out, and Esc again to close. The caption keeps every credit and rights line under the picture.
// A set of three or more has a strip of thumbnails under the caption to jump to any one.
import { useEffect, useRef } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { Lightbox, ZoomImage } from '@/components/viewer/lightbox'
import { fullResolution } from '@/components/viewer/full-resolution'
import type { GalleryItem } from './types'
import { yearWord } from './year-word'

export default function PhotoViewer({
  title,
  items,
  index,
  onIndex,
  onClose,
}: {
  title: string
  items: GalleryItem[]
  index: number
  onIndex: (index: number) => void
  onClose: () => void
}) {
  const item = items[index]
  const many = items.length > 1
  const step = (by: number) => onIndex((index + by + items.length) % items.length)
  const strip = useRef<HTMLOListElement>(null)
  // The current thumbnail stays in view as the reader moves through the set.
  useEffect(() => {
    strip.current
      ?.querySelector('[aria-current="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [index])
  return (
    <Lightbox
      open
      label={`Photographs of ${title}`}
      onClose={onClose}
      onStep={many ? step : undefined}
      className="photoViewer"
      count={many ? `${index + 1} of ${items.length}` : 'One photograph'}
      caption={
        <>
          <div className="pvCaption" data-asset={item.id}>
            <p className="pvDate">
              {item.date}
              {item.note && <span> · {item.note}</span>}
            </p>
            <p className="pvText">{item.title}</p>
            <p className="pvCredit">
              {item.creator && !item.credit.includes(item.creator) && (
                <span>Photograph by {item.creator} · </span>
              )}
              <span>{item.credit}</span>
              {item.rights &&
                (item.rightsHref ? (
                  <>
                    {' · '}
                    <a href={item.rightsHref} target="_blank" rel="license noreferrer">
                      Licence: {item.rights}
                    </a>
                  </>
                ) : (
                  !item.credit.includes(item.rights) && <span>{' · ' + item.rights}</span>
                ))}
            </p>
            {(item.page || item.source) && (
              <p className="pvLinks">
                {item.page && <a href={item.page}>Its page in the project archive</a>}
                {item.source && (
                  <a href={item.source} target="_blank" rel="noreferrer">
                    {item.sourceLabel ?? 'See the original at the archive'}{' '}
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </a>
                )}
              </p>
            )}
            <span className="visuallyHidden" aria-live="polite" aria-atomic="true">
              {many ? `Photograph ${index + 1} of ${items.length}: ${item.title}` : item.title}
            </span>
          </div>
          {items.length > 2 && (
            <ol className="pvStrip" ref={strip} aria-label="All photographs">
              {items.map((p, i) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => onIndex(i)}
                    aria-current={i === index}
                    aria-label={`Photograph ${i + 1} of ${items.length}: ${p.title}, ${p.date}`}
                    data-strip={p.id}
                  >
                    <img
                      src={p.thumb ?? p.src}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      // A thumbnail that cannot load leaves its year on a plain tile.
                      onError={(e) => (e.currentTarget.style.visibility = 'hidden')}
                    />
                    {/* The year as the date writes it, a decade as a decade, so it is a whole word of the name above. */}
                    <span aria-hidden="true">{yearWord(p.date) ?? ''}</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </>
      }
    >
      <ZoomImage
        key={item.id}
        src={item.src}
        full={fullResolution(item.src)}
        alt={item.alt}
        fallback={
          <span className="pvMissing">
            Photograph unavailable here · the description and archive record are below
          </span>
        }
      />
    </Lightbox>
  )
}
