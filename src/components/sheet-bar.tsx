'use client'
import { useEffect, useState, type RefObject } from 'react'
import { ArrowLeft, ChevronDown, ChevronUp, Maximize2, Minimize2, X } from 'lucide-react'

/**
 * The bar at the top of a place's sidebar, which stays in view as the reader scrolls: back to the
 * list, the place's name once its heading has scrolled away, and close. On a phone the back button
 * gives way to a handle that grows the sheet to full height or lowers it to show the map.
 */
export function SheetBar({
  back,
  onClose,
  closeLabel,
  title,
  scrolled,
  expanded,
  onExpand,
  full,
  onFull,
}: {
  /** The words on the back button, or nothing for no back button. */
  back?: string
  onClose: () => void
  /** The close button's accessible name. */
  closeLabel: string
  title: string
  /** Whether the heading has scrolled out of view. */
  scrolled: boolean
  expanded: boolean
  onExpand: (expanded: boolean) => void
  /** Whether the panel fills the screen, where it can (the landmark story). */
  full?: boolean
  onFull?: (full: boolean) => void
}) {
  return (
    <div className={'lmBar' + (scrolled ? ' scrolled' : '')}>
      {back && (
        <button className="lmBack" onClick={onClose}>
          <ArrowLeft size={18} aria-hidden="true" />
          {back}
        </button>
      )}
      <button
        className="lmHandle"
        onClick={() => onExpand(!expanded)}
        aria-expanded={expanded}
        aria-label={expanded ? 'Show less of the story' : 'Show more of the story'}
      >
        <span className="lmGrip" aria-hidden="true" />
        <span className="lmHandleText" aria-hidden="true">
          {expanded ? (
            <>
              Map <ChevronDown size={16} />
            </>
          ) : (
            <>
              More <ChevronUp size={16} />
            </>
          )}
        </span>
      </button>
      <p className="lmBarTitle" aria-hidden="true">
        {title}
      </p>
      {onFull && (
        <button
          className="lmFull"
          onClick={() => onFull(!full)}
          aria-pressed={full}
          aria-label={full ? 'Shrink the story to the side panel' : 'Expand the story to full screen'}
          title={full ? 'Shrink (Esc)' : 'Expand to full screen'}
        >
          {full ? <Minimize2 size={17} aria-hidden="true" /> : <Maximize2 size={17} aria-hidden="true" />}
          <span aria-hidden="true">{full ? 'Shrink' : 'Expand'}</span>
        </button>
      )}
      <button className="lmClose" onClick={onClose} aria-label={closeLabel}>
        <X size={22} aria-hidden="true" />
      </button>
    </div>
  )
}

/** Whether a heading has scrolled up out of view, so the bar can repeat its words. */
export function useScrolledPast(heading: RefObject<HTMLElement | null>, key: unknown) {
  const [past, setPast] = useState(false)
  useEffect(() => {
    const h = heading.current
    setPast(false)
    if (!h || typeof IntersectionObserver === 'undefined') return
    const watch = new IntersectionObserver(
      ([e]) => setPast(!e.isIntersecting && e.boundingClientRect.top < 120),
      { threshold: 0 },
    )
    watch.observe(h)
    return () => watch.disconnect()
  }, [heading, key])
  return past
}
