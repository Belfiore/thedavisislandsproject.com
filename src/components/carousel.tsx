'use client'
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

/**
 * A row of cards that scrolls sideways. It is an ordinary scrolling list, so touch, a trackpad and
 * the Tab key work without this code. The arrows move it by as many cards as are in view. It opens
 * at the card named by `first`, counted from 1, with the earlier cards still to its left.
 */
export function Carousel({
  label,
  count,
  first = 1,
  children,
}: {
  label: string
  count: number
  first?: number
  children: ReactNode
}) {
  const track = useRef<HTMLUListElement>(null)
  const [view, setView] = useState({ from: 1, to: Math.min(3, count), start: true, end: false })
  /** Bring one card, counted from 1, to the left edge. */
  function show(card: number, behavior: ScrollBehavior = 'smooth') {
    const box = track.current!
    const cards = box.children
    const left = (i: number) => cards[i].getBoundingClientRect().left
    box.scrollTo({
      left: left(Math.max(0, Math.min(count, card) - 1)) - left(0),
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : behavior,
    })
  }
  // Before the first paint, and only if the reader has not already moved the row.
  useLayoutEffect(() => {
    if (!track.current!.scrollLeft) show(first, 'instant')
  }, [first])
  useEffect(() => {
    const box = track.current!
    const look = () => {
      const { left, right } = box.getBoundingClientRect()
      // A card counts once most of it can be seen.
      const seen = [...box.children].flatMap((card, i) => {
        const r = card.getBoundingClientRect()
        return Math.min(r.right, right) - Math.max(r.left, left) > r.width * 0.6 ? [i + 1] : []
      })
      if (!seen.length) return
      const next = {
        from: seen[0],
        to: seen.at(-1)!,
        start: box.scrollLeft < 4,
        end: box.scrollLeft + box.clientWidth > box.scrollWidth - 4,
      }
      setView((was) =>
        was.from === next.from &&
        was.to === next.to &&
        was.start === next.start &&
        was.end === next.end
          ? was
          : next,
      )
    }
    look()
    box.addEventListener('scroll', look, { passive: true })
    const size = new ResizeObserver(look)
    size.observe(box)
    return () => {
      box.removeEventListener('scroll', look)
      size.disconnect()
    }
  }, [])
  const page = view.to - view.from + 1
  function key(e: KeyboardEvent) {
    const card = { ArrowLeft: view.from - 1, ArrowRight: view.from + 1, Home: 1, End: count }[e.key]
    if (card === undefined || e.altKey || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    show(card)
  }
  return (
    <div className="carousel" role="group" aria-roledescription="carousel" aria-label={label}>
      <p className="position" role="status">
        {view.from === view.to ? view.from : `${view.from}–${view.to}`} of {count}
      </p>
      <div className="rail">
        <button
          className="turn back"
          aria-label="Previous buildings"
          disabled={view.start}
          onClick={() => show(view.from - page)}
        >
          <ChevronLeft size={22} />
        </button>
        <ul className="stories" ref={track} tabIndex={0} aria-label={label} onKeyDown={key}>
          {children}
        </ul>
        <button
          className="turn on"
          aria-label="Next buildings"
          disabled={view.end}
          onClick={() => show(view.from + page)}
        >
          <ChevronRight size={22} />
        </button>
      </div>
    </div>
  )
}
