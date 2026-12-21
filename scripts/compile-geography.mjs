// Dated land of Davis Islands (G07). Reads data/geography/land-states.geojson, checks it, and writes
// the ignored public/geography.json (outlines the 3D atlas fetches) and
// src/content/geography.generated.json (everything else: dates, provenance, claims, sources, areas).
// Nothing under research/ is written. See data/geography/README.md for how the outlines were made.
import { readFileSync, writeFileSync, existsSync, mkdirSync, globSync } from 'node:fs'
import { strict as assert } from 'node:assert'

const json = (path) => JSON.parse(readFileSync(path, 'utf8'))
const states = json('data/geography/land-states.geojson')
const maps = json('data/geography/sources.json')

// Research claims and sources, from every catalog. A claim cited by the geography must exist, once,
// with the same text wherever it is repeated.
const researchRows = (name) => {
  const rows = new Map()
  for (const file of globSync('research/**/catalog/' + name + '.json').sort()) {
    for (const row of json(file)) {
      const seen = rows.get(row.id)
      if (seen) assert.equal(JSON.stringify(seen.value ?? seen.title), JSON.stringify(row.value ?? row.title), 'Two versions of ' + row.id)
      else rows.set(row.id, row)
    }
  }
  return rows
}
const researchClaims = researchRows('claims')
const researchSources = researchRows('sources')

// Promotion is explicit, as in compile-catalog.mjs: the geography may quote only these claims.
const reviewed = `clm-0044 clm-0049 clm-0050 clm-0086 clm-0088 clm-0107 clm-0108 clm-0109 clm-0110
clm-9332 clm-9314 clm-9512 clm-9514 clm-9915 clm-9922 clm-9926 clm-4213 clm-4242 clm-4244`.split(/\s+/)

const ROLES = new Set(['land', 'plan', 'transition', 'inferred', 'zone', 'change', 'bridge'])
const CLASSES = new Set(['verified_primary_fact', 'corroborated_fact', 'interpretation', 'estimate', 'unverified_assertion'])
const BOUNDS = { west: -82.475, east: -82.43, south: 27.895, north: 27.95 }
const DATE = /^\d{4}(-\d{2}(-\d{2})?)?$/

// A date string to the instant it starts: '1934-06' is 1 June 1934.
const startOf = (d) => {
  const [y, m = '01', day = '01'] = d.split('-')
  return Date.UTC(+y, +m - 1, +day)
}

const ids = new Set()
const outlines = []
const features = []
const citedClaims = new Set()
const citedSources = new Set()
for (const { properties: p, geometry } of states.features) {
  assert.ok(p.id && !ids.has(p.id), 'Duplicate or missing id ' + p.id)
  ids.add(p.id)
  assert.ok(ROLES.has(p.role), p.id + ' role ' + p.role)
  assert.ok(CLASSES.has(p.evidence_class), p.id + ' evidence class ' + p.evidence_class)
  assert.ok(p.method?.trim(), p.id + ' method')
  const start = p.depicted_start ?? p.start
  const end = p.depicted_end_exclusive ?? p.end_exclusive ?? null
  if (p.role !== 'change') {
    assert.ok(DATE.test(start), p.id + ' start ' + start)
    assert.ok(end === null || (DATE.test(end) && startOf(end) > startOf(start)), p.id + ' interval')
  }
  for (const c of p.claims ?? []) {
    assert.ok(researchClaims.has(c), p.id + ' cites missing claim ' + c)
    assert.ok(reviewed.includes(c), p.id + ' cites unreviewed claim ' + c)
    citedClaims.add(c)
  }
  for (const s of p.source_refs ?? []) {
    if (s.startsWith('geo-usgs-')) assert.ok(maps.some((m) => 'geo-' + m.id === s), p.id + ' ' + s)
    else if (s === 'geo-g01') {
    } else if (s.startsWith('src-')) assert.ok(researchSources.has(s), p.id + ' ' + s)
    else assert.ok(s.startsWith('research/') && existsSync(s), p.id + ' ' + s)
    citedSources.add(s)
  }
  for (const f of p.research_features ?? []) assert.ok(/^[a-z0-9-]+$/.test(f), f)
  if (p.role === 'change') assert.ok(ids.has(p.from) && ids.has(p.to), p.id + ' from/to')
  if (p.role === 'transition') {
    assert.equal(geometry, null, p.id + ' has no outline')
    for (const k of ['ghost', 'plan', 'making']) assert.ok(states.features.some((f) => f.properties.id === p[k]), p.id + ' ' + k)
  }

  // Outlines: closed rings inside the island's window, six decimals.
  if (geometry) {
    const polygons =
      geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : null
    const lines =
      geometry.type === 'LineString' ? [geometry.coordinates] : geometry.type === 'MultiLineString' ? geometry.coordinates : null
    assert.ok(polygons || lines, p.id + ' geometry ' + geometry.type)
    assert.equal(!!lines, p.role === 'bridge', p.id + ' bridges are lines, everything else polygons')
    const points = (polygons ?? [lines]).flat(2)
    for (const [lon, lat] of points) {
      assert.ok(lon > BOUNDS.west && lon < BOUNDS.east && lat > BOUNDS.south && lat < BOUNDS.north, p.id + ' out of bounds')
      assert.equal(+lon.toFixed(6), lon)
      assert.equal(+lat.toFixed(6), lat)
    }
    for (const rings of polygons ?? []) {
      for (const ring of rings) {
        assert.ok(ring.length >= 4, p.id + ' short ring')
        assert.deepEqual(ring[0], ring.at(-1), p.id + ' open ring')
      }
    }
    outlines.push(polygons ? { id: p.id, polygons } : { id: p.id, lines })
  }
  const { pieces, ...rest } = p
  features.push({
    ...rest,
    start: start ?? null,
    end: end,
    // Change pieces carry their centre and size, for the panel; the outline is in public/geography.json.
    pieces: pieces ?? [],
  })
}

const sourceEntry = (id) => {
  if (id.startsWith('geo-usgs-')) {
    const m = maps.find((x) => 'geo-' + x.id === id)
    return {
      id,
      title: m.title,
      date: m.map_date,
      creator: m.creator,
      href: m.url,
      rights: m.rights,
      note: [m.depicted_basis, m.positional_uncertainty_note].filter(Boolean).join(' '),
    }
  }
  if (id === 'geo-g01')
    return {
      id,
      title: 'OpenStreetMap coastline, extract of 15 December 2026 (G01)',
      date: '2026-12-15',
      creator: 'OpenStreetMap contributors',
      href: 'https://www.openstreetmap.org/copyright',
      rights: 'ODbL 1.0',
      note: '',
    }
  if (id.startsWith('research/'))
    return { id, title: 'Research file ' + id.slice(9), date: '', creator: 'Research catalog', href: '', rights: '', note: '' }
  const s = researchSources.get(id)
  return {
    id,
    title: s.title,
    date: s.date ?? s.date_published ?? '',
    creator: s.creator ?? '',
    href: typeof s.url === 'string' && s.url.startsWith('https:') ? s.url : '',
    rights: s.rights ?? '',
    note: '',
  }
}
// Every promoted claim is published: the features cite most of them, and the year panel quotes the
// rest (the 1931 and 1941 structure counts and the 1944 map note). A test checks the panel's ids.
const claims = reviewed.sort().map((id) => {
  const c = researchClaims.get(id)
  assert.ok(c, 'Missing claim ' + id)
  assert.ok(CLASSES.has(c.evidence_class) && c.value?.trim() && c.source_refs.length, id)
  for (const s of c.source_refs) citedSources.add(s)
  return {
    id,
    value: c.value,
    start: c.start ?? null,
    end: c.end ?? null,
    precision: c.precision ?? null,
    evidence_class: c.evidence_class,
    source_refs: c.source_refs,
  }
})
for (const s of citedSources) assert.ok(s.startsWith('geo-') || s.startsWith('research/') || researchSources.has(s), 'Missing source ' + s)
const sources = [...citedSources].sort().map(sourceEntry)

// Where each landmark stands against each outline: inside, within the outline's uncertainty of its
// edge, or out in the water. The year engine uses this so no landmark is drawn on water.
const local = ([lon, lat]) => [(lon + 82.458) * 98432.57, (27.922 - lat) * 110818.18]
const inRing = ([x, y], ring) => {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}
const toSegment = ([x, y], [ax, ay], [bx, by]) => {
  const dx = bx - ax
  const dy = by - ay
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(x - ax - t * dx, y - ay - t * dy)
}
const ground = (point, polygons, tolerance) => {
  const q = local(point)
  let edge = Infinity
  let inside = false
  for (const rings of polygons) {
    const metric = rings.map((ring) => ring.map(local))
    if (inRing(q, metric[0]) && !metric.slice(1).some((hole) => inRing(q, hole))) inside = true
    for (const ring of metric) for (let i = 1; i < ring.length; i++) edge = Math.min(edge, toSegment(q, ring[i - 1], ring[i]))
  }
  return inside ? 'in' : edge <= tolerance ? 'edge' : 'out'
}
const landmarks = json('src/content/landmark-index.generated.json').landmarks
/** Where a point stands on every dated outline: in, at the edge within the map's accuracy, or out. */
const groundOf = (point) =>
  Object.fromEntries(
    outlines
      .filter((o) => o.polygons && ['land', 'inferred', 'zone'].includes(features.find((x) => x.id === o.id).role))
      .map((o) => {
        const f = features.find((x) => x.id === o.id)
        return [o.id, ground(point, o.polygons, Math.max(15, f.positional_uncertainty_m ?? 0))]
      }),
  )
const landmarkGround = Object.fromEntries(landmarks.map((l) => [l.slug, groundOf(l.point)]))
// The events on the map (crashes, a fire, a landing), tested the same way, so none is pinned on water.
// compile-old-tampa-photos.mjs runs first in `npm run catalog`; without its file there are no events.
const eventsFile = 'src/content/old-tampa-photos.generated.json'
const eventGround = existsSync(eventsFile)
  ? Object.fromEntries(json(eventsFile).events.filter((e) => e.point).map((e) => [e.slug, groundOf(e.point)]))
  : {}
// The other places of the neighbourhood directory with a sourced point (compile-gazetteer.mjs runs
// first), by gazetteer id, so the small place dots on the map are never drawn on water either.
const gazetteerFile = 'src/content/gazetteer.generated.json'
const placeGround = existsSync(gazetteerFile)
  ? Object.fromEntries(json(gazetteerFile).records.filter((r) => r.point).map((r) => [r.id, groundOf(r.point)]))
  : {}
const land = features.filter((f) => f.role === 'land')
assert.ok(land.length >= 3)
const generated = {
  features,
  landmarkGround,
  eventGround,
  placeGround,
  claims,
  sources,
  maps: maps.map(({ id, title, map_date, url, scale, depicted_start, depicted_end_exclusive }) => ({
    id: 'geo-' + id,
    title,
    date: map_date,
    href: url,
    scale,
    traced: !!depicted_start,
    start: depicted_start ?? null,
    end: depicted_end_exclusive ?? null,
  })),
}
const geometryFile = { generated_by: 'scripts/compile-geography.mjs', crs: 'WGS84 [longitude, latitude]', outlines }

const write = (file, object) => {
  const text = JSON.stringify(object) + '\n'
  if (!existsSync(file) || readFileSync(file, 'utf8') !== text) writeFileSync(file, text)
}
mkdirSync('public', { recursive: true })
write('public/geography.json', geometryFile)
write('src/content/geography.generated.json', generated)
console.log(
  'Geography checked · ' +
    land.length +
    ' dated outlines · ' +
    features.filter((f) => f.role === 'change').length +
    ' changes · ' +
    features.filter((f) => f.role === 'bridge').length +
    ' bridges · ' +
    claims.length +
    ' claims',
)
