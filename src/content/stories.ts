import { airport, bay, pool, type Place } from './records'
import { assets } from './evidence'

export type StoryId =
  | 'S001'
  | 'S002'
  | 'S003'
  | 'S004'
  | 'S005'
  | 'S006'
  | 'S007'
  | 'S008'
  | 'S009'
  | 'S010'
  | 'S011'
  | 'S012'
  | 'S013'
  | 'S014'
  | 'S015'
  | 'S016'
export type Story = {
  id: StoryId
  slug: string
  title: string
  topic: string
  deck: string
  place?: Place
  year?: number
  eventPlace?: string
} & (
  | { cover: string }
  | { photo: number }
  | { illustration: 'pool' | 'runway' | 'storm' | 'auction' | 'crash' }
)

export const print = (assetId: string) => assets.find((a) => a.assetId === assetId)!.id

// Shared with search and saved items. The full essays stay on the server.
export const stories: Story[] = [
  {
    id: 'S008',
    slug: 'disappearance-of-d-p-davis',
    title: 'The disappearance of developer D. P. Davis',
    topic: 'Lost at sea',
    cover: 'ast-8218',
    deck: 'The developer of Davis Islands went overboard from the Majestic on a crossing to Europe. The ship turned back to search, and his body was never found.',
  },
  {
    id: 'S004',
    slug: 'an-airport-on-the-bay',
    title: 'An Air Force C-17 lands at Peter O. Knight Airport by mistake',
    topic: 'Aviation',
    cover: 'ast-8281',
    place: airport,
    eventPlace: 'c-17-wrong-airport-landing-2012',
    deck: 'An Air Force cargo jet bound for MacDill landed at the small island airport instead. Getting the plane off Davis Islands took the rest of the afternoon.',
  },
  {
    id: 'S012',
    slug: '1926-real-estate-bust',
    topic: 'The land bust',
    title: 'When Davis Islands ran out of buyers',
    photo: print('ast-0019'),
    deck: 'Installment payments stopped, a Chicago owner offered lots at a loss, and houses that had been built for the boom sat unsold.',
  },
  {
    id: 'S011',
    slug: '1954-city-auction',
    title: 'Tampa auctions lots from an unbuilt park',
    topic: 'City auction',
    illustration: 'auction',
    deck: 'A memorial park appeared on Tampa street maps for years. The park was never built, and the city later sold lots from the tract at auction.',
  },
  {
    id: 'S009',
    slug: 'davis-islands-coliseum',
    title: 'The Davis Islands Coliseum, from opening to fire',
    topic: 'Dance halls',
    cover: 'ast-8241',
    deck: 'The hall opened for dances, later held skating and bowling, then stood empty. A fire brought a large crowd to Chesapeake Avenue, and demolition followed.',
  },
  {
    id: 'S010',
    slug: 'helen-wainwright',
    title: 'Olympian Helen Wainwright swims around Davis Islands',
    topic: 'Open water',
    cover: 'ast-8261',
    deck: 'D. P. Davis hired an Olympic swimmer to circle his new islands. A newspaper later reported the distance, the time, and the weather.',
  },
  {
    id: 'S002',
    slug: 'upstairs-for-a-swim',
    title: 'Roy Jenkins Pool on Davis Islands',
    topic: 'Island life',
    illustration: 'pool',
    place: pool,
    deck: 'The island pool was built with a raised deck, later named for a longtime meet official, and closed for months after Hurricane Helene flooded the building.',
  },
  {
    id: 'S006',
    slug: 'first-land-sale',
    title: 'The first Davis Islands land sale',
    topic: 'The land boom',
    photo: print('ast-2204'),
    deck: 'Buyers lined up in downtown Tampa for lots that were still under water. Some sold their places in line to people still waiting.',
  },
  {
    id: 'S003',
    slug: 'east-davis-boulevard',
    title: 'The storefronts of East Davis Boulevard',
    topic: 'The Village',
    photo: print('ast-0041'),
    place: bay,
    year: 1952,
    deck: 'A supermarket sign on the Bay Isle Building is easy to mix up with a later grocery of a similar name a few doors away.',
  },
  {
    id: 'S007',
    slug: 'tampa-general-in-a-hurricane',
    title: 'Tampa General Hospital in hurricanes',
    topic: 'Storms',
    illustration: 'storm',
    deck: 'The hospital sits on Davis Islands, inside the evacuation zone. In some storms patients were moved inland. In others, hundreds stayed.',
  },
  {
    id: 'S005',
    slug: 'two-hotel-sites',
    title: 'The Davis Arms Hotel and the Mirasol Hotel',
    topic: 'Hotels',
    photo: print('ast-0043'),
    deck: 'One account says the Davis Arms became the Mirasol. Photographs of the two sites leave that identification unsettled.',
  },
  {
    id: 'S001',
    slug: 'making-the-islands',
    title: 'How Davis Islands was built from the bay',
    topic: 'Origins',
    photo: print('ast-0030'),
    year: 1927,
    deck: 'Two small natural islands and the mud flats around them were filled into one neighborhood. Aerial photographs show the work still unfinished.',
  },
  {
    id: 'S013',
    slug: 'f-4c-phantom-crash',
    title: 'The 1966 F-4C fighter jet crash on Geneva Place',
    topic: 'Aviation',
    illustration: 'crash',
    eventPlace: 'f-4c-phantom-crash-1966',
    deck: 'A training flight from MacDill came down on a residential street. The crew ejected. Five houses were damaged, and no resident was home.',
  },
  {
    id: 'S014',
    slug: 'davis-mediterranean-revival-houses',
    title: 'How D. P. Davis built the first houses on Davis Islands',
    topic: 'Houses',
    photo: print('ast-0030'),
    deck: 'Selling lots on unfinished fill was only half the pitch. Davis needed finished Mediterranean Revival houses on the sand, and officers living in them, before buyers would treat the islands as a neighborhood.',
  },
  {
    id: 'S015',
    slug: 'helene-and-milton-on-davis-islands',
    title: 'Hurricane Helene and Hurricane Milton on Davis Islands',
    topic: 'Storms',
    illustration: 'storm',
    deck: 'One storm pushed Gulf water over the seawalls. Two weeks later the next storm pulled the bay the other way. The hospital kept its own flood wall. The rest of the island did not.',
  },
  {
    id: 'S016',
    slug: 'postwar-village-and-golf-course',
    title: 'How the Village and south-end streets replaced open land and the golf course',
    topic: 'After the war',
    photo: print('ast-0041'),
    deck: 'A late-thirties aerial shows one commercial building and a ring of empty Village lots. After the war the golf course became streets, and East Davis filled in as the neighborhood people now call the Village.',
  },
]
