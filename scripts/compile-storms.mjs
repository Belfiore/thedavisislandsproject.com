// Publication boundary for the storms research (research/datasets/storms, ADR-1202).
// Projects only public aggregates and geometry for the /storms page:
//   storm history and best tracks (HURDAT2), hourly tide-gauge readings and storm peaks (NOAA CO-OPS),
//   the modeled flood raster and its area statistics (USGS 3DEP lidar), NFIP claim and policy totals
//   (OpenFEMA), and demolition permits counted by year and month (HCPA permit history).
// Nothing parcel-level leaves research/: no folio, address, permit number, permit wording or owner.
// Parcel centroids are read only to pick the island out of the flood raster, then dropped.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { inflateSync, deflateSync, crc32 } from 'node:zlib'
import { strict as assert } from 'node:assert'
import { theatre } from './compile-storm-theatre.mjs'

const root = (process.env.RESEARCH_ROOT ?? 'research/') + 'datasets/storms/'
const out = process.env.STORMS_OUT ?? 'src/content/storms-compiled.json'
const rasterOut = process.env.STORMS_RASTER_OUT ?? 'public/storms/flood-threshold.png'
const theatreOut = process.env.STORMS_THEATRE_OUT ?? 'src/content/storm-theatre.generated.json'
const catalogPath = (process.env.RESEARCH_ROOT ?? 'research/') + 'catalog/sources.json'
const coastPath = process.env.STORMS_COAST ?? 'data/basemap/gulf-coast.json'
const text = (path) => readFileSync(root + path, 'utf8')

/** Minimal RFC 4180 reader: quoted fields, doubled quotes, newlines inside quotes. */
export function csv(source) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let i = 0; i < source.length; i++) {
    const c = source[i]
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') ((field += '"'), i++)
      else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') (row.push(field), (field = ''))
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && source[i + 1] === '\n') i++
      ;(row.push(field), (field = ''))
      if (row.length > 1 || row[0] !== '') rows.push(row)
      row = []
    } else field += c
  }
  if (field !== '' || row.length) (row.push(field), rows.push(row))
  const [head, ...body] = rows
  return body.map((r) => Object.fromEntries(head.map((key, i) => [key, r[i] ?? ''])))
}
const table = (path) => csv(text(path))
const num = (value) => (value === '' || value == null || isNaN(+value) ? null : +value)
const round = (value, places = 2) => (value == null ? null : +value.toFixed(places))
const utc = (value) => {
  // "2024-09-27T04:42Z" → ISO with seconds, so Date parses it everywhere.
  assert.match(value, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/, 'Not a UTC minute: ' + value)
  return value.replace('Z', ':00Z')
}
const evidence = [
  'verified_primary_fact',
  'corroborated_fact',
  'interpretation',
  'estimate',
  'community_recollection',
  'unverified_assertion',
  'speculation',
  'unknown',
]

// ── PNG: 8-bit greyscale in, 8-bit greyscale out ────────────────────────────
export function decodePng(buffer) {
  assert.equal(buffer.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'Not a PNG')
  let at = 8
  let header
  const data = []
  while (at < buffer.length) {
    const length = buffer.readUInt32BE(at)
    const type = buffer.toString('ascii', at + 4, at + 8)
    const body = buffer.subarray(at + 8, at + 8 + length)
    if (type === 'IHDR')
      header = {
        width: body.readUInt32BE(0),
        height: body.readUInt32BE(4),
        depth: body[8],
        colour: body[9],
        interlace: body[12],
      }
    else if (type === 'IDAT') data.push(body)
    at += 12 + length
  }
  assert.ok(
    header && header.depth === 8 && header.colour === 0 && header.interlace === 0,
    'Expected an 8-bit greyscale PNG',
  )
  const { width, height } = header
  const raw = inflateSync(Buffer.concat(data))
  const pixels = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (width + 1)]
    const line = raw.subarray(y * (width + 1) + 1, (y + 1) * (width + 1))
    for (let x = 0; x < width; x++) {
      const a = x ? pixels[y * width + x - 1] : 0
      const b = y ? pixels[(y - 1) * width + x] : 0
      const c = x && y ? pixels[(y - 1) * width + x - 1] : 0
      const p = a + b - c
      const pa = Math.abs(p - a)
      const pb = Math.abs(p - b)
      const pc = Math.abs(p - c)
      const predictor = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter]
      assert.ok(predictor !== undefined, 'Unknown PNG filter ' + filter)
      pixels[y * width + x] = (line[x] + predictor) & 255
    }
  }
  return { width, height, pixels }
}
export function encodePng({ width, height, pixels }) {
  const raw = Buffer.alloc(height * (width + 1))
  for (let y = 0; y < height; y++)
    raw.set(pixels.subarray(y * width, (y + 1) * width), y * (width + 1) + 1)
  const chunk = (type, body) => {
    const head = Buffer.alloc(8)
    head.writeUInt32BE(body.length, 0)
    head.write(type, 4, 'ascii')
    const tail = Buffer.alloc(4)
    tail.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), body])) >>> 0, 0)
    return Buffer.concat([head, body, tail])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // depth; colour type 0, no interlace. No gAMA or iCCP, so browsers read values unchanged.
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// ── Sources ──────────────────────────────────────────────────────────────────
const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'))
const cited = new Set()
const cite = (ids) => {
  const list = [...new Set(String(ids ?? '').match(/src-\d{4}/g) ?? [])]
  list.forEach((id) => cited.add(id))
  return list
}
/** A public https address with no credentials or signature. */
function safe(url, at) {
  if (!url) return ''
  assert.match(url, /^https:\/\//, 'Not an https address at ' + at)
  const target = new URL(url)
  assert.ok(!target.username && !target.password, 'Credentials in an address at ' + at)
  assert.ok(
    !/[?&](?:key|token|signature|x-amz-signature|AWSAccessKeyId)=/i.test(url),
    'A key in an address at ' + at,
  )
  return url
}

// ── Gauges ───────────────────────────────────────────────────────────────────
const stations = table('gauges/stations.csv').map((s) => ({
  id: s.station_id,
  name: s.name,
  lon: num(s.lon),
  lat: num(s.lat),
  offset: num(s.mhhw_minus_navd88_ft),
  km: num(s.distance_to_davis_islands_center_km),
  removed: s.removed || null,
}))
const offset = Object.fromEntries(stations.map((s) => [s.id, s.offset]))
const islandGauge = '8726674' // East Bay, the island's water level (ANIMATION_SPEC)
assert.ok(offset[islandGauge] === 0.86, 'East Bay datum offset changed')

const hourlyRows = table('gauges/water-levels-2024-helene-milton-hourly.csv')
const hourly = {}
for (const storm of ['helene', 'milton']) {
  const rows = hourlyRows.filter((r) => r.storm === storm)
  const ids = [...new Set(rows.map((r) => r.station_id))]
  const times = [...new Set(rows.map((r) => r.time_utc))].sort()
  const series = Object.fromEntries(
    ids.map((id) => {
      const mine = new Map(rows.filter((r) => r.station_id === id).map((r) => [r.time_utc, r]))
      assert.equal(mine.size, times.length, `${storm} ${id} is missing hours`)
      return [
        id,
        {
          level: times.map((t) => round(num(mine.get(t).water_level_ft_navd88), 2)),
          // Tide prediction, moved from MHHW to NAVD88 with the station's datum offset.
          tide: times.map((t) => round(num(mine.get(t).predicted_tide_ft_mhhw) + offset[id], 2)),
          surge: times.map((t) => round(num(mine.get(t).residual_surge_ft), 2)),
        },
      ]
    }),
  )
  hourly[storm] = { times: times.map(utc), stations: ids, series }
}
cite('src-1207 src-1208')

const peaks = table('gauges/storm-peaks.csv').map((p) => ({
  storm: p.storm,
  station: p.station_id,
  name: p.station_name,
  max: num(p.max_ft_navd88),
  maxTime: utc(p.max_time_utc),
  min: num(p.min_ft_navd88),
  minTime: utc(p.min_time_utc),
  maxSurge: num(p.max_residual_ft),
  minSurge: num(p.min_residual_ft),
}))
const peakOf = (storm, station = islandGauge) =>
  peaks.find((p) => p.storm === storm && p.station === station)
assert.equal(peakOf('helene').max, 8.054, 'Helene peak at East Bay')

// ── Tracks ───────────────────────────────────────────────────────────────────
const tracks = JSON.parse(text('tracks/storm-tracks.geojson'))
const trackPoints = table('tracks/hurdat2-track-points.csv')
const coast = JSON.parse(readFileSync(coastPath, 'utf8'))
const island = { lon: -82.455, lat: 27.918 }
// Equirectangular at the island's latitude, so a degree east and a degree north keep their true ratio
// near Tampa Bay. Units: tenths of a degree north.
const k = Math.cos((island.lat * Math.PI) / 180)
const w = coast.window
const project = ([lon, lat]) => [round((lon - w.west) * k * 10, 1), round((w.north - lat) * 10, 1)]
const map = {
  width: round((w.east - w.west) * k * 10, 1),
  height: (w.north - w.south) * 10,
  island: project([island.lon, island.lat]),
  // 1 nautical mile = 1/60 degree of latitude, so 60 nm is 10 units here.
  unitsPerNm: 1 / 6,
  land: coast.land
    .map(
      (ring) =>
        'M' +
        ring
          .map(project)
          .map((p) => p.join(','))
          .join('L') +
        'Z',
    )
    .join(''),
  lakes: coast.lakes
    .map(
      (ring) =>
        'M' +
        ring
          .map(project)
          .map((p) => p.join(','))
          .join('L') +
        'Z',
    )
    .join(''),
  basemap: coast.source,
}

const title = (name) => name.charAt(0) + name.slice(1).toLowerCase()
const storms = table('storm-history.csv').map((s) => {
  assert.match(s.event_id, /^evt-12\d\d$/, 'Storm id ' + s.event_id)
  const feature = tracks.features.find((f) => f.properties.hurdat_id === s.hurdat_id)
  const year = +s.start_date.slice(0, 4)
  const named =
    feature && feature.properties.name !== 'UNNAMED' ? title(feature.properties.name) : null
  let track = null
  if (feature) {
    const points = trackPoints
      .filter((p) => p.hurdat_id === s.hurdat_id)
      .map((p) => ({
        time: utc(p.time_utc),
        lon: num(p.lon),
        lat: num(p.lat),
        wind: num(p.max_wind_kt),
        status: p.status,
        nm: num(p.distance_to_davis_islands_nm),
      }))
      .sort((a, b) => a.time.localeCompare(b.time))
    // Where the storm was at its closest approach, between the two six-hour fixes around it.
    let closest = null
    const when = s.closest_approach_utc ? Date.parse(utc(s.closest_approach_utc)) : NaN
    for (let i = 1; i < points.length && Number.isFinite(when); i++) {
      const [a, b] = [points[i - 1], points[i]]
      const [ta, tb] = [Date.parse(a.time), Date.parse(b.time)]
      if (ta <= when && when <= tb) {
        const f = tb === ta ? 0 : (when - ta) / (tb - ta)
        closest = project([a.lon + (b.lon - a.lon) * f, a.lat + (b.lat - a.lat) * f])
      }
    }
    track = {
      line: feature.geometry.coordinates.map(project),
      points: points.map((p) => {
        const [x, y] = project([p.lon, p.lat])
        return { x, y, time: p.time, wind: p.wind, status: p.status, nm: p.nm }
      }),
      closest,
    }
    cite(feature.properties.source_ref)
  }
  return {
    id: s.event_id,
    title: s.name,
    // "Helene 2024"; an unnamed storm keeps its research name without the verb ("1928 hurricane").
    label: named ? `${named} ${year}` : s.name.replace(/ (passes|crosses) .*$/, ''),
    name: named,
    year,
    start: s.start_date,
    end: s.end_date,
    hurdat: s.hurdat_id || null,
    closestNm: num(s.closest_approach_nm),
    closestMi: num(s.closest_approach_mi),
    closestTime: s.closest_approach_utc ? utc(s.closest_approach_utc) : null,
    side: s.side_of_island || null,
    windKt: num(s.wind_at_closest_kt),
    waterLevels: s.tampa_bay_water_levels,
    effects: s.documented_island_effects,
    evidence:
      (assert.ok(evidence.includes(s.island_effects_evidence_class), s.event_id),
      s.island_effects_evidence_class),
    sources: cite(s.source_refs),
    track,
  }
})
assert.equal(storms.length, 23, 'Expected 23 storms')
const stormOf = (name) => storms.find((s) => s.name?.toLowerCase() === name)

// ── Flood model ──────────────────────────────────────────────────────────────
const stats = JSON.parse(text('flood-model/flood-area-stats.json'))
const levels = Object.entries(stats)
  .filter(([key]) => key.startsWith('wl_'))
  .map(([key, v]) => ({
    level: +key.slice(3),
    acres: v.connected_flooded_acres,
    share: v.share,
    belowLevelAcres: v.unconnected_below_wl_acres,
    depth: {
      p25: v.depth_ft_p25,
      median: v.depth_ft_median,
      p75: v.depth_ft_p75,
      max: v.depth_ft_max,
    },
  }))
  .sort((a, b) => a.level - b.level)
const [g5, g25, g50, g75, g95] = stats.land_ground_ft_percentiles_5_25_50_75_95

const meta = JSON.parse(text('flood-model/flood-threshold-4m.json'))
const png = decodePng(readFileSync(root + 'flood-model/flood-threshold-4m.png'))
assert.equal(png.width, meta.width)
assert.equal(png.height, meta.height)
// lon/lat → pixel, an affine fit through three corners (UTM over 4 km is near enough to affine).
function affine(c, W, H) {
  const [[x1, y1], [x2, y2], [x3, y3]] = [c.nw, c.ne, c.sw]
  const det = x1 * (y2 - y3) - y1 * (x2 - x3) + (x2 * y3 - x3 * y2)
  const solve = (a, b, d) => [
    (a * (y2 - y3) - y1 * (b - d) + (b * y3 - d * y2)) / det,
    (x1 * (b - d) - a * (x2 - x3) + (x2 * d - x3 * b)) / det,
    (x1 * (y2 * d - y3 * b) - y1 * (x2 * d - x3 * b) + a * (x2 * y3 - x3 * y2)) / det,
  ]
  return { px: solve(0, W, 0), py: solve(0, 0, H) }
}
const fit = affine(meta.corners_lonlat, png.width, png.height)
const toPixel = (lon, lat) => [
  fit.px[0] * lon + fit.px[1] * lat + fit.px[2],
  fit.py[0] * lon + fit.py[1] * lat + fit.py[2],
]
{
  const [sx, sy] = toPixel(...meta.corners_lonlat.se)
  assert.ok(
    Math.abs(sx - png.width) < 2 && Math.abs(sy - png.height) < 2,
    'Raster corners do not agree',
  )
}
// Land is any cell with a threshold (1..254); 0 is water, 255 no data. The frame also holds the
// mainland and Harbour Island, so the island is the set of land patches holding a Davis Islands parcel.
const { width: W, height: H, pixels } = png
const label = new Int32Array(W * H)
let patches = 0
for (let start = 0; start < W * H; start++) {
  if (label[start] || pixels[start] === 0 || pixels[start] === 255) continue
  label[start] = ++patches
  const queue = [start]
  while (queue.length) {
    const at = queue.pop()
    const x = at % W
    for (const next of [at - W, at + W, x ? at - 1 : -1, x < W - 1 ? at + 1 : -1]) {
      if (next < 0 || next >= W * H || label[next] || pixels[next] === 0 || pixels[next] === 255)
        continue
      label[next] = patches
      queue.push(next)
    }
  }
}
const islandPatches = new Set()
for (const p of table('flood-model/parcel-flood-estimates-helene.csv')) {
  const [x, y] = toPixel(num(p.centroid_lon), num(p.centroid_lat)).map(Math.floor)
  if (x >= 0 && y >= 0 && x < W && y < H && label[y * W + x]) islandPatches.add(label[y * W + x])
}
let [x0, y0, x1, y1] = [W, H, 0, 0]
let islandCells = 0
const counts = new Array(256).fill(0)
for (let i = 0; i < W * H; i++) {
  if (!islandPatches.has(label[i])) continue
  islandCells++
  counts[pixels[i]]++
  const [x, y] = [i % W, Math.floor(i / W)]
  ;[x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)]
}
const margin = 8
;[x0, y0, x1, y1] = [
  Math.max(0, x0 - margin),
  Math.max(0, y0 - margin),
  Math.min(W - 1, x1 + margin),
  Math.min(H - 1, y1 + margin),
]
const crop = { width: x1 - x0 + 1, height: y1 - y0 + 1, pixels: null }
crop.pixels = new Uint8Array(crop.width * crop.height)
for (let y = 0; y < crop.height; y++)
  for (let x = 0; x < crop.width; x++) {
    const i = (y + y0) * W + (x + x0)
    // Island cells keep their threshold. Water stays 0. Other land (mainland, Harbour Island) is 255:
    // shown as context, never shaded, because the page speaks for the island only.
    crop.pixels[y * crop.width + x] = islandPatches.has(label[i])
      ? pixels[i]
      : pixels[i] === 0
        ? 0
        : 255
  }
const cellAcres = (meta.pixel_size_m * meta.pixel_size_m) / 4046.86
const islandAcres = islandCells * cellAcres
assert.ok(
  Math.abs(islandAcres - stats.land_area_acres) / stats.land_area_acres < 0.02,
  'Island mask does not match the research land area: ' + islandAcres,
)
// Share of island cells reached at each tenth of a foot, 0.0 to 12.0 ft NAVD88.
const curve = []
let reached = 0
for (let v = 0; v <= 120; v++) {
  if (v > 0) reached += counts[v]
  curve.push(round(reached / islandCells, 4))
}
// The 4 m map takes the lowest of four 2 m cells, so it runs a little wetter than the 2 m figures.
for (const l of levels)
  assert.ok(
    Math.abs(curve[Math.round(l.level * 10)] - l.share) < 0.08,
    'Raster share at ' + l.level,
  )

// Pixel position of a few landmarks, for labels on the canvas.
const at = (lon, lat) => toPixel(lon, lat).map((v, i) => round(v - (i ? y0 : x0), 1))
const flood = {
  landAcres: stats.land_area_acres,
  ground: { p5: g5, p25: g25, median: g50, p75: g75, p95: g95 },
  levels,
  curve,
  raster: {
    src: '/' + rasterOut.replace(/^public\//, ''),
    width: crop.width,
    height: crop.height,
    cellMetres: meta.pixel_size_m,
    islandCells,
    northUp: true,
    landmarks: [
      { name: 'The Village', at: at(-82.4536, 27.9266) },
      { name: 'Peter O. Knight Airport', at: at(-82.44933, 27.9155) },
      { name: 'Roy Jenkins Pool', at: at(-82.45471, 27.92929) },
    ],
  },
}
cite('src-1212 src-1219')

// The hours Helene's water at East Bay passed each whole foot, from the hourly record.
const crossings = (storm) => {
  const { times, series } = hourly[storm]
  const level = series[islandGauge].level
  const found = []
  for (const mark of [5, 6, 7, 8]) {
    for (let i = 1; i < level.length; i++) {
      if (level[i - 1] < mark && level[i] >= mark) {
        const f = (mark - level[i - 1]) / (level[i] - level[i - 1])
        const t = Date.parse(times[i - 1]) + f * 3600000
        found.push({
          level: mark,
          time: new Date(Math.round(t / 60000) * 60000).toISOString(),
          share: curve[mark * 10],
        })
        break
      }
    }
  }
  return found
}

// ── NFIP ─────────────────────────────────────────────────────────────────────
const claims = table('nfip/nfip-claims-by-event.csv')
const policies = table('nfip/nfip-policies-in-force-2024-09-26.csv')
const tract = 'davis_islands_tract_5401'
const claimRow = (r) => ({
  claims: num(r.claims),
  paidClaims: num(r.claims_with_payment),
  paid: num(r.paid_total_usd),
  building: num(r.paid_building_usd),
  contents: num(r.paid_contents_usd),
})
const islandEvents = claims
  .filter((r) => r.area === tract && r.census_block_group === 'ALL')
  .map((r) => ({ event: r.flood_event, ...claimRow(r) }))
const totals = islandEvents.reduce(
  (t, e) => ({ claims: t.claims + e.claims, paid: t.paid + e.paid }),
  { claims: 0, paid: 0 },
)
// Named storms with a water level at East Bay, set beside the island's claims.
const eta = storms.find((s) => s.name === 'Eta')
const etaLevel = num(eta.waterLevels.match(/East Bay ([\d.]+) ft NAVD88/)?.[1])
assert.equal(etaLevel, 4.47, 'Eta level at East Bay')
const ladder = [
  ['Milton', 'milton', 'Hurricane Milton'],
  ['Debby', 'debby', 'Hurricane Debby'],
  ['Eta', null, 'Hurricane Eta'],
  ['Idalia', 'idalia', 'Hurricane Idalia'],
  ['Helene', 'helene', 'Hurricane Helene'],
].map(([name, key, event]) => {
  const storm = stormOf(name.toLowerCase())
  const row = islandEvents.find((e) => e.event === event)
  return {
    name,
    year: storm.year,
    level: key ? peakOf(key).max : etaLevel,
    levelSource: key ? 'NOAA CO-OPS, verified 6-minute' : 'City of Tampa vulnerability assessment',
    claims: row?.claims ?? 0,
    paid: row?.paid ?? 0,
    share: curve[Math.round((key ? peakOf(key).max : etaLevel) * 10)],
  }
})
const policyTotal = policies.reduce((t, p) => t + num(p.policies), 0)
const blockGroups = [...new Set(policies.map((p) => p.census_block_group))].sort().map((bg) => {
  const helene = claims.find(
    (r) => r.flood_event === 'Hurricane Helene' && r.census_block_group === bg,
  )
  assert.ok(helene, 'No Helene row for block group ' + bg)
  return {
    blockGroup: bg,
    policies: policies
      .filter((p) => p.census_block_group === bg)
      .reduce((t, p) => t + num(p.policies), 0),
    ...claimRow(helene),
  }
})
const heleneIsland = islandEvents.find((e) => e.event === 'Hurricane Helene')
assert.equal(
  blockGroups.reduce((t, b) => t + b.claims, 0),
  heleneIsland.claims,
  'Block groups add up to the tract',
)
const nearby = claims
  .filter(
    (r) =>
      r.area === 'zip_33606_other' &&
      r.census_block_group === 'ALL' &&
      r.flood_event === 'Hurricane Helene',
  )
  .map(claimRow)[0]
const nfip = {
  area: 'Census tract 12057005401, which is exactly the island',
  events: islandEvents,
  totals,
  helene: heleneIsland,
  milton: islandEvents.find((e) => e.event === 'Hurricane Milton'),
  heleneNearby: nearby,
  policiesInForce: policyTotal,
  blockGroups,
  ladder,
}
cite('src-1215 src-1216 src-1217')

// ── Demolitions ──────────────────────────────────────────────────────────────
const byYear = table('demolitions/demolitions-by-year.csv').map((r) => ({
  year: +r.year,
  parcels: num(r.parcels_with_full_demolition_permit),
  explicit: num(r.of_which_explicit_description),
  stormWording: num(r.of_which_storm_wording),
  note: r.note || (r.year === '2005' ? 'one record: the permit history is thin before 2006' : ''),
}))
assert.deepEqual([byYear[0].year, byYear.at(-1).year], [2005, 2026])
const steady = byYear.filter((r) => r.year >= 2006 && r.year <= 2023)
const baseline = round(steady.reduce((t, r) => t + r.parcels, 0) / steady.length, 1)
const parcels = table('demolitions/post-helene-demolitions-by-parcel.csv')
const rebuildKey = 'first_new_construction_permit_date_after_demolition'
const months = []
for (
  let d = new Date(Date.UTC(2024, 8, 1));
  d <= new Date(Date.UTC(2026, 11, 1));
  d.setUTCMonth(d.getUTCMonth() + 1)
)
  months.push(d.toISOString().slice(0, 7))
const byMonth = months.map((month) => ({
  month,
  demolitions: parcels.filter((p) => p.first_demolition_issue_date.startsWith(month)).length,
  newConstruction: parcels.filter((p) => p[rebuildKey].startsWith(month)).length,
}))
assert.equal(
  byMonth.reduce((t, m) => t + m.demolitions, 0),
  parcels.length,
  'Every parcel has a month',
)
const firstDate = parcels.map((p) => p.first_demolition_issue_date).sort()[0]
const elapsedMonths = (Date.parse('2026-12-16') - Date.parse('2024-09-26')) / (30.44 * 86400000)
const demolitions = {
  byYear,
  baseline: {
    from: 2006,
    to: 2023,
    perYear: baseline,
    expectedSinceHelene: Math.round((baseline * elapsedMonths) / 12),
  },
  postHelene: {
    from: '2024-09-26',
    to: '2026-12-16',
    first: firstDate,
    parcels: parcels.length,
    explicit: parcels.filter((p) => p.demolition_class === 'full_explicit').length,
    stormWording: parcels.filter((p) => p.storm_wording_in_any_permit === 'True').length,
    withNewConstruction: parcels.filter((p) => p[rebuildKey]).length,
    clearedOnRoll: parcels.filter((p) => p.roll_status_2026.startsWith('no_building')).length,
    standingOnRoll: parcels.filter((p) => p.roll_status_2026.startsWith('building_still')).length,
    byMonth,
  },
}
cite('src-1213')

// ── Power: county-level only (no island record exists) ──────────────────────
const outageRows = table('outages/teco-hillsborough-psc-2024.csv')
const outages = Object.fromEntries(
  ['helene', 'milton'].map((storm) => {
    const rows = outageRows.filter((r) => r.storm === storm)
    const worst = rows.reduce((a, b) => (num(b.pct_out) > num(a.pct_out) ? b : a))
    assert.match(
      worst.report_time_local,
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}-04:00$/,
      'Outage report time',
    )
    return [
      storm,
      {
        utility: worst.utility,
        county: worst.county,
        pctOut: num(worst.pct_out),
        accountsOut: num(worst.accounts_out),
        time: new Date(worst.report_time_local.replace('-04:00', ':00-04:00')).toISOString(),
      },
    ]
  }),
)
assert.equal(outages.milton.pctOut, 75.6, 'Milton outage peak')
cite('src-1218')

// ── Sources, as the page may show them ───────────────────────────────────────
cite('src-1201 src-1202 src-1206 src-1221 src-1246')
// The replay's recorded notes: the airfield under water, and the hospital's flood barrier.
cite('src-1225 src-1227 src-1229 src-1230')
const sources = [...cited].sort().map((id) => {
  const s = catalog.find((c) => c.id === id)
  assert.ok(s && s.title, 'Missing source ' + id)
  return {
    id,
    title: s.title,
    publisher: s.publisher ?? s.repository ?? '',
    creator: s.creator ?? '',
    date: s.date_published ?? '',
    kind: s.kind ?? '',
    href: safe(s.url, id),
  }
})

const storms2024 = { helene: stormOf('helene').id, milton: stormOf('milton').id }
const compiled = {
  asOf: '2026-12-16',
  datum: 'NAVD88',
  islandGauge,
  stations,
  storms,
  focus: storms2024,
  map,
  hourly,
  peaks,
  crossings: { helene: crossings('helene') },
  flood,
  nfip,
  demolitions,
  outages,
  sources,
}

// Nothing private, parcel-level or free-text from intake may leave research/.
const serial = JSON.stringify(compiled)
assert.ok(
  !/"(folio|site_address|owner|applicant|mailing|notes|permit_number|permit_url|description)"/.test(
    serial,
  ),
  'A parcel-level or intake field reached the storms record',
)
assert.ok(
  !/\b\d{2,5} [NSEW]?\.? ?[A-Z][a-z]+ (Ave|Blvd|St|Dr|Way|Ct|Pl|Cir|Ln|Rd)\b/.test(serial),
  'A street address reached the storms record',
)
assert.ok(!/BDE-\d|aca-prod\.accela/.test(serial), 'A permit number reached the storms record')
assert.ok(
  !/r2\.dev|cloudflarestorage|AIza[\w-]{20,}/.test(serial),
  'A private host or key reached the storms record',
)

// The record behind the 3D replay: tracks with wind radii, the outage curves, parcel counts and lots.
export const replay = theatre({
  table,
  num,
  utc,
  fit,
  crop: { x0, y0 },
  asOf: compiled.asOf,
})

if (process.argv[1]?.endsWith('compile-storms.mjs')) {
  const json = serial + '\n'
  if (!existsSync(out) || readFileSync(out, 'utf8') !== json) writeFileSync(out, json)
  const replayJson = JSON.stringify(replay) + '\n'
  if (!existsSync(theatreOut) || readFileSync(theatreOut, 'utf8') !== replayJson)
    writeFileSync(theatreOut, replayJson)
  mkdirSync(rasterOut.replace(/\/[^/]+$/, ''), { recursive: true })
  const image = encodePng(crop)
  if (!existsSync(rasterOut) || !readFileSync(rasterOut).equals(image))
    writeFileSync(rasterOut, image)
  console.log(
    `Storms compiled · ${storms.length} storms · ${storms.filter((s) => s.track).length} tracks · ` +
      `${Object.values(hourly).reduce((t, h) => t + h.times.length * h.stations.length, 0)} gauge hours · ` +
      `island ${islandAcres.toFixed(1)} acres in ${crop.width}×${crop.height} cells · ${sources.length} sources`,
  )
}
export default compiled
