import { airport, bay, pool, type Place, type PhotoId, type Source } from './records'
export type Story = {
  id: string
  slug: string
  title: string
  topic: string
  photo: PhotoId
  second?: PhotoId
  deck: string
  body: string[]
  place?: Place
  year?: number
  sources: Source[]
}
export const stories: Story[] = [
  {
    id: 'S001',
    slug: 'making-the-islands',
    title: 'How the islands took shape',
    topic: 'Origins',
    photo: 2390,
    deck: 'A line curves out into the water. Follow it back toward shore and an entire neighborhood is taking shape.',
    body: [
      'In the foreground of this June 1927 photograph, a dredge sits a little way offshore. Behind it, the light-colored surface of the islands looks almost blank. The dark channels running into it are easier to pick out than the streets.',
      'Before D. P. Davis began his development in the 1920s, two small keys stood at the mouth of the Hillsborough River. Their names were Big Grassy Key and Little Grassy Key. Much of the ground under the neighborhood today came from the bottom of the bay.',
      'The map would change again. Building the airport meant filling in a canal that had separated two pieces of the development. The 1939 aerial below shows what came next, two long strips of pavement crossing on the new ground.',
      'Look again at the first picture. The shape of a canal is evidence for a particular day. To draw a shoreline for an entire year, we still need dated surveys and other aerial views.',
    ],
    second: 4205,
    sources: ['city', 'plane'],
  },
  {
    id: 'S002',
    slug: 'upstairs-for-a-swim',
    title: 'Upstairs for a swim',
    topic: 'Landmarks',
    photo: 4605,
    second: 4606,
    place: pool,
    year: 1930,
    deck: 'At the Davis Islands Swimming Pool, the way to the water has always been up.',
    body: [
      'Stand at the edge of the deck in the Burgert Brothers’ photograph and follow the rail towards the horizon. Roofs sit low against the sky. The pool, built in 1929 for $75,000, occupies the second floor.',
      'The arrangement helped keep street shoes off the swimming deck. A visitor arriving from the garden would have had little sense of how much water was overhead. In the second photograph, taken on the same October day, it is the towers and parasols that stand out.',
      'The name over the door changed in 1965. Roy E. Jenkins had spent years officiating at Tampa swim meets and advocating for water safety. The city named the pool in his memory.',
      'A renovation in 2014 gave swimmers another way up, an elevator. After Hurricane Helene flooded the building, the elevator was among the equipment the city had to replace. In July 2025 the city announced that swimmers were back.',
    ],
    sources: ['swim', 'pool', 'art'],
  },
  {
    id: 'S003',
    slug: 'east-davis-boulevard',
    title: 'The storefronts of East Davis',
    topic: 'The Village',
    photo: 7769,
    place: bay,
    year: 1952,
    deck: 'Before the shopping street filled in, the Bay Isle Building stood almost on its own.',
    body: [
      'In the 1952 photograph, two palms rise well above the roof. Down at street level the building turns the corner, taking its shaded arcade with it. The address was 238 East Davis Boulevard.',
      'Historian Rodney Kite-Powell traces the next stage of the street’s growth to two nearby numbers, 230 and 232. Both went up around 1950–51. By 1956 the boulevard counted 26 business addresses, with room for a toy shop, a hardware store, a pharmacy and two service stations.',
      'There is a pharmacy at 232 today. Was it the one a shopper would have visited in 1956? A list of trades cannot tell us. A dated telephone directory or a receipt with the street number could help settle the question.',
    ],
    sources: ['village', 'pharmacy'],
  },
  {
    id: 'S004',
    slug: 'an-airport-on-the-bay',
    title: 'An airport on the bay',
    topic: 'Aviation',
    photo: 5396,
    second: 4205,
    place: airport,
    year: 1939,
    deck: 'Two photographs from 1939 show the airfield at eye level and from above.',
    body: [
      'In April the Burgert Brothers framed a plane against the administration building at Peter O. Knight Airport. From the ground the building seems substantial, its tower just visible above the aircraft. The early terminal was made of coquina block.',
      'Three months later their camera looked back at the airport from over the water. Now it takes a moment to find the buildings. The great crossing of the runways dominates the foreground, with the city visible beyond.',
      'The water was part of the design. The airport included a basin for seaplanes, giving pilots another way to arrive at the south end of Davis Islands.',
    ],
    sources: ['plane', 'city'],
  },
]
