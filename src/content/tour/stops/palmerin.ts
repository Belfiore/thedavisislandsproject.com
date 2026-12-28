import type { TourStop } from '../types'

export const palmerin: TourStop = {
  slug: 'palmerin',
  was: 16,
  title: 'The Palmerin Hotel',
  short: 'the Palmerin',
  route: 'both',
  fate: 'Standing since 1926, now assisted living',
  why: 'The island’s smaller hotel, which lasted by changing its name and its job whenever it had to.',
  stand: {
    say: 'The west sidewalk of East Davis Boulevard, a few steps up from Bosphorous Avenue. The pointed arches are across the boulevard.',
    facing: 'the three arches at the front door.',
    note: 'This is an assisted living home. Stay on your side of the boulevard, and please leave residents out of your photographs.',
  },
  cues: [
    {
      title: 'Start with the three arches.',
      text: 'Each one comes to a point, like a candle flame, with a tuft of carved leaves on the tip. The hotel’s name was on the mat between the two middle columns.',
      toward: [-82.455705, 27.92965],
      shot: 'ast-13326',
    },
    {
      title: 'Look above them for the tower.',
      text: 'It has narrow pointed openings on each side. In the 1930s a big sign with the hotel’s name stood behind it. From here you would have read it backward, because it faced the other way.',
      toward: [-82.455638, 27.929802],
      shot: 'ast-13402',
    },
    {
      title: 'Finish at the lower wing.',
      text: 'Find three windows in a row with pointed caps. They are the shape of the front arches again, filled in with carving. The trim is there in 1928 and it is there in 2007.',
      toward: [-82.45558, 27.92957],
      shot: 'ast-13428',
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
      alt: 'A white stucco hotel with tile roofs, a tall block at the left, three pointed arches in the middle and a lower wing at the right, with cars of the 1920s at the curb',
    },
    {
      asset: 'ast-13326',
      caption: 'The arches close up. The columns are twisted like rope, and there is a fountain in the court behind them.',
      alt: 'Three tall pointed arches on twisted columns, with a mat reading Palmerin on the step, potted palms and a courtyard fountain beyond',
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
      caption: 'Look along the wall at the right of the arches. Some people have found a place to sit on the grass.',
      alt: 'The white hotel from the corner in 1928, with the tall block, arches, tower and lower wing, and a few people sitting by the wall',
      note: 'The pale patch on the street is damage to the negative.',
    },
    {
      asset: 'ast-13704',
      caption: 'The same corner in 2007, painted salmon, with the carving picked out in cream.',
      alt: 'The former hotel in 2007 in salmon stucco with cream trim, tall palms in front and a banner about accepting new residents',
    },
  ],
  story: [
    'The lobby was furnished in March 1926, just in time to miss the money. In February 1928 the Palmerin went to public auction. It brought $125,000, less than it had cost to build. The buyer, an investor from Pennsylvania, kept it open.',
    'After that it answered to whatever it had to. It was the Mirasol Plaza, then Hudson Manor, then the Davis Islands Motor Hotel, whose owner also had a famous racing boat. The dining room was turned into a bar.',
    'The last people living there moved out in January 1990. Before the end of that summer it had opened again as a retirement home, under one of its old names. In 2026 it is still Hudson Manor.',
  ],
  leave: 'Look at the bottom edge of the picture from November 1926. That dark shape on the sidewalk is the photographer’s own shadow. They were standing about where you are.',
  more: {
    address: '115 East Davis Boulevard, Tampa, FL 33606',
    history: [
      'The three-story hotel stands where Davis Boulevard bends into East Davis Boulevard. Martin L. Hampton, an architect from Miami, designed it as a smaller companion to the Mirasol up the road. Work began in August 1925 and the hotel was finished early in 1926. It has about 28,900 square feet.',
      'Newspaper accounts of the day, as the St. Petersburg Times read them in 1990, put the cost at $175,000. Chip Weiner gives $250,000.',
      'It took winter visitors, and its restaurant served the neighborhood. In May 1928 it held the convention of the Florida Association of Osteopathic Physicians and Surgeons.',
      'The names overlap. Rodney Kite-Powell writes that Mr. and Mrs. Melvin Hudson bought it on January 10, 1945, when it was called the Mirasol Plaza, and that it soon became Hudson Manor. Other accounts date that name from the 1950s. Bernie Little, a Tampa businessman who owned the Miss Budweiser hydroplane, bought it in 1964, and it became the Davis Islands Motor Hotel in 1964 or 1965.',
      'The dining room and part of the courtyard became a bar, the Islands Club. The Casablanca Cafe moved into part of the building in 1980. Both moved out on January 14, 1990.',
      'It was listed in the National Register of Historic Places on August 3, 1989 (number 89000970), and the City of Tampa made it a local landmark in 1990. Plaques at the entrance have noted both.',
      'New owners paid about $1 million for it and spent nearly $3 million on the conversion. Hudson Manor opened as a retirement home late that August. As of 2026 it is an assisted living home.',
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
    'Start with those arches. Each one rises to a point, like a candle flame. In 1926 you would have walked in between the columns, over a mat with the hotel’s name on it, and found a fountain in the court behind.',
    'Look up, above the arches, to the tower. In the thirties there was a big sign behind it that spelled out Palmerin. It faced away from you. From this sidewalk you got it backward.',
    'Now go down to the lower wing, and find three windows in a row with pointed caps. It is the shape of the arches once more. The architect, Martin Hampton, used it all over the building.',
    'The hotel was two years old when it was sold at auction, for less than it had cost to build. After that it changed its name more than once. It was a motor hotel. It had a bar in the dining room. In January of 1990 everybody moved out, and before the summer was over it was a retirement home.',
    'People live here now, so leave them out of your pictures.',
  ],
}
