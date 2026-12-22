'use client'
// The island timeline's photographs in the browser: one shared photo viewer for the page, the quiet
// panel when a photograph does not load, and the one gentle entrance as a photograph comes into view.
//
// Each photograph on the page is a link to its full-size file (data-photo-open), so it works without
// scripts. With scripts a plain click opens the site's photo viewer instead (components/viewer:
// whole picture, click to zoom, Esc to zoom out and close); a click with a modifier key still follows
// the link. The page passes the pictures and their captions, already written on the server.
import { useEffect, useState, type ReactNode } from 'react'
import { Lightbox, ZoomImage } from '@/components/viewer/lightbox'
import { reducedMotion } from './behaviour'

export type ViewerPhoto = {
  /** The card's slug or the row's id, as in the link's data-photo-open. */
  key: string
  src: string
  /** A larger file, fetched only when the reader zooms in. */
  full: string | null
  alt: string
  /** The viewer's name: the card or row title. */
  label: string
  caption: ReactNode
}

/** Marks a photograph that did not load, so its figure shows the quiet panel in its place. */
function failed(img: HTMLImageElement) {
  img.closest('[data-photo-fig], [data-thumb]')?.setAttribute('data-failed', '')
}

export function TimelineViewer({ photos }: { photos: ViewerPhoto[] }) {
  const [key, setKey] = useState<string | null>(null)
  const item = photos.find((p) => p.key === key) ?? null

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
        return
      const link = (e.target as Element | null)?.closest?.('a[data-photo-open]')
      const k = link?.getAttribute('data-photo-open')
      if (!k || !photos.some((p) => p.key === k)) return
      e.preventDefault()
      setKey(k)
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [photos])

  // A photograph that failed before this script ran, and any that fails later.
  useEffect(() => {
    const root = document.querySelector('[data-timeline]')
    if (!root) return
    for (const img of root.querySelectorAll<HTMLImageElement>(
      '[data-photo-fig] img, [data-thumb] img',
    ))
      if (img.complete && img.naturalWidth === 0 && img.currentSrc) failed(img)
    const onError = (e: Event) => {
      if (e.target instanceof HTMLImageElement) failed(e.target)
    }
    root.addEventListener('error', onError, true)
    return () => root.removeEventListener('error', onError, true)
  }, [])

  // One fade and an 8 px rise, 300 ms, the first time a card's photograph comes into view once it
  // has loaded. Only for photographs still below the window when the page starts, never with reduced
  // motion, and never hiding a photograph that is already in view.
  useEffect(() => {
    if (reducedMotion() || !('IntersectionObserver' in window)) return
    const waiting = [...document.querySelectorAll<HTMLElement>('[data-photo-fig]')].filter(
      (f) => f.getBoundingClientRect().top > innerHeight,
    )
    for (const f of waiting) f.setAttribute('data-enter', 'wait')
    const show = (f: Element) => f.setAttribute('data-enter', 'in')
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          io.unobserve(entry.target)
          const img = entry.target.querySelector('img')
          if (!img || img.complete) show(entry.target)
          else {
            img.addEventListener('load', () => show(entry.target), { once: true })
            img.addEventListener('error', () => show(entry.target), { once: true })
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    )
    for (const f of waiting) io.observe(f)
    return () => {
      io.disconnect()
      for (const f of waiting)
        if (f.getAttribute('data-enter') === 'wait') f.removeAttribute('data-enter')
    }
  }, [])

  return (
    <Lightbox
      open={item != null}
      label={item?.label}
      onClose={() => setKey(null)}
      className="photoViewer tmViewer"
      caption={item?.caption}
    >
      {item && (
        <ZoomImage
          key={item.key}
          src={item.src}
          full={item.full}
          alt={item.alt}
          fallback={<span className="pvMissing">This photograph did not load.</span>}
        />
      )}
    </Lightbox>
  )
}
