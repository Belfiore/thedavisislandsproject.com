// Publication boundary for the present-day scene data (data/scene/*.json): building outlines with
// their lidar heights and roof forms, the City's on-street parking spaces, the street section and
// the tree crowns around the Village. Present day only: nothing compiled here may be shown for an
// earlier year (research ADR-3202). The compiled file keeps what the scene draws and the
// provenance of each thing, and leaves out the working figures.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'

const folder = process.env.SCENE_ROOT ?? 'data/scene/'
const out = process.env.SCENE_OUT ?? 'src/content/scene.generated.json'
const read = (name) => (existsSync(folder + name) ? JSON.parse(readFileSync(folder + name, 'utf8')) : null)
const levels = ['measured', 'estimated', 'interpreted']
const forms = ['flat', 'parapet', 'hip', 'gable', 'shed', 'unknown']
const lonLat = (p, at) => {
  assert.ok(Array.isArray(p) && p.length === 2 && p[0] < -82 && p[0] > -83 && p[1] > 27 && p[1] < 28, `Not a [longitude, latitude] on the island at ${at}`)
  return p
}

const built = read('buildings-2026.json')
const street = read('street-2026.json')
const crowns = read('canopy-2026.json')
const sources = { ...(built?.sources ?? {}), ...(street?.sources ?? {}), ...(crowns?.sources ?? {}) }

const buildings = (built?.buildings ?? []).map((b) => {
  assert.ok(b.id, 'A building has no id')
  assert.ok(b.footprint.ring.length >= 4, `${b.id}: an outline needs three corners`)
  b.footprint.ring.forEach((p) => lonLat(p, b.id))
  assert.deepEqual(b.footprint.ring[0], b.footprint.ring.at(-1), `${b.id}: the outline is not closed`)
  assert.ok(sources[b.footprint.source], `${b.id}: unknown outline source ${b.footprint.source}`)
  assert.ok(b.height.value > 0 && sources[b.height.source], `${b.id}: the height has no source`)
  assert.ok(levels.includes(b.confidence) && levels.includes(b.height.confidence) && levels.includes(b.footprint.confidence), `${b.id}: unknown confidence`)
  assert.ok(forms.includes(b.roof.type), `${b.id}: unknown roof form ${b.roof.type}`)
  assert.ok(b.storeys.value >= 1, `${b.id}: no storey count`)
  return {
    id: b.id,
    village: b.village,
    lod: b.lod,
    ...(b.research ? { research: b.research } : {}),
    ...(b.landmark ? { landmark: b.landmark } : {}),
    ring: b.footprint.ring,
    ...(b.footprint.holes ? { holes: b.footprint.holes } : {}),
    area: b.footprint.area,
    outline: { source: b.footprint.source, date: b.footprint.date, confidence: b.footprint.confidence },
    height: {
      value: b.height.value,
      eave: b.height.eave,
      top: b.height.top,
      method: b.height.method,
      source: b.height.source,
      date: b.height.date,
      confidence: b.height.confidence,
    },
    roof: {
      type: b.roof.type,
      confidence: b.roof.confidence,
      ...(b.roof.deck != null ? { deck: b.roof.deck } : {}),
      ...(b.roof.lip ? { lip: b.roof.lip } : {}),
      ...(b.roof.slope ? { slope: b.roof.slope } : {}),
      ...(b.roof.units?.length ? { units: b.roof.units } : {}),
    },
    storeys: b.storeys.value,
    confidence: b.confidence,
    ...(b.check?.off != null ? { off: b.check.off } : {}),
    ...(b.walls ? { walls: b.walls } : {}),
    flags: b.flags ?? [],
  }
})
assert.equal(new Set(buildings.map((b) => b.id)).size, buildings.length, 'Building ids repeat')

const parking = (street?.parking ?? []).map((p) => {
  assert.ok(sources[p.source] && levels.includes(p.confidence), `${p.id}: no provenance`)
  return { id: p.id, at: lonLat(p.at, p.id), type: p.type, source: p.source, date: p.date, confidence: p.confidence }
})
const section = street?.section
  ? { date: street.section.date, confidence: street.section.confidence, source: 'usgs-lidar-2025', method: street.section.method, stations: street.section.stations }
  : null
// One row a paint line: its two ends [longitude, latitude] and its width in metres.
const paint = street?.paint
  ? {
      source: 'usgs-lidar-2025',
      date: street.paint.date,
      confidence: street.paint.confidence,
      method: street.paint.method,
      stallAngle: street.paint.stall_angle,
      lines: street.paint.lines.map((l) => [...lonLat(l.line[0], 'paint'), ...lonLat(l.line[1], 'paint'), l.width]),
    }
  : null
// One row a crown: longitude, latitude, height and radius. All share one source.
const canopy = crowns
  ? {
      source: 'usgs-lidar-2025',
      date: '2025',
      confidence: 'estimated',
      trees: crowns.trees.map((t) => [...lonLat(t.at, t.id), t.height, t.radius]),
    }
  : null

writeFileSync(
  out,
  JSON.stringify({
    period: 'present',
    built: built?.built ?? null,
    scope: built?.scope ?? null,
    sources,
    counts: built?.counts ?? {},
    buildings,
    removed: built?.removed ?? [],
    gaps: built?.gaps ?? [],
    parking,
    section,
    paint,
    canopy,
  }),
)
console.log(`Scene 2026 · ${buildings.length} buildings · ${parking.length} parking spaces · ${paint?.lines.length ?? 0} paint lines · ${canopy?.trees.length ?? 0} tree crowns`)
