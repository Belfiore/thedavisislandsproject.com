'use client'
// The photograph on one of the homepage's era tiles (home-timeline.tsx). It waits until its tile is
// near the window, so the five tiles never compete with the homepage's own first picture while the
// page loads. A photograph that does not load leaves a note on its mat, which keeps its shape; the
// tile's name, link and credit stay. Without scripts the plain picture in <noscript> loads instead.
import { useEffect, useRef, useState } from 'react'

type Props = { src: string; width: number; height: number; alt: string }

export function TilePhoto({ src, width, height, alt }: Props) {
  const mat = useRef<HTMLDivElement>(null)
  const picture = useRef<HTMLImageElement>(null)
  const [near, setNear] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const el = mat.current
    if (!el || near) return
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        io.disconnect()
        setNear(true)
      },
      { rootMargin: '300px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [near])

  // A failure that came before React was listening.
  useEffect(() => {
    const img = picture.current
    if (near && img?.complete && img.naturalWidth === 0) setFailed(true)
  }, [near])

  const image = {
    src,
    width,
    height,
    alt,
    decoding: 'async' as const,
    referrerPolicy: 'no-referrer' as const,
  }
  // Until the picture is in place the mat stands for it, so a screen reader reading ahead of the
  // window still hears what the photograph shows (and, without scripts, hears it once).
  const standIn = near || failed ? {} : { role: 'img', 'aria-label': alt }
  return (
    <div className="homeTimelineMat" ref={mat} {...standIn}>
      {failed ? (
        <span className="homeTimelineMissing">Photograph unavailable here.</span>
      ) : near ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={picture}
          {...image}
          onError={() => setFailed(true)}
          onLoad={(e) => {
            if (e.currentTarget.naturalWidth === 0) setFailed(true)
          }}
        />
      ) : (
        <noscript>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img {...image} loading="lazy" />
        </noscript>
      )}
    </div>
  )
}
