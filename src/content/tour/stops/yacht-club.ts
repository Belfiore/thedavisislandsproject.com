import type { TourStop } from '../types'

export const yachtClub: TourStop = {
  slug: 'yacht-club',
  was: 12,
  title: 'Davis Island Yacht Club',
  short: 'the yacht club',
  route: 'cart',
  fate: 'Sailing since 1933, still a private club',
  why: 'No bridge stands between these masts and the open bay. A tall boat can go straight out.',
  stand: {
    say: 'Where the public road ends and the sign says private. Step over to the sand on the basin side, where you can see past the bushes.',
    facing: 'the masts across the water.',
    note: 'The road beyond the gate and the club at the end of it are private. Look from here.',
  },
  cues: [
    {
      title: 'Count the docks under the masts.',
      text: 'They are the club’s, and they run out from the far shore with sailboats down both sides. There should be three. As of December 2026 the club said that one was being rebuilt, after the storms of 2024, so you may find a gap.',
      toward: [-82.4498, 27.9088],
      shot: 'ast-9316',
    },
    {
      title: 'Look for a pale roof behind the trees.',
      text: 'That is the clubhouse, about three football fields away. It dates from 2004. The roof slopes down on every side, a shape that gives the wind little to push on.',
      toward: [-82.45062, 27.90806],
    },
    {
      title: 'Then look the other way, over the rocks.',
      text: 'That is Hillsborough Bay, where they race. The wind crosses miles of open water to get here, which is what a sailor wants on most days. In September 2024 the bay came over this end of the island.',
      toward: [-82.4477, 27.9074],
      shot: 'ast-13297',
      detail: [44, 12, 56, 60],
    },
  ],
  shots: [
    {
      asset: 'ast-9316',
      caption: 'One of the docks in 2020, before the storms. You cannot walk out on it, but this is what is under the masts you see.',
      alt: 'Looking down a long wooden dock between two rows of sailboats, their masts crowding a blue sky with white clouds',
    },
    {
      asset: 'ast-13297',
      caption: 'Racing off the island in the Gasparilla Regatta. The big round sails out front are for running with the wind behind you.',
      alt: 'Small sailboats strung across the bay with round white sails full of wind, the nearest one with three people aboard',
    },
    {
      asset: 'ast-4253',
      caption: 'The same shore in 1953. Find the one short dock near the tip, with a few boats tied to it. The rest is sand and trees.',
      alt: 'Aerial view of a curved arm of sand around a round basin, with scattered trees, a track along it and one small dock',
    },
    {
      asset: 'ast-13675',
      caption: 'By about 1980 the docks were long and full. The spot where you stand is far off at the upper right, about where the trees end and the pale beach begins.',
      alt: 'Aerial view of three docks lined with sailboats, a low clubhouse and parking lot at the right, and a large two-masted boat close to a beach in front',
    },
    {
      asset: 'ast-13679',
      caption: 'A busy day on the dock. Look at the two people bent over the deck of the near boat. A good part of sailing is this.',
      alt: 'People walking and talking on a wooden dock beside moored sailboats, with two people bent over the deck of the nearest boat',
    },
    {
      asset: 'ast-13773',
      caption: 'Spinnaker flying: you let the big front sail blow out ahead of the boat and ride under it. There is no motor involved.',
      alt: 'A person hanging in the air beneath a striped sail that has filled like a parachute, above a row of moored sailboats',
    },
  ],
  story: [
    'D.P. Davis started a yacht club in 1925 and never built its clubhouse. The one that lasted began without him, in 1933, as the Tampa Sailing Squadron. It took the island’s name in 1941 and made its home in a harbor meant for seaplanes.',
    'In September 2024 Hurricane Helene carried off ten boats belonging to the youth sailing program. People went out looking, and every boat was found in the end. Even so, much of the fleet was past saving, and a year later the children were still sharing what was left.',
    'In November 2026, with a dock still being rebuilt, the club held the world championships for a class of fast, light catamarans. About eighty sailors came.',
  ],
  leave: 'Over the gate you can see more masts, standing along the road. Those boats live on trailers. The club has three hoists to swing them into the water when it is time to race.',
  more: {
    address: '1315 Severn Avenue, Tampa, FL 33606',
    history: [
      'The club is counted as Tampa’s longest-running sailboat racing club. It was founded in 1933 as the Tampa Sailing Squadron and renamed Davis Island Yacht Club in 1941. (The club writes Davis Island, without the s.) A separate club now called the Tampa Sailing Squadron, in Apollo Beach, traces its own roots to the years before World War II.',
      'It stands at the tip of the arm of land that encloses the seaplane basin, south of the airport and open to Hillsborough Bay. Boats reach the bay without passing a bridge, a narrow canal or downtown traffic. We have not found the year the club moved here. One account says 1955. A 1953 aerial shows one short dock and no clubhouse.',
      'For generations it has hosted Gulf Coast regattas, offshore races and youth sailing. The race to Egmont Key goes back to 1935 and is said to be the oldest still sailed on Florida’s west coast. The Labor Day race to Sarasota began as a cruise in 1936 and became a race in 1948. The A-Class Catamaran World Championship was held here in November 2026.',
      'The clubhouse with the hipped roof was built in 2004 to stand up to southerly winds and waves off the bay. The grounds also have a boathouse, a marine railway, a pool and three hoists.',
      'Old Tampa Photos counts about 150 wet slips and 50 spaces for boats kept ashore, on four piers and in the yard. The club’s public pages speak of three docks and give no count of slips. As of December 2026 those pages said that one dock was being rebuilt and that visiting boats could not be given slips through the end of the year.',
      'Reports of the youth sailing program’s losses differ. Ten boats were swept away in Hurricane Helene, and the program later spoke of disposing of about twenty.',
      'From this end of the island you can watch ships in the channel to the east, boats coming back from afternoon races, and evening light over the bay. MacDill Air Force Base is on the peninsula to the southwest.',
    ],
    sources: [
      { title: 'Davis Island Yacht Club, Club History', href: 'https://diyc.org/about-the-club/club-history/' },
      { title: 'Davis Island Yacht Club, About the Club and Information on Visiting', href: 'https://diyc.org/about-the-club/' },
      { title: 'Davis Island Yacht Club, Regatta History', href: 'https://diyc.org/racing/regatta-history/' },
      { title: 'Chip Weiner, Davis Islands Yacht Club, Old Tampa Photos', href: 'https://www.oldtampaphotos.com/davis-islands-yacht-club-1315-severn-ave' },
      { title: 'Tampa Bay 28, Davis Islands sailing program still recovering one year after Hurricane Helene, 2025', href: 'https://www.tampabay28.com/news/region-hillsborough/davis-islands-sailing-program-still-recovering-one-year-after-hurricane-helene' },
      { title: 'Sail-World, A-Class Catamaran World Championships 2026 at Davis Island Yacht Club', href: 'https://www.sail-world.com/news/301611/' },
      { title: 'Tampa Sailing Squadron, History', href: 'https://tampasailingsquadron.com/content.aspx?page_id=22&club_id=109032&module_id=244593' },
    ],
  },
  audio: [
    'You are at the end of the public road, where the sign says private. Stand on the sand on the basin side and face the masts across the water.',
    'If there is any wind, listen for a moment. That tapping is rope against metal, on a lot of boats at once.',
    'Look behind the masts for a pale roof among the trees. That is the clubhouse of the Davis Island Yacht Club, about three football fields away. The club began in nineteen thirty-three. It ended up in this harbor, which had been made for seaplanes, and in the early fifties there was one short dock over there and a handful of boats.',
    'Now look the other way, over the rocks, to the open bay. This is where they race. It is also where the trouble comes from. In September of twenty twenty-four, Hurricane Helene pushed the bay over this end of the island. It took ten boats from the youth sailing program, small ones that children learn in, and people went out looking for them.',
    'They found every one, though much of the fleet was too far gone to keep. The children shared what was left and went back out. If you see a line of little sails on the water, that may be them.',
  ],
}
