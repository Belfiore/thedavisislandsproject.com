import type { TourStop } from '../types'

export const villaDeLeon: TourStop = {
  slug: 'villa-de-leon',
  was: 3,
  title: 'Villa de Leon',
  short: 'Villa de Leon',
  route: 'both',
  fate: 'Standing since 1925, still apartments',
  why: 'The sign out front promised “Spanish type apartments.” The ground under it was a few months old.',
  stand: {
    say: 'The sidewalk of Davis Boulevard, just before the crosswalk, across the street from the stucco apartment building at number 16.',
    facing: 'the side of the building, straight across the street.',
    note: 'These are private apartments. Enjoy them from the sidewalk, and do not go through the gates.',
  },
  cues: [
    {
      title: 'Start with the plain wall.',
      text: 'A flat top, a few windows, hardly any Spain. This is only the side. The building keeps its face for people coming off the bridge.',
      shot: 'ast-13399',
    },
    {
      title: 'Follow the roofs toward the corner.',
      text: 'They step down, and there the clay tile begins: a gable, then a low square tower with a tile cap. Seen from the air, most of the roof behind them is flat.',
      toward: [-82.459615, 27.93567],
      shot: 'ast-13396',
    },
    {
      title: 'Find the gates under the trees.',
      text: 'The court behind them opens at an angle to both streets. Follow that angle and you come to the bridge. A driver got the tower, the balcony and the front door all at once.',
      toward: [-82.45973, 27.93571],
      shot: 'ast-13356',
    },
  ],
  pair: {
    then: 'ast-13399',
    now: 'ast-9517',
    say: 'Find the tower with three little arches at the top, then the balcony with three bigger ones beside it. In 2007 a tree hides part of the balcony and the walls are pink. The arches have not moved.',
  },
  shots: [
    {
      asset: 'ast-13399',
      caption: 'The front, seen from the corner. Every part has its own roof at its own height. The plain wall at the far left is the side you are looking at.',
      alt: 'A pale stucco apartment house built around an open court, with tile roofs at many heights, a square tower with three small arches, a balcony with three more, and a low wall with gate posts',
    },
    {
      asset: 'ast-13397',
      caption: 'Read the sign: “Magnificent $135,000 Spanish type apartments under construction here.” The Spanish type apartments, behind it, are about waist high.',
      alt: 'Workers laying low block walls on bare sand beside a large billboard with a painting of the finished building on it',
    },
    {
      asset: 'ast-13396',
      caption: 'Seven weeks later, before the stucco went on. Under old Spain there are plain building blocks.',
      alt: 'The apartment house with its walls of bare block up to the roofs, two hoists above it, and one man raking sand in an empty field in front',
    },
    {
      asset: 'ast-13356',
      caption: 'Looking out over the front gate from the top of the building. The road runs straight on to the bridge, and it is packed with cars.',
      alt: 'A view down past tile roofs and a pair of gate posts to a wide road lined with parked cars of the 1920s, running to the water, with a white apartment house beside it',
    },
    {
      asset: 'ast-9517',
      caption: 'The court through the open gates in 2007. The basin of the fountain is covered in patterned tile.',
      alt: 'A pink stucco building with white trim around a courtyard, with a tower, a balcony, a carved white doorway, and a fountain, seen between large trees',
    },
    {
      asset: 'ast-13711',
      caption: 'The gates one evening in 2020. The round of old pavers in front lies where the round flower bed was in 1926.',
      alt: 'White iron gates standing half open between lit stucco piers at night, with a large circle of patterned paving in front of the steps',
    },
  ],
  story: [
    'The sign went up before the walls did. In March 1925 it stood on bare sand beside a painting of the finished building, palm tree included: “Magnificent $135,000 Spanish type apartments under construction here.”',
    '“Type” was fair. The architect, Martin L. Hampton of Miami, was hired to give the new island its look, and there was no old town here to take one from. So he drew one up. Each piece has its own roof, some high and some low, as if a family had been adding on for three hundred years. It took from March to August.',
    'Under the stucco are plain blocks. The clay tile is mostly where it shows. And the front points at the bridge, which is where the buyers came from.',
  ],
  leave: 'An old postcard of this street points out the Spanish Apartments on one side and the Palace of Florence on the other. On Davis Boulevard, Spain and Italy are about three minutes apart on foot.',
  more: {
    address: '16 Davis Boulevard, Tampa, FL 33606',
    history: [
      'It was built in 1925 as the Spanish Apartments, to designs by Martin L. Hampton of Miami, with Grayburn H. Cooper. Some lists also call it the Ponce de Leon Apartments. The county’s record gives it 12,622 square feet and 21 apartments. The middle part is four stories tall.',
      'Photographs date the work closely. The first courses of block were being laid on March 18, 1925. The walls were up on May 8, and the outside was stuccoed by August 17. Furnished rooms, with wicker chairs and a breakfast nook, were photographed on January 18, 1926.',
      'Hampton signed on in November 1924 to design the company’s first buildings in the Mediterranean Revival style. He drew twenty on the islands, and seventeen of them were standing in 1989.',
      'The building was half of a pair. The Venetian Apartments, also by Hampton, stood closer to the bridge at 2 Davis Boulevard, and together they made the entrance to the island. The Venetian came second: it was still unfinished in November 1925. It was torn down in 1965 for the new bridge.',
      'When the boom broke, apartments on the island sat half empty. By 1929 smaller buildings like this one were getting by on year-round tenants instead of winter visitors.',
      'It was listed in the National Register of Historic Places on August 3, 1989 (number 89000968), as part of the survey called Mediterranean Revival Style Buildings of Davis Islands.',
    ],
    sources: [
      { title: 'National Register of Historic Places, Spanish Apartments, 1989', href: 'https://npgallery.nps.gov/AssetDetail/NRIS/89000968' },
      { title: 'National Register of Historic Places, Mediterranean Revival Style Buildings of Davis Islands, 1989', href: 'https://npgallery.nps.gov/NRHP/AssetDetail?assetID=64500118' },
      { title: 'Rodney Kite-Powell, Apartments and Hotels on Davis Islands', href: 'https://dicivic.org/apartments-and-hotels-on-davis-islands' },
      { title: 'Hillsborough County Property Appraiser, parcels', href: 'https://maps.hillsboroughcounty.org/arcgis/rest/services/InfoLayers/HC_Parcels/FeatureServer/0' },
      { title: 'Burgert Brothers photographs, Tampa-Hillsborough County Public Library System', href: 'https://digitalcollections.hcplc.org/digital/collection/p15391coll1' },
      { title: 'Tichnor Brothers postcard, Davis Boulevard, Boston Public Library' },
    ],
  },
  audio: [
    'You are on Davis Boulevard, just before the crosswalk. Face the stucco apartment building across the street. It is called Villa de Leon now. When it was new, it was the Spanish Apartments.',
    'Start with the wall straight across. It is a plain one, with a flat top and not many windows. You are looking at the side. The show is around the corner.',
    'Follow the roofs toward the bridge. They step down, and the clay tile begins: a gable, then a small square tower with a tile cap. It was made to look like an old village that had grown a piece at a time. It went up between March and August of nineteen twenty-five.',
    'Now look past the end of the building, to the gates under the trees. Behind them is a court with a fountain, a tower, and a balcony with three arches. All of it faces the bridge, and the bridge was where the buyers came from.',
    'Before there were walls here, there was a sign, and it promised “Spanish type apartments.” Under the stucco the walls are ordinary blocks. Under the blocks is sand that had been in the bay the year before.',
    'People live here. The gates are as far as the rest of us go.',
  ],
}
