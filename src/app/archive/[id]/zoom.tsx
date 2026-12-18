'use client'
import { useState } from 'react'
import { Maximize2 } from 'lucide-react'
import { photograph } from '@/content/photographs'
import { ArchiveImage } from '@/components/archive-image'
import { Lightbox, ZoomImage } from '@/components/viewer/lightbox'
import { fullResolution } from '@/components/viewer/full-resolution'

/** A print that opens in the site's photo viewer: whole at rest, zoomable to its full size. */
export function Zoom({ id, alt }: { id: number; alt: string }) {
  const [open, setOpen] = useState(false)
  const item = photograph(id)
  return (
    <>
      <button className="enlarge" aria-label="Enlarge photograph" onClick={() => setOpen(true)}>
        <ArchiveImage id={id} eager />
        <span>
          <Maximize2 size={18} />
        </span>
      </button>
      <Lightbox
        open={open}
        label={alt}
        onClose={() => setOpen(false)}
        caption={<a href={item.url}>{item.credit}</a>}
      >
        <ZoomImage
          src={item.image}
          full={fullResolution(item.image)}
          alt={alt}
          fallback={<span className="offlinePrint">Preview unavailable · See the library record</span>}
        />
      </Lightbox>
    </>
  )
}
