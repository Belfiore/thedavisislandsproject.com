'use client'
import { mapsHref, type TourStop } from '@/content/tour'

const BOUNDS = { west: -82.4648, east: -82.4458, south: 27.9058, north: 27.9412 }

function project(lat: number, lng: number) {
  const x = ((lng - BOUNDS.west) / (BOUNDS.east - BOUNDS.west)) * 100
  const y = ((BOUNDS.north - lat) / (BOUNDS.north - BOUNDS.south)) * 100
  return { x, y }
}

export function RouteMap({
  stops,
  current,
  onPick,
}: {
  stops: TourStop[]
  current: number
  onPick: (n: number) => void
}) {
  const points = stops.map((s) => ({ ...s, ...project(s.lat, s.lng) }))
  const line = points.map((p) => `${p.x},${p.y}`).join(' ')
  return (
    <details className="tourMap">
      <summary>
        <span className="tourMapClosed">Show route map</span>
        <span className="tourMapOpen">Hide route map</span>
      </summary>
      <figure>
        <svg viewBox="0 0 100 100" role="img" aria-label="Schematic map of the tour stops on Davis Islands">
          <rect width="100" height="100" fill="#c5dcd2" />
          <path
            d="M48 4 C62 6 70 14 68 24 C78 30 80 42 74 52 C80 62 76 74 66 82 C58 92 46 96 40 90 C28 84 24 70 28 58 C22 48 24 34 34 24 C36 14 40 6 48 4 Z"
            fill="#f3ead4"
            stroke="#114933"
            strokeWidth="0.6"
          />
          <polyline points={line} fill="none" stroke="#a65032" strokeWidth="0.7" strokeLinejoin="round" />
          {points.map((p) => (
            <g key={p.n}>
              <circle
                cx={p.x}
                cy={p.y}
                r={p.n === current ? 3.1 : 2.3}
                fill={p.n === current ? '#a65032' : '#114933'}
              />
              <text x={p.x} y={p.y + 0.9} textAnchor="middle" fontSize="2.4" fill="#f7f3e8">
                {p.n}
              </text>
            </g>
          ))}
        </svg>
        <figcaption>
          Pins follow the verified latitude and longitude of each stop. This drawing is a guide, not a survey.
          Open Google Maps from a stop for walking or driving directions.
        </figcaption>
        <ol className="tourMapList">
          {stops.map((s) => (
            <li key={s.n}>
              <button type="button" onClick={() => onPick(s.n)} aria-current={s.n === current ? 'true' : undefined}>
                {s.n}. {s.title}
              </button>
              <a href={mapsHref(s.mapsQuery)} target="_blank" rel="noreferrer">
                Map pin
              </a>
            </li>
          ))}
        </ol>
      </figure>
    </details>
  )
}
