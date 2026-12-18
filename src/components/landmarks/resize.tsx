'use client'
// The landmark panel's width and its full-screen view, shared by /explore and the home page.
//
// - A handle on the panel's inner edge drags its width between 360 px and 60% of the window. On
//   /explore the map takes the rest. While the handle moves, the map's canvas keeps its size, so the
//   3D scene is redrawn once, after the drag settles, not on every frame.
// - Double-clicking the handle goes back to the default width. The width is remembered.
// - The handle is a focusable separator: the arrow keys move it in 24 px steps.
// - On a phone (740 px and under) the panel is a bottom sheet with no handle.
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'

export const MIN_WIDTH = 360
export const MAX_SHARE = 0.6
export const KEY_STEP = 24
export const WIDTH_KEY = 'dip:landmark-panel-width'
/** The width the site's phone layout starts below. */
export const WIDE_QUERY = '(min-width: 741px)'

/** A width kept between 360 px and 60% of the window. */
export function clampWidth(width: number, viewport: number) {
  const max = Math.max(MIN_WIDTH, Math.floor(viewport * MAX_SHARE))
  return Math.round(Math.min(Math.max(width, MIN_WIDTH), max))
}

function readWidth() {
  try {
    const n = Number(localStorage.getItem(WIDTH_KEY))
    return Number.isFinite(n) && n > 0 ? n : undefined
  } catch {
    return undefined
  }
}
function writeWidth(width?: number) {
  try {
    if (width) localStorage.setItem(WIDTH_KEY, String(width))
    else localStorage.removeItem(WIDTH_KEY)
  } catch {}
}

export function useWide() {
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia(WIDE_QUERY).matches)
  useEffect(() => {
    const m = window.matchMedia(WIDE_QUERY)
    const change = () => setWide(m.matches)
    change()
    m.addEventListener('change', change)
    return () => m.removeEventListener('change', change)
  }, [])
  return wide
}

/**
 * The panel's chosen width, applied: on /explore as the atlas grid's first column (`--lm-side`), on
 * the home page as the sheet's own width. `sized` is the element whose width the reader sees.
 */
export function usePanelWidth(where: 'home' | 'explore', sized: () => HTMLElement | null | undefined, wide: boolean) {
  const [chosen, setChosen] = useState<number | undefined>(readWidth)
  const [viewport, setViewport] = useState(() => (typeof window === 'undefined' ? 1440 : window.innerWidth))
  const [shown, setShown] = useState<number>()
  useEffect(() => {
    const resize = () => setViewport(window.innerWidth)
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  const width = chosen && wide ? clampWidth(chosen, viewport) : undefined
  useEffect(() => {
    if (where !== 'explore') return
    const atlas = sized()?.closest<HTMLElement>('.atlas')
    if (!atlas) return
    if (width) atlas.style.setProperty('--lm-side', width + 'px')
    else atlas.style.removeProperty('--lm-side')
  }, [where, width, sized])
  useEffect(() => {
    if (where !== 'explore') return
    const atlas = sized()?.closest<HTMLElement>('.atlas')
    return () => {
      atlas?.style.removeProperty('--lm-side')
    }
  }, [where, sized])
  // The width on screen, for the handle's position and its value.
  useEffect(() => {
    const el = sized()
    if (!el || typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(() => setShown(Math.round(el.getBoundingClientRect().width)))
    watch.observe(el)
    return () => watch.disconnect()
  }, [sized])
  const choose = useCallback((w: number | undefined, save = true) => {
    const next = w === undefined ? undefined : clampWidth(w, window.innerWidth)
    setChosen(next)
    if (save) writeWidth(next)
  }, [])
  return { width, shown, viewport, choose }
}

export function ResizeHandle({
  where,
  sized,
  shown,
  viewport,
  choose,
}: {
  where: 'home' | 'explore'
  sized: () => HTMLElement | null | undefined
  shown?: number
  viewport: number
  choose: (width: number | undefined, save?: boolean) => void
}) {
  const drag = useRef<{ id: number; atlas: HTMLElement | null } | null>(null)
  const [host, setHost] = useState<HTMLElement | null>(null)
  useEffect(() => {
    // On /explore the handle stands on the atlas, beside the panel that scrolls, so it never scrolls away.
    setHost(where === 'explore' ? (sized()?.closest<HTMLElement>('.atlas') ?? null) : null)
  }, [where, sized])
  const widthAt = (x: number) => (where === 'explore' ? x - (sized()?.getBoundingClientRect().left ?? 0) : window.innerWidth - x)
  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    const atlas = where === 'explore' ? (sized()?.closest<HTMLElement>('.atlas') ?? null) : null
    // The map's canvas keeps its size while the panel moves: it is redrawn once, at the end.
    const stage = atlas?.querySelector<HTMLElement>('.mapWrap')
    if (atlas && stage) {
      atlas.style.setProperty('--lm-stage', stage.clientWidth + 'px')
      atlas.dataset.lmResizing = '1'
    }
    document.documentElement.dataset.lmResizing = '1'
    drag.current = { id: e.pointerId, atlas }
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== e.pointerId) return
    choose(widthAt(e.clientX), false)
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== e.pointerId) return
    choose(widthAt(e.clientX))
    delete drag.current.atlas?.dataset.lmResizing
    delete document.documentElement.dataset.lmResizing
    drag.current = null
  }
  function key(e: KeyboardEvent<HTMLDivElement>) {
    const now = shown ?? MIN_WIDTH
    // The handle is on the panel's right edge on /explore and its left edge on the home page.
    const grow = where === 'explore' ? 'ArrowRight' : 'ArrowLeft'
    const shrink = where === 'explore' ? 'ArrowLeft' : 'ArrowRight'
    const to =
      e.key === grow ? now + KEY_STEP : e.key === shrink ? now - KEY_STEP : e.key === 'Home' ? MIN_WIDTH : e.key === 'End' ? viewport : undefined
    if (to === undefined) return
    e.preventDefault()
    choose(to)
  }
  const max = clampWidth(Infinity, viewport)
  const handle = (
    <div
      className={'lmResize ' + where}
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize the landmark panel"
      aria-valuemin={MIN_WIDTH}
      aria-valuemax={max}
      aria-valuenow={shown ? Math.min(Math.max(shown, MIN_WIDTH), max) : MIN_WIDTH}
      aria-valuetext={shown ? `${shown} pixels wide` : undefined}
      title="Drag to resize. Double-click to reset."
      tabIndex={0}
      style={where === 'explore' ? { left: (shown ?? 0) - 8 } : { right: (shown ?? 0) - 8 }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onDoubleClick={() => choose(undefined)}
      onKeyDown={key}
      data-lm-resize
    >
      <span aria-hidden="true" />
    </div>
  )
  if (where === 'explore') return host ? createPortal(handle, host) : null
  return handle
}
