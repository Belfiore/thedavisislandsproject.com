'use client'
// A library picture is asked for at the size the page wants. When that enlargement is refused, the
// same item's own scan is tried before the picture is treated as missing.
import { useEffect, useState } from 'react'
import { libraryScan } from './full-resolution'

export function useLibraryPicture(src: string) {
  const [shown, setShown] = useState(src)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    setShown(src)
    setFailed(false)
  }, [src])
  const refuse = () => {
    const scan = libraryScan(shown)
    if (scan && shown !== scan) setShown(scan)
    else setFailed(true)
  }
  return { shown, failed, refuse, retried: shown !== src }
}
