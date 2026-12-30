'use client'
// The site's one full-window photo viewer. Every lightbox uses it, so they all behave the same:
//
// - The picture is always whole. It is fitted ("contain", never "cover") to the stage, which is the
//   space left after the top bar, the caption and the controls, never the full window height.
// - Click (or double-tap) zooms to 2.5x at that point; click again, Esc, or double-tap zooms out.
//   While zoomed the picture follows the mouse, its edges never leaving a gap. Wheel and trackpad
//   pinch zoom between 1x and 4x around the pointer; on touch, pinch zooms and a drag pans.
// - Swipes change slides only when not zoomed. Esc zooms out first, then closes.
// - The full-resolution file loads only when zoom starts; the current picture stays until it arrives.
// - With reduced motion, zoom is instant.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'
import { ArrowLeft, ArrowRight, Minus, Plus, X, ZoomIn, ZoomOut } from 'lucide-react'
import { libraryScan } from './full-resolution'
import {
  CLICK_SCALE,
  IDENTITY,
  MAX_SCALE,
  clampView,
  fit,
  followPan,
  wheelFactor,
  zoomAround,
  type Anchor,
  type Base,
  type Size,
  type View,
} from './zoom-math'

/** What a ZoomImage lets the shell do: the toolbar buttons and the keyboard. */
type Zoomer = {
  toggle: () => void
  step: (by: number) => void
  reset: () => void
}
type Shell = {
  /** The zoomable picture on the stage, if any. */
  zoomer: React.RefObject<Zoomer | null>
  /** True while zoomed, or during a pinch or a pan: a swipe then is not a slide change. */
  busy: React.RefObject<boolean>
  report: (state: { can: boolean; scale: number }) => void
  /** Whether the footer keeps the zoom controls' place, and how a picture asks for it before it can be zoomed. */
  held: boolean
  hold: (on: boolean) => void
}
const ShellContext = createContext<Shell | null>(null)

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function Lightbox({
  open,
  label,
  labelledBy,
  onClose,
  onStep,
  count,
  top,
  caption,
  aside,
  className = '',
  children,
}: {
  open: boolean
  /** The dialog's name, unless `labelledBy` names an element inside it. */
  label?: string
  labelledBy?: string
  onClose: () => void
  /** Previous (-1) or next (1). Arrows, swipes and the footer buttons call it. */
  onStep?: (by: number) => void
  /** "3 of 12", shown at the top left. */
  count?: ReactNode
  /** Anything else for the top bar, such as filters. */
  top?: ReactNode
  /** The caption and credit, under the stage. */
  caption?: ReactNode
  /** A detail panel: beside the stage on a wide window, under it on a narrow one. */
  aside?: ReactNode
  className?: string
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const zoomer = useRef<Zoomer | null>(null)
  const busy = useRef(false)
  const [zoom, setZoom] = useState({ can: false, scale: 1 })
  const report = useCallback((state: { can: boolean; scale: number }) => {
    setZoom((z) => (z.can === state.can && z.scale === state.scale ? z : state))
  }, [])
  const [held, hold] = useState(false)

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  // A swipe on the stage, by touch only: a mouse or trackpad has the arrows and the keys.
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null)
  function swipeStart(e: ReactPointerEvent) {
    if (e.pointerType !== 'touch' || !e.isPrimary) return
    swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
  }
  function swipeEnd(e: ReactPointerEvent) {
    const start = swipe.current
    if (!start || start.id !== e.pointerId) return
    swipe.current = null
    const dx = e.clientX - start.x
    const dy = e.clientY - start.y
    const blocked = busy.current
    busy.current = false
    if (blocked || !onStep) return
    if (Math.abs(dx) > 50 && Math.abs(dx) > 1.3 * Math.abs(dy)) onStep(dx < 0 ? 1 : -1)
  }

  return (
    <dialog
      ref={dialog}
      className={'lightbox' + (aside ? ' withAside' : '') + (className ? ' ' + className : '')}
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      onCancel={(e) => {
        // Esc zooms out first, then closes.
        e.preventDefault()
        if (zoomer.current && zoom.scale > 1) zoomer.current.reset()
        else onClose()
      }}
      onClose={() => open && onClose()}
      onKeyDown={(e) => {
        // Tab goes round the viewer's own controls; it never leaves for the page behind or the browser.
        if (e.key === 'Tab' && dialog.current) {
          const stops = [
            ...dialog.current.querySelectorAll<HTMLElement>(
              'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])',
            ),
          ].filter((el) => el.getClientRects().length > 0)
          const first = stops[0]
          const last = stops[stops.length - 1]
          if (first && e.shiftKey && document.activeElement === first) (e.preventDefault(), last.focus())
          else if (last && !e.shiftKey && document.activeElement === last) (e.preventDefault(), first.focus())
          return
        }
        const tag = (e.target as HTMLElement).tagName
        if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return
        if (e.key === 'ArrowRight' && onStep) (e.preventDefault(), onStep(1))
        if (e.key === 'ArrowLeft' && onStep) (e.preventDefault(), onStep(-1))
        if (!zoomer.current || !zoom.can) return
        if (e.key === '+' || e.key === '=') (e.preventDefault(), zoomer.current.step(0.5))
        if (e.key === '-' || e.key === '_') (e.preventDefault(), zoomer.current.step(-0.5))
        if (e.key === '0') (e.preventDefault(), zoomer.current.reset())
      }}
    >
      {open && (
        <ShellContext.Provider value={{ zoomer, busy, report, held, hold }}>
          <div className="lightboxBody">
            <div className="lightboxMain">
              <div className="lightboxTop">
                {count != null && <span className="lightboxCount">{count}</span>}
                {top}
                <button
                  type="button"
                  className="lightboxClose"
                  onClick={onClose}
                  aria-label="Close viewer (Esc)"
                >
                  <X size={22} aria-hidden />
                </button>
              </div>
              <div className="lightboxStage" onPointerDown={swipeStart} onPointerUp={swipeEnd}>
                {children}
              </div>
              <div className="lightboxFoot">
                <div className="lightboxCaption">{caption}</div>
                <div className="lightboxControls">
                  {(zoom.can || held) && (
                    <div className="zoomControls" role="group" aria-label="Zoom" data-waiting={!zoom.can}>
                      <button
                        type="button"
                        aria-label="Zoom out"
                        disabled={!zoom.can || zoom.scale <= 1}
                        onClick={() => zoomer.current?.step(-0.5)}
                      >
                        <Minus size={17} aria-hidden />
                      </button>
                      <span className="zoomLevel" aria-live="polite">
                        {Math.round(zoom.scale * 100)}%
                      </span>
                      <button
                        type="button"
                        aria-label="Zoom in"
                        disabled={!zoom.can || zoom.scale >= MAX_SCALE}
                        onClick={() => zoomer.current?.step(0.5)}
                      >
                        <Plus size={17} aria-hidden />
                      </button>
                      <button
                        type="button"
                        className="zoomToggle"
                        disabled={!zoom.can}
                        aria-pressed={zoom.scale > 1}
                        onClick={() => zoomer.current?.toggle()}
                      >
                        {zoom.scale > 1 ? (
                          <ZoomOut size={17} aria-hidden />
                        ) : (
                          <ZoomIn size={17} aria-hidden />
                        )}
                        {/* One element, so the button's gap does not fall inside the words. On a phone only
                            "Fit" shows; the button's name is still "Fit to window". */}
                        <span>
                          {zoom.scale > 1 ? (
                            <>
                              Fit<span className="zoomToggleRest"> to window</span>
                            </>
                          ) : (
                            'Enlarge'
                          )}
                        </span>
                      </button>
                    </div>
                  )}
                  {onStep && (
                    <div className="stepControls">
                      <button type="button" onClick={() => onStep(-1)} aria-label="Previous item (←)">
                        <ArrowLeft size={19} aria-hidden />
                      </button>
                      <button type="button" onClick={() => onStep(1)} aria-label="Next item (→)">
                        <ArrowRight size={19} aria-hidden />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
            {aside && <div className="lightboxAside">{aside}</div>}
          </div>
        </ShellContext.Provider>
      )}
    </dialog>
  )
}

/** Content on the stage that is not a zoomable picture: a source card, a live view, a text slide. */
export function StagePlain({ children }: { children: ReactNode }) {
  return <div className="stagePlain">{children}</div>
}

/**
 * A picture on the lightbox stage, whole at rest and zoomable. Give it a key that changes with the
 * picture, so a new slide starts at 1x.
 */
export function ZoomImage({
  src,
  alt,
  full,
  fallback,
  onMissing,
}: {
  src: string
  alt: string
  /** A larger rendition, fetched only once the reader zooms in. */
  full?: string | null
  /** Shown in place of the picture if it cannot load. */
  fallback: ReactNode
  onMissing?: () => void
}) {
  const shell = useContext(ShellContext)
  if (!shell) throw new Error('ZoomImage belongs inside a Lightbox')
  const { zoomer, busy, report, held, hold } = shell
  const root = useRef<HTMLDivElement>(null)
  const img = useRef<HTMLImageElement>(null)
  const [shown, setShown] = useState(src)
  const [failed, setFailed] = useState(false)
  const [natural, setNatural] = useState<Size | null>(null)
  const [stage, setStage] = useState<Size | null>(null)
  const [zoomed, setZoomed] = useState(false)
  const fullState = useRef<'idle' | 'loading' | 'done'>(full && full !== src ? 'idle' : 'done')
  /** True once a refused library enlargement has been replaced by the scan itself. */
  const fellBack = useRef(false)

  const base: Base | null = natural && stage ? fit(natural, stage) : null
  const geometry = useRef<{ base: Base; stage: Size } | null>(null)
  geometry.current = base && stage ? { base, stage } : null

  // The view drawn now, the view being eased towards, and the point the pan follows from.
  const view = useRef<View>({ ...IDENTITY })
  const target = useRef<View>({ ...IDENTITY })
  const anchor = useRef<Anchor | null>(null)
  const frame = useRef(0)

  const draw = useCallback(() => {
    const v = view.current
    if (img.current) img.current.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.s})`
  }, [])
  const animate = useCallback(() => {
    cancelAnimationFrame(frame.current)
    const tick = () => {
      const v = view.current
      const t = target.current
      const k = reducedMotion() ? 1 : 0.24
      const next = { s: v.s + (t.s - v.s) * k, x: v.x + (t.x - v.x) * k, y: v.y + (t.y - v.y) * k }
      const done =
        Math.abs(next.s - t.s) < 0.002 && Math.abs(next.x - t.x) < 0.4 && Math.abs(next.y - t.y) < 0.4
      view.current = done ? { ...t } : next
      draw()
      if (!done) frame.current = requestAnimationFrame(tick)
    }
    tick()
  }, [draw])
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const loadFull = useCallback(() => {
    if (!full || fullState.current !== 'idle') return
    fullState.current = 'loading'
    const probe = new Image()
    probe.referrerPolicy = 'no-referrer'
    probe.src = full
    probe
      .decode()
      .then(() => {
        fullState.current = 'done'
        setShown(full)
      })
      // No larger file: the reader keeps the one already on screen.
      .catch(() => (fullState.current = 'done'))
  }, [full])

  const go = useCallback(
    (next: View, at?: { px: number; py: number }) => {
      const g = geometry.current
      if (!g) return
      const v = clampView(next, g.base, g.stage)
      target.current = v
      anchor.current = v.s > 1 && at ? { ...at, x: v.x, y: v.y } : v.s > 1 ? anchor.current : null
      if (v.s > 1) loadFull()
      busy.current = v.s > 1
      setZoomed(v.s > 1)
      report({ can: true, scale: Math.round(v.s * 100) / 100 })
      animate()
    },
    [animate, busy, loadFull, report],
  )
  const zoomTo = useCallback(
    (s: number, px?: number, py?: number) => {
      const g = geometry.current
      if (!g) return
      const x = px ?? g.stage.w / 2
      const y = py ?? g.stage.h / 2
      go(zoomAround(target.current, g.base, g.stage, s, x, y), { px: x, py: y })
    },
    [go],
  )
  const reset = useCallback(() => go({ ...IDENTITY }), [go])
  const toggle = useCallback(
    (px?: number, py?: number) => (target.current.s > 1 ? reset() : zoomTo(CLICK_SCALE, px, py)),
    [reset, zoomTo],
  )

  // The shell's buttons and keys.
  useEffect(() => {
    if (failed || !base) return
    zoomer.current = {
      toggle: () => toggle(),
      step: (by) => zoomTo(Math.round((target.current.s + by) * 2) / 2),
      reset,
    }
    report({ can: true, scale: Math.round(target.current.s * 100) / 100 })
    return () => {
      zoomer.current = null
      busy.current = false
      report({ can: false, scale: 1 })
    }
    // `base` matters only as "the picture has a size".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [failed, !!base, toggle, zoomTo, reset, zoomer, busy, report])

  // The controls take a line of the footer, and the stage has what is left. Their place is asked for before the
  // picture is measured: a picture that was fitted first would shrink when they came.
  useLayoutEffect(() => {
    if (failed) return
    hold(true)
    return () => hold(false)
  }, [failed, hold])
  // The stage's size. A new size starts again at 1x, so nothing is left off the stage.
  useLayoutEffect(() => {
    const el = root.current
    if (!el || !held) return
    const measure = () => {
      const r = el.getBoundingClientRect()
      setStage((s) => (s && Math.abs(s.w - r.width) < 0.5 && Math.abs(s.h - r.height) < 0.5 ? s : { w: r.width, h: r.height }))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [held])
  // When the stage or the picture changes size (a caption rewraps, the window turns, the larger file
  // arrives), keep the scale and the spot at the stage's centre, and clamp so no gap opens.
  const geometryKey = base && stage ? [stage.w, stage.h, base.w, base.h].map(Math.round).join('x') : ''
  const lastGeometry = useRef<{ base: Base; stage: Size } | null>(null)
  useEffect(() => {
    const g = geometry.current
    const before = lastGeometry.current
    lastGeometry.current = g
    if (!g) return
    const t = target.current
    if (!before || t.s <= 1) {
      view.current = { ...IDENTITY }
      target.current = { ...IDENTITY }
      anchor.current = null
      draw()
      report({ can: true, scale: 1 })
      return
    }
    const u = (before.stage.w / 2 - before.base.left - t.x) / (t.s * before.base.w)
    const v = (before.stage.h / 2 - before.base.top - t.y) / (t.s * before.base.h)
    const next = clampView(
      { s: t.s, x: g.stage.w / 2 - g.base.left - u * t.s * g.base.w, y: g.stage.h / 2 - g.base.top - v * t.s * g.base.h },
      g.base,
      g.stage,
    )
    view.current = next
    target.current = { ...next }
    if (anchor.current) anchor.current = { ...anchor.current, x: next.x, y: next.y }
    draw()
  }, [geometryKey, draw, report])

  // Wheel and trackpad pinch: smooth, around the pointer. Not passive, so the page does not scroll.
  useEffect(() => {
    const el = root.current
    if (!el || failed) return
    const wheel = (e: WheelEvent) => {
      const g = geometry.current
      if (!g) return
      e.preventDefault()
      const r = el.getBoundingClientRect()
      const s = target.current.s * wheelFactor(e.deltaY, e.deltaMode, e.ctrlKey)
      go(zoomAround(target.current, g.base, g.stage, s, e.clientX - r.left, e.clientY - r.top), {
        px: e.clientX - r.left,
        py: e.clientY - r.top,
      })
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [failed, go])

  // Pointers: the mouse clicks and follows; touch taps, double-taps, drags and pinches.
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const press = useRef<{ x: number; y: number; type: string; moved: boolean } | null>(null)
  const pinch = useRef<{ dist: number; mid: { x: number; y: number }; view: View } | null>(null)
  const drag = useRef<{ x: number; y: number; view: View } | null>(null)
  const lastTap = useRef<{ t: number; x: number; y: number } | null>(null)
  const local = (e: { clientX: number; clientY: number }) => {
    const r = root.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const spread = () => {
    const [a, b] = [...pointers.current.values()]
    return { dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
  }

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (!geometry.current) return
    const p = local(e)
    press.current = { ...p, type: e.pointerType, moved: false }
    if (e.pointerType !== 'touch') return
    pointers.current.set(e.pointerId, p)
    e.currentTarget.setPointerCapture?.(e.pointerId)
    if (pointers.current.size === 2) {
      busy.current = true
      pinch.current = { ...spread(), view: { ...target.current } }
      drag.current = null
    } else if (target.current.s > 1) drag.current = { ...p, view: { ...target.current } }
  }
  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const g = geometry.current
    if (!g) return
    const p = local(e)
    if (press.current && Math.hypot(p.x - press.current.x, p.y - press.current.y) > 6) press.current.moved = true
    if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
      // Hover pan: the zoomed picture follows the mouse.
      if (target.current.s > 1 && anchor.current && e.buttons === 0) {
        target.current = followPan(anchor.current, g.base, g.stage, target.current.s, p.x, p.y)
        animate()
      }
      return
    }
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, p)
    if (pinch.current && pointers.current.size >= 2) {
      const now = spread()
      const start = pinch.current
      const s = start.view.s * (now.dist / Math.max(1, start.dist))
      // Zoom around where the pinch began, then move with the fingers' midpoint.
      const zoomedView = zoomAround(start.view, g.base, g.stage, s, start.mid.x, start.mid.y)
      target.current = clampView(
        { s: zoomedView.s, x: zoomedView.x + now.mid.x - start.mid.x, y: zoomedView.y + now.mid.y - start.mid.y },
        g.base,
        g.stage,
      )
      view.current = { ...target.current }
      draw()
    } else if (drag.current) {
      // Drag pan: the spot under the finger stays under it.
      const d = drag.current
      target.current = clampView({ s: d.view.s, x: d.view.x + p.x - d.x, y: d.view.y + p.y - d.y }, g.base, g.stage)
      view.current = { ...target.current }
      draw()
      busy.current = true
    }
  }
  function onPointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    const p = local(e)
    if (e.pointerType === 'touch') {
      const wasPinch = !!pinch.current
      pointers.current.delete(e.pointerId)
      if (pointers.current.size < 2 && pinch.current) {
        pinch.current = null
        // Settle the pinch: report the scale, follow from here. A pinch is never a swipe.
        go({ ...target.current })
        busy.current = true
      }
      if (pointers.current.size === 0) drag.current = null
      const tap = press.current && !press.current.moved && !wasPinch
      if (tap) {
        const now = performance.now()
        const last = lastTap.current
        if (last && now - last.t < 320 && Math.hypot(p.x - last.x, p.y - last.y) < 36) {
          lastTap.current = null
          busy.current = true
          toggle(p.x, p.y)
        } else lastTap.current = { t: now, x: p.x, y: p.y }
      }
      if (target.current.s > 1) busy.current = true
    }
  }
  function onClick(e: React.MouseEvent<HTMLDivElement>) {
    const p = press.current
    if (!geometry.current || !p || p.type === 'touch' || p.moved) return
    const at = local(e)
    toggle(at.x, at.y)
  }

  if (failed) return <StagePlain>{fallback}</StagePlain>
  return (
    <div
      ref={root}
      className="zoomImage"
      data-zoomed={zoomed}
      data-ready={!!base}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={(e) => {
        pointers.current.delete(e.pointerId)
        pinch.current = null
        drag.current = null
      }}
      onClick={onClick}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={(node) => {
          img.current = node
          // An image can finish (or fail) before hydration attaches its handlers.
          if (node?.complete) {
            if (node.naturalWidth > 0) {
              if (!natural) setNatural({ w: node.naturalWidth, h: node.naturalHeight })
            } else if (!failed) {
              const scan = libraryScan(src)
              if (scan && !fellBack.current) {
                fellBack.current = true
                setShown(scan)
              } else {
                setFailed(true)
                onMissing?.()
              }
            }
          }
        }}
        src={shown}
        alt={alt}
        draggable={false}
        referrerPolicy="no-referrer"
        decoding="async"
        style={
          base
            ? { left: base.left, top: base.top, width: base.w, height: base.h }
            : undefined
        }
        onLoad={(e) => {
          const n = e.currentTarget
          setNatural({ w: n.naturalWidth, h: n.naturalHeight })
        }}
        onError={() => {
          // A refused zoom file keeps the picture already shown. A refused enlargement falls back to the library's own scan.
          if (full && shown === full && !fellBack.current && shown !== src) return setShown(src)
          const scan = libraryScan(src)
          if (scan && !fellBack.current) {
            fellBack.current = true
            return setShown(scan)
          }
          setFailed(true)
          onMissing?.()
        }}
      />
    </div>
  )
}
