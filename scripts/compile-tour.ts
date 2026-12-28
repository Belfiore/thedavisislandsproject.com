// The self-guided tour's map and photographs (/tour), worked out from the site's own data: where each
// walk runs, how long it is, which way to face, what to outline, and which reviewed photographs the
// stops use. The words are in src/content/tour/; nothing measured is typed there.
//   tsx scripts/compile-tour.ts     after compile-photo-archive
//
// To add a photograph taken for the tour, put it in public/tour/ as <stop>_<view>_<YYYY-MM>.jpg, for
// example mirasol_tower_2027-01.jpg, and run this again (every build does). Words for it are optional,
// in public/tour/captions.json; docs/tour-shot-list.md says how.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import sharp from 'sharp'
import { cover } from '../src/content/tour/cover'
import { drives } from '../src/content/tour/drives'
import { bearing, metres, whereabouts, within } from '../src/content/tour/ground'
import { places } from '../src/content/tour/places'
import { stops } from '../src/content/tour/stops'
import { detours } from '../src/content/tour/visit'
import { slugs, type Closeup, type Cue, type CompiledLeg, type CompiledRoute, type Dropped, type Flat, type Leg, type Mode, type Picture, type Point, type Shot, type Spot, type StopSlug, type TourMap } from '../src/content/tour/types'
import { shortcut, start, walks } from '../src/content/tour/walks'
import { driving, smooth, walking, way, type Crossing, type Feature, type Surveyed } from '../src/content/tour/ways'

const read = <V>(path: string) => JSON.parse(readFileSync(path, 'utf8')) as V
type Footprint = { id: string; footprint: { ring: Point[] } }
const features = read<{ features: Feature[] }>('data/scene/features-2026.json').features,
  streets = read<{ sidewalks: { rows: Surveyed[] }; paths: { rows: Surveyed[] } }>('data/scene/streets-2026.json'),
  checked = read<{ crossings: Crossing[]; lawns: Crossing[] }>('data/tour/crossings.json'),
  footprints = [...read<{ buildings: Footprint[] }>('data/scene/buildings-2026.json').buildings, ...read<{ buildings: Footprint[] }>('data/scene/island-2026.json').buildings],
  bridges = read<{ bridges: { id: string; stations: { left: Point; right: Point }[] }[] }>('data/scene/bridges-2026.json').bridges,
  older = read<{ land: Point[][]; buildings: { id: number; p: Point[] }[] }>('public/atlas.json'),
  parcels = read<{ features: { properties: { parcel_id: string }; geometry: { type: string; coordinates: Point[][] | Point[][][] } }[] }>('research/datasets/timeline/geometry/parcels-2026-wgs84.geojson').features

const flat = (line: readonly Point[], most = 0.25): number[] => smooth(line, most).flatMap((p) => metres(p).map((n) => Math.round(n * 10) / 10))
const middle = (ring: readonly Point[]): Point => [ring.reduce((n, p) => n + p[0], 0) / ring.length, ring.reduce((n, p) => n + p[1], 0) / ring.length]

// The walks and the drives.
const onFoot = walking(features, streets.sidewalks.rows, streets.paths.rows, checked.crossings, checked.lawns),
  // Named streets, the traffic circles between them, and the lane of the parking lot where the loop begins. Other lanes are driveways.
  byCart = driving(features.filter((f) => f.id === 'way/194312989' || (f.kind === 'road' && (f.tags.name || f.tags.junction === 'roundabout') && f.tags.highway !== 'service')))
const placeOf = (spot: Spot): Point => (spot === 'start' ? start : places[spot].stand)

function trace(leg: Leg, mode: Mode): CompiledLeg {
  let at = placeOf(leg.from)
  const steps = leg.steps.map((step, i) => {
    const last = i === leg.steps.length - 1
    assert(last === !step.to, `${leg.from} to ${leg.to}: every step but the last says where it ends (step ${i + 1})`)
    const to = step.to ?? placeOf(leg.to),
      foot = mode === 'walk' || !!step.foot
    const { line, metres: m } = way(foot ? onFoot : byCart, [at, ...(step.via ?? []), to], 40)
    at = to
    return { metres: Math.round(m), line: flat(line, 0.4), foot }
  })
  return { from: leg.from, to: leg.to, metres: steps.reduce((n, s) => n + s.metres, 0), steps }
}
function route(legs: readonly Leg[], mode: Mode): CompiledRoute {
  legs.forEach((leg, i) => i && assert.equal(leg.from, legs[i - 1].to, `the ${mode} goes on from where it stopped`))
  const done = legs.map((leg) => trace(leg, mode))
  return { stops: legs.map((l) => l.to).filter((s): s is StopSlug => s !== 'start'), metres: done.reduce((n, l) => n + l.metres, 0), legs: done }
}
const walk = route(walks, 'walk'),
  cart = route(drives, 'cart'),
  cut = trace(shortcut, 'walk')
const between = walk.legs.filter((l) => l.from === 'marjorie-park' || l.from === 'tampa-general')

// The ground around them.
const byId = new Map(footprints.map((b) => [b.id, b.footprint.ring]))
function outline(what: string | readonly Point[]): Point[][] {
  if (typeof what !== 'string') return [what as Point[]]
  if (what === 'bridges')
    return bridges.filter((b) => /^bridge-(north|south)/.test(b.id)).map((b) => [...b.stations.map((s) => s.left), ...b.stations.map((s) => s.right).reverse()])
  const [kind, id] = what.split('/')
  if (kind === 'parcel') {
    const found = parcels.find((p) => p.properties.parcel_id === id)
    assert(found, 'no County parcel ' + id)
    const { type, coordinates } = found.geometry
    return type === 'MultiPolygon' ? (coordinates as Point[][][]).map((p) => p[0]) : [(coordinates as Point[][])[0]]
  }
  const mapped = features.find((f) => f.id === what)?.at ?? older.buildings.find((b) => String(b.id) === id)?.p
  assert(mapped, 'no outline ' + what)
  return [mapped]
}
const gone = new Set(slugs.flatMap((s) => places[s].gone ?? [])),
  subjects = new Set(slugs.flatMap((s) => places[s].buildings ?? []))
const spots = Object.fromEntries(
  slugs.map((slug) => {
    const place = places[slug],
      facing = bearing(place.stand, place.face)
    const buildings = (place.buildings ?? []).map((id) => {
      const ring = byId.get(id)
      assert(ring, `${slug}: no building ${id}`)
      return ring
    })
    const stop = stops.find((s) => s.slug === slug)
    return [
      slug,
      {
        facing: Math.round(facing),
        subject: [...buildings, ...(place.ground ?? []).filter((g) => g === 'bridges').flatMap(outline)].map((r) => flat(r)),
        ground: (place.ground ?? []).filter((g) => g !== 'bridges').flatMap(outline).map((r) => flat(r)),
        lost: (place.lost ?? []).map((l) => ({ label: l.label, ring: flat(outline(l.outline)[0]) })),
        cues: (stop?.cues ?? []).map((c) => whereabouts(facing, c.toward ? bearing(place.stand, c.toward) : facing)),
      },
    ]
  }),
) as unknown as TourMap['spots']

const trail = (r: CompiledRoute) => r.legs.flatMap((l) => l.steps.flatMap((s) => pairs(s.line)))
function pairs(line: Flat) {
  const out: [number, number][] = []
  for (let i = 0; i < line.length; i += 2) out.push([line[i], line[i + 1]])
  return out
}
const near = (p: Point, most: number, of: [number, number][]) => {
  const [x, y] = metres(p)
  return of.some(([a, b]) => Math.hypot(a - x, b - y) < most)
}
// A line has a point at each bend only; these fill it in, so that nothing beside a long straight is missed.
const filled = (points: [number, number][], every = 25) =>
  points.flatMap((p, i) => {
    if (!i) return [p]
    const q = points[i - 1],
      n = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / every))
    return Array.from({ length: n }, (_, k): [number, number] => [q[0] + ((p[0] - q[0]) * (k + 1)) / n, q[1] + ((p[1] - q[1]) * (k + 1)) / n])
  })
const walked = filled(trail(walk)),
  stood = slugs.map((s) => metres(places[s].stand))
const beside = (line: readonly Point[]) => line.some((p) => near(p, 70, walked) || near(p, 110, stood)),
  surveyed = streets.sidewalks.rows.filter((s) => beside(s.line)).flatMap((s) => filled(s.line.map(metres), 5))
const buildings = footprints.filter((b) => !gone.has(b.id) && !subjects.has(b.id) && (near(middle(b.footprint.ring), 120, walked) || near(middle(b.footprint.ring), 170, stood)))

const map: TourMap = {
  land: older.land.map((r) => flat(r, 0.8)),
  parks: features.filter((f) => f.shape === 'area' && ['park', 'garden', 'grass', 'dog-park'].includes(f.kind)).map((f) => flat(f.at, 0.6)),
  water: features.filter((f) => f.shape === 'area' && (f.kind === 'pool' || f.kind === 'water') && near(middle(f.at), 200, stood)).map((f) => flat(f.at)),
  tarmac: features.filter((f) => f.shape === 'area' && (f.kind === 'runway' || f.kind === 'apron')).map((f) => flat(f.at, 0.5)),
  piers: features.filter((f) => f.kind === 'pier' && (near(f.at[0], 420, stood) || beside(f.at))).map((f) => flat(f.at)),
  areas: features
    .filter((f) => f.shape === 'area' && ((f.kind === 'parking' && f.tags.parking !== 'underground') || (f.kind === 'pitch' && f.tags.sport)) && beside(f.at))
    .map((f) => ({ name: f.kind === 'parking' ? 'Parking' : f.tags.sport === 'tennis' ? 'Tennis' : 'Ball field', ring: flat(f.at) })),
  roads: features
    .filter((f) => f.kind === 'road' && f.shape === 'line' && (f.tags.highway !== 'service' || f.tags.name || near(f.at[0], 90, walked) || near(f.at[0], 150, stood)))
    .map((f) => ({ name: f.tags.name ?? '', big: /^(tertiary|secondary|primary)/.test(f.tags.highway ?? ''), line: flat(f.at, 0.5) })),
  paths: [
    ...streets.sidewalks.rows.filter((s) => beside(s.line)).map((s) => flat(s.line, 0.5)),
    // OpenStreetMap's own, where the survey has none.
    ...features
      .filter((f) => f.kind === 'path' && f.shape === 'line' && !f.tags.indoor && beside(f.at) && !f.at.every((p) => near(p, 6, surveyed)))
      .map((f) => flat(f.at, 0.5)),
  ],
  buildings: buildings.map((b) => flat(b.footprint.ring, 0.5)),
  spots,
  walk,
  cart,
  shortcut: { ...cut, saves: between.reduce((n, l) => n + l.metres, 0) - cut.metres },
  beyond: Object.fromEntries([['village', places.village.stand] as const, ...detours.map((d) => [d.slug, d.at] as const)].map(([name, at]) => [name, Math.round(way(onFoot, [start, at], 60).metres)])),
}

// The photographs the stops use, with the credit and rights of the reviewed archive.
type Archived = { asset_id: string; date: string; year: number | null; creator: string; rights_status: string; licence: { name: string; href: string }; credit_line: string; image_url: string; thumb_url: string; source_url: string }
const archive = new Map(read<{ photos: Archived[] }>('src/content/photo-archive.generated.json').photos.map((p) => [p.asset_id, p])),
  // Width and height; then, for a scan with the black edge of its negative round it, the picture inside: x, y, width, height.
  sizes = read<Record<string, number[]>>('data/tour/photo-sizes.json'),
  // Where the archive's own record is wrong or leaves the photographer out, and how we know.
  mended = read<Record<string, { creator?: string; rights?: string; rightsHref?: string; date?: string; year?: number; why: string }>>('data/tour/photo-corrections.json'),
  months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
function day(date: string) {
  // A camera's own stamp has the time of day after it, and sometimes a word or two before.
  const said = date.replace(/\u00a0/g, ' ').replace(/^Taken on /, '').replace(/,? \d\d:\d\d:\d\d$/, '').trim(),
    iso = /^(\d{4})(?:-(\d\d))?(?:-(\d\d))?$/.exec(said)
  // The library writes January 1 where it knows only the year.
  if (iso && iso[2] === '01' && iso[3] === '01') return iso[1]
  if (iso) return [iso[2] && months[+iso[2] - 1], iso[3] && +iso[3] + ',', iso[1]].filter(Boolean).join(' ')
  const spoken = /^(\d{1,2}) ([A-Z][a-z]+) (\d{4})$/.exec(said)
  return spoken ? `${spoken[2]} ${spoken[1]}, ${spoken[3]}` : said || 'Undated'
}
// The archive's credit lines come from several batches. One library has one name, and the license is printed by itself.
const credited = (line: string) =>
  line
    .replace(/^Courtesy(?: of)?,? /, '')
    .replace('HCPLC Digital Collections (p15391coll1)', 'Tampa-Hillsborough County Public Library System')
    .replace(/\s*\((?:NoC-US|CC [^)]*)\)/, '')
    .replace(/\.$/, '')
// The County library's server cuts any width that is asked for, and any part of a picture.
// It refuses one much wider than its own scan, so none is asked for that is.
const library = (url: string) => /\/iiif\/2\//.test(url)
// Wikimedia cuts its own sizes and rounds up to the next. When that is no smaller than the picture it sends the untouched
// original, from a server that turns requests away, so a picture is asked for only at the widths that it cuts.
const wikimedia: [asked: number, sent: number][] = [[480, 500], [800, 960], [1200, 1280]]
function sources(url: string, most: number, part = 'full') {
  const commons = /Special:FilePath/.test(url),
    at = (w: number) => (library(url) ? url.replace(/\/full\/[^/]+\//, `/${part}/${w},/`) : url.replace(/width=\d+/, 'width=' + w)),
    full = Math.min(1200, most),
    widths = commons ? wikimedia.filter(([, sent]) => sent < most).map(([asked]) => asked) : [...[480, 800].filter((w) => w < full), full]
  if (!commons && !library(url)) return { src: url }
  assert(widths.length, `${url} is too small for any of Wikimedia's sizes`)
  return { src: at(widths.at(-1)!), srcSet: widths.map((w) => `${at(w)} ${w}w`).join(', ') }
}
/** The part of a photograph that a cue is about. */
function closeup(asset: string, [x, y, w, h]: NonNullable<Cue['detail']>): Closeup {
  const p = archive.get(asset)!,
    [wide, high, left = 0, top = 0, across = wide, down = high] = sizes[asset],
    part = [left + (across * x) / 100, top + (down * y) / 100, (across * w) / 100, (down * h) / 100].map(Math.round)
  assert(library(p.image_url), `${asset}: only the County library's server can cut a detail out of a picture`)
  assert(x + w <= 100 && y + h <= 100 && part[2] >= 140, `${asset}: the detail runs off the picture, or is too small to print`)
  return { src: p.image_url.replace(/\/full\/[^/]+\//, `/${part.join()}/${Math.min(400, part[2])},/`), width: part[2], height: part[3] }
}
function picture(asset: string): Picture {
  const p = archive.get(asset)
  assert(p, `${asset} is not in the reviewed photo archive`)
  // Only these may be shown here. "Credit and link required" is not a license, and neither is a word nobody has thought of yet.
  assert(/^(public_domain( \(NoC-US\))?|NoC-US|no_known_copyright_restrictions|cc0|cc_by(_sa)?(_\d_\d)?|CC BY(-SA)? \d\.\d)$/i.test(p.rights_status ?? ''), `${asset} is ${p.rights_status}, not cleared`)
  const [wide, high, ...inner] = sizes[asset] ?? []
  assert(wide && high && (!inner.length || inner.length === 4), `${asset} has no size in data/tour/photo-sizes.json`)
  const inside = library(p.image_url) && inner.length > 0,
    [width, height] = inside ? inner.slice(2) : [wide, high],
    creator = (mended[asset]?.creator ?? p.creator).replace(/ \(Wikimedia Commons\)$/, ''),
    credit = credited(p.credit_line),
    rights = mended[asset]?.rights ?? p.licence.name
  assert(credit, asset + ' has no credit line')
  assert(/^(Public domain|No known copyright restrictions|CC0|CC BY(-SA)? \d\.\d)$/.test(rights), `${asset} is ${rights}, not cleared`)
  // A Creative Commons license asks for the photographer's name.
  assert(!/^CC BY/.test(rights) || (creator && !/contributor/i.test(creator)), `${asset} is ${rights} and names nobody`)
  return {
    id: asset,
    ...sources(p.image_url, width, inside ? inner.join() : 'full'),
    ...(inside && { whole: sources(p.image_url, wide) }),
    thumb: p.thumb_url,
    width,
    height,
    date: mended[asset]?.date ?? day(p.date),
    year: mended[asset]?.year ?? p.year,
    creator,
    credit,
    rights,
    rightsHref: mended[asset]?.rightsHref ?? p.licence.href,
    source: p.source_url,
  }
}
const pictures = Object.fromEntries([...new Set([cover.shot.asset, ...stops.flatMap((s) => s.shots.map((x) => x.asset)), ...detours.flatMap((d) => d.shot?.asset ?? [])])].map((id) => [id, picture(id)]))

const closeups = Object.fromEntries(stops.filter((s) => s.cues.some((c) => c.detail)).map((s) => [s.slug, s.cues.map((c) => (c.shot && c.detail ? closeup(c.shot, c.detail) : null))]))

// Photographs taken for the tour.
type Words = { caption?: string; alt?: string; credit?: string; pair?: string; say?: string }
const words = existsSync('public/tour/captions.json') ? read<Record<string, Words>>('public/tour/captions.json') : {}
const dropped: Dropped[] = []
async function finish() {
  for (const file of existsSync('public/tour') ? readdirSync('public/tour').sort() : []) {
    if (!/\.(jpe?g|webp|png)$/i.test(file)) continue
    const named = /^([a-z0-9-]+)_([a-z0-9-]+)_(\d{4})-(\d\d)\.[a-z]+$/i.exec(file),
      stop = named?.[1] as StopSlug | undefined
    assert(named && stop && slugs.includes(stop), `public/tour/${file}: name it <stop>_<view>_<YYYY-MM>.jpg, with one of these stops: ${slugs.join(', ')}`)
    const [, , view, year, month] = named,
      said = words[file] ?? {},
      size = await sharp('public/tour/' + file).metadata(),
      turned = (size.orientation ?? 1) >= 5,
      plain = view.replaceAll('-', ' '),
      title = plain[0].toUpperCase() + plain.slice(1)
    assert(!said.pair || pictures[said.pair], `public/tour/captions.json: ${file} is paired with ${said.pair}, which no stop uses`)
    pictures[file] = {
      id: file,
      src: '/tour/' + file,
      thumb: '/tour/' + file,
      width: (turned ? size.height : size.width)!,
      height: (turned ? size.width : size.height)!,
      date: `${months[+month - 1]} ${year}`,
      year: +year,
      creator: '',
      credit: said.credit ?? 'Davis Islands Project',
      rights: '',
      rightsHref: '',
      source: '',
    }
    const shot: Shot = { asset: file, caption: said.caption ?? `${title}, as it looked in ${months[+month - 1]} ${year}.`, alt: said.alt ?? `${title}, photographed in ${months[+month - 1]} ${year}` }
    dropped.push({ stop, shot, ...(said.pair && { pair: said.pair, say: said.say }) })
  }

  // Recorded clips, if there are any: public/tour/audio/mirasol.mp3, public/tour/audio/palace-of-florence-to-mirasol.mp3,
  // and for the cart loop, whose words differ, public/tour/audio/cart-palace-of-florence-to-mirasol.mp3.
  const recordings = Object.fromEntries(
    (existsSync('public/tour/audio') ? readdirSync('public/tour/audio') : []).flatMap((file) => (/\.(mp3|m4a)$/.test(file) ? [[file.replace(/\.\w+$/, ''), '/tour/audio/' + file]] : [])),
  )

  writeFileSync('src/content/tour-map.generated.json', JSON.stringify(map))
  writeFileSync('src/content/tour-photos.generated.json', JSON.stringify({ pictures, closeups, dropped, recordings }, null, 1))
  console.log(
    `The tour: ${walk.stops.length} stops on foot, ${(walk.metres / 1609.344).toFixed(2)} miles; ${cart.stops.length} by cart, ${(cart.metres / 1609.344).toFixed(2)} miles; ${buildings.length} buildings drawn, ${Object.keys(pictures).length} photographs, ${dropped.length} of them taken for the tour.`,
  )
}
void finish()
