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
    title: 'The disappearance of D. P. Davis',
    topic: 'Lost at sea',
    cover: 'ast-8218',
    deck: 'Aboard the Majestic, the man who built Davis Islands made an appointment for ten in the morning. At five, the ship turned around to look for him.',
  },
  {
    id: 'S004',
    slug: 'an-airport-on-the-bay',
    title: 'The day a giant jet landed at Peter O. Knight by mistake',
    topic: 'Aviation',
    cover: 'ast-8281',
    place: airport,
    eventPlace: 'c-17-wrong-airport-landing-2012',
    deck: 'Tampa’s airlines had decided the island was too small for their planes. Sixty-six years later, the Air Force dropped in with a C-17. Getting it out took the rest of the afternoon.',
  },
  {
    id: 'S012',
    slug: '1926-real-estate-bust',
    topic: 'The land bust',
    title: 'The year Davis Islands ran out of buyers',
    photo: print('ast-0019'),
    deck: 'A Chicago seller offered to take a beating. A Tampa broker gave up his tower. And on West Davis Boulevard, two empty houses finally found a buyer who wanted just one.',
  },
  {
    id: 'S011',
    slug: '1954-city-auction',
    title: 'The park Tampa sold by the lot',
    topic: 'City auction',
    illustration: 'auction',
    deck: 'A park appeared on maps of Davis Islands for years. Try finding a bench there. By the time Tampa put the land up for auction, nobody had built the park.',
  },
  {
    id: 'S009',
    slug: 'davis-islands-coliseum',
    title: 'The last crowd at the Davis Islands Coliseum',
    topic: 'Dance halls',
    cover: 'ast-8241',
    deck: 'First came the dancers, then the roller skaters, then the bowlers. By the time nearly a thousand people came to watch the place go up in flames, the doors had been shut for eighteen months.',
  },
  {
    id: 'S010',
    slug: 'helen-wainwright',
    title: 'The Olympian who swam around Davis Islands',
    topic: 'Open water',
    cover: 'ast-8261',
    deck: 'D. P. Davis wanted to sell waterfront lots. Helen Wainwright wanted to swim to England. For nearly five hours in Tampa Bay, their plans lined up perfectly.',
  },
  {
    id: 'S002',
    slug: 'upstairs-for-a-swim',
    title: 'Roy Jenkins Pool, nearly a century above street level',
    topic: 'Island life',
    illustration: 'pool',
    place: pool,
    deck: 'Plans for 400 bathers, a trick to keep street shoes off the deck and the nine-month wait for a swim after Hurricane Helene.',
  },
  {
    id: 'S006',
    slug: 'first-land-sale',
    title: 'Sold twice before the land was dry',
    topic: 'The land boom',
    photo: print('ast-2204'),
    deck: 'At the first Davis Islands land sale, a buyer could turn a profit just by turning around. The next customer was still in line.',
  },
  {
    id: 'S003',
    slug: 'east-davis-boulevard',
    title: 'The storefronts of East Davis',
    topic: 'The Village',
    photo: print('ast-0041'),
    place: bay,
    year: 1952,
    deck: 'Ask an islander where the supermarket used to be. Now look at the sign on the corner of Biscayne. Are you thinking of the same place?',
  },
  {
    id: 'S007',
    slug: 'tampa-general-in-a-hurricane',
    title: 'How do you evacuate a hospital on an island?',
    topic: 'Storms',
    illustration: 'storm',
    deck: 'When Elena threatened, city buses carried patients inland. For Irma, hundreds stayed at Tampa General. What made the trip itself so risky?',
  },
  {
    id: 'S005',
    slug: 'two-hotel-sites',
    title: 'The hotel that vanished from the picture',
    topic: 'Hotels',
    photo: print('ast-0043'),
    deck: 'Did the Davis Arms become the Mirasol? The best clue is a hotel photograph with no hotel in it.',
  },
  {
    id: 'S001',
    slug: 'making-the-islands',
    title: 'How the islands took shape',
    topic: 'Origins',
    photo: print('ast-0030'),
    year: 1927,
    deck: 'From the air, you could trace the edge of the neighborhood long before you could walk across it. Look closely at what’s inside the line.',
  },
  {
    id: 'S013',
    slug: 'f-4c-phantom-crash',
    title: 'The morning a Phantom came down on Geneva Place',
    topic: 'Aviation',
    illustration: 'crash',
    eventPlace: 'f-4c-phantom-crash-1966',
    deck: 'A training flight from MacDill ended on a residential street. The crew ejected. Five houses took the wreckage, and nobody inside them was home.',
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
