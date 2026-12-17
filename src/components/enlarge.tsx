'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Maximize2, X } from 'lucide-react'
import type { Photograph } from '@/content/village'
import { PhotoCredit } from './building-card'
import { Print } from './print'

/** A photograph that opens to the full window, with its title, date and credit beside it. */
export function Enlarge({ photo, children }: { photo: Photograph; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (open) dialog.current?.showModal()
  }, [open])
  return (
    <>
      <button
        className="photo enlarges"
        aria-label={'Enlarge photograph · ' + photo.title}
        onClick={() => setOpen(true)}
      >
        <Print src={photo.image} alt={photo.title} />
        {children}
        <span className="enlargeMark">
          <Maximize2 size={15} aria-hidden />
        </span>
      </button>
      {open && (
        <dialog
          className="photoView"
          aria-label={photo.title}
          ref={dialog}
          onClose={() => setOpen(false)}
          // The dialog fills the window, so a click beside the picture lands on it.
          onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
        >
          <button aria-label="Close photograph" onClick={() => dialog.current?.close()}>
            <X size={24} />
          </button>
          <Print src={photo.image} alt={photo.title} eager />
          <p>
            {children} {!photo.licence.href && photo.title + ' · '}
            <PhotoCredit photo={photo} />
          </p>
        </dialog>
      )}
    </>
  )
}
