'use client'
import { useEffect, useRef } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, X } from 'lucide-react'
import type { StoryPhoto } from '@/content/landmark-stories'
import type { CatalogLandmark } from '@/content/landmark-catalog'
import { Photo } from './parts'

/**
 * One photograph at full size over the page, with its date, caption, credit and record. Escape
 * closes it; the arrow keys step through the landmark's photographs in date order.
 */
export function Lightbox({
  photos,
  index,
  landmark,
  onIndex,
  onClose,
}: {
  photos: StoryPhoto[]
  index: number
  landmark: CatalogLandmark
  onIndex: (i: number) => void
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const p = photos[index]
  useEffect(() => {
    const d = dialog.current
    if (d && !d.open) d.showModal()
  }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' && index < photos.length - 1) onIndex(index + 1)
      else if (e.key === 'ArrowLeft' && index > 0) onIndex(index - 1)
      else return
      e.preventDefault()
    }
    const d = dialog.current
    d?.addEventListener('keydown', key)
    return () => d?.removeEventListener('keydown', key)
  }, [index, photos.length, onIndex])
  if (!p) return null
  return (
    <dialog
      ref={dialog}
      className="lmLightbox"
      aria-label={`Photograph ${index + 1} of ${photos.length}: ${p.caption}`}
      onClose={onClose}
      onClick={(e) => {
        // A click on the backdrop closes it.
        if (e.target === dialog.current) dialog.current.close()
      }}
    >
      <div className="lmLightboxBody">
        <button className="lmLightboxClose" onClick={() => dialog.current?.close()} aria-label="Close photograph" autoFocus>
          <X size={22} />
        </button>
        <figure>
          <div className="lmLightboxImage">
            <Photo key={p.asset_id} src={p.image_url} alt={`${p.caption} (${p.date})`} landmark={landmark} eager />
          </div>
          <figcaption>
            <span className="lmCount">
              {index + 1} of {photos.length}
            </span>
            <b>{p.date}</b>
            <span>{p.caption}</span>
            <small>
              {p.credit_line}
              {' · '}
              {p.licence.href ? (
                <a href={p.licence.href} target="_blank" rel="noreferrer">
                  {p.licence.name}
                </a>
              ) : (
                p.licence.name
              )}
            </small>
            <a className="lmRecord" href={p.source_url} target="_blank" rel="noreferrer">
              Open the archive record <ArrowUpRight size={14} />
            </a>
          </figcaption>
        </figure>
        <div className="lmLightboxNav">
          <button onClick={() => onIndex(index - 1)} disabled={index === 0} aria-label="Previous photograph">
            <ChevronLeft size={22} />
          </button>
          <button onClick={() => onIndex(index + 1)} disabled={index === photos.length - 1} aria-label="Next photograph">
            <ChevronRight size={22} />
          </button>
        </div>
      </div>
    </dialog>
  )
}
