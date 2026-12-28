import type { TourStop } from '../types'

export const palmerin: TourStop = {
  slug: 'palmerin',
  was: 16,
  title: 'The Palmerin Hotel',
  short: 'the Palmerin',
  route: 'both',
  fate: 'Standing since 1926, now assisted living',
  why: 'Auctioned in its second year, this hotel has gone by four names. Now it is assisted living.',
  stand: {
    say: 'The west sidewalk of East Davis Boulevard, a few steps up from Bosphorous Avenue. The pointed arches are across the boulevard.',
    facing: 'the three arches at the front door.',
    note: 'This is an assisted living home. Stay on your side of the boulevard, and please leave residents out of your photographs.',
  },
  cues: [
    {
      title: 'Look at the three arches.',
      text: 'Each one comes to a point, like a candle flame, with a tuft of carved leaves on the tip. The hotel’s name was on the mat between the two middle columns.',
      toward: [-82.455705, 27.92965],
      shot: 'ast-13326',
    },
    {
      title: 'Look above them for the tower.',
      text: 'It has narrow pointed openings on each side. In the 1930s a big sign with the hotel’s name stood behind it. From here you would have read it backward, because it faced the other way.',
      toward: [-82.455638, 27.929802],
      shot: 'ast-13428',
      detail: [32, 25, 24, 28],
    },
    {
      title: 'Finish at the lower wing.',
      text: 'Find three windows in a row with pointed caps. They repeat the shape of the front arches, filled in with carving. The same trim is in the pictures of 1928 and 2007.',
      toward: [-82.45558, 27.92957],
      shot: 'ast-13428',
      detail: [52, 30, 46, 44],
    },
  ],
  pair: {
    then: 'ast-13428',
    now: 'ast-13704',
    say: 'Both were taken from the corner of Bosphorous, 79 years apart. Go across the front: tall block, three arches, tower, three capped windows. Then look for the banner on the wall in 2007. By then the hotel was advertising for residents.',
  },
  shots: [
    {
      asset: 'ast-9515',
      caption: 'The front from your side of the boulevard, in the hotel’s first year. Nothing stands on either side of it yet.',
      alt: 'A pale stucco hotel with tile roofs, a tall block at the left, three pointed arches in the middle and a lower wing at the right, with cars of the 1920s at the curb',
    },
    {
      asset: 'ast-13326',
      caption: 'The arches close up. The two middle columns are carved in a spiral, and there is a fountain in the court behind them.',
      alt: 'Three tall pointed arches, the two middle columns carved in a spiral, with a mat reading Palmerin on the step, potted palms and a courtyard fountain beyond',
    },
    {
      asset: 'ast-13345',
      caption: 'The state’s osteopaths, in the courtyard, three months after the hotel was auctioned. The fountain is at the right, behind the tear.',
      alt: 'Several dozen men and women in rows in front of pointed arches in a courtyard, beside a fountain; the picture is damaged at both ends',
    },
    {
      asset: 'ast-13402',
      caption: 'Looking up the boulevard. The big hotel in the distance is the Mirasol. Find the Palmerin’s sign at the top right, backward.',
      alt: 'A curving boulevard with parked cars and tall palms, the Palmerin at the right with a rooftop sign seen from behind, and the Mirasol tower in the distance',
    },
    {
      asset: 'ast-13428',
      caption: 'Look along the wall at the right of the arches. Some people have found a place to sit, down by the palms.',
      alt: 'The pale hotel from the corner in 1928, with the tall block, arches, tower and lower wing, and a few people sitting by the wall',
      note: 'The pale patch on the street is damage to the negative.',
    },
    {
      asset: 'ast-13704',
      caption: 'The same corner in 2007, painted salmon, with the carving picked out in cream.',
      alt: 'The former hotel in 2007 in salmon stucco with cream trim, tall palms in front and a banner about accepting new residents',
    },
  ],
  story: [
    'The Palmerin had not been open two years when it went to public auction, in February 1928. It brought $125,000, less than it had cost to build. The buyer, an investor from Pennsylvania, kept it open.',
    'After that the names came and went. It was the Mirasol Plaza, then Hudson Manor. In 1964 Bernie Little bought it. He owned the Miss Budweiser racing boat, and he made the place the Davis Islands Motor Hotel, with a bar called the Islands Club.',
    'The last tenants moved out in January 1990. By the end of August it was open again as a retirement home, under one of its old names. It is still Hudson Manor in 2026.',
  ],
  leave: 'Go back to the picture of November 16, 1926, with the cars along the curb, and look at its bottom edge. That dark shape on the sidewalk looks like the photographer’s own shadow. They were standing about where you are.',
  more: {
    address: '115 East Davis Boulevard, Tampa, FL 33606',
    history: [
      'The three-story hotel stands where Davis Boulevard bends into East Davis Boulevard. Martin L. Hampton, an architect from Miami, designed it as a smaller companion to the Mirasol up the road. It was begun in 1925 and finished early in 1926. It has about 28,900 square feet.',
      'Chip Weiner puts the cost at $250,000, and the price at the auction of February 1, 1928, at half that.',
      'It took winter visitors, and its restaurant served the neighborhood. In May 1928 it held the convention of the Florida Association of Osteopathic Physicians and Surgeons.',
      'The names overlap. Rodney Kite-Powell writes that Mr. and Mrs. Melvin Hudson bought it on January 10, 1945, when it was called the Mirasol Plaza, and that it soon became Hudson Manor. Other accounts date that name from the 1950s. Bernie Little, a Tampa businessman who owned the Miss Budweiser hydroplane, bought it in 1964, and it became the Davis Islands Motor Hotel in 1964 or 1965.',
      'With the hotel Little got a cocktail lounge, the Rose Room, and a package store. They became the Islands Club, which was a popular place in the 1970s and 1980s. The Casablanca Cafe came later. Both moved out on January 14, 1990.',
      'It was listed in the National Register of Historic Places on August 3, 1989 (number 89000970), and the City of Tampa made it a local landmark in 1990. Plaques at the entrance have noted both.',
      'New owners paid about $1 million for it and spent nearly $3 million on the conversion, according to the St. Petersburg Times that September. (In May the paper had put the work at $1.3 million.) Hudson Manor opened as a retirement home late in August 1990, painted salmon pink, which the paper said was the hotel’s first color. It was renovated again in 2004. As of 2026 it is an assisted living home.',
    ],
    sources: [
      { title: 'National Register of Historic Places Registration Form, Palmerin Hotel, 1989', href: 'https://npgallery.nps.gov/AssetDetail/NRIS/89000970' },
      { title: 'Chip Weiner, Palmerin Hotel (Old Tampa Photos)', href: 'https://www.oldtampaphotos.com/palmerin-hotel-115-east-davis-boulevard' },
      { title: 'Chip Weiner, Davis Islands Motor Hotel and Islands Club (Old Tampa Photos)', href: 'https://www.oldtampaphotos.com/davis-islands-motor-hotel-and-islands-club' },
      { title: 'St. Petersburg Times, Old Davis Islands Hotel Gets Zoning Approval, May 26, 1990', href: 'https://www.tampabay.com/archive/1990/05/26/old-davis-islands-hotel-gets-zoning-approval/' },
      { title: 'St. Petersburg Times, New Life at the Inn, September 30, 1990', href: 'https://www.tampabay.com/archive/1990/09/30/new-life-at-the-inn/' },
      { title: 'Rodney Kite-Powell, Apartments and Hotels on Davis Islands', href: 'https://dicivic.org/apartments-and-hotels-on-davis-islands' },
      { title: 'Rodney Kite-Powell, Davis Islands and World War II', href: 'https://dicivic.org/davis-islands-and-world-war-ii' },
      { title: 'City of Tampa Historic Preservation Designations Book, 2024', href: 'https://apps.tampagov.net/DepartmentPDFs/162381/city-of-tampa-designations-book-final-2024/index.html' },
      { title: 'Burgert Brothers photographs, Tampa-Hillsborough County Public Library System', href: 'https://digitalcollections.hcplc.org/digital/collection/p15391coll1' },
    ],
  },
  audio: [
    'Stand on the west sidewalk of East Davis Boulevard, a few steps up from Bosphorous Avenue. Face across the boulevard to the three pointed arches.',
    'Start with those arches. In 1926 you would have walked in between the columns, over a mat with the hotel’s name on it, and found a fountain in the court behind.',
    'Look up, above the arches, to the tower. In the thirties there was a big sign behind it that spelled out Palmerin. It faced away from you. From this sidewalk you got it backward.',
    'Now go down to the lower wing, and find three windows in a row with pointed caps. It is the shape of the arches once more, on a smaller scale.',
    'In the old photographs the walls just look pale. When the building became a retirement home, in 1990, it was painted salmon pink. A newspaper wrote at the time that it had been that color to begin with. See what color it is today.',
    'It had been through a few names by then, and an auction when it was two years old. In the sixties it was a motor hotel, and the man who owned it also owned the Miss Budweiser, a racing boat.',
    'People live here now, so leave them out of your pictures.',
  ],
}
