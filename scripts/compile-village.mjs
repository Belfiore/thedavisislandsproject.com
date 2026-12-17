// Publication boundary for the Village (East Davis Boulevard, 200 to 340).
// Rule-based: every Village building, state, unit, occupancy and dated observation is projected,
// each with its evidence class. Free-text intake fields that can hold permit wording or personal
// names (basis, notes, permit descriptions, validity_basis) never leave research/.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'

const root = process.env.RESEARCH_ROOT ?? 'research/'
const out = process.env.VILLAGE_OUT ?? 'src/content/village.generated.json'
const text = (path) => readFileSync(root + path, 'utf8')
const read = (path) => JSON.parse(text(path))

/** Minimal RFC 4180 reader: quoted fields, doubled quotes, newlines inside quotes. */
export function csv(source) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let i = 0; i < source.length; i++) {
    const c = source[i]
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') (field += '"'), i++
      else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') row.push(field), (field = '')
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && source[i + 1] === '\n') i++
      row.push(field), (field = '')
      if (row.length > 1 || row[0] !== '') rows.push(row)
      row = []
    } else field += c
  }
  if (field !== '' || row.length) row.push(field), rows.push(row)
  const [head, ...body] = rows
  return body.map((r) => Object.fromEntries(head.map((key, i) => [key, r[i] ?? ''])))
}
const table = (path) => csv(text(path))
const number = (value) => (value === '' || value == null || isNaN(+value) ? null : +value)

export const classes = [
  'verified_primary_fact',
  'corroborated_fact',
  'interpretation',
  'estimate',
  'community_recollection',
  'unverified_assertion',
  'speculation',
  'unknown',
]
const cls = (value, at) => {
  const v = value || 'unknown'
  assert.ok(classes.includes(v), 'Unknown evidence class ' + v + ' at ' + at)
  return v
}
/** Record ids of one kind, whatever separator the research file used. */
const refs = (value, prefix) => [
  ...new Set((Array.isArray(value) ? value.join(' ') : String(value ?? '')).match(new RegExp(prefix + '\\d+', 'g')) ?? []),
]

const index = read('index.json')
const scope = (id) => id === 'bld-0005' || (id >= 'bld-0018' && id <= 'bld-0034')
const catalog = (name) => read(index.catalogs[name])
const architecture = 'datasets/architecture/'

// ── Buildings ────────────────────────────────────────────────────────────────
const metrics = new Map(
  table(architecture + 'village-building-metrics.csv').map((m) => [m.building_ref, m]),
)
const outlines = new Map(
  read(architecture + 'village-footprints-city-2026.geojson').features.map((f) => {
    assert.equal(f.geometry.type, 'Polygon', f.properties.building_ref)
    const ring = f.geometry.coordinates[0]
    for (const [lon, lat] of ring)
      assert.ok(lon < -82.44 && lon > -82.47 && lat > 27.9 && lat < 27.94, 'Outline off the island')
    return [
      f.properties.building_ref,
      { ring: ring.map(([lon, lat]) => [+lon.toFixed(7), +lat.toFixed(7)]), asOf: f.properties.valid_as_of },
    ]
  }),
)
const lidar = table(architecture + 'village-lidar-heights.csv')
  .filter((r) => r.published === 'yes')
  .map((r) => ({
    building: r.building_ref,
    epoch: +r.lidar_epoch,
    asOf: r.valid_as_of,
    edge: number(r.edge_band_p50_m),
    roof: number(r.roof_p50_m),
    top: number(r.roof_p98_m),
    form: r.roof_form_interpretation,
    evidence_class: cls(r.evidence_class, 'lidar ' + r.building_ref),
  }))

/** Text an attribute may publish. Permit wording is reduced to its dates. */
function attributeText(name, value) {
  if (value && typeof value === 'object') return ''
  const s = String(value ?? '')
  if (name === 'signage' && /^Sign permits:/i.test(s)) {
    const dates = s.match(/\d{4}-\d{2}-\d{2}/g)
    return dates ? 'Sign permits issued ' + dates.join(', ') : 'No sign permit in the assessor’s list'
  }
  return s
}
const basisKind = (s = '') =>
  /permit/i.test(s)
    ? 'permit'
    : /aerial|flight|photograph/i.test(s)
      ? 'observation'
      : /HCPA|assessor/i.test(s)
        ? 'assessor'
        : /NRHP|report/i.test(s)
          ? 'report'
          : 'unknown'
const states = catalog('building_states')
  .filter((s) => scope(s.building_ref))
  .map((s) => {
    const exists = String(s.existence.value)
    return {
      id: s.id,
      building: s.building_ref,
      label: s.label,
      period: s.period_code,
      from: s.valid_from,
      to: s.valid_to,
      startBasis: basisKind(s.validity_basis),
      observedFirst: s.observed_first,
      observedLast: s.observed_last,
      exists: exists === 'absent' ? 'absent' : exists === 'present' ? 'present' : 'earlier',
      existsClass: cls(s.existence.evidence_class, s.id),
      sources: refs(s.existence.source_refs, 'src-'),
      attributes: Object.fromEntries(
        Object.entries(s.attributes).map(([name, a]) => [
          name,
          {
            text: attributeText(name, a.value),
            ...(a.value && typeof a.value === 'object' ? { measure: a.value } : {}),
            ...(typeof a.value === 'number' ? { measure: a.value } : {}),
            evidence_class: cls(a.evidence_class, s.id + '.' + name),
            confidence: a.confidence ?? 'unknown',
            sources: refs(a.source_refs, 'src-'),
            assets: refs(a.asset_refs ?? [], 'ast-'),
            ...(a.observed ? { observed: a.observed } : {}),
          },
        ]),
      ),
    }
  })

const permit = /^permit/i
const changes = table(architecture + 'village-building-change-timeline.csv').map((c) => ({
  building: c.building_ref,
  date: c.date,
  type: c.change_type,
  // Permit descriptions are not republished (ADR-1202): type and date only.
  text: permit.test(c.change_type) ? '' : c.description,
  physical: c.physical_change === 'yes',
  evidence_class: cls(c.evidence_class, 'change ' + c.building_ref + ' ' + c.date),
  sources: refs(c.source_refs, 'src-'),
  record: permit.test(c.change_type) ? '' : c.record_ref,
}))

const frontage = new Map(
  table(architecture + 'village-units-frontage.csv').map((u) => [u.unit_ref, u]),
)
const unitRows = [...catalog('commercial_units'), ...read('architecture/catalog/commercial-units.json')]
const units = unitRows
  .filter((u) => scope(u.building_ref))
  .map((u) => {
    const f = frontage.get(u.id)
    const first = u.addresses?.[0] ?? {}
    return {
      id: u.id,
      building: u.building_ref,
      label: u.label ?? '',
      address: first.address ?? first.address_as_recorded ?? f?.address ?? '',
      addressAsOf: first.as_of ?? '',
      status: f?.address_status_city ?? '',
      frontage: number(f?.frontage_estimate_m),
      station: number(f?.street_station_m),
      boundariesKnown: !!u.boundaries_known,
      sources: refs(u.source_refs, 'src-'),
    }
  })

const flood = new Map(
  table('datasets/storms/flood-model/parcel-flood-estimates-helene.csv').map((r) => [r.folio, r]),
)
const buildings = catalog('buildings')
  .filter((b) => scope(b.id))
  .map((b) => {
    const m = metrics.get(b.id)
    assert.ok(m && outlines.has(b.id), 'No measured outline for ' + b.id)
    const f = flood.get(m.hcpa_folio)
    return {
      id: b.id,
      name: b.name,
      address: m.site_address,
      side: m.side.startsWith('east') ? 'odd' : 'even',
      // Assessor year built is an estimate, never a construction date.
      assessorYear: number(b.assessor?.year_built_act),
      storeys: number(b.assessor?.stories),
      existence: {
        start: b.existence?.start ?? null,
        end: b.existence?.end ?? null,
        precision: b.existence?.precision ?? 'unknown',
      },
      outline: outlines.get(b.id),
      measured: {
        area: number(m.footprint_area_m2),
        frontage: number(m.span_along_street_m),
        depth: number(m.depth_from_street_m),
        setback: number(m.setback_to_centerline_m),
        station: number(m.street_station_m),
        evidence_class: cls(m.evidence_class, 'metrics ' + b.id),
      },
      lidar: lidar.filter((l) => l.building === b.id).map(({ building, ...rest }) => rest),
      // Modelled, not measured. Commercial buildings on East Davis only.
      helene: f
        ? {
            depthFt: number(f.depth_ft_median_ground_eastbay_peak),
            groundFt: number(f.ground_ft_median),
            floodedShare: number(f.flooded_share_eastbay_peak),
          }
        : null,
    }
  })
assert.equal(buildings.length, 18, 'Expected the 18 Village buildings')

// ── Businesses and occupancies ───────────────────────────────────────────────
const coverage = table('archive/village-photo-coverage.csv')
const photo = new Map(
  coverage.map((r) => [
    r.business_id,
    r.status === 'NO PHOTO FOUND: ask community'
      ? 'wanted'
      : /^NO PHOTO/i.test(r.status)
        ? 'wanted'
        : r.earliest_photo_date
          ? 'dated'
          : 'other',
  ]),
)
const occupancies = catalog('occupancies')
  .filter((o) => scope(o.building_ref))
  .map((o) => ({
    id: o.id,
    business: o.business_ref,
    building: o.building_ref,
    unit: o.unit_ref ?? null,
    address: o.address_as_recorded ?? '',
    first: o.first_observed ?? null,
    last: o.last_observed ?? null,
    earliest: o.earliest_possible_start ?? null,
    latest: o.latest_possible_end ?? null,
    opened: o.reported_opening ?? null,
    closed: o.reported_closing ?? null,
    precision: o.precision ?? 'unknown',
    evidence_class: cls(o.evidence_class, o.id),
    startClass: cls(o.start_evidence_class ?? o.evidence_class, o.id),
    endClass: cls(o.end_evidence_class ?? o.evidence_class, o.id),
    observations: (o.observations ?? []).map((obs) => ({
      date: obs.date ?? null,
      type: obs.type ?? 'observed',
      evidence_class: cls(obs.evidence_class ?? o.evidence_class, o.id),
      source: obs.source_ref ?? null,
      asset: obs.asset_ref ?? null,
    })),
    sources: refs(o.source_refs, 'src-'),
  }))
const placed = new Set(occupancies.map((o) => o.business))
const businesses = catalog('businesses')
  .filter((b) => placed.has(b.id))
  .map((b) => ({
    id: b.id,
    name: b.name,
    alternates: b.alternate_names ?? [],
    category: b.category ?? '',
    photo: photo.get(b.id) ?? 'unlisted',
  }))
for (const o of occupancies) assert.ok(businesses.some((b) => b.id === o.business), o.id)

// ── Events: storms and land sales ────────────────────────────────────────────
const storms = table('datasets/storms/storm-history.csv').map((s) => ({
  id: s.event_id,
  name: s.name,
  start: s.start_date,
  end: s.end_date,
  closestMi: number(s.closest_approach_mi),
  side: s.side_of_island,
  windKt: number(s.wind_at_closest_kt),
  water: s.tampa_bay_water_levels,
  effects: s.documented_island_effects,
  effectsClass: cls(s.island_effects_evidence_class, s.event_id),
  sources: refs(s.source_refs, 'src-'),
}))
// Hurricane Helene at the nearest tide gauge: measured hourly water levels, in feet above NAVD88.
// The flood depth at each building is modelled from this curve and the lidar ground height.
const surge = {
  storm: 'evt-1222',
  station: 'East Bay tide gauge, NOAA 8726674',
  source: 'src-1207',
  hours: table('datasets/storms/gauges/water-levels-2024-helene-milton-hourly.csv')
    .filter(
      (r) =>
        r.storm === 'helene' &&
        r.station_id === '8726674' &&
        r.time_utc >= '2024-09-25T16:00Z' &&
        r.time_utc <= '2024-09-28T16:00Z' &&
        r.water_level_ft_navd88 !== '',
    )
    .map((r) => ({ at: r.time_local, ft: Number(r.water_level_ft_navd88) })),
}
assert.ok(surge.hours.length > 60 && surge.hours.every((h) => Number.isFinite(h.ft)), 'Helene gauge series is incomplete')
const sales = table('auction/timeline.csv').map((e) => ({
  id: e.event_id,
  start: e.start,
  until: e.end_exclusive,
  precision: e.precision,
  title: e.title,
  kind: e.sale_kind,
  evidence_class: cls(e.firmest_evidence_class, e.event_id),
  claims: refs(e.claim_refs, 'clm-'),
  conflicts: refs(e.conflict_refs, 'cfl-'),
  sources: refs(e.source_refs, 'src-'),
}))

// ── Photographs and references ───────────────────────────────────────────────
const assetRows = [...catalog('assets'), ...read('architecture/catalog/assets.json')]
const wanted = new Set([
  ...occupancies.flatMap((o) => o.observations.map((obs) => obs.asset)),
  ...states.flatMap((s) => Object.values(s.attributes).flatMap((a) => a.assets)),
  ...changes.map((c) => c.record).filter((r) => r.startsWith('ast-')),
])
const safe = (url) => {
  if (!url || !/^https:\/\//.test(url)) return ''
  const target = new URL(url)
  if (target.username || target.password) return ''
  if (/\.r2\.(dev|cloudflarestorage\.com)$/i.test(target.hostname)) return ''
  if (/davis-islands-research|[?&_](?:token|x-amz-signature|AWSAccessKeyId|Signature)=?/i.test(url)) return ''
  return url
}
// The credit line a public-domain item must carry, taken from its own rights statement.
// A federal work or an item with no stated line is credited to its creator and repository.
const creditOf = (a) =>
  /Credit(?: line)?: "?([^."]+)[."]/.exec(a.rights_statement ?? '')?.[1] ??
  [a.creator, a.repository].filter(Boolean).join(', ')
// Every photograph tied to a Village record, and every one catalogued for the Village as a place.
const assets = assetRows
  .filter((a) => wanted.has(a.id) || (a.place_refs ?? []).includes('plc-0004'))
  .map((a) => ({
    id: a.id,
    title: a.title ?? '',
    date: a.date_as_cataloged ?? a.date ?? '',
    kind: a.asset_type ?? a.kind ?? '',
    // Only an exact public_domain status may ever be shown; everything else is a link.
    rights: a.rights_status === 'public_domain' ? 'public_domain' : 'link',
    credit: a.rights_status === 'public_domain' ? creditOf(a) : '',
    href: safe(a.url),
  }))
const panos = table(architecture + 'streetview-architecture-metadata-2026-12-16.csv')
  .filter((p) => scope(p.building_ref) && /^[\w-]{10,}$/.test(p.pano_id))
  .map((p) => ({ building: p.building_ref, id: p.pano_id, month: p.capture_month, angle: p.angle }))

// ── Shared walls ─────────────────────────────────────────────────────────
// Neighbours whose walls meet. The city outlines leave a slot between them, so for the present
// street the model sets both walls on the assessor's parcel line. Where the walls stand is an
// interpretation of two datasets, not a measurement, and it is recorded as one. The city outline
// itself is kept unchanged. Which pairs touch comes from the street survey (lidar roof cover and
// dated views). The owner's field note is kept beside it, so a disagreement stays visible.
const ownerNote = JSON.parse(
  readFileSync(new URL('../src/content/village-adjacency.json', import.meta.url), 'utf8'),
)
const surveyFile = 'datasets/streetscape/village-adjacency.csv'
const surveyed = existsSync(root + surveyFile) ? table(surveyFile) : []
const pairKey = (a, b) => [a, b].sort().join('|')
const ownerPairs = new Set(ownerNote.pairs.map(([a, b]) => pairKey(a, b)))
const wallStatus = { touching: 'touching', 'real gap': 'gap', unclear: 'unclear' }
// Every pair either source names, with what each one says about it.
const wallRows = [
  ...surveyed.map((r) => {
    const [a, b] = r.pair.split('|')
    assert.ok(wallStatus[r.status], 'Unknown wall status ' + r.status)
    return {
      a,
      b,
      survey: r.adj_id,
      status: wallStatus[r.status],
      cityGap: number(r.city_footprint_gap_m),
      surveyEvidence: cls(r.evidence_class.split(' ')[0], r.adj_id),
      month: /^\d{4}-\d{2}$/.test(r.image_date) ? r.image_date : null,
      // The share of the City gap that the newest lidar survey covers with roof, when the row reads it.
      roof: number(r.lidar_roof_share),
      owner: ownerPairs.has(pairKey(a, b)) ? 'touching' : null,
      sources: refs(r.source_refs, 'src-'),
    }
  }),
  // Until the survey covers a pair, the owner's note stands alone.
  ...ownerNote.pairs
    .filter(([a, b]) => !surveyed.some((r) => pairKey(...r.pair.split('|')) === pairKey(a, b)))
    .map(([a, b]) => ({ a, b, survey: null, status: 'touching', cityGap: null, surveyEvidence: null, month: null, roof: null, owner: 'touching', sources: [] })),
]
// The newest lidar survey of the Village: the one the adjacency rows read for roof over each gap.
const lidarAsOf = table(architecture + 'village-lidar-heights.csv').sort((x, y) => +y.lidar_epoch - +x.lidar_epoch)[0].valid_as_of
assert.match(lidarAsOf, /^\d{4}-\d{2}$/, 'The newest lidar survey has no month')
const parcels = new Map(
  read(architecture + 'village-parcels-hcpa-2026.geojson').features.map((f) => [f.properties.building_ref, f]),
)
const metres = ([lon, lat]) => [(lon + 82.458) * 111320 * Math.cos((27.922 * Math.PI) / 180), (lat - 27.922) * 110574]
const apart = (m, n) => Math.hypot(metres(m)[0] - metres(n)[0], metres(m)[1] - metres(n)[1])
const between = (m, n) => [+((m[0] + n[0]) / 2).toFixed(7), +((m[1] + n[1]) / 2).toFixed(7)]
const sides = (id) => {
  const parcel = parcels.get(id)
  assert.ok(parcel && parcel.geometry.type === 'Polygon', 'No parcel for ' + id)
  const ring = parcel.geometry.coordinates[0]
  return ring.slice(0, -1).map((q, i) => [q, ring[i + 1]])
}
const partyWalls = wallRows
  .filter((w) => w.status === 'touching')
  .map(({ a, b, survey, surveyEvidence, month, roof, owner, sources }) => {
    assert.ok(scope(a) && scope(b) && a !== b, `Adjacency ${a} ${b} is outside the Village`)
    // The earliest dated evidence that the two walls touch: a street view, or the lidar survey where
    // the row reads roof across the gap. A pair with neither is dated by the owner's note.
    const seen = [month && { since: month, seenBy: 'street view' }, roof !== null && { since: lidarAsOf, seenBy: 'lidar' }]
      .filter(Boolean)
      .sort((x, y) => x.since.localeCompare(y.since))[0] ?? { since: ownerNote.asOf, seenBy: 'field note' }
    // The two parcel sides that lie on each other. The wall line is taken midway between them.
    let best
    for (const [p, q] of sides(a))
      for (const [u, v] of sides(b)) {
        const same = Math.max(apart(p, u), apart(q, v)),
          turned = Math.max(apart(p, v), apart(q, u))
        const off = Math.min(same, turned)
        if (!best || off < best.off)
          best = { off, line: same <= turned ? [between(p, u), between(q, v)] : [between(p, v), between(q, u)] }
      }
    assert.ok(best.off < 1.5, `The parcels of ${a} and ${b} do not share a side (${best.off.toFixed(2)} m apart)`)
    return {
      a,
      b,
      line: best.line,
      // Where the wall is drawn is an interpretation. That the walls touch has its own evidence.
      evidence: 'interpretation',
      dataset: 'village-parcels-hcpa-2026.geojson',
      asOf: month ?? ownerNote.asOf,
      ...seen,
      survey,
      touching: surveyEvidence ?? 'unverified_assertion',
      // What the field note of 16 December 2026 says about the pair, if it names it.
      noted: owner,
      sources: [...new Set([...refs(parcels.get(a).properties.source_refs, 'src-'), ...sources])],
    }
  })
// Pairs left apart: a real gap, or a joint the survey could not settle.
const openWalls = wallRows
  .filter((w) => w.status !== 'touching')
  .map(({ a, b, survey, status, cityGap, surveyEvidence, owner, sources }) => ({
    a,
    b,
    status,
    cityGap,
    survey,
    evidence: surveyEvidence,
    // True where the owner's note says these two touch and the survey does not confirm it.
    disputed: owner === 'touching',
    sources,
  }))

// ── Sources ──────────────────────────────────────────────────────────────────
const sourceRows = [
  ...catalog('sources'),
  ...read('architecture/catalog/sources.json'),
  ...read('auction/catalog/sources.json'),
  ...(existsSync(root + 'streetscape/catalog/sources.json') ? read('streetscape/catalog/sources.json') : []),
]
const cited = new Set([
  ...states.flatMap((s) => [...s.sources, ...Object.values(s.attributes).flatMap((a) => a.sources)]),
  ...changes.flatMap((c) => c.sources),
  ...units.flatMap((u) => u.sources),
  ...occupancies.flatMap((o) => [...o.sources, ...o.observations.map((obs) => obs.source)]),
  ...storms.flatMap((s) => s.sources),
  ...sales.flatMap((s) => s.sources),
  ...partyWalls.flatMap((w) => w.sources),
  ...openWalls.flatMap((w) => w.sources),
])
cited.delete(null)
const sources = [...cited].sort().map((id) => {
  const found = sourceRows.filter((s) => s.id === id)
  assert.equal(found.length >= 1, true, 'Missing source ' + id)
  const { title, url, repository, creator, date_published } = found[0]
  assert.ok(title, id)
  return {
    id,
    title,
    href: safe(url),
    creator: creator ?? '',
    repository: repository ?? '',
    date: date_published ?? '',
  }
})

const village = {
  asOf: index.generated_on,
  periods: [
    { code: 'P1', from: 1926, until: 1942, label: '1926 to 1941' },
    { code: 'P2', from: 1946, until: 1970, label: '1946 to 1969' },
    { code: 'P3', from: 1970, until: 2000, label: '1970 to 1999' },
    { code: 'P4', from: 2000, until: 2024.74, label: '2000 to September 2024, before Helene' },
    { code: 'P5', from: 2024.74, until: 2027, label: 'After Helene, to 2026' },
  ],
  buildings,
  states,
  changes,
  units,
  businesses,
  occupancies,
  storms,
  surge,
  partyWalls,
  openWalls,
  sales,
  assets,
  panos,
  sources,
}

// Nothing that can carry permit wording, personal data or storage credentials may be emitted.
const serial = JSON.stringify(village)
assert.ok(
  !/"(basis|notes|owner|applicant|mailing|validity_basis|hcpa_folio|folio)"/.test(serial),
  'A private or free-text intake field reached the Village record',
)
assert.ok(
  !/AWSAccessKeyId|x-amz-signature|\.r2\.dev|cloudflarestorage/i.test(serial),
  'A storage credential or private host reached the Village record',
)
for (const a of assets) if (a.rights === 'public_domain') assert.ok(a.credit, 'No credit line for ' + a.id)
for (const c of changes) if (permit.test(c.type)) assert.equal(c.text, '', 'Permit text leaked')

if (process.argv[1]?.endsWith('compile-village.mjs')) {
  writeFileSync(out, JSON.stringify(village) + '\n')
  console.log(
    `Village compiled · ${buildings.length} buildings · ${states.length} states · ${units.length} units · ` +
      `${occupancies.length} occupancies · ${businesses.length} businesses · ${storms.length} storms · ` +
      `${sales.length} sale events · ${sources.length} sources`,
  )
}
export default village
