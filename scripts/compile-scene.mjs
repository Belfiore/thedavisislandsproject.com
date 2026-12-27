// Publication boundary for the present-day scene data (data/scene/*.json): building outlines with
// their lidar heights and roof forms, the City's on-street parking spaces, the street section and
// the tree crowns around the Village. Present day only: nothing compiled here may be shown for an
// earlier year (research ADR-3202). The compiled file keeps what the scene draws and the
// provenance of each thing, and leaves out the working figures.
//
// The buildings of the island outside the Village blocks (island-2026.json) are compiled to a
// file of their own, which the atlas fetches apart from its first page.
import { byHand as drawnByHand } from './by-hand.mjs'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { leaning } from './leaning.mjs'
import { painted } from './outbuildings.mjs'
import { alike, eaves, framed, joined, middle, most, oneTone } from './rows.mjs'
import { evened, leveled } from './parapets.mjs'
import { standing } from './standing.mjs'
import { filed, straightened } from './straighten.mjs'

const folder = process.env.SCENE_ROOT ?? 'data/scene/'
const out = process.env.SCENE_OUT ?? 'src/content/scene.generated.json'
const islandOut = process.env.ISLAND_OUT ?? 'src/content/island.generated.json'
const treesOut = process.env.TREES_OUT ?? 'src/content/trees.generated.json'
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
const isle = read('island-2026.json')
const sources = { ...(built?.sources ?? {}), ...(street?.sources ?? {}), ...(crowns?.sources ?? {}) }
const roofs = read('roofs-2026.json')
// Roofs put right by eye, laid over the ones the lidar's planes gave.
const redrawn = drawnByHand('roofs', folder)
// The screens over pools that the lidar gave as planes of a roof, and what is left of the roof beside them (scripts/scene/cages.py).
const screens = read('cages-2026.json')?.roofs ?? {}
// The planes that are not laid like the rest of their roof, with their tone and their covering, as the photograph shows.
const coverings = read('roof-coverings-2026.json')
// White vents along the ridges of shingle, and tile capped in pale mortar (scripts/scene/ridges.py).
const ridged = read('roof-ridges-2026.json')?.buildings ?? {}
const looks = read('looks-2026.json')
const byHand = drawnByHand('looks', folder)
const grown = read('trees-2026.json')
const landing = read('helipads-2026.json')
/** How clearly the form of a roof drawn by hand is known, by what its record says of itself. */
const clear = { measured: 'high', interpreted: 'medium', estimated: 'low' }
/** The eave, the middle and the top of planes drawn by hand: the lowest corner, the mean height of the roof by its area, the highest corner. */
function planed(faces) {
  const heights = faces.flatMap((face) => face.h)
  const sizes = faces.map((face) => spread(face.ring))
  const middle = faces.reduce((n, { h }, i) => n + (sizes[i] * h.reduce((m, v) => m + v, 0)) / h.length, 0) / sizes.reduce((n, v) => n + v, 0)
  return { eave: Math.min(...heights), value: Math.round(middle * 100) / 100, top: Math.max(...heights) }
}
/** A building no list has, traced by hand on the lidar or the photograph, written as the records of outbuildings-2026.json are. */
function raised(row) {
  const { id, ring, faces, units, ground = 0, storeys = 1, open, over = 'land', look = {}, date, confidence, why } = row
  const source = [row.source].flat()[0]
  extra.sources[source] ??= redrawn.sources[source]
  const { eave, value, top } = planed(faces)
  const area = areaOf(ring)
  const by = { source, date, confidence }
  return {
    id,
    village: false,
    use: { value: 'outbuilding', ...by },
    over,
    ...(open ? { open: { value: true, ...by } } : {}),
    footprint: { ring: [...ring, ring[0]], area: Math.round(area * 10) / 10, ...by },
    height: { value, eave, top, ground, method: 'lidar-planes', ...by, ...(source === 'usgs-lidar-2025' ? { date: '2025' } : {}) },
    storeys: { value: storeys, source, confidence: 'estimated' },
    roof: { type: top - eave > 0.5 ? 'hip' : 'flat', confidence: clear[confidence], source, date, deck: top },
    shape: { ground, eave, top, ...by, faces, ...(units ? { units } : {}) },
    look: Object.fromEntries(Object.entries(look).map(([name, value]) => [name, value?.source ? value : { value, ...by }])),
    lod: 3,
    source,
    date,
    confidence,
    flags: [why],
  }
}
// The roofs that no outline has: each brings its own planes and its own look, read as the others' are.
const extra = read('outbuildings-2026.json')
if (extra && redrawn?.added) {
  // One that was in the record already is drawn as it was traced again.
  const again = new Set(redrawn.added.map((row) => row.id))
  extra.buildings = [...extra.buildings.filter((b) => !again.has(b.id)), ...redrawn.added.map(raised)]
}
for (const b of extra?.buildings ?? []) {
  assert.match(b.id, /^out--?\d+--?\d+$/, `${b.id}: not the name of a roof of its own`)
  if (roofs) roofs.buildings[b.id] = b.shape
  if (looks) looks.buildings[b.id] = b.look
}

// What the second audit put right for a roof that another file already draws by hand, and the tones its planes really have:
// both are lists, so that they can stand beside the one record a building may have.
const besides = new Map((redrawn?.also ?? []).map((row) => [row.id, row]))
const toned = new Map((redrawn?.toned ?? []).map((row) => [row.id, row]))
for (const row of [...(redrawn?.also ?? []), ...(redrawn?.toned ?? []), ...(redrawn?.arrays ?? []), ...(redrawn?.added ?? []), ...(redrawn?.gone ?? [])])
  assert.ok(row.id && row.why && row.date && levels.includes(row.confidence) && [row.source].flat().every((s) => redrawn.sources[s]), `${row.id}: a roof put right says from what, when, how sure and why`)
// The solar panels of a roof, each array traced on the photograph of 2023 from corner to corner.
const arrays = new Map((redrawn?.arrays ?? []).map((row) => [row.id, { value: true, panels: row.panels }]))
// What an outline still names and the lidar shows to be bare ground, a frame or a crown.
const gone = new Set((redrawn?.gone ?? []).map((row) => row.id))

/** A place in the scene's metres (src/atlas/geo.ts). */
const metres = ([lon, lat]) => [(lon + 82.458) * 98432.57, (27.922 - lat) * 110818.18]
/** Whole centimetres east and south of a corner, in the scene's metres (src/atlas/geo.ts). */
const from = (corner) => {
  const [x0, z0] = [(corner[0] + 82.458) * 98432.57, (27.922 - corner[1]) * 110818.18]
  return ([lon, lat]) => [Math.round(((lon + 82.458) * 98432.57 - x0) * 100), Math.round(((27.922 - lat) * 110818.18 - z0) * 100)]
}
const cm = (metres) => Math.round(metres * 100)
const kinds = ['plant', 'chimney', 'vent', 'skylight', 'solar', 'hatch', 'other', 'dome', 'stain', 'brick', 'sheet']
const holdsPlace = (ring, [x, z]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > z !== ring[j][1] > z && x < ((ring[j][0] - ring[i][0]) * (z - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) hit = !hit
  return hit
}
/** How high the topmost plane of a roof stands over a place in centimetres from its first corner, or nothing where none lies over it. */
function heightOver(id, ring, roof, [x, z]) {
  const place = from(ring[0])
  const over = roof.faces.flatMap((face) => {
    if (face.kind === 'screen' || face.kind === 'pergola') return []
    const pts = face.ring.map((p) => place(lonLat(p, id)))
    if (!holdsPlace(pts, [x, z])) return []
    // The plane through its corners, by least squares about their middle.
    const n = pts.length
    const [mx, mz, mh] = [pts.reduce((s, p) => s + p[0], 0) / n, pts.reduce((s, p) => s + p[1], 0) / n, face.h.reduce((a, b) => a + b, 0) / n]
    let [xx, xz, zz, xh, zh] = [0, 0, 0, 0, 0]
    pts.forEach((p, i) => {
      const [dx, dz, dh] = [p[0] - mx, p[1] - mz, face.h[i] - mh]
      xx += dx * dx
      xz += dx * dz
      zz += dz * dz
      xh += dx * dh
      zh += dz * dh
    })
    const det = xx * zz - xz * xz
    if (det < 1) return [mh]
    return [mh + ((xh * zz - zh * xz) / det) * (x - mx) + ((zh * xx - xh * xz) / det) * (z - mz)]
  })
  return over.length ? Math.max(...over) : undefined
}
/** Solar panels recorded on a roof, as units the map can draw. Corners come from the aerial where they could be told apart. */
function solarOf(id, ring, roof) {
  const solar = arrays.get(id) ?? byHand?.buildings?.[id]?.solar ?? looks?.buildings?.[id]?.solar
  if (!solar?.value) return []
  const place = from(ring[0])
  const panels = solar.panels ?? []
  const made = []
  for (const corners of panels) {
    if (!Array.isArray(corners) || corners.length < 4) continue
    const pts = corners.map((p) => place(lonLat(p, id)))
    const [dx, dz] = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]]
    const [ex, ez] = [pts[3][0] - pts[0][0], pts[3][1] - pts[0][1]]
    const long = Math.hypot(dx, dz),
      wide = Math.hypot(ex, ez)
    if (long < 80 || wide < 60) continue
    const at = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0])
    const turn = Math.round((Math.atan2(dx, -dz) * 180) / Math.PI)
    // On the roof under them: laid at the height of the highest part, a panel on a lower deck hung in the air.
    const high = heightOver(id, ring, roof, at) ?? Math.max(...roof.faces.flatMap((face) => face.h))
    made.push([...at.map(Math.round), cm(long / 100), cm(wide / 100), turn, cm(high + 0.08), cm(high + 0.22), kinds.indexOf('solar')])
  }
  if (made.length || arrays.has(id)) return made
  // The aerial found panels, but not as separate oblongs. One array is laid on the largest slope that faces south.
  const faces = roof.faces.filter((face) => face.ring?.length >= 3)
  if (!faces.length) return []
  const south = faces
    .map((face) => {
      const n = face.ring.length
      const ringM = face.ring.map((p) => place(p))
      const mid = face.ring.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0])
      const area = Math.abs(ringM.reduce((s, p, i) => s + p[0] * ringM[(i + 1) % n][1] - ringM[(i + 1) % n][0] * p[1], 0) / 2) / 10000
      return { face, mid, area }
    })
    .sort((a, b) => b.area - a.area)[0]
  if (!south || south.area < 18) return []
  const at = place(south.mid)
  const high = Math.max(...south.face.h)
  return [[...at.map(Math.round), cm(Math.min(6, Math.sqrt(south.area) * 0.7)), cm(Math.min(3.2, Math.sqrt(south.area) * 0.4)), 0, cm(high + 0.08), cm(high + 0.22), kinds.indexOf('solar')]]
}
/** A measured roof with what was drawn by hand laid over it: planes in place of the ones named, and its own list of what stands on it. */
function corrected(id, roof) {
  const hand = redrawn?.buildings[id]
  if (!hand) return roof
  assert.ok(hand.why && levels.includes(hand.confidence) && hand.date && [hand.source].flat().every((s) => redrawn.sources[s]), `${id}: a roof drawn by hand says from what, when, how sure and why`)
  for (const face of hand.faces ?? []) assert.ok(!face.kind || face.kind === 'parapet' || face.kind === 'pergola', `${id}: unknown kind of plane ${face.kind}`)
  // A plane is named by a place in it. One that names nothing was meant for a roof that has since been measured again.
  // 'all' takes every measured plane away: the roof is drawn whole.
  if (hand.instead === 'all') return { ...roof, faces: hand.faces, units: hand.units ?? roof.units }
  const gone = new Set((hand.instead ?? []).flatMap((at) => {
    // On a row marked `exact` a place in the opening of a plane names what lies in the opening and not the plane round it.
    const under = roof.faces.flatMap((face, i) => (holdsPlace(face.ring, lonLat(at, id)) && !(hand.exact && face.holes?.some((hole) => holdsPlace(hole.ring, at))) ? [i] : []))
    assert.ok(under.length, `${id}: no measured plane at ${at}`)
    return under
  }))
  return { ...roof, faces: [...roof.faces.filter((_, i) => !gone.has(i)), ...(hand.faces ?? [])], units: hand.units ?? [...(roof.units ?? []), ...(hand.more ?? [])] }
}
/** The planes of a roof without the screens over pools: a cage is drawn with its pool, as a frame one sees through. */
function unscreened(id, roof) {
  const measured = roofs.buildings[id].faces ?? []
  const over = new Map((screens[id] ?? []).map(({ n, at, left = [] }) => {
    assert.ok(measured[n] && holdsPlace(measured[n].ring, lonLat(at, id)), `${id}: no plane ${n} at ${at}: read the cages again (scripts/scene/cages.py)`)
    return [measured[n], left.map((part) => ({ ...measured[n], holes: undefined, ...part }))]
  }))
  return over.size ? { ...roof, faces: roof.faces.flatMap((face) => over.get(face) ?? [face]) } : roof
}
/** What was drawn by hand on a building. A roof no outline has, drawn whole and in colors, is one of these too: its planes stay as they were traced. */
const drawnBy = (id) => redrawn?.buildings[id] ?? redrawn?.added?.find((one) => one.id === id && one.faces.some((face) => face.color))
/** The planes of a roof with their corners in centimetres from the first of the outline: as measured, with what was drawn by hand in its place. */
function planesOf(id, ring) {
  // A building that rose after the lidar flew has no measured roof, and may have one drawn by hand.
  const seen = roofs?.buildings[id]
  if (!seen?.faces?.length && !(seen && redrawn?.buildings[id]?.faces)) return
  const roof = unscreened(id, corrected(id, { ...seen, faces: seen.faces ?? [] }))
  const place = from(ring[0])
  const flat = (corners, heights) => {
    assert.equal(corners.length, heights.length, `${id}: a roof corner has no height`)
    return corners.flatMap((p, i) => [...place(lonLat(p, id)), cm(heights[i])])
  }
  // A screen over a pool is no roof, and is left to the drawing of the grounds.
  const hand = drawnBy(id)?.faces ?? []
  // Nor is what stands lower than a door beside a house of ordinary height: a raised terrace, a hedge or a row of machines
  // that the lidar saw against its wall, and that was drawn as a tiled slab on posts.
  const standing = Math.max(...roof.faces.filter((face) => face.kind !== 'pergola').flatMap((face) => face.h)) > 2.7
  const drawn = roof.faces.filter((face) => face.kind !== 'screen' && face.kind !== 'pergola' && (!standing || hand.includes(face) || Math.max(...face.h) >= 2))
  const f = drawn.map((face) => [flat(face.ring, face.h), ...(face.holes ?? []).map((h) => flat(h.ring, h.h))])
  return f.length ? { roof, place, flat, drawn, f } : undefined
}
/**
 * Whether the tone of one plane of a metal roof is the light on it and no paint. Metal throws the sun back: in the photograph of
 * 2023, taken with the sun in the south, nearly every plane of a metal roof read lighter than its roof faces the south, and those
 * read darker face away from it. Painted as they were read, one roof looked like two, a white metal and a gray one.
 *
 * On shingle and tile it is the sunny side alone. There the picture runs into its white, and what is reckoned back out of it is
 * lighter than the roof and yellow: a cream strip on a gray house. A slope that lies in something else than its roof is not meant,
 * nor one that is lighter by more than a quarter of the way from black to white: that much no light makes.
 */
function glare(ring, color, look, cover) {
  if (!look?.roof || (cover && cover !== look.cover)) return false
  const metal = look.cover === 'metal-seam'
  const light = (tone) => [1, 3, 5].reduce((n, i, k) => n + parseInt(tone.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0)
  // How the plane falls to the east and to the south, by its normal (Newell).
  let [east, south, up] = [0, 0, 0]
  for (let i = 0; i < ring.length; i += 3) {
    const [x, z, h, u, w, g] = [0, 1, 2, 3, 4, 5].map((k) => ring[(i + k) % ring.length])
    east += (z - w) * (h + g)
    south += (h - g) * (x + u)
    up += (x - u) * (z + w)
  }
  const steep = Math.hypot(east, south) / Math.abs(up || 1)
  if (steep < (metal ? 0.05 : 0.2)) return false
  const toSun = south / up / steep
  const more = light(color) - light(look.roof)
  return more > 0 ? toSun > 0.35 && (metal || more < 66) : metal && toSun < 0.35
}
/** The planes of a roof as the app reads them (RoofShape in src/content/scene.ts). */
function shapeOf(id, ring) {
  const [all, hand, row] = [planesOf(id, ring), drawnBy(id), rows.get(id)]
  if (!all) return
  const { roof, place, flat, drawn } = all
  const f = row?.f ?? all.f
  // An edge that is straight on the house is drawn straight. Terraced homes keep theirs, where they meet, and a roof that
  // carpentry.py made plain has its edges already: pressed into a band again, a real return in its eave went flat.
  const kept = byHand?.buildings?.[id]?.group ?? looks?.buildings?.[id]?.group
  // So do the planes drawn by hand and, where they stand in the place of measured ones, those that meet them. A roof
  // that was corrected keeps every plane the correction was made against, so it is left as measured where one would go.
  const added = hand?.faces ? drawn.filter((face) => hand.faces.includes(face)).length : 0
  const own = f.slice(f.length - added)
  const seen = f.slice(0, f.length - added)
  const tidy = kept || hand?.instead ? [] : leveled(evened(roof.edges === 'plain' ? seen : filed(straightened(seen, ring.map((p) => place(lonLat(p, id)))))))
  const straight = tidy.length && (!hand?.faces || tidy.length + added === f.length) ? [...tidy, ...own] : f
  const extras = besides.get(id)
  const traced = new Set([hand?.units, hand?.more, extras?.units, extras?.more].flat())
  const [stood, u] = [[], []]
  for (const one of [...(extras?.units ?? roof.units ?? []), ...(extras?.more ?? [])]) {
    assert.ok(kinds.includes(one.kind), `${id}: unknown thing on the roof ${one.kind}`)
    assert.ok(one.kind === 'sheet' ? /^#[0-9a-f]{6}$/.test(one.color ?? '') : one.color === undefined, `${id}: a sheet on a roof has a color, and nothing else that stands there`)
    ;(traced.has(one) ? u : stood).push([...place(lonLat(one.at, id)), cm(one.long), cm(one.wide), Math.round(one.turn), cm(one.base), cm(one.top), kinds.indexOf(one.kind), ...(one.color ? [parseInt(one.color.slice(1), 16)] : [])])
  }
  const crest = ridged[id] ?? []
  for (const [lon, lat, east, north, color] of typeof crest === 'string' ? [] : crest) {
    const [a, b] = [place(lonLat([lon, lat], id)), place(lonLat([east, north], id))]
    const [x, z] = [b[0] - a[0], b[1] - a[1]]
    u.push([Math.round((a[0] + b[0]) / 2), Math.round((a[1] + b[1]) / 2), Math.round(Math.hypot(x, z)), 26, Math.round((Math.atan2(x, -z) * 180) / Math.PI + 360) % 360, 0, 0, kinds.indexOf('sheet'), parseInt(color.slice(1), 16)])
  }
  u.unshift(...standing(stood, straight.map(([r]) => r), looked.get(id)?.use))
  for (const panel of solarOf(id, ring, roof)) u.push(panel)
  // Where the walls stand, if the outline lies to one side of the roof. Homes in a row keep theirs, where they meet.
  const lean = kept || hand?.walls ? undefined : leaning(straight.map(([r]) => Array.from({ length: r.length / 3 }, (_, i) => [r[i * 3], r[i * 3 + 1]])), ring.slice(0, -1).map((p) => place(lonLat(p, id))), cm(Math.max(...roof.faces.flatMap((face) => face.h))))
  // The planes with a colour of their own: those drawn with one, and the highest of the others over each place named.
  const dyed = {}
  for (const [n, face] of drawn.slice(f.length - added).entries()) if (face.color) dyed[straight.length - added + n] = [face.color, ...(face.cover ? [face.cover] : [])]
  for (const { at, color, cover } of [...(hand?.tones ?? []), ...(extras?.tones ?? [])]) {
    const [x, z] = place(lonLat(at, id))
    const over = straight.flatMap(([r], n) => (holdsPlace(Array.from({ length: r.length / 3 }, (_, i) => [r[i * 3], r[i * 3 + 1]]), [x, z]) ? [[Math.max(...r.filter((_, i) => i % 3 === 2)), n]] : []))
    assert.ok(over.length, `${id}: no plane to colour at ${at}`)
    dyed[over.sort((a, b) => b[0] - a[0])[0][1]] = [color, ...(cover ? [cover] : [])]
  }
  // A porch, a carport or a flat that is laid in something else than its roof (scripts/scene/coverings.py). It is found by a place
  // in it. Where the roof was measured again since and another plane lies there, by its size, nothing is painted.
  for (const { at, color, cover, area } of coverings?.buildings[id] ?? []) {
    const [x, z] = place(lonLat(at, id))
    const over = straight.flatMap(([r], n) => (holdsPlace(Array.from({ length: r.length / 3 }, (_, i) => [r[i * 3], r[i * 3 + 1]]), [x, z]) ? [[Math.max(...r.filter((_, i) => i % 3 === 2)), n]] : []))
    if (!over.length) continue
    const n = over.sort((a, b) => b[0] - a[0])[0][1]
    const r = straight[n][0]
    const size = Math.abs(r.reduce((s, x, i) => (i % 3 ? s : s + x * r[(i + 4) % r.length] - r[(i + 3) % r.length] * r[i + 1]), 0)) / 20000
    if (size < area * 1.7 + 2 && !(pitchedKinds.includes(cover) && cover !== 'metal-seam' && glare(r, color, looked.get(id), cover))) dyed[n] ??= [color, cover]
  }
  // The tone each plane has in the photograph, where it is not that of its kind and nobody has painted it by hand. The planes
  // have been straightened since they were read, and one that is gone is passed over.
  for (const [lon, lat, color] of toned.get(id)?.planes ?? []) {
    const [x, z] = place(lonLat([lon, lat], id))
    const over = straight.flatMap(([r], n) => (holdsPlace(Array.from({ length: r.length / 3 }, (_, i) => [r[i * 3], r[i * 3 + 1]]), [x, z]) ? [[Math.max(...r.filter((_, i) => i % 3 === 2)), n]] : []))
    if (!over.length) continue
    const n = over.sort((a, b) => b[0] - a[0])[0][1]
    if (!glare(straight[n][0], color, looked.get(id))) dyed[n] ??= [color]
  }
  for (const [color] of Object.values(dyed)) assert.match(color, /^#[0-9a-f]{6}$/, `${id}: ${color} is not a colour`)
  const bars = roof.faces.filter((face) => face.kind === 'pergola').map((face) => {
    assert.ok(face.ring.length === 4 && /^#[0-9a-f]{6}$/.test(face.color), `${id}: a pergola has four corners and a colour`)
    return [flat(face.ring, face.h), face.color]
  })
  const walls = hand?.walls?.map((r) => r.flatMap((p) => place(lonLat(p, id)))) ?? row?.walls
  return { f: straight, ...(u.length ? { u } : {}), ...(lean ? { lean } : {}), ...(Object.keys(dyed).length ? { dyed } : {}), ...(bars.length ? { bars } : {}), ...(walls ? { walls } : {}), ...(hand?.edge ? { edge: cm(hand.edge) } : {}), ...(typeof crest === 'string' ? { caps: crest } : {}) }
}
// The name of each look in the app, by its name in the data.
const named = { wall: 'wall', trim: 'trim', wallMaterial: 'made', roof: 'roof', roofMaterial: 'cover', roof2: 'roof2', era: 'era', built: 'built', use: 'use', storeys: 'storeys', front: 'front', garage: 'garage', porch: 'porch', carport: 'carport', balconies: 'balconies', group: 'group', attached: 'attached' }
const pitchedKinds = ['barrel-tile', 'flat-tile', 'shingle', 'metal-seam', 'slate']
/**
 * The data gives the larger part of a roof first, whichever part that is. The app wants the pitched
 * part in `roof` and `cover` and the flat part in `roof2` and `cover2`, each only where it is known.
 */
function partsOf(id, all, out, guess) {
  const second = all.roof2Material?.value
  // Which part comes second was measured for the measured colours; a reading by hand names its coverings instead.
  const hand = byHand?.buildings?.[id]
  const flatFirst = all.roof2On?.value && (hand?.roof2On || (!hand?.roof && !hand?.roof2)) ? all.roof2On.value === 'pitched' : out.cover && !pitchedKinds.includes(out.cover)
  const swap = (a, b) => {
    const at = [guess.indexOf(a), guess.indexOf(b)]
    if (at[0] >= 0) guess[at[0]] = b
    if (at[1] >= 0) guess[at[1]] = a
  }
  const [first, other] = [{ roof: out.roof, cover: out.cover }, { roof: out.roof2, cover: second }]
  for (const k of ['roof', 'cover', 'roof2', 'cover2']) delete out[k]
  if (!flatFirst && other.cover && guess.length >= 0 && all.roof2Material.confidence === 'estimated') guess.push('cover2')
  if (flatFirst) {
    swap('roof', 'roof2')
    swap('cover', 'cover2')
    if (all.roof2Material?.confidence === 'estimated') guess.push('cover')
  }
  const [slope, deck] = flatFirst ? [other, first] : [first, other]
  if (slope.roof) out.roof = slope.roof
  if (pitchedKinds.includes(slope.cover)) out.cover = slope.cover
  else if (slope.roof && flatFirst) {
    // A tiled edge round a flat roof, named by its colour alone.
    const [r, , b] = [1, 3, 5].map((i) => parseInt(slope.roof.slice(i, i + 2), 16))
    out.cover = r - b > 34 ? 'barrel-tile' : 'shingle'
    if (!guess.includes('cover')) guess.push('cover')
  }
  if (deck.roof) out.roof2 = deck.roof
  if (deck.cover && !pitchedKinds.includes(deck.cover)) out.cover2 = deck.cover
  for (const k of ['roof', 'cover', 'roof2', 'cover2']) if (!out[k] && guess.includes(k)) guess.splice(guess.indexOf(k), 1)
}
/** What a building looks like, a reading made by hand from a photograph before one worked out for the whole island. */
function lookOf(id) {
  const all = { ...(looks?.buildings[id] ?? {}), ...(byHand?.buildings?.[id] ?? {}) }
  const out = {},
    guess = []
  for (const [name, short] of Object.entries(named)) {
    const field = all[name]
    if (field?.value == null) continue
    assert.ok(levels.includes(field.confidence) && field.source, `${id}: ${name} has no source or confidence`)
    if (['wall', 'trim', 'roof', 'roof2'].includes(short)) assert.match(field.value, /^#[0-9a-f]{6}$/i, `${id}: ${name} is not a colour`)
    out[short] = field.value
    if (field.confidence === 'estimated') guess.push(short)
  }
  if (!Object.keys(out).length) return
  // Read off a photograph, and so what the wall reflects, as a roof's colour is (surround.ts, `sunlit`).
  if (out.wall && /^photo:|aerial|naip|street-view/.test(all.wall.source)) out.shot = true
  partsOf(id, all, out, guess)
  // The tones of its slopes and its flats as the photograph of 2023 has them, where the reading of the whole roof had missed them.
  const tone = toned.get(id)
  if (tone?.slopes) out.roof = tone.slopes
  if (tone?.flats) out.roof2 = tone.flats
  return { ...out, ...(guess.length ? { guess } : {}) }
}

// The drives and the walks of the ground's record, in the scene's metres, by the 50 m squares they reach into. What was traced by
// hand counts as what the script read does, and what was found misread counts no more: a garage door stands where its drive ends.
const squares = { driveway: new Map(), walk: new Map() }
const traced = drawnByHand('grounds', folder)
const unread = new Set([...(traced?.misread ?? []).map((row) => row.id), ...(traced?.paving ?? []).flatMap((row) => row.instead ?? [])])
for (const one of [...(read('grounds-2026.json')?.paving ?? []), ...(traced?.paving ?? [])]) {
  const filed = !unread.has(one.id) && squares[one.use]
  if (!filed) continue
  const ring = one.ring.map((p) => [(lonLat(p, one.id)[0] + 82.458) * 98432.57, (27.922 - p[1]) * 110818.18])
  const [xs, zs] = [ring.map((p) => p[0]), ring.map((p) => p[1])]
  for (let i = Math.floor((Math.min(...xs) - 3) / 50); i <= Math.floor((Math.max(...xs) + 3) / 50); i++)
    for (let j = Math.floor((Math.min(...zs) - 3) / 50); j <= Math.floor((Math.max(...zs) + 3) / 50); j++) filed.set(i + ',' + j, [...(filed.get(i + ',' + j) ?? []), ring])
}
const paved = (use, x, z) =>
  (squares[use].get(Math.floor(x / 50) + ',' + Math.floor(z / 50)) ?? []).some((ring) => {
    let hit = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > z !== ring[j][1] > z && x < ((ring[j][0] - ring[i][0]) * (z - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) hit = !hit
    return hit
  })
/**
 * Where a drive or a walk runs up to a building: the middle of the longest stretch of its outline with one just
 * outside, in whole decimetres of the scene. A garage door is drawn at the one and the front door at the other.
 * Nothing where none comes near.
 */
function meets(use, outline, least) {
  const ring = outline.map(metres)
  return runsUp(use, ring, least)
}
/** The same for a closed ring in the scene's metres. A drive counts as well where it lies before a wall to its very corner, and where it runs along one wall and ends at the next, the one with the most of it before it has the door. */
const runsUp = (use, ring, least) => longest(use, ring, least) ?? (use === 'driveway' ? longest(use, ring, least, true) : undefined)
function longest(use, ring, least, whole = false) {
  const way = Math.sign(ring.reduce((n, [x, z], i) => n + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * z, 0))
  for (const off of [0.7, 1.6, 2.8, 4.2]) {
    let best = { long: least }
    for (let i = 0; i < ring.length - 1; i++) {
      const [a, b] = [ring[i], ring[i + 1]]
      const long = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (long < 1.4) continue
      const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
      let from
      for (let m = 0.25; m <= long + (whole ? 0.25 : 0); m += 0.25) {
        const on = m < long && paved(use, a[0] + ux * m + uz * way * off, a[1] + uz * m - ux * way * off)
        if (on) from ??= m
        else if (from !== undefined) {
          const at = [a[0] + (ux * (from + m)) / 2, a[1] + (uz * (from + m)) / 2]
          if (whole && m - from > least) {
            let deep = off
            while (deep < 9 && paved(use, at[0] + uz * way * deep, at[1] - ux * way * deep)) deep += 0.5
            const worth = least + (Math.min(m - from, 6) * deep) / 10
            if (worth > best.long) best = { long: worth, at }
          } else if (!whole && m - from > best.long) best = { long: m - from, at }
          from = undefined
        }
      }
    }
    if (best.at) return best.at.map((v) => Math.round(v * 10))
  }
}

/**
 * The homes that share walls, a row at a time (scripts/rows.mjs): for each its straightened planes, its walls and, where
 * the row was built as one, its place in it and the one look the row has. What the street record draws and what was
 * laid down by hand keep the walls they have.
 */
const looked = new Map()
const rows = new Map()
/** What a plane takes up on the ground, in square centimetres, and whether it is a slope and no flat. */
const size = (flat) => Math.abs(Array.from({ length: flat.length / 3 }, (_, i) => flat[i * 3] * flat[(i * 3 + 4) % flat.length] - flat[(i * 3 + 3) % flat.length] * flat[i * 3 + 1]).reduce((a, b) => a + b, 0)) / 2
const steep = (flat) => {
  const heights = flat.filter((_, i) => i % 3 === 2)
  return Math.max(...heights) - Math.min(...heights) > 0.12 * Math.min(Math.sqrt(size(flat)), 400)
}
{
  const every = [...(built?.buildings ?? []), ...(isle?.buildings ?? []), ...(extra?.buildings ?? [])]
  for (const b of every) looked.set(b.id, lookOf(b.id))
  // Walls that no picture shows were taken from the main building on the lot. Where that one has been read from a picture since, its wing has the walls it has now.
  for (const b of every) {
    const look = looked.get(b.id)
    if (!look?.group || looks?.buildings?.[b.id]?.wall?.note !== 'as the main building on its lot') continue
    const main = every.filter((one) => looked.get(one.id)?.group === look.group).reduce((a, one) => (one.footprint.area > a.footprint.area ? one : a))
    const { wall, made } = looked.get(main.id)
    if (main !== b && wall) looked.set(b.id, { ...look, wall, ...(made ? { made } : {}) })
  }
  const groups = new Map()
  for (const b of every) {
    const name = looked.get(b.id)?.group
    if (name && !b.village && !b.landmark && !redrawn?.buildings[b.id]?.walls) groups.set(name, [...(groups.get(name) ?? []), b])
  }
  for (const [name, list] of groups) {
    const members = list.flatMap((b) => {
      const [all, look] = [planesOf(b.id, b.footprint.ring), looked.get(b.id)]
      if (!all) return []
      const [x0, z0] = metres(b.footprint.ring[0]).map(cm)
      const shift = (by) => (flat) => flat.map((v, i) => (i % 3 === 2 ? v : v + by * [x0, z0][i % 3]))
      const slopes = all.f.reduce((n, [r]) => n + (steep(r) ? size(r) : 0), 0) > all.f.reduce((n, [r]) => n + size(r), 0) / 2
      return [{ id: b.id, look, at: [x0, z0], back: shift(-1), ring: b.footprint.ring.slice(0, -1).map((p) => all.place(p)).map(([x, z]) => [x + x0, z + z0]), faces: all.f.map((rings) => rings.map(shift(1))), eave: slopes ? Math.min(most, eaves[look.era] ?? most) : 4, traced: !!redrawn?.buildings[b.id] }]
    })
    // Not the hospital, whose wings are a building of another kind.
    if (members.length < 2 || list.some((b) => b.footprint.area > 4000)) continue
    const done = joined(members, name)
    for (const m of members) {
      const made = done.get(m.id)
      if (!made) continue
      rows.set(m.id, { f: made.faces.map((rings) => rings.map(m.back)), walls: made.walls.map((ring) => ring.flatMap(([x, z]) => [x - m.at[0], z - m.at[1]])) })
    }
    const mates = members.filter((m) => done.has(m.id))
    // Where the drives and walks come up to the walls as they now stand.
    for (const m of mates) {
      const ways = (use, least) => done.get(m.id).walls.map((ring) => runsUp(use, [...ring, ring[0]].map(([x, z]) => [x / 100, z / 100]), least)).find(Boolean)
      const [drive, path] = [m.look.garage?.attached || m.look.carport || m.look.use === 'garage' ? ways('driveway', 1.9) : undefined, m.look.use !== 'garage' && m.look.use !== 'outbuilding' ? ways('walk', 0.6) : undefined]
      if (drive) m.look.drive = drive
      if (path) m.look.path = path
    }
    if (!alike(list.map((b) => looked.get(b.id))) || mates.length < list.length) continue
    for (const [id, frame] of framed(mates.map((m) => ({ ...m, ...done.get(m.id) })), name)) looked.get(id).row = frame
    // One design has one paint and one door. The roofs keep the colors that were measured, but for the noise of measuring.
    const own = mates.map((m) => m.look)
    for (const field of ['wall', 'trim', 'roof', 'roof2']) oneTone(own.map((l) => l[field])).forEach((tone, i) => tone && (own[i][field] = tone))
    // The colors over their walls: the slopes where a home has any, and the flat roof where it has none.
    const roofs = [...new Set(mates.map(({ look, faces }) => (faces.some(([ring]) => steep(ring)) ? (look.roof ?? look.roof2) : (look.roof2 ?? look.roof))).filter(Boolean))]
    for (const l of own) l.row.roofs = roofs
    for (const field of ['wall', 'trim', 'made']) {
      const known = own.filter((l) => l[field] && !l.guess?.includes(field)).map((l) => l[field])
      const all = known.length ? known : own.map((l) => l[field]).filter(Boolean)
      const first = field === 'made' ? [...all].sort((a, b) => all.filter((v) => v === b).length - all.filter((v) => v === a).length)[0] : middle(all)
      const shot = own.find((l) => l[field] === first && !l.guess?.includes(field)) ?? own.find((l) => l[field] === first)
      for (const l of own) {
        // Read home by home from the street, one paint came out in as many tones as there were pictures: the light of the day is in them.
        if (!first || (field === 'made' && l[field] && !l.guess?.includes(field))) continue
        l[field] = first
        if (field !== 'wall') continue
        if (shot.shot) l.shot = true
        else delete l.shot
      }
    }
  }
}

/**
 * A shed under a tree. Where the lidar classed nothing as a building and its returns reach from a shed's height to that of
 * a crown, their middle height is that of leaves, and the shed was drawn as a tower through them. Its lowest returns are its roof.
 */
function shaded(b) {
  const { value, eave, top, method } = b.height
  if (roofs?.buildings[b.id]?.faces?.length || method !== 'lidar-median' || b.footprint.area > 60 || top - eave < 4) return b
  const high = Math.min(value, eave, 3.2)
  return {
    ...b,
    height: { ...b.height, value: high, eave: high, top: high, method: 'lidar-lowest', confidence: 'estimated' },
    roof: { type: 'flat', confidence: 'low', deck: high },
    storeys: { ...b.storeys, value: 1 },
    confidence: 'estimated',
    flags: [...b.flags, 'Under a tree: its lowest returns are taken for its roof, for the rest are leaves.'],
  }
}
/**
 * A shed whose roof the lidar could not follow, for the crowns over it, and which no photograph shows: a low gable along
 * its longer way in an ordinary gray shingle. As a white box with a flat white top it shone out from between the trunks.
 */
function shed(b, look) {
  const outline = b.footprint.ring.slice(0, -1)
  const seen = (part) => look?.[part] && !look.guess?.includes(part)
  if (!b.height.method.startsWith('lidar') || b.footprint.area > 60 || outline.length !== 4 || b.village || b.open?.value || seen('roof') || seen('roof2')) return
  const place = from(b.footprint.ring[0])
  const flat = outline.map(place)
  const way = (i) => Math.hypot(flat[(i + 1) % 4][0] - flat[i][0], flat[(i + 1) % 4][1] - flat[i][1])
  const k = way(0) >= way(1) ? 0 : 1
  const [p, q, r, s] = [0, 1, 2, 3].map((i) => flat[(i + k) % 4])
  const half = (a, c) => a.map((v, i) => Math.round((v + c[i]) / 2))
  const [low, high] = [cm(b.height.value - 0.35), cm(b.height.value + 0.3)]
  const [m, n] = [half(q, r), half(s, p)]
  const gray = ['#6b6a66', 'shingle']
  return { f: [[[...p, low, ...q, low, ...m, high, ...n, high]], [[...r, low, ...s, low, ...n, high, ...m, high]]], dyed: { 0: gray, 1: gray } }
}
/** What a ring drawn by hand takes up on the ground, in square meters. */
function spread(ring) {
  const plan = ring.map(([lon, lat]) => [(lon - ring[0][0]) * 98432.57, (lat - ring[0][1]) * 110818.18])
  return Math.abs(plan.reduce((n, [x, y], i) => n + x * plan[(i + 1) % plan.length][1] - plan[(i + 1) % plan.length][0] * y, 0)) / 2
}
/** The same in whole square meters. */
function areaOf(ring) {
  return Math.round(spread(ring))
}
/**
 * A building that has risen since the lidar flew stands on the outline and at the height drawn for it by hand, not on
 * those of the one pulled down in its place. Its record says from what, and that it is estimated.
 */
function risen(found, sources) {
  const b = shaded(found)
  const hand = redrawn?.buildings[b.id]
  // A house that the County roll has and the lidar flew too early for: its storeys are the roll's, on the plan of the foundation the lidar saw.
  if (hand?.roll) {
    const [ring] = hand.walls, value = Math.round(hand.roll * 32) / 10
    return {
      ...b,
      footprint: { ring: [...ring, ring[0]], area: areaOf(ring), source: 'usgs-lidar-2025', date: hand.date, confidence: hand.confidence },
      height: { ...b.height, value, eave: value, top: value, method: 'storeys-estimate', source: 'hcpa-parcels', date: '2026-12-17', confidence: 'estimated' },
      roof: { type: 'unknown', confidence: 'low' },
      storeys: { ...b.storeys, value: hand.roll },
      confidence: 'estimated',
      flags: [hand.why],
    }
  }
  // An outline that was itself traced from the lidar, with what stands beside the building in it, gives way to one traced by hand.
  if (hand?.outline) {
    assert.equal(b.footprint.source, 'usgs-lidar-2025', `${b.id}: only an outline traced from the lidar is traced again`)
    return { ...b, footprint: { ring: [...hand.outline, hand.outline[0]], area: areaOf(hand.outline), source: b.footprint.source, date: b.footprint.date, confidence: hand.confidence } }
  }
  // An outline that was only ever traced from the returns gives way to the one drawn for its roof by hand: that of the church's low roof ran round the shade sails beside it.
  if (hand?.faces && hand.walls && b.id.startsWith('lid-')) return { ...b, footprint: { ...b.footprint, ring: [...hand.walls[0], hand.walls[0][0]], area: areaOf(hand.walls[0]), date: hand.date, confidence: hand.confidence } }
  if (!hand?.faces || !hand.walls || roofs?.buildings[b.id]?.faces?.length) return b
  const [ring] = hand.walls,
    { eave, value, top } = planed(hand.faces),
    source = [hand.source].flat()[0]
  sources[source] ??= redrawn.sources[source]
  const from = { source, date: hand.date, confidence: hand.confidence }
  // A new house that the lidar itself has seen is measured, as every other is. The survey's own median stays where it has one.
  const seen = source === 'usgs-lidar-2025'
  return {
    ...b,
    footprint: { ring: [...ring, ring[0]], area: areaOf(ring), ...from },
    height: !seen ? { ...b.height, value: top, eave: top, top, ...from, method: 'floors on record' } : b.height.method === 'lidar-median' ? { ...b.height, eave, top } : { ...b.height, eave, value, top, ...from, method: 'lidar-planes', date: '2025' },
    roof: { type: seen && hand.faces.some((face) => Math.max(...face.h) - Math.min(...face.h) > 0.5) ? 'hip' : 'flat', confidence: seen ? clear[hand.confidence] : 'low', deck: top },
    storeys: { ...b.storeys, value: byHand?.buildings?.[b.id]?.storeys?.value ?? b.storeys.value },
    flags: [hand.why],
  }
}
/** How many buildings stand on whose outline and by which height, counted over those that are drawn. */
const counted = (list) => {
  const counts = {}
  for (const b of list) {
    const key = `${b.outline.source} / ${b.height.method}${b.flags.some((flag) => flag.startsWith('Height from last returns')) ? ' (last returns)' : ''}`
    counts[key] = (counts[key] ?? 0) + 1
  }
  return counts
}
/** One building as the app reads it: what is drawn, and where each part of it comes from. */
const compiled = (sources) => (found) => {
  assert.ok(found.id, 'A building has no id')
  const b = risen(found, sources)
  assert.ok(b.footprint.ring.length >= 4, `${b.id}: an outline needs three corners`)
  b.footprint.ring.forEach((p) => lonLat(p, b.id))
  assert.deepEqual(b.footprint.ring[0], b.footprint.ring.at(-1), `${b.id}: the outline is not closed`)
  assert.ok(sources[b.footprint.source], `${b.id}: unknown outline source ${b.footprint.source}`)
  assert.ok(b.height.value > 0 && sources[b.height.source], `${b.id}: the height has no source`)
  assert.ok(levels.includes(b.confidence) && levels.includes(b.height.confidence) && levels.includes(b.footprint.confidence), `${b.id}: unknown confidence`)
  assert.ok(forms.includes(b.roof.type), `${b.id}: unknown roof form ${b.roof.type}`)
  assert.ok(b.storeys.value >= 1, `${b.id}: no storey count`)
  const pads = (landing?.helipads ?? []).filter((p) => p.building === b.id).map((p) => ({ at: lonLat(p.at, p.id), height: p.height, wide: p.wide }))
  const look = looked.get(b.id)
  // The mapped way it belongs to, where it stands on the ground of a place and in the place of no mapped block.
  const part = besides.get(b.id)?.part
  assert.ok(part === undefined || b.mapped === undefined, `${b.id} has a mapped way of its own`)
  const shape = b.lod === 0 ? undefined : (shapeOf(b.id, b.footprint.ring) ?? shed(b, look))
  if (!rows.has(b.id)) {
    const drive = look?.garage?.attached || look?.carport || look?.use === 'garage' ? meets('driveway', b.footprint.ring, 1.9) : undefined
    if (drive) look.drive = drive
    const path = look && look.use !== 'garage' && look.use !== 'outbuilding' ? meets('walk', b.footprint.ring, 0.6) : undefined
    if (path) look.path = path
  }
  return {
    id: b.id,
    village: b.village,
    lod: b.lod,
    ...(b.research ? { research: b.research } : {}),
    ...(b.landmark ? { landmark: b.landmark } : {}),
    ...(b.mapped ? { mapped: b.mapped } : {}),
    ...(part ? { part } : {}),
    ...((redrawn?.buildings[b.id]?.open ?? b.open?.value) ? { open: true } : {}),
    ...(b.over === 'water' ? { over: 'water' } : {}),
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
    ...(shape ? { shape } : {}),
    ...(pads.length ? { pads } : {}),
    ...(look ? { look } : {}),
    flags: b.flags ?? [],
  }
}
const buildings = (built?.buildings ?? []).filter((b) => !gone.has(b.id)).map(compiled(sources))
assert.equal(new Set(buildings.map((b) => b.id)).size, buildings.length, 'Building ids repeat')
// Sheds, garages and pool houses that no picture shows are painted as their house is (outbuildings.mjs).
painted(buildings)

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
const inside = ([x, z], ring) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > z !== ring[j][1] > z && x < ((ring[j][0] - ring[i][0]) * (z - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) hit = !hit
  return hit
}
const beside = ([x, z], ring, reach) =>
  ring.some(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length]
    const [dx, dz] = [bx - ax, bz - az]
    const k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
    return Math.hypot(x - ax - dx * k, z - az - dz * k) < reach
  })
// Every tree the lidar found on the island. One row a tree, in whole decimetres of the scene: east, south, height,
// radius of the crown, height of its lowest leaves, its kind and its colour, the last two as places in their lists.
// The bridges' far landings are not on the island, and what grows there is not drawn with it.
const plants = [],
  species = [],
  greens = []
if (grown) {
  const land = JSON.parse(readFileSync('public/atlas.json', 'utf8')).land.map((ring) => ring.map(metres))
  const place = (list, value) => {
    const at = list.indexOf(value)
    return at < 0 ? list.push(value) - 1 : at
  }
  // Near enough the same green is the same green: the file holds a few dozen.
  const green = (tone) => '#' + [1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(tone.slice(i, i + 2), 16) / 12) * 12).toString(16).padStart(2, '0')).join('')
  // Read as plants by the lidar, and seen on the aerial to be the small roofs of outbuildings-2026.json they stand in.
  const roofed = ['tre-1798--10950', 'tre-3526--946']
  // The kinds and the colors of a few trees, corrected by eye, and what stands in the lidar and was not told apart there.
  const hand = drawnByHand('grounds', folder)
  // A plant that is read again may get another name. What was put right by hand for the old one would be lost without a word, and the mistake back on
  // the map: scripts/scene/trees.py says which plant stands there now.
  const found = new Set(grown.trees.map((t) => t.id))
  const known = (id, others) => assert.ok(found.has(id) || others?.has(id), `${id} was put right by hand and is no plant of trees-2026.json: point it at the one that stands there now, or drop it`)
  for (const id of roofed) known(id)
  // Those a photograph shows to be something else, each with its reason. The file has rows of other kinds too.
  const misread = new Set([...roofed, ...(hand?.misread ?? []).map((row) => row.id)])
  for (const id of misread) if (id.startsWith('tre-')) known(id)
  const own = new Set((hand?.grown ?? []).map((row) => row.id))
  const seen = new Map()
  for (const row of hand?.plants ?? []) {
    assert.ok(row.why && row.source && levels.includes(row.confidence), `${row.id}: no provenance`)
    known(row.id, own)
    assert.ok(!seen.has(row.id), `${row.id} is put right twice, and only one of the two can count`)
    assert.ok(!misread.has(row.id), `${row.id} is taken out and put right as well`)
    seen.set(row.id, { ...(row.kind ? { kind: row.kind } : {}), ...(row.tone ? { tone: row.tone } : {}) })
  }
  // No trunk stands on a bridge. Where the lidar's lowest returns of a crown that hangs over one are taken for its foot, the
  // tree is stood beside the bridge and leans in over it.
  const spans = (read('bridges-2026.json')?.bridges ?? []).flatMap((b) => b.stations.slice(1).map((q, i) => [b.stations[i].left, q.left, q.right, b.stations[i].right].map(metres)))
  const beyond = (p) => {
    const over = spans.filter((ring) => inside(p, ring))
    if (!over.length) return p
    const ways = over.flatMap(([a, b, c, d]) => [[a, b, d], [d, c, a]]).map(([a, b, far]) => {
      const [e, s] = [b[0] - a[0], b[1] - a[1]], len = Math.hypot(e, s) || 1
      const out = Math.sign((far[0] - a[0]) * -s + (far[1] - a[1]) * e) * -1
      const off = ((p[0] - a[0]) * -s + (p[1] - a[1]) * e) / len
      const go = out * 0.8 - off
      return { go: Math.abs(go), to: [p[0] + (-s / len) * go, p[1] + (e / len) * go] }
    })
    return ways.sort((a, b) => a.go - b.go).map((w) => w.to).find((to) => !spans.some((ring) => inside(to, ring))) ?? p
  }
  // What was set by hand after the first reading of the trees, and was found again when they were read a second time, stands once:
  // as it was set, a shrub for a shrub and a palm for a palm of about its height.
  const palms = new Set(['queen', 'royal', 'sabal', 'fan', 'date', 'coconut', 'areca', 'bismarck', 'foxtail'])
  const set = (hand?.grown ?? []).map((row) => ({ ...row, at: metres(lonLat(row.at, row.id)) }))
  const again = (t) => {
    const [x, z] = metres(lonLat(t.at, t.id))
    return set.some((row) => {
      const off = Math.hypot(row.at[0] - x, row.at[1] - z)
      return row.kind === 'shrub' ? t.kind === 'shrub' && off < 1 : palms.has(row.kind) ? palms.has(t.kind) && off < 1.8 && Math.abs(t.height - row.height) < 3 : t.kind !== 'shrub' && !palms.has(t.kind) && off < 2
    })
  }
  for (const row of [...grown.trees.filter((t) => !again(t)), ...(hand?.grown ?? [])]) {
    const t = { ...row, ...seen.get(row.id) }
    if (misread.has(t.id)) continue
    assert.ok(t.source && levels.includes(t.confidence), `${t.id}: no provenance`)
    const at = metres(lonLat(t.at, t.id))
    if (!land.some((ring) => inside(at, ring) || beside(at, ring, 6))) continue
    // How far the foot of a leaning tree stands from the middle of its crown, where the lidar shows the trunk.
    const stood = t.trunk ? metres(lonLat(t.trunk, t.id)) : at
    const foot = beyond(stood).map((n, k) => Math.round((n - at[k]) * 10))
    plants.push([...at, t.height, t.radius, t.base ?? 0].map((n) => Math.round(n * 10)).concat(place(species, t.kind), t.tone ? place(greens, green(t.tone)) : -1, foot.some(Boolean) ? foot : []))
  }
}
// The street survey rules between the shopfronts of East Davis (src/atlas/street/route.ts): its own trees stand there.
const [streetNorth, streetSouth] = [[-82.45390082429645, 27.927589028218136], [-82.45237269881456, 27.92477859285446]].map(metres)
const long = Math.hypot(streetSouth[0] - streetNorth[0], streetSouth[1] - streetNorth[1])
const onStreet = ([x, z]) => {
  const [e, s] = [x / 10 - streetNorth[0], z / 10 - streetNorth[1]]
  const [sin, cos] = [(streetSouth[0] - streetNorth[0]) / long, (streetSouth[1] - streetNorth[1]) / long]
  const [station, offset] = [e * sin + s * cos, e * cos - s * sin]
  return Math.abs(offset) < 18 && station > -8 && station < long + 8
}
// Where that survey has no tree and the lidar saw a good crown, the lidar's stands: five oaks of the parking lots along the street.
const walked = existsSync(new URL('../src/content/streetscape.generated.json', import.meta.url)) ? JSON.parse(readFileSync(new URL('../src/content/streetscape.generated.json', import.meta.url), 'utf8')).trees.map((t) => metres(t.at)) : []
const missed = ([x, z, tall, wide]) => tall >= 60 && wide >= 20 && !walked.some(([e, s]) => Math.hypot(e - x / 10, s - z / 10) < Math.max(2, wide * 0.08))
// The trees around the Village come with the first page, and the rest of the island's with its buildings.
const around = (built?.scope?.corners ?? []).map(metres)
const near = (row) => around.length > 2 && inside([row[0] / 10, row[1] / 10], around)
const canopy = grown
  ? { source: 'usgs-lidar-2025', date: '2025', confidence: 'measured', kinds: species, greens, trees: plants.filter((row) => near(row) && (!onStreet(row) || missed(row))) }
  : crowns
    ? { source: 'usgs-lidar-2025', date: '2025', confidence: 'estimated', kinds: ['oak'], greens: [], trees: crowns.trees.map((t) => [...metres(lonLat(t.at, t.id)), t.height, t.radius, 0].map((n) => Math.round(n * 10)).concat(-1, -1)) }
    : null

writeFileSync(
  out,
  JSON.stringify({
    period: 'present',
    built: built?.built ?? null,
    scope: built?.scope ?? null,
    sources,
    counts: counted(buildings),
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

// The island outside the Village blocks. A building held by both files would be drawn twice.
for (const id of Object.keys(redrawn?.buildings ?? {})) assert.ok([...(built?.buildings ?? []), ...(isle?.buildings ?? []), ...(extra?.buildings ?? [])].some((b) => b.id === id), `${id}: a roof drawn by hand for no building`)
const isleSources = { ...(extra?.sources ?? {}), ...(isle?.sources ?? {}) }
const island = [...(isle?.buildings ?? []), ...(extra?.buildings ?? [])].filter((b) => !gone.has(b.id)).map(compiled(isleSources))
painted([...island, ...buildings])
assert.equal(new Set(island.map((b) => b.id)).size, island.length, 'Island building ids repeat')
const held = new Set(buildings.map((b) => b.id))
for (const b of island) {
  assert.ok(!held.has(b.id), `${b.id} is in the Village file and the island file`)
  assert.equal(b.lod, 3, `${b.id}: an island building is level 3`)
  assert.ok(!b.village && !b.landmark && !b.research, `${b.id}: Village records belong in buildings-2026.json`)
}
for (const b of buildings) assert.ok(b.lod <= 2, `${b.id}: a Village-file building is level 0 to 2`)
writeFileSync(
  islandOut,
  JSON.stringify({
    period: 'present',
    built: isle?.built ?? null,
    scope: isle?.scope ?? null,
    sources: isleSources,
    counts: counted(island),
    // Level and Village membership are the same for every row, so the loader supplies them.
    buildings: island.map(({ village, lod, ...b }) => b),
    removed: isle?.removed ?? [],
    gaps: isle?.gaps ?? [],
    waiting: isle?.waiting ?? [],
  }),
)
console.log(`Island 2026 · ${island.length} buildings, ${extra?.buildings.length ?? 0} of them roofs that no outline has · ${isle?.gaps?.length ?? 0} roofs with no outline`)
// How much of what is drawn was read somewhere, and how much is a default.
{
  const every = [...buildings, ...island]
  const real = (...fields) => every.filter((b) => fields.some((f) => b.look?.[f] != null && !b.look.guess?.includes(f))).length
  const [garages, driven] = [every.filter((b) => b.look?.garage?.attached || b.look?.use === 'garage'), every.filter((b) => b.look?.drive)]
  console.log(`Drives found at a wall: ${driven.length}, at ${garages.filter((b) => b.look.drive).length} of the ${garages.length} garages on record`)
  console.log(`Looks 2026 · of ${every.length} buildings: roof planes measured ${every.filter((b) => roofs?.buildings[b.id]?.faces?.length && b.shape).length}, roof colour read ${real('roof', 'roof2')}, wall colour read ${real('wall')}, wall material on record ${real('made')}, year built on record ${real('built')}`)
}

writeFileSync(treesOut, JSON.stringify({ period: 'present', source: 'usgs-lidar-2025', date: grown?.built ?? null, sources: grown?.sources ?? {}, counts: grown?.counts ?? {}, kinds: species, greens, trees: plants.filter((row) => !near(row)) }))
console.log(`Trees 2026 · ${plants.length} trees on the island, ${canopy?.trees.length ?? 0} of them around the Village`)
