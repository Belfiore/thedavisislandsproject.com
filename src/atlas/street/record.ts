// The street record. One entry per research building on East Davis Boulevard, 200 to 340.
//
// Position and outline come from the measured city footprints and heights from the lidar survey,
// both read from the research catalog at build time. What a front looked like is recorded here as
// dated looks. Each look names the dated views it was matched to and how sure each part is.
// Street View is a reference for shape and colour only. No imagery is stored or used as texture.
import type { Shop } from './elements'

/** How a value was established. */
export type Level =
  /** Taken from a survey dataset in the research catalog. */
  | 'measured'
  /** Matched to a dated photograph or street view. */
  | 'observed'
  /** Estimated by eye from one view, or inferred. */
  | 'approximate'
  /** Not established. Drawn plain or left out. */
  | 'unknown'
export type View =
  /** A Google Street View panorama, by its own id and capture month. Reference only. */
  | { kind: 'pano'; id: string; month: string }
  /** A photograph in the research catalog. */
  | { kind: 'asset'; id: string; date: string }
  /** Photographs given to the project that the catalog does not hold. Undated. */
  | { kind: 'supplied'; date: null; note: string }

type Span = { from: number; to: number }
export type Item =
  | ({ kind: 'shop' } & Span & Shop)
  /** One shop bay per research unit, sized by the research frontage estimates. */
  | ({ kind: 'units'; only?: string[] } & Shop)
  | ({ kind: 'windows'; base: number; height: number; panes: number; trim?: string } & Span)
  | { kind: 'door'; at: number; wood?: boolean; paint?: string }
  /** `valance`: a fabric valance of that depth at the front edge, where the present-day survey records one. */
  | ({ kind: 'slope'; paint: string; base: number; rise: number; depth: number; seams?: number; out?: number; valance?: number } & Span)
  | { kind: 'barrel'; at: number; width: number; depth: number; base: number; paint: string }
  | ({
      kind: 'canopy'
      depth: number
      height: number
      paint: string
      posts?: { shape: 'round' | 'square' | 'thin'; spacing: number; paint: string }
      thick?: number
    } & Span)
  | ({ kind: 'hip'; out: number; back: number; base: number; rise: number; paint: string } & Span)
  | ({ kind: 'gable'; base: number; rise: number; back: number; roof: string; wall?: string } & Span)
  | ({ kind: 'arcade'; bays: number; height: number; rise: number; out: number; paint?: string } & Span)
  | ({ kind: 'panel'; base: number; height: number; paint: string; out?: number } & Span)
  /** A box behind the wall line, for a taller part of the building seen over the front. */
  | ({ kind: 'block'; back: number; depth: number; base: number; top: number; paint: string } & Span)
  | ({ kind: 'piers'; count: number; width: number; paint: string; out?: number; height?: number } & Span)
  /** Lettering for one research business. Drawn only in years with a dated sighting of it here. */
  | {
      kind: 'sign'
      business: string
      text: string
      ink: string
      z: number
      width: number
      at?: number
      units?: string[]
      board?: string
      height?: number
      out?: number
      /** Letter height in metres. */
      letter?: number
    }
  | { kind: 'number'; at: number; z: number; text: string; ink: string; out?: number }
  /** A sign from the present-day street survey. Drawn for the present year only. */
  | SurveySignItem
  | { kind: 'roundel'; at: number; z: number; r: number; paint: string }
  /** Tables with umbrellas, in street coordinates [station, offset]. */
  | { kind: 'tables'; at: [number, number][]; cloth: string }
  | { kind: 'special'; name: 'bank' | 'bayIsle' | 'bayIsleEarly' | 'kiki' | 'littlePalm' | 'fuel' | 'drive' }

export type SurveySignItem = {
  kind: 'survey'
  /** The survey row, `sgn-`. */
  sign: string
  /** Words the survey read in full, or the name of the business it matched. Empty for a plain panel. */
  lines: string[]
  /** Why the panel carries no words, when it does not. */
  plain?: string
  /** A catalog business with the same name, when the survey row names none. */
  business?: string
  /** A later month in which the survey says the sign was still up. */
  confirmed?: string
  /** A street or door number: part of the building, lettered whatever the date of the view. */
  numeral?: boolean
  at?: number
  units?: string[]
  /** Height of the centre above the pavement. */
  z: number
  out?: number
  width?: number
  height?: number
  board?: string
  frame?: string
  /** Thin bands of colour along the foot of the panel. */
  stripes?: string[]
  ink: string
  /** One ink per line, where the lines differ. */
  inks?: string[]
  /** Letter height of the first line, in metres. */
  letter?: number
  /** Lettering on a sloped awning: how far its top stands behind its foot. */
  lean?: number
  /** A panel on two posts at the kerb, in this paint. */
  posts?: string
}

/** One street-facing wall: stations north to south, and its distance from the centreline. */
export type Face = Span & { wall: number; height?: number; items: Item[] }
export type Look = {
  /** The first dated view this look was matched to: YYYY or YYYY-MM. */
  from: string
  views: View[]
  /** What the views show, in plain words. */
  note: string
  paint: string
  confidence: { facade: Level; colour: Level; signage: Level }
  faces: Face[]
}
export type Front = {
  building: string
  /** OpenStreetMap ways for the same building. The first is the picking id. */
  ways: number[]
  side: 1 | -1
  /** The city outline includes a canopy or roof overhang. The wall stands at this offset. */
  clip?: number
  /** The solid part of the outline, when part of it is an open canopy. [station, offset]. */
  solid?: [number, number][]
  /** Wall height when the lidar edge reading does not describe the wall, with the reason. */
  wall?: { height: number; basis: string }
  looks: Look[]
}

const chalk = '#faf6e9',
  stone = '#ded6c7',
  dark = '#262c30',
  tile = '#af5839',
  white = '#f3f1ee'
const pano = (id: string, month: string): View => ({ kind: 'pano', id, month })
const asset = (id: string, date: string): View => ({ kind: 'asset', id, date })
const seen = { facade: 'observed', colour: 'approximate', signage: 'observed' } as const
const rough = { facade: 'approximate', colour: 'approximate', signage: 'unknown' } as const

// 207–209: the same front in May 2018 and April 2022.
const patio209: Item[] = [
  { kind: 'panel', from: 47.3, to: 61.6, base: 0, height: 3.26, paint: '#3b3a37', out: 0.03 },
  { kind: 'shop', from: 48.7, to: 61.3, door: 'centre', wall: '#3b3a37', trim: dark },
  { kind: 'panel', from: 51.5, to: 58.5, base: 2.56, height: 0.6, paint: '#b9cdb0', out: 0.32 },
  { kind: 'sign', business: 'biz-0054', text: 'MARGARITAS', ink: '#3b3a37', at: 55, z: 2.86, width: 5.2, out: 0.39 },
  { kind: 'block', from: 51.6, to: 55.6, back: 4, depth: 4, base: 3.26, top: 4.49, paint: '#c9a878' },
  { kind: 'tables', at: [[51.5, 18.4], [55.2, 18.4], [59, 18.4]], cloth: '#d2b464' },
]
const shopsBand = (band: string, posts: 'round' | 'square'): Item[] => [
  { kind: 'units', wall: chalk, door: 'south' },
  // A covered walk 2.2 m deep with a white fascia. The roof band rises behind it to the surveyed ridge.
  { kind: 'canopy', from: 94.8, to: 161.8, depth: 2.2, height: 3.3, paint: chalk, posts: { shape: posts, spacing: 3.05, paint: chalk }, thick: 0.55 },
  { kind: 'slope', from: 94.8, to: 161.8, paint: band, base: 3.3, rise: 1.4, depth: 2.25, out: 0.15 },
]
const shopSigns: Item[] = [
  { kind: 'sign', business: 'biz-0045', text: 'FARRELL’S', ink: dark, units: ['unt-3216', 'unt-3217'], z: 3.03, width: 3.4, out: 2.36, letter: 0.3 },
  { kind: 'sign', business: 'biz-0047', text: 'GRECIAN ISLAND', ink: dark, units: ['unt-3218'], z: 3.03, width: 4.2, out: 2.36, letter: 0.3 },
  { kind: 'sign', business: 'biz-0049', text: 'ISLANDS PIZZA', ink: dark, units: ['unt-3225'], z: 3.03, width: 4.2, out: 2.36, letter: 0.3 },
  { kind: 'sign', business: 'biz-0053', text: 'SPARTACO’S', ink: dark, units: ['unt-3227'], z: 3.03, width: 3.6, out: 2.36, letter: 0.3 },
]
const store302 = (roof: string, business: string, text: string): Face[] => [
  { from: 199.4, to: 204.6, wall: 28.6, items: [{ kind: 'windows', from: 200.2, to: 203.8, base: 0.9, height: 1.5, panes: 2 }] },
  {
    from: 204.6,
    to: 217.4,
    wall: 27.4,
    items: [
      // Five arched windows over a low tan base wall, under a white gable with a metal roof.
      { kind: 'panel', from: 205.2, to: 216.8, base: 0.9, height: 2.5, paint: '#2e3a40', out: 0.1 },
      { kind: 'arcade', from: 204.9, to: 217.1, bays: 5, height: 3.5, rise: 0.95, out: 0.35 },
      { kind: 'panel', from: 204.9, to: 217.1, base: 0, height: 0.9, paint: '#c9b79c', out: 0.42 },
      { kind: 'gable', from: 204.6, to: 217.4, base: 3.6, rise: 5.26, back: 14.5, roof },
      { kind: 'sign', business, text, ink: '#a8322a', at: 211, z: 4.75, width: text.length * 0.33 + 0.6, out: 0.16 },
    ],
  },
  { from: 217.4, to: 220.2, wall: 28.7, items: [] },
]
const pharmacy: Item[] = [
  { kind: 'shop', from: 102.5, to: 109.5, door: 'south', wall: '#e9e5d8', trim: chalk, head: 2.3 },
  { kind: 'shop', from: 109.9, to: 116.9, door: 'north', wall: '#e9e5d8', trim: chalk, head: 2.3 },
  { kind: 'slope', from: 102.2, to: 117.2, paint: '#6f7f8c', base: 2.5, rise: 0.91, depth: 0.95, seams: 0 },
  { kind: 'gable', from: 106.9, to: 112.5, base: 2.75, rise: 1.25, back: 2, roof: '#6f7f8c', wall: '#e9e5d8' },
  { kind: 'sign', business: 'biz-0006', text: 'DAVIS ISLANDS PHARMACY', ink: dark, at: 109.7, z: 3.02, width: 4.3, out: 0.75 },
  { kind: 'sign', business: 'biz-0067', text: 'POST OFFICE', ink: '#1d3f73', at: 104.2, z: 2.25, width: 2.3, board: chalk, height: 0.36, out: 0.47 },
]
// Bay Isle steps back from the corner in three faces that look onto the court.
// The 1926 photograph shows the arcade and upper windows continuing along them.
const court = (trim?: string): Face[] =>
  (
    [
      [148.5, 152.1, 20.1, 1],
      [152.4, 159.6, 27.8, 3],
      [160, 162.8, 31.7, 1],
    ] as const
  ).map(([from, to, wall, bays]) => ({
    from,
    to,
    wall,
    items: [
      { kind: 'panel', from: from + 0.3, to: to - 0.3, base: 0.2, height: 3.2, paint: '#2e3a40', out: 0.06 },
      { kind: 'arcade', from, to, bays, height: 3.8, rise: 0.84, out: 0.3 },
      ...Array.from({ length: bays }, (_, i): Item => {
        const mid = from + ((to - from) * (i + 0.5)) / bays
        return { kind: 'windows', from: mid - 0.5, to: mid + 0.5, base: 4.9, height: 1.75, panes: 2, trim }
      }),
    ],
  }))
/** A timber screen: battens about 0.22 m apart, standing just proud of the panel behind them. */
const slats = (from: number, to: number, base: number, height: number, paint: string): Item[] =>
  Array.from({ length: Math.floor((to - from) / 0.22) + 1 }, (_, i) => ({
    kind: 'panel' as const,
    from: from + i * 0.22,
    to: from + i * 0.22 + 0.12,
    base,
    height,
    paint,
    out: 0.36,
  }))
const oggi = (ground: string, round: boolean): Item[] => [
  { kind: 'shop', from: 118.9, to: 124, door: 'south', wall: ground, trim: '#a8322a' },
  { kind: 'shop', from: 124.4, to: 129.5, door: 'north', wall: ground },
  { kind: 'slope', from: 118.6, to: 129.8, paint: '#5b5550', base: 2.75, rise: 0.7, depth: 1.25, seams: 0 },
  { kind: 'windows', from: 119.7, to: 122.5, base: 4.05, height: 1.45, panes: 2, trim: chalk },
  { kind: 'windows', from: 125.9, to: 128.7, base: 4.05, height: 1.45, panes: 2, trim: chalk },
  ...(round
    ? ([
        { kind: 'slope', from: 119.4, to: 122.8, paint: dark, base: 5.42, rise: 0.5, depth: 0.78, seams: 0, out: 0.33 },
        { kind: 'slope', from: 125.6, to: 129, paint: dark, base: 5.42, rise: 0.5, depth: 0.78, seams: 0, out: 0.33 },
        // A plain round plate with the name in plain letters. The real sign's artwork is not copied.
        { kind: 'roundel', at: 124.2, z: 4.85, r: 0.92, paint: dark },
        { kind: 'sign', business: 'biz-0057', text: 'OGGI', ink: chalk, at: 124.2, z: 4.85, width: 1.6, out: 0.36 },
        { kind: 'tables', at: [[132.4, -22.4], [134.6, -20.2], [121.6, -14.4], [126.4, -14.4]], cloth: '#a64432' },
      ] satisfies Item[])
    : []),
]
const store340: Item[] = [
  { kind: 'windows', from: 307.8, to: 311.6, base: 0.12, height: 2.75, panes: 3 },
  { kind: 'windows', from: 313, to: 316.8, base: 0.12, height: 2.75, panes: 3 },
  { kind: 'slope', from: 301.6, to: 320.4, paint: '#4b4744', base: 3.25, rise: 1.28, depth: 0.9, seams: 0 },
]

export const record: Front[] = [
  {
    building: 'bld-0018',
    ways: [522963135],
    side: 1,
    looks: [
      {
        from: '2022-04',
        views: [pano('bM-wJsLTLx4oLIomttbguw', '2022-04')],
        note: 'Low flat-roofed office. Tan walls with upright piers and a flat fascia that stands out from the wall. Glass entry set back near the pavement.',
        paint: '#cdb892',
        confidence: rough,
        faces: [
          {
            from: 10.2,
            to: 16.3,
            wall: 17.8,
            items: [
              { kind: 'shop', from: 10.5, to: 16, door: 'none', wall: '#cdb892', head: 2.35 },
              { kind: 'piers', from: 10.4, to: 16.1, count: 3, width: 0.42, paint: '#c2ad86' },
              { kind: 'panel', from: 10.2, to: 16.3, base: 2.78, height: 0.74, paint: '#b9a47e', out: 0.62 },
            ],
          },
          {
            from: 16.3,
            to: 22.7,
            wall: 19.3,
            items: [
              { kind: 'shop', from: 16.6, to: 22.4, door: 'north', wall: '#cdb892', head: 2.35 },
              { kind: 'panel', from: 16.3, to: 22.7, base: 2.78, height: 0.74, paint: '#b9a47e', out: 0.62 },
            ],
          },
        ],
      },
    ],
  },
  {
    building: 'bld-0019',
    ways: [522963693],
    side: -1,
    looks: [
      {
        from: '2022-04',
        views: [pano('kKlJmejVKfjGWZBOJPuxkA', '2022-04'), pano('pKXzjSAv3o24AEn2N_2vFQ', '2022-04')],
        note: 'One storey of pale stucco behind a forecourt. A wing of four arches, then a taller entry block with two arches under a terracotta tile hip roof. The bank’s name is above the entry arches.',
        paint: '#e9e2d0',
        confidence: seen,
        faces: [
          {
            from: 20.8,
            to: 25.7,
            wall: 27.6,
            height: 5.05,
            items: [
              { kind: 'special', name: 'bank' },
              { kind: 'sign', business: 'biz-0062', text: 'Bank OZK', ink: '#1c3342', at: 23.25, z: 4.56, width: 4.2, out: 0.95, letter: 0.6 },
            ],
          },
          { from: 25.7, to: 39.1, wall: 30.8, items: [] },
        ],
      },
    ],
  },
  {
    building: 'bld-0020',
    ways: [522963518],
    side: 1,
    clip: 20.6,
    looks: [
      {
        from: '2018-05',
        views: [pano('BxWc8ObiM9_pV4di7eKhyw', '2018-05'), pano('2wm5Yhh2RkeYt8jzMuJHPg', '2022-04')],
        note: '205 is a small tan stucco shop with two square dark-framed windows and a door at the south end (April 2022). 207 to 209 has an open patio with umbrellas before a dark front with a pale green sign panel, and a buff brick tower behind (May 2018 and April 2022).',
        paint: '#d9c39a',
        confidence: seen,
        faces: [
          {
            from: 40.6,
            to: 47.3,
            wall: 20.6,
            items: [
              { kind: 'panel', from: 40.6, to: 47.3, base: 0, height: 3.26, paint: '#d9c39a', out: 0.12 },
              { kind: 'windows', from: 41.3, to: 42.8, base: 0.95, height: 1.35, panes: 1 },
              { kind: 'windows', from: 43.5, to: 45, base: 0.95, height: 1.35, panes: 1 },
              { kind: 'door', at: 46.3 },
            ],
          },
          { from: 47.3, to: 61.6, wall: 20.6, items: patio209 },
        ],
      },
      {
        from: '2026',
        views: [{ kind: 'supplied', date: null, note: 'Three photographs of the café front given to the project by its owner. They are undated and are not in the research catalog.' }],
        note: '205 has a white front with a wood door, a four-pane window and the café’s name on the fascia. 207 to 209 is as seen in April 2022.',
        paint: '#d9c39a',
        confidence: { facade: 'approximate', colour: 'approximate', signage: 'approximate' },
        faces: [
          { from: 40.6, to: 47.3, wall: 20.6, items: [{ kind: 'special', name: 'littlePalm' }] },
          { from: 47.3, to: 61.6, wall: 20.6, items: patio209 },
        ],
      },
    ],
  },
  {
    building: 'bld-0021',
    ways: [522963692],
    side: -1,
    clip: 18.7,
    looks: [
      {
        from: '2022-04',
        views: [pano('-ZdR_-VkyVGPf1mOxi1zeg', '2022-04')],
        note: 'A green metal pent roof over an open front, with a planted patio at the pavement.',
        paint: stone,
        confidence: rough,
        faces: [
          {
            from: 39.8,
            to: 46.8,
            wall: 18.7,
            items: [
              { kind: 'shop', from: 40.1, to: 46.5, door: 'centre', wall: stone },
              { kind: 'slope', from: 39.8, to: 46.8, paint: '#4f7a58', base: 2.5, rise: 0.79, depth: 2.6, out: 0.1 },
              { kind: 'piers', from: 40, to: 46.6, count: 2, width: 0.16, paint: '#3d5f45', out: 2.5, height: 2.5 },
              { kind: 'sign', business: 'biz-0035', text: 'THAI ISLAND', ink: chalk, at: 43.3, z: 2.72, width: 3.6, board: '#3d5f45', height: 0.44, out: 2.74 },
              { kind: 'tables', at: [[42, -16.9], [44.9, -16.9]], cloth: '#bc6b39' },
            ],
          },
        ],
      },
    ],
  },
  {
    building: 'bld-0022',
    ways: [522963519],
    side: 1,
    clip: 19.7,
    looks: [
      {
        from: '2018-05',
        views: [pano('BxWc8ObiM9_pV4di7eKhyw', '2018-05'), pano('JyJzDEnR1BbZfRUc_w8eAQ', '2022-04')],
        note: 'Buff brick with large shop windows under a flat dark metal canopy on thin posts. The same in May 2018 and April 2022.',
        paint: '#cfb083',
        confidence: rough,
        faces: [
          {
            from: 62.9,
            to: 77.9,
            wall: 19.7,
            items: [
              { kind: 'shop', from: 63.2, to: 70.2, door: 'south', wall: '#cfb083', head: 2.6 },
              { kind: 'shop', from: 70.6, to: 77.6, door: 'north', wall: '#cfb083', head: 2.6 },
              { kind: 'canopy', from: 62.9, to: 77.9, depth: 2, height: 3.05, paint: '#34373a', posts: { shape: 'thin', spacing: 3.75, paint: '#34373a' } },
            ],
          },
        ],
      },
    ],
  },
  {
    building: 'bld-0023',
    ways: [522963691, 522963688],
    side: -1,
    clip: 18.6,
    looks: [
      {
        from: '2022-04',
        views: [pano('2wm5Yhh2RkeYt8jzMuJHPg', '2022-04')],
        note: 'A dark front under a deep black canopy on white posts. The coffee bar’s sign is at the south end. The side wall is painted white.',
        paint: '#efece2',
        confidence: seen,
        faces: [
          {
            from: 47.5,
            to: 62.2,
            wall: 18.6,
            items: [
              { kind: 'panel', from: 47.5, to: 62.2, base: 0, height: 3.83, paint: '#33363a', out: 0.03 },
              { kind: 'units', wall: '#33363a', trim: dark, door: 'south' },
              { kind: 'canopy', from: 47.5, to: 62.2, depth: 2.6, height: 3.15, paint: '#1f2224', posts: { shape: 'round', spacing: 3.7, paint: chalk }, thick: 0.5 },
              { kind: 'sign', business: 'biz-0036', text: 'DI COFFEE BAR', ink: chalk, units: ['unt-3209'], z: 2.9, width: 4.4, out: 2.76, letter: 0.3 },
              { kind: 'tables', at: [[59, -14.6]], cloth: '#4a4d50' },
            ],
          },
        ],
      },
    ],
  },
  {
    building: 'bld-0024',
    ways: [522963675],
    side: 1,
    looks: [
      {
        from: '2022-04',
        views: [pano('7r7rTbGIAfafH2GCagHx7A', '2022-04')],
        note: 'Red-brown brick with shop fronts at the pavement. A red awning over the south front.',
        paint: '#8a4f3c',
        confidence: rough,
        faces: [
          {
            from: 78.6,
            to: 93.6,
            wall: 18,
            items: [
              { kind: 'units', wall: '#8a4f3c', door: 'south' },
              { kind: 'slope', from: 84.4, to: 93.4, paint: '#a3352c', base: 2.42, rise: 0.6, depth: 1.3 },
            ],
          },
        ],
      },
    ],
  },
  {
    building: 'bld-0025',
    ways: [522963686],
    side: -1,
    looks: [
      {
        from: '2022-04',
        views: [pano('JyJzDEnR1BbZfRUc_w8eAQ', '2022-04')],
        note: 'A low building set back behind a parking court. The south front has a patio with umbrellas. The narrow wing that reaches the pavement at the south end is drawn plain.',
        paint: '#e8e1d2',
        confidence: rough,
        faces: [
          {
            from: 63.3,
            to: 89.5,
            wall: 26.4,
            items: [
              { kind: 'shop', from: 63.7, to: 79.7, door: 'centre', wall: '#e8e1d2' },
              { kind: 'shop', from: 80.3, to: 89.2, door: 'north', wall: '#e8e1d2' },
              { kind: 'sign', business: 'biz-0044', text: '220 EAST', ink: chalk, at: 84.7, z: 3.3, width: 3.2, board: '#3d5456', height: 0.5, out: 0.3 },
              { kind: 'tables', at: [[82.2, -22.6], [86, -22.6]], cloth: '#6c9693' },
            ],
          },
          { from: 89.5, to: 93.2, wall: 14.9, items: [] },
        ],
      },
    ],
  },
  {
    building: 'bld-0026',
    ways: [522963672],
    side: 1,
    looks: [
      {
        from: '2015-09',
        views: [pano('V3hjLQKbVw1tglV7_AQ0_w', '2015-09')],
        note: 'A long white row of shops behind a covered walk on round white columns, under a terracotta-red metal roof band.',
        paint: chalk,
        confidence: { facade: 'observed', colour: 'approximate', signage: 'unknown' },
        faces: [{ from: 94.8, to: 161.8, wall: 17.2, items: shopsBand('#a5503a', 'round') }],
      },
      {
        from: '2022-04',
        views: [pano('PoZ5w7sWShiVM_hfR_Gi4w', '2022-04'), pano('7r7rTbGIAfafH2GCagHx7A', '2022-04')],
        note: 'The same row with an orange roof band and round white columns.',
        paint: chalk,
        confidence: { facade: 'observed', colour: 'approximate', signage: 'unknown' },
        faces: [{ from: 94.8, to: 161.8, wall: 17.2, items: shopsBand('#d07a2e', 'round') }],
      },
      {
        from: '2025-12',
        views: [pano('5RT51PiuB91jSHj7ek9Gfw', '2025-12'), pano('bqm5643n5oC3E-0PfZeung', '2025-12'), pano('d4Pnk1zFTSgIAc5wU95dgg', '2025-12')],
        note: 'The row has a dark navy standing-seam roof band and square white columns, about 3 m apart. Four shop signs were matched to their bays.',
        paint: chalk,
        confidence: seen,
        faces: [{ from: 94.8, to: 161.8, wall: 17.2, items: [...shopsBand('#27344a', 'square'), ...shopSigns, { kind: 'tables', at: [[104, 12.35]], cloth: chalk }] }],
      },
    ],
  },
  {
    building: 'bld-0027',
    ways: [522963684],
    side: -1,
    clip: 18,
    looks: [
      {
        from: '2022-04',
        views: [pano('PoZ5w7sWShiVM_hfR_Gi4w', '2022-04')],
        note: 'A narrow two-storey front. White ground floor, a brown wood-slat panel above, and a blue barrel awning over the door.',
        paint: '#f2efe6',
        confidence: rough,
        faces: [
          {
            from: 94.1,
            to: 101.4,
            wall: 18,
            items: [
              { kind: 'shop', from: 94.4, to: 101.1, door: 'centre', wall: '#f2efe6' },
              { kind: 'panel', from: 94.1, to: 101.4, base: 3.05, height: 3, paint: '#4f3a28', out: 0.3 },
              // Vertical battens with shadow gaps, so the screen reads as slats and not as a flat board.
              ...slats(94.25, 101.25, 3.12, 2.86, '#8a6846'),
              { kind: 'barrel', at: 97.9, width: 1.9, depth: 2.1, base: 2.5, paint: '#2f5f9e' },
            ],
          },
        ],
      },
    ],
  },
  {
    building: 'bld-0028',
    ways: [522963681],
    side: -1,
    clip: 18.4,
    looks: [
      {
        from: '2015-09',
        views: [pano('V3hjLQKbVw1tglV7_AQ0_w', '2015-09'), pano('bqm5643n5oC3E-0PfZeung', '2025-12')],
        note: 'Pale siding under a grey-blue shingled mansard. A central gable carries the pharmacy’s sign. Small-paned bay windows, with a post office sign on the north bay. The same in September 2015 and December 2025.',
        paint: '#e9e5d8',
        confidence: seen,
        faces: [{ from: 102.2, to: 117.2, wall: 18.4, items: pharmacy }],
      },
    ],
  },
  {
    building: 'bld-0029',
    ways: [522963679],
    side: -1,
    looks: [
      {
        from: '2015-09',
        views: [pano('V3hjLQKbVw1tglV7_AQ0_w', '2015-09')],
        note: 'Two storeys with a shingled pent roof over the ground floor. The ground floor was painted yellow.',
        paint: white,
        confidence: rough,
        faces: [{ from: 118.6, to: 129.8, wall: 19.6, items: oggi('#e7c65e', false) }],
      },
      {
        from: '2025-12',
        views: [pano('1mGwixFUxrcgMfEKR46r9g', '2025-12')],
        note: 'Two storeys, painted white. A round sign on the upper floor, a shingled pent roof over the ground floor, a red door, and a patio with red umbrellas to the south.',
        paint: white,
        confidence: seen,
        faces: [{ from: 118.6, to: 129.8, wall: 19.6, items: oggi(white, true) }],
      },
    ],
  },
  {
    building: 'bld-0005',
    ways: [522963677],
    side: -1,
    clip: 17,
    looks: [
      {
        from: '1926',
        views: [asset('ast-0038', '1926-06-16'), asset('ast-0039', '1935-12-15'), asset('ast-0041', '1952-02-28')],
        note: 'Two storeys of stucco with a tile roof, corner towers and a continuous ground-floor arcade, as photographed in 1926, 1935 and 1952. Arch and window counts are not yet read from the photographs.',
        paint: '#ece3cf',
        confidence: { facade: 'approximate', colour: 'unknown', signage: 'unknown' },
        faces: [{ from: 136.8, to: 148.4, wall: 17, items: [{ kind: 'special', name: 'bayIsleEarly' }] }, ...court(chalk)],
      },
      {
        from: '2025-12',
        views: [pano('d4Pnk1zFTSgIAc5wU95dgg', '2025-12'), pano('e32bbiyiJcBMiLPG0ES6qQ', '2025-12'), asset('ast-0084', '2025-12')],
        note: 'Two storeys of warm yellow stucco with ground-floor arches. A black barrel awning marks the entry, with a wrought-iron balcony above. The north arch is painted red and green. A garden and fountain fill the south corner, and the arches continue along Biscayne Avenue.',
        paint: '#f0d6a1',
        confidence: seen,
        faces: [
          { from: 136.8, to: 148.4, wall: 17, items: [{ kind: 'special', name: 'bayIsle' }, { kind: 'tables', at: [[133.6, -12.4]], cloth: '#486481' }] },
          ...court(chalk),
        ],
      },
    ],
  },
  {
    building: 'bld-0030',
    ways: [522962338],
    side: -1,
    wall: { height: 3.6, basis: 'Inferred. The lidar edge reading (6.17 m) falls on a pitched roof whose ridge is at 8.86 m, so the eave is lower than the reading.' },
    looks: [
      {
        from: '2014-04',
        views: [pano('zixCX5ay-JvEclRPcPP7QQ', '2014-04')],
        note: 'A gable faces the street over five arched openings. Pale walls. Roof colour not noted.',
        paint: '#eeeadf',
        confidence: { facade: 'observed', colour: 'unknown', signage: 'observed' },
        faces: store302('#8f9296', 'biz-0034', 'HANDY'),
      },
      {
        from: '2024-07',
        views: [pano('hyfdUz6PvPG64M2uY1unww', '2024-07')],
        note: 'The same gabled front with a blue metal roof.',
        paint: '#eeeadf',
        confidence: seen,
        faces: store302('#3f6fa3', 'biz-0032', 'DUCKWEED URBAN GROCERY'),
      },
    ],
  },
  {
    building: 'bld-0031',
    ways: [522962334, 769478920, 769478921, 769478922],
    side: -1,
    clip: 20.3,
    looks: [
      {
        from: '2024-07',
        views: [pano('omDFa6vwhIKEYpGXZxJ4Kg', '2024-07'), pano('aen_-m24mheKRWT1p8dD7Q', '2024-07')],
        note: 'A tall single storey of yellow stucco with three blue standing-seam hip roofs over the shop fronts. A green pub front at the south end. Five tenant spaces by the research unit list.',
        paint: '#efd696',
        confidence: seen,
        faces: [
          {
            from: 224,
            to: 256,
            wall: 20.3,
            items: [
              { kind: 'units', wall: '#efd696', door: 'south', only: ['unt-0003', 'unt-0004', 'unt-3234', 'unt-3235'] },
              { kind: 'shop', from: 250.9, to: 255.8, door: 'north', wall: '#387851' },
              { kind: 'hip', from: 228.6, to: 234.3, out: 2.5, back: 3, base: 4.5, rise: 2.46, paint: '#5f8fb8' },
              { kind: 'hip', from: 237.1, to: 245.9, out: 2.5, back: 3, base: 4.5, rise: 2.46, paint: '#5f8fb8' },
              { kind: 'hip', from: 248.7, to: 254.2, out: 2.5, back: 3, base: 4.5, rise: 2.46, paint: '#5f8fb8' },
              { kind: 'canopy', from: 228.6, to: 234.3, depth: 2.4, height: 4.5, paint: '#efd696', posts: { shape: 'square', spacing: 5.3, paint: '#efd696' } },
              { kind: 'canopy', from: 237.1, to: 245.9, depth: 2.4, height: 4.5, paint: '#efd696', posts: { shape: 'square', spacing: 4.2, paint: '#efd696' } },
              { kind: 'canopy', from: 248.7, to: 254.2, depth: 2.4, height: 4.5, paint: '#efd696', posts: { shape: 'square', spacing: 5.1, paint: '#efd696' } },
              { kind: 'sign', business: 'biz-0026', text: 'MOLLY MALONE’S', ink: chalk, at: 253.3, z: 3.4, width: 4.4, out: 0.3 },
              { kind: 'sign', business: 'biz-0027', text: 'ANCHOR', ink: dark, units: ['unt-0003'], z: 3.4, width: 2.6, out: 0.3 },
            ],
          },
          { from: 256, to: 262.1, wall: 23.9, items: [{ kind: 'shop', from: 256.3, to: 261.8, door: 'none', wall: '#387851' }] },
        ],
      },
    ],
  },
  {
    building: 'bld-0032',
    ways: [522962346, 522962356],
    side: 1,
    looks: [
      {
        from: '2024-07',
        views: [pano('omDFa6vwhIKEYpGXZxJ4Kg', '2024-07'), pano('hyfdUz6PvPG64M2uY1unww', '2024-07')],
        note: 'A tan store with a dark band at the south of the lot. A fuel canopy to the north, white with an orange, green and red stripe.',
        paint: '#d2c0a0',
        confidence: rough,
        faces: [
          {
            from: 231.2,
            to: 244,
            wall: 27.3,
            items: [
              { kind: 'shop', from: 231.6, to: 243.6, door: 'centre', wall: '#d2c0a0' },
              { kind: 'panel', from: 231.2, to: 244, base: 3.7, height: 1, paint: '#4a4037', out: 0.3 },
              { kind: 'special', name: 'fuel' },
            ],
          },
        ],
      },
    ],
  },
  {
    building: 'bld-0033',
    ways: [522963080, 769482746],
    side: 1,
    // The city outline with the open drive-through canopy (stations 264.5 to 280) left out.
    solid: [[277.5, 24], [287.1, 24], [287, 21.5], [292.2, 21.5], [292.2, 23.9], [299.9, 23.8], [300, 38.5], [277.5, 38.7]],
    looks: [
      {
        from: '2024-07',
        views: [pano('q2GrQ8YvMoyUhas5DsWYZw', '2024-07'), pano('YIU_ARLw631r-UNs2bzT4A', '2024-07')],
        note: 'Tan stucco under a terracotta barrel-tile roof. The north structure is an arcaded drive-through canopy with its own tile roof.',
        paint: '#dccbad',
        confidence: rough,
        faces: [
          {
            from: 277.5,
            to: 287,
            wall: 24,
            items: [
              { kind: 'windows', from: 279, to: 285.6, base: 0.9, height: 1.5, panes: 4, trim: '#6e5641' },
              { kind: 'hip', from: 277.2, to: 300.3, out: 0.6, back: 15.2, base: 3.7, rise: 2.77, paint: tile },
            ],
          },
          { from: 287, to: 292.2, wall: 21.5, items: [{ kind: 'arcade', from: 287.3, to: 291.9, bays: 1, height: 3.5, rise: 1.2, out: 0.2 }, { kind: 'door', at: 289.6, paint: '#6e5641' }] },
          { from: 292.2, to: 299.9, wall: 23.9, items: [{ kind: 'windows', from: 293.2, to: 298.9, base: 0.9, height: 1.5, panes: 4, trim: '#6e5641' }] },
          { from: 264.5, to: 277.5, wall: 21.6, items: [{ kind: 'special', name: 'drive' }] },
        ],
      },
    ],
  },
  {
    building: 'bld-0034',
    ways: [522962286],
    side: -1,
    clip: 25.7,
    looks: [
      {
        from: '2024-07',
        views: [pano('nw98XAv0iHUCzEsS4ZNNfw', '2024-07')],
        note: 'A white building with a dark shingled mansard band and two glass roll-up doors.',
        paint: '#f1f0ea',
        confidence: rough,
        faces: [{ from: 301.6, to: 326.9, wall: 25.7, items: store340 }],
      },
      {
        from: '2026',
        views: [{ kind: 'supplied', date: null, note: 'The shop’s own storefront photograph, undated, used by the earlier street study. It is not in the research catalog.' }],
        note: 'A white front with a blue band, serving windows, and a deep blue-banded canopy on posts over a lawn with seating at the south end.',
        paint: chalk,
        confidence: { facade: 'approximate', colour: 'approximate', signage: 'approximate' },
        faces: [
          {
            from: 301.6,
            to: 326.9,
            wall: 25.7,
            items: [
              { kind: 'special', name: 'kiki' },
              { kind: 'number', at: 321.3, z: 2.78, text: '340', ink: dark, out: 0.48 },
              { kind: 'sign', business: 'biz-0060', text: 'K I K I', ink: chalk, at: 324.2, z: 1.57, width: 2.4, out: 0.5, letter: 0.38 },
            ],
          },
        ],
      },
    ],
  },
]
export const front = (building: string) => record.find((f) => f.building === building)
export const frontOfWay = (way: number) => record.find((f) => f.ways.includes(way))
