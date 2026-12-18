'use client'
// The parcel map on /values: 2,126 county parcel outlines of 2026 on a 2D canvas, coloured by one
// lens at a time. A base canvas holds the fills and is redrawn only when the lens, the scope or the
// view changes; a second canvas on top carries hover, the open parcel and a picked street.
// Outlines are today's (2026) lines and are never shown as earlier footprints.
import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Minus, Plus, Maximize2, SlidersHorizontal, X } from 'lucide-react'
import {
  type Family,
  type Filters,
  type LensId,
  type Parcel,
  type Polygon,
  type Scope,
  eras,
  eraLabel,
  familyLabels,
  fillOf,
  inScope,
  legendOf,
  lenses,
  money,
  toLocal,
  QUIET,
} from '@/content/property-values'
import { useValues } from './provider'

const WATER = '#e2eae8'
const LAND = '#f0ecdf'
const EDGE = '#faf8f0'
const INK = '#103f3b'
const OUT = '#f3f1e8'
const WITHHELD = '#f6f4ec'

type Shape = {
  folio?: string
  rings: Float64Array[]
  box: [number, number, number, number]
  path: Path2D
}
type View = { k: number; x: number; y: number }

function buildShape(polys: Polygon[], folio?: string): Shape {
  const rings: Float64Array[] = []
  const path = new Path2D()
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const poly of polys)
    for (const ring of poly) {
      const arr = new Float64Array(ring.length * 2)
      ring.forEach(([lon, lat], i) => {
        const [x, y] = toLocal(lon, lat)
        arr[i * 2] = x
        arr[i * 2 + 1] = y
        if (i === 0) path.moveTo(x, y)
        else path.lineTo(x, y)
        box[0] = Math.min(box[0], x)
        box[1] = Math.min(box[1], y)
        box[2] = Math.max(box[2], x)
        box[3] = Math.max(box[3], y)
      })
      path.closePath()
      rings.push(arr)
    }
  return { folio, rings, box, path }
}

/** Even-odd point in polygon over every ring, holes included. */
function contains(shape: Shape, x: number, y: number) {
  const [x0, y0, x1, y1] = shape.box
  if (x < x0 || x > x1 || y < y0 || y > y1) return false
  let inside = false
  for (const r of shape.rings)
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const xi = r[i]
      const yi = r[i + 1]
      const xj = r[j]
      const yj = r[j + 1]
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
    }
  return inside
}

const CELL = 60
const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function ParcelMap() {
  const { parcels, byFolio, shapes, failed, selected, open, street, showStreet, reveal } = useValues()
  const [lens, setLens] = useState<LensId>('value')
  const [scope, setScope] = useState<Scope>('all')
  const [filters, setFilters] = useState<Filters>({ families: [], eras: [] })
  const [menu, setMenu] = useState<'more' | 'filter' | null>(null)
  const [hover, setHover] = useState<{ folio: string; x: number; y: number } | null>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [view, setView] = useState<View | null>(null)
  const [hint, setHint] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const section = useRef<HTMLDivElement>(null)
  const base = useRef<HTMLCanvasElement>(null)
  const over = useRef<HTMLCanvasElement>(null)
  const fit = useRef<View | null>(null)
  const anim = useRef(0)

  // ── Geometry, once ────────────────────────────────────────────────────────
  const geo = useMemo(() => {
    if (!shapes) return null
    const list = shapes.features.map((f) =>
      buildShape(f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates, f.properties.folio),
    )
    const island = buildShape([shapes.island])
    const grid = new Map<string, number[]>()
    list.forEach((s, i) => {
      for (let gx = Math.floor(s.box[0] / CELL); gx <= Math.floor(s.box[2] / CELL); gx++)
        for (let gy = Math.floor(s.box[1] / CELL); gy <= Math.floor(s.box[3] / CELL); gy++) {
          const key = gx + ',' + gy
          const cell = grid.get(key)
          if (cell) cell.push(i)
          else grid.set(key, [i])
        }
    })
    const index = new Map(list.flatMap((s, i) => (s.folio ? [[s.folio, i] as const] : [])))
    return { list, island, grid, index }
  }, [shapes])

  const hit = (mx: number, my: number): Shape | null => {
    if (!geo) return null
    const cell = geo.grid.get(Math.floor(mx / CELL) + ',' + Math.floor(my / CELL))
    if (!cell) return null
    for (const i of cell) if (contains(geo.list[i], mx, my)) return geo.list[i]
    return null
  }

  // ── Size and the fitted view ──────────────────────────────────────────────
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize({ w: Math.round(width), h: Math.round(height) })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    if (!geo || !size.w) return
    const [x0, y0, x1, y1] = geo.island.box
    const pad = size.w < 600 ? 14 : 30
    const k = Math.min((size.w - pad * 2) / (x1 - x0), (size.h - pad * 2) / (y1 - y0))
    const f = { k, x: size.w / 2 - ((x0 + x1) / 2) * k, y: size.h / 2 + ((y0 + y1) / 2) * k }
    fit.current = f
    setView((v) => (v && v.k > f.k * 1.01 ? v : f))
  }, [geo, size.w, size.h])

  const toMetres = (px: number, py: number, v: View) => [(px - v.x) / v.k, (v.y - py) / v.k] as const

  const animateTo = (target: View) => {
    cancelAnimationFrame(anim.current)
    if (!view || reduced()) return setView(target)
    const from = view
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 420)
      const e = 1 - (1 - t) ** 3
      setView({ k: from.k + (target.k - from.k) * e, x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e })
      if (t < 1) anim.current = requestAnimationFrame(step)
    }
    anim.current = requestAnimationFrame(step)
  }
  const zoomAt = (factor: number, px = size.w / 2, py = size.h / 2) => {
    if (!view || !fit.current) return
    const k = Math.max(fit.current.k, Math.min(fit.current.k * 24, view.k * factor))
    const f = k / view.k
    setView({ k, x: px - (px - view.x) * f, y: py - (py - view.y) * f })
  }

  // Centre an opened parcel in the part of the map the dossier leaves clear.
  useEffect(() => {
    if (!selected || !fit.current || !size.w) return
    const [x, y] = toLocal(selected.lon, selected.lat)
    // On a phone the sheet covers the lower part of the screen: keep the lot in the upper third.
    const sheet = window.innerWidth <= 900
    const k = Math.max(view?.k ?? 0, fit.current.k * 3.2)
    const cx = size.w / 2
    const cy = sheet ? size.h * 0.32 : size.h / 2
    animateTo({ k, x: cx - x * k, y: cy + y * k })
  }, [selected?.folio, size.w])

  // A street picked in the leaderboard: frame its lots.
  useEffect(() => {
    if (!street || !geo || !parcels || !fit.current || !size.w) return
    const box = [Infinity, Infinity, -Infinity, -Infinity]
    for (const p of parcels) {
      const i = p.street === street ? geo.index.get(p.folio) : undefined
      if (i == null) continue
      const b = geo.list[i].box
      box[0] = Math.min(box[0], b[0])
      box[1] = Math.min(box[1], b[1])
      box[2] = Math.max(box[2], b[2])
      box[3] = Math.max(box[3], b[3])
    }
    if (!Number.isFinite(box[0])) return
    const pad = 40
    const k = Math.max(
      fit.current.k,
      Math.min(fit.current.k * 8, (size.w - pad * 2) / (box[2] - box[0]), (size.h - pad * 2) / (box[3] - box[1])),
    )
    animateTo({ k, x: size.w / 2 - ((box[0] + box[2]) / 2) * k, y: size.h / 2 + ((box[1] + box[3]) / 2) * k })
  }, [street, geo, parcels, size.w])

  useEffect(() => {
    if (!reveal) return
    // On a phone the sheet takes the lower part of the screen, so the map itself goes to the top.
    const target = window.innerWidth <= 900 ? box.current : section.current
    target?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' })
  }, [reveal])

  // ── Drawing ───────────────────────────────────────────────────────────────
  const fills = useMemo(() => {
    if (!geo) return null
    return geo.list.map((s) => {
      if (!s.folio) return { fill: WITHHELD, in: false, withheld: true }
      const p = byFolio.get(s.folio)
      if (!p) return { fill: QUIET, in: false, withheld: false }
      const ok = inScope(p, scope, filters)
      return { fill: ok ? (fillOf(p, lens) ?? QUIET) : OUT, in: ok, withheld: false }
    })
  }, [geo, byFolio, lens, scope, filters])

  useEffect(() => {
    const c = base.current
    if (!c || !geo || !view || !fills || !size.w) return
    const dpr = window.devicePixelRatio || 1
    c.width = size.w * dpr
    c.height = size.h * dpr
    const ctx = c.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.fillStyle = WATER
    ctx.fillRect(0, 0, size.w, size.h)
    ctx.setTransform(view.k * dpr, 0, 0, -view.k * dpr, view.x * dpr, view.y * dpr)
    ctx.fillStyle = LAND
    ctx.fill(geo.island.path, 'evenodd')
    const line = 0.7 / view.k
    ctx.lineJoin = 'round'
    ctx.strokeStyle = EDGE
    ctx.lineWidth = Math.min(line * Math.sqrt(view.k / fit.current!.k), 1.6 / view.k)
    geo.list.forEach((s, i) => {
      ctx.fillStyle = fills[i].fill
      ctx.fill(s.path, 'evenodd')
      ctx.stroke(s.path)
    })
    // Withheld outlines: a fine dashed edge, nothing else.
    ctx.setLineDash([2 / view.k, 2 / view.k])
    ctx.strokeStyle = '#b9b9ab'
    ctx.lineWidth = 0.8 / view.k
    geo.list.forEach((s, i) => fills[i].withheld && ctx.stroke(s.path))
    ctx.setLineDash([])
  }, [geo, view, fills, size])

  useEffect(() => {
    const c = over.current
    if (!c || !geo || !view || !size.w) return
    const dpr = window.devicePixelRatio || 1
    c.width = size.w * dpr
    c.height = size.h * dpr
    const ctx = c.getContext('2d')!
    ctx.setTransform(view.k * dpr, 0, 0, -view.k * dpr, view.x * dpr, view.y * dpr)
    ctx.lineJoin = 'round'
    const outline = (folio: string, width: number, color = INK, halo = false) => {
      const i = geo.index.get(folio)
      if (i == null) return false
      if (halo) {
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = (width + 3) / view.k
        ctx.stroke(geo.list[i].path)
      }
      ctx.strokeStyle = color
      ctx.lineWidth = width / view.k
      ctx.stroke(geo.list[i].path)
      return true
    }
    if (street && parcels) {
      // Lots on other streets step back; the street's lots keep their colour, outlined.
      ctx.save()
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = 'rgba(250, 248, 240, 0.62)'
      ctx.fillRect(0, 0, size.w, size.h)
      ctx.restore()
      for (const p of parcels)
        if (p.street === street) {
          const i = geo.index.get(p.folio)
          if (i == null) continue
          const f = fillOf(p, lens) ?? QUIET
          ctx.fillStyle = inScope(p, scope, filters) ? f : OUT
          ctx.fill(geo.list[i].path, 'evenodd')
          ctx.strokeStyle = INK
          ctx.lineWidth = 1.2 / view.k
          ctx.stroke(geo.list[i].path)
        }
    }
    if (hover && hover.folio !== selected?.folio) outline(hover.folio, 1.6)
    if (selected && !outline(selected.folio, 3, INK, true)) {
      // A condominium unit has no outline of its own: a ring at its recorded centroid.
      const [x, y] = toLocal(selected.lon, selected.lat)
      ctx.beginPath()
      ctx.arc(x, y, 7 / view.k, 0, Math.PI * 2)
      ctx.lineWidth = 5 / view.k
      ctx.strokeStyle = '#ffffff'
      ctx.stroke()
      ctx.lineWidth = 2.4 / view.k
      ctx.strokeStyle = INK
      ctx.stroke()
    }
  }, [geo, view, size, hover, selected, street, parcels, lens, scope, filters])

  // ── Pointer ───────────────────────────────────────────────────────────────
  const drag = useRef<{ x: number; y: number; moved: boolean; view: View } | null>(null)
  const touches = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ d: number; view: View; cx: number; cy: number } | null>(null)
  const zoomed = !!(view && fit.current && view.k > fit.current.k * 1.02)

  const local = (e: { clientX: number; clientY: number }) => {
    const r = over.current!.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top] as const
  }
  const onPointerDown = (e: React.PointerEvent) => {
    if (!view) return
    const [x, y] = local(e)
    if (e.pointerType === 'touch') {
      touches.current.set(e.pointerId, { x, y })
      if (touches.current.size === 2) {
        const [a, b] = [...touches.current.values()]
        pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), view, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }
        drag.current = null
        return
      }
    }
    drag.current = { x, y, moved: false, view }
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
  }
  const onPointerMove = (e: React.PointerEvent) => {
    if (!view) return
    const [x, y] = local(e)
    if (e.pointerType === 'touch' && touches.current.has(e.pointerId)) {
      touches.current.set(e.pointerId, { x, y })
      if (pinch.current && touches.current.size === 2) {
        const [a, b] = [...touches.current.values()]
        const p = pinch.current
        const k = Math.max(fit.current!.k, Math.min(fit.current!.k * 24, (p.view.k * Math.hypot(a.x - b.x, a.y - b.y)) / p.d))
        const cx = (a.x + b.x) / 2
        const cy = (a.y + b.y) / 2
        const f = k / p.view.k
        setView({ k, x: cx - (p.cx - p.view.x) * f, y: cy - (p.cy - p.view.y) * f })
        return
      }
    }
    const d = drag.current
    if (d) {
      if (Math.hypot(x - d.x, y - d.y) > 4) d.moved = true
      // At the whole-island view a finger scrolls the page; a mouse or a zoomed map pans.
      if (d.moved && (e.pointerType !== 'touch' || zoomed)) setView({ ...d.view, x: d.view.x + x - d.x, y: d.view.y + y - d.y })
      setHover(null)
      return
    }
    if (e.pointerType === 'mouse') {
      const [mx, my] = toMetres(x, y, view)
      const s = hit(mx, my)
      setHover(s?.folio ? { folio: s.folio, x, y } : null)
    }
  }
  const onPointerUp = (e: React.PointerEvent) => {
    touches.current.delete(e.pointerId)
    if (touches.current.size < 2) pinch.current = null
    const d = drag.current
    drag.current = null
    if (!d || d.moved || !view) return
    const [x, y] = local(e)
    const [mx, my] = toMetres(x, y, view)
    const s = hit(mx, my)
    if (s?.folio && byFolio.has(s.folio)) open(s.folio)
  }
  useEffect(() => {
    const el = over.current
    if (!el) return
    let timer = 0
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) {
        setHint(true)
        clearTimeout(timer)
        timer = window.setTimeout(() => setHint(false), 1400)
        return
      }
      e.preventDefault()
      const r = el.getBoundingClientRect()
      zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top)
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  })

  // ── Legend counts ─────────────────────────────────────────────────────────
  const shown = useMemo(
    () => ({
      teardown: parcels?.filter((p) => p.teardown).length ?? 0,
      permits: parcels?.filter((p) => p.demolition != null).length ?? 0,
    }),
    [parcels],
  )
  const legend = legendOf(lens, shown)
  const hovered = hover ? byFolio.get(hover.folio) : null
  const streetCount = street && parcels ? parcels.filter((p) => p.street === street && p.family === 'sf').length : 0
  const active = filters.families.length + filters.eras.length
  const more = lens === 'era' || lens === 'permits'
  const toggle = <T extends Family | string>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  return (
    <div className={'valuesMap' + (selected ? ' withDrawer' : '')} ref={section}>
      <div className="mapToolbar" role="toolbar" aria-label="Map lens and scope">
        <div className="lensGroup" role="group" aria-label="Colour the map by">
          {(['value', 'ppsf', 'teardown'] as const).map((id) => (
            <button key={id} className="pill" aria-pressed={lens === id} onClick={() => setLens(id)}>
              {lenses[id].label}
            </button>
          ))}
          <div className="popWrap">
            <button
              className="pill quiet"
              aria-expanded={menu === 'more'}
              aria-pressed={more}
              onClick={() => setMenu(menu === 'more' ? null : 'more')}
            >
              {more ? lenses[lens].label : 'More views'} <ChevronDown size={15} aria-hidden="true" />
            </button>
            {menu === 'more' && (
              <div className="popover" role="group" aria-label="More views">
                <button aria-pressed={lens === 'era'} onClick={() => (setLens('era'), setMenu(null))}>
                  Era built
                </button>
                <button aria-pressed={lens === 'permits'} onClick={() => (setLens('permits'), setMenu(null))}>
                  Post-Helene permits ({shown.permits})
                </button>
              </div>
            )}
          </div>
        </div>
        <span className="toolbarRule" aria-hidden="true" />
        <div className="lensGroup" role="group" aria-label="Show">
          {(['all', 'waterfront', 'interior'] as const).map((id) => (
            <button key={id} className="pill" aria-pressed={scope === id} onClick={() => setScope(id)}>
              {id === 'all' ? 'All' : id === 'waterfront' ? 'Waterfront' : 'Interior'}
            </button>
          ))}
          <div className="popWrap">
            <button className="pill quiet" aria-expanded={menu === 'filter'} onClick={() => setMenu(menu === 'filter' ? null : 'filter')}>
              <SlidersHorizontal size={15} aria-hidden="true" /> Filter{active ? ' · ' + active : ''}
            </button>
            {menu === 'filter' && (
              <div className="popover filter">
                <fieldset>
                  <legend>Land use</legend>
                  {(Object.keys(familyLabels) as Family[]).map((f) => (
                    <label key={f}>
                      <input
                        type="checkbox"
                        checked={filters.families.includes(f)}
                        onChange={() => setFilters({ ...filters, families: toggle(filters.families, f) })}
                      />
                      {familyLabels[f]}
                    </label>
                  ))}
                </fieldset>
                <fieldset>
                  <legend>Era built</legend>
                  {[...eras].reverse().map((era) => (
                    <label key={era}>
                      <input type="checkbox" checked={filters.eras.includes(era)} onChange={() => setFilters({ ...filters, eras: toggle(filters.eras, era) })} />
                      {eraLabel(era)}
                    </label>
                  ))}
                </fieldset>
                <div className="popoverFoot">
                  <button onClick={() => setFilters({ families: [], eras: [] })} disabled={!active}>
                    Clear
                  </button>
                  <button className="done" onClick={() => setMenu(null)}>
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mapLegend" aria-label={lenses[lens].label + ' legend'}>
        <ul>
          {legend.map((item) => (
            <li key={item.label}>
              <i style={{ background: item.color }} aria-hidden="true" />
              {item.label}
            </li>
          ))}
        </ul>
        {street && (
          <button className="streetChip" onClick={() => showStreet(null)} aria-label={'Stop highlighting ' + street}>
            {street} · {streetCount} homes <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className={'mapCanvas' + (zoomed ? ' zoomed' : '')} ref={box}>
        <canvas ref={base} aria-hidden="true" style={{ width: size.w, height: size.h }} />
        <canvas
          ref={over}
          role="img"
          aria-label={`Map of ${parcels?.length ?? 2101} Davis Islands parcels coloured by ${lenses[lens].label.toLowerCase()}. Use the address search to open any parcel.`}
          style={{ width: size.w, height: size.h }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={(e) => {
            touches.current.delete(e.pointerId)
            drag.current = null
            pinch.current = null
          }}
          onPointerLeave={() => setHover(null)}
        />
        {!geo && <p className="mapStatus">{failed ? 'The parcel map could not load. The address search and tables below still work.' : 'Drawing 2,126 parcels…'}</p>}
        {hovered && hover && (
          <div className="vMapTip" style={{ left: Math.min(hover.x + 14, size.w - 220), top: Math.max(hover.y - 12, 6) }} aria-hidden="true">
            <strong>{hovered.address ?? 'No street number'}</strong>
            <span>{money(hovered.value)} · 2026 market value</span>
            <span>{hovered.built ? 'Built ' + hovered.built : hovered.use}</span>
          </div>
        )}
        <div className="mapZoom">
          <button aria-label="Zoom in" onClick={() => zoomAt(1.6)}>
            <Plus size={18} />
          </button>
          <button aria-label="Zoom out" onClick={() => zoomAt(1 / 1.6)} disabled={!zoomed}>
            <Minus size={18} />
          </button>
          <button aria-label="Show the whole island" onClick={() => fit.current && animateTo(fit.current)} disabled={!zoomed}>
            <Maximize2 size={16} />
          </button>
        </div>
        <p className={'mapHint' + (hint ? ' isOn' : '')} aria-hidden="true">
          Hold Ctrl or ⌘ and scroll to zoom
        </p>
        <p className="mapCredit">
          Parcels: Hillsborough County Property Appraiser, 2026 · Shoreline © OpenStreetMap contributors
        </p>
      </div>
      <p className="vMapNote">
        Today’s parcel lines, for every view. Dashed outlines are the 25 parcels whose address the county withholds; they carry no figures here. Condominium
        units have no outline of their own and are found by address.
      </p>
    </div>
  )
}
