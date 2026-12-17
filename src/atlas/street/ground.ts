// The present street's surface, from measurements: paint lines read from lidar intensity, the
// gutter and kerb lines from the lidar's ground heights, and the City's marked parking spaces.
// Present day only (research ADR-3202): `surface` is called for the survey year alone.
import { parkingSpaces, sourceTitle, streetPaint, streetSection, type Kerb } from '../../content/scene'
import { local } from '../geo'
import { Tools, type Model, type Provenance, curb } from './parts'
import { street, length, type V } from './route'

const yellow = '#edb633',
  white = '#faf7e9',
  apron = '#b3aea3',
  walk = '#c8c2b6'
/** The top of the walk above the carriageway, as the rest of the street is drawn. */
export const step = 0.15
/** How far the paving is drawn from the centreline. The buildings stand on it. */
const reach = 28.7
const place = (lon: number, lat: number) => street(...(local([lon, lat]) as [number, number])) as [number, number]

export type Line = { a: [number, number]; b: [number, number]; width: number; centre: boolean }
/** The paint lines in street metres. The centre line is the long one that runs with the street near its middle. */
export const paintLines: Line[] = (streetPaint?.lines ?? []).map(([lon, lat, lon2, lat2, width]) => {
  const a = place(lon, lat),
    b = place(lon2, lat2)
  const level = Math.abs(b[1] - a[1]) < 0.05 * Math.abs(b[0] - a[0])
  return { a, b, width, centre: level && Math.abs(b[0] - a[0]) >= 8 && Math.abs(a[1]) < 1.6 && Math.abs(b[1]) < 1.6 }
})

export type Run = { side: -1 | 1; from: number; to: number; gutter: number; kerb: number | null; rise: number | null; seen: number }
/** Stretches of one side of the street with the same kerb line, from the lidar section. */
export function kerbRuns(): Run[] {
  const rows = streetSection?.stations ?? []
  const runs: Run[] = []
  for (const [side, name] of [
    [-1, 'west'],
    [1, 'east'],
  ] as const) {
    let open: { run: Run; gutters: number[] } | undefined
    for (const row of rows) {
      const k: Kerb = row[name]
      const joined = open && row.s - open.run.to <= 1.01 && open.run.kerb === k.kerb && Math.abs(k.gutter - open.gutters[0]) <= 0.3
      if (!open || !joined) {
        open = { run: { side, from: row.s - 1, to: row.s + 1, gutter: k.gutter, kerb: k.kerb, rise: k.rise, seen: 0 }, gutters: [] }
        runs.push(open.run)
      }
      open.gutters.push(k.gutter)
      open.run.to = row.s + 1
      open.run.seen += k.seen ? 1 : 0
      const sorted = [...open.gutters].sort((x, y) => x - y)
      open.run.gutter = sorted[Math.floor(sorted.length / 2)]
    }
  }
  // `seen` becomes the share of a run's stations where the ground was in view.
  for (const r of runs) r.seen = r.seen / Math.round((r.to - r.from) / 2)
  return runs
}
/** The City's marked spaces that lie on the boulevard, in street metres. */
export const onStreet = parkingSpaces
  .map((p) => ({ ...p, station: place(...p.at)[0], offset: place(...p.at)[1] }))
  .filter((p) => p.station >= 0 && p.station <= length && Math.abs(p.offset) <= 16)

const lidar = (basis: string, confidence: Provenance['confidence']): Provenance => ({
  source: sourceTitle(streetPaint?.source ?? 'usgs-lidar-2025'),
  date: streetPaint?.date ?? '2025',
  confidence,
  basis,
})

export function surface(road: Tools) {
  const paint = road.group('Lane paint and parking')
  paint.part.from = lidar('Paint lines read from the brightness of lidar ground returns. The centre line is yellow as the dated street views show it; every other line is drawn white.', 'measured')
  // Lines that cross are kept half a millimetre apart in height, so no two faces lie in one plane.
  let n = 0
  for (const l of paintLines) {
    if (l.centre && l.width >= 0.3) {
      // A double line: two stripes inside the measured width.
      const out = l.width / 2 - 0.06
      for (const k of [-1, 1]) paint.line(yellow, l.a[0], l.a[1] + k * out, l.b[0], l.b[1] + k * out, 0.11)
    } else paint.line(l.centre ? yellow : white, l.a[0], l.a[1], l.b[0], l.b[1], Math.max(0.1, Math.min(l.width, 0.5)), 0.012 + (n++ % 24) * 0.0005)
  }
  const paving = road.group('Kerb, apron and walk')
  paving.part.from = lidar(
    'Gutter and kerb lines from lidar ground heights, every 2 m. Where the lidar shows no step the paving is drawn as a gentle rise to the walk. The walk is drawn flat and 15 cm up everywhere.',
    'estimated',
  )
  for (const r of kerbRuns()) {
    const mid = (r.from + r.to) / 2,
      long = r.to - r.from,
      k = r.side
    if (r.kerb !== null) {
      // A flush concrete apron from the gutter to the kerb, then the step up to the walk.
      if (r.kerb - r.gutter > 0.3) paving.box(apron, mid, (k * (r.gutter + r.kerb)) / 2, 0, long, r.kerb - r.gutter, 0.012)
      paving.box(curb, mid, k * (r.kerb + 0.14), 0, long, 0.28, step + 0.016)
      paving.box(walk, mid, (k * (r.kerb + 0.28 + reach)) / 2, 0, long, reach - r.kerb - 0.28, step)
    } else {
      // No kerb: the paving rises evenly from the gutter to the walk.
      const top = r.gutter + 3.2
      const at = (s: number, d: number, z: number): V => [s, k * d, z]
      // Wound to face up on both sides of the street, so a renderer that shades one face lights it.
      const ramp = [at(r.from, r.gutter, 0.012), at(r.to, r.gutter, 0.012), at(r.to, top, step), at(r.from, top, step)] as [V, V, V, V]
      paving.quad(apron, ...(k > 0 ? ramp : (ramp.reverse() as [V, V, V, V])))
      paving.box(walk, mid, (k * (top + reach)) / 2, 0, long, reach - top, step)
    }
  }
  const blue = road.group('Disabled parking spaces')
  const spaces = onStreet.filter((p) => p.type === 'disabled')
  if (spaces.length)
    blue.part.from = {
      source: sourceTitle(spaces[0].source),
      date: spaces[0].date ?? '2026',
      confidence: 'measured',
      basis: 'A blue square marks each space the City records as disabled, at the City point. The painted symbol is not drawn.',
    }
  for (const p of spaces) blue.box('#3f6fb0', p.station, p.offset - Math.sign(p.offset) * 1.6, 0.014, 1.3, 1.3, 0.004)
}

/**
 * A person 1.8 m tall and a car 4.5 m long, 1.8 m wide and 1.45 m high, for checking the
 * scene's scale. They stand by the east kerb of the 200 block. A debug aid, not part of the record.
 */
export const figures = { person: 1.8, car: [4.5, 1.8, 1.45] as const, station: 100 }
export function scaleFigures(model: Model) {
  const from: Provenance = { source: 'Scale reference', date: '2026', confidence: 'interpreted', basis: 'A debug aid for checking that one unit is one metre. Not a record of anything on the street.' }
  const person = new Tools(model, 'Scale figure • person 1.8 m')
  person.part.from = from
  const s = figures.station,
    d = 12.9
  const paintP = '#d4552f'
  // Legs, body, shoulders and head: 1.8 m to the crown.
  for (const k of [-1, 1]) person.rod(paintP, [s, d + k * 0.1, step], [s, d + k * 0.1, step + 0.86], 0.07, 0.085, 8)
  person.rod(paintP, [s, d, step + 0.84], [s, d, step + 1.46], 0.17, 0.2, 10)
  person.rod(paintP, [s, d, step + 1.46], [s, d, step + 1.54], 0.2, 0.06, 10)
  person.rod(paintP, [s, d, step + 1.56], [s, d, step + figures.person], 0.1, 0.1, 10)
  // A 2 m staff with a band every half metre.
  for (let i = 0; i < 4; i++) person.rod(i % 2 ? '#fdfaf0' : '#2a2f33', [s + 0.6, d, step + i * 0.5], [s + 0.6, d, step + (i + 1) * 0.5], 0.025, 0.025, 6)
  const car = new Tools(model, 'Scale figure • car 4.5 m')
  car.part.from = from
  const [long, wide, high] = figures.car
  const cd = 6.9
  car.box('#3f6fb0', s, cd, 0.2, long, wide, 0.62)
  car.box('#35628f', s - 0.15, cd, 0.82, long * 0.52, wide * 0.9, high - 0.82)
  for (const u of [-1, 1]) for (const v of [-1, 1]) car.box('#22262a', s + u * long * 0.31, cd + v * (wide / 2 - 0.11), 0, 0.64, 0.22, 0.64)
}
