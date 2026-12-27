// Sports grounds of the island, today: tennis courts, ball fields, the basketball court and the
// hospital playground. Places come from the surveyed court pads, the nets and fences already in
// barriers-2026.json, and the OpenStreetMap pitches. Markings and equipment are the ordinary
// make of each game, marked estimated where no survey measured them.
//
//   node scripts/scene/fields.mjs
import { readFileSync, writeFileSync } from 'node:fs'

const origin = [-82.458, 27.922]
const metres = ([lon, lat]) => [(lon - origin[0]) * 98432.57, (origin[1] - lat) * 110818.18]
const geo = ([x, z]) => [+(origin[0] + x / 98432.57).toFixed(7), +(origin[1] - z / 110818.18).toFixed(7)]
const mid = (ring) => {
  const p = ring.map(metres)
  return [p.reduce((n, q) => n + q[0], 0) / p.length, p.reduce((n, q) => n + q[1], 0) / p.length]
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k]
const unit = (a, b) => {
  const d = dist(a, b) || 1
  return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]
}
const left = (u) => [-u[1], u[0]]

const grounds = JSON.parse(readFileSync('data/scene/grounds-2026.json', 'utf8'))
const fences = JSON.parse(readFileSync('data/scene/barriers-2026.json', 'utf8'))
const features = JSON.parse(readFileSync('data/scene/features-2026.json', 'utf8'))

const tennisPads = grounds.paving.filter((p) => p.use === 'court' && p.id !== 'pav-4816--8239')
const nets = fences.barriers.filter((b) => b.kind === 'net' && (b.note ?? '').includes('tennis'))
const backs = fences.barriers.filter((b) => b.kind === 'backstop')
const pitches = features.features.filter((f) => f.kind === 'pitch' || f.kind === 'playground')

const courts = tennisPads.map((pad, i) => {
  const ring = pad.ring.map(metres)
  const c = mid(pad.ring)
  const net = nets
    .map((n) => ({ n, at: mid(n.line) }))
    .sort((a, b) => dist(a.at, c) - dist(b.at, c))[0]
  let long = [1, 0],
    wide = 0,
    tall = 0
  for (let k = 0; k < ring.length; k++) {
    const a = ring[k],
      b = ring[(k + 1) % ring.length]
    const len = dist(a, b)
    if (len > tall) {
      tall = len
      long = unit(a, b)
    }
  }
  for (let k = 0; k < ring.length; k++) {
    const a = ring[k],
      b = ring[(k + 1) % ring.length]
    const len = dist(a, b)
    if (len < tall - 0.4) wide = Math.max(wide, len)
  }
  const across = left(long)
  const runoff = [
    add(add(c, long, -(tall / 2 + 3.2)), across, wide / 2 + 2.4),
    add(add(c, long, tall / 2 + 3.2), across, wide / 2 + 2.4),
    add(add(c, long, tall / 2 + 3.2), across, -(wide / 2 + 2.4)),
    add(add(c, long, -(tall / 2 + 3.2)), across, -(wide / 2 + 2.4)),
  ]
  return {
    id: `court-tennis-${i + 1}`,
    kind: 'tennis',
    ring: pad.ring,
    runoff: runoff.map(geo),
    net: net ? net.n.line : [geo(add(c, across, -5.5)), geo(add(c, across, 5.5))],
    clay: '#8f9480',
    surround: '#9a9d88',
    source: 'osm',
    date: '2026-12',
    confidence: 'estimated',
    note: 'Clay pad from the mapped court; runoff, lines and furniture are the ordinary make of a clay court.',
  }
})

const plates = backs.map((b) => mid(b.line))
const baseballPitches = pitches.filter((f) => f.kind === 'pitch' && f.tags?.sport === 'baseball')
const taken = new Set()
const homeOf = new Map()
for (const plate of plates) {
  const best = baseballPitches
    .map((pitch) => ({ pitch, d: dist(plate, mid(pitch.at)) }))
    .filter(({ pitch }) => !homeOf.has(pitch.id))
    .sort((a, b) => a.d - b.d)[0]
  if (best && best.d < 55) {
    homeOf.set(best.pitch.id, plate)
    taken.add(plate)
  }
}
const diamonds = baseballPitches
  .map((pitch, i) => {
    const ring = pitch.at.map(metres)
    const plate = homeOf.get(pitch.id) ?? ring.slice().sort((a, b) => a[0] - b[0])[0]
    const far = ring.reduce((best, p) => (dist(p, plate) > dist(best, plate) ? p : best), ring[0])
    const out = unit(plate, far)
    const side = left(out)
    const reach = dist(plate, far)
    const baseball = reach > 62
    const base = baseball ? 27.43 : 18.29
    const mound = baseball ? 18.44 : 14.02
    const dirt = baseball ? 28.96 : 19.8
    const home = plate
    const first = add(add(home, out, base * Math.SQRT1_2), side, base * Math.SQRT1_2)
    const third = add(add(home, out, base * Math.SQRT1_2), side, -base * Math.SQRT1_2)
    const second = add(home, out, base * Math.SQRT2)
    const moundAt = add(home, out, mound)
    const arc = []
    for (let k = 0; k <= 28; k++) {
      const a = -Math.PI * 0.78 + (k / 28) * Math.PI * 1.56
      arc.push(add(add(moundAt, out, Math.cos(a) * dirt), side, Math.sin(a) * dirt))
    }
    const mouth = [add(home, side, 8.5), add(home, side, -8.5)]
    const clay = [...mouth, ...arc]
    return {
      id: `field-${pitch.id.replace('/', '-')}`,
      kind: baseball ? 'baseball' : 'softball',
      ring: pitch.at,
      clay: clay.map(geo),
      home: geo(home),
      first: geo(first),
      second: geo(second),
      third: geo(third),
      mound: geo(moundAt),
      foul: [geo(add(home, add(out, side), 55)), geo(add(home, add(out, side, -1), 55))],
      dirt: '#c4845a',
      grass: '#7d9a58',
      source: 'osm',
      date: '2026-12',
      confidence: 'interpreted',
      note: 'Home plate set at the surveyed backstop; bases, mound and clay arc follow the ordinary diamond.',
      order: i,
    }
  })

const hoops = pitches
  .filter((f) => f.kind === 'pitch' && f.tags?.sport === 'basketball')
  .map((pitch) => {
    const ring = pitch.at.map(metres)
    const c = mid(pitch.at)
    let long = unit(ring[0], ring[1])
    let best = dist(ring[0], ring[1])
    for (let i = 1; i < ring.length - 1; i++) {
      const len = dist(ring[i], ring[i + 1])
      if (len > best) {
        best = len
        long = unit(ring[i], ring[i + 1])
      }
    }
    return {
      id: 'court-basketball',
      kind: 'basketball',
      ring: pitch.at,
      hoopA: geo(add(c, long, best / 2 - 1.6)),
      hoopB: geo(add(c, long, -(best / 2 - 1.6))),
      surface: '#b7b3a6',
      source: 'osm',
      date: '2026-12',
      confidence: 'estimated',
    }
  })

const plays = pitches
  .filter((f) => f.kind === 'playground')
  .map((play) => ({
    id: 'playground-hospital',
    kind: 'playground',
    ring: play.at,
    source: 'osm',
    date: '2026-12',
    confidence: 'estimated',
  }))

const poles = [
  [227.45, -1331.9, 4],
  [234.3, -1318.25, 4],
  [259.1, -1265.9, 4],
  [265.85, -1252.3, 4],
  [258.5, -1225.1, 4],
  [265.2, -1211.1, 4],
  [275.0, -1233.0, 4],
  [281.6, -1219.0, 4],
  [228.15, -1372.75, 2],
  [234.7, -1358.9, 2],
  [244.0, -1339.9, 2],
  [250.7, -1326.4, 2],
  [275.55, -1274.0, 2],
  [282.2, -1260.1, 2],
  [291.4, -1240.9, 2],
  [298.0, -1227.0, 2],
  [218.3, -1351.6, 2],
  [211.9, -1365.4, 2],
  [217.7, -1310.1, 2],
  [211.0, -1323.9, 2],
  [249.4, -1244.2, 2],
  [242.7, -1258.1, 2],
  [249.1, -1203.5, 2],
  [242.6, -1217.4, 2],
].map(([x, z, lamps], i) => ({
  id: `light-tennis-${i + 1}`,
  kind: 'light',
  at: geo([x, z]),
  height: 7.25,
  lamps,
  source: 'usgs-lidar-2025',
  date: '2025-01',
  confidence: 'measured',
}))

const benches = courts.flatMap((court, i) => {
  const c = mid(court.ring)
  const ring = court.ring.map(metres)
  const along = unit(ring[0], ring[1])
  const side = left(along)
  return [-1, 1].map((s, k) => ({
    id: `bench-tennis-${i + 1}-${k + 1}`,
    kind: 'bench',
    at: geo(add(c, side, s * 8.4)),
    turn: Math.atan2(along[0], along[1]),
    source: 'default',
    date: '2026-12',
    confidence: 'estimated',
  }))
})

const wall = {
  id: 'wall-practice',
  kind: 'practice-wall',
  line: [geo([288.75, -1205.0]), geo([293.0, -1195.5])],
  height: 3.65,
  source: 'usgs-lidar-2025',
  date: '2025-01',
  confidence: 'measured',
}

const dugouts = diamonds.flatMap((field) => {
  const home = metres(field.home)
  const first = metres(field.first)
  const third = metres(field.third)
  return [
    { id: `${field.id}-dugout-1`, kind: 'dugout', at: geo(add(first, unit(home, first), 6)), turn: Math.atan2(first[0] - home[0], first[1] - home[1]), source: 'default', date: '2026-12', confidence: 'estimated' },
    { id: `${field.id}-dugout-3`, kind: 'dugout', at: geo(add(third, unit(home, third), 6)), turn: Math.atan2(third[0] - home[0], third[1] - home[1]), source: 'default', date: '2026-12', confidence: 'estimated' },
  ]
})

const stands = diamonds
  .filter((f) => f.kind === 'baseball')
  .map((field) => ({
    id: `${field.id}-bleachers`,
    kind: 'bleachers',
    at: geo(add(metres(field.home), unit(metres(field.first), metres(field.third)), -11)),
    source: 'default',
    date: '2026-12',
    confidence: 'estimated',
  }))

const boards = diamonds
  .filter((f) => f.kind === 'baseball')
  .map((field) => ({
    id: `${field.id}-scoreboard`,
    kind: 'scoreboard',
    at: geo(add(metres(field.second), unit(metres(field.home), metres(field.second)), 18)),
    source: 'default',
    date: '2026-12',
    confidence: 'estimated',
  }))

const fieldLights = diamonds.flatMap((field) => {
  const home = metres(field.home)
  const out = unit(home, metres(field.second))
  const side = left(out)
  return [-1, 1].flatMap((s) =>
    [0.35, 0.85].map((k, i) => ({
      id: `${field.id}-light-${s}-${i}`,
      kind: 'light',
      at: geo(add(add(home, out, 22 * k + 8), side, s * 28)),
      height: 18,
      lamps: 4,
      source: 'default',
      date: '2026-12',
      confidence: 'estimated',
    })),
  )
})

const out = {
  period: 'present',
  built: '2026-12-24',
  note: 'Sports grounds drawn today only. Court pads, nets, backstops and light poles of the tennis complex were measured; markings and most furniture are the ordinary make of each game.',
  sources: {
    osm: { title: 'OpenStreetMap', url: 'https://www.openstreetmap.org/', date: '2026-12', rights: 'ODbL 1.0' },
    'usgs-lidar-2025': { title: 'USGS lidar 2025', date: '2025-01', rights: 'Public domain' },
    default: { title: 'Believable default where nothing is known', rights: 'None' },
  },
  counts: { courts: courts.length, diamonds: diamonds.length, hoops: hoops.length, playgrounds: plays.length },
  courts,
  diamonds,
  basketball: hoops,
  playgrounds: plays,
  furniture: [...poles, ...benches, wall, ...dugouts, ...stands, ...boards, ...fieldLights],
}

writeFileSync('data/scene/fields-2026.json', JSON.stringify(out, null, 2) + '\n')
console.log(`Fields · ${courts.length} tennis courts · ${diamonds.length} diamonds · ${hoops.length} basketball · ${plays.length} playground · ${out.furniture.length} pieces of furniture`)
