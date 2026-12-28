import type { TourStop } from '../types'

export const tampaGeneral: TourStop = {
  slug: 'tampa-general',
  was: 2,
  title: 'Tampa General Hospital',
  short: 'Tampa General',
  route: 'both',
  fate: 'Open since 1927, still growing',
  why: 'This big hospital stands about six feet above the bay. When a hurricane comes, it puts up a wall.',
  stand: {
    say: 'The far edge of the little garden, with the garden behind you and the hospital across the driveway. Stay out of the driveway itself. Ambulances use it.',
    facing: 'the front of the hospital, across the driveway.',
  },
  cues: [
    {
      title: 'Look at the ground floor.',
      text: 'Nothing critical was put on it. This part of the hospital opened in 2007, with the emergency room one floor up and parking underneath. The ground here is about six feet above the bay.',
    },
    {
      title: 'Follow the ramp up.',
      text: 'A road climbs along the front of the building to the second floor. The emergency entrance is above the street, which helps on the days when the bay is in it.',
      toward: [-82.460174, 27.937465],
    },
    {
      title: 'Turn around and look up.',
      text: 'The concrete road in the air comes straight off the bridge. It has brought hospital traffic in over the top of Davis Boulevard since 1966.',
      toward: [-82.4598, 27.93701],
    },
  ],
  pair: {
    then: 'ast-9306',
    now: 'ast-9308',
    say: 'Both look at the hospital from across the water, the second from a little farther around. Find the tall slab with the bent front, then the smokestack to the left of it. The smokestack belongs to the hospital of 1927. In 2009 it was still there, behind a newer yellow building.',
  },
  shots: [
    {
      asset: 'ast-9310',
      caption: 'The building in front of you, seen from Bayshore in 2023. Look at the concrete legs it stands on, with ambulances and cars parked at their feet.',
      alt: 'A long, curved hospital building in tan, yellow and pink, raised on tall concrete columns behind a seawall, with a bridge at the right',
    },
    {
      asset: 'ast-9301',
      caption: 'The first hospital going up. The right end already has its arches. At the left end the top floors are still a bare frame.',
      alt: 'A long building of several stories under construction on open ground, with two wooden hoist towers in front, a smokestack at the right and unfinished top floors at the left',
    },
    {
      asset: 'ast-9302',
      caption: 'Finished, a few weeks before it opened. Downtown is at the left, just across the water.',
      alt: 'A long hospital with tall arches at each end, seen across a planted parkway with a lamp post and one parked car, and the skyline of downtown in the distance',
    },
    {
      asset: 'ast-9307',
      caption: 'A three-masted ship tied up at the hospital’s seawall, as if it had an appointment. The new wing is at the left and the old building, with its tile roofs, is at the right.',
      alt: 'A sailing ship with three masts moored at a seawall in front of a tall, plain new hospital wing and a lower, older building with tiled roofs',
      note: 'The ship is probably the pirate ship of Tampa’s Gasparilla festival. A library photograph of 1954 shows it docked off Davis Islands.',
    },
    {
      asset: 'ast-9306',
      caption: 'The new wing from the Platt Street Bridge. The old hospital shows on both sides of it.',
      alt: 'A tall hospital wing with a slightly bent front stands at a seawall, with an older, lower building behind it on both sides and a smokestack at the left',
    },
    {
      asset: 'ast-9308',
      caption: 'The same waterfront in 2009, in color. Look behind the yellow building for the smokestack and the little tiled tower of 1927.',
      alt: 'Hospital buildings of tan and yellow along a seawall, with a brick smokestack rising behind them and a small motorboat in the channel',
    },
  ],
  story: [
    'On Labor Day weekend of 1985, with Hurricane Elena stalled in the Gulf, this hospital sent its patients off the island. They went by ambulance, by city bus and by police car. The city had built its hospital on a low island in the bay in 1927, and every patient had to go out over a bridge.',
    'In 2024 two hurricanes came thirteen days apart, and the hospital stayed open. Before each storm, crews stood up a temporary wall around the main buildings, about a thousand feet of it. Helene put the bay into the island’s streets. The hospital reported that the wall kept it out.',
    'They are still building. As of December 2026, a thirteen-story tower is going up at the tip, due to open in 2028.',
  ],
  leave: 'A map of 1921 shows a small natural island about here. People called it Little Grassy. The city bought it for a park that year, after a vote that went 694 to 692.',
  more: {
    address: '1 Tampa General Circle, Tampa, FL 33606',
    history: [
      'The hospital was a project of the City of Tampa, and not something D. P. Davis built to sell lots. Davis deeded the site, and a bond issue of $1 million was approved on March 19, 1925. Construction began on March 30, 1926. It opened in November 1927 as Tampa Municipal Hospital, with the Gordon Keller School of Nursing beside it. Sources give it 180, 186 or 250 beds at the start.',
      'It took the name Tampa General in 1956. The tall wing on the channel was new in 1958. The West Pavilion opened in 1986, the year the state named it a Level I trauma center. The helicopter service began in 1989, a children’s center opened in the East Pavilion in 1992, and the Bayshore Pavilion, the part in front of you, opened from 2007 on. Two helipads were added to its roof in 2024.',
      'The first hospital was never torn down. You cannot see it from here, because newer wings surround it, but its long tiled roofs show in the aerial photograph of January 2023, and the county’s records date the oldest part of the complex to 1927.',
      'The bay, the mouth of the Hillsborough River and Seddon Channel surround the hospital on three sides, with Garrison Channel opening across the water. The government map of 1921 has a natural island of about 19 acres at this end, though a map that old can be laid over today’s only to within about fifty yards. A history of the island says voters agreed to buy it for a park in June 1920, 694 to 692, and that the city paid Mary E. Brown $25,000 for it on May 9, 1921. In 1927 the island’s newspaper still put the hospital in the northeast part of Marjorie Park. The hospital is licensed for 982 beds and covers more than 1.75 million square feet. It is the Tampa Bay region’s main Level I trauma center, and a teaching hospital.',
      'About 800 patients stayed through Hurricane Irma in 2017. The hospital bought its AquaFence flood barrier in 2019 and used it for Helene and Milton in the fall of 2024. Accounts of the height of the water differ. A 16,000 square foot energy plant, finished in 2022, stands 33 feet above sea level. As of July 2026, Fox 13 reported upgrades to the storm drains and to the barrier. One history of the island adds that the main generator was moved out of the basement after Elena.',
      'The new building is the Taneja Surgical, Neuroscience and Transplant Tower: 13 stories, 565,000 square feet, 144 beds and 31 operating suites. Work began on April 15, 2024, where a rehabilitation center had stood, and the frame was topped out in April 2026. As of December 2026, it is due to open in 2028. It is probably hidden from this spot.',
    ],
    sources: [
      { title: 'History of Tampa General Hospital', href: 'https://www.tgh.org/about-tgh/tgh-history' },
      { title: 'FEMA, Tampa General Hospital’s Deployable Flood Barrier During Hurricanes Helene and Milton', href: 'https://www.fema.gov/case-study/tampa-general-hospitals-implementation-deployable-flood-barrier-during-hurricanes-helene' },
      { title: 'AquaFence, Tampa General Hospital', href: 'https://www.aquafence.com/post/tampa-general-hospital-tampa-bay-florida' },
      { title: 'Fox 13, Tampa General’s flood barrier upgrades, July 2026', href: 'https://www.fox13news.com/news/tampa-general-hurricane-defense-aquafence-upgrades' },
      { title: 'Tampa General Hospital, Taneja Tower', href: 'https://www.tgh.org/taneja-tower' },
      { title: 'Groundbreak, Taneja Tower tops out, 2026', href: 'https://www.groundbreak.city/tampa/tgh-taneja-tower-tops-out-tampa-general-circle' },
      { title: 'Howling Storm Batters Florida, Stalls in Gulf, Los Angeles Times, September 1, 1985', href: 'https://www.latimes.com/archives/la-xpm-1985-09-01-mn-25669-story.html' },
      { title: 'At Tampa Hospital in Evacuation Zone, 800 Patients and Staff Ride Out Irma, The Weather Channel, 2017', href: 'https://weather.com/storms/hurricane/news/hurricane-irma-tampa-hospital-evacuation-zone' },
      { title: 'Wikipedia, Tampa General Hospital', href: 'https://en.wikipedia.org/wiki/Tampa_General_Hospital' },
      { title: 'Modulo, Tampa General Hospital, Bayshore Pavilion', href: 'https://modulo.net/en/realizzazioni/tampa-general-hospital-bayshore-pavilion' },
      { title: 'Life on Davis Islands, November 2, 1927', href: 'https://digitalcommons.usf.edu/periodicals/15/' },
      { title: 'David Paul Davis’ Unfulfilled Dream: Davis Islands from October 1926 Until the Crash of 1929, Sunland Tribune', href: 'https://digitalcommons.usf.edu/sunlandtribune/vol25/iss1/11' },
      { title: 'U.S. Geological Survey, historical maps of Tampa', href: 'https://ngmdb.usgs.gov/topoview/' },
      { title: 'Burgert Brothers photographs, Tampa-Hillsborough County Public Library System', href: 'https://digitalcollections.hcplc.org/digital/collection/p15391coll1' },
    ],
  },
  audio: [
    'You are at the edge of a small garden, across the driveway from Tampa General Hospital. Face the hospital. Please stay out of the driveway, because ambulances use it.',
    'Look at the ground floor first. There is less on it than you would expect. When this part opened, in two thousand seven, the emergency room went one floor up, and the cars went underneath. The bay is a minute’s walk away, and the ground here is only about six feet above it.',
    'Now follow the ramp that climbs along the front of the building. It takes ambulances up to the emergency room.',
    'Then turn around and look up. That concrete road in the air comes off the bridge, and it carries hospital traffic over the top of the boulevard.',
    'In nineteen eighty-five, with Hurricane Elena close by, the hospital sent its patients off the island, some of them in city buses. In twenty twenty-four, through Helene and then Milton, it stayed open. Before each storm, crews had put up a temporary wall around the main buildings.',
    'The first hospital, from nineteen twenty-seven, is still in there somewhere. You cannot see it from here. Nobody tore it down. They kept building around it.',
  ],
}
