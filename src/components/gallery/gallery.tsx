'use client'
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, Minus, Plus, RotateCcw, X } from 'lucide-react'
import type { GalleryItem } from './types'
import './gallery.css'

const most = 4
const steps = [1, 1.5, 2, 3, most]

/**
 * Every photograph of a place in one full-window viewer over the page. The picture is shown whole,
 * at its own proportions, with its date, description, maker, archive credit, rights and record in a
 * panel below it, never over it. Arrows, swipes and the thumbnails move through the collection; the
 * zoom controls, a double click, a pinch or Ctrl and the wheel enlarge it, and a drag moves round
 * it. Nothing here changes the address, the year or the map behind it.
 */
export default function Gallery({
  title,
  items,
  index,
  onIndex,
  onClose,
}: {
  /** The place or collection the photographs belong to. */
  title: string
  items: GalleryItem[]
  index: number
  onIndex: (index: number) => void
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const strip = useRef<HTMLOListElement>(null)
  const closer = useRef<HTMLButtonElement>(null)
  const heading = useId()
  const [scale, setScale] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [failed, setFailed] = useState<Record<string, true>>({})
  const [announced, setAnnounced] = useState('')
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{
    x: number
    y: number
    ox: number
    oy: number
    spread?: number
    scale?: number
    moved?: boolean
  } | null>(null)
  const item = items[index]
  const many = items.length > 1

  useEffect(() => {
    const d = dialog.current
    if (d && !d.open) d.showModal()
    // showModal would focus the first control, the zoom; the close button is the expected start.
    closer.current?.focus()
  }, [])
  // A new photograph starts whole and centred, and its place in the collection is read out.
  useLayoutEffect(() => {
    setScale(1)
    setOffset({ x: 0, y: 0 })
  }, [index])
  useEffect(() => {
    if (!item) return
    setAnnounced(`Photograph ${index + 1} of ${items.length}. ${item.date}. ${item.title}`)
    const thumb = strip.current?.children[index] as HTMLElement | undefined
    thumb?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' })
  }, [index, item, items.length])

  const go = useCallback(
    (by: number) => {
      if (!many) return
      onIndex((index + by + items.length) % items.length)
    },
    [index, items.length, many, onIndex],
  )
  /** Keeps an enlarged picture from being dragged out of its frame. */
  const clamp = useCallback((next: { x: number; y: number }, at: number) => {
    const box = stage.current?.getBoundingClientRect()
    if (!box || at <= 1) return { x: 0, y: 0 }
    const sx = (box.width * (at - 1)) / 2
    const sy = (box.height * (at - 1)) / 2
    return { x: Math.max(-sx, Math.min(sx, next.x)), y: Math.max(-sy, Math.min(sy, next.y)) }
  }, [])
  const zoomTo = useCallback(
    (next: number) => {
      const at = Math.max(1, Math.min(most, next))
      setScale(at)
      setOffset((o) => clamp({ x: (o.x * at) / scale, y: (o.y * at) / scale }, at))
    },
    [clamp, scale],
  )
  const zoomStep = (dir: 1 | -1) => {
    const next =
      dir > 0
        ? steps.find((s) => s > scale + 0.01)
        : [...steps].reverse().find((s) => s < scale - 0.01)
    zoomTo(next ?? (dir > 0 ? most : 1))
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      // Only the gallery closes: the place behind it stays open.
      e.preventDefault()
      e.stopPropagation()
      dialog.current?.close()
      return
    }
    if (e.key === 'Tab') {
      // Tab and Shift+Tab go round the gallery's own controls rather than out to the browser.
      const all = [
        ...(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]') ?? []),
      ].filter((el) => el.offsetParent !== null)
      const first = all[0]
      const last = all[all.length - 1]
      if (e.shiftKey && document.activeElement === first) (e.preventDefault(), last?.focus())
      else if (!e.shiftKey && document.activeElement === last) (e.preventDefault(), first?.focus())
      return
    }
    if (e.altKey || e.metaKey || e.ctrlKey) return
    if ((e.target as HTMLElement).closest('a') && e.key === 'Enter') return
    if (e.key === 'ArrowRight') (e.preventDefault(), go(1))
    else if (e.key === 'ArrowLeft') (e.preventDefault(), go(-1))
    else if (e.key === '+' || e.key === '=') (e.preventDefault(), zoomStep(1))
    else if (e.key === '-' || e.key === '_') (e.preventDefault(), zoomStep(-1))
    else if (e.key === '0') (e.preventDefault(), zoomTo(1))
  }

  function down(e: ReactPointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if ((e.target as HTMLElement).closest('button')) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    const all = [...pointers.current.values()]
    if (all.length === 2) {
      gesture.current = {
        x: 0,
        y: 0,
        ox: offset.x,
        oy: offset.y,
        spread: Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y),
        scale,
        moved: true,
      }
    } else gesture.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y }
  }
  function move(e: ReactPointerEvent) {
    const g = gesture.current
    if (!g || !pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const all = [...pointers.current.values()]
    if (all.length === 2 && g.spread && g.scale) {
      const spread = Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y)
      const at = Math.max(1, Math.min(most, (g.scale * spread) / g.spread))
      setScale(at)
      setOffset(clamp({ x: (g.ox * at) / g.scale, y: (g.oy * at) / g.scale }, at))
      return
    }
    const dx = e.clientX - g.x
    const dy = e.clientY - g.y
    if (Math.abs(dx) + Math.abs(dy) > 4) g.moved = true
    if (scale > 1) setOffset(clamp({ x: g.ox + dx, y: g.oy + dy }, scale))
  }
  function up(e: ReactPointerEvent) {
    const g = gesture.current
    pointers.current.delete(e.pointerId)
    if (pointers.current.size > 0) return
    gesture.current = null
    if (!g || g.spread) return
    // At full size a horizontal swipe moves to the next or previous photograph.
    const dx = e.clientX - g.x
    const dy = e.clientY - g.y
    if (scale === 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? 1 : -1)
  }

  // Ctrl and the wheel, which is also how a trackpad pinches, enlarges the picture.
  useEffect(() => {
    const el = stage.current
    if (!el) return
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      zoomTo(scale * Math.exp(-e.deltaY / 300))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [scale, zoomTo])

  if (!item) return null
  const broken = failed[item.id]
  return (
    <dialog
      ref={dialog}
      className="pvView"
      aria-labelledby={heading}
      onClose={onClose}
      onKeyDown={onKeyDown}
      data-gallery
    >
      <div className="pvTop">
        <div className="pvTitle">
          <h2 id={heading}>{title}</h2>
          <p>
            {many ? (
              <>
                Photograph <b>{index + 1}</b> of {items.length}
              </>
            ) : (
              'One photograph'
            )}
          </p>
        </div>
        <div className="pvZoom" role="group" aria-label="Zoom">
          <button
            onClick={() => zoomStep(-1)}
            disabled={scale <= 1 || broken}
            aria-label="Zoom out"
          >
            <Minus size={20} aria-hidden="true" />
          </button>
          <output aria-label="Zoom level">{Math.round(scale * 100)}%</output>
          <button
            onClick={() => zoomStep(1)}
            disabled={scale >= most || broken}
            aria-label="Zoom in"
          >
            <Plus size={20} aria-hidden="true" />
          </button>
          <button onClick={() => zoomTo(1)} disabled={scale === 1} aria-label="Reset zoom">
            <RotateCcw size={18} aria-hidden="true" />
          </button>
        </div>
        <button
          ref={closer}
          className="pvClose"
          onClick={() => dialog.current?.close()}
          aria-label="Close photographs"
        >
          <X size={26} aria-hidden="true" />
        </button>
      </div>

      <div
        ref={stage}
        className={'pvStage' + (scale > 1 ? ' zoomed' : '')}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onDoubleClick={(e) => {
          if ((e.target as HTMLElement).closest('button') || broken) return
          zoomTo(scale > 1 ? 1 : 2)
        }}
      >
        {broken ? (
          <div className="pvMissing" role="img" aria-label={item.alt}>
            <p>This photograph could not be loaded here.</p>
            <p>
              Its description and archive record are below
              {item.source ? ', and the archive still has it' : ''}.
            </p>
          </div>
        ) : (
          <img
            key={item.id}
            src={item.src}
            srcSet={item.srcSet}
            sizes="100vw"
            alt={item.alt}
            referrerPolicy="no-referrer"
            draggable={false}
            decoding="async"
            style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})` }}
            ref={(node) => {
              // An image that failed before the handler was attached is caught here.
              if (node?.complete && node.naturalWidth === 0 && node.currentSrc)
                setFailed((f) => ({ ...f, [item.id]: true }))
            }}
            onError={() => setFailed((f) => ({ ...f, [item.id]: true }))}
          />
        )}
        {many && (
          <>
            <button
              className="pvStep previous"
              onClick={() => go(-1)}
              aria-label="Previous photograph"
            >
              <ChevronLeft size={30} aria-hidden="true" />
            </button>
            <button className="pvStep next" onClick={() => go(1)} aria-label="Next photograph">
              <ChevronRight size={30} aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      <div className="pvCaption" data-asset={item.id}>
        <p className="pvDate">
          {item.date}
          {item.note && <span> · {item.note}</span>}
        </p>
        <p className="pvText">{item.title}</p>
        <p className="pvCredit">
          {item.creator && (
            <>
              <span>Photograph by {item.creator}</span>
              <br />
            </>
          )}
          <span>{item.credit}</span>
          {item.rights &&
            (item.rightsHref ? (
              <>
                <br />
                <a href={item.rightsHref} target="_blank" rel="license noreferrer">
                  Licence: {item.rights}
                </a>
              </>
            ) : (
              !item.credit.includes(item.rights) && <span>{' · ' + item.rights}</span>
            ))}
          {item.page && (
            <>
              <br />
              <a href={item.page}>Its page in the project archive</a>
            </>
          )}
          {item.source && (
            <>
              <br />
              <a href={item.source} target="_blank" rel="noreferrer">
                {item.sourceLabel ?? 'See the original at the archive'}{' '}
                <ArrowUpRight size={13} aria-hidden="true" />
              </a>
            </>
          )}
        </p>
      </div>

      {many && (
        <ol className="pvThumbs" ref={strip} aria-label="All photographs">
          {items.map((p, i) => (
            <li key={p.id}>
              <button
                onClick={() => onIndex(i)}
                aria-current={i === index ? 'true' : undefined}
                aria-label={`Photograph ${i + 1}: ${p.date}, ${p.title}`}
              >
                {failed['thumb:' + p.id] ? (
                  <span className="pvThumbMissing" aria-hidden="true">
                    {p.date.match(/\d{4}/)?.[0] ?? ''}
                  </span>
                ) : (
                  <img
                    src={p.thumb ?? p.src}
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    draggable={false}
                    onError={() => setFailed((f) => ({ ...f, ['thumb:' + p.id]: true }))}
                  />
                )}
              </button>
            </li>
          ))}
        </ol>
      )}
      <p className="visuallyHidden" aria-live="polite" aria-atomic="true">
        {announced}
      </p>
    </dialog>
  )
}
