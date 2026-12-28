'use client'
// A map on the page and the same map large: drag it, pinch it, or use the buttons and the keys.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as Press } from 'react'
import { LocateFixed, Maximize2, Minus, Plus, X } from 'lucide-react'
import { metres } from '@/content/tour/ground'
import { fitted, Plan, type Me, type Scene, type Size, type View } from './plan'
import type { Where } from './where'

const credit = (
  <a className="mapCredit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
    © OpenStreetMap
  </a>
)
const meOf = (where?: Where): Me | null => (where?.fix ? { at: metres(where.fix.at), within: where.fix.within } : null)

function useSize(first: Size): [React.RefObject<HTMLDivElement | null>, Size, boolean] {
  const ref = useRef<HTMLDivElement>(null),
    [size, setSize] = useState(first),
    [ready, setReady] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => {
      const { width, height } = el.getBoundingClientRect()
      if (width > 0 && height > 0) setSize((s) => (Math.abs(s.w - width) < 0.5 && Math.abs(s.h - height) < 0.5 ? s : { w: width, h: height }))
    }
    read()
    setReady(true)
    const watch = new ResizeObserver(read)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  return [ref, size, ready]
}

export function TourMapFrame({ scene, label, where, className = '', first = { w: 358, h: 300 } }: { scene: Scene; label: string; where?: Where; className?: string; first?: Size }) {
  const [frame, size, ready] = useSize(first),
    [open, setOpen] = useState(false),
    opener = useRef<HTMLButtonElement>(null)
  return (
    <div className={'tourMap ' + className}>
      <div className="mapFrame" ref={frame}>
        <Plan scene={scene} view={fitted(scene, size)} size={size} me={meOf(where)} detail={ready} />
        <button ref={opener} type="button" className="mapOpen" onClick={() => setOpen(true)} aria-label={'Enlarge the map: ' + label}>
          <span aria-hidden="true">
            <Maximize2 size={18} />
          </span>
        </button>
        {credit}
      </div>
      {open && (
        <LargeMap
          scene={scene}
          label={label}
          where={where}
          onClose={() => {
            setOpen(false)
            opener.current?.focus({ preventScroll: true })
          }}
        />
      )}
    </div>
  )
}

const LEAST = 0.12,
  MOST = 9
function LargeMap({ scene, label, where, onClose }: { scene: Scene; label: string; where?: Where; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null),
    shut = useRef<HTMLButtonElement>(null)
  const [frame, size, ready] = useSize({ w: 390, h: 700 })
  const [moved, setMoved] = useState<View | null>(null)
  const view = moved ?? fitted(scene, size, 56)
  const now = useRef(view)
  now.current = view
  useEffect(() => {
    const el = dialog.current
    if (el && !el.open) el.showModal()
    // The first thing in it is the link to OpenStreetMap, where a second press of Enter would leave the page.
    shut.current?.focus()
  }, [])

  // Zooms about a place in the window, so that what is under the fingers stays there.
  const zoom = useCallback(
    (by: number, x = size.w / 2, y = size.h / 2) => {
      const v = now.current,
        k = Math.min(MOST, Math.max(LEAST, v.k * by))
      const gx = v.x + (x - size.w / 2) / v.k,
        gy = v.y - (y - size.h / 2) / v.k
      // Kept at once: the second finger's move, or the next turn of the wheel, comes before the map is drawn again.
      now.current = { k, x: gx - (x - size.w / 2) / k, y: gy + (y - size.h / 2) / k }
      setMoved(now.current)
    },
    [size],
  )
  const pan = (dx: number, dy: number) => {
    const v = now.current
    const next = { k: v.k, x: v.x - dx / v.k, y: v.y + dy / v.k }
    now.current = next
    setMoved(next)
  }
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const last = useRef(0)
  // Where a single finger came down, until it moves or a second one joins it. Only a still finger taps.
  const tap = useRef<{ x: number; y: number } | null>(null)
  function down(e: Press) {
    if ((e.target as Element).closest('button, a')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    tap.current = fingers.current.size === 1 ? { x: e.clientX, y: e.clientY } : null
  }
  function move(e: Press) {
    const was = fingers.current.get(e.pointerId)
    if (!was) return
    if (tap.current && Math.hypot(e.clientX - tap.current.x, e.clientY - tap.current.y) > 8) tap.current = null
    const others = [...fingers.current.entries()].filter(([id]) => id !== e.pointerId)
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (!others.length) return pan(e.clientX - was.x, e.clientY - was.y)
    const box = frame.current!.getBoundingClientRect(),
      other = others[0][1]
    const before = Math.hypot(was.x - other.x, was.y - other.y),
      after = Math.hypot(e.clientX - other.x, e.clientY - other.y)
    pan((e.clientX - was.x) / 2, (e.clientY - was.y) / 2)
    if (before > 0) zoom(after / before, (e.clientX + other.x) / 2 - box.left, (e.clientY + other.y) / 2 - box.top)
  }
  function up(e: Press) {
    const was = fingers.current.delete(e.pointerId)
    if (!was || e.type === 'pointercancel') return
    if (!tap.current) {
      last.current = 0
      return
    }
    const box = frame.current!.getBoundingClientRect()
    if (e.pointerType === 'touch' && e.isPrimary && e.timeStamp - last.current < 300) zoom(1.8, e.clientX - box.left, e.clientY - box.top)
    last.current = e.timeStamp
  }
  // React listens to the wheel passively; this one has to hold the page still.
  useEffect(() => {
    const el = frame.current
    if (!el) return
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const box = el.getBoundingClientRect()
      zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022)), e.clientX - box.left, e.clientY - box.top)
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [frame, zoom])

  return (
    <dialog
      ref={dialog}
      className="mapLarge"
      aria-label={label}
      onClose={onClose}
      onKeyDown={(e) => {
        const step = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key]
        if (step) {
          e.preventDefault()
          pan(step[0], step[1])
        } else if (e.key === '+' || e.key === '=') zoom(1.5)
        else if (e.key === '-') zoom(1 / 1.5)
      }}
    >
      <div className="mapLargeFrame" ref={frame} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <Plan scene={scene} view={view} size={size} me={meOf(where)} detail={ready} />
        {credit}
      </div>
      <div className="mapTools">
        <button ref={shut} type="button" onClick={() => dialog.current?.close()} aria-label="Close the map">
          <X size={22} aria-hidden="true" />
        </button>
        <button type="button" onClick={() => zoom(1.6)} aria-label="Zoom in">
          <Plus size={22} aria-hidden="true" />
        </button>
        <button type="button" onClick={() => zoom(1 / 1.6)} aria-label="Zoom out">
          <Minus size={22} aria-hidden="true" />
        </button>
        {where?.fix && (
          <button
            type="button"
            onClick={() => {
              const [x, y] = metres(where.fix!.at)
              setMoved({ ...now.current, x, y })
            }}
            aria-label="Center on where I am"
          >
            <LocateFixed size={21} aria-hidden="true" />
          </button>
        )}
      </div>
    </dialog>
  )
}
