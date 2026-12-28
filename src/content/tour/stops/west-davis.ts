import type { TourStop } from '../types'

export const westDavis: TourStop = {
  slug: 'west-davis',
  was: 8,
  title: 'D.P. Davis’s Last House',
  short: 'Davis’s last house',
  route: 'both',
  fate: 'Taken down after the 2024 storms',
  why: 'Davis’s last house on his own island stood on this corner. He had it for one summer.',
  stand: {
    say: 'The east sidewalk of West Davis Boulevard, just south of Danube Avenue, across from the open corner lot at 116.',
    facing: 'the open lot across the boulevard, on the south side of Danube Avenue.',
    note: 'The lot is private property, and so are the homes around it. Look from the sidewalk.',
  },
  cues: [
    {
      title: 'Start with the lot.',
      text: 'As of December 2026 the County lists it as vacant. A white house of two stories under a red tile roof filled the part nearest the corner, with its long side toward you.',
      shot: 'ast-13703',
    },
    {
      title: 'Put the front door back.',
      text: 'It was at the Danube end, with an iron balcony and carved ornament above it. The chimney beside it stood out from the wall and rose well over the roof.',
      toward: [-82.45751, 27.92868],
      shot: 'ast-13702',
    },
    {
      title: 'Read the street sign.',
      text: 'The boulevard has his name, and so do the islands. A week after Tampa voted for his plan in April 1924, a billboard on Seventh Avenue had it too.',
      toward: [-82.4572, 27.92876],
      shot: 'ast-9756',
    },
  ],
  hold: {
    shot: 'ast-13703',
    say: 'This was taken in 2007 from your side of the boulevard. Line up its curb with the curb across the street. The door goes toward the corner, and the wall runs along to the left from there.',
  },
  shots: [
    {
      asset: 'ast-13703',
      caption: 'The house in 2007, seen from about where you are. Look for the three arches close together behind the palm.',
      alt: 'A long white stucco house of two stories with a red tile roof, a tall tapering chimney, a small green iron balcony over the front door, and a shaggy palm at the curb',
    },
    {
      asset: 'ast-13702',
      caption: 'The house from the corner in 1952. The sidewalk still bends round the corner this way, but the two royal palms by the door are only here.',
      alt: 'A white house with a tall chimney and an ornate front door behind two large royal palms, seen across a curving sidewalk and lawn',
    },
    {
      asset: 'ast-13439',
      caption: 'The back of the house, with an iron gate in the garden wall. The next president of the company lived here by then.',
      alt: 'A white two-story house with awnings behind a low garden wall with an iron gate, and a street lamp in front',
      note: 'The library calls this only “Philbrooks’ home.” Howard Philbrook lived in this house in 1928, and the chimney matches.',
    },
    {
      asset: 'ast-2212',
      caption: 'Davis himself, a year before his death. He is watching the Olympic swimmer Helen Wainwright sign a contract to promote the island.',
      alt: 'A young woman in a dark cloche hat signs a paper at a table while a man in a suit with short, combed hair looks on',
    },
    {
      asset: 'ast-9756',
      caption: 'Seventh Avenue at Nebraska Avenue, a week after the vote. The sign says “Congratulations! D.P. Davis. Let’s go, Tampa.”',
      alt: 'A large billboard on the roof of a two-story commercial building at the end of a street with 1920s cars and a balconied brick building',
    },
  ],
  story: [
    'In October 1926 D.P. Davis sailed from New York for Europe on the Majestic, with his ten-year-old son George. Four days out, around five in the morning, he went through a porthole and was lost. He was forty.',
    'The ship’s captain reported that he had jumped. The people traveling with him said that it was an accident. The ship turned back to look, and he was never found.',
    'This house had been ready for him since May. The man who ran the island after him moved in next, and then a dairy owner. The storms of 2024 damaged it. In July 2025 the city’s Historic Preservation Commission voted four to nothing to let it go, and the demolition permit was issued that August.',
  ],
  leave: 'His first wife, Marjorie, died in 1922, two years before he began the island. The park on the channel side of it is named for her.',
  more: {
    address: '116 West Davis Boulevard, Tampa, FL 33606',
    history: [
      'Davis took out the permit for this house in August 1925 (number 26986). It gives a cost of $40,000. Franklin O. Adams Jr. was the architect. The Tampa Tribune reported it ready on May 23, 1926.',
      'How long Davis lived here is not settled. The National Register papers have him here from May to August 1926, and a list in the Tampa Morning Tribune of July 4, 1926 gives this as the family’s home. The historian Rodney Kite-Powell has argued that his real home on the island was the earlier house at 32 Aegean Avenue. Davis also had an apartment in the Mirasol.',
      'The Majestic, a White Star liner, left New York on October 9, 1926. Newspapers of October 13 and 14 put the death at about five in the morning on October 13. Some later accounts say October 12. The captain’s wireless message said that he had jumped through a cabin port. Lucille Zehring, who was traveling with him, and his attorney, Le Roy Delaney, described an accident. George was asleep in the next room.',
      'Howard G. Philbrook, president of Davis Islands, Inc., lived in the house from 1926 to 1930, and Augustus Van Eepoel Jr. from 1930 to 1947. It was listed in the National Register of Historic Places on August 3, 1989 (number 89000973).',
      'It was badly damaged in the hurricanes of 2024. On July 15, 2025 the Historic Preservation Commission voted 4 to 0 to allow demolition on the ground of economic hardship. The permit for full demolition is dated August 15, 2025 (BDE-25-0444493). As of December 2026 the County lists about half an acre of vacant land.',
      'Two houses near here show what became of the ones that did not sell. Number 100, to the north, began in 1925 as two houses at $8,000 each. They were joined into one in 1927, and in 1935 it was voted the Tampa Tribune’s House of the Year. Number 131, to the south, was also two houses at $8,000 each, joined by 1929 for Thomas J. Hanlon, an executive of Stone and Webster. Both were standing in December 2026.',
      'About two blocks west, at 301 Caspian Street, is the house Adams designed for Arthur Y. Milam, vice president of Davis’s company. It cost $40,000 too. It is still standing and is listed in the National Register. All of these are private homes.',
    ],
    sources: [
      { title: 'National Register of Historic Places Registration Form, House at 116 West Davis Boulevard, 1989', href: 'https://npgallery.nps.gov/NRHP/GetAsset/NRHP/89000973_text' },
      { title: 'Evening Star, Washington, October 13, 1926', href: 'https://www.historyworm.com/gazete/evening_star/1926-10-13/7' },
      { title: 'Washington Times, October 14, 1926', href: 'https://www.historyworm.com/gazete/washington_times_1902/1926-10-14/5' },
      { title: 'Mark Chirnside, Man Overboard: Majestic, October 1926', href: 'https://markchirnside.co.uk/man-overboard-majestic-october-1926/' },
      { title: 'The Historic Preservation Commission’s vote of July 15, 2025, Citizen Portal', href: 'https://citizenportal.ai/articles/6170765/florida/hillsborough-county/tampa/historic-davis-islands-house-deemed-eligible-for-local-landmark-commission-finds-economic-hardship-and-clears-demolition-permit' },
      { title: 'Tampa Bay Times on the house, January 16, 2024', href: 'https://www.tampabay.com/life-culture/history/2024/01/16/davis-islands-tampa-historic-home/' },
      { title: 'Rodney Kite-Powell on Davis and his two marriages, Tampa Bay History Center', href: 'https://tampabayhistorycenter.org/blog/the-rocky-romance-of-d-p-davis-and-elizabeth-nelson/' },
      { title: 'Rodney Kite-Powell, In Search of David Paul Davis, University of South Florida, 2003', href: 'https://digitalcommons.usf.edu/etd/1409/' },
      { title: 'Rodney Kite-Powell, The Davis Family Today', href: 'https://dicivic.org/the-davis-family-today' },
      { title: 'National Register of Historic Places Registration Form, House at 100 West Davis Boulevard, 1989', href: 'https://npgallery.nps.gov/NRHP/GetAsset/NRHP/89000972_text' },
      { title: 'National Register study, Mediterranean Revival Style Buildings of Davis Islands', href: 'https://npgallery.nps.gov/NRHP/GetAsset/NRHP/64500118_text' },
      { title: 'Hillsborough County Property Appraiser, parcel records', href: 'https://downloads.hcpafl.org/' },
      { title: 'Burgert Brothers photographs, Tampa-Hillsborough County Public Library System', href: 'https://digitalcollections.hcplc.org/digital/collection/p15391coll1' },
    ],
  },
  audio: [
    'You are on the east sidewalk of West Davis Boulevard, just south of Danube Avenue. Face the open lot across the boulevard.',
    'A white house stood there, two stories high under a red tile roof. Put the door back first. It was toward the Danube corner, with an iron balcony over it and a tall chimney beside it. From there the wall ran on to your left, past three arches set close together.',
    'It was built for David Paul Davis, who pumped this island up from the bay and sold it by the lot. It was ready in May of nineteen twenty-six. That October he boarded an ocean liner in New York with his son George, who was ten.',
    'Before dawn on the fifth day, Davis was lost overboard. The captain said one thing about how it happened, and the people with him said another. He was never found, and the question stayed open.',
    'The house had other owners for almost a hundred years, until the storms of twenty twenty-four.',
    'Now look to the corner, for the street sign. The name on it is his. He was in the business of selling this place, and he put his own name on it.',
  ],
}
