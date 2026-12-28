// What /storms says about each storm in plain words, written from research's storm history
// (storms-compiled.json: waterLevels, effects, evidence) and the claims behind it. Heights are feet
// above or below a normal high tide at the gauge named. A storm with nothing known here has no
// note. What the accounts rest on, and where they disagree, goes in `sources`, which the page keeps
// inside "View sources".
import { record, sourceById, type Storm } from './storms'
import type { SourceLink } from '@/components/reveal'

export type StormCopy = {
  /** What happened on the island. */
  note?: string
  /** How high or low the bay ran. */
  water?: string
  /** About the accounts themselves, for "View sources". */
  sources?: string[]
}

const month = (ft: string) =>
  `The highest water at St. Petersburg that month was ${ft} ft above a normal high tide.`

export const stormCopy: Record<string, StormCopy> = {
  // 1921. clm-0034, clm-1223.
  'evt-1201': {
    note: 'Davis Islands had not been built yet. The two low islands it was later built on were reported to be completely under water.',
    water:
      'There was no tide gauge. The National Weather Service puts the surge at up to 11 ft along the coast from Pasco County south.',
    sources: [
      'The flooding of the old islands comes from one local history article, which does not give the day.',
    ],
  },
  // 1926.
  'evt-1202': { note: 'The island was still being built.' },
  // 1946. clm-1205, clm-1225.
  'evt-1205': { note: 'No other storm since 1921 has passed closer to the island.' },
  // Easy, 1950. clm-1226, clm-1227, cfl-1203.
  'evt-1206': {
    water: month('2.8'),
    sources: [
      'A National Weather Service summary says the tide in Tampa Bay rose 6.5 feet during Easy. The St. Petersburg gauge’s highest reading that month is 2.8 ft above a normal high tide. The larger figure may be a rise measured from low water, or a reading from another part of the bay.',
    ],
  },
  'evt-1207': {
    water:
      'The water at St. Petersburg fell as low as 4.1 ft below a normal high tide that month and never rose more than 0.5 ft above one.',
  },
  'evt-1208': { water: month('2.5') },
  'evt-1209': { water: month('3.5') },
  // Elena, 1985. clm-1228, clm-1229, clm-1230.
  'evt-1210': {
    note: 'Tampa General Hospital was evacuated. Patients were carried inland in ambulances, city buses and police cars.',
    water:
      'St. Petersburg reached 4.0 ft above a normal high tide, the highest at that gauge until Helene.',
    sources: [
      'One history of the island adds that the hospital’s main generator was moved out of the basement after Elena.',
    ],
  },
  'evt-1211': { water: month('2.9') },
  // Josephine, 1996. clm-1232.
  'evt-1212': {
    water:
      'McKay Bay reached 4.3 ft above a normal high tide that month, the highest at that gauge between 1976 and 2020.',
  },
  'evt-1213': { water: month('1.2') },
  'evt-1214': { water: month('2.7') },
  'evt-1215': { water: month('2.7') },
  'evt-1216': { water: month('2.6') },
  // Irma, 2017. clm-1233, clm-1234.
  'evt-1217': {
    note: 'The island was ordered to evacuate. About 800 patients rode out the storm at Tampa General Hospital.',
    water: 'The wind drained the bay. McKay Bay fell to 7.3 ft below a normal high tide.',
  },
  // Eta, 2020. clm-1235, clm-1236.
  'evt-1218': {
    note: 'Streets flooded at high tide on the night of November 11.',
    water: 'East Bay reached 3.6 ft above a normal high tide.',
    sources: ['The height of the water in Eta is the City of Tampa’s reading for East Bay.'],
  },
  // Ian, 2022. clm-1237.
  'evt-1219': {
    water: 'The wind drained the bay. East Bay fell to 8.4 ft below a normal high tide.',
  },
  // Idalia, 2023. clm-1238, clm-1239.
  'evt-1220': {
    note: 'Drone video showed water over yards and streets across the island.',
    water: 'East Bay reached 4.6 ft above a normal high tide.',
  },
  // Debby, 2024. clm-1240, clm-1241.
  'evt-1221': {
    note: 'Rain and high water flooded the streets on the morning of August 5. More than 150 customers on the island lost power.',
    water: 'East Bay reached 3.0 ft above a normal high tide.',
  },
  // Helene, 2024. clm-1242, clm-1248, clm-1253, clm-1254, clm-1256, clm-1259, clm-1260, cfl-1201.
  'evt-1222': {
    note: 'The bay came over the seawalls and covered an estimated 97% of the island, about two feet deep over most of it. Up to 4 feet of salt water covered Peter O. Knight Airport. Officials said 47 people were rescued on the island, and two homes caught fire.',
    water: 'East Bay reached 7.2 ft above a normal high tide.',
    sources: [
      'The 97% and the two feet are this project’s estimate, from the East Bay tide gauge and a January 2025 survey of the ground.',
      'A TV report put five to eight feet of storm surge in island neighborhoods. Surge is how far the bay rises above the tide, which was close to eight feet at East Bay. The water stood shallower over the ground because the island was built up above the bay.',
    ],
  },
  // Milton, 2024. clm-1279, clm-1282, clm-1285.
  'evt-1223': {
    note: 'Milton brought wind and rain. Wind damaged Peter O. Knight Airport, and three out of four Tampa Electric customers in Hillsborough County lost power.',
    water: 'The wind drained the bay. East Bay fell to 5.6 ft below a normal high tide.',
  },
}

/** How a storm's account is known, as a sentence for "View sources". */
export const accountWords: Record<string, string> = {
  unverified_assertion:
    'What happened on the island comes from a single account that has not been checked against another.',
  unknown: 'We found no account of what this storm did on the island.',
}

/** Source titles a reader can use. Research's own titles carry file names and station numbers. */
const plainTitles: Record<string, string> = {
  'src-1201': 'Hurricane Helene: National Hurricane Center report',
  'src-1202': 'Hurricane Milton: National Hurricane Center report',
  'src-1203': 'Hurricane Debby: National Hurricane Center report',
  'src-1204': 'Hurricane Idalia: National Hurricane Center report',
  'src-1205': 'Hurricane Ian: National Hurricane Center report',
  'src-1206': 'Atlantic hurricane tracks since 1851 (HURDAT2)',
  'src-1207': 'Tide gauge readings and tide predictions for Tampa Bay',
  'src-1208': 'Tide gauge heights and flood levels for Tampa Bay',
  'src-1212': 'Laser survey of the ground, January 2025 (lidar)',
  'src-1213': 'Building permit history by property',
  'src-1215': 'Federal flood insurance claims',
  'src-1216': 'Federal flood insurance policies',
  'src-1217': 'Census tract and block group boundaries',
  'src-1218': 'Power outage reports for Helene and Milton',
  'src-1219': 'City of Tampa vulnerability assessment, 2025',
}

/** Sources as "View sources" lists them. */
export const stormSources = (ids: string[]): SourceLink[] =>
  ids.flatMap((id) => {
    const s = sourceById(id)
    if (!s) return []
    const title = plainTitles[id] ?? s.title
    return [
      {
        id,
        title,
        href: s.href,
        detail: [s.publisher, s.date].filter(Boolean).join(' · ') || undefined,
      },
    ]
  })

/** Storms on this page with nothing known to have happened on the island. */
export const quietStorms = (list: Storm[] = record.storms) =>
  list.filter((s) => s.evidence === 'unknown').length
