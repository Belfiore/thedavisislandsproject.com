import type { TourStop } from '../types'

export const administrationBuilding: TourStop = {
  slug: 'administration-building',
  was: 4,
  title: 'The Davis Islands Sales Office',
  short: 'the old sales office',
  route: 'both',
  fate: 'Open by March 1925, now a preschool',
  why: 'The company that made and sold the island worked in this low building. Preschoolers have it now.',
  stand: {
    say: 'The sidewalk across Davis Boulevard from number 30, the Seaborn Day School, a few steps toward the bridge from its front door. If an oak hides the round tower, keep going until you can see it.',
    facing: 'the front of the low building, with the round tower at its corner.',
    note: 'This is a working school. Stay on this side of the street, and keep the children out of your pictures.',
  },
  cues: [
    {
      title: 'Find the round tower.',
      text: 'In 1926 you could see straight through the ring of arches under its pointed roof. A stair climbed to them on the outside of the building, and an arched door opened at the foot of the tower.',
      toward: [-82.45881, 27.93489],
      shot: 'ast-13269',
      detail: [42, 16, 30, 32],
    },
    {
      title: 'Follow the row of round awnings.',
      text: 'An aerial photograph of 2023 shows five of them along this front, in blue. The company’s lounge was most likely behind them. It had five tall glass doors in a row, a fireplace, and wicker sofas for thinking it over.',
      shot: 'ast-13260',
    },
    {
      title: 'Look at the ground by the corner.',
      text: 'It was a lawn with a flagpole when a newsreel crew set up a camera there in the spring of 1926. It was a playground with a blue shade sail in the aerial of 2023.',
      toward: [-82.45893, 27.93499],
      shot: 'ast-9522',
      detail: [8, 36, 54, 56],
    },
  ],
  hold: {
    shot: 'ast-13269',
    say: 'This was taken from your side of the boulevard. Line up the tower first, then the row of awnings beside it. The street was brick, and one car had it to itself.',
  },
  shots: [
    {
      asset: 'ast-13269',
      caption: 'The front of the sales office. Look for the arches that cross each other under the tower roof, and for the stairs that go up beside it.',
      alt: 'A low stucco building with a round tower under a cone of tile, a row of arched doors with striped awnings to the left of it, and one car parked on a wide brick street',
    },
    {
      asset: 'ast-9522',
      caption: 'A newsreel crew on the lawn beside the tower. One of them is pointing at something outside the picture.',
      alt: 'Three men beside a movie camera on a tripod, on a lawn in front of the round tower, with the tall tower of the Palace of Florence behind them',
      note: 'Some copies are labeled 1925. The library’s record says April 1, 1926, and the Palace of Florence in the background is finished.',
    },
    {
      asset: 'ast-13264',
      caption: 'The room at the back, set up for an audience. The white roller on the far wall is a screen.',
      alt: 'Rows of wooden folding chairs in a room with a curved end wall, tall windows under arches, potted palms, and a rolled-up projection screen',
    },
    {
      asset: 'ast-13260',
      caption: 'The lounge, with desks along the glass doors and nobody at them.',
      alt: 'A large room with a beamed ceiling, wicker sofas and armchairs, a fireplace at the end, and a row of tall arched glass doors',
    },
    {
      asset: 'ast-13570',
      caption: 'The corner after a tennis tournament. The man in the white cap, out in the road, looks like a policeman. The round tower is beyond the cars.',
      alt: 'Lines of 1920s cars jammed at a street corner with a man in a white cap standing in the road, the round tower and a flagpole behind them, and the Palace of Florence in scaffolding',
    },
  ],
  story: [
    'In October 1925 the last lots on the island went so fast that more than eight million dollars in checks had to be sent back to people who were too late. That is what the newspapers printed, anyway.',
    'The trouble was the money that stayed. A buyer paid a fifth of the price in cash and signed notes for the rest. When the next payments came due in 1926, Davis expected about four million dollars. By one historian’s account, less than thirty thousand came in.',
    'The offices moved out in 1930, and a school moved into the lounge, the dining room and the auditorium. As of December 2026 it is the Seaborn Day School.',
  ],
  leave: 'The back of the building, on the Aegean Avenue side, swells out in a half circle. That was the end wall of the auditorium, where the screen hung.',
  more: {
    address: '30 Davis Boulevard, Tampa, FL 33606 (number 32 in the 1920s)',
    history: [
      'This was the Administration Building of D.P. Davis Properties. It was working by March 1, 1925, and it cost $50,000. Buyers crossed the temporary bridge from Bayshore and came here to study the plats, hear the sales talk and sign contracts, while dredges were still at work on the southern flats.',
      'The first lots were not sold here. They were sold on October 4, 1924 at the company’s office downtown, at 502 Franklin Street, before this building was open.',
      'Lots were sold on contracts, with 20 percent paid in cash and notes for the rest. The figure of $8,250,000 in returned checks was printed in the Evening Star of Washington on October 21, 1925, and other accounts round it to $8 million. The $4 million that Davis expected in 1926, and the less than $30,000 that arrived, come from the historian James Covington. A National Register study gives the same two figures as Davis’s share of the profits, so what they measure is not settled.',
      'Newsreel crews filmed in front of the building to advertise the island around the country. By 1926 real estate sales had collapsed across Florida. A company organized by Stone and Webster took the island over that August, and Davis left for Europe in October.',
      'The new company, Davis Islands, Inc., moved its offices to the Bay Isle Commercial Building on East Davis Boulevard in 1930, and a Seaborn school took this building. An insurance map of 1931 labels it “Sea Born Academy.” The present Seaborn Day School dates its own beginning to 1981, so whether one school has been here ever since is not settled.',
      'The County gives the building 4,861 square feet and one story. The photograph of November 1926 shows a two-story part at the left. Whether that was a wing that has gone or the house next door is not settled.',
    ],
    sources: [
      { title: 'James W. Covington, The Story of Davis Islands, 1924 to 1926, Sunland Tribune', href: 'https://digitalcommons.usf.edu/sunlandtribune/vol4/iss1/5' },
      { title: 'Rodney Kite-Powell, David Paul Davis’ Unfulfilled Dream, Sunland Tribune', href: 'https://digitalcommons.usf.edu/sunlandtribune/vol25/iss1/11' },
      { title: 'Evening Star, Washington, October 21, 1925, page 11', href: 'https://www.loc.gov/resource/sn83045462/1925-10-21/ed-1/?sp=11' },
      { title: 'Hurst v. D.P. Davis Properties, on how the lots were sold', href: 'https://www.courtlistener.com/opinion/6960893/hurst-v-d-p-davis-properties/' },
      { title: 'National Register study, Mediterranean Revival Style Buildings of Davis Islands', href: 'https://npgallery.nps.gov/NRHP/GetAsset/NRHP/64500118_text' },
      { title: 'Seaborn Day School', href: 'https://www.seaborndayschool.org/' },
      { title: 'Hillsborough County Property Appraiser, parcel records', href: 'https://downloads.hcpafl.org/' },
      { title: 'The newsreel photograph in the County library, dated April 1, 1926', href: 'https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/4286' },
      { title: 'Burgert Brothers photographs, Tampa-Hillsborough County Public Library System', href: 'https://digitalcollections.hcplc.org/digital/collection/p15391coll1' },
    ],
  },
  audio: [
    'You are on the sidewalk across Davis Boulevard from the Seaborn Day School. Face the low building and find the round tower with the pointed tile roof. If an oak is in the way, move a little toward the bridge.',
    'David Paul Davis made this island, and his company sold it from here. The place was open by March of nineteen twenty-five, while dredges were still at work on the south end.',
    'Follow the front of the building away from the tower, along the round awnings. The lounge was most likely in there. The company put out wicker sofas, hung a row of chandeliers, and set desks beside the glass doors.',
    'At the back was a room with rows of folding chairs and a screen on the end wall.',
    'Now look at the ground by the corner. In the spring of nineteen twenty-six a newsreel crew stood there with a camera on three legs, filming the island to advertise it around the country. By the end of that summer another company was running the place.',
    'A school moved in a few years later, and there is a school in it today. The people who go in on weekday mornings are a good deal shorter now, and nobody asks them for twenty percent down.',
  ],
}
