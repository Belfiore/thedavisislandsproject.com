'use client'
import { useState } from 'react'

/** The series-card photograph. If the repository does not answer, the caption and archive stay. */
export function CardPhoto({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <span className="seriesMissing">Photograph unavailable here. Open it at its archive.</span>
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  )
}
