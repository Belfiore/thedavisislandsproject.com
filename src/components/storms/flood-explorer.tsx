'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Play, Pause } from 'lucide-react'
import {
  record,
  shareAt,
  acresAt,
  feet,
  percent,
  easternTime,
  ticks,
  scale,
  islandGauge,
} from '@/content/storms'
import { useWidth, Tip } from './chart'
import { LayerTag } from './common'

const { flood, nfip } = record
const raster = flood.raster
const min = 1
const max = 10
// Paint, as RGB. Island land not yet reached, water from the bay over it, open bay, other land.
const paint = {
  land: [233, 225, 200],
  flooded: [63, 127, 174],
  bay: [214, 226, 228],
  other: [222, 220, 210],
}
const presets = [...nfip.ladder.map((s) => ({ name: `${s.name} ${s.year}`, level: s.level }))].sort(
  (a, b) => a.level - b.level,
)

// Helene at East Bay, noon September 26 to noon September 27, Eastern time.
const hours = record.hourly.helene
const playFrom = hours.times.indexOf('2024-09-26T16:00:00Z')
const playTo = hours.times.indexOf('2024-09-27T16:00:00Z')
const helenePeak = record.peaks.find(
  (p) => p.storm === 'helene' && p.station === record.islandGauge,
)!

export function FloodExplorer() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const cells = useRef<Uint8ClampedArray | null>(null)
  const [ready, setReady] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [level, setLevel] = useState(helenePeak.max)
  const [clock, setClock] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const frame = useRef(0)

  // Read the threshold of every cell once.
  useEffect(() => {
    const image = new Image()
    image.onload = () => {
      const scratch = document.createElement('canvas')
      scratch.width = raster.width
      scratch.height = raster.height
      const context = scratch.getContext('2d', { willReadFrequently: true })
      if (!context) return setReady('failed')
      context.drawImage(image, 0, 0)
      const rgba = context.getImageData(0, 0, raster.width, raster.height).data
      const values = new Uint8ClampedArray(raster.width * raster.height)
      for (let i = 0; i < values.length; i++) values[i] = rgba[i * 4]
      cells.current = values
      setReady('ready')
    }
    image.onerror = () => setReady('failed')
    image.src = raster.src
  }, [])

  const draw = useCallback((at: number) => {
    const values = cells.current
    const context = canvas.current?.getContext('2d')
    if (!values || !context) return
    const out = context.createImageData(raster.width, raster.height)
    const limit = Math.round(at * 10)
    let reached = 0
    for (let i = 0; i < values.length; i++) {
      const v = values[i]
      const colour =
        v === 0
          ? paint.bay
          : v === 255
            ? paint.other
            : v <= limit
              ? (reached++, paint.flooded)
              : paint.land
      out.data[i * 4] = colour[0]
      out.data[i * 4 + 1] = colour[1]
      out.data[i * 4 + 2] = colour[2]
      out.data[i * 4 + 3] = 255
    }
    context.putImageData(out, 0, 0)
    canvas.current!.dataset.reached = String(reached)
  }, [])

  useEffect(() => {
    if (ready === 'ready') draw(level)
  }, [ready, level, draw])

  // Play Helene's night at East Bay: a day of hourly readings in about twelve seconds.
  useEffect(() => {
    if (!playing) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const span = playTo - playFrom
    const duration = 12000
    const start = performance.now()
    let last = -1
    const tick = (now: number) => {
      const f = Math.min(1, (now - start) / duration)
      // With reduced motion the water moves in whole hours, not in between.
      const position = reduce ? Math.floor(f * span) : f * span
      const i = Math.min(playFrom + Math.floor(position), playTo)
      const j = Math.min(i + 1, playTo)
      const part = position - Math.floor(position)
      const series = hours.series[record.islandGauge].level
      const value = series[i] + (series[j] - series[i]) * part
      if (reduce && i === last && f < 1) return void (frame.current = requestAnimationFrame(tick))
      last = i
      setLevel(+value.toFixed(2))
      setClock(new Date(Date.parse(hours.times[i]) + part * 3600000).toISOString())
      if (f < 1) frame.current = requestAnimationFrame(tick)
      else setPlaying(false)
    }
    frame.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame.current)
  }, [playing])

  const share = shareAt(level)
  const above = level - flood.ground.median
  const research = flood.levels.find((l) => Math.abs(l.level - level) < 0.006)
  return (
    <div className="floodExplorer">
      <div className="floodMap">
        <div className="canvasFrame" style={{ aspectRatio: `${raster.width} / ${raster.height}` }}>
          <canvas
            ref={canvas}
            width={raster.width}
            height={raster.height}
            role="img"
            aria-label={`Map of Davis Islands with modeled bay water at ${feet(level)} NAVD88: ${percent(share)} of the island's land reached.`}
          />
          {raster.landmarks.map((l) => (
            <span
              key={l.name}
              // A label right of centre hangs to the left of its point, so it stays inside the frame.
              className={'landmark' + (l.at[0] / raster.width > 0.6 ? ' west' : '')}
              style={{
                left: (l.at[0] / raster.width) * 100 + '%',
                top: (l.at[1] / raster.height) * 100 + '%',
              }}
            >
              {l.name}
            </span>
          ))}
          <span className="compass" aria-hidden>
            N ↑
          </span>
          {ready === 'loading' && <p className="mapState">Loading the flood map…</p>}
          {ready === 'failed' && (
            <p className="mapState">
              The flood map could not load. The figures beside it and the table below hold the same
              results.
            </p>
          )}
        </div>
        <ul className="legend" aria-label="Map key">
          <li>
            <i className="swatch flooded" /> Reached by bay water
          </li>
          <li>
            <i className="swatch land" /> Island land still dry
          </li>
          <li>
            <i className="swatch other" /> Mainland and Harbour Island (not modeled here)
          </li>
        </ul>
      </div>

      <div className="floodPanel">
        <label className="levelControl">
          <span>Bay water level</span>
          <output aria-live="off">{feet(level, 2)}</output>
          <small>
            NAVD88 · {feet(level - islandGauge.offset)} above high tide (MHHW) at East Bay
          </small>
          <input
            type="range"
            min={min}
            max={max}
            step={0.01}
            value={level}
            aria-label="Bay water level, feet NAVD88"
            aria-valuetext={`${feet(level)} NAVD88, ${percent(share)} of the island's land reached`}
            onChange={(e) => {
              setPlaying(false)
              setClock(null)
              setLevel(+(+e.target.value).toFixed(2))
            }}
          />
        </label>
        <div className="presets" role="group" aria-label="Peak water at East Bay">
          {presets.map((p) => (
            <button
              key={p.name}
              aria-pressed={!playing && Math.abs(level - p.level) < 0.005}
              onClick={() => {
                setPlaying(false)
                setClock(null)
                setLevel(p.level)
              }}
            >
              {p.name}
              <small>{feet(p.level)}</small>
            </button>
          ))}
        </div>
        <button className="play" onClick={() => setPlaying(!playing)} aria-pressed={playing}>
          {playing ? <Pause size={18} /> : <Play size={18} />}
          {playing ? 'Pause' : 'Play Helene’s night at East Bay'}
        </button>
        {clock && <p className="clock">{easternTime(clock)}</p>}

        <div className="readout">
          <p className="figure">{percent(share)}</p>
          <p>
            of the island’s land on this 4 m map is reached by water from the bay at {feet(level)},
            about {Math.round(acresAt(level))} of {Math.round(flood.landAcres)} acres.
          </p>
          {research && (
            <p className="minor">
              The research’s finer 2 m model gives {percent(research.share, 1)} at this level, with
              a median depth of {feet(research.depth.median)} over the ground reached.
            </p>
          )}
          <p className="minor">
            {above >= 0
              ? `The water stands ${feet(above)} above the island’s median ground.`
              : `The water is ${feet(-above)} below the island’s median ground of ${feet(flood.ground.median)}.`}
          </p>
        </div>
        <ShareCurve level={level} />
        <p className="modelNote">
          Modeled from tide gauge and 2025 lidar. Real water entered through low seawalls and drains
          and drained more slowly. <LayerTag layer="modeled" />
        </p>
      </div>
    </div>
  )
}

/** The share of island land reached as the bay rises, with each storm's peak marked. */
function ShareCurve({ level }: { level: number }) {
  const [box, width] = useWidth<HTMLDivElement>(360)
  const [hover, setHover] = useState<number | null>(null)
  const height = 170
  const m = { top: 12, right: 10, bottom: 30, left: 38 }
  const x = scale([min, max], [m.left, width - m.right])
  const y = scale([0, 1], [height - m.bottom, m.top])
  const points: [number, number][] = []
  for (let v = min * 10; v <= max * 10; v++) points.push([v / 10, flood.curve[v]])
  const line = points
    .map(([l, s], i) => (i ? 'L' : 'M') + x(l).toFixed(1) + ',' + y(s).toFixed(1))
    .join('')
  const area = line + `L${x(max)},${y(0)}L${x(min)},${y(0)}Z`
  const at = hover ?? level
  return (
    <figure className="shareCurve">
      <figcaption>Share of island land reached, by bay level (ft NAVD88)</figcaption>
      <div className="chartBox" ref={box}>
        <svg
          width={width}
          height={height}
          role="img"
          aria-label="Share of the island reached as the bay rises: under 2% below 4.5 feet, about half at 6 feet, 86% at 7 feet, 98% at 8 feet."
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            const v =
              min + ((e.clientX - r.left - m.left) / (width - m.left - m.right)) * (max - min)
            setHover(Math.max(min, Math.min(max, Math.round(v * 10) / 10)))
          }}
          onPointerLeave={() => setHover(null)}
        >
          {[0, 0.5, 1].map((s) => (
            <g key={s} className="grid">
              <line x1={m.left} x2={width - m.right} y1={y(s)} y2={y(s)} />
              <text x={m.left - 6} y={y(s) + 4} textAnchor="end">
                {s * 100}%
              </text>
            </g>
          ))}
          {ticks(min, max, 5).map((v) => (
            <text key={v} x={x(v)} y={height - m.bottom + 16} textAnchor="middle" className="axis">
              {v}
            </text>
          ))}
          <path d={area} className="wash" />
          <path d={line} className="observed" />
          {nfip.ladder.map((s) => (
            <line
              key={s.name}
              x1={x(s.level)}
              x2={x(s.level)}
              y1={height - m.bottom}
              y2={height - m.bottom + 5}
              className="stormTick"
            >
              <title>{`${s.name} ${s.year}: ${feet(s.level)}`}</title>
            </line>
          ))}
          <line x1={x(at)} x2={x(at)} y1={m.top} y2={height - m.bottom} className="crosshairLine" />
          <circle cx={x(at)} cy={y(shareAt(at))} r={4.5} className="peakDot" />
        </svg>
        {hover != null && (
          <Tip x={x(hover)} y={y(shareAt(hover))} width={width}>
            <strong>{percent(shareAt(hover))}</strong>
            <span>at {feet(hover, 1)} NAVD88</span>
          </Tip>
        )}
      </div>
    </figure>
  )
}
