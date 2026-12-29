// Server only. The island timeline's charts, drawn on the server as SVG from the numbers the compiler
// put in the event's record (scripts/compile-timeline.mjs FIGURES):
//
// - islands: the two natural islands as charted 1874 to 1879, over today's shoreline.
// - buildout: parcels with a building in seven sets of aerial photographs, 1938-39 to 1995.
// - gauge-helene: the hourly water level at the East Bay gauge during Helene.
// - storm-levels: the highest and lowest water at that gauge in each storm since 2022.
// - demolitions: parcels given a permit for a full demolition, by year.
// - prices: the median price of a house sold, by year, in 2026 dollars.
//
// Positions across are in percent and text keeps its own size, so every chart reads at 390 px wide.
// Colours come from the site's tokens in timeline.css (only ink, accent, water and muted), and no
// chart tells two things apart by colour alone. Each is one image to assistive technology, named by
// the record's alt text, which gives its numbers. The title above it and the caption are the page's.
import type {
  BuildoutFigure,
  DemolitionsFigure,
  Figure,
  GaugeFigure,
  IslandsFigure,
  MapPoint,
  PricesFigure,
  StormLevelsFigure,
} from '@/content/timeline'

const count = (n: number) => n.toLocaleString('en-US')
const pct = (v: number) => v.toFixed(3) + '%'

export function Chart({ figure, id }: { figure: Figure; id: string }) {
  switch (figure.kind) {
    case 'islands':
      return <Islands figure={figure} />
    case 'buildout':
      return <Buildout figure={figure} id={id} />
    case 'gauge-helene':
      return <GaugeLine figure={figure} />
    case 'storm-levels':
      return <StormLevels figure={figure} />
    case 'demolitions':
      return <Demolitions figure={figure} />
    case 'prices':
      return <Prices figure={figure} />
  }
}

/** The two natural islands, solid, inside today's shoreline, a thin dashed outline. North is up. */
function Islands({ figure }: { figure: IslandsFigure }) {
  const { islands, today } = figure.data
  const all = [...islands.map((i) => i.ring), ...today].flat()
  const xs = all.map((p) => p[0])
  const ys = all.map((p) => p[1])
  const west = Math.min(...xs) - 120
  const north = Math.min(...ys) - 160
  const width = Math.max(...xs) + 1500 - west
  const height = Math.max(...ys) + 260 - north
  const path = (ring: MapPoint[]) => 'M' + ring.map((p) => p.join(' ')).join('L') + 'Z'
  const foot = Math.max(...ys) + 150
  return (
    <svg
      className="tmChart tmIslands"
      viewBox={`${west} ${north} ${width} ${height}`}
      role="img"
      aria-label={figure.alt}
    >
      <rect x={west} y={north} width={width} height={height} className="tmIslandsWater" />
      {islands.map((i) => (
        <path key={i.name} d={path(i.ring)} className="tmIslandsLand" />
      ))}
      {today.map((ring, n) => (
        <path key={n} d={path(ring)} className="tmIslandsToday" />
      ))}
      {islands.map((i) => {
        const x = Math.max(...i.ring.map((p) => p[0]))
        const y = (Math.min(...i.ring.map((p) => p[1])) + Math.max(...i.ring.map((p) => p[1]))) / 2
        const at = Math.max(...xs) + 90
        return (
          <g key={i.name}>
            <line x1={x} x2={at - 30} y1={y} y2={y} className="tmIslandsLead" />
            <text x={at} y={y - 10} className="tmIslandsName">
              {i.name}
            </text>
            <text x={at} y={y + 130} className="tmIslandsNote">
              {i.acres} acres
            </text>
          </g>
        )
      })}
      <text x={Math.max(...xs) + 90} y={foot - 420} className="tmIslandsNote">
        <tspan x={Math.max(...xs) + 90}>Dashed outline:</tspan>
        <tspan x={Math.max(...xs) + 90} dy="125">
          the shore today
        </tspan>
      </text>
      <line
        x1={west + 120}
        x2={west + 120 + 804.67}
        y1={foot}
        y2={foot}
        className="tmIslandsScale"
      />
      <text x={west + 120} y={foot - 50} className="tmIslandsNote">
        Half a mile
      </text>
    </svg>
  )
}

/** One bar for each set of photographs, spaced by date: with a building, then could not be read. */
function Buildout({ figure, id }: { figure: BuildoutFigure; id: string }) {
  const { total, readings } = figure.data
  const ROW = 40
  const TOP = 30
  const x0 = 64
  const height = TOP + readings.length * ROW + 26
  return (
    <svg className="tmChart" width="100%" height={height} role="img" aria-label={figure.alt}>
      <defs>
        <pattern
          id={id + '-hatch'}
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="6" height="6" className="tmHatchGround" />
          <line x1="1" y1="0" x2="1" y2="6" className="tmHatchLine" />
        </pattern>
      </defs>
      <rect x={x0} y="3" width="12" height="12" className="tmBar-built" />
      <text x={x0 + 18} y="14" className="tmChartLabel">
        With a building
      </text>
      <rect x={x0 + 128} y="3" width="12" height="12" fill={`url(#${id}-hatch)`} />
      <text x={x0 + 146} y="14" className="tmChartLabel">
        Could not tell
      </text>
      {readings.map((r, i) => {
        const y = TOP + i * ROW
        return (
          <g key={r.label}>
            <text x="0" y={y + 21} className="tmChartLabel">
              {r.label}
            </text>
            <svg x={x0} y={y + 4} width={`calc(100% - ${x0}px)`} height="26" overflow="visible">
              <rect width="100%" height="26" className="tmBarTrack" />
              <rect width={pct((r.built / total) * 100)} height="26" className="tmBar-built" />
              <rect
                x={pct((r.built / total) * 100)}
                width={pct((r.unclear / total) * 100)}
                height="26"
                fill={`url(#${id}-hatch)`}
              />
              {/* Inside the bar when it is long enough to hold the number, else after it. */}
              {r.built / total > 0.3 ? (
                <text x="8" y="18" className="tmChartValue tmOnInk">
                  {count(r.built)}
                </text>
              ) : (
                <text
                  x={pct(((r.built + r.unclear) / total) * 100)}
                  dx="8"
                  y="18"
                  className="tmChartValue"
                >
                  {count(r.built)}
                </text>
              )}
            </svg>
          </g>
        )
      })}
      <text x={x0} y={height - 4} className="tmChartTick">
        {`The full width is all ${count(total)} parcels`}
      </text>
    </svg>
  )
}

/** Each storm's range from its lowest to its highest water, on one scale with the average high tide at 0. */
function StormLevels({ figure }: { figure: StormLevelsFigure }) {
  const { levels } = figure.data
  const TOP = 40
  const FOOT = 17
  const HIGH = 8
  const LOW = -9
  const y = (v: number) => TOP + (HIGH - v) * FOOT
  const bottom = y(LOW)
  const signed = (v: number) => (v < 0 ? '\u2212' + Math.abs(v) : '+' + v)
  const x = (i: number) => 6 + ((i + 0.5) * 94) / levels.length
  return (
    <svg className="tmChart" width="100%" height={bottom + 48} role="img" aria-label={figure.alt}>
      <text x="0" y="14" className="tmChartLabel">
        Feet above or below the average daily high tide
      </text>
      {[4, 8, -4, -8].map((v) => (
        <g key={v}>
          <line x1="0" x2="100%" y1={y(v)} y2={y(v)} className="tmChartGrid" />
          <text x="0" y={y(v) - 4} className="tmChartTick">
            {signed(v)}
          </text>
        </g>
      ))}
      <line x1="0" x2="100%" y1={y(0)} y2={y(0)} className="tmChartRef" />
      <text x="0" y={y(0) - 4} className="tmChartTick">
        0
      </text>
      {levels.map((l, i) => (
        <g key={l.storm}>
          <svg x={pct(x(i))} overflow="visible">
            <rect
              x="-11"
              width="22"
              y={y(l.high)}
              height={y(0) - y(l.high)}
              className="tmLevelUp"
            />
            <rect x="-11" width="22" y={y(0)} height={y(l.low) - y(0)} className="tmLevelDown" />
          </svg>
          <text x={pct(x(i))} y={y(l.high) - 7} textAnchor="middle" className="tmChartValue">
            {signed(l.high)}
          </text>
          <text x={pct(x(i))} y={y(l.low) + 17} textAnchor="middle" className="tmChartValue">
            {signed(l.low)}
          </text>
          <text x={pct(x(i))} y={bottom + 26} textAnchor="middle" className="tmChartNote">
            {l.storm}
          </text>
          <text x={pct(x(i))} y={bottom + 43} textAnchor="middle" className="tmChartTick">
            {l.month.slice(-4)}
          </text>
        </g>
      ))}
    </svg>
  )
}

/** One column a year; the years a reader is told about carry their numbers. */
function Demolitions({ figure }: { figure: DemolitionsFigure }) {
  const { years, partial } = figure.data
  const TOP = 24
  const HEIGHT = 170
  const most = Math.max(...years.map((y) => y.parcels))
  const step = 100 / years.length
  const bottom = TOP + HEIGHT
  return (
    <svg className="tmChart" width="100%" height={bottom + 48} role="img" aria-label={figure.alt}>
      <line x1="0" x2="100%" y1={bottom} y2={bottom} className="tmChartGrid" />
      {years.map((d, i) => {
        const h = (d.parcels / most) * HEIGHT
        const mark = d.year >= 2024
        return (
          <g key={d.year}>
            <rect
              x={pct(i * step + step * 0.14)}
              width={pct(step * 0.72)}
              y={bottom - h}
              height={h}
              className={mark ? 'tmColumn tmColumnMark' : 'tmColumn'}
            />
            {(mark || i % 6 === 0) && (
              <text
                x={pct((i + 0.5) * step)}
                y={bottom - h - 6}
                textAnchor="middle"
                className={mark ? 'tmChartValue' : 'tmChartTick'}
              >
                {d.parcels}
              </text>
            )}
            {/* 2025, the tall one, is named rather than the year beside it: a phone has no room for both. */}
            {((i % 6 === 0 && d.year !== 2024) || d.year === 2025) && (
              <text
                x={i ? pct((i + 0.5) * step) : 0}
                y={bottom + 18}
                textAnchor={i ? 'middle' : 'start'}
                className="tmChartTick"
              >
                {d.year}
              </text>
            )}
          </g>
        )
      })}
      <text x="0" y={bottom + 40} className="tmChartLabel">
        {`Parcels a year. ${partial} is not complete.`}
      </text>
    </svg>
  )
}

/** A line of yearly medians with its first, highest and last points named. */
function Prices({ figure }: { figure: PricesFigure }) {
  const { years, dollars } = figure.data
  const TOP = 44
  const HEIGHT = 210
  const HIGH = 3_000_000
  const from = years[0].year
  const span = years[years.length - 1].year - from
  // Room at the right for the last point's price, beside its dot.
  const x = (year: number) => 1 + ((year - from) / span) * 82
  const y = (v: number) => TOP + (1 - v / HIGH) * HEIGHT
  const top = years.reduce((a, b) => (b.median > a.median ? b : a))
  const named = [years[0], top, years[years.length - 1]]
  const price = (v: number) =>
    v >= 1_000_000 ? `$${(v / 1_000_000).toFixed(2)}M` : `$${Math.round(v / 1000)}K`
  const path = years
    .map(
      (p, i) => `${i ? 'L' : 'M'}${(x(p.year) * 10).toFixed(1)} ${(y(p.median) - TOP).toFixed(1)}`,
    )
    .join('')
  return (
    <svg
      className="tmChart"
      width="100%"
      height={TOP + HEIGHT + 30}
      role="img"
      aria-label={figure.alt}
    >
      <text x="0" y="14" className="tmChartLabel">
        {`Median sale price, in ${dollars} dollars`}
      </text>
      {[0, 1, 2, 3].map((v) => (
        <g key={v}>
          <line
            x1="0"
            x2="100%"
            y1={y(v * 1_000_000)}
            y2={y(v * 1_000_000)}
            className="tmChartGrid"
          />
          <text x="0" y={y(v * 1_000_000) - 4} className="tmChartTick">
            {v ? `$${v} million` : ''}
          </text>
        </g>
      ))}
      <svg
        x="0"
        y={TOP}
        width="100%"
        height={HEIGHT}
        viewBox={`0 0 1000 ${HEIGHT}`}
        preserveAspectRatio="none"
        overflow="visible"
      >
        <path d={path} className="tmChartLine" vectorEffect="non-scaling-stroke" />
      </svg>
      {named.map((p, i) => (
        <g key={p.year}>
          <circle cx={pct(x(p.year))} cy={y(p.median)} r="4.5" className="tmChartPeak" />
          <text
            x={pct(x(p.year))}
            dx={i === 2 ? 9 : undefined}
            y={y(p.median) + (i === 0 ? -14 : i === 1 ? -12 : 4)}
            textAnchor={i === 1 ? 'end' : 'start'}
            className="tmChartNote"
          >
            {i === 1 ? `${price(p.median)} in ${p.year}` : price(p.median)}
          </text>
        </g>
      ))}
      {years
        .filter((p) => p.year % 10 === 0)
        .map((p, i) => (
          <text
            key={p.year}
            x={i ? pct(x(p.year)) : 0}
            y={TOP + HEIGHT + 20}
            textAnchor={i ? 'middle' : 'start'}
            className="tmChartTick"
          >
            {p.year}
          </text>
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

function GaugeLine({ figure }: { figure: GaugeFigure }) {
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
  return (
    <svg
      className="tmChart tmGauge"
      width="100%"
      height={bottom + 50}
      role="img"
      aria-label={figure.alt}
    >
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
