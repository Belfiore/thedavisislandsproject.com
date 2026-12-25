// Publication boundary for the present-day street survey (research/datasets/streetscape).
// Every row keeps its research id, evidence class, panorama and capture month, so each sign, tree,
// light and colour in the scene can say where it came from. The survey is present day only: nothing
// compiled here may be shown for an earlier year (research ADR-3202).
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { csv, classes } from './compile-village.mjs'
import { surveyed } from './by-hand.mjs'

const root = process.env.RESEARCH_ROOT ?? 'research/'
const out = process.env.STREETSCAPE_OUT ?? 'src/content/streetscape.generated.json'
const folder = root + 'datasets/streetscape/'
const table = (name) => (existsSync(folder + name) ? csv(readFileSync(folder + name, 'utf8')) : [])
const number = (value) => (value === '' || value == null || isNaN(+value) ? null : +value)
const refs = (value) => [...new Set(String(value ?? '').match(/src-\d+/g) ?? [])]
/** The research class that leads a cell such as "estimate (lidar crown peak ...)". */
const cls = (value, at) => {
  const found = classes.find((c) => String(value ?? '').trim().startsWith(c))
  assert.ok(found, `Unknown evidence class "${value}" at ${at}`)
  return found
}
const hexes = (value) => (String(value ?? '').match(/#[0-9A-Fa-f]{6}\b/g) ?? []).map((h) => h.toLowerCase())
const pano = (r) => (/^[\w-]{10,}$/.test(r.streetview_pano ?? '') ? r.streetview_pano : null)
const month = (r) => (/^\d{4}-\d{2}$/.test(r.image_date ?? '') ? r.image_date : null)
const place = (r) => (number(r.lat) != null && number(r.lon) != null ? [+r.lon, +r.lat] : null)
const seen = (r) => ({ pano: pano(r), month: month(r), sources: refs(r.source_refs) })

// ── Walls between neighbours ────────────────────────────────────────────────
const status = { touching: 'touching', 'real gap': 'gap', unclear: 'unclear' }
const walls = table('village-adjacency.csv').map((r) => {
  const [a, b] = r.pair.split('|')
  assert.ok(status[r.status], 'Unknown wall status ' + r.status + ' at ' + r.adj_id)
  return {
    id: r.adj_id,
    a,
    b,
    status: status[r.status],
    cityGap: number(r.city_footprint_gap_m),
    roofShare: number(r.lidar_roof_share),
    groundShare: number(r.lidar_ground_share),
    toLotLine: [number(r.a_to_lot_line_m), number(r.b_to_lot_line_m)],
    evidence: cls(r.evidence_class, r.adj_id),
    ...seen(r),
  }
})

// ── Signs ────────────────────────────────────────────────────────────────
const signs = table('village-signage-2026.csv').map((r) => ({
  id: r.sign_id,
  unit: r.unit_ref,
  building: r.building_ref,
  address: r.address.replace(' E Davis Blvd', ''),
  // Exactly what the surveyor could read. Square brackets mark letters that were not legible.
  read: r.legible_text,
  legibility: r.legibility,
  kind: r.sign_type,
  position: r.position,
  width: number(r.approx_width_m),
  height: number(r.approx_height_m),
  colours: r.colours,
  hex: hexes(r.colours),
  // The occupancy record that carries the same name, when the surveyor matched one.
  occupancy: (r.record_crosscheck.match(/^matches (occ-\d+)/) ?? [])[1] ?? null,
  evidence: cls(r.evidence_class, r.sign_id),
  ...seen(r),
}))

// ── Trees ────────────────────────────────────────────────────────────────
const trees = table('village-trees-2026.csv').map((r) => ({
  id: r.tree_id,
  at: place(r),
  kind: /palm/i.test(r.species) ? 'palm' : /broadleaf|tabebuia|oak/i.test(r.species) ? 'broadleaf' : 'unclear',
  species: r.species,
  speciesEvidence: cls(r.species_class, r.tree_id),
  // Lidar gives a height and crown in metres. The City inventory gives only a height range.
  height: number(r.height_m),
  crown: number(r.crown_diameter_m),
  heightRange: number(r.height_m) == null ? r.height_m : null,
  // A lidar crown peak, or a surveyed City inventory point.
  position: r.city_inventory_id ? 'inventory' : 'lidar',
  sources: refs(r.source_refs),
}))
for (const t of trees) assert.ok(t.at && ((t.height && t.crown) || t.heightRange), 'Tree without a place or size: ' + t.id)
// What a photograph shows a tree of the survey to be, where its shape in the lidar said something else. Any place may say so.
for (const row of trees.length ? surveyed() : []) {
  const t = trees.find((t) => t.id === row.id)
  assert.ok(t && !t.seen, `${row.id} was put right by hand and is no tree of the survey, or was put right already`)
  Object.assign(t, {
    kind: row.kind,
    species: row.species,
    speciesEvidence: 'interpretation',
    crown: row.crown ?? t.crown,
    sources: [...new Set([...t.sources, row.research])],
    seen: { source: row.source, date: row.date, confidence: row.confidence },
  })
}

// ── Street lights ──────────────────────────────────────────────────────────
const lights = table('village-streetlights-2026.csv').map((r) => {
  const style = r.fixture_style
  return {
    id: r.light_id,
    at: place(r),
    // What the pole is, as far as a dated view shows. A lidar candidate alone is "unverified".
    form: /not verified/i.test(style) ? 'unverified' : /cobra/i.test(style) ? 'cobra' : /lantern/i.test(style) ? 'lantern' : 'shaft',
    style,
    colour: hexes(r.pole_colour)[0] ?? null,
    height: number(r.pole_height_m),
    evidence: cls(r.evidence_class, r.light_id),
    ...seen(r),
  }
})
for (const l of lights) assert.ok(l.at, 'Light without a place: ' + l.id)

// ── Colours and materials ─────────────────────────────────────────────────
const part = (value) => ({ text: value, hex: hexes(value) })
const colours = table('village-colours-materials-2026.csv').map((r) => ({
  id: r.cm_id,
  building: r.building_ref,
  facade: part(r.facade),
  trim: part(r.trim),
  awning: part(r.awning),
  roof: part(r.roof),
  frame: part(r.storefront_frame),
  evidence: cls(r.colour_class, r.cm_id),
  ...seen(r),
}))

// ── Frontage, unit by unit ──────────────────────────────────────────────────
const frontage = table('village-units-frontage-survey-2026.csv').map((r) => ({
  unit: r.unit_ref,
  building: r.building_ref,
  address: r.address.replace(' E Davis Blvd', ''),
  width: number(r.storefront_width_m),
  storeys: number(r.storeys),
  doors: r.doors,
  bays: r.window_bays,
  awning: r.awning,
  evidence: cls(r.observation_class, r.unit_ref),
  ...seen(r),
}))

// ── Street surface and furniture ──────────────────────────────────────────
const furniture = table('village-street-furniture-2026.csv').map((r) => {
  const run = r.street_station_m.match(/^(\d+)-(\d+)$/)
  return {
    id: r.fur_id,
    category: r.category,
    description: r.description,
    side: r.side,
    at: place(r),
    // The survey's own stations, in metres along the City centreline.
    station: run ? [+run[1], +run[2]] : number(r.street_station_m) != null ? [+r.street_station_m, +r.street_station_m] : null,
    count: number((r.description.match(/^(\d+) City parking space points/) ?? [])[1]),
    evidence: cls(r.evidence_class, r.fur_id),
    pano: pano(r),
    month: month(r),
    sources: refs(r.source_refs),
  }
})

// ── Sources ────────────────────────────────────────────────────────────────
const sourceRows = [
  ...(existsSync(root + 'streetscape/catalog/sources.json') ? JSON.parse(readFileSync(root + 'streetscape/catalog/sources.json', 'utf8')) : []),
  ...JSON.parse(readFileSync(root + 'architecture/catalog/sources.json', 'utf8')),
  ...JSON.parse(readFileSync(root + JSON.parse(readFileSync(root + 'index.json', 'utf8')).catalogs.sources, 'utf8')),
]
const cited = new Set([walls, signs, trees, lights, colours, frontage, furniture].flat().flatMap((r) => r.sources))
const safe = (url) => (/^https:\/\/[^\s"<>]+$/.test(url ?? '') ? url : null)
const sources = [...cited].sort().map((id) => {
  const found = sourceRows.find((s) => s.id === id)
  assert.ok(found?.title, 'Missing source ' + id)
  return { id, title: found.title, href: safe(found.url), creator: found.creator ?? '', repository: found.repository ?? '' }
})

const streetscape = {
  // The survey shows the street as it stands today. It is never applied to an earlier year.
  period: 'present',
  surveyed: { from: '2022-04', to: '2025-12', lidar: '2025' },
  walls,
  signs,
  trees,
  lights,
  colours,
  frontage,
  furniture,
  sources,
}
assert.ok(!/"(notes|owner|applicant|folio|hcpa_folio)"/.test(JSON.stringify(streetscape)), 'A private or free-text intake field reached the street survey')

if (process.argv[1]?.endsWith('compile-streetscape.mjs')) {
  writeFileSync(out, JSON.stringify(streetscape) + '\n')
  console.log(
    `Street survey compiled · ${walls.length} wall pairs · ${signs.length} signs · ${trees.length} trees · ${lights.length} lights · ` +
      `${colours.length} colour rows · ${frontage.length} units · ${furniture.length} street items · ${sources.length} sources`,
  )
}
export default streetscape
