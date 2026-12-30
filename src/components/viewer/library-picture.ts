'use client'
// A library picture is asked for at the size the page wants. When that enlargement is refused, the
// same item's own scan is tried before the picture is treated as missing.
import { useState } from 'react'
import { libraryScan } from './full-resolution'

export function useLibraryPicture(src: string) {
  const [seen, setSeen] = useState(src)
  const [shown, setShown] = useState(src)
  const [failed, setFailed] = useState(false)
  // A new address starts again. This must not run after a fallback, or the refused enlargement would be asked for again.
  if (src !== seen) {
    setSeen(src)
    setShown(src)
    setFailed(false)
  }
  const refuse = () => {
    const scan = libraryScan(shown)
    if (scan && shown !== scan) setShown(scan)
    else setFailed(true)
  }
  return { shown, failed, refuse, retried: shown !== src }
}
