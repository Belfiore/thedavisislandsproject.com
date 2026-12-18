'use client'
import { useEffect, useRef, useState } from 'react'

/** The rendered width of a chart's box, so its type stays at reading size on a phone. */
export function useWidth<T extends HTMLElement>(initial = 720) {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(initial)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(280, Math.round(entry.contentRect.width))),
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

/** A tooltip placed beside a point in the chart box, kept inside it. */
export function Tip({
  x,
  y,
  width,
  children,
}: {
  x: number
  y: number
  width: number
  children: React.ReactNode
}) {
  const left = Math.min(Math.max(x + 14, 4), width - 210)
  const flip = x + 14 + 200 > width
  return (
    <div
      className="chartTip"
      role="status"
      style={{ left: flip ? Math.max(4, x - 214) : left, top: Math.max(0, y - 10) }}
    >
      {children}
    </div>
  )
}

/** Keyboard steps through a chart's x positions: arrows, Home and End. */
export function stepKeys(index: number | null, length: number, set: (i: number) => void) {
  return (e: React.KeyboardEvent) => {
    const at = index ?? 0
    const next =
      e.key === 'ArrowRight'
        ? at + 1
        : e.key === 'ArrowLeft'
          ? at - 1
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? length - 1
              : null
    if (next == null) return
    e.preventDefault()
    set(Math.max(0, Math.min(length - 1, next)))
  }
}
