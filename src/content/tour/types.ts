// What the tour is made of. The words are written by hand: one file a stop (stops/) and one for the
// walks between them (walks.ts). The ground is set by hand in places.ts. Everything that can be
// measured is not typed: distances, minutes, the line on the map, which way to face and which way
// to turn are worked out from the island's mapped streets, sidewalks and buildings by
// scripts/compile-tour.ts.

export type Point = readonly [longitude: number, latitude: number]

export const slugs = [
  'marjorie-park',
  'tampa-general',
  'bridges',
  'villa-de-leon',
  'administration-building',
  'aegean-avenue',
  'palace-of-florence',
  'mirasol',
  'west-davis',
  'merry-makers',
  'coliseum',
  'country-club',
  'yacht-club',
  'seaplane-basin',
  'airport',
  'village',
  'palmerin',
  'roy-jenkins-pool',
] as const
export type StopSlug = (typeof slugs)[number]

/** Where a walk may start or end: a stop, or the parking lot. */
export type Spot = StopSlug | 'start'

/** On foot, or round the whole island by golf cart or car. */
export type Mode = 'walk' | 'cart'

/** The ground at a stop, in places.ts. */
export type Place = {
  /** Where to stand. */
  stand: Point
  /** What to face. */
  face: Point
  /** What the spot is on, where it is not a sidewalk or a path. */
  on?: string
  /** How far off, in metres, the things to look for may be and still be on this map. Farther than usual only where the view is wide. */
  reach?: number
  /** The name on the map, where it is not the stop's own. */
  label?: string
  /** Today's buildings to outline, by the ids of data/scene (city-…, bld-…, osm-…). */
  buildings?: readonly string[]
  /** Ground to outline where no building is the subject: an OpenStreetMap area ('way/…'), a County parcel ('parcel/…'), the bridges, or a ring. */
  ground?: readonly (string | readonly Point[])[]
  /** What stood here, where a record gives its outline. */
  lost?: readonly { label: string; outline: string }[]
  /** Buildings the City's footprints still show that have come down since. */
  gone?: readonly string[]
}

/** A photograph at a stop, named by its research asset. Its address, year, credit and rights come from the reviewed archive when the tour is compiled. */
export type Shot = {
  asset: string
  /** What the reader should look at in it. The year, credit and source are printed beside it. */
  caption: string
  /** What it shows, for a reader who cannot see it. */
  alt: string
  /** A doubt about its date or its subject, printed with it. */
  note?: string
}

export type Cue = {
  /** Where to put your eyes, in a few words: "Start at the roofline". */
  title: string
  text: string
  /** The place looked at. The page works out the direction from it: straight ahead, to your left, behind you. Left out, the cue is about the subject itself. */
  toward?: Point
  /** A photograph of this stop (its asset id) that shows the detail. */
  shot?: string
  /** Where in it the detail is: left, top, width and height, in hundredths of the picture. Only for the County library's scans. */
  detail?: readonly [number, number, number, number]
}

export type TourStop = {
  slug: StopSlug
  /** Its number on the tour of December 2026, kept so that old `#stop-7` links still arrive. */
  was: number
  title: string
  /** A shorter name, used after "Walk to": "the Mirasol". */
  short: string
  /** On both routes, or only round the whole island. */
  route: 'both' | 'cart'
  /** What became of it, in a few words: "Standing since 1926". */
  fate: string
  /** One line on why you are here. Under 20 words, and true only of this place. */
  why: string
  stand: {
    /** The public spot, in words. No compass or distance that the data does not bear out. */
    say: string
    /** What you face, in words: "the front stairs". */
    facing: string
    /** For homes and other private ground. */
    note?: string
  }
  cues: readonly [Cue, Cue, Cue]
  /** Two pictures from the same side, for comparing. Only where the two views match. */
  pair?: { then: string; now: string; say: string }
  /** For a place that is gone: what to hold the old picture up to. */
  hold?: { shot: string; say: string }
  /** In the order they are shown. The first is the stop's main picture. */
  shots: readonly Shot[]
  /** Why there are fewer than three photographs, where there are. */
  fewer?: string
  /** 80 to 130 words in all, the best fact first. One string a paragraph. */
  story: readonly string[]
  /** One thing most people miss, or a small thing to do. */
  leave: string
  more: {
    address: string
    history: readonly string[]
    sources: readonly { title: string; href?: string }[]
  }
  /** Read aloud, 60 to 90 seconds. One string a paragraph; the voice rests between them. No directions to the next stop. */
  audio: readonly string[]
}

export type Step = {
  /** One instruction. */
  say: string
  /** Where it ends. The last step ends at the stop, so it has none. */
  to?: Point
  /** Places the line has to pass on the way. */
  via?: readonly Point[]
  /** On the cart loop: a stretch on foot. */
  foot?: true
}
export type Leg = {
  from: Spot
  to: Spot
  steps: readonly Step[]
  /** How you know you are there. */
  arrive: string
  /** One thing to look at on the way. */
  along?: { title: string; text: string; at: Point }
  /** The steps in a few sentences, to be read aloud. */
  audio: string
}

// What scripts/compile-tour.ts works out, in src/content/tour-map.generated.json. Lines and outlines
// are flat lists of metres east and north of the scene's origin: [x, y, x, y, …].

export type Flat = readonly number[]
export type CompiledLeg = {
  from: Spot
  to: Spot
  metres: number
  steps: readonly { metres: number; line: Flat; foot: boolean }[]
}
export type CompiledRoute = { stops: readonly StopSlug[]; metres: number; legs: readonly CompiledLeg[] }
export type TourMap = {
  land: readonly Flat[]
  parks: readonly Flat[]
  water: readonly Flat[]
  /** The airport's runways and aprons. */
  tarmac: readonly Flat[]
  /** Docks, as lines and as outlines. */
  piers: readonly Flat[]
  /** Parking lots and playing courts beside the walk, by the word that goes on them. */
  areas: readonly { name: string; ring: Flat }[]
  roads: readonly { name: string; big: boolean; line: Flat }[]
  paths: readonly Flat[]
  buildings: readonly Flat[]
  spots: Record<
    StopSlug,
    {
      /** Degrees from north that a person at the spot looks. */
      facing: number
      /** The building looked at. */
      subject: readonly Flat[]
      /** The ground looked at: a lot, a park, a stretch of water. */
      ground: readonly Flat[]
      lost: readonly { label: string; ring: Flat }[]
      /** Where each of the three cues lies for that person. */
      cues: readonly string[]
    }
  >
  walk: CompiledRoute
  cart: CompiledRoute
  /** The walk with the hospital left out: the one leg that replaces two, and the metres it saves. */
  shortcut: CompiledLeg & { saves: number }
  /** Metres on foot from the parking lot to the places the last screen names. */
  beyond: Record<string, number>
}

/** A photograph as the page shows it, in src/content/tour-photos.generated.json. */
export type Picture = {
  id: string
  src: string
  srcSet?: string
  /** The whole scan, edges and all, where `src` leaves the black edge of the negative out. The viewer shows it. */
  whole?: { src: string; srcSet?: string }
  thumb: string
  width: number
  height: number
  /** The date in words: "June 10, 1926", "2007", "Undated". */
  date: string
  year: number | null
  creator: string
  credit: string
  rights: string
  rightsHref: string
  source: string
}
/** A part cut out of a photograph, to go beside a cue. */
export type Closeup = { src: string; width: number; height: number }

/** A photograph dropped into public/tour/, with its words. */
export type Dropped = { stop: StopSlug; shot: Shot; pair?: string; say?: string }
