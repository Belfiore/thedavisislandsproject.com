'use client'
import { useState } from 'react'
import {
  record,
  peak,
  stationById,
  easternTime,
  easternMonthDay,
  feet,
  overTide,
  ticks,
  scale,
  nearestHour,
} from '@/content/storms'
import { useWidth, Tip, stepKeys } from './chart'
import { ScrollRegion } from '@/components/scroll-region'

type StormKey = 'helene' | 'milton'
const label: Record<StormKey, string> = { helene: 'Helene', milton: 'Milton' }
// The island's ground above a normal high tide at East Bay, the gauge nearest it.
const ground = {
  p25: overTide(record.flood.ground.p25),
  median: overTide(record.flood.ground.median),
  p75: overTide(record.flood.ground.p75),
}

/** Every height here is in feet above a normal high tide at the gauge it was read at. */
export function GaugeChart() {
  const [storm, setStorm] = useState<StormKey>('helene')
  const [station, setStation] = useState(record.islandGauge)
  const [hour, setHour] = useState<number | null>(null)
  const [box, width] = useWidth<HTMLDivElement>()
  const data = record.hourly[storm]
  const { times, stations } = data
  const series = Object.fromEntries(
    stations.map((id) => {
      const above = (v: number) => overTide(v, stationById(id)!)
      const { level, tide, surge } = data.series[id]
      return [id, { level: level.map(above), tide: tide.map(above), surge }]
    }),
  )
  const mine = series[station]
  // The island's ground is drawn against the gauge beside it, and no other.
  const near = station === record.islandGauge
  const height = width < 560 ? 300 : 360
  const m = { top: 18, right: width < 560 ? 12 : 22, bottom: 34, left: 46 }
  const t0 = Date.parse(times[0])
  const t1 = Date.parse(times[times.length - 1])
  const all = stations.flatMap((id) => [...series[id].level, ...series[id].tide])
  const lo = Math.floor(Math.min(...all) - 0.5)
  const hi = Math.ceil(Math.max(...all, near ? ground.p75 : 0) + 0.5)
  const x = scale([t0, t1], [m.left, width - m.right])
  const y = scale([lo, hi], [height - m.bottom, m.top])
  const line = (values: number[]) =>
    values
      .map((v, i) => (i ? 'L' : 'M') + x(Date.parse(times[i])).toFixed(1) + ',' + y(v).toFixed(1))
      .join('')
  const top = peak(storm, station)!
  // Midnight Eastern each day, for the day ticks.
  const days = times.filter((t) => new Date(t).getUTCHours() === 4)
  const here = stationById(station)!
  const name = here.name
  const focus = hour == null ? null : hour
  const extreme =
    storm === 'helene'
      ? { v: overTide(top.max, here), t: top.maxTime, word: 'Peak' }
      : { v: overTide(top.min, here), t: top.minTime, word: 'Lowest' }

  return (
    <div className="gauges">
      <div className="chartControls">
        <div role="group" aria-label="Storm">
          {(['helene', 'milton'] as StormKey[]).map((k) => (
            <button
              key={k}
              aria-pressed={storm === k}
              onClick={() => {
                setStorm(k)
                setHour(null)
              }}
            >
              {label[k]}
            </button>
          ))}
        </div>
        <label>
          Gauge
          <select value={station} onChange={(e) => setStation(e.target.value)}>
            {stations.map((id) => (
              <option key={id} value={id}>
                {stationById(id)!.name}
                {id === record.islandGauge ? ' (nearest the island)' : ''}
              </option>
            ))}
          </select>
        </label>
      </div>
      <ul className="legend" aria-label="Legend">
        <li>
          <i className="keyObserved" /> Water level at {name}
        </li>
        <li>
          <i className="keyTide" /> Predicted tide
        </li>
        <li>
          <i className="keyOthers" /> Other bay gauges
        </li>
        {near && (
          <li>
            <i className="keyGround" /> Ground height, middle half of the island
          </li>
        )}
      </ul>
      <div className="chartBox" ref={box}>
        <svg
          width={width}
          height={height}
          role="img"
          tabIndex={0}
          aria-label={`Hourly water level at ${name} during ${label[storm]}, in feet above a normal high tide. ${extreme.word} ${feet(extreme.v, 1)} at ${easternTime(extreme.t)}. Use the arrow keys to read each hour.`}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            const at = t0 + ((e.clientX - r.left - m.left) / (width - m.left - m.right)) * (t1 - t0)
            setHour(nearestHour(times, at))
          }}
          onPointerLeave={() => setHour(null)}
          onKeyDown={stepKeys(hour, times.length, setHour)}
          onBlur={() => setHour(null)}
        >
          {near && (
            <rect
              x={m.left}
              width={width - m.left - m.right}
              y={y(ground.p75)}
              height={y(ground.p25) - y(ground.p75)}
              className="groundBand"
            />
          )}
          {ticks(lo, hi, 6).map((v) => (
            <g key={v} className="grid">
              <line x1={m.left} x2={width - m.right} y1={y(v)} y2={y(v)} />
              <text x={m.left - 8} y={y(v) + 4} textAnchor="end">
                {v < 0 ? '−' + Math.abs(v) : v}
              </text>
            </g>
          ))}
          <text x={m.left - 8} y={m.top - 6} textAnchor="end" className="unit">
            ft
          </text>
          {days.map((t) => (
            <g key={t} className="grid">
              <line
                x1={x(Date.parse(t))}
                x2={x(Date.parse(t))}
                y1={height - m.bottom}
                y2={height - m.bottom + 5}
              />
              <text x={x(Date.parse(t))} y={height - m.bottom + 20} textAnchor="middle">
                {easternMonthDay(t)}
              </text>
            </g>
          ))}
          {near && (
            <>
              <line
                x1={m.left}
                x2={width - m.right}
                y1={y(ground.median)}
                y2={y(ground.median)}
                className="reference"
              />
              {/* At the left edge: the storm's peak is mid-chart, so the label stays clear of it. */}
              <text x={m.left + 6} y={y(ground.median) - 6} className="referenceLabel">
                Typical island ground, {feet(ground.median, 1)}
              </text>
            </>
          )}
          {stations
            .filter((id) => id !== station)
            .map((id) => (
              <path key={id} d={line(series[id].level)} className="otherGauge" />
            ))}
          <path d={line(mine.tide)} className="tide" />
          <path d={line(mine.level)} className="observed" />
          <circle cx={x(Date.parse(extreme.t))} cy={y(extreme.v)} r={5} className="peakDot" />
          <text
            x={x(Date.parse(extreme.t)) + (x(Date.parse(extreme.t)) > width * 0.6 ? -10 : 10)}
            y={y(extreme.v) + (storm === 'helene' ? -2 : 16)}
            textAnchor={x(Date.parse(extreme.t)) > width * 0.6 ? 'end' : 'start'}
            className="peakLabel"
          >
            {extreme.word} {feet(extreme.v, 1)}
          </text>
          {focus != null && (
            <g className="crosshair">
              <line
                x1={x(Date.parse(times[focus]))}
                x2={x(Date.parse(times[focus]))}
                y1={m.top}
                y2={height - m.bottom}
              />
              <circle cx={x(Date.parse(times[focus]))} cy={y(mine.level[focus])} r={4.5} />
            </g>
          )}
        </svg>
        {focus != null && (
          <Tip x={x(Date.parse(times[focus]))} y={y(mine.level[focus])} width={width}>
            <strong>{feet(mine.level[focus], 1)}</strong>
            <span>
              <i className="keyObserved" /> {name}, {easternTime(times[focus])}
            </span>
            <span>
              <i className="keyTide" /> Tide {feet(mine.tide[focus], 1)} · storm{' '}
              {feet(mine.surge[focus], 1)}
            </span>
            {stations
              .filter((id) => id !== station)
              .map((id) => (
                <span key={id} className="minor">
                  {stationById(id)!.name} {feet(series[id].level[focus], 1)}
                </span>
              ))}
          </Tip>
        )}
      </div>
      <p className="chartNote">
        Feet above a normal high tide at each gauge, hour by hour. The water at {name} was at its{' '}
        {storm === 'helene' ? 'highest' : 'lowest'} on {easternTime(extreme.t)}.
      </p>
      <details className="tableView">
        <summary>Hourly readings at {name} as a table</summary>
        <ScrollRegion className="tableScroll tall" label={'Hourly readings at ' + name}>
          <table>
            <thead>
              <tr>
                <th scope="col">Eastern time</th>
                <th scope="col">Water above a normal high tide (ft)</th>
                <th scope="col">Predicted tide (ft)</th>
                <th scope="col">Added by the storm (ft)</th>
              </tr>
            </thead>
            <tbody>
              {times.map((t, i) => (
                <tr key={t}>
                  <th scope="row">{easternTime(t)}</th>
                  <td>{mine.level[i].toFixed(2)}</td>
                  <td>{mine.tide[i].toFixed(2)}</td>
                  <td>{mine.surge[i].toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      </details>
    </div>
  )
}
