'use client'
import { useEffect, useRef, useState } from 'react'

/** The series-card photograph. If the repository does not answer, the caption and archive stay. */
export function CardPhoto({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false)
  const picture = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const img = picture.current
    if (img?.complete && img.naturalWidth === 0) setFailed(true)
  }, [src])
  if (failed) return <span className="seriesMissing">Photograph unavailable here. Open it at its archive.</span>
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={picture}
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      onLoad={(event) => {
        if (event.currentTarget.naturalWidth === 0) setFailed(true)
      }}
    />
  )
}
