'use client'
import { useState } from 'react'
import { photograph } from '@/content/photographs'
export function ArchiveImage({ id, eager = false }: { id: number; eager?: boolean }) {
  const [failed, setFailed] = useState<number>()
  const item = photograph(id)
  return failed === id ? (
    <span className="offlinePrint" role="img" aria-label={item.title}>
      Preview unavailable · See the library record
    </span>
  ) : (
    <img
      key={id}
      // Eager images can fail before hydration, when no error handler is attached.
      ref={(node) => {
        if (node?.complete && node.naturalWidth === 0) setFailed(id)
      }}
      src={item.image}
      referrerPolicy="no-referrer"
      loading={eager ? 'eager' : 'lazy'}
      alt={item.title}
      onError={() => setFailed(id)}
    />
  )
}
