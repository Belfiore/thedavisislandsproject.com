// Publication boundary for the five waterfront landmarks on /explore (research batch 93xx).
// Reads research/datasets/waterfront-landmarks/ and research/waterfront/catalog/sources.json and
// projects, for each landmark, a short public summary, its verified facts and dates, its credited
// photographs and the scene references the map needs (measured buildings, mapped wings and piers).
//
// No picture is ever copied: every photograph stays a link to its repository. Only rows research
// checked (http_status 200) are published. A Wikimedia or USF photograph is shown from the image
// address research verified. A Burgert Brothers row was verified as its library record page, which
// is not a picture, so its preview is the library's own IIIF rendition of that same verified item,
// built by the rule scripts/compile-catalog.mjs already uses. `preview: 'derived'` marks those.
import { readFileSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { cut } from './wikimedia.mjs'

const root = process.env.RESEARCH_ROOT ?? 'research/'
const out = process.env.LANDMARKS_OUT ?? 'src/content/landmarks.generated.json'
const dir = root + 'datasets/waterfront-landmarks/'
const research = JSON.parse(readFileSync(dir + 'waterfront-landmarks.json', 'utf8'))
const catalog = JSON.parse(readFileSync(root + 'waterfront/catalog/sources.json', 'utf8'))
const atlas = JSON.parse(readFileSync(process.env.ATLAS ?? 'public/atlas.json', 'utf8'))

/** One line of a CSV file with quoted cells. */
const cells = (line) => {
  const row = []
  let cell = '',
    quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') cell += line[i++]
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') {
      row.push(cell)
      cell = ''
    } else cell += ch
  }
  return [...row, cell]
}
const table = (file) => {
  const [head, ...rows] = readFileSync(dir + file, 'utf8').trim().split(/\r?\n/).map(cells)
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])))
}

/** A public https address with no credentials, signature, key or private storage host. */
function safe(url, at) {
  assert.match(url ?? '', /^https:\/\//, 'Not an https address at ' + at)
  const target = new URL(url)
  assert.ok(!target.username && !target.password, 'Credentials in an address at ' + at)
  assert.ok(!/\.r2\.(dev|cloudflarestorage\.com)$/i.test(target.hostname), 'Private storage host at ' + at)
  assert.ok(!/davis-islands-research|[?&](?:key|token|signature|x-amz-signature|AWSAccessKeyId)=/i.test(url), 'A key or signature in an address at ' + at)
  return url
}

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/** "1925-03-19" reads "19 March 1925", "2026-04" reads "April 2026", "1926-10/11" reads "October to November 1926". */
export function dateLabel(date) {
  const text = String(date).trim()
  const span = text.match(/^(\d{4})-(\d{2})\/(\d{2})$/)
  if (span) return `${months[span[2] - 1]} to ${months[span[3] - 1]} ${span[1]}`
  const [, y, m, d] = text.match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/) ?? []
  if (/^\d{4}-\d{4}$/.test(text)) return text.replace('-', ' to ')
  if (!y) return text.replace(/\s*\/\s*/g, ' to ').replace(/^(\d{4})-(\d{2})\b/, (_, yy, mm) => `${months[mm - 1]} ${yy}`)
  return [d && Number(d), m && months[m - 1], y].filter(Boolean).join(' ')
}

const licences = {
  public_domain: { name: 'Public domain', href: '' },
  cc_by_3_0: { name: 'CC BY 3.0', href: 'https://creativecommons.org/licenses/by/3.0/' },
  cc_by_sa_3_0: { name: 'CC BY-SA 3.0', href: 'https://creativecommons.org/licenses/by-sa/3.0/' },
  cc_by_sa_4_0: { name: 'CC BY-SA 4.0', href: 'https://creativecommons.org/licenses/by-sa/4.0/' },
}
// The library's record page for one Burgert Brothers item, and the picture the library serves for it.
const libraryRecord = /^https:\/\/digitalcollections\.hcplc\.org\/digital\/collection\/p15391coll1\/id\/(\d+)$/
export const libraryPreview = (item) => `https://digitalcollections.hcplc.org/iiif/2/p15391coll1:${item}/full/480,/0/default.jpg`
const pictureFile = /\.(jpe?g|png|webp)$/i

const rows = table('waterfront-media.csv')
assert.equal(rows.length, 27, 'Expected the 27 verified waterfront photographs')
const media = new Map(
  rows.map((r) => {
    const at = r.asset_id
    assert.match(at, /^ast-93\d\d$/, 'Bad asset id ' + at)
    // Only what research checked is published.
    assert.equal(r.http_status, '200', at + ' was not verified')
    assert.match(r.verified_on, /^\d{4}-\d{2}-\d{2}$/, at + ' has no verification date')
    const licence = licences[r.rights_status]
    assert.ok(licence, at + ' is not rights-cleared: ' + r.rights_status)
    assert.ok(r.creator.trim().length > 2 && r.repository.trim().length > 2, at + ' has no creator or repository')
    const href = safe(r.page_url, at)
    const record = r.image_url.match(libraryRecord)
    let image, preview
    if (record) {
      // The verified address is the library's record, not a picture: show the library's rendition of that item.
      assert.equal(r.image_url, r.page_url, at)
      image = libraryPreview(record[1])
      preview = 'derived'
    } else {
      assert.match(new URL(r.image_url).pathname, pictureFile, at + ' has no picture address')
      image = cut(safe(r.image_url, at), 1200)
      preview = 'verified'
    }
    const library = /^HCPLC/.test(r.repository)
    const credit = library
      ? `${r.creator}. Courtesy, Tampa-Hillsborough County Public Library System`
      : /Wikimedia/.test(r.repository)
        ? `${r.creator}, via Wikimedia Commons`
        : `${r.creator.replace(/^United States\. /, '')}. Courtesy, University of South Florida Libraries`
    return [
      at,
      {
        asset_id: at,
        group: r.landmark_group,
        title: r.title.replace(/\s*:\s*Tampa, Fla\.?$/i, '').trim(),
        year: Number(r.year),
        date: dateLabel(r.date_as_cataloged || r.year),
        sort: r.date_as_cataloged || r.year,
        credit,
        licence,
        href,
        image,
        preview,
        verified_on: r.verified_on,
      },
    ]
  }),
)
const photos = (ids, at) =>
  ids
    .map((id) => {
      const item = media.get(id)
      assert.ok(item, `${id} of ${at} is not a verified photograph`)
      const { group, ...rest } = item
      return rest
    })
    .sort((a, b) => a.sort.localeCompare(b.sort))

const cited = new Map(catalog.map((s) => [s.id, s]))
// A source the public can open. The project's own compiled files are named, not linked.
const sources = (ids) =>
  ids.map((id) => {
    const s = cited.get(id)
    assert.ok(s, 'No source ' + id)
    const own = /github\.com/.test(s.url)
    return { id, title: s.title.replace(/\s*\((?:data|public)\/[^)]*\)/, ''), publisher: s.publisher, url: own ? null : safe(s.url, id) }
  })
const milestones = (list) =>
  list.map((line) => {
    const [, date, text] = line.match(/^([\d\s/-]+?):\s*(.+)$/) ?? []
    assert.ok(date && text, 'Unreadable milestone: ' + line)
    return { date: dateLabel(date), year: Number(date.slice(0, 4)), text: text.replace(/->/g, ' to ').replace(/\s&\s/g, ' and ').replace(/\bD\.P\./, 'D. P.').replace(/^(\d{4})-(\d{4})/, '$1 to $2') }
  })

const L = research.landmarks
const m1 = (n) => n.toFixed(1)
const count = (n) => n.toLocaleString('en-US')
const built = (b, label) => ({ id: b.scene_id, way: b.osm_way, label, median: b.height_median_m, eave: b.height_eave_m, top: b.height_top_m, roof: b.roof_type })
const ringOf = (list, id) => {
  const found = list.find((f) => f.id === id)
  assert.ok(found, 'The atlas has no feature ' + id)
  return found.p
}

// --- Tampa General Hospital ----------------------------------------------------------------
const tgh = L.tampa_general_hospital
const campus = table('tgh-campus-massing.csv')
const [main, south, ...others] = tgh.key_buildings
assert.equal(main.scene_id, 'city-392785')
assert.equal(south.scene_id, 'city-322748')
const garages = campus.filter((r) => /Parking Garage/.test(r.building_label))
assert.equal(garages.length, 3, 'Expected three parking garages')
const subs = campus.filter((r) => r.modeling_tier === 'sub_footprint_of_city_392785')
assert.deepEqual(subs.map((r) => Number(r.osm_way)).sort(), [...tgh.osm_sub_ways_inside_city_392785].sort())
/**
 * The level each mapped wing is drawn at. The survey gives one summary for the whole complex: its
 * lowest eave, its largest roof level (the deck), its median return and its highest return. No
 * per-wing height is measured yet (research task A9301), so each wing takes one of those measured
 * figures, by the role research gives it: the core carries the towers, the two large western and
 * northern wings stand at the median, the three small wings at the deck. Research gives 35 m as
 * the foot of the tower range; the crown of the core reaches the measured peak.
 */
const towerFoot = 35
const levelOf = (label) =>
  /Central Core/.test(label)
    ? { level: towerFoot, crown: main.height_top_m, basis: 'tower range in the research notes, 35 m to the measured peak' }
    : /West\/Bayshore|North Wing/.test(label)
      ? { level: main.height_median_m, crown: null, basis: 'the median roof return of the whole complex' }
      : { level: main.roof_deck_m, crown: null, basis: 'the largest roof level of the whole complex' }
const wings = subs
  .map((r) => {
    const name = r.building_label.match(/TGH Main Complex (.+?)(?: Footprint)? \(OSM/)?.[1]
    assert.ok(name, 'Unreadable wing label: ' + r.building_label)
    const step = levelOf(r.building_label)
    assert.ok(step.level >= main.height_eave_m && (step.crown ?? step.level) <= main.height_top_m, name + ' leaves the measured range')
    return { way: Number(r.osm_way), name, area: Number(r.area_m2), ...step, ring: ringOf(atlas.buildings, Number(r.osm_way)) }
  })
  .sort((a, b) => b.area - a.area)
const tower = tgh.taneja_tower
const pads = tgh.rooftop_helipads
const fence = tgh.flood_protection

// --- Marjorie Park Marina -------------------------------------------------------------------
const marjorie = L.marjorie_park_marina
const dock = marjorie.dockmaster_building

// --- Davis Island Yacht Club ----------------------------------------------------------------
const club = L.davis_island_yacht_club
const [clubhouse, dockhouse] = club.buildings

// --- Peter O. Knight Airport and the Seaplane Basin -------------------------------------------
const field = L.peter_o_knight_airport_and_seaplane_basin
const basin = field.seaplane_basin
const runways = field.runways.map((r) => {
  const [low, high] = r.designator.split('/')
  const displaced = [r.displaced_threshold_ft['rwy_' + low], r.displaced_threshold_ft['rwy_' + high]]
  assert.ok(displaced.every(Number.isFinite), 'No displaced thresholds for ' + r.designator)
  return {
    way: r.osm_area_id,
    designator: r.designator,
    former: r.former_designator_pre_2011,
    ends: [low, high],
    length_ft: r.length_ft,
    width_ft: r.width_ft,
    length_m: r.length_m,
    width_m: r.width_m,
    surface: r.surface,
    magnetic: r.headings_magnetic,
    displaced_ft: displaced,
  }
})
const hangars = field.hangars_and_fbo
assert.equal(hangars.length, 11, 'Expected the 11 measured hangars')
const low = Math.min(...hangars.map((h) => h.height_median_m)),
  high = Math.max(...hangars.map((h) => h.height_median_m))

const F = L.framing_waterfront_landmarks
const tennis = F.sandra_freedman_tennis_complex,
  garden = F.davis_islands_garden_club,
  swim = F.roy_jenkins_pool,
  wall = F.davis_islands_seawall
const courts = atlas.areas.filter((a) => a.kind === 'pitch' && a.id >= 842385384 && a.id <= 842385391).map((a) => a.id)
assert.equal(courts.length, 8, 'Expected the 8 mapped tennis courts')

const landmarks = [
  {
    id: 'tgh',
    name: 'Tampa General Hospital',
    short: 'Tampa General',
    kind: 'Hospital campus',
    address: tgh.address,
    point: tgh.centroid,
    refs: [tgh.place_ref],
    summary:
      'The island’s north point has been a hospital since 1927, when the 186-bed Tampa Municipal Hospital opened on land D. P. Davis deeded to the City. It was renamed Tampa General in 1956 and has been rebuilt in stages ever since.',
    facts: [
      ['Main complex', `${count(Math.round(main.area_m2))} m² under one City outline, with six mapped wings`],
      ['Roof heights', `${m1(main.height_eave_m)} m at the lowest eave, ${m1(main.height_median_m)} m at the median, ${m1(main.height_top_m)} m at the peak (2025 lidar)`],
      ['South tower', `${m1(south.height_median_m)} m, rising to ${m1(south.height_top_m)} m`],
      ['Parking garages', `Three, ${m1(Math.min(...garages.map((g) => Number(g.lidar_median_m))))} to ${m1(Math.max(...garages.map((g) => Number(g.lidar_median_m))))} m`],
      ['Helipads', `${pads.count === 2 ? 'Two' : pads.count} on the ${pads.location.replace(/ roof$/, '')} roof, added ${pads.added_year}`],
      ['Flood barrier', `About ${count(fence.approx_length_ft)} ft of AquaFence, deployed for Hurricanes Helene and Milton in 2024`],
      [
        'Taneja Tower',
        `${tower.stories} storeys (${tower.floors_breakdown}), ${count(tower.area_sqft)} sq ft, ${tower.beds} beds, ${tower.operating_suites} operating suites. Broke ground ${dateLabel(tower.groundbreaking)}, topped out ${dateLabel(tower.topped_out)}, opening planned for ${tower.opening_target}.`,
      ],
    ],
    milestones: milestones(tgh.milestones),
    cautions: [
      `Close to, each wing stands at the height and in the shape the lidar of January 2025 gives it, between ${m1(main.height_eave_m)} and ${m1(main.height_top_m)} m. Its windows follow the lidar and three photographs where those show them. The rest are estimated.`,
      'The mapped wings, the City outline and the lidar do not agree at the edges, by a few meters. The walls are drawn where the lidar has them.',
      'The Taneja Tower topped out after the 2025 survey flew, and no finished height is published. It is drawn with its thirteen floors on the columns the survey found, at an estimated height, as a frame still being closed in.',
      'Research records two helipads on the Bayshore Pavilion roof but not where on it. Their place, their markings, the windows and the rooftop plant are scene dressing.',
    ],
    media: photos(tgh.media_asset_refs, 'tgh'),
    sources: sources(['src-9301', 'src-9302', 'src-9303', 'src-9304', 'src-9313']),
    also: [],
    scene: {
      buildings: [
        built(main, 'Main inpatient complex'),
        built(south, 'South tower'),
        ...garages.map((g) => ({ id: g.scene_id, way: Number(g.osm_way), label: g.building_label, median: Number(g.lidar_median_m), eave: Number(g.lidar_eave_m), top: Number(g.lidar_top_m), roof: g.roof_type, garage: true })),
        ...others.filter((b) => !garages.some((g) => g.scene_id === b.scene_id)).map((b) => built(b, campus.find((r) => r.scene_id === b.scene_id)?.building_label ?? 'Campus building')),
      ],
      wings,
      helipads: pads.count,
    },
  },
  {
    id: 'marjorie-park',
    name: 'Marjorie Park Marina',
    short: 'Marjorie Park Marina',
    kind: 'City marina',
    address: marjorie.address,
    point: marjorie.centroid,
    refs: [marjorie.place_ref],
    summary:
      'The yacht basin dredged beside Marjorie Park in 1926 is still the City’s marina. Boats were moored at the Municipal Yacht Basin docks by October 1927, and two piers still reach into the same basin.',
    facts: [
      ['Operator', marjorie.operator.replace(/\s*\(org-\d+\)/, '')],
      ['Slips', `${marjorie.slips.monthly_permanent} monthly slips, plus transient berths`],
      ['Services', 'Fuel dock (off-road diesel and mid-grade recreational gas) and a pumpout station'],
      ['Dock Master building', `Built 2005 at 97 Columbia Dr. Hip roof, ${m1(dock.height_median_m)} m at the median and ${m1(dock.height_top_m)} m at the ridge (2025 lidar). Restrooms, laundry, showers, weather station and ship store.`],
      ['Piers', `Two mapped pier spines (OpenStreetMap ways ${marjorie.osm_pier_line_ids.join(' and ')})`],
    ],
    milestones: milestones(marjorie.milestones),
    cautions: [
      'The two pier spines are mapped. The finger docks, pilings, fuel dock and every boat are scene dressing: they show the kind of harbour this is, not a count of berths or a record of any vessel.',
    ],
    media: photos(marjorie.media_asset_refs, 'marjorie-park'),
    sources: sources(['src-9305', 'src-9313', 'src-9314', 'src-9315']),
    also: ['seawall', 'pool', 'tennis', 'garden-club'],
    scene: { buildings: [built(dock, 'Dock Master building')], piers: marjorie.osm_pier_line_ids },
  },
  {
    id: 'yacht-club',
    name: 'Davis Island Yacht Club',
    short: 'Yacht Club',
    kind: 'Private sailing club',
    address: club.address,
    point: club.centroid,
    refs: [club.place_ref],
    summary: `Founded in ${club.founded_year} as the Tampa Sailing Squadron and renamed in 1941, the club holds the island’s south tip. Its grounds form the breakwater of a harbour that opens onto the Seaplane Basin.`,
    facts: [
      ['Founded', `${club.founded_year}, as the Tampa Sailing Squadron. Renamed Davis Island Yacht Club in 1941.`],
      ['Clubhouse', `Built 2004. Hip roof, ${m1(clubhouse.height_median_m)} m at the median and ${m1(clubhouse.height_top_m)} m at the ridge (2025 lidar)`],
      ['Dockhouse', `${m1(dockhouse.height_median_m)} m`],
      ['Hoists', `Three: ${club.slips_and_hoists.hoists.join(', ')}`],
      ['Also on the grounds', 'Small-boat boathouse, marine railway and swimming pool'],
      ['Slips', `About ${club.slips_and_hoists.wet_slips_estimate} wet and ${club.slips_and_hoists.dry_storage_estimate} dry, by a secondary local history. The club publishes no count.`],
      ['Published position', club.published_coordinates.replace(/(\d) ([NW])/g, '$1′ $2')],
    ],
    milestones: [
      { date: String(club.founded_year), year: club.founded_year, text: 'Founded as the Tampa Sailing Squadron' },
      { date: '1941', year: 1941, text: 'Renamed Davis Island Yacht Club' },
      { date: '2004', year: 2004, text: 'Present clubhouse built' },
    ],
    cautions: [
      'The four piers are mapped. Finger slips, pilings, hoists, the dry-sail yard and every boat are scene dressing: the fleet is drawn sail-heavy because the club is, not from a count.',
      'The slip numbers come from one secondary source and are not confirmed by the club.',
    ],
    media: photos(club.media_asset_refs, 'yacht-club'),
    sources: sources(['src-9306', 'src-9307', 'src-9313', 'src-9314']),
    also: [],
    scene: { buildings: [built(clubhouse, 'Clubhouse'), built(dockhouse, 'Dockhouse')], piers: club.osm_pier_area_ids },
  },
  {
    id: 'seaplane-basin',
    name: 'Seaplane Basin & Dog Beach',
    short: 'Seaplane Basin',
    kind: 'Basin, boat ramp and beach',
    address: '846 Severn Ave (boat ramp) · 1002 Severn St (dog beach)',
    point: basin.centroid,
    refs: field.place_refs.filter((r) => r !== 'plc-1201'),
    summary:
      'The basin was dredged with the airport in the 1930s for flying boats and is still marked on charts as a seaplane basin. Today it is the island’s public boat ramp, a mooring field, and the shore of the dog beach.',
    facts: [
      ['Boat ramp', basin.boat_ramp.replace(/^[^:]+:\s*/, '').replace(/^1 ramp, 2 lanes/, 'One ramp with two lanes')],
      ['Dog beach', '1002 Severn St: Davis Islands Dog Park and Dog Beach, beside Davis Islands Beach'],
      ['Piers', `Two small mapped piers (OpenStreetMap ways ${basin.osm_east_pier_area_ids.join(' and ')})`],
      ['Permanent slips', 'None. Boats lie at moorings or come by trailer.'],
    ],
    milestones: milestones(field.milestones.filter((line) => /seaplane basin/i.test(line))),
    cautions: [
      'Research places the ramp on the west shore. The map places both courtesy piers and the ramp’s drive off Severn Avenue on the east shore, so the ramp is drawn there. The two accounts are both kept.',
      'The sand is drawn along the shore by the dog beach’s address. Its extent is not surveyed. Boats, trailers and kayaks are scene dressing.',
    ],
    media: photos(field.media_asset_refs.filter((id) => media.get(id)?.title.match(/^Seaplane basin/i)), 'seaplane-basin'),
    sources: sources(['src-9310', 'src-9306', 'src-9314']),
    also: [],
    scene: { buildings: [], piers: basin.osm_east_pier_area_ids },
  },
  {
    id: 'airport',
    name: 'Peter O. Knight Airport',
    short: 'Knight Airport',
    kind: `Airport · ${field.icao}`,
    address: '825 Severn Ave, Tampa, FL 33606',
    point: field.airport_reference_point,
    refs: ['plc-1201'],
    place: 'P003',
    summary: `A WPA airfield of the 1930s, once Tampa’s airline terminal and now a general aviation field of ${field.acreage} acres. Its 1938 limestone administration building served Eastern and National Airlines until 1946.`,
    facts: [
      ...runways.map((r) => [
        `Runway ${r.designator}`,
        `${count(r.length_ft)} × ${r.width_ft} ft (${count(r.length_m)} × ${r.width_m} m), ${r.surface}. Displaced thresholds ${r.displaced_ft[0]} ft (${r.ends[0]}) and ${r.displaced_ft[1]} ft (${r.ends[1]}). Numbered ${r.former} until 2011.`,
      ]),
      ['Elevation', `${field.elevation_ft_msl} ft (${field.elevation_m_msl} m) above sea level`],
      ['Hangars', `${hangars.length} measured hangar and operator buildings, ${m1(low)} to ${m1(high)} m (2025 lidar)`],
      ['Operator', 'Hillsborough County Aviation Authority. Open to the public, no control tower.'],
      ['The 1938 terminal', 'Abandoned by 1962 and demolished in 1965. Its seven WPA murals were saved, restored and moved to Tampa International Airport.'],
    ],
    milestones: milestones(field.milestones),
    cautions: [
      'Runway lengths, widths and displaced thresholds are the published figures. Older tables give 3,580 and 2,688 ft and an 8 ft elevation: the current figures are preferred and the older ones kept on file.',
      'The painted markings follow the standard pattern at those distances. They are not traced from a survey of the paint. Hangar cladding and doors are scene dressing.',
    ],
    media: photos(field.media_asset_refs.filter((id) => !media.get(id)?.title.match(/^Seaplane basin/i)), 'airport'),
    sources: sources(['src-9308', 'src-9309', 'src-9312', 'src-9313', 'src-9315']),
    also: [],
    scene: { buildings: hangars.map((h) => built(h, 'Hangar')), runways },
  },
]

const framing = [
  {
    id: 'seawall',
    name: 'Davis Islands seawall',
    address: 'Island perimeter',
    summary: 'Construction of the concrete perimeter seawall began by March 1925 and was largely complete along the north and west shores by 1928. It doubled as a promenade, and as the grandstand for speedboat races on the bay.',
    media: photos(wall.media_asset_refs, 'seawall'),
    scene: {},
  },
  {
    id: 'pool',
    name: 'Roy Jenkins Pool',
    address: '154 Columbia Dr',
    place: 'P001',
    summary: 'The 1929 Davis Islands Swimming Pool. Both basins are mapped.',
    media: photos(swim.media_asset_refs, 'pool'),
    scene: { areas: swim.osm_pool_area_ids },
  },
  {
    id: 'tennis',
    name: 'Sandra W. Freedman Tennis Complex',
    address: tennis.address,
    summary: `A staffed City facility with ${tennis.courts.replace(' + ', ' and a ')}. The hip-roofed clubhouse stands ${m1(tennis.clubhouse.height_median_m)} m at the median (2025 lidar).`,
    media: photos(tennis.media_asset_refs, 'tennis'),
    scene: { buildings: [built(tennis.clubhouse, 'Clubhouse')], areas: courts },
  },
  {
    id: 'garden-club',
    name: 'Davis Islands Garden Club',
    address: garden.address,
    summary: `Founded in 1936 and rechartered in 1946. The flat-roofed clubhouse of 1957 stands ${m1(garden.clubhouse.height_median_m)} m high on the Seddon Channel (2025 lidar).`,
    media: photos(garden.media_asset_refs, 'garden-club'),
    scene: { buildings: [built(garden.clubhouse, 'Clubhouse')] },
  },
]
// The pool's address is the site's own place record, not this batch's: checked where the site loads it.

// Every verified photograph is used exactly once.
const used = [...landmarks, ...framing].flatMap((l) => l.media.map((p) => p.asset_id))
assert.equal(used.length, 27, 'A photograph is missing or repeated')
assert.equal(new Set(used).size, 27)
for (const l of landmarks) for (const id of l.also) assert.ok(framing.some((f) => f.id === id), id + ' is not a framing landmark')
assert.equal(landmarks.length, 5)

const record = { asOf: research.generated_on, batch: research.batch, landmarks, framing }
// Nothing private, no key and no stored picture may leave research/.
const serial = JSON.stringify(record)
assert.ok(!/"(notes|verification|lidar_points|parcel_id)"/.test(serial), 'A research working field reached the landmark record')
assert.ok(!/AIza[\w-]{20,}|[?&]key=/.test(serial), 'An API key reached the landmark record')
assert.ok(!/\.r2\.dev|cloudflarestorage|private bucket/i.test(serial), 'A private storage host reached the landmark record')

if (process.argv[1]?.endsWith('compile-landmarks.mjs')) {
  writeFileSync(out, serial + '\n')
  const shown = landmarks.flatMap((l) => l.media).length
  console.log(`Landmarks compiled · ${landmarks.length} landmarks · ${framing.length} framing places · ${used.length} photographs (${shown} on landmark cards) · ${wings.length} hospital wings`)
}
export default record
