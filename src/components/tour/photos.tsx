'use client'
// A stop's photographs: a pair to compare, a strip to swipe, and the site's own viewer when one is
// tapped (components/gallery/photo-viewer).
import dynamic from 'next/dynamic'
import { useState } from 'react'
import { pictures, type Picture, type Shot } from '@/content/tour'
import type { GalleryItem } from '../gallery/types'

const loadViewer = () => import('../gallery/photo-viewer')
const PhotoViewer = dynamic(loadViewer)
/** Fetches the viewer's code while there is a signal, so that it opens without one. */
export const readyViewer = () => void loadViewer().catch(() => {})

export function creditOf(p: Picture) {
  // The archive's credit lines, without the rights code that some end with: the rights are printed beside them.
  const credit = p.credit.replace(/^Courtesy(?: of)?,? /, '').replace(/\s*\(NoC-US\)/, '').replace(/\.$/, '')
  return [p.creator && !credit.includes(p.creator) ? p.creator : '', credit].filter(Boolean).join(', ')
}

/** A photograph that keeps its room on the page, before it loads and if it never does. */
export function Photo({ shot, sizes, eager, className = '' }: { shot: Shot; sizes: string; eager?: boolean; className?: string }) {
  const p = pictures[shot.asset],
    [lost, setLost] = useState(false)
  return (
    <span className={'tourPhoto ' + className} style={{ aspectRatio: `${p.width} / ${p.height}` }}>
      {lost ? (
        <span className="photoLost">This photograph did not load. It shows: {shot.alt}.</span>
      ) : (
        <img
          src={p.src}
          srcSet={p.srcSet}
          sizes={p.srcSet && sizes}
          width={p.width}
          height={p.height}
          alt={shot.alt}
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : undefined}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setLost(true)}
        />
      )}
    </span>
  )
}

/** Fetches a picture ahead of the screen that shows it. */
export function fetchAhead(shot: Shot, sizes: string) {
  const p = pictures[shot.asset],
    img = new Image()
  img.referrerPolicy = 'no-referrer'
  img.sizes = sizes
  if (p.srcSet) img.srcset = p.srcSet
  img.src = p.src
}

export function useViewer(title: string, shots: readonly Shot[]) {
  const [index, setIndex] = useState<number | null>(null)
  const items: GalleryItem[] = shots.map((s) => {
    const p = pictures[s.asset]
    return {
      id: p.id,
      ...(p.whole ?? { src: p.src, srcSet: p.srcSet }),
      thumb: p.thumb,
      alt: s.alt,
      date: p.date,
      year: p.year ?? 0,
      title: s.caption,
      note: s.note,
      creator: p.creator || undefined,
      credit: p.credit,
      rights: p.rights || undefined,
      rightsHref: p.rightsHref || undefined,
      source: p.source || undefined,
    }
  })
  const viewer = index !== null && <PhotoViewer title={title} items={items} index={index} onIndex={setIndex} onClose={() => setIndex(null)} />
  return { viewer, open: (asset: string) => setIndex(Math.max(0, shots.findIndex((s) => s.asset === asset))) }
}

function Caption({ shot, label }: { shot: Shot; label?: string }) {
  const p = pictures[shot.asset]
  return (
    <figcaption>
      <p>
        <b>{label ?? p.date}</b> {shot.caption}
      </p>
      {shot.note && <p className="photoNote">{shot.note}</p>}
      <p className="photoCredit">
        {label ? p.date + '. ' : ''}
        {p.source ? (
          <a href={p.source} target="_blank" rel="noreferrer">
            {creditOf(p)}
          </a>
        ) : (
          creditOf(p)
        )}
        {p.rights && p.rights !== 'Public domain' ? (
          <>
            {', '}
            {p.rightsHref ? (
              <a href={p.rightsHref} target="_blank" rel="license noreferrer">
                {p.rights}
              </a>
            ) : (
              p.rights
            )}
          </>
        ) : null}
      </p>
    </figcaption>
  )
}

export function Figure({ shot, onOpen, sizes, label, className = '' }: { shot: Shot; onOpen: (asset: string) => void; sizes: string; label?: string; className?: string }) {
  return (
    <figure className={'tourFigure ' + className}>
      <button type="button" className="photoOpen" onClick={() => onOpen(shot.asset)} aria-label={'Enlarge the photograph: ' + shot.alt}>
        <Photo shot={shot} sizes={sizes} />
      </button>
      <Caption shot={shot} label={label} />
    </figure>
  )
}

export function Strip({ shots, onOpen, label }: { shots: readonly Shot[]; onOpen: (asset: string) => void; label: string }) {
  return (
    <ul className="tourStrip" aria-label={label}>
      {shots.map((s) => {
        const p = pictures[s.asset]
        return (
          // Every picture stands the same height, as wide as it is.
          <li key={s.asset} style={{ '--shape': (p.width / p.height).toFixed(4) } as React.CSSProperties}>
            <Figure shot={s} onOpen={onOpen} sizes="(max-width: 740px) 86vw, 420px" />
          </li>
        )
      })}
    </ul>
  )
}
