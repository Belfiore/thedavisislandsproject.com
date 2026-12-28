import type { TourStop } from '../types'

export const marjoriePark: TourStop = {
  slug: 'marjorie-park',
  was: 18,
  title: 'Marjorie Park',
  short: 'Marjorie Park',
  route: 'both',
  fate: 'City land since 1924, still a park',
  why: 'In 1924 people stood in line overnight to buy this island. Most of it was still under water.',
  stand: {
    say: 'The end of the park lawn, past the tall palm, where the grass runs out at the water. The tennis courts are behind you.',
    facing: 'the water, with the towers of downtown behind it.',
    note: 'Mind the edge. The seawall is just past the shrubs.',
  },
  cues: [
    {
      title: 'Start with the towers.',
      text: 'That is downtown Tampa, less than a mile off. In October 1924 the line was over there, on Franklin Street, outside the office that sold the lots.',
      toward: [-82.4592, 27.9479],
      shot: 'ast-2203',
    },
    {
      title: 'Come down to the water.',
      text: 'This is Seddon Channel, cut for ships. Harbour Island is on the far side. The maps of 1879 and 1921 show water on your side too, right where the grass is.',
      shot: 'ast-13554',
    },
    {
      title: 'Turn around and see how flat it is.',
      text: 'The lawn, the tennis courts and the streets past them were pumped up from the bottom of the bay. Davis’s contract with the city called for a fill at least seven feet above low tide.',
      toward: [-82.4559, 27.934],
      shot: 'ast-0016',
    },
  ],
  hold: {
    shot: 'ast-13554',
    say: 'Hold this up toward the towers. It was taken from this island five months after the sale, probably nearer the tip than you are. The water and the far shore are where they were. The heap of sand in the corner is the new real estate.',
  },
  shots: [
    {
      asset: 'ast-13554',
      caption: 'The island being made. Look for the wooden seawall that stops halfway, the wet sand behind it, and the puddles where the lots will be.',
      alt: 'A heap of wet sand and an unfinished timber seawall in the foreground, with a wide stretch of water, moored ships and the low skyline of downtown Tampa behind them',
    },
    {
      asset: 'ast-0011',
      caption: 'Three months before the sale. This is Little Grassy Island, one of the two that were here already: grass, bushes, and a freighter going by.',
      alt: 'A low island of grass and scrub, a black-hulled freighter in the channel behind it, and the buildings of downtown Tampa beyond the ship',
    },
    {
      asset: 'ast-2203',
      caption: 'The sales office at Franklin and Madison streets, still drawing a crowd three months after the first sale. The name on the roof is spelled out in light bulbs.',
      alt: 'A two-story corner building with striped awnings and a large electric sign on the roof that reads Davis Islands, with people and parked cars on the street in front',
    },
    {
      asset: 'ast-0016',
      caption: 'How a lot was made. The pipe brings sand and water from a dredge. The water runs off and the sand stays.',
      alt: 'Muddy water and sand pouring from the end of a long pipe across a flat shore, with three men standing behind the spout and a steam dredge in the background',
    },
    {
      asset: 'ast-13594',
      caption: 'The view from the downtown side, a year and a half after the sale. The bare white land is Davis Islands. You are on its left edge, where it runs away along the channel.',
      alt: 'A high view over a drawbridge at the mouth of the river to a broad, flat, almost treeless island of white sand with a few new buildings on it, and a ship channel along its left side',
    },
    {
      asset: 'ast-9312',
      caption: 'The yacht basin at the other end of the park, about a year after it was dredged. The tall building at the left is the Mirasol hotel.',
      alt: 'Motor yachts and sailboats tied to wooden docks, with a tall hotel standing alone on open ground at the left',
    },
  ],
  story: [
    'On Friday, October 3, 1924, a line formed on Franklin Street, downtown. It was still there in the morning. When the doors opened, D. P. Davis sold about 300 lots in three hours, no more than two to a customer, for $1,683,582.',
    'The lots were out here, on paper. What was really here was two low islands, some mud that showed at a very low tide, and the bay. The dredges had not started. One historian of the island wrote that every lot was still “under waters inhabited by mullet and catfish.”',
    'The buyers put down a fifth of the price and signed notes for the rest. Then the dredges came, and pumped the bottom of the bay into heaps until the lots were where the map said they were.',
  ],
  leave: 'The park had a name before it had any ground. Davis announced it ten days before the sale, and called it after his wife, Marjorie.',
  more: {
    address: '35 to 97 Columbia Drive, Tampa, FL 33606',
    history: [
      'Before 1924 there were two islands here, Little Grassy Island to the north and the larger Depot Key, also called Big Grassy, to the south. In a lawsuit that year the city and Davis swore that most of the area had less than two feet of water over it, and that the flats were almost bare at a very low tide. The place where you stand falls in open water on the chart of 1874 to 1879 and on the government map of 1921, though maps that old can be laid over today’s only to within about fifty yards.',
      'The first sale was held on Saturday, October 4, 1924, at 502 Franklin Street, at fixed prices, first come, first served, with a limit of two lots a buyer and 20 percent down. Some people were said to have waited forty hours. Accounts differ on the count: most say about 300 lots, and one that cites the Tampa Tribune says 306. The $1,683,582 was the face value of the contracts and not cash in the drawer. It is about $32.7 million in 2026 money.',
      'Davis announced the names Davis Islands and Marjorie Park on September 24, 1924. The park honors his wife, Marjorie Merritt Davis. It was planned at 55 acres and deeded to the city on December 18, 1924. The county’s record shows 17.07 acres today, along Columbia Drive and Seddon Channel.',
      'The basin at the south end was dredged in 1926 as the Marjorie Park Yacht Basin. It is the city’s Marjorie Park Marina now, with 32 monthly slips, dockage for visiting boats, fuel, and a dock master’s building from 2005. The county’s records put it at 97 Columbia Drive. A city listing says 115.',
      'The Sandra W. Freedman Tennis Complex, at 59 Columbia Drive, has eight clay courts. It descends from the Davis Islands Tennis Club, which opened in 1925 at 15 Columbia Drive, cost $50,000 and held the Dixie Cup tournament. The hospital’s growth in the 1980s pushed the courts into the park. They were renamed in 1995 for Tampa’s first woman mayor, a champion player herself.',
      'The Junior League of Tampa has its headquarters at 87 Columbia Drive, dedicated on March 8, 1964, on park land deeded in June 1959 under Mayor Nick Nuccio. The Davis Islands Garden Club, at 81, was organized in 1936 and built its clubhouse in 1957.',
      'In 1926 crowds lined the island’s new seawall for speedboat races, and seaplanes were moored here. Davis Islands Park, a little to the south at 155 Columbia Drive, had its basketball court resurfaced for basketball and pickleball in May 2025.',
    ],
    sources: [
      { title: 'James W. Covington, The Story of Davis Islands, 1924 to 1926, Sunland Tribune', href: 'https://digitalcommons.usf.edu/sunlandtribune/vol4/iss1/5' },
      { title: 'Davis Islands: The Booming Two Month Transformation of Tampa’s Mudflats into Tampa’s Dreamscape, Sunland Tribune', href: 'https://digitalcommons.usf.edu/sunlandtribune/vol18/iss1/8' },
      { title: 'Rodney Kite-Powell, In Search of David Paul Davis, University of South Florida', href: 'https://digitalcommons.usf.edu/etd/1409/' },
      { title: 'State ex rel. Buford v. City of Tampa, Florida Supreme Court, 1924', href: 'https://hallapproved.com/fl/cases/supreme/1924/5103767/' },
      { title: 'Hurst v. D. P. Davis Properties, federal court of appeals, 1934', href: 'https://hallapproved.com/us/cases/ca5/1934/6960893/' },
      { title: 'U.S. Geological Survey, historical maps of Tampa', href: 'https://ngmdb.usgs.gov/topoview/' },
      { title: 'City of Tampa, Marina, Docks and Boat Ramps', href: 'https://www.tampa.gov/parks-and-recreation/parks-and-facilities/marina' },
      { title: 'City of Tampa, Mayor Sandra Warshaw Freedman', href: 'https://www.tampa.gov/city-clerk/info/previous-mayors/freedman-sandra-warshaw' },
      { title: 'History of the Davis Islands Garden Club', href: 'https://digclub.org/?page_id=49' },
      { title: 'Junior League of Tampa, Annual Profile and timeline', href: 'https://www.jltampa.org/wp-content/uploads/JLT-Annual-Profile-2016-17-with-timeline.pdf' },
      { title: 'City of Tampa, Parks and Rec Adding Two More Pickleball Courts, May 2025', href: 'https://www.tampa.gov/news/2025-05/parks-rec-adding-two-more-pickleball-courts-168091' },
      { title: 'Hillsborough County Property Appraiser, parcels', href: 'https://maps.hillsboroughcounty.org/arcgis/rest/services/InfoLayers/HC_Parcels/FeatureServer/0' },
      { title: 'Burgert Brothers photographs, Tampa-Hillsborough County Public Library System', href: 'https://digitalcollections.hcplc.org/digital/collection/p15391coll1' },
    ],
  },
  audio: [
    'You are in Marjorie Park, at the end of the lawn, where the grass runs out at the water. Face the towers of downtown.',
    'Start with those towers. In October of nineteen twenty-four there was a sales office among them, on Franklin Street, with a line of people outside. They stayed all night, because in the morning D. P. Davis was going to sell them an island.',
    'Now bring your eyes down to the water. This is Seddon Channel, cut for ships. The lots were on your side of it, and your side was mostly bay as well. A lot of it was shallow enough to wade. On the old maps you are standing in water.',
    'They bought it anyway. About three hundred lots went in three hours.',
    'Turn around and look at how flat the ground is. The lawn, the tennis courts and the streets behind them were the bottom of the bay. Dredges sucked up the sand and pushed it through pipes, the water ran off, and what was left is what you are about to walk on.',
    'The park is named for Marjorie Davis, his wife. It got its name ten days before the sale, when there was no ground here to put a park on.',
  ],
}
