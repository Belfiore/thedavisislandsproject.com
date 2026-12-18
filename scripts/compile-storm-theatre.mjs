// The record behind the storm replay on /storms (research/datasets/storms/ANIMATION_SPEC.md).
// Called by scripts/compile-storms.mjs, which hands it the readers and the flood raster's frame.
//
// What it adds to the storms record:
//   the 2024 best tracks with their 34, 50 and 64 kt wind radii by quadrant (HURDAT2),
//   the county outage curves, report by report (Florida PSC),
//   how many parcels the bay has reached at each tenth of a foot, as counts only (lidar model),
//   where the flood raster sits in the scene, and
//   the lots with a full-demolition permit since Helene: a position and two dates each.
// A lot's position is the only parcel-level fact here. No folio, address, permit number, permit
// wording, owner or land-use code leaves research/.
import { strict as assert } from 'node:assert'

/** The scene's tangent plane, as src/atlas/geo.ts has it: metres east and south of the origin. */
export const origin = [-82.458, 27.922]
export const metresPerDegree = [98432.57, 110818.18]
const local = (lon, lat) => [
  (lon - origin[0]) * metresPerDegree[0],
  (origin[1] - lat) * metresPerDegree[1],
]

/** The replay windows of ANIMATION_SPEC: noon to noon, Eastern Daylight Time. */
export const windows = {
  helene: ['2024-09-25T16:00:00Z', '2024-09-28T16:00:00Z'],
  milton: ['2024-10-08T16:00:00Z', '2024-10-11T16:00:00Z'],
}
const hurdat = { helene: 'AL092024', milton: 'AL142024' }
const day = 86400000

export function theatre({ table, num, utc, fit, crop, asOf }) {
  // ── Best tracks, a day either side of the window so the ends can be interpolated ──
  const points = table('tracks/hurdat2-track-points.csv')
  const radii = (p, kt) => ['ne', 'se', 'sw', 'nw'].map((q) => num(p[`r${kt}_${q}_nm`]) ?? 0)
  const tracks = Object.fromEntries(
    Object.entries(hurdat).map(([storm, id]) => {
      const [from, to] = windows[storm].map((t) => Date.parse(t))
      const rows = points
        .filter((p) => p.hurdat_id === id)
        .map((p) => ({
          time: utc(p.time_utc),
          lon: num(p.lon),
          lat: num(p.lat),
          wind: num(p.max_wind_kt),
          pressure: num(p.min_pressure_mb),
          nm: num(p.distance_to_davis_islands_nm),
          status: p.status,
          landfall: p.record === 'L',
          r34: radii(p, 34),
          r50: radii(p, 50),
          r64: radii(p, 64),
          rmw: num(p.rmw_nm),
        }))
        .filter((p) => Date.parse(p.time) >= from - day && Date.parse(p.time) <= to + day)
        .sort((a, b) => a.time.localeCompare(b.time))
      assert.ok(rows.length >= 12, 'Too few track points for ' + storm)
      assert.ok(Date.parse(rows[0].time) <= from && Date.parse(rows.at(-1).time) >= to, storm)
      return [storm, rows]
    }),
  )

  // ── County outage reports. Hillsborough only: no island record exists. ──
  const reports = table('outages/teco-hillsborough-psc-2024.csv')
  const outages = Object.fromEntries(
    Object.keys(hurdat).map((storm) => {
      const rows = reports
        .filter((r) => r.storm === storm)
        .map((r) => {
          assert.match(r.report_time_local, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}-04:00$/, 'Report time')
          assert.equal(r.county, 'Hillsborough')
          return {
            time: new Date(r.report_time_local.replace('-04:00', ':00-04:00')).toISOString(),
            pct: num(r.pct_out),
            out: num(r.accounts_out),
          }
        })
        .sort((a, b) => a.time.localeCompare(b.time))
      return [storm, { utility: 'Tampa Electric', county: 'Hillsborough', reports: rows }]
    }),
  )
  assert.equal(Math.max(...outages.milton.reports.map((r) => r.pct)), 75.6)

  // ── Parcels: counts by level only ("colour a parcel when water passes its ground_ft_median") ──
  const parcels = table('flood-model/parcel-flood-estimates-helene.csv')
  // Some parcels have no lidar ground under them (open water, slivers). They are not counted.
  // Nor are the few whose median ground lies below 2 ft, which is tidal: they are water lots.
  const grounds = parcels.map((p) => num(p.ground_ft_median)).filter((g) => g != null && g >= 2)
  assert.ok(grounds.length > 1900 && grounds.length <= parcels.length, 'Parcel ground heights')
  const sorted = grounds.slice().sort((a, b) => a - b)
  const reached = []
  const depth = []
  for (let v = 0; v <= 120; v++) {
    const level = v / 10
    let n = 0
    while (n < sorted.length && sorted[n] <= level) n++
    reached.push(n)
    // Median depth over the parcels reached: level minus ground, in feet.
    depth.push(n ? +(level - sorted[Math.floor((n - 1) / 2)]).toFixed(2) : 0)
  }

  // ── Demolition lots: a scene position to the metre, the permit's issue day, the rebuild day ──
  const from = '2024-09-26'
  const dayOf = (date) => {
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/, 'Not a date: ' + date)
    return Math.round((Date.parse(date) - Date.parse(from)) / day)
  }
  const rebuild = 'first_new_construction_permit_date_after_demolition'
  const lots = table('demolitions/post-helene-demolitions-by-parcel.csv')
    .map((p) => {
      const [x, z] = local(num(p.centroid_lon), num(p.centroid_lat)).map(Math.round)
      return [x, z, dayOf(p.first_demolition_issue_date), p[rebuild] ? dayOf(p[rebuild]) : -1]
    })
    .sort((a, b) => a[2] - b[2] || a[0] - b[0] || a[1] - b[1])
  assert.equal(lots.length, 185, 'Expected 185 lots')
  assert.ok(
    lots.every((l) => l[2] >= 0 && l[2] <= dayOf(asOf)),
    'A permit outside the period',
  )

  // ── Where a scene point falls in the cropped flood raster: px = a·x + b·z + c, py = d·x + e·z + f ──
  const frame = ['px', 'py'].flatMap((axis, i) => {
    const [kLon, kLat, k0] = fit[axis]
    return [
      kLon / metresPerDegree[0],
      -kLat / metresPerDegree[1],
      kLon * origin[0] + kLat * origin[1] + k0 - (i ? crop.y0 : crop.x0),
    ]
  })

  const compiled = {
    asOf,
    origin,
    windows,
    tracks,
    outages,
    parcels: { count: grounds.length, reached, depth },
    demolitions: { from, to: asOf, lots },
    raster: { frame: frame.map((v) => +v.toPrecision(10)) },
  }
  const serial = JSON.stringify(compiled)
  assert.ok(
    !/folio|site_address|owner|permit|dor_code|BDE-|[A-Z][a-z]+ (Ave|Blvd|St|Dr|Way|Ct|Pl|Cir|Ln|Rd)\b/.test(
      serial,
    ),
    'A parcel-level field reached the storm replay record',
  )
  return compiled
}
