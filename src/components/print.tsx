'use client'
import { useState } from 'react'
/** A repository's own web preview. When it cannot load, the record beside it still links out. */
export function Print({ src, alt, eager = false }: { src: string; alt: string; eager?: boolean }) {
  const [failed, setFailed] = useState<string>()
  return failed === src ? (
    <span className="offlinePrint" role="img" aria-label={alt}>
      Preview unavailable · See the library record
    </span>
  ) : (
    <img
      key={src}
      // Eager images can fail before hydration, when no error handler is attached.
      ref={(node) => {
        if (node?.complete && node.naturalWidth === 0) setFailed(src)
      }}
      src={src}
      referrerPolicy="no-referrer"
      loading={eager ? 'eager' : 'lazy'}
      alt={alt}
      onError={() => setFailed(src)}
    />
  )
}
