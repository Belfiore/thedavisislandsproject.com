'use client'
import { photograph } from '@/content/photographs'
import { ArchiveImage } from '@/components/archive-image'
import { useLayoutEffect, useRef, useState } from 'react'
import { Maximize2, X, Minus, Plus } from 'lucide-react'
export function Zoom({ id, alt }: { id: number; alt: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const focus = useRef({ x: 0.5, y: 0.5 })
  const [scale, setScale] = useState(1)
  function zoom(next: number) {
    const box = viewport.current
    if (!box) return
    focus.current = {
      x: (box.scrollLeft + box.clientWidth / 2) / box.scrollWidth,
      y: (box.scrollTop + box.clientHeight / 2) / box.scrollHeight,
    }
    setScale(next)
  }
  useLayoutEffect(() => {
    const box = viewport.current
    if (!box || !dialog.current?.open) return
    box.scrollLeft = focus.current.x * box.scrollWidth - box.clientWidth / 2
    box.scrollTop = focus.current.y * box.scrollHeight - box.clientHeight / 2
  }, [scale])
  const photo = <ArchiveImage id={id} eager />
  return (
    <>
      <button
        className="enlarge"
        aria-label="Enlarge photograph"
        onClick={() => {
          setScale(1)
          dialog.current?.showModal()
        }}
      >
        {photo}
        <span>
          <Maximize2 size={18} />
        </span>
      </button>
      <dialog className="lightbox" aria-label={alt} ref={dialog}>
        <div className="zoomBar">
          <button aria-label="Zoom out" disabled={scale === 1} onClick={() => zoom(scale - 0.5)}>
            <Minus />
          </button>
          <output>{scale * 100}%</output>
          <button aria-label="Zoom in" disabled={scale >= 3} onClick={() => zoom(scale + 0.5)}>
            <Plus />
          </button>
          <button aria-label="Close photograph" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        <div
          className="zoomScroll"
          ref={viewport}
          tabIndex={0}
          role="region"
          aria-label="Photograph detail"
        >
          <div style={{ width: scale * 100 + '%', height: scale * 100 + '%' }}>{photo}</div>
        </div>
        <p>
          <a href={photograph(id).url}>{photograph(id).credit}</a>
        </p>
      </dialog>
    </>
  )
}
