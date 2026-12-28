// What a visitor needs before setting out. Everything here has a source; what has none is left out.
// Checked December 28, 2026. Hours, repairs and restaurants change: look again when a date here is old.
import type { Shot } from './types'

type Source = { title: string; href: string }
/** `cart` is what changes for the loop by cart or car. Null leaves the tip out of it. */
export type Tip = { title: string; text: string; source?: Source; cart?: { text: string; source?: Source } | null }

export const before: readonly Tip[] = [
  {
    title: 'Parking',
    text: 'The walk starts at the small public lot in Marjorie Park, on Columbia Drive beside the tennis courts. It holds about a dozen cars, and the long lot next to it is private.',
    cart: { text: 'The loop starts at the small public lot in Marjorie Park, on Columbia Drive beside the tennis courts. It holds about a dozen cars, and the long lot next to it is private.' },
    source: { title: 'OpenStreetMap', href: 'https://www.openstreetmap.org/way/263659980' },
  },
  {
    title: 'If the lot is full',
    text: 'There is another at Davis Islands Park, 155 Columbia Drive, and there are marked spaces along Davis Boulevard and in the Village. Read the signs, which may set a time limit.',
    source: { title: 'City of Tampa parking map', href: 'https://arcgis.tampagov.net/arcgis/rest/services/Parking/TampaParking/FeatureServer/2' },
  },
  {
    title: 'Parade days',
    text: 'For the Gasparilla parades, the City marks no-parking and permit-only streets on the islands. Pick another day, or look at its map first.',
    source: { title: 'City of Tampa, 2026 parade parking', href: 'https://www.tampa.gov/sites/default/files/document/2026/gasparilla-parades-parking-davis-islands.pdf' },
  },
  {
    title: 'By bus',
    text: 'As of August 2026, HART’s Route 5 goes to Tampa General Hospital, which is on the walk. Check the times before you leave.',
    cart: null,
    source: { title: 'HART schedule book', href: 'https://gohart.org/Style%20Library/goHART/pdfs/service/HART_Schedule_Book_081626.pdf' },
  },
  {
    title: 'Restrooms',
    text: 'Use a restroom before you leave home. The City lists a public one at Davis Islands Park, by the ball fields across Columbia Drive from the pool, but that is near the end of the walk and we found no hours for it.',
    cart: {
      text: 'Use one before you leave home. OpenStreetMap shows restrooms by the seaplane basin, at stop 14, and the City lists one at Davis Islands Park, by the ball fields across Columbia Drive from the pool, near the end. We found no hours for either.',
      source: { title: 'OpenStreetMap', href: 'https://www.openstreetmap.org/node/13938634001' },
    },
    source: {
      title: 'City of Tampa facilities map',
      href: 'https://arcgis.tampagov.net/arcgis/rest/services/FacilitiesMunicipal/CityFacilities/FeatureServer/0',
    },
  },
  {
    title: 'Water',
    text: 'Bring a bottle. We found no record of a drinking fountain on the walk, and the first shops are about three quarters of the way round.',
    cart: { text: 'Bring a bottle. OpenStreetMap shows a drinking fountain by the seaplane basin, at stop 14. The shops are at stop 16, near the end.', source: { title: 'OpenStreetMap', href: 'https://www.openstreetmap.org/node/13938637201' } },
  },
  {
    title: 'Shade',
    text: 'About a third of the walk is under trees. There is almost none by the bridges, and not much between the Mirasol and Davis’s last house. Wear a hat.',
    cart: null,
    source: { title: 'U.S. Geological Survey lidar, January 2025', href: 'https://www.usgs.gov/3d-elevation-program' },
  },
  {
    title: 'Weather',
    text: 'From June through September, afternoon thunderstorms are common and the average high is about 90 degrees. Go in the morning in those months.',
    source: { title: 'National Weather Service, Tampa Bay', href: 'https://www.weather.gov/tbw/RainySeason' },
  },
  {
    title: 'Time of day',
    text: 'City parks are open from sunrise to sunset unless a sign says otherwise. Leave time to be back at the lot before dark.',
    source: { title: 'City of Tampa park rules', href: 'https://www.tampa.gov/parks-and-recreation/resources/guidelines-rules/parks-and-recreation-rules-and-regulations' },
  },
  {
    title: 'Strollers and wheelchairs',
    text: 'The first stop is across the grass in Marjorie Park, and the rest keeps to sidewalks, paths and street crossings. The City’s sidewalk records do not say which corners have ramps.',
    cart: {
      text: 'The first stop is across the grass in Marjorie Park. Some stretches at the north end are on foot, on sidewalks and paths. The seaplane basin and the yacht club have no sidewalk. The City’s records do not say which corners have ramps.',
      source: { title: 'City of Tampa sidewalk map', href: 'https://arcgis.tampagov.net/arcgis/rest/services/Transportation/Sidewalks/FeatureServer/0' },
    },
    source: { title: 'City of Tampa sidewalk map', href: 'https://arcgis.tampagov.net/arcgis/rest/services/Transportation/Sidewalks/FeatureServer/0' },
  },
  {
    title: 'Food',
    text: 'The restaurants are in the Village, on East Davis Boulevard, about three quarters of the way round. Bring a snack if that is too long to wait.',
    cart: { text: 'The restaurants are in the Village, on East Davis Boulevard, at stop 16 of 18. Bring a snack if that is too long to wait.' },
  },
  {
    title: 'Signal',
    text: 'Open this page while you have a signal, and leave it open. The words, the maps and the directions then work without one. A photograph you have not reached yet may not load, and a reload needs a signal.',
  },
  {
    title: 'Closures',
    text: 'In the middle of December 2026 the City listed no park or trail closures, only a warning about bacteria in the water at Davis Islands Beach. Look again before you come.',
    source: { title: 'City of Tampa park notices', href: 'https://www.tampa.gov/parks-and-recreation/advisories-and-notices' },
  },
]

const code = { title: 'Tampa City Code, section 14-55', href: 'http://tampa-fl.elaws.us/code/coor_ch14_artii_div2_sec14-55' }

export const carts: readonly Tip[] = [
  {
    title: 'Where a golf cart may go',
    text: 'The City allows golf carts on the public streets of Davis Islands. They may not use the bridges to the mainland or the sidewalks.',
    source: code,
  },
  {
    title: 'Who may drive one',
    text: 'You must be 16, or 15 with a learner’s license. Anyone under 18 needs a driver’s or learner’s license, and adults need a government photo ID.',
    source: { title: 'Florida Statutes, section 316.212', href: 'https://flsenate.gov/Laws/Statutes/2025/0316.212' },
  },
  {
    title: 'On the road',
    text: 'A golf cart follows the same traffic laws as a car. It may not be able to go faster than 20 miles an hour.',
    source: code,
  },
  {
    title: 'What it must have',
    text: 'Good brakes, steering and tires, a rearview mirror, and reflectors front and back. Between sunset and sunrise it also needs headlights, brake lights, turn signals and a windshield.',
    source: code,
  },
  {
    title: 'Who may ride',
    text: 'Everybody needs a seat that is fixed to the cart, and has to stay in it while the cart is moving.',
    source: code,
  },
  {
    title: 'In the Village',
    text: 'The speed limit there is 15 miles an hour. The City added 22 parking spaces for golf carts, finished by January 2024.',
    source: {
      title: 'City of Tampa, January 2024',
      href: 'https://www.tampa.gov/news/2024-01/davis-islands-road-safety-improvements-phase-i-ii-now-complete-95321',
    },
  },
]

export const sit: { text: string; places?: readonly { name: string; text: string }[] } = {
  text: 'The Village, on East Davis Boulevard, is the place to eat. We found these three in business during 2026. Check the hours before you count on one.',
  places: [
    { name: 'DI Coffee Bar', text: '214 East Davis Boulevard. Coffee, with seats outside.' },
    { name: '220 East', text: '220 East Davis Boulevard. Lunch and dinner, with tables outside.' },
    { name: 'Grecian Island', text: '223 East Davis Boulevard. Breakfast and lunch.' },
  ],
}

export const detours: readonly { slug: string; title: string; address: string; note?: string; text: string; at: [number, number]; shot?: Shot }[] = [
  {
    slug: 'milam',
    title: 'The vice president’s house',
    address: '301 Caspian Street',
    note: 'This is a private home. Stay on the sidewalk.',
    text: 'Arthur Y. Milam was vice president of D.P. Davis Properties, the company that sold the islands. Franklin O. Adams Jr. designed this house for him. It cost $40,000 and was finished in July 1926. It joined the National Register in 1989.',
    at: [-82.459383, 27.92418],
  },
  {
    slug: 'fire-station-17',
    title: 'Fire Station 17',
    address: '601 East Davis Boulevard',
    note: 'This is a working fire station. Keep the driveway clear.',
    text: 'The island’s firehouse was built in 1958, and one account has it opening in April 1959. Hurricane Helene put three feet of water in it in September 2024. Nearly a year later the crews were still working out of trailers, and the City was looking for $23 million to rebuild the station higher.',
    at: [-82.450059, 27.921617],
    shot: { asset: 'ast-9532', caption: 'The station in 1973, with the engines in their bays.', alt: 'A low fire station with two wide bays open and a fire engine standing in each' },
  },
]
