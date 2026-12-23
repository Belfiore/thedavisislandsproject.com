// Server only. The two figures that stand in for a photograph on the island timeline, drawn on the
// server as SVG from the numbers in the card's record:
//
// - buildout-1957: one bar of the 1,986 parcels as they read in the March 23, 1957 photograph, in
//   three parts. Each part has its number and its word, and a fill that differs by more than colour:
//   solid ink, a muted hatch, and an empty outline.
// - gauge-helene: the hourly water level at the East Bay gauge during Helene, in feet above the
//   average daily high tide, with the 7.20 ft peak marked and labelled.
//
// Positions across are in percent and text keeps its own size, so both read at 390 px wide. Colours
// come from the site's tokens in timeline.css (only ink, accent, water and muted). Each figure is
// one image to assistive technology, named by the record's alt text and described by its caption.
import type { BuildoutFigure, GaugeFigure } from '@/content/timeline'

const count = (n: number) => n.toLocaleString('en-US')

export function BuildoutBar({ figure, id }: { figure: BuildoutFigure; id: string }) {
  const { total, built, unclear, vacant } = figure.data
  let start = 0
  const parts = [
    { key: 'built', n: built, word: 'with a building' },
    { key: 'unclear', n: unclear, word: 'unclear' },
    { key: 'empty', n: vacant, word: 'empty' },
  ].map((p) => {
    const part = { ...p, x: (start / total) * 100, w: (p.n / total) * 100 }
    start += p.n
    return part
  })
  const pct = (v: number) => v.toFixed(3) + '%'
  return (
    <svg
      className="tmChart tmBar"
      width="100%"
      height="92"
      role="img"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-desc`}
    >
      <title id={`${id}-title`}>{figure.alt}</title>
      <desc id={`${id}-desc`}>{figure.caption}</desc>
      <defs>
        <pattern
          id={`${id}-hatch`}
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="6" height="6" className="tmHatchGround" />
          <line x1="1" y1="0" x2="1" y2="6" className="tmHatchLine" />
        </pattern>
      </defs>
      {parts.map((p) => (
        <g key={p.key}>
          <text x={pct(p.x)} dx={p.x ? 3 : 0} y="17" className="tmChartValue">
            {count(p.n)}
          </text>
          {/* Each part in its own viewport, so the outline and the 2 px gap sit inside its edges. */}
          <svg x={pct(p.x)} y="26" width={pct(p.w)} height="28">
            <rect
              width="100%"
              height="100%"
              rx="4"
              className={'tmBarPart tmBar-' + p.key}
              fill={p.key === 'unclear' ? `url(#${id}-hatch)` : undefined}
            />
            {p.key === 'empty' && (
              <rect width="100%" height="100%" rx="4" className="tmBarOutline" />
            )}
            <rect width="100%" height="100%" rx="4" className="tmBarGap" />
          </svg>
          <text x={pct(p.x)} dx={p.x ? 3 : 0} y="72" className="tmChartLabel">
            {p.word}
          </text>
        </g>
      ))}
    </svg>
  )
}

// Eastern time for the gauge: "Sep 27" for the day ticks, "12:42 a.m." for the peak.
const eastern = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hourCycle: 'h12',
})
const easternLong = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
})
function partsOf(iso: string) {
  const p = Object.fromEntries(eastern.formatToParts(new Date(iso)).map((x) => [x.type, x.value]))
  return {
    day: `${p.month} ${p.day}`,
    clock: `${p.hour}:${p.minute} ${p.dayPeriod === 'AM' ? 'a.m.' : 'p.m.'}`,
    midnight: p.hour === '12' && p.minute === '00' && p.dayPeriod === 'AM',
  }
}

export function GaugeLine({ figure, id }: { figure: GaugeFigure; id: string }) {
  const { points, peak } = figure.data
  const start = Date.parse(points[0][0])
  const hours = (iso: string) => (Date.parse(iso) - start) / 3_600_000
  const span = hours(points[points.length - 1][0])
  const x = (h: number) => (h / span) * 100
  // Feet: the axis runs from -2 to 9, 18 px a foot, with a line every 2 ft from 0 to 8.
  const TOP = 34
  const FOOT = 18
  const HIGH = 9
  const LOW = -2
  const y = (v: number) => TOP + (HIGH - v) * FOOT
  const bottom = y(LOW)
  const grid = [2, 4, 6, 8]
  // The line, with the peak reading put in its place between the hourly ones.
  const line = [
    ...points.map(([t, v]) => [hours(t), v] as const),
    [hours(peak.time), peak.value] as const,
  ].sort((a, b) => a[0] - b[0])
  const path = line
    .map(([h, v], i) => `${i ? 'L' : 'M'}${(h * 10).toFixed(1)} ${((HIGH - v) * FOOT).toFixed(1)}`)
    .join('')
  const days = points.map(([t]) => ({ h: hours(t), ...partsOf(t) })).filter((d) => d.midnight)
  const peakAt = partsOf(peak.time)
  const first = easternLong.formatToParts(new Date(points[0][0]))
  const last = easternLong.formatToParts(new Date(points[points.length - 1][0]))
  const get = (parts: Intl.DateTimeFormatPart[], type: string) =>
    parts.find((p) => p.type === type)?.value
  const range =
    get(first, 'month') === get(last, 'month')
      ? `${get(first, 'month')} ${get(first, 'day')} to ${get(last, 'day')}, ${get(last, 'year')}`
      : `${get(first, 'month')} ${get(first, 'day')} to ${get(last, 'month')} ${get(last, 'day')}, ${get(last, 'year')}`
  const pct = (v: number) => v.toFixed(3) + '%'
  return (
    <svg
      className="tmChart tmGauge"
      width="100%"
      height={bottom + 50}
      role="img"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-desc`}
    >
      <title id={`${id}-title`}>{figure.alt}</title>
      <desc id={`${id}-desc`}>{figure.caption}</desc>
      <text x="0" y="14" className="tmChartLabel">
        Feet above the average daily high tide
      </text>
      {grid.map((v) => (
        <g key={v}>
          <line x1="0" x2="100%" y1={y(v)} y2={y(v)} className="tmChartGrid" />
          <text x="0" y={y(v) - 4} className="tmChartTick">
            {v}
          </text>
        </g>
      ))}
      {days.map((d) => (
        <line
          key={d.day}
          x1={pct(x(d.h))}
          x2={pct(x(d.h))}
          y1={TOP}
          y2={bottom}
          className="tmChartGrid"
        />
      ))}
      {/* The average daily high tide: zero on this scale, the reference the readings are measured from. */}
      <line x1="0" x2="100%" y1={y(0)} y2={y(0)} className="tmChartRef" />
      <text x="0" y={y(0) - 4} className="tmChartTick">
        0
      </text>
      <text x="0" y={y(0) + 15} className="tmChartRefLabel">
        Average daily high tide
      </text>
      <svg
        x="0"
        y={TOP}
        width="100%"
        height={bottom - TOP}
        viewBox={`0 0 ${span * 10} ${bottom - TOP}`}
        preserveAspectRatio="none"
      >
        <path d={path} className="tmChartLine" vectorEffect="non-scaling-stroke" />
      </svg>
      <circle cx={pct(x(hours(peak.time)))} cy={y(peak.value)} r="5" className="tmChartPeak" />
      <text
        x={pct(x(hours(peak.time)))}
        y={y(peak.value) - 13}
        textAnchor="middle"
        className="tmChartNote"
      >
        {`${peak.value.toFixed(2)} ft at ${peakAt.clock}, ${peakAt.day}`}
      </text>
      {days.map((d, i) => (
        <text
          key={d.day}
          x={pct(x(d.h))}
          y={bottom + 18}
          textAnchor={i ? 'middle' : 'start'}
          className="tmChartTick"
        >
          {d.day}
        </text>
      ))}
      <text x="0" y={bottom + 40} className="tmChartLabel">
        {'Eastern time, ' + range}
      </text>
    </svg>
  )
}
