'use client'
// The homepage's strip of resident stories. Native horizontal scrolling with snap points, so a
// phone swipes it as it would any row; buttons for a mouse; the next card always peeks in, so no
// "scroll for more" text is needed. Nothing moves by itself, and the buttons jump instead of glide
// for anyone who asks for reduced motion.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export function VoicesStrip({ label, children }: { label: string; children: ReactNode }) {
  const list = useRef<HTMLUListElement>(null)
  const [edges, setEdges] = useState({ start: true, end: true })
  const measure = useCallback(() => {
    const el = list.current
    if (!el) return
    const start = el.scrollLeft <= 4
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4
    setEdges((e) => (e.start === start && e.end === end ? e : { start, end }))
  }, [])
  useEffect(() => {
    measure()
    const el = list.current
    if (!el) return
    const resize = new ResizeObserver(measure)
    resize.observe(el)
    return () => resize.disconnect()
  }, [measure])
  const move = (dir: 1 | -1) => {
    const el = list.current
    if (!el) return
    const card = el.querySelector('li')
    const step = card ? card.getBoundingClientRect().width + parseFloat(getComputedStyle(el).columnGap || '0') : el.clientWidth * 0.8
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ left: dir * step, behavior: reduce ? 'auto' : 'smooth' })
  }
  const scrollable = !(edges.start && edges.end)
  return (
    <div className="rsVoices" data-start={edges.start} data-end={edges.end}>
      {scrollable && (
        <div className="rsVoicesNav">
          <button type="button" aria-label="Earlier stories" aria-controls="rs-voices-list" onClick={() => move(-1)} disabled={edges.start}>
            <ChevronLeft size={20} aria-hidden />
          </button>
          <button type="button" aria-label="More stories" aria-controls="rs-voices-list" onClick={() => move(1)} disabled={edges.end}>
            <ChevronRight size={20} aria-hidden />
          </button>
        </div>
      )}
      <ul id="rs-voices-list" ref={list} className="rsVoicesList" aria-label={label} onScroll={measure}>
        {children}
      </ul>
    </div>
  )
}
