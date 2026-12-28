import type { TourStop } from '../types'

export const countryClub: TourStop = {
  slug: 'country-club',
  was: 11,
  title: 'The Lost Country Club',
  short: 'the lost country club',
  route: 'cart',
  fate: 'Demolished about 1966',
  why: 'People danced here under a roof that slid open, beside nine holes of golf. Both are gone under houses.',
  stand: {
    say: 'The sidewalk at the corner of Itasca and Luzon avenues.',
    facing: 'the houses across Itasca Avenue.',
    note: 'These are private homes. Look from the sidewalk.',
  },
  cues: [
    {
      title: 'Start with the houses across Itasca.',
      text: 'The clubhouse stood there, at this end of the block. The houses date from 1970 on, and nothing marks the spot. We placed it from an aerial of 1927, give or take a house.',
    },
    {
      title: 'Look along Luzon Avenue.',
      text: 'The front was on that side: five arches, a balcony over them, and a square tower at one end. Inside was the dance floor with the roof that slid open.',
      toward: [-82.45575, 27.92212],
      shot: 'ast-9520',
      detail: [18, 18, 58, 46],
    },
    {
      title: 'Turn left and look down Itasca Avenue.',
      text: 'The houses that close off the far end went up between 1940 and 1943, while people were still playing golf here. The Grand Canal runs behind them. On the second hole you had to hit over it.',
      toward: [-82.4552, 27.92083],
      shot: 'ast-13234',
    },
  ],
  hold: {
    shot: 'ast-9520',
    say: 'Hold this up to the houses across Itasca Avenue. The front you see here faced Luzon Avenue, the street on your right, so picture it turned partly away from you.',
  },
  shots: [
    {
      asset: 'ast-9520',
      caption: 'The clubhouse when it was new. Find the tower beside the row of arches, then look at the planting: young palms, small shrubs and nothing taller than the porch.',
      alt: 'A Mediterranean style clubhouse with a square tower beside five arches, a balcony above them, a wing at each end, a few people on the porch and young palms in front',
    },
    {
      asset: 'ast-13742',
      caption: 'Couples in Spanish costume at a party called La Verbena del Tabaco, in the walled patio. The top of the tower shows behind them.',
      alt: 'Couples dancing in a walled outdoor patio, the women in lace head scarves and ruffled skirts, with arched doors along the wall and a tower behind',
      note: 'The library gives only the year for this one. A companion picture says October 1928.',
    },
    {
      asset: 'ast-13226',
      caption: 'A game in July 1941. One man swings and the rest wait, including a small white dog.',
      alt: 'A man swinging a golf club at a tee while others wait on a bench and beside a golf bag, with a small white dog, a palm and a tile-roofed building at the right',
    },
    {
      asset: 'ast-13234',
      caption: 'A golfers’ footbridge over the canal in May 1955, a month after the course was divided into lots. Look for the survey stake at the lower right.',
      alt: 'A narrow footbridge crossing the canal between seawalls, with a tall tree and a wooden survey stake standing in the grass',
    },
    {
      asset: 'ast-4250',
      caption: 'The island in 1947. Past the airport, the smooth open strips are fairways. The dark curve through them is the trees along the Grand Canal.',
      alt: 'Aerial view of Davis Islands with the airport runways and the round basin in front, and open strips of golf course among the streets behind',
    },
    {
      asset: 'ast-13117',
      caption: 'Near the end. The sign on the lawn suggests a club, a church or a school.',
      alt: 'The clubhouse with the words The Islands and Restaurant on its wall and a large For Sale sign in front',
      note: 'The library dates this 1973. Other accounts have the building for sale in 1964 and gone by 1966, and County records put houses on the spot from 1970. The picture is probably older than its label.',
    },
  ],
  story: [
    'The roof opened. On a clear night it slid back over the dance floor and you danced under the stars. Photographs from January 1926 show the clubhouse finished, its tables set for dinner. It was a country club with everything but golf.',
    'The golf took almost three more years. A.W. Tillinghast, who had designed Winged Foot in New York, laid out nine holes here on flat new land with a canal in the way.',
    'The course opened on New Year’s Eve 1928 and closed on the last day of 1954. Four months later it was house lots. The clubhouse had by then been a nightclub, a restaurant and a ballet school, and it hung on alone for another ten years or so.',
  ],
  leave: 'One scrap is said to survive. The “19th Hole,” the little bar where a round of golf ended, is now somebody’s house. The historian who wrote that did not give the address, and neither can we.',
  more: {
    address: '501 Bosphorous Avenue, Tampa, FL 33606',
    history: [
      'The country club and its golf course were the largest amenity planned for Davis Islands, spread across the southern half of the island. Martin L. Hampton designed the two-story Mediterranean Revival clubhouse, with dining rooms, lounges and a retractable roof over the dance floor. The reported cost was $150,000.',
      'The usual address is 501 Bosphorous Avenue; one account has 455. We placed the building from a Burgert Brothers aerial of June 12, 1927 and from the County’s lot records. It stood at the north end of the block between Bosphorous and Itasca, at Luzon Avenue, where the houses on the ground now were built from 1970 on.',
      'Sources disagree on when it opened. Historians say December 1926, two months after D.P. Davis was lost at sea in October. Burgert Brothers photographs dated January 16 to 21, 1926 already show the building finished and its dining room set. The photographers numbered their negatives in order, and the numbers on these fall among others from that same month, so we go with the photographs.',
      'Stone and Webster, the firm that took over the islands after Davis, began the golf course in late January 1927. Tillinghast’s nine holes measured 3,060 yards. The Grand Canal, about 100 feet wide, cut across the second hole and guarded the first green and the third fairway. The opening ran through New Year’s Eve, December 31, 1928, and a members’ tournament followed on January 1, 1929.',
      'The Florida Supreme Court told the end of the story in Burnham v. Davis Islands, Inc. (1956). It wrote that Davis Islands, Inc. ran the course until December 31, 1954 and recorded a plat dividing it into lots on April 29, 1955, and it found that the City never took possession. The historian Rodney Kite-Powell writes that the City owned the course by the early 1950s.',
      'The new lots were the Byars-Thompson addition, and the ranch houses and other modern houses built on them from 1957 on cover the old fairways.',
      'The clubhouse became quarters for the Florida Defense Force in 1942, the Club Copacabana in 1947, the Islands Terrace Restaurant in 1948 and a ballet school in 1952. Its last name is given as the Davis Memorial Building in one account and the Davis Municipal Building in another. Old Tampa Photos says that it was put up for sale in 1964, found no taker, and was demolished in 1966.',
    ],
    sources: [
      { title: 'Rodney Kite-Powell, Davis Islands Golf Course', href: 'https://dicivic.org/davis-islands-golf-course' },
      { title: 'Chip Weiner, Davis Islands Country Club, Old Tampa Photos', href: 'https://www.oldtampaphotos.com/davis-islands-country-club' },
      { title: 'Burnham v. Davis Islands, Inc., 87 So. 2d 97 (Florida Supreme Court, 1956)', href: 'https://www.courtlistener.com/opinion/1934163/burnham-v-davis-islands-incorporated/' },
      { title: 'Burgert Brothers photographs, Tampa-Hillsborough County Public Library System', href: 'https://digitalcollections.hcplc.org/digital/collection/p15391coll1' },
      { title: 'Hillsborough County parcel records', href: 'https://maps.hillsboroughcounty.org/arcgis/rest/services/InfoLayers/HC_Parcels/FeatureServer/0' },
      { title: 'National Park Service, Winged Foot Golf Club', href: 'https://www.nps.gov/places/winged-foot-golf-club.htm' },
    ],
  },
  audio: [
    'You are at the corner of Itasca and Luzon avenues. Face the houses across Itasca.',
    'The country club stood there. It had a square tower, a row of arches, and a roof over the dance floor that could be rolled back on a good night. The front looked out on Luzon Avenue, the street on your right. Nothing marks the place now. The houses went up from nineteen seventy on.',
    'Turn left and look down Itasca Avenue to the far end. Behind the houses down there runs the Grand Canal, about a hundred feet wide. In nineteen twenty-eight it became a golf hazard. A famous designer, A. W. Tillinghast, laid out nine holes on this end of the island. On the second one, you hit your ball over that water or you lost it.',
    'People played here until the last day of nineteen fifty-four. By the end of the next May there were survey stakes in the grass.',
    'The clubhouse held on a little longer. After the war it was a nightclub called the Copacabana. Later it was a ballet school. In the sixties a for sale sign went up on the lawn, suggesting a club, a church or a school. Nobody took it up. The building came down around nineteen sixty-six.',
  ],
}
