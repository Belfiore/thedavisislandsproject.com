import type { TourStop } from '../types'

export const royJenkinsPool: TourStop = {
  slug: 'roy-jenkins-pool',
  was: 17,
  title: 'Roy Jenkins Pool',
  short: 'Roy Jenkins Pool',
  route: 'both',
  fate: 'Built in 1929, open again since July 2025',
  why: 'A public pool with its deck on the second floor. In 2024 the bay got in anyway.',
  stand: {
    say: 'The sidewalk on the water side of Columbia Drive, with the marina behind you. The pool building is across the street.',
    facing: 'the long wall of the pool building.',
  },
  cues: [
    {
      title: 'Look at the long wall.',
      text: 'You cannot see any water from here, because the deck is up on top of that wall. The changing rooms were underneath it. That upstairs deck has been there since 1929.',
      toward: [-82.45462, 27.92939],
      shot: 'ast-13274',
    },
    {
      title: 'Find the tile roof at the near end.',
      text: 'It covers a strip of shade at the end of the deck. In the picture from 1929 it is at the far end of the water, past the divers.',
      toward: [-82.4549, 27.92944],
      shot: 'ast-13277',
      detail: [3, 20, 40, 34],
    },
    {
      title: 'Turn around and look at the marina.',
      text: 'See how little there is between the water and the street. Hurricane Helene brought it across in September 2024. The upstairs deck did not keep the pumps, the filters or the elevator dry.',
      toward: [-82.4544, 27.9301],
    },
  ],
  shots: [
    {
      asset: 'ast-13277',
      caption: 'The pool in its first year. Three people are up on the high board. The one in the middle is looking down.',
      alt: 'Divers in dark bathing suits on a high board above a large outdoor pool, with a tile-roofed shelter at the far end and hotels beyond',
    },
    {
      asset: 'ast-12007',
      caption: 'The way in, from the garden. Look above the wall, between the second flagpole and the tower at the right, for a diver waiting on the board.',
      alt: 'A garden with a round flower bed in front of a stucco gateway between two small tile-roofed towers, with the figure of a diver standing above the wall',
    },
    {
      asset: 'ast-13273',
      caption: 'A swim meet in February. The swimmers are in the water, and nearly everybody else is in a coat.',
      alt: 'Crowds in coats and hats line the upper deck of a pool while swimmers race below, with two tile-roofed towers and flags behind',
    },
    {
      asset: 'ast-13274',
      caption: 'A June day after the war. Find the diver in mid-air, then the crowd along the deck.',
      alt: 'People in bathing suits and summer clothes sit on the deck beside a crowded pool while a diver is in mid-air',
    },
    {
      asset: 'ast-13275',
      caption: 'The deck in 1930. The arch of pipe by the gate looks like a shower, for rinsing off before you got in. The building with the small square tower beyond the far end is the Palmerin Hotel.',
      alt: 'A long pool with swimmers and divers, railings, tall lamps and a tile-roofed shelter at the far end, with a hotel behind it',
    },
  ],
  story: [
    'In September 1929 the Tampa Morning Tribune promised that people would be swimming here in water “pure enough to drink.” The stock market crashed the next month. The pool had cost the island’s developers $75,000, and it was one of the last big things they paid for.',
    'On the way to the deck you went through showers and a basin of running water. The basin was there to wash your feet and to discourage street shoes.',
    'It was the Davis Islands pool until 1965, when the city named it for Roy Jenkins. He had spent eleven years as an official at the Tampa Invitational Swim Meet. In 2023 the city counted 28,880 visits. The next year Hurricane Helene closed it for nine months.',
  ],
  leave: 'Look left along the wall to the far end. The way in is there, between two small towers with tile roofs, the ones in the garden picture from 1932. If you cross for a closer look, find the steel swimmers on the gates, and then come back to this side.',
  more: {
    address: '154 Columbia Drive, Tampa, FL 33606',
    history: [
      'Davis Islands, Inc., the company that had taken over the development in 1926, built the Davis Islands Swimming Pool in 1929 for $75,000. It was nicknamed the Roman Pool. Franklin O. Adams Jr. designed it in the Mediterranean Revival style, with a two-story bathhouse and a garden. Of Tampa’s public pools of the time, only the one at Temple Terrace was thought its equal, and that one is gone.',
      'Rodney Kite-Powell describes a larger plan, with a children’s pool and a second, sunken pool to the south, and changing rooms for 400 people. Most of it was never built. Metal lockers replaced the wooden ones in the plan.',
      'The insurance map of 1931 calls it fireproof, with a concrete frame, locker rooms on two sides and a pump room.',
      'Roy E. Jenkins was an honorary director of the Greater Tampa Swimming Association, known across the South for teaching young people water safety. The City’s date for the naming is 1965. Another account says 1964.',
      'The pool closed in 2008 (one account says 2009), after a federal law on drain covers, and did not open again until 2014. The City made it a local landmark in 2010. When it reopened it had two pools inside the old walls, the 1929 upstairs deck and a new elevator. The City paid about $2.5 million, and the Davis Islands Civic Association added $500,000.',
      'The steel swimmers on the two gates are by Ray Nager. The tile swimmer by the elevator, Swimming with the Wind, is by Celso Gonzalez and Roberto Biaggi.',
      'Hurricane Helene flooded the building in September 2024. This site’s flood model puts about two feet of water on the ground here. The City replaced pumps, filters, air conditioning, drywall and the elevator, for more than $600,000, and reopened the pool on July 9, 2025.',
      'We have not found a record of who was allowed to swim here in the early decades, or of when that changed. If you have one, we would like to see it.',
      'As of December 2026 the City lists the pool as open. Hours change with the season, so check the City’s pool page before you bring a towel.',
    ],
    sources: [
      { title: 'City of Tampa, Roy Jenkins Pool Reopens, July 9, 2025', href: 'https://www.tampa.gov/news/2025-07/roy-jenkins-pool-reopens-hurricane-repairs-update-170466' },
      { title: 'City of Tampa, pool facilities and hours', href: 'https://www.tampa.gov/parks-and-recreation/activities-recreation/aquatics/pool-facilities' },
      { title: 'Rodney Kite-Powell, The Davis Islands Swimming Pool', href: 'https://dicivic.org/davis-islands-swimming-pool' },
      { title: 'Chip Weiner, Davis Islands Swimming Pool (Old Tampa Photos)', href: 'https://www.oldtampaphotos.com/davis-islands-swimming-pool' },
      { title: 'City of Tampa Art Programs, Roy Jenkins Pool', href: 'https://www.tampa.gov/sites/default/files/content/files/migrated/roy_jenkins-cero_plus_nager.pdf' },
      { title: 'City of Tampa Historic Preservation Designations Book, 2024', href: 'https://apps.tampagov.net/DepartmentPDFs/162381/city-of-tampa-designations-book-final-2024/index.html' },
      { title: 'Sanborn Map Company, Insurance Maps of Tampa, 1931', href: 'https://ufdc.ufl.edu/AA00041226/00001' },
    ],
  },
  audio: [
    'Stand on the water side of Columbia Drive, with the marina behind you. Face the long wall across the street.',
    'That is a swimming pool, and you cannot see a drop of it. The deck is on the second floor. The changing rooms were at street level, underneath. It was built that way in 1929.',
    'Look for the tile roof at the near end. It covers a strip of shade beside the pool. At a swim meet one February the deck was packed, and nearly everybody but the swimmers was in a coat.',
    'Now turn around, and look at how close the marina is. In September of 2024, Hurricane Helene pushed that water over the road and into the building. Having the deck upstairs did not help. The pumps, the filters and the elevator all had to be replaced.',
    'The repairs took nine months and more than six hundred thousand dollars. In July of 2025 people were back in the water. If the pool is open while you are here, listen. You may hear it from this side of the street.',
  ],
}
