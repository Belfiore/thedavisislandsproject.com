import type { TourStop } from '../types'

export const bridges: TourStop = {
  slug: 'bridges',
  was: 1,
  title: 'The Davis Islands Bridges',
  short: 'the bridges',
  route: 'both',
  fate: 'A bridge here since November 1924',
  why: 'Until November 1924 the only way here was by boat. This is where the road came in.',
  stand: {
    say: 'The sidewalk along the seawall, just past the concrete ramp. Stop where the open water is right beside you, with a bridge on each side of it.',
    facing: 'the water between the two bridges.',
  },
  cues: [
    {
      title: 'Look straight across the water.',
      text: 'The far shore is Bayshore Boulevard. The first bridge started there, at De Leon Street. It was wooden, straight and 26 feet wide, and it lasted three and a half years.',
      shot: 'ast-9524',
    },
    {
      title: 'Find the bridge that leaves the island.',
      text: 'It follows the line of the bridge of 1928, which had lamp posts and a thick white railing all the way across. The first stretch sits on a solid bank instead of legs, as the old one did.',
      toward: [-82.4622968, 27.9383173],
      shot: 'ast-13354',
      detail: [8, 28, 64, 52],
    },
    {
      title: 'See where the other bridge comes ashore.',
      text: 'It is on the far side of the ramp. The Venetian Apartments stood there, three stories tall, with a tower beside the road and steps down into the bay. The city bought the building and tore it down in 1965, because the new bridge needed the spot.',
      toward: [-82.46035, 27.9367],
      shot: 'ast-13412',
    },
  ],
  hold: {
    shot: 'ast-13354',
    say: 'This was taken from the top of the Venetian Apartments, which stood to your left. Turn to the bridge that leaves the island and line up the far shore. It is the same crossing. The railing, the lamp posts and the four tall pillars are gone.',
  },
  shots: [
    {
      asset: 'ast-13321',
      caption: 'The bridge of 1928 from the Bayshore side. It rises once, to let small boats under. The white building where it lands is the Venetian Apartments.',
      alt: 'A low concrete bridge with a white balustrade and lamp posts curves across the water, humped over one opening, toward a white apartment house on the far shore',
    },
    {
      asset: 'ast-9524',
      caption: 'The first bridge, a long wooden trestle. Look at what there was to drive to: the hospital at the left, the Venetian to the right of the bridge, and a great deal of sand.',
      alt: 'A view over rooftops and trees to a straight wooden bridge that crosses the water to a flat, bare island with a large hospital and a few white buildings',
      note: 'The archive dates this 1925. The hospital was not begun until March 1926 and it looks finished here, so the picture is probably from late 1926 or 1927.',
    },
    {
      asset: 'ast-13412',
      caption: 'The Venetian Apartments from the water. The wide stairs go straight down into the bay, in case you still came by boat.',
      alt: 'A white three-story apartment house with tile roofs, a square tower at the left and a broad flight of steps that ends in the water',
    },
    {
      asset: 'ast-13354',
      caption: 'The crossing from the Venetian’s roof. Most of the old bridge was a road on a wall. The one opening is at the far end.',
      alt: 'A two-lane causeway with white balustrades and lamp posts runs away across choppy water to a shore lined with houses, with a tile roof in the lower right corner',
    },
    {
      asset: 'ast-13529',
      caption: 'The railing was a good height for fishing, and a good width for sitting. The man on top of it is in uniform.',
      alt: 'Four men fishing over a concrete balustrade, one of them sitting on it, with boat docks and the towers of downtown across the water',
    },
    {
      asset: 'ast-13111',
      caption: 'The present bridge being built, with the old one still carrying cars at the right. The new road comes ashore where the Venetian stood.',
      alt: 'A high view of a curving concrete bridge under construction, with piles of lumber and a truck where it reaches land and an unfinished ramp that ends over the water’s edge',
      note: 'The archive gives the year as 1970. The bridge was finished in 1966, so the picture is probably from 1965 or 1966.',
    },
  ],
  story: [
    'For five weeks there were people who had bought lots out here and had no road to them. The first sale was on October 4, 1924. The bridge opened on November 8, and a buyer could finally drive out and look for the lot.',
    'Whatever stood at this end was the first thing anybody saw. By 1926 that was the Venetian Apartments, with a tower next to the road and its back stairs in the bay.',
    'A concrete bridge with lamp posts replaced the wooden one in 1928. By the 1950s it could not carry the hospital’s traffic. So the city took down the Venetian and built what you see, and the gate to the island became a place to merge.',
  ],
  leave: 'Find the ramp in the picture of the new bridge being built, the piece that stops in midair. That is the one you walked under.',
  more: {
    address: 'Davis Boulevard at Royal Palm Way and Bayshore Boulevard, Tampa, FL 33606',
    history: [
      'Before 1924 there was no bridge and no single piece of land here. Government charts and the Florida Supreme Court’s opinion of 1924 (State ex rel. Buford v. City of Tampa) describe two low islands in Hillsborough Bay, Grassy Island to the north and Depot Key to the south, with mud flats around them often under less than two feet of water.',
      'David Paul Davis signed a contract with the City of Tampa early in 1924, and voters approved it on April 22, 1,128 to 59. He announced the names Davis Islands and Marjorie Park, the second for his wife, on September 24. On October 4, at 502 Franklin Street, buyers who had waited overnight took about 300 lots in three hours, two to a buyer and 20 percent down, for $1,683,582 in contracts. That is about $32.7 million in 2026 money.',
      'The wooden bridge ran from De Leon Street and opened on November 8, 1924, while dredges were still pumping sand onto the flats. One account says that A. Y. Milam drove the first car across.',
      'The company’s newspaper of November 1927 described the permanent bridge, then under construction, as 837 feet long and 82 feet wide, with a roadway of 42 feet and sidewalks of 8. Mayor D. B. McKay dedicated it on May 16, 1928. One essay gives the year as 1929. Davis had died in October 1926 and never saw it.',
      'The Venetian Apartments stood at 2 Davis Boulevard: three stories, 17 apartments, built in 1925 to designs by Martin L. Hampton, with Franklin O. Adams Jr. supervising. In 1926 furnished apartments rented from $65 a month. The city paid $190,000 for the building in 1965, after a lawsuit, and demolished it.',
      'The new bridge cost about $1.75 million, and local histories say that both of today’s spans were finished in 1966. The city’s own list of bridges and the federal one do not fit that. Both give 1966 for the bridge onto the island and for its ramps, but 1927 for the bridge off it. We have not found a record that settles how much of the old bridge is in the present one.',
      'Tampa General Hospital stands to the northeast of the bridges, at the tip of the island.',
    ],
    sources: [
      { title: 'James W. Covington, The Story of Davis Islands, 1924 to 1926, Sunland Tribune', href: 'https://digitalcommons.usf.edu/sunlandtribune/vol4/iss1/5' },
      { title: 'Davis Islands: The Booming Two Month Transformation of Tampa’s Mudflats into Tampa’s Dreamscape, Sunland Tribune', href: 'https://digitalcommons.usf.edu/sunlandtribune/vol18/iss1/8' },
      { title: 'State ex rel. Buford v. City of Tampa, Florida Supreme Court, 1924', href: 'https://hallapproved.com/fl/cases/supreme/1924/5103767/' },
      { title: 'Life on Davis Islands, November 2, 1927', href: 'https://digitalcommons.usf.edu/periodicals/15/' },
      { title: 'Davis Islands, Then and Now: The Bridge, the Mirasol and the Tennis Courts', href: 'https://dicivic.org/davis-islands-then-and-now-the-bridge-the-mirasol-and-the-tennis-courts' },
      { title: 'Rodney Kite-Powell, Apartments and Hotels on Davis Islands', href: 'https://dicivic.org/apartments-and-hotels-on-davis-islands' },
      { title: 'Old Tampa Photos, Venetian Apartments', href: 'https://www.oldtampaphotos.com/venetian-apartments-2-davis-blvd' },
      { title: 'National Bridge Inventory, bridge onto Davis Islands (105605)', href: 'https://usbridges.org/bridge/fl-county-057-bridge-105605' },
      { title: 'National Bridge Inventory, bridge off Davis Islands (105606)', href: 'https://usbridges.org/bridge/fl-county-057-bridge-105606' },
      { title: 'City of Tampa, Bridges', href: 'https://arcgis.tampagov.net/arcgis/rest/services/Transportation/Bridges/FeatureServer/0' },
      { title: 'Burgert Brothers photographs, Tampa-Hillsborough County Public Library System', href: 'https://digitalcollections.hcplc.org/digital/collection/p15391coll1' },
      { title: 'George Skip Gandy IV, Construction on the Davis Islands Bridge, University of South Florida', href: 'https://digitalcommons.usf.edu/gandy/40/' },
    ],
  },
  audio: [
    'You are on the sidewalk by the seawall, just past the ramp. Face the water. There is a bridge on each side of you.',
    'The far shore is Bayshore Boulevard. Until November of nineteen twenty-four, if you wanted to be on this side, you came by boat. About three hundred lots had already been sold out here, and there was no road to any of them.',
    'Now find the bridge on your right, the one that takes cars off the island. The first bridge was made of wood. In nineteen twenty-eight a concrete one took over, on the line this one follows. It had lamp posts, and a white railing just right for leaning on with a fishing rod.',
    'Look the other way, past the ramp, to where the second bridge comes ashore. An apartment house stood there, called the Venetian. It had a tower beside the road and stairs that went down into the bay. If you drove onto the island, it was the first building you met.',
    'The city bought it in nineteen sixty-five and pulled it down, to make room for the bridge that lands there now.',
    'Everything on wheels still comes and goes right here. There is no other road onto the island.',
  ],
}
