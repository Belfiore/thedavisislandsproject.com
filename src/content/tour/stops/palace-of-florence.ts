import type { TourStop } from '../types'

export const palaceOfFlorence: TourStop = {
  slug: 'palace-of-florence',
  was: 6,
  title: 'Palace of Florence',
  short: 'the Palace of Florence',
  route: 'both',
  fate: 'Standing since 1926, still apartments',
  why: 'Most of the island pretended to be Spain. This building pretended to be a medieval palace in Florence.',
  stand: {
    say: 'The west sidewalk of Davis Boulevard, across the street from number 45. The crosswalk is a few steps away.',
    facing: 'the gap in the middle of the building, where the stairs go up.',
    note: 'People live here. Look from the sidewalk and stay out of the courtyard.',
  },
  cues: [
    {
      title: 'Start at the roofline.',
      text: 'The notched edge is a battlement, the kind that shielded archers on a fortress wall. Here it guarded winter tenants.',
      shot: 'ast-13301',
      detail: [2, 18, 42, 28],
    },
    {
      title: 'Compare the two towers.',
      text: 'They do not match, and they were never meant to. The one on the left is tall and closed, held out over the street on heavy brackets. The one on the right is low and open, like a porch on the roof.',
      toward: [-82.4578, 27.9345],
      shot: 'ast-13707',
    },
    {
      title: 'Finish at the stairs.',
      text: 'The two halves of the building stand apart so that you can see the stairs between them. The stairs climb from a small courtyard to a balcony with five arches. Going home was meant to be a performance.',
      toward: [-82.45766, 27.93431],
      shot: 'ast-13425',
      detail: [20, 28, 62, 48],
    },
  ],
  pair: {
    then: 'ast-13301',
    now: 'ast-13122',
    say: 'Find the open tower at the right end in both. Eighty years apart, the arches, the notched edge and the little balcony below it are all still there. The palms are what changed.',
  },
  shots: [
    {
      asset: 'ast-13336',
      caption: 'The view from your side of the street. Look at how bare the island is behind it: no trees, hardly a house.',
      alt: 'The Palace of Florence from across Davis Boulevard: a tall tower with notched battlements at the left, a lower open tower at the right, a courtyard between, and two parked cars of the 1920s',
    },
    {
      asset: 'ast-13425',
      caption: 'The courtyard and its stairs, with a small fountain in the middle. Look up at the balcony with its row of arches.',
      alt: 'A paved courtyard with a small round fountain and a flight of stairs rising to an arcaded balcony',
    },
    {
      asset: 'ast-13370',
      caption: 'The tower inside its scaffolding. Look for the brackets under the tower balcony, already in place.',
      alt: 'The Palace of Florence under construction, its tower covered in wooden scaffolding with a hoist beside it',
      note: 'Most accounts say the building was finished in 1925. This picture shows work still going on in January 1926.',
    },
    {
      asset: 'ast-13301',
      caption: 'The low tower at the right end, open on all sides.',
      alt: 'The Palace of Florence seen at an angle from across the boulevard, with the low open tower at the near end',
    },
    {
      asset: 'ast-13122',
      caption: 'The same end of the building in 2007, painted yellow.',
      alt: 'The right half of the Palace of Florence in 2007, yellow stucco with palms along the sidewalk',
    },
    {
      asset: 'ast-13707',
      caption: 'The corner under the tall tower in 2013. Look for the round shield in the wall below the brackets.',
      alt: 'Looking up at the corner of the building, where deep brackets carry a balcony out from the wall',
    },
  ],
  story: [
    'The idea for this building came from an artist. Athos Menaboni was born in Italy, and he modeled the outside loosely on the Palazzo Vecchio, the old town hall of Florence, with its battlements and its watchtower. A Tampa architect, M. Leo Elliott, had the job of turning that into working drawings.',
    'It opened as the Palazzo Firenze, with 28 apartments for people who came down for the winter. In May 1926 photographers went through it room by room: a library, a hall hung with iron chandeliers, a bedroom made up and ready.',
    'The boom that built it was over within the year. The building is still apartments, a century later.',
  ],
  leave: 'Look down the boulevard to your right for a taller tower. That is the Mirasol, the big hotel. You will be standing across from it before long.',
  more: {
    address: '45 Davis Boulevard, Tampa, FL 33606',
    history: [
      'Philip Licata’s Tampa Investment Company commissioned the building, and R.W. Wishart’s Island Construction Company put it up. It was first called the Palazzo Firenze. Athos Menaboni conceived the exterior and M. Leo Elliott, a prominent Tampa architect, made the working drawings.',
      'It was planned as a seasonal apartment hotel of 28 units and about 18,900 square feet. It stands between the bridge and the taller Mirasol to the south, on the boulevard that was the spine of the development.',
      'The year is given as 1925 in the National Register papers. A Burgert Brothers photograph dated January 13, 1926 shows it still in scaffolding, and their pictures of the finished rooms are dated May 4, 1926.',
      'It was listed in the National Register of Historic Places on August 3, 1989 (number 89000969), and it is one of three buildings on the island that the City of Tampa protects as local landmarks. The others are the Palmerin and Roy Jenkins Pool.',
    ],
    sources: [
      { title: 'National Register of Historic Places Registration Form, Palace of Florence Apartments, 1989', href: 'https://npgallery.nps.gov/AssetDetail/NRIS/89000969' },
      { title: 'Rodney Kite-Powell, Apartments and Hotels on Davis Islands', href: 'https://dicivic.org/apartments-and-hotels-on-davis-islands' },
      { title: 'City of Tampa Historic Preservation Designations Book, 2024', href: 'https://apps.tampagov.net/DepartmentPDFs/162381/city-of-tampa-designations-book-final-2024/index.html' },
      { title: 'Burgert Brothers photographs, Tampa-Hillsborough County Public Library System', href: 'https://digitalcollections.hcplc.org/digital/collection/p15391coll1' },
    ],
  },
  audio: [
    'You are on the west sidewalk of Davis Boulevard, across the street from the Palace of Florence. Face the gap in the middle of the building, where the stairs go up.',
    'Start at the top. Follow the notched edge along the roof. That is a battlement. On a real fortress, archers hid behind it. Here it guarded people who had come to Florida for the winter.',
    'Now look left, to the tall tower, and then to the other end, where there is a short one with open arches. Most of the island was dressed up as Spain. This building was dressed up as the old town hall of Florence, Italy. The idea came from an artist, Athos Menaboni, who was born in Italy himself. An architect then had to work out how to make it stand up.',
    'Look at the stairs between the two halves. You did not slip in through a side door here. You crossed the courtyard and climbed up to a balcony, where everybody could see you come home.',
    'It opened in 1926 with twenty-eight apartments for the winter crowd. The boom ended that same year. The apartments stayed, and people live in them today.',
  ],
}
