import type { TourStop } from '../types'

export const aegeanAvenue: TourStop = {
  slug: 'aegean-avenue',
  was: 5,
  title: 'The Show Home and the Empty Lot',
  short: 'Aegean Avenue',
  route: 'both',
  fate: 'One house standing, one gone after Helene',
  why: 'The island’s developer lived where the empty lot is. The house beside it was built to sell the rest.',
  stand: {
    say: 'The east sidewalk of Aegean Avenue, across the street from number 36.',
    facing: 'the low front of number 36, with a strip of tile along its edge.',
    note: 'Number 36 is a private home, and the empty lot beside it is private too. Stay on the sidewalk.',
  },
  cues: [
    {
      title: 'Start with the holes in the wall.',
      text: 'Beside the front door is a grille of small round openings that let the air through. It is in the photograph of March 1926, and it was still there in 2007.',
      toward: [-82.459312, 27.934447],
      shot: 'ast-13495',
    },
    {
      title: 'Look over the roof.',
      text: 'The tile is only a strip along the street. Behind it the house is a plain box with a flat top. It was built to be looked at from where you are.',
      shot: 'ast-13495',
    },
    {
      title: 'Now the empty lot.',
      text: 'D.P. Davis lived here. His house had a small square tower on top and a long low wing of arches that came out toward the street, next to number 36. As of December 2026 there is nothing on the lot.',
      toward: [-82.4594, 27.93465],
      shot: 'ast-13495',
    },
  ],
  hold: {
    shot: 'ast-13495',
    say: 'Find number 36 in the middle, by the grille beside its door. Then find the little square tower and the row of arches just to the right. Look up, and that is the gap.',
  },
  shots: [
    {
      asset: 'ast-13495',
      caption: 'Three houses on the far side of the street. The low one in the middle is number 36. The one with the little tower and the arches was Davis’s.',
      alt: 'Three stucco houses in a row on a new street: a two-story one at the left, a low one with a tiled edge in the middle, and one with a small square tower and a long arcade at the right, with a round palm on the lawn in front',
      note: 'The library names the street and not the houses. They were matched by their shapes and the order of the lots.',
    },
    {
      asset: 'ast-13270',
      caption: 'The view from the lawn of the sales office. Just left of the flagpole, number 36 is still a shell. Davis’s house, with the little tower, is just right of it.',
      alt: 'A flagpole on a lawn with a curving sidewalk, and new stucco houses across the street, one of them unfinished',
      note: 'Matched by shape, like the picture before it.',
    },
    {
      asset: 'ast-13485',
      caption: 'Aegean Avenue two years later, with awnings on nearly every window. The little tower is behind the second house at the left.',
      alt: 'A residential street of two-story and one-story stucco houses with striped awnings, parked cars, a fire hydrant, and large apartment buildings at the far end',
    },
    {
      asset: 'ast-13352',
      caption: 'The neighborhood from the roof of the Spanish Apartments. The sales office with its round tower was right across the street from the officers’ houses.',
      alt: 'A view over tiled roofs: a house in the foreground, a curving street, the sales office with a round tower beyond it, and the Palace of Florence and the Mirasol in the distance',
    },
  ],
  story: [
    'The company expected its officers to live where buyers could see them do it. Lauriston Moore, one of those officers, moved into number 36 in 1925. It was a show home, and Moore stayed until 1944.',
    'The neighbor was the boss. D.P. Davis was living next door with his two sons by August 1925, and he moved to a bigger house the next May. The one he left behind outlasted him by ninety-eight years.',
    'Then Hurricane Helene pushed the bay over nearly the whole island on the night of September 26, 2024. Eight weeks later there was a permit to take Davis’s house down. One estimate puts a little over two feet of water on both of these lots. One of them still has a house.',
  ],
  leave: 'The Davis family has kept a photograph of the lost house. Somebody wrote “home” on the back of it.',
  more: {
    address: '36 Aegean Avenue and the lot at 32 Aegean Avenue, Tampa, FL 33606',
    history: [
      'Number 36 is the Lauriston G. Moore Model Residence. Its permit of 1925 gives a cost of $15,000. Martin L. Hampton designed it and the Logan Brothers Construction Company built it. It was photographed for the Tampa Tribune on June 9, 1925. Its entrance surround has been described as Plateresque, an ornamental Spanish style.',
      'Moore was an officer of D.P. Davis Properties and later vice president of Davis Islands, Inc. The company’s policy was that its officers should live on the island, so the house served as a model home and as Moore’s own. It was listed in the National Register of Historic Places on November 13, 1989 (number 89001964).',
      'Most houses on the island were not built by the company. It sold about 3,500 lots to private buyers and to builders, which is what makes these two addresses unusual. They went up early, close together, and close to the sales office.',
      'Number 32 was Davis’s first house on the island. No record found so far names its architect or its builder. He lived there by August 1925 and moved to 116 West Davis Boulevard in May 1926. The historian Rodney Kite-Powell has argued that number 32 was his real home here.',
      'The City issued a permit for full demolition of number 32 on November 21, 2024 (BDE-25-0443915). That is the date of the permit. A public property record shows the work signed off on January 6, 2025. As of December 2026 the County lists 0.35 acre of vacant residential land.',
      'From September 26, 2024 to December 16, 2026, 185 lots on Davis Islands received a permit for full demolition. Not every permit names the storm, and a permit is not a finished demolition.',
      'The nearest tide gauge, across the bay at East Bay, peaked at 12:42 in the morning on September 27, 2024. The depth of water on these two lots is this project’s estimate, from that reading and a survey of the ground. Nobody measured it at the door.',
    ],
    sources: [
      { title: 'National Register of Historic Places Registration Form, House at 36 Aegean Avenue, 1989', href: 'https://npgallery.nps.gov/NRHP/GetAsset/NRHP/89001964_text' },
      { title: 'National Register of Historic Places Registration Form, House at 116 West Davis Boulevard, 1989', href: 'https://npgallery.nps.gov/NRHP/GetAsset/NRHP/89000973_text' },
      { title: 'National Register study, Mediterranean Revival Style Buildings of Davis Islands', href: 'https://npgallery.nps.gov/NRHP/GetAsset/NRHP/64500118_text' },
      { title: 'Rodney Kite-Powell, The Davis Family Today', href: 'https://dicivic.org/the-davis-family-today' },
      { title: 'Rodney Kite-Powell on the history of Davis Islands, Tampa Magazine', href: 'https://tampamagazines.com/davis-islands-history/' },
      { title: 'City of Tampa Vulnerability Assessment Report, 2025', href: 'https://www.tampa.gov/sites/default/files/document/2025/cot_vulnerability_assessment_report.pdf' },
      { title: 'National Hurricane Center, Tropical Cyclone Report on Hurricane Helene', href: 'https://www.nhc.noaa.gov/data/tcr/AL092024_Helene.pdf' },
      { title: 'Property record for 32 Aegean Avenue, Redfin', href: 'https://www.redfin.com/FL/Tampa/32-Aegean-Ave-33606/home/47343617' },
      { title: 'Storms and rebuilding on Davis Islands, on this site', href: '/storms' },
      { title: 'Burgert Brothers photographs, Tampa-Hillsborough County Public Library System', href: 'https://digitalcollections.hcplc.org/digital/collection/p15391coll1' },
    ],
  },
  audio: [
    'You are on the east sidewalk of Aegean Avenue. Face number thirty-six, the low house with the strip of tile along its front. It is a private home, so look from here.',
    'Start beside the front door, with the small round holes in the wall. They let the air through. They are in a photograph from March of nineteen twenty-six.',
    'Now look over the roof. The tile stops a little way back, and behind it the house is a plain box. It was a show home, and all of the showing was done on your side.',
    'One of the company’s officers, Lauriston Moore, lived in it for close to twenty years. The company wanted buyers to see that somebody had gone first.',
    'Now look at the empty lot, to the right of the house. David Paul Davis lived there with his two sons while the dredges were still building the island. His house had a little square tower on top, and a row of arches reaching toward the street.',
    'It stood for ninety-nine years. In September of twenty twenty-four Hurricane Helene brought the bay in over the seawalls, and by the next January the house was gone. Number thirty-six had about the same water around it, by the best estimate, and it is still here.',
  ],
}
