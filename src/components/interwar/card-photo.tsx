'use client'
import { useLibraryPicture } from '@/components/viewer/library-picture'

/** The series-card photograph. If the repository does not answer, the caption and archive stay. */
export function CardPhoto({ src, alt }: { src: string; alt: string }) {
  const picture = useLibraryPicture(src)
  if (picture.failed) return <span className="seriesMissing">Photograph unavailable here. Open it at its archive.</span>
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={picture.shown}
      src={picture.shown}
      alt={alt}
      loading="lazy"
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
  )
}
