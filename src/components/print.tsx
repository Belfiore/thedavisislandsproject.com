'use client'
import { useLibraryPicture } from './viewer/library-picture'
/**
 * What a stand-in for a picture is called: the picture's description, then the words the stand-in shows. A link or
 * button that wraps it takes its name from it, so the words on screen are in that name and can be spoken to voice
 * control (WCAG 2.5.3).
 */
const standInName = (alt: string, shown: string) =>
  [alt.trim().replace(/\.$/, ''), shown].filter(Boolean).join('. ')
/** A repository's own web preview. When it cannot load, the record beside it still links out. */
export function Print({
  src,
  alt,
  eager = false,
  missing = 'Preview unavailable · See the library record',
}: {
  src: string
  alt: string
  eager?: boolean
  /** What the reader is told when the preview cannot load. */
  missing?: string
}) {
  const picture = useLibraryPicture(src)
  return picture.failed ? (
    <span className="offlinePrint" role="img" aria-label={standInName(alt, missing)}>
      {missing}
    </span>
  ) : (
    <img
      key={picture.shown}
      // Eager images can fail before hydration, when no error handler is attached.
      ref={(node) => {
        if (node?.complete && node.naturalWidth === 0) picture.refuse()
      }}
      src={picture.shown}
      referrerPolicy="no-referrer"
      loading={eager ? 'eager' : 'lazy'}
      alt={alt}
      onError={picture.refuse}
    />
  )
}
