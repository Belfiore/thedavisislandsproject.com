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
  lead: 'News footage of the C-17 on the ground and taking off again.',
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
  heading: 'News reports and drone video',
  lead: 'Helene’s surge and aftermath, the empty streets before Milton, residents a year later, and drone video of the 2023 flooding.',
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
      note: 'News report on the house fire.',
    },
    {
      id: 'helene-aftermath',
      title: 'Hurricane Helene aftermath on Davis Islands',
      href: youtube('BKk9L506uC4'),
      host: '10 Tampa Bay, on YouTube',
      date: 'September 28, 2024',
      youtubeId: 'BKk9L506uC4',
      note: 'News report from the island the morning after Helene.',
    },
    {
      id: 'milton-ghost-town',
      title: 'Davis Islands near downtown Tampa a ghost town ahead of Hurricane Milton',
      href: youtube('POxV27_f1rk'),
      host: 'WESH 2 News, on YouTube',
      date: 'October 8, 2024',
      youtubeId: 'POxV27_f1rk',
      note: 'Empty streets and boarded shops after the evacuation order.',
    },
    {
      id: 'helene-one-year',
      title: 'Davis Islands Residents Reflect on ‘Scariest Night’ One Year After Hurricane Helene',
      href: youtube('P5MrZAt1TYU'),
      host: 'WFLA News Channel 8, on YouTube',
      date: 'September 27, 2025',
      youtubeId: 'P5MrZAt1TYU',
      note: 'Residents and a Village business look back a year later.',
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
    {
      id: 'flood-2023-drone-viewer',
      title: 'Drone video shows flooding on Tampa’s Davis Islands',
      href: youtube('a2OtfbjWlNM'),
      host: '10 Tampa Bay, on YouTube',
      date: 'August 31, 2023',
      youtubeId: 'a2OtfbjWlNM',
      note: 'Viewer drone video of flooded streets in 2023, before Helene.',
    },
  ],
}

const airport: VideoGroup = {
  heading: 'Film of the 1948 air show',
  lead: 'A 1:29 excerpt of Betty Skelton Day at Peter O. Knight Airport on July 11, 1948.',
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

const airportCrash2016: VideoGroup = {
  heading: 'News video from March 18, 2016',
  lead: 'Two news clips from the day a Cessna crashed at Peter O. Knight. Two people died.',
  videos: [
    {
      id: 'pok-crash-2016-aerial',
      title: 'Action Air 1: Remains of crashed plane near the runway at Peter O. Knight Airport',
      href: youtube('1184ZHL8LNM'),
      host: 'Tampa Bay 28, on YouTube',
      date: 'March 18, 2016',
      note: 'Aerial news video of the crash site.',
    },
    {
      id: 'pok-crash-2016-iteam',
      title: 'I-Team: Peter O. Knight Airport has history of fatal crashes',
      href: youtube('_WWA46_wKxs'),
      host: 'Tampa Bay 28, on YouTube',
      date: 'March 18, 2016',
      note: 'News report on earlier fatal crashes at the airport, including the 2006 crash into a house.',
    },
  ],
}

const mirasol: VideoGroup = {
  heading: 'Video of the Mirasol',
  lead: 'A 2009 promotional tour of the Mirasol.',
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

const villageTour: VideoGroup = {
  heading: 'A 2024 tour of the island',
  lead: 'A local television tour of Davis Islands in its centennial year, including the business district.',
  videos: [
    {
      id: 'history-tour-2024',
      title: 'Touring through the history of Davis Islands',
      href: youtube('6jgbKJsxcig'),
      host: '10 Tampa Bay, on YouTube',
      date: 'July 17, 2024',
      youtubeId: '6jgbKJsxcig',
      note: 'Golf-cart tour with historian Rodney Kite-Powell, including East Davis.',
    },
  ],
}

const thenAndNow: VideoGroup = {
  heading: 'Then and now, from the air',
  lead: 'A 1927 aerial photograph of Davis Islands paired with 2026 drone footage. The film stays on YouTube; this site does not copy it.',
  videos: [
    {
      id: 'then-and-now-2026',
      title: 'Tampa Built These Islands From the Bay, Davis Islands Then & Now (4K)',
      href: youtube('QnYfsDXZsrs'),
      host: 'SkyRotors, on YouTube',
      date: 'October 18, 2026',
      youtubeId: 'QnYfsDXZsrs',
      note: 'The 1927 photograph and the 2026 aerials show change over time. They are not an exact matched camera angle.',
    },
  ],
}

const laTorreta: VideoGroup = {
  heading: 'The house on camera in 2024',
  lead: 'A news visit to 36 Columbia Drive when the 1926 house was offered for sale.',
  videos: [
    {
      id: 'la-torreta-for-sale-2024',
      title: 'Historic home on Davis Islands now for sale',
      href: youtube('bJNE1IAj_Jk'),
      host: 'FOX 13 Tampa Bay, on YouTube',
      date: 'April 18, 2024',
      youtubeId: 'bJNE1IAj_Jk',
      note: 'FOX 13 tour of La Torreta, one of the first houses built on the island.',
    },
  ],
}

/** The Island Stories keep the introductions they were written with. */
const storyLeads: Record<string, string> = {
  'east-davis-boulevard':
    'A local television tour of Davis Islands in its centennial year, including the business district. The video stays on YouTube; this site does not copy it.',
  'an-airport-on-the-bay':
    'News footage and clips of the C-17 on the ground and leaving. The videos stay on YouTube; this site does not copy them.',
  '1926-real-estate-bust':
    'A news visit to 36 Columbia Drive when the 1926 house was offered for sale. The video stays on YouTube; this site does not copy it.',
}
export const leadOf = (group: VideoGroup, slug?: string) => (slug && storyLeads[slug]) || group.lead

const asGroups = (value: VideoGroup | VideoGroup[] | undefined) =>
  !value ? [] : Array.isArray(value) ? value : [value]

/** Groups keyed by the slug a visitor already opens: an event, a landmark, a place, a story or a house. */
const bySlug: Record<string, VideoGroup | VideoGroup[]> = {
  'c-17-wrong-airport-landing-2012': c17,
  'an-airport-on-the-bay': c17,
  storms,
  'peter-o-knight-airport': [airport, airportCrash2016],
  'hotel-mirasol': mirasol,
  'the-village-east-davis-blvd': villageTour,
  'east-davis-boulevard': villageTour,
  'making-the-islands': thenAndNow,
  'creation-1924-1926': thenAndNow,
  '36-columbia-dr': laTorreta,
  '1926-real-estate-bust': laTorreta,
}

export const videoGroupsFor = (slug: string | undefined) => asGroups(slug ? bySlug[slug] : undefined)

export const videosFor = (slug: string | undefined) => videoGroupsFor(slug)[0]

/** Every matching group for a directory row: its own slug, then its landmark. */
export function videoGroupsForPlace(slug: string, landmark?: string) {
  const own = videoGroupsFor(slug)
  return own.length ? own : videoGroupsFor(landmark)
}

/** The first matching group for a directory row: its own slug, then its landmark. */
export function videosForPlace(slug: string, landmark?: string) {
  return videoGroupsForPlace(slug, landmark)[0]
}

export const stormVideos = storms
export const c17Videos = c17
export const airportVideos = airport
export const airportCrashVideos = airportCrash2016
export const villageTourVideos = villageTour
export const thenAndNowVideos = thenAndNow
export const houseSaleVideos = laTorreta

/** Every linked video, for tests that check hosts and that Flower of Tampa is absent. */
export const allLinkedVideos = Object.values(bySlug).flatMap((group) => asGroups(group).flatMap((g) => g.videos))
