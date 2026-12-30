'use client'
// A stop's photographs: a pair to compare, a strip to swipe, and the site's own viewer when one is
// tapped (components/gallery/photo-viewer).
import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'
import { pictures, type Closeup, type Picture, type Shot } from '@/content/tour'
import type { GalleryItem } from '../gallery/types'
import { useLibraryPicture } from '../viewer/library-picture'

const loadViewer = () => import('../gallery/photo-viewer')
const PhotoViewer = dynamic(loadViewer)
/** Fetches the viewer's code while there is a signal, so that it opens without one. */
export const readyViewer = () => void loadViewer().catch(() => {})

export const creditOf = (p: Picture) => [p.creator && !p.credit.includes(p.creator) ? p.creator : '', p.credit].filter(Boolean).join(', ')

/** A photograph that keeps its room on the page, before it loads and if it never does. `plain` where the words beside it say what it is. */
export function Photo({ shot, part, sizes, eager, plain, className = '' }: { shot: Shot; part?: Closeup | null; sizes: string; eager?: boolean; plain?: boolean; className?: string }) {
  const p: Closeup & { srcSet?: string } = part ?? pictures[shot.asset]
  const picture = useLibraryPicture(p.src)
  return (
    <span className={'tourPhoto ' + className} style={{ aspectRatio: `${p.width} / ${p.height}` }}>
      {picture.failed ? (
        <span className="photoLost">{plain ? '' : `This photograph did not load. It shows: ${shot.alt}.`}</span>
      ) : (
        <img
          key={picture.shown}
          src={picture.shown}
          srcSet={picture.retried ? undefined : p.srcSet}
          sizes={p.srcSet && !picture.retried ? sizes : undefined}
          width={p.width}
          height={p.height}
          alt={plain ? '' : shot.alt}
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : undefined}
          decoding="async"
          referrerPolicy="no-referrer"
          ref={(node) => {
            if (node?.complete && node.naturalWidth === 0) picture.refuse()
          }}
          onError={picture.refuse}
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
  const [index, setIndex] = useState<number | null>(null),
    [stuck, setStuck] = useState(false),
    opener = useRef<HTMLElement | null>(null)
  // Once the viewer is gone, and not before: while it is open nothing else on the page can take the focus.
  useEffect(() => {
    if (index !== null) return
    opener.current?.focus({ preventScroll: true })
    opener.current = null
  }, [index])
  useEffect(() => {
    if (!stuck) return
    const wait = window.setTimeout(() => setStuck(false), 5000)
    return () => window.clearTimeout(wait)
  }, [stuck])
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
  const viewer = (
    <>
      {index !== null && (
        <PhotoViewer
          title={title}
          items={items}
          index={index}
          onIndex={setIndex}
          onClose={() => setIndex(null)}
        />
      )}
      {stuck && (
        <p className="photoStuck" role="alert">
          The larger photograph needs a signal.
        </p>
      )}
    </>
  )
  const open = (asset: string) => {
    opener.current = document.activeElement as HTMLElement | null
    // Drawn only once its code is here: with no signal the page stays as it is.
    loadViewer().then(
      () => setIndex(Math.max(0, shots.findIndex((s) => s.asset === asset))),
      () => setStuck(true),
    )
  }
  return { viewer, open }
}

function Caption({ shot, label, note }: { shot: Shot; label?: string; note?: boolean }) {
  const p = pictures[shot.asset]
  return (
    <figcaption>
      <p>
        <b>{label ?? p.date}</b> {shot.caption}
      </p>
      {shot.note &&
        (note ? (
          <p className="photoNote">{shot.note}</p>
        ) : (
          <details className="photoNote">
            <summary>A note on this picture</summary>
            {shot.note}
          </details>
        ))}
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

export function Figure({ shot, onOpen, sizes, label, note = true, className = '' }: { shot: Shot; onOpen: (asset: string) => void; sizes: string; label?: string; note?: boolean; className?: string }) {
  return (
    <figure className={'tourFigure ' + className}>
      <button type="button" className="photoOpen" onClick={() => onOpen(shot.asset)} aria-label={'Enlarge the photograph: ' + shot.alt}>
        <Photo shot={shot} sizes={sizes} />
      </button>
      <Caption shot={shot} label={label} note={note} />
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
            {/* A long note folds, or it would leave a gap under all the others. */}
            <Figure shot={s} onOpen={onOpen} note={false} sizes="(max-width: 740px) 86vw, 420px" />
          </li>
        )
      })}
    </ul>
  )
}
