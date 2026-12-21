// Confirmed Davis Islands videos, linked from the places a visitor already looks.
// The files stay on YouTube, FOX 13 or Florida Memory. This site does not copy them.

export type LinkedVideo = {
  id: string
  title: string
  href: string
  host: string
  date: string
  /** Present when the host is YouTube and the player may be shown in place. */
  youtubeId?: string
  note?: string
}

export type VideoGroup = {
  heading: string
  lead: string
  videos: LinkedVideo[]
  /** Extra pages that belong with the same footage, such as the full Florida Memory film. */
  also?: { href: string; label: string }[]
}

const youtube = (id: string) => 'https://www.youtube.com/watch?v=' + id

const c17: VideoGroup = {
  heading: 'Video of the landing',
  lead: 'News footage and clips of the C-17 on the ground and leaving. The videos stay on YouTube; this site does not copy them.',
  videos: [
    {
      id: 'c17-news',
      title: 'Air Force plane lands on wrong airstrip',
      href: youtube('sHMhClzfoi8'),
      host: 'YouTube',
      date: 'July 2012',
      youtubeId: 'sHMhClzfoi8',
      note: 'News report, with phone video of the landing.',
    },
    {
      id: 'c17-ground',
      title: 'C-17 Globemaster III at Peter O. Knight Airport',
      href: youtube('y1Hp6IHFsZo'),
      host: 'YouTube',
      date: 'July 2012',
      youtubeId: 'y1Hp6IHFsZo',
      note: 'The airplane on the ground at Peter O. Knight.',
    },
    {
      id: 'c17-departure',
      title: 'C-17 taking off from Peter O. Knight',
      href: youtube('805M1svwp_8'),
      host: 'YouTube',
      date: 'July 2012',
      youtubeId: '805M1svwp_8',
      note: 'The departure from the island field.',
    },
  ],
}

const storms: VideoGroup = {
  heading: 'Helene’s surge, and two other flood clips',
  lead: 'Helene’s surge on Davis Islands, then two other flood clips from the island. The videos stay with their publishers; this site does not copy them.',
  videos: [
    {
      id: 'helene-surge',
      title: 'Home destroyed by fire as storm surge inundates Davis Islands',
      href: youtube('MuedK00hTUs'),
      host: '10 Tampa Bay, on YouTube',
      date: 'September 28, 2024',
      youtubeId: 'MuedK00hTUs',
      note: 'Storm surge and a house fire during Helene.',
    },
    {
      id: 'helene-fox13',
      title: 'Fire during Helene destroys home on Davis Islands',
      href: 'https://www.fox13news.com/video/1523430',
      host: 'FOX 13 Tampa Bay',
      date: 'September 27, 2024',
      note: 'Catalogued as a news video. Linked only.',
    },
    {
      id: 'flood-2023-drone',
      title: 'Davis Islands flooding drone video',
      href: youtube('x3FVAEMUIQs'),
      host: '10 Tampa Bay, on YouTube',
      date: 'August 30, 2023',
      youtubeId: 'x3FVAEMUIQs',
      note: 'Drone video of flooding in 2023, before Helene.',
    },
  ],
}

const airport: VideoGroup = {
  heading: 'Film of the 1948 air show',
  lead: 'A 1:29 excerpt of Betty Skelton Day at Peter O. Knight Airport on July 11, 1948. The film stays on YouTube and Florida Memory; this site does not copy it.',
  videos: [
    {
      id: 'betty-skelton-1948',
      title: 'Betty Skelton Day (July 11, 1948)',
      href: youtube('7gAIx_k2Gx0'),
      host: 'FloridaMemory, on YouTube',
      date: 'July 11, 1948',
      youtubeId: '7gAIx_k2Gx0',
      note: 'Silent excerpt: title card, planes on the field, aerobatics.',
    },
  ],
  also: [
    {
      href: 'https://floridamemory.com/items/show/232397',
      label: 'See the full film at Florida Memory',
    },
  ],
}

const mirasol: VideoGroup = {
  heading: 'Video of the Mirasol',
  lead: 'A 2009 promotional tour of the Mirasol. The video stays on YouTube; this site does not copy it.',
  videos: [
    {
      id: 'mirasol-2009',
      title: 'The Mirasol Apartment Homes and Marina on Davis Islands',
      href: youtube('NJ31spD4HEc'),
      host: 'YouTube',
      date: '2009',
      youtubeId: 'NJ31spD4HEc',
    },
  ],
}

/** Groups keyed by the slug a visitor already opens: an event, a landmark, a place or a story. */
const bySlug: Record<string, VideoGroup> = {
  'c-17-wrong-airport-landing-2012': c17,
  'an-airport-on-the-bay': c17,
  storms,
  'peter-o-knight-airport': airport,
  'hotel-mirasol': mirasol,
}

export const videosFor = (slug: string | undefined) => (slug ? bySlug[slug] : undefined)

/** The first matching group for a directory row: its own slug, then its landmark. */
export function videosForPlace(slug: string, landmark?: string) {
  return videosFor(slug) ?? videosFor(landmark)
}

export const stormVideos = storms
export const c17Videos = c17
export const airportVideos = airport

/** Every linked video, for tests that check hosts and that Flower of Tampa is absent. */
export const allLinkedVideos = Object.values(bySlug).flatMap((group) => group.videos)
