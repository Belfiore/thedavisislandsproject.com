// The clock of the storm replay and everything read off it: the bay's level at the East Bay
// gauge, the storm's place and wind field from the best track, the county outage reports, the
// sun over Tampa, and the count of demolition permits afterwards. No drawing happens here.
//
// What is measured, recorded or modelled (research/datasets/storms/ANIMATION_SPEC.md):
//   level     measured   NOAA CO-OPS 8726674, hourly, with the 6-minute peak and low added
//   reached   modelled   the 4 m flood raster and the parcel ground heights, from the 2025 lidar
//   track     estimate   NHC best track, interpolated between its fixes
//   wind      modelled   read from the best track's 34, 50 and 64 kt radii toward the island
//   outage    recorded   Hillsborough County reports to the Florida PSC; there is no island record
//   permits   recorded   by issue date, which is not the day a house came down
// Cloud and rain are drawn from the storm's distance and wind radii. They are not radar.
import { record, peak, shareAt, feet, percent, type Layer } from '@/content/storms'
import {
  theatre,
  type StormKey,
  type Fix,
  type Quadrants,
  type OutageReport,
} from '@/content/storm-theatre'

export type { StormKey }
export const HOUR = 3600000
export const DAY = 86400000
/** The point distances are measured to, as the storms compiler has it. */
export const island = { lon: -82.455, lat: 27.918 }
const rad = Math.PI / 180
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const smooth = (from: number, to: number, v: number) => {
  const t = clamp((v - from) / (to - from))
  return t * t * (3 - 2 * t)
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

// ── The bay ──────────────────────────────────────────────────────────────────
type Knot = { t: number; v: number }
const knots: Record<StormKey, Knot[]> = { helene: [], milton: [] }
for (const storm of ['helene', 'milton'] as const) {
  const { times, series } = record.hourly[storm]
  const list = times.map((time, i) => ({
    t: Date.parse(time),
    v: series[record.islandGauge].level[i],
  }))
  // The hourly readings miss the top and the bottom by minutes. The 6-minute extremes are added.
  const extreme = peak(storm)!
  list.push(
    { t: Date.parse(extreme.maxTime), v: extreme.max },
    { t: Date.parse(extreme.minTime), v: extreme.min },
  )
  knots[storm] = list.sort((a, b) => a.t - b.t)
}
/** The water level at East Bay in feet above NAVD88, between the readings either side of a time. */
export function levelAt(storm: StormKey, time: number) {
  const list = knots[storm]
  if (time <= list[0].t) return list[0].v
  for (let i = 1; i < list.length; i++)
    if (time <= list[i].t)
      return lerp(list[i - 1].v, list[i].v, (time - list[i - 1].t) / (list[i].t - list[i - 1].t))
  return list[list.length - 1].v
}
/** The highest the gauge has stood since the replay began. Water that has been in stays in the record. */
export function highestSoFar(storm: StormKey, time: number) {
  const from = windowOf(storm)[0]
  let top = Math.max(levelAt(storm, from), levelAt(storm, time))
  for (const k of knots[storm]) if (k.t > from && k.t <= time) top = Math.max(top, k.v)
  return top
}

// ── The storm ────────────────────────────────────────────────────────────────
// The record's times, read once: snapshot() runs every frame, and reading the same ISO strings
// again each time cost more than the rest of it.
const windows = {
  helene: theatre.windows.helene.map((t) => Date.parse(t)) as [number, number],
  milton: theatre.windows.milton.map((t) => Date.parse(t)) as [number, number],
}
const fixTimes = {
  helene: theatre.tracks.helene.map((f) => Date.parse(f.time)),
  milton: theatre.tracks.milton.map((f) => Date.parse(f.time)),
}
const reportTimes = {
  helene: theatre.outages.helene.reports.map((r) => Date.parse(r.time)),
  milton: theatre.outages.milton.reports.map((r) => Date.parse(r.time)),
}
export const windowOf = (storm: StormKey): [number, number] => windows[storm]
/** Nautical miles between two points, on a sphere. */
export function nauticalMiles(a: { lon: number; lat: number }, b: { lon: number; lat: number }) {
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2
  return (2 * Math.asin(Math.sqrt(h)) * 180 * 60) / Math.PI
}
/** The compass bearing from one point to another, in degrees. */
export function bearing(from: { lon: number; lat: number }, to: { lon: number; lat: number }) {
  const y = Math.sin((to.lon - from.lon) * rad) * Math.cos(to.lat * rad)
  const x =
    Math.cos(from.lat * rad) * Math.sin(to.lat * rad) -
    Math.sin(from.lat * rad) * Math.cos(to.lat * rad) * Math.cos((to.lon - from.lon) * rad)
  return (Math.atan2(y, x) / rad + 360) % 360
}
/** A radius given by quadrant, read along a bearing from the storm's centre. */
export function towards(radii: Quadrants, degrees: number) {
  // Quadrants are centred on 45, 135, 225 and 315 degrees; between two centres the radius is blended.
  const at = (((degrees - 45) % 360) + 360) % 360
  const i = Math.floor(at / 90)
  const t = at / 90 - i
  const ease = t * t * (3 - 2 * t)
  return lerp(radii[i % 4], radii[(i + 1) % 4], ease)
}
export type Storm = {
  lon: number
  lat: number
  /** Highest sustained wind anywhere in the storm, knots. */
  wind: number
  /** Nautical miles from the island to the centre, and the compass bearing to it. */
  nm: number
  bearing: number
  status: string
  /** The 34, 50 and 64 kt radii toward the island, and the radius of maximum wind, in nautical miles. */
  r34: number
  r50: number
  r64: number
  rmw: number
}
/** The storm between its two best-track fixes around a time. */
export function stormAt(storm: StormKey, time: number): Storm {
  const fixes = theatre.tracks[storm]
  const times = fixTimes[storm]
  let i = 1
  while (i < fixes.length - 1 && times[i] < time) i++
  const [a, b] = [fixes[i - 1], fixes[i]]
  const t = clamp((time - times[i - 1]) / (times[i] - times[i - 1]))
  const at = { lon: lerp(a.lon, b.lon, t), lat: lerp(a.lat, b.lat, t) }
  const toIsland = bearing(at, island)
  const radius = (key: 'r34' | 'r50' | 'r64') =>
    lerp(towards(a[key], toIsland), towards(b[key], toIsland), t)
  return {
    ...at,
    wind: lerp(a.wind, b.wind, t),
    nm: nauticalMiles(at, island),
    bearing: bearing(island, at),
    status: (t < 0.5 ? a : b).status,
    r34: radius('r34'),
    r50: radius('r50'),
    r64: radius('r64'),
    rmw: lerp(a.rmw ?? 25, b.rmw ?? 25, t),
  }
}
/** Which wind radius the island lies inside: 64, 50, 34 or 0 knots. */
export function band(s: Storm): 0 | 34 | 50 | 64 {
  if (s.r64 > 0 && s.nm <= s.r64) return 64
  if (s.r50 > 0 && s.nm <= s.r50) return 50
  if (s.r34 > 0 && s.nm <= s.r34) return 34
  return 0
}
/**
 * A sustained wind for the island in knots, read off the best track: the storm's peak at its
 * radius of maximum wind, then 64, 50 and 34 kt at their radii, falling away beyond. It drives
 * the picture and the sound. It is not an anemometer reading and is never shown as one.
 */
export function windAtIsland(s: Storm) {
  const marks: [number, number][] = [[Math.max(4, s.rmw), s.wind]]
  for (const [radius, knots] of [
    [s.r64, 64],
    [s.r50, 50],
    [s.r34, 34],
  ] as const) {
    const last = marks[marks.length - 1]
    if (radius > last[0] && knots < last[1]) marks.push([radius, knots])
  }
  const calm = 5
  if (s.nm <= marks[0][0]) return Math.max(calm, s.wind * Math.max(0.35, s.nm / marks[0][0]))
  for (let i = 1; i < marks.length; i++) {
    const [r0, v0] = marks[i - 1]
    const [r1, v1] = marks[i]
    if (s.nm <= r1) return lerp(v0, v1, Math.log(s.nm / r0) / Math.log(r1 / r0))
  }
  const [edge, speed] = marks[marks.length - 1]
  return Math.max(calm, speed * Math.pow(edge / s.nm, 3))
}
/** The compass direction the wind blows toward at the island: round the centre anticlockwise, leaning in. */
export const windToward = (s: Storm) => (s.bearing + 70) % 360
/** Cloud cover and rain from 0 to 1, from how far inside the storm's wind field the island lies. */
export function weather(s: Storm) {
  const reach = s.r34 > 0 ? s.r34 : s.wind >= 34 ? 60 : 0
  const cloud = reach
    ? 0.1 + 0.9 * smooth(1.4, 0.95, s.nm / reach)
    : 0.1 + 0.4 * smooth(260, 110, s.nm)
  const inside = (radius: number) => (radius > 0 ? smooth(1.2, 0.8, s.nm / radius) : 0)
  const rain = reach
    ? clamp(0.45 * smooth(1.12, 0.78, s.nm / reach) + 0.3 * inside(s.r50) + 0.25 * inside(s.r64))
    : 0
  return { cloud: clamp(cloud), rain }
}
/**
 * The sky over the island at a time. The storm's cloud shield thins over half a day behind it
 * and its showers over an hour or two, so the morning after is grey and not at once clear.
 */
export function skyAt(storm: StormKey, time: number) {
  let cloud = 0,
    rain = 0,
    wet = 0
  for (let back = 0; back <= 24; back += 1.5) {
    const then = weather(stormAt(storm, time - back * HOUR))
    cloud = Math.max(cloud, then.cloud * Math.exp(-back / 12))
    rain = Math.max(rain, then.rain * Math.exp(-back / 1.5))
    // Roofs and streets stay wet for hours after the rain.
    wet = Math.max(wet, Math.min(1, then.rain * 2.2) * Math.exp(-back / 5))
  }
  return { cloud: Math.max(0.1, cloud), rain, wet }
}
/** "west-north-west", from a compass bearing in degrees. */
export function compass(degrees: number) {
  const names = [
    'north',
    'north-north-east',
    'north-east',
    'east-north-east',
    'east',
    'east-south-east',
    'south-east',
    'south-south-east',
    'south',
    'south-south-west',
    'south-west',
    'west-south-west',
    'west',
    'west-north-west',
    'north-west',
    'north-north-west',
  ]
  return names[Math.round((((degrees % 360) + 360) % 360) / 22.5) % 16]
}

// ── Power ────────────────────────────────────────────────────────────────────
export type Outage = {
  /** The last report at or before the time, if there is one. */
  last?: OutageReport
  /** The next report, if there is one. */
  next?: OutageReport
  /** Hours between those two reports. The county sent none overnight. */
  gap: number
  /** The share out between the two reports, 0 to 1, for dimming the picture. Not shown as a figure. */
  drawn: number
}
export function outageAt(storm: StormKey, time: number): Outage {
  const reports = theatre.outages[storm].reports
  const times = reportTimes[storm]
  let last: OutageReport | undefined, next: OutageReport | undefined
  let lastAt = 0,
    nextAt = 0
  for (let i = 0; i < reports.length; i++) {
    if (times[i] <= time) {
      last = reports[i]
      lastAt = times[i]
    } else {
      next = reports[i]
      nextAt = times[i]
      break
    }
  }
  const gap = last && next ? (nextAt - lastAt) / HOUR : 0
  const drawn = !last
    ? 0
    : !next
      ? last.pct / 100
      : lerp(last.pct, next.pct, (time - lastAt) / (nextAt - lastAt)) / 100
  return { last, next, gap, drawn }
}

// ── The sun ──────────────────────────────────────────────────────────────────
/** The sun over the island: degrees above the horizon and its compass bearing. Good to a fraction of a degree. */
export function sunAt(time: number, at = island) {
  const d = time / DAY + 2440587.5 - 2451545
  const g = (357.529 + 0.98560028 * d) * rad
  const q = 280.459 + 0.98564736 * d
  const l = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad
  const e = (23.439 - 0.00000036 * d) * rad
  const ascension = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l))
  const declination = Math.asin(Math.sin(e) * Math.sin(l))
  const sidereal = ((18.697374558 + 24.06570982441908 * d) % 24) * 15 + at.lon
  const hour = sidereal * rad - ascension
  const lat = at.lat * rad
  const elevation = Math.asin(
    Math.sin(lat) * Math.sin(declination) + Math.cos(lat) * Math.cos(declination) * Math.cos(hour),
  )
  const azimuth = Math.atan2(
    -Math.sin(hour),
    Math.tan(declination) * Math.cos(lat) - Math.sin(lat) * Math.cos(hour),
  )
  return { elevation: elevation / rad, azimuth: (azimuth / rad + 360) % 360 }
}

// ── The timeline ─────────────────────────────────────────────────────────────
const demolitionsFrom = Date.parse(theatre.demolitions.from + 'T00:00:00Z')
const lastDay = Math.round(
  (Date.parse(theatre.demolitions.to + 'T00:00:00Z') - demolitionsFrom) / DAY,
)
/** The share of Helene's scrubber given to the three days of the storm. The rest is the aftermath. */
export const stormShare = 0.8
/** Seconds of play for the whole of a storm's three days, and for the aftermath, at normal speed. */
export const playSeconds = { storm: 108, aftermath: 30 }
export const hasAftermath = (storm: StormKey) => storm === 'helene'
/** A position on the scrubber, 0 to 1, as a time, or as a day of the aftermath. */
export function momentAt(storm: StormKey, position: number) {
  const [from, to] = windowOf(storm)
  const p = clamp(position)
  const split = hasAftermath(storm) ? stormShare : 1
  if (p <= split) return { time: lerp(from, to, p / split), after: null as number | null }
  // The aftermath runs from the end of the storm's window to the day the permits were read.
  const first = (to - demolitionsFrom) / DAY
  const day = lerp(first, lastDay, (p - split) / (1 - split))
  return { time: demolitionsFrom + day * DAY, after: day }
}
/** The scrubber position of a time inside a storm's three days. */
export function positionOf(storm: StormKey, time: number) {
  const [from, to] = windowOf(storm)
  return clamp((time - from) / (to - from)) * (hasAftermath(storm) ? stormShare : 1)
}
/** How far the scrubber moves in a second of play at normal speed. */
export function pace(storm: StormKey, position: number) {
  const split = hasAftermath(storm) ? stormShare : 1
  return position < split ? split / playSeconds.storm : (1 - split) / playSeconds.aftermath
}

const { lots } = theatre.demolitions
const steady = record.demolitions.byYear.filter((r) => r.year >= 2015 && r.year <= 2023)
/** Research's baseline (clm-1275): the mean of 2015 to 2023, lots a year. */
export const steadyRate = steady.reduce((n, r) => n + r.parcels, 0) / steady.length
/** What that pace gives from Helene to the day the permits were read (clm-1276: about 60). */
export const expectedAtSteadyRate = Math.round((steadyRate * lastDay) / 365.25)
export function permitsBy(day: number) {
  let issued = 0,
    rebuilt = 0
  for (const lot of lots) {
    if (lot[2] <= day) issued++
    if (lot[3] >= 0 && lot[3] <= day) rebuilt++
  }
  return { issued, rebuilt, expected: (steadyRate * Math.max(0, day)) / 365.25 }
}

// ── A frame of the replay ────────────────────────────────────────────────────
export type Snapshot = {
  storm: StormKey
  position: number
  /** UTC milliseconds. In the aftermath this is the date reached, at no particular hour. */
  time: number
  /** Days since Helene's surge began, in the aftermath; otherwise null. */
  after: number | null
  level: number
  highest: number
  /** The share of island land the 4 m model has the bay reaching at this level. */
  share: number
  parcels: number
  /** Median modelled depth over the parcels reached, in feet. */
  depth: number
  centre: Storm
  wind: number
  windToward: number
  band: 0 | 34 | 50 | 64
  cloud: number
  rain: number
  /** How wet the roofs and streets are, 0 to 1. */
  wet: number
  outage: Outage
  sun: { elevation: number; azimuth: number }
  permits: { issued: number; rebuilt: number; expected: number }
}
export function snapshot(storm: StormKey, position: number): Snapshot {
  const { time, after } = momentAt(storm, position)
  const end = windowOf(storm)[1]
  // The aftermath is drawn on a clear day with the tide where the storm's window left it.
  const clock = after === null ? time : end
  const level = levelAt(storm, clock)
  const centre = stormAt(storm, clock)
  const sky = skyAt(storm, clock)
  const tenths = clamp(Math.round(level * 10), 0, 120)
  return {
    storm,
    position: clamp(position),
    time,
    after,
    level,
    highest: after === null ? highestSoFar(storm, clock) : level,
    share: shareAt(level),
    parcels: theatre.parcels.reached[tenths],
    depth: theatre.parcels.depth[tenths],
    centre,
    wind: after === null ? windAtIsland(centre) : 6,
    windToward: windToward(centre),
    band: after === null ? band(centre) : 0,
    cloud: after === null ? sky.cloud : 0.12,
    rain: after === null ? sky.rain : 0,
    wet: after === null ? sky.wet : 0,
    outage: after === null ? outageAt(storm, clock) : { gap: 0, drawn: 0 },
    sun: sunAt(clock),
    permits: permitsBy(after ?? -1),
  }
}

// ── Chapters and views ───────────────────────────────────────────────────────
export type ViewId = 'overview' | 'seawall' | 'tgh' | 'airport' | 'village'
export const views: { id: ViewId; label: string; note: string; layer: Layer }[] = [
  {
    id: 'overview',
    label: 'Island Overview',
    note: 'The whole island and Hillsborough Bay. Water over the land is the model: each 4 m cell fills when the gauge passes the level at which the bay can reach it.',
    layer: 'modeled',
  },
  {
    id: 'seawall',
    label: 'Seawall & Bayfront',
    note: 'Low along the west shore. The bay’s height against the wall follows the East Bay gauge; where it comes over is the model’s answer, not a surveyed breach.',
    layer: 'modeled',
  },
  {
    id: 'tgh',
    label: 'Tampa General (AquaFence)',
    note: 'The hospital put its AquaFence barrier round the main campus for both storms and reports that it kept the water out. The line drawn here is illustrative, not the surveyed barrier.',
    layer: 'recorded',
  },
  {
    id: 'airport',
    label: 'Knight Airport',
    note: 'The airport authority reported up to 4 ft of salt water over the whole airfield in Helene. The depth drawn is the model’s, which runs shallower.',
    layer: 'recorded',
  },
  {
    id: 'village',
    label: 'The Village',
    note: 'Davis Boulevard after dark. Lights dim with the county outage curve and go out where the model has water; no island outage record exists.',
    layer: 'modeled',
  },
]
export type Chapter = {
  id: string
  label: string
  /** What the beat is known by, in brackets after its label: a time, a level, a count. */
  detail?: string
  /** The time shown beside the label, in Eastern time, or a span of dates. */
  when: string
  position: number
  view: ViewId
  caption: string
}
const clock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  hour: 'numeric',
  minute: '2-digit',
})
const dayClock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})
/** "8:12 PM" in Tampa's time. */
export const edtClock = (time: number) => clock.format(new Date(time))
/** "Sep 26, 8:12 PM" in Tampa's time. */
export const edtDayClock = (time: number) => dayClock.format(new Date(time))
const edt = (iso: string) => Date.parse(iso.replace(' ', 'T') + ':00-04:00')

function build(): Record<StormKey, Chapter[]> {
  const chapter = (
    storm: StormKey,
    id: string,
    label: string,
    detail: string | undefined,
    time: number,
    view: ViewId,
    caption: (s: Snapshot) => string,
  ): Chapter => {
    const position = positionOf(storm, time)
    return {
      id,
      label,
      detail,
      when: edtDayClock(time) + ' EDT',
      position,
      view,
      caption: caption(snapshot(storm, position)),
    }
  }
  const top = peak('helene')!
  const low = peak('milton')!
  const topped = record.crossings.helene.find((c) => c.level === 5)!
  const worst = record.outages.milton
  const peakLevel = record.flood.levels.find((l) => Math.abs(l.level - top.max) < 0.01)!
  const nm = (s: Snapshot) => Math.round(s.centre.nm) + ' nautical miles'
  const where = (s: Snapshot) => `${nm(s)} to the ${compass(s.centre.bearing)}`
  const landfall = (storm: StormKey) =>
    Date.parse(theatre.tracks[storm].find((f) => f.landfall)!.time)
  const helene: Chapter[] = [
    chapter(
      'helene',
      'calm',
      'Afternoon calm',
      undefined,
      edt('2024-09-25 16:30'),
      'overview',
      (s) =>
        `Helene is a hurricane ${where(s)}, in the Yucatán Channel. East Bay reads ${feet(s.level)} and the island is dry.`,
    ),
    chapter(
      'helene',
      'topped',
      'Seawalls topped',
      edtClock(Date.parse(topped.time)),
      Date.parse(topped.time),
      'seawall',
      (s) =>
        `East Bay passes 5 ft above NAVD88. The model has the bay over the lowest ${percent(s.share)} of the island’s land. Helene is ${where(s)} and comes no closer than ${record.storms.find((x) => x.id === record.focus.helene)!.closestNm} nautical miles.`,
    ),
    chapter(
      'helene',
      'peak',
      'Peak surge & blackout',
      edtClock(Date.parse(top.maxTime)),
      Date.parse(top.maxTime),
      'overview',
      (s) =>
        `East Bay peaks at ${feet(top.max)}. The model has water over ${percent(s.share)} of the island’s land, typically ${peakLevel.depth.p25.toFixed(1)} to ${peakLevel.depth.p75.toFixed(1)} ft deep across the middle half of the flooded ground, not 8 ft. The county’s last report had ${s.outage.last?.pct.toFixed(1)}% of accounts out; the next came ${Math.round(s.outage.gap)} hours later. The island was likely dark.`,
    ),
    chapter(
      'helene',
      'dawn',
      'Dawn recession',
      undefined,
      edt('2024-09-27 07:20'),
      'overview',
      (s) =>
        `Sunrise. East Bay is back to ${feet(s.level)} and the model has ${percent(s.share)} of the land still reached. Real water left more slowly than this, through the same drains and low walls it came in by.`,
    ),
  ]
  const end = snapshot('helene', 1)
  helene.push({
    id: 'aftermath',
    label: 'Aftermath',
    detail: `${end.permits.issued} permits`,
    when: 'Sep 2024 to Dec 2026',
    position: stormShare + 0.004,
    view: 'overview',
    caption: `${end.permits.issued} lots have had a full-demolition permit issued since Helene. Each is marked on the day its permit was issued, which is not the day a house came down. About ${expectedAtSteadyRate} of the ${end.permits.issued} would be expected at the island’s 2015 to 2023 pace.`,
  })
  const milton: Chapter[] = [
    chapter(
      'milton',
      'before',
      'Before landfall',
      undefined,
      edt('2024-10-09 17:00'),
      'overview',
      (s) =>
        `Milton is ${where(s)}, ${((landfall('milton') - s.time) / HOUR).toFixed(1)} hours from landfall south of the bay. East Bay reads ${feet(s.level)}: the wind is already blowing the water out.`,
    ),
    chapter(
      'milton',
      'drained',
      'Bay pulled out',
      `${feet(low.min)}, ${edtClock(Date.parse(low.minTime))}`,
      Date.parse(low.minTime),
      'seawall',
      () =>
        `East Bay falls to ${feet(low.min)}, ${feet(Math.abs(low.minSurge), 1)} below the predicted tide. Milton did not flood Davis Islands from the bay. Its winds emptied the bay’s rim; the damage here was wind and rain. The bay bottom drawn is illustrative: the lidar has no depths.`,
    ),
    chapter(
      'milton',
      'blackout',
      'Peak blackout',
      `${worst.pctOut}%`,
      Date.parse(worst.time),
      'overview',
      (s) =>
        `${worst.utility} reports ${worst.pctOut}% of ${worst.county} County accounts without power, the worst of the storm. East Bay is back to ${feet(s.level)}. There is no outage record for the island alone.`,
    ),
  ]
  return { helene, milton }
}
export const chapters = build()
/** The chapter a position falls in: the last one begun. */
export function chapterAt(storm: StormKey, position: number) {
  let current: Chapter | undefined
  for (const c of chapters[storm]) if (position >= c.position - 0.0005) current = c
  return current
}
export const fixesOf = (storm: StormKey): Fix[] => theatre.tracks[storm]
