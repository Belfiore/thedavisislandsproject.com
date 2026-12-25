// Self-guided historic tour of Davis Islands. Copy follows the verified 18-stop guide of
// 25 December 2026. Photographs are the same rights-cleared repository addresses the rest of
// the site already shows. Pins are WGS84 latitude, longitude, matching the guide.

export type TourRoute = 'both' | 'cart'
export type TourPhoto = {
  src: string
  caption: string
  credit: string
  year: number
  href: string
}
export type TourStop = {
  n: number
  slug: string
  title: string
  route: TourRoute
  status: string
  address: string
  lat: number
  lng: number
  mapsQuery: string
  visitorNote?: string
  lookFor: string[]
  history: string
  audio: string
  photo: TourPhoto | null
}
export type TourDetour = {
  slug: string
  title: string
  address: string
  lat: number
  lng: number
  mapsQuery: string
  note: string
  visitorNote?: string
  photo: TourPhoto | null
}

const hcplc = (id: string, file: string, caption: string, year: number, noc = true): TourPhoto => ({
  src: `https://digitalcollections.hcplc.org/iiif/2/p15391coll1:${file}/full/1200,/0/default.jpg`,
  caption,
  credit: noc
    ? 'Burgert Brothers Photographic Collection, Tampa-Hillsborough County Public Library System (NoC-US).'
    : 'Burgert Brothers Photographic Collection, Tampa-Hillsborough County Public Library System.',
  year,
  href: `https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/${file}/`,
})

export const mapsHref = (query: string) => 'https://www.google.com/maps/search/?api=1&query=' + query

export const tourStops: TourStop[] = [
  {
    n: 1,
    slug: 'bridges',
    title: 'Davis Islands Bridges and Bayshore Gateway',
    route: 'both',
    status: 'Transformed, 1924 to 1966',
    address: 'Davis Blvd at Royal Palm Way and Bayshore Blvd, Tampa, FL 33606',
    lat: 27.93715,
    lng: -82.46115,
    mapsQuery: '27.93715,-82.46115',
    lookFor: [
      'The twin parallel concrete bridge spans connecting Bayshore Boulevard to the north tip of Davis Islands, the only road onto the island.',
      'The open waterfront corner just east of the bridge foot, around 2 Adalia Ave, where the 1925 Venetian Apartments once stood before the eastbound span replaced it.',
      'Looking northwest up Seddon Channel, the silhouette of Tampa General Hospital right on the water.',
    ],
    history:
      'Before October 1924, there was no bridge and no single landmass here. Federal charts and the 1924 Florida Supreme Court opinion (State ex rel. Buford v. City of Tampa) record two low islands in Hillsborough Bay: Grassy Island to the north and Depot Key to the south, surrounded by mud flats often under two feet of water. In early 1924, developer David Paul Davis signed a contract with the City of Tampa, which voters approved 1,128 to 59 on April 22, 1924. On September 24, Davis announced the names Davis Islands and Marjorie Park (for his wife). On Saturday, October 4, 1924, buyers who had lined up overnight at his 502 Franklin Street showroom bought roughly 300 lots in three hours at fixed prices (two-lot limit, 20 percent down) for a reported $1,683,582 face value, roughly $32.7 million in 2026 dollars, while the land was still underwater. Dredges pumped sand onto the flats, and a temporary wooden bridge opened November 8, 1924. A permanent ornamental bridge with lamp-post balustrades opened May 16, 1928, after Davis\'s death. By the 1950s hospital traffic overwhelmed it. In 1965 the city bought and demolished the 1925 Venetian Apartments (17 waterfront units at 2 Davis Blvd, which featured steps straight down into the bay) for $190,000 to build the present twin-span bridges, completed in 1966.',
    audio:
      'If you are standing near the foot of the bridges, you are looking at the only road onto Davis Islands, and the exact spot where a real estate pitch turned into Tampa\'s biggest land project. Picture this in October 1924. There is no concrete span here, and almost no dry ground either. Just two low islands called Grassy Island and Depot Key, sitting in shallow flats where water ran under two feet deep. On October 4, 1924, crowds lined up downtown at D.P. Davis\'s office on Franklin Street and bought three hundred lots in three hours, putting twenty percent down on roughly 1.68 million dollars in contracts, for dirt that was still beneath Hillsborough Bay. Dredges started pumping, and by November 8, 1924, a temporary wooden bridge crossed right here so buyers could actually drive out and stand on wet sand. The fancy permanent bridge followed in 1928, after Davis was gone. Look east of the eastbound span toward Adalia Avenue. Until 1965, a three-story Mediterranean building called the Venetian Apartments sat right at the bridge foot with stone steps dipping into the bay. The city paid 190,000 dollars to knock it down so these twin bridges could open in 1966. Keep straight down Davis Boulevard, or swing left onto Tampa General Circle for stop two, Tampa General Hospital.',
    photo: hcplc(
      'ast-9525',
      '6412',
      'Mayor D.B. McKay and dignitaries at the dedication of the permanent Davis Islands Bridge, May 16, 1928.',
      1928,
    ),
  },
  {
    n: 2,
    slug: 'tampa-general',
    title: 'Tampa General Hospital',
    route: 'both',
    status: 'Standing, 1927 to present',
    address: '1 Tampa General Cir, Tampa, FL 33606',
    lat: 27.938062,
    lng: -82.458738,
    mapsQuery: '27.938062,-82.458738',
    lookFor: [
      'The waterfront medical campus on the island\'s northern tip facing downtown Tampa.',
      'The raised seawall edge and mount points for the deployable AquaFence flood barrier that held back storm surge during Hurricanes Helene and Milton in 2024.',
      'The 13-story Taneja Surgical, Neuroscience and Transplant Tower, which topped out in April 2026.',
    ],
    history:
      'Unlike the hotels and apartments down Davis Boulevard, the hospital at the north end of the island was a City of Tampa project, not a sales feature D.P. Davis built to move lots. Construction ran from 1926 to 1927, and it opened in 1927 as Tampa Municipal Hospital, giving the city a modern public facility surrounded on three sides by Hillsborough Bay and the Garrison Channel. Over nearly a century it grew into Tampa General Hospital, the Tampa Bay region\'s primary Level I Trauma Center and academic medical campus, licensed for 982 beds and spanning more than 1.75 million square feet of inpatient towers, rooftop helipads, and garages. Its low island setting makes storm engineering as important as medicine. During Hurricanes Helene and Milton in fall 2024, crews deployed the hospital\'s interlocking AquaFence floodwall around the perimeter, keeping the campus operational while surrounding low streets flooded. That same water pressure drives how the campus grows upward: the 13-story Taneja Surgical, Neuroscience and Transplant Tower topped out in April 2026.',
    audio:
      'Take a quick look north across Tampa General Circle. What you see today is a massive regional medical campus, licensed for 982 beds, with rooftop helipads and the 13-story Taneja Tower rising on the skyline. It started very differently in 1927 as Tampa Municipal Hospital, a city-funded building placed on the north tip of brand-new dredged land, completely separate from D.P. Davis\'s sales buildings down the road. Building a major hospital on a flat island in Hillsborough Bay sounds bold now, and during the 2024 hurricane season it was put to a brutal test. When Helene and Milton pushed storm surge toward the island, crews bolted in the AquaFence floodwall around the campus perimeter, holding back the bay so Tampa\'s primary Level I trauma center could stay open while streets nearby went under water. That seawall, and the new tower that topped out in April 2026, explain why this single north tip has carried half of Davis Islands\' traffic since the 1950s. Head back past the bridge foot onto Davis Boulevard for stop three, Villa de Leon.',
    photo: {
      src: 'https://upload.wikimedia.org/wikipedia/commons/8/88/Tampa_General_Hospital_from_Bayshore_Boulevard.jpg',
      caption: 'Tampa General Hospital from Bayshore Boulevard, 2023.',
      credit: 'DanTD / Wikimedia Commons (CC BY-SA 4.0).',
      year: 2023,
      href: 'https://commons.wikimedia.org/wiki/File:Tampa_General_Hospital_from_Bayshore_Boulevard.jpg',
    },
  },
  {
    n: 3,
    slug: 'villa-de-leon',
    title: 'Villa de Leon (Spanish Apartments)',
    route: 'both',
    status: 'Standing, 1925, National Register 1989',
    address: '16 Davis Blvd, Tampa, FL 33606',
    lat: 27.935541,
    lng: -82.459688,
    mapsQuery: '27.935541,-82.459688',
    lookFor: [
      'The warm stucco exterior and red tile rooflines wrapping around a landscaped central courtyard overlooking Hillsborough Bay.',
      'Arched openings and recessed bays typical of 1920s Mediterranean Revival apartments designed to catch the bay breeze.',
      'How close it sits to the bridge approach, giving you a sense of the original 1925 gateway scale.',
    ],
    history:
      'When motorists drove off the bridge in 1925, two buildings framed the entrance to Davis Islands like matched gateposts. On the north edge sat the Venetian Apartments at 2 Davis Boulevard, torn down in 1965 for the twin bridge span. Right behind it sits the surviving half of the pair: the Spanish Apartments, known today as Villa de Leon. Built in 1925 and designed by Miami architect Martin L. Hampton with Grayburn H. Cooper, the 12,622-square-foot building wraps around an open courtyard facing the water. Hampton understood how to sell Florida land to northern buyers arriving off trains and steamships: give them stucco walls, shaded arcades, barrel tile, and cool interior courts that looked imported from the Mediterranean rather than pumped out of Hillsborough Bay. When the boom cracked and apartments sat half-empty by 1929, smaller buildings like this survived by adapting into long-term residences. Villa de Leon was listed on the National Register of Historic Places on August 3, 1989 (NRIS 89000968) as part of the Mediterranean Revival Style Buildings of Davis Islands survey.',
    audio:
      'Pause right along Davis Boulevard outside number 16. This is Villa de Leon, built in 1925 as the Spanish Apartments, and it is the surviving half of D.P. Davis\'s original welcome gate. When buyers rolled off the wooden bridge a century ago, the Venetian Apartments stood just to the north on your left, and this building greeted them right beside it. Architect Martin L. Hampton and builder Grayburn H. Cooper laid out 12,622 square feet around a breezy inner courtyard, giving northern visitors the stucco, arches, and red tile they expected from a Florida resort town. The Venetian Apartments lost its fight with traffic in 1965, when the city cleared it for the eastbound bridge. Villa de Leon stayed put, earning National Register status in August 1989. Notice its low, intimate scale compared to the newer waterfront towers nearby. That three-story rhythm is what Davis imagined for the whole front door of the islands. Keep walking or rolling a few hundred feet southeast down Davis Boulevard to stop four, number 30, the old Administration Building.',
    photo: {
      src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e4/Spanish_apartments_davis_island.jpg/1280px-Spanish_apartments_davis_island.jpg',
      caption: 'Courtyard of the Spanish Apartments (Villa de Leon) at 16 Davis Boulevard, 2007.',
      credit: 'Wikimedia Commons (CC BY-SA 3.0).',
      year: 2007,
      href: 'https://commons.wikimedia.org/wiki/File:Spanish_apartments_davis_island.jpg',
    },
  },
  {
    n: 4,
    slug: 'administration-building',
    title: 'D.P. Davis Properties Administration Building',
    route: 'both',
    status: 'Transformed, 1925, now Seaborn Day School',
    address: '30 Davis Blvd (historic 32 Davis Blvd), Tampa, FL 33606',
    lat: 27.934741,
    lng: -82.458773,
    mapsQuery: '27.934741,-82.458773',
    lookFor: [
      'The low Mediterranean Revival stucco facade set back on Davis Boulevard, originally numbered 32 Davis Blvd.',
      'Decorative arched windows and tiled rooflines that once framed newsreel cameras during the 1925 lot rush.',
      'Today\'s signage for Seaborn Day School, which has occupied the building since 1930.',
    ],
    history:
      'Operating by March 1, 1925, at a construction cost of $50,000, this building was the on-island command post of D.P. Davis Properties. When prospective buyers crossed the temporary bridge from Bayshore, they came here to inspect plats, sign contracts, and hear Davis\'s sales pitches while dredges still hummed across the southern flats. Promotional newsreel crews filmed in front of the stucco facade, turning fresh sand and wet concrete into nationwide advertising. That boom barely outlasted the wet plaster. By 1926 real estate sales collapsed across Florida, and Davis left for Europe in October of that year. When the successor developer, Stone and Webster\'s Davis Islands, Inc., consolidated its offices into the Bay Isle Commercial Building down on East Davis Boulevard in 1930, this headquarters took on a completely different tenant: Seaborn Day School. Nearly a century later, children still walk through the same stucco doors where Tampa\'s most ambitious real estate campaign was managed.',
    audio:
      'Stop outside 30 Davis Boulevard, right across from Aegean Avenue. Today it is Seaborn Day School, quiet and shaded. In March 1925, this was the loudest, busiest building on Davis Islands. It cost 50,000 dollars to put up, and it served as the on-island headquarters for D.P. Davis Properties, back when the address was 32 Davis Boulevard. Salesmen worked out of these rooms, engineers spread out dredging maps, and newsreel crews set up cameras on the lawn out front to broadcast Tampa\'s miracle island to theaters up north. Within five years, the land rush was over, D.P. Davis was dead, and the company moved its offices down to the Bay Isle building on East Davis. In 1930 Seaborn Day School moved in, and it has stayed here ever since. Think about that turnover: five years as a boom-time sales office, nearly a hundred as a school. Now just turn around and look right across the road into Aegean Avenue for stop five.',
    photo: hcplc(
      'ast-9522',
      '4286',
      'Film crew shooting a promotional newsreel in front of the D.P. Davis Properties Administration Building, 1925.',
      1925,
    ),
  },
  {
    n: 5,
    slug: 'aegean-avenue',
    title: '36 Aegean Avenue and the Lost 32 Aegean Site',
    route: 'both',
    status: '36 standing (1925, National Register 1989). 32 demolished November 2024.',
    address: '36 Aegean Ave and 32 Aegean Ave, Tampa, FL 33606',
    lat: 27.934378,
    lng: -82.459412,
    mapsQuery: '27.934378,-82.459412',
    visitorNote:
      'Private residence and vacant residential lot. View from the public street and sidewalk only. Do not enter the driveways or yards.',
    lookFor: [
      'At 36 Aegean Ave, the ornate Plateresque entrance surround framed in decorative stone detail, designed by Martin L. Hampton.',
      'Just north at 32 Aegean Ave, the empty lot directly across from the old Administration Building where D.P. Davis\'s first island home stood until November 2024.',
      'The tight early-1925 lot widths showing how quickly executive houses went up near the sales headquarters.',
    ],
    history:
      'Directly opposite the Administration Building sat D.P. Davis\'s first pair of residential anchors on the island. Not every 1920s house on Davis Islands was built by Davis\'s company (he sold roughly 3,500 lots to private buyers and speculative builders), which makes these two addresses unusually important. Next door at 32 Aegean Avenue stood D.P. Davis\'s first residence on the islands, where he lived with his two sons by August 1925 until moving south to his larger villa on West Davis Boulevard in May 1926. Following storm damage from Hurricane Helene, 32 Aegean was demolished on November 21, 2024. Right beside it at 36 Aegean Avenue survives the Lauriston G. Moore Model Residence, permitted in 1925 for $15,000, designed by chief architect Martin L. Hampton and built by Logan Brothers Construction Co. Photographed on June 9, 1925 for the Tampa Tribune, it doubled as a company model home and an executive residence under Davis\'s policy requiring company officers to live on the islands. Moore, an officer of D.P. Davis Properties and later vice president of Davis Islands, Inc., lived here until 1944. Listed on the National Register of Historic Places on November 13, 1989 (NRIS 89001964).',
    audio:
      'Please stay on the public sidewalk here, since these are private residential lots. Turn onto Aegean Avenue just across from the school. You are looking at one survivor and one ghost side by side. The open lot at number 32 is where D.P. Davis himself first lived on the islands, moving in with his two sons by August 1925 so he could literally walk across the street to the Administration Building. After Hurricane Helene struck in September 2024, that house came down under a demolition permit in November 2024. Now shift your eyes right next door to number 36. Built in 1925 by Logan Brothers for 15,000 dollars and designed by Martin L. Hampton, this was both a D.P. Davis model home and the home of company officer Lauriston Moore, who lived here until 1944. Look closely at the carved entryway. It is done in the Spanish Plateresque style, which Hampton used to prove these houses were custom architecture, not tract homes. Head back east half a block to Davis Boulevard for stop six, the Palace of Florence.',
    photo: {
      src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/51/House_at_36_Aegean_Avenue.jpg/1280px-House_at_36_Aegean_Avenue.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
      caption: 'Lauriston G. Moore Model Residence at 36 Aegean Avenue, 2007. View from the street.',
      credit: 'Wknight94 / Wikimedia Commons (CC BY-SA 3.0).',
      year: 2007,
      href: 'https://commons.wikimedia.org/wiki/File:House_at_36_Aegean_Avenue.jpg',
    },
  },
  {
    n: 6,
    slug: 'palace-of-florence',
    title: 'Palace of Florence Apartments',
    route: 'both',
    status: 'Standing, 1925, National Register 1989',
    address: '45 Davis Blvd, Tampa, FL 33606',
    lat: 27.934348,
    lng: -82.457568,
    mapsQuery: '27.934348,-82.457568',
    lookFor: [
      'The crenellated parapet along the roofline, modeled loosely on Florence\'s medieval Palazzo Vecchio.',
      'Twin towers framing the central facade and the elevated entrance staircase.',
      'Warm ochre-toned stucco contrasting with the surrounding modern condos and palms.',
    ],
    history:
      'Commissioned by Philip Licata\'s Tampa Investment Company and built in 1925 by contractor R.W. Wishart\'s Island Construction Company, the Palace of Florence Apartments, originally Palazzo Firenze, brought unapologetic Tuscan theater to Davis Boulevard. Italian-born artist Athos Menaboni conceived its exterior loosely after Florence\'s Palazzo Vecchio, while prominent Tampa architect M. Leo Elliott turned the vision into working drawings. Finished as an 18,889-square-foot, 28-unit seasonal apartment hotel, it sat along the boulevard spine directly between the bridge approach and the taller Mirasol rising just to the south. Even among Tampa\'s 1920s Mediterranean Revival buildings, the Palazzo Firenze stood apart: instead of Spanish mission gables, it used notched medieval battlements, twin corner towers, and a formal entry stair. Listed on the National Register of Historic Places on August 3, 1989 (NRIS 89000969), the restored building remains residential apartments today.',
    audio:
      'Cross back to Davis Boulevard and look up at number 45. This is the Palace of Florence, built in 1925 and originally named Palazzo Firenze. Most of the 1920s buildings on this island leaned Spanish or Moorish. This one went straight for medieval Tuscany. Look along the very top edge: those notched battlements were loosely modeled on Florence\'s Palazzo Vecchio, paired with twin towers and a formal entrance stair. An Italian-born artist named Athos Menaboni sketched the concept, and Tampa architect M. Leo Elliott drafted the working plans for Philip Licata\'s Tampa Investment Company. It opened as a 28-unit seasonal apartment hotel for winter buyers escaping northern cold. Put on the National Register in 1989, it is one of the best-preserved pieces of the original boulevard lineup. Notice how hard the builders worked in 1925 to make a sandbar feel centuries old. Continue south along Davis Boulevard toward the tallest vintage tower on the strip: stop seven, The Mirasol.',
    photo: hcplc(
      'ast-9513',
      '8852',
      'Palace of Florence Apartments at 43-47 Davis Boulevard, showing Florentine Revival towers and entrance staircase, 1926.',
      1926,
    ),
  },
  {
    n: 7,
    slug: 'mirasol',
    title: 'The Mirasol',
    route: 'both',
    status: 'Standing, 1926. Demolition permit filed October 2026.',
    address: '84 Davis Blvd (historic 86 Davis Blvd), Tampa, FL 33606',
    lat: 27.931514,
    lng: -82.457162,
    mapsQuery: '27.931514,-82.457162',
    lookFor: [
      'The seven-story central tower flanked symmetrically by two three-story wings, dominating this stretch of Davis Boulevard.',
      'Salmon-tinted Mediterranean Revival stucco detailing and arched window groupings reaching up toward the original rooftop Sky Garden.',
      'The direct sightline straight east toward Seddon Channel and the old yacht basin area.',
    ],
    history:
      'If one building defines Davis Islands\' 1920s skyline, it is the Mirasol. Designed by Miami architect Martin L. Hampton with Tampa architect Franklin O. Adams Jr. supervising, the 57,497-square-foot hotel opened in April 1926 at a construction cost of $750,000, the largest and most ambitious structure completed during D.P. Davis\'s boom. It paired a seven-story central tower with two three-story wings, a grand lobby and dining room, a pioneering rooftop Sky Garden, and a private yacht basin opening toward Hillsborough Bay. Davis kept a personal apartment here when it opened, and for decades it was the tallest residential building on the islands until 1980s condominiums rose near the bridge. Sold in 1931 after Davis\'s death, it ran as a resort hotel through mid-century before converting into apartments in 1962. Despite celebrating its centennial in 2026, the Mirasol is neither on the National Register nor locally landmarked. In January 2026, Tampa City Council denied a rezoning request to return it to a hotel. On October 5, 2026, news outlets reported that D.H. Griffin Wrecking Co. filed a demolition permit on the owners\' behalf, putting the century-old building into a 28-day city review to determine whether it goes before the Historic Preservation Commission.',
    audio:
      'Look up at 84 Davis Boulevard. This is The Mirasol, the centerpiece of D.P. Davis\'s 1925 and 1926 building boom. It cost 750,000 dollars and opened in April 1926 with seven stories in the center, two three-story wings, a grand dining room, a rooftop Sky Garden, and its own boat basin facing the bay. Davis kept an apartment right inside when it opened. After his death at sea later that year, it was sold in 1931, operated as a winter resort hotel for decades, and converted into apartments in 1962. Here is the part most visitors do not realize. Unlike its smaller neighbors the Palace of Florence, Villa de Leon, and the Palmerin, The Mirasol has never received National Register or local historic landmark protection. In January 2026, the Tampa City Council turned down a request to turn it back into a hotel. Then in October 2026, a wrecking company filed a demolition permit on behalf of the owners, triggering a city preservation review. When you stand out front today, you are looking at a building that just turned one hundred, with its future still undecided. Continue south on Davis Boulevard, staying right on West Davis Boulevard, for stop eight.',
    photo: hcplc(
      'ast-9512',
      '3758',
      'Mirasol Plaza and Hotel at 86 Davis Boulevard, front and side facades, September 28, 1934.',
      1934,
      false,
    ),
  },
  {
    n: 8,
    slug: 'west-davis',
    title: 'D.P. Davis\'s Villa Site and West Davis Boulevard',
    route: 'both',
    status: '116 W Davis demolished August 2025. 100 and 131 standing.',
    address: '116 W Davis Blvd (near 100 and 131 W Davis Blvd), Tampa, FL 33606',
    lat: 27.928616,
    lng: -82.457693,
    mapsQuery: '27.928616,-82.457693',
    visitorNote: 'Private residential lots and homes. View strictly from the public street and sidewalk.',
    lookFor: [
      'The vacant lot at 116 W Davis Blvd, where D.P. Davis\'s own $40,000 villa stood from May 1926 until its August 2025 demolition.',
      'Just north at 100 W Davis Blvd, two 1925 speculative houses that were merged into a single home in 1927 and voted Tampa Tribune House of the Year in 1935.',
      'Just south at 131 W Davis Blvd, another pair of 1925 houses merged in 1929 for a Stone and Webster executive.',
    ],
    history:
      'Follow West Davis Boulevard south and you pass right through the story of how the 1926 bust reshaped Davis Islands\' houses. At 116 West Davis Boulevard sat D.P. Davis\'s own $40,000 villa, permitted in August 1925 (City of Tampa Building Permit 26986), designed by Franklin O. Adams Jr., and ready May 23, 1926. Davis lived here briefly in summer 1926 before sailing for Europe aboard the White Star liner Majestic in October. He vanished through a cabin porthole during the Atlantic crossing (accounts split between October 12 and October 13, 1926), leaving his ten-year-old son George asleep next door. Successor Davis Islands, Inc. president Howard G. Philbrook moved into the villa from 1926 to 1930. Listed on the National Register in 1989, the house suffered severe 2024 hurricane damage; on July 15, 2025, Tampa\'s Historic Preservation Commission voted 4-0 to approve demolition on economic hardship, and it came down on August 15, 2025. Steps away, two survivors illustrate what happened to unsold boom-era inventory: 100 West Davis Boulevard began as two separate $8,000 houses merged into one in 1927, and 131 West Davis Boulevard was likewise merged from two $8,000 houses in 1929 for executive Thomas J. Hanlon. Optional two-block detour west: 301 Caspian Street, Arthur Y. Milam\'s $40,000 VP residence by Adams, still standing and National Register listed.',
    audio:
      'Stay on the public sidewalk along West Davis Boulevard here, because every lot on this block is private property. Stop outside number 116. Until August 2025, this was the most personally historic house on the island: D.P. Davis\'s own 40,000-dollar villa, designed by Franklin O. Adams Jr. and finished in May 1926. Davis barely got one summer in it. That October he boarded the liner Majestic for Europe while his ten-year-old son George slept in the cabin next door. During the crossing, Davis disappeared through a porthole in the night. Back in Tampa, people spent years trying to read that loss against the collapse of the Florida land boom. Successor company president Howard Philbrook took over this house, and it made the National Register in 1989. Then the 2024 storms damaged it badly. In July 2025, the Historic Preservation Commission voted four to zero to allow demolition for economic hardship, and by August 15 it was gone. Look slightly north to number 100, and south to number 131. Both survive, and both tell the bust story too: they started as pairs of smaller 8,000-dollar speculative houses that sat unsold, so the successor company literally merged each pair into one larger home. Cut east one short block toward Danube Avenue for stop nine, The Merry Makers Club.',
    photo: hcplc(
      'ast-9401',
      '7814',
      'Residence of D. P. Davis at 116 West Davis Boulevard, about 1926. The house was demolished in August 2025.',
      1926,
      false,
    ),
  },
  {
    n: 9,
    slug: 'merry-makers',
    title: 'The Merry Makers Club',
    route: 'both',
    status: 'Standing, 1926 to present',
    address: '124 Danube Ave (at Barbados Ave), Tampa, FL 33606',
    lat: 27.927944,
    lng: -82.455912,
    mapsQuery: '27.927944,-82.455912',
    lookFor: [
      'The two-story Mediterranean Revival stucco clubhouse anchoring the corner of Danube and Barbados avenues.',
      'The distinctive corner bell tower, red barrel-tile roof, grouped arched windows, and wrought-iron grillework.',
      'The quiet residential corner setting, close to how Burgert Brothers photographers captured it on June 10, 1926.',
    ],
    history:
      'When D.P. Davis platted Davis Islands in the mid-1920s, he donated this prominent corner lot at Danube and Barbados avenues for a single dedicated social club: the Merry Makers Club. Completed by June 1926, the 6,386-square-foot two-story Mediterranean Revival clubhouse featured a corner bell tower, grouped arched windows, wrought-iron grillework, red barrel tile, and a beamed reception hall originally furnished with wicker lounges. Founded as a young adults\' social and dance club, the Merry Makers quickly became a regular stop on Tampa\'s social calendar, hosting dances, receptions, and holiday parties documented repeatedly by the Burgert Brothers between 1926 and 1939. Unlike the cavernous Coliseum a few blocks south or the sprawling Country Club to the southwest, the Merry Makers Club scaled modestly enough to endure the Florida land bust, the Great Depression, and a century of island redevelopment. Today, the Merry Makers Club of Tampa, Florida, Inc. still owns and operates inside the same clubhouse.',
    audio:
      'Turn onto Danube and Barbados avenues and take in this corner building at 124 Danube. This is the Merry Makers Club, finished in June 1926 on land donated by D.P. Davis. Out of all the social venues planned for Davis Islands during the boom, it is the only original 1920s social club still standing and still operating inside its first building. Check out the details: the corner bell tower, the red barrel tile, the wrought-iron grillework, and those grouped arched windows. When the Burgert Brothers photographed it brand new in June 1926, it had a beamed reception hall inside set up with wicker lounges for young Tampa adults throwing dances and holiday receptions. The giant Coliseum burned in 1967, and the Country Club clubhouse came down in 1966, so this smaller building quietly outlasted both of them. If you are heading south by foot toward the Village, stop ten is a quick straight walk down Danube Avenue to Chesapeake: the former site of the Coliseum.',
    photo: hcplc(
      'ast-9501',
      '4323',
      'Newly constructed Merry Makers Club at 124 Danube Avenue, June 10, 1926.',
      1926,
    ),
  },
  {
    n: 10,
    slug: 'coliseum',
    title: 'Davis Islands Coliseum Site',
    route: 'both',
    status: 'Demolished, 1925 to January 26, 1967',
    address: '90 Chesapeake Ave (at Danube Ave), Tampa, FL 33606',
    lat: 27.923681,
    lng: -82.453685,
    mapsQuery: '27.923681,-82.453685',
    lookFor: [
      'The townhouse blocks occupying the footprint at Chesapeake and Danube avenues where a 40,000-square-foot hall once dominated the intersection.',
      'Pause to visualize its size: roughly one full city block long, built by the same group behind the St. Petersburg Coliseum.',
      'The historic 1929 Roman Pool, often grouped with the Coliseum in local lore, actually sits north at 154 Columbia Drive, stop 17.',
    ],
    history:
      'This is the island\'s biggest ghost landmark. Financed through a $450,000 stock sale by the Davis Islands Coliseum Corporation and built in just nine months, the 40,000-square-foot Moorish-style hall opened on December 15, 1925, with fireworks, three orchestras, and billing as the World\'s Greatest Dance Coliseum. Among the largest event halls in the Southeast, it hosted Gasparilla Coronation Balls, concerts, auto shows, and civic conventions. After the boom collapsed, it survived on sheer reinvention. In 1932, Beecroft-Florida Motion Picture Studio leased the floor and erected movie sets inside, though no feature film was finished. In 1936, former manager Harry J. Warner bought it and operated a popular roller-skating rink for over two decades. Sold for $100,000 in 1963, it became a 36-lane bowling alley before standing vacant. Around 9:30 p.m. on Thursday, January 26, 1967, a fire started inside; it went unnoticed for over an hour until firefighters arrived at 10:40 p.m. Twenty-three fire trucks and more than 100 firefighters battled the blaze as roughly a thousand spectators crowded the corner and neighbors wet their roofs with garden hoses. Uninsured, the fire was later blamed on vandals by fire marshal Joe Gomez. Townhouses replaced the rubble. People often ask where the Venetian Pool or Casino stood; the island\'s original 1929 ornate Roman Pool is actually Roy Jenkins Pool, stop 17.',
    audio:
      'Stop right here at Chesapeake and Danube avenues and use your imagination, because today you are looking at townhouses where the wildest building in Davis Islands history used to stand. This was the Davis Islands Coliseum, a 40,000-square-foot Moorish-style dance palace built in nine months and opened December 15, 1925, with fireworks and three orchestras. It hosted Gasparilla coronation balls and packed crowds during the boom. Then it spent the next forty years reinventing itself. In 1932 a movie studio built film sets inside, though it never completed a movie. In 1936 it turned into a roller-skating rink that raised an entire generation of Tampa kids. In 1963 it became a 36-lane bowling alley. Then came Thursday night, January 26, 1967. Fire started inside the vacant hall around nine-thirty. Nobody noticed for over an hour. By the time 23 fire trucks and more than a hundred firefighters rolled up, around a thousand spectators jammed this corner and neighbors stood in their yards spraying garden hoses on their roofs. It was uninsured and later blamed on vandals. By the way, if you have heard stories about a Venetian Pool right next to it, that name mixes up three places: the Venetian Apartments were at the bridge, and the historic 1929 Roman Pool is still open up on Columbia Drive at stop 17. Walkers, turn north two blocks toward East Davis Boulevard for stop 15, the Village. Golf carts and cars, continue southwest just over two blocks to stop 11, the old Country Club site.',
    photo: {
      src: '/stories/coliseum/chesapeake.jpg',
      caption: 'The Coliseum on Chesapeake Avenue, October 5, 1927.',
      credit: 'Burgert Brothers · USF Libraries.',
      year: 1927,
      href: '/stories/davis-islands-coliseum',
    },
  },
  {
    n: 11,
    slug: 'country-club',
    title: 'Davis Islands Country Club and Golf Course Site',
    route: 'cart',
    status: 'Demolished. Course closed 1954. Clubhouse 1966.',
    address: '501 Bosphorous Ave (at Grand Canal), Tampa, FL 33606',
    lat: 27.92095,
    lng: -82.45515,
    mapsQuery: '27.92095,-82.45515',
    lookFor: [
      'The residential lots of the post-1955 Byars-Thompson addition stretching south from Bosphorous Avenue across what were once open fairways.',
      'The 100-foot-wide Grand Canal cutting straight across this part of the island, which served as a water hazard on holes 1, 2, and 3.',
      'The contrast in architecture: mid-century ranch and modern homes sitting over the vanished 1920s fairways.',
    ],
    history:
      'The single largest amenity planned for Davis Islands was its Country Club and nine-hole golf course across the southern half of the island. Designed by Martin L. Hampton, the two-story Mediterranean Revival clubhouse opened here at 501 Bosphorous Avenue in December 1926 with dining rooms, lounges, and a retractable roof that slid open over the dance floor for dancing under the stars. D.P. Davis died at sea two months earlier, so successor Stone and Webster pushed ahead in late January 1927 with a 9-hole, 3,060-yard course designed by golf architect A.W. Tillinghast. The 100-foot-wide Grand Canal cut right across the second hole and guarded the first green and third fairway. Opening festivities ran New Year\'s Eve, December 31, 1928, followed by a members\' tournament January 1, 1929. As for when it closed and who owned it: the Florida Supreme Court, in Burnham v. Davis Islands, Inc. (1956), wrote that Davis Islands, Inc. operated the course until December 31, 1954, and recorded a subdivision plat on April 29, 1955, finding the city never took possession (though historian Rodney Kite-Powell writes the city owned it by the early 1950s). The clubhouse became Florida Defense Force quarters in 1942, Club Copacabana in 1947, Islands Terrace Restaurant in 1948, a ballet school in 1952, and the Davis Memorial Building before demolition in 1966.',
    audio:
      'This is the first cart-and-car-only leg, and it drops you right onto the middle of a vanished golf course. Around 501 Bosphorous Avenue stood the Davis Islands Country Club, opened in December 1926. Martin L. Hampton designed the Mediterranean Revival clubhouse, and its party trick was a retractable roof that slid back over the dance floor so Tampa crowds could dance under open sky. Just south across the 100-foot-wide Grand Canal stretched a nine-hole, 3,060-yard course designed by A.W. Tillinghast, one of America\'s great golf architects. The canal was not scenery. It was a hazard guarding holes one, two, and three. New Year\'s Eve 1928 marked the opening festivities, and golfers played here through December 31, 1954. In April 1955 the owners platted the fairways for houses, triggering a lawsuit that went all the way to the Florida Supreme Court. Meanwhile the clubhouse went through a wild second act: military defense quarters in 1942, a nightclub called Club Copacabana in 1947, a restaurant, and a ballet school, before the wrecking ball took it down in 1966. From here, cruise south toward the very tip of the island for stop 12, the Davis Island Yacht Club.',
    photo: hcplc(
      'ast-9520',
      '4243',
      'Exterior of the Mediterranean Revival Davis Islands Country Club clubhouse at 501 Bosphorous Avenue, 1926.',
      1926,
    ),
  },
  {
    n: 12,
    slug: 'yacht-club',
    title: 'Davis Island Yacht Club',
    route: 'cart',
    status: 'Standing. Club founded 1933. Clubhouse 2004.',
    address: '1315 Severn Ave, Tampa, FL 33606',
    lat: 27.9085,
    lng: -82.4501,
    mapsQuery: '27.9085,-82.4501',
    lookFor: [
      'The 2004 hip-roofed waterfront clubhouse at the southern tip of the island.',
      'Four piers, dry-sail storage, marine hoists, and rows of sailboat masts backed by open Hillsborough Bay.',
      'The southern horizon toward the shipping channel and MacDill peninsula across the water.',
    ],
    history:
      'At the southern point of Davis Islands sits Tampa\'s longest-running sailboat racing club. Founded in 1933 as the Tampa Sailing Squadron and renamed Davis Island Yacht Club in 1941, the club carved out a permanent home facing open Hillsborough Bay just west of the seaplane basin and airport runway approach. For generations it has hosted major Gulf Coast regattas, offshore races, and youth sailing programs, giving Tampa sailors direct, bridge-free access to open bay wind without navigating narrow canals or downtown traffic. Old Tampa Photos records roughly 150 wet slips and 50 dry-storage spaces spread across the club\'s four piers and yard (the club\'s own public pages do not list an official count). The present hip-roofed clubhouse dates to 2004, built to withstand exposed southern winds and bay fetch. This tip is also one of the best vantage points on the island for watching shipping traffic, sailboats tacking back from afternoon races, and late-day light across Hillsborough Bay.',
    audio:
      'Pull up along Severn Avenue at the southern tip of the island. Look out across that forest of masts: you are at the Davis Island Yacht Club, the southernmost landmark on Davis Islands. It started in 1933 as the Tampa Sailing Squadron and took its current name in 1941. What makes this spot special for sailors is simple geography. Push off from these docks and you have straight, bridge-free water right into Hillsborough Bay, with clean sea breeze coming in unobstructed across miles of open bay. The current hip-roofed clubhouse went up in 2004, overlooking four piers, dry-sail racks, and marine hoists that support everything from youth dinghy classes to offshore regattas. Take a minute to look south across the water toward MacDill peninsula and the main shipping channel. When large cargo ships or cruise vessels slide past the bay, you see why this quiet spit of 1920s fill still feels like the edge of the city. Roll just two tenths of a mile north up Severn Avenue to stop 13, the Seaplane Basin and Davis Islands Dog Beach.',
    photo: {
      src: 'https://upload.wikimedia.org/wikipedia/commons/8/87/Davis_Island_Yacht_Club_in_Tampa%2C_Florida_-_Eric_Statzer.jpg',
      caption: 'Davis Island Yacht Club clubhouse and sailboat slips at the southern tip of Davis Islands, 2020.',
      credit: 'Eric Statzer / Wikimedia Commons (CC BY-SA 4.0).',
      year: 2020,
      href: 'https://commons.wikimedia.org/wiki/File:Davis_Island_Yacht_Club_in_Tampa,_Florida_-_Eric_Statzer.jpg',
    },
  },
  {
    n: 13,
    slug: 'seaplane-basin',
    title: 'Seaplane Basin and Davis Islands Dog Beach',
    route: 'cart',
    status: 'Standing, 1935 to present',
    address: '846 to 1002 Severn Ave, Tampa, FL 33606',
    lat: 27.9102,
    lng: -82.4488,
    mapsQuery: '27.9102,-82.4488',
    lookFor: [
      'The sheltered rectangular dredged basin off Hillsborough Bay, originally sized for flying boats taxiing beside the airport.',
      'The public two-lane boat ramp, courtesy dock, and kayak launch area along 846 Severn Ave.',
      'Davis Islands Beach and the fenced sandy Dog Beach at 1002 Severn, a sunset and ship-spotting seawall.',
    ],
    history:
      'During the golden age of coastal aviation in the mid-1930s, building a municipal airport beside the water meant also digging a sheltered basin for amphibious aircraft and flying boats. Dredged alongside Peter O. Knight Airport in the 1930s, this calm inlet gave seaplanes protected water to land, taxi, and tie up steps away from the terminal. As land-based airliners took over after World War II, the basin moved into public recreation. Today the City of Tampa operates a busy two-lane boat ramp and courtesy dock at 846 Severn Avenue alongside Davis Islands Beach and the fenced, sandy off-leash Dog Beach, one of the few places in urban Tampa where dogs can wade straight into Hillsborough Bay. Even if you do not have a boat or a dog, this stretch of seawall along Severn Avenue offers one of the island\'s best open views of the shipping channel, evening sunsets, and light aircraft descending toward Peter O. Knight right behind you.',
    audio:
      'Pause along Severn Avenue between the boat ramp and the sandy shoreline. This sheltered pocket of water looks like it was dug for weekend kayakers and golden retrievers, which is certainly how Tampa uses it now. In the mid-1930s, though, it had a much more glamorous job: it was Tampa\'s Seaplane Basin. Crews dredged this protected harbor right beside Peter O. Knight Airport so flying boats and amphibious planes could touch down in calm water and taxi straight in near the terminal. Once land-based airliners took over after World War II, the public claimed the shoreline. Today you have a two-lane city boat ramp, kayak launch, Davis Islands Beach, and Tampa\'s fenced off-leash Dog Beach, all sharing the same 1930s seaplane cut. It is also the classic sunset spot on the south end. If you look straight back over your shoulder north across the grass and chain-link fence, you are staring straight at the runways of stop 14, Peter O. Knight Airport.',
    photo: hcplc(
      'ast-9321',
      '5413',
      'Seaplane basin on the south tip of Davis Islands, 1954.',
      1954,
      false,
    ),
  },
  {
    n: 14,
    slug: 'airport',
    title: 'Peter O. Knight Airport',
    route: 'cart',
    status: 'Standing, 1934 to present. ICAO: KTPF.',
    address: '825 Severn Ave, Tampa, FL 33606',
    lat: 27.9154444,
    lng: -82.4493889,
    mapsQuery: '27.9154444,-82.4493889',
    lookFor: [
      'The 110-acre general aviation airfield ringed by water on three sides, with two paved runways: 4/22 (3,583 x 100 ft) and 18/36 (2,687 x 75 ft).',
      'The active flight line, hangars, and FBO ramp where small piston and turbine aircraft depart directly over Hillsborough Bay.',
      'Pause to picture a four-engine U.S. Air Force C-17 Globemaster III squeezing onto that short runway in July 2012.',
    ],
    history:
      'Begun in June 1934 as a New Deal Works Progress Administration project, Peter O. Knight Airport (named for Tampa attorney and civic leader Peter Oliphant Knight) was Tampa\'s original commercial airport. To build it, crews filled the southeast entrance to Currituck Channel and merged part of the original three-island plan into a single 110-acre waterfront tip. A Burgert Brothers aerial photo from October 8, 1936 shows the runways already carved out with water on three sides. Its 1938 Florida Keys limestone terminal housed a restaurant, a dance floor, and WPA aviation murals later saved and relocated to Tampa International Airport. Eastern and National Airlines flew out of here until 1946, when larger post-war airliners outgrew the island runways and shifted to Drew Field (today\'s TIA). The airport\'s most famous modern chapter happened on Friday afternoon, July 20, 2012, when an Air Force C-17 Globemaster III carrying 23 passengers and 19 crew (42 people) landed here by mistake, roughly four miles short of MacDill Air Force Base, whose similarly aligned runway is more than three times as long. Crews burned fuel to lighten the jet and took off just before sunset to finish the four-mile hop. Today the Hillsborough County Aviation Authority operates KTPF with 11 hangars and two active runways (4/22 at 3,583 feet and 18/36 at 2,687 feet).',
    audio:
      'Look through the fence at 825 Severn Avenue, at Tampa\'s original commercial airport. Work began in June 1934 as a New Deal WPA project, filling the channel to create 110 flat acres surrounded by water. By October 1936 the runways were already cut, and in 1938 a limestone terminal opened with a restaurant, a dance floor, and WPA aviation murals that you can still see at Tampa International Airport today. If you bought a ticket on Eastern or National Airlines before 1946, you boarded right here. When bigger post-war planes needed longer pavement, the airlines moved to Drew Field, and Peter O. Knight became a lively general aviation field. Now look at the shorter runway running southwest to northeast, 4/22. It is only 3,583 feet long. On Friday afternoon, July 20, 2012, a massive U.S. Air Force C-17 Globemaster cargo jet with 42 people aboard accidentally landed right on it, mistaking it for MacDill Air Force Base four miles away. Getting it out required burning fuel for hours to drop weight, then roaring off just before sunset for a four-mile flight to the right runway. From the airport, cruise straight north up East Davis Boulevard. On your way past 601 E Davis Blvd you will pass Fire Station No. 17, opened 1958 to 1959, home to marine rescue, flooded by about three feet of Helene surge in 2024. Keep going north to stop 15, the Village.',
    photo: {
      src: '/stories/airport/terminal.jpg',
      caption: 'Peter O. Knight Airport terminal, July 9, 1938.',
      credit: 'Burgert Brothers · USF Libraries.',
      year: 1938,
      href: '/stories/an-airport-on-the-bay',
    },
  },
  {
    n: 15,
    slug: 'village',
    title: 'East Davis Boulevard Village and Bay Isle Building',
    route: 'both',
    status: 'Standing, 1926 to present',
    address: '200 to 340 E Davis Blvd (Bay Isle at 238 E Davis Blvd), Tampa, FL 33606',
    lat: 27.926262,
    lng: -82.453521,
    mapsQuery: '27.926262,-82.453521',
    lookFor: [
      'The two-story Bay Isle Commercial Building at 238 E Davis Blvd, anchoring the core of the island\'s commercial village.',
      'Ground-floor storefronts lined with awnings and sidewalks across the 200 to 340 blocks, carrying the rhythm of 1920s neighborhood retail.',
      'Upstairs window bays at Bay Isle, where D.P. Davis Properties relocated its offices in 1930.',
    ],
    history:
      'Every island neighborhood needed a main street where residents could pick up groceries, prescriptions, mail, and coffee without crossing the bridge back to Tampa. East Davis Boulevard became that spine, with 18 cataloged commercial buildings stretching from the 200 to the 340 blocks. Its architectural anchor is the Bay Isle Commercial Building at 238 East Davis Boulevard, completed in April 1926 for $75,000. Designed by Martin L. Hampton with Franklin O. Adams Jr. supervising and built by Grayburn H. Cooper, it originally housed six ground-floor storefronts and second-floor offices. After the land bust emptied the separate Administration Building up near the bridge in 1930, D.P. Davis Properties shifted its remaining offices upstairs into Bay Isle. Over the past century, the Village has cycled from 1920s soda fountains, pharmacies, and corner grocers to post-war pubs and modern dining, while staying almost exclusively low-rise and walkable. If you want a quick modern-history glance nearby, Davis Islands Baptist Church, now South Tampa Fellowship, sits one block south at 211 Como Street, built in 1973.',
    audio:
      'Now you are in the Village, the 200 to 340 blocks of East Davis Boulevard. This is a great place to step out, grab water or coffee, and look up above the awnings. Stop directly in front of number 238, the Bay Isle Commercial Building. It was finished in April 1926 for 75,000 dollars, designed by Martin L. Hampton and Franklin O. Adams Jr. Downstairs were six original storefronts; upstairs were offices. When the boom fizzled out, D.P. Davis Properties left the big Administration Building near the bridge and moved upstairs here in 1930. Over the decades these blocks held pharmacies, grocers, soda fountains, hardware, and neighborhood pubs, keeping the island self-contained long before strip malls existed. Notice how the village still holds a human scale: two stories max on most corners, wide sidewalks, and awnings you can actually walk beneath in Florida sun. Head north up East Davis Boulevard where the street curves left for stop 16, the Palmerin Hotel.',
    photo: {
      src: '/stories/village/1938-village.jpg',
      caption: 'Village area in the 1938-39 USDA aerial mosaic. The Bay Isle Building stands among open Village parcels.',
      credit: 'USDA aerial photography, U.S. Government work.',
      year: 1938,
      href: '/stories/east-davis-boulevard',
    },
  },
  {
    n: 16,
    slug: 'palmerin',
    title: 'Palmerin Hotel (Hudson Manor)',
    route: 'both',
    status: 'Transformed, 1926, National Register 1989, local landmark 1990',
    address: '115 E Davis Blvd, Tampa, FL 33606',
    lat: 27.929769,
    lng: -82.455623,
    mapsQuery: '27.929769,-82.455623',
    lookFor: [
      'The Moorish arched entrance centered on the three-story Mediterranean Revival stucco facade right at the bend into East Davis Boulevard.',
      'Compact, balanced proportions designed to pair visually with the taller Mirasol just up the boulevard.',
      'Historical plaques noting both its 1989 National Register listing and 1990 City of Tampa local landmark status.',
    ],
    history:
      'Sitting at the exact curve where Davis Boulevard bends into East Davis Boulevard, the three-story Palmerin Hotel was Martin L. Hampton\'s intimate companion piece to the towering Mirasol up the road. Completed in early 1926, with its lobby furnished by March 1926, the 28,925-square-foot hotel drew winter visitors, local diners at its restaurant, and small conventions such as the 1928 Florida Association of Osteopathic Physicians and Surgeons. Its arched Moorish doorway, warm stucco walls, and low-slung roofline made it one of the most approachable of Davis\'s boom-era hotels. Unlike the Mirasol, the Palmerin earned full preservation status: it was listed on the National Register of Historic Places on August 3, 1989 (NRIS 89000970) and designated a City of Tampa local historic landmark in 1990. Adaptive reuse has kept it alive and well cared for as the Hudson Manor Assisted Living Facility, showing how smaller Mediterranean Revival buildings can move from 1920s tourism to modern community use.',
    audio:
      'Pause right at the bend in the road outside 115 East Davis Boulevard. This is the Palmerin Hotel, now known as Hudson Manor, and it shows what happens when a 1920s Davis Islands hotel gets both smart reuse and legal protection. Designed by Martin L. Hampton and furnished by March 1926, it was built as the quieter, three-story sister property to the seven-story Mirasol just north of here. Winter guests filled its rooms, conventions met inside, and neighbors ate in its restaurant. Look at that Moorish arched entrance facing the curve of the street. Unlike the Mirasol, the Palmerin earned National Register status in August 1989 and City of Tampa local landmark designation in 1990. Adaptive reuse turned it into an assisted living residence while keeping the facade intact. Walk or roll just around the east side behind it onto Columbia Drive for stop 17, Roy Jenkins Pool.',
    photo: hcplc(
      'ast-9515',
      '8844',
      'Palmerin Hotel at 115 East Davis Boulevard, November 16, 1926.',
      1926,
    ),
  },
  {
    n: 17,
    slug: 'roy-jenkins-pool',
    title: 'Roy Jenkins Pool (1929 Roman Pool)',
    route: 'both',
    status: 'Standing, 1929, restored July 2025',
    address: '154 Columbia Dr, Tampa, FL 33606',
    lat: 27.929236,
    lng: -82.454552,
    mapsQuery: '27.929236,-82.454552',
    lookFor: [
      'The ornate two-story Mediterranean Revival bathhouse by Franklin O. Adams Jr. tucked between East Davis Boulevard and Columbia Drive.',
      'Landscaped pool garden framing what Tampa long nicknamed the Roman Pool.',
      'Fresh post-hurricane finishes from the city\'s $600,000-plus restoration, completed for the July 2025 reopening.',
    ],
    history:
      'Completed in 1929 at a cost of $75,000, the Davis Islands Swimming Pool was one of the last original amenities finished before the Great Depression froze public construction. Designed by Franklin O. Adams Jr. in Mediterranean Revival style and nicknamed the Roman Pool, its ornate two-story bathhouse and enclosed garden outshone every other municipal pool in Tampa except Temple Terrace\'s (since demolished). In 1965 the City of Tampa renamed it for Roy E. Jenkins, a Greater Tampa Swimming Association honorary director known across the South for youth water-safety training. Designated a City of Tampa local historic landmark in 2010 and restored by 2014, the pool remained popular, hitting a peak annual attendance of 28,880 swimmers in 2023. When Hurricane Helene inundated the building in September 2024, everything inside the two-story bathhouse had to be replaced, from pumps and filters to air conditioning, drywall, and the elevator. After more than $600,000 in repairs across multiple city departments, Roy Jenkins Pool reopened on July 9, 2025.',
    audio:
      'Step over to 154 Columbia Drive, just behind Hudson Manor. This is Roy Jenkins Pool, built in 1929 for 75,000 dollars and nicknamed the Roman Pool. Designed by Franklin O. Adams Jr., it was one of the very last pieces of the original Davis Islands plan to actually get finished before the Depression hit. Out of Tampa\'s ornate 1920s pools, this is the survivor. In 1965 the city renamed it for Roy E. Jenkins, a longtime water-safety advocate. It became a local historic landmark in 2010, and in 2023 it drew nearly 29,000 swimmers. Then Hurricane Helene flooded the ground floor in fall 2024, wiping out pumps, filters, air conditioning, drywall, and even the elevator. Nine months and more than 600,000 dollars in repairs later, the pool reopened on July 9, 2025. Take a good look at the bathhouse facade: nearly a hundred years of Tampa summers, storms, and swimming lessons in one building. Continue north along Columbia Drive for our final stop, stop 18, Marjorie Park.',
    photo: hcplc(
      'ast-9530',
      '4606',
      'Davis Islands Swimming Pool, later Roy Jenkins Pool, entrance and adjoining garden, October 10, 1930.',
      1930,
    ),
  },
  {
    n: 18,
    slug: 'marjorie-park',
    title: 'Marjorie Park, Garden Club, Marina, and Tennis Complex',
    route: 'both',
    status: 'Standing, 1925 to present',
    address: '35 to 97 Columbia Dr (Garden Club at 81 Columbia Dr), Tampa, FL 33606',
    lat: 27.932161,
    lng: -82.454966,
    mapsQuery: '27.932161,-82.454966',
    lookFor: [
      'The 17-acre waterfront strip hugging Seddon Channel with direct views straight back across the water to downtown Tampa.',
      'Going south to north: Marjorie Park Marina (97 Columbia Dr, 1926 yacht basin), Junior League of Tampa HQ (87 Columbia Dr, dedicated 1964), Davis Islands Garden Club (81 Columbia Dr, 1957), and Sandra W. Freedman Tennis Complex (59 Columbia Dr, 8 clay courts).',
      'The open seawall promenade where 1926 speedboat races and seaplane moorings once drew boom-time spectators.',
    ],
    history:
      'Named for D.P. Davis\'s wife, Marjorie Merritt Davis, this 17.07-acre civic green along Columbia Drive and Seddon Channel ties together almost every era of Davis Islands history on one walkable waterfront strip. Start at Marjorie Park Marina (97 Columbia Dr), dredged in 1926 as the Marjorie Park Yacht Basin and now offering 32 permanent city slips, transient dockage, fuel, and a 2005 Dock Master station. Just east of the pool sits Davis Islands Park (155 Columbia Dr), whose basketball court was resurfaced for dual basketball and pickleball use in May 2025. Moving north: the Junior League of Tampa headquarters (87 Columbia Dr, dedicated March 8, 1964, on park land deeded in June 1959 under Mayor Nick Nuccio) and the mid-century Davis Islands Garden Club (81 Columbia Dr, organized in 1936, clubhouse built 1957). At 59 Columbia Drive sits the Sandra W. Freedman Tennis Complex, eight clay courts descended from the 1925 Davis Islands Tennis Club (originally at 15 Columbia Drive, home of the Dixie Cup tournament). When Tampa General Hospital expanded in the 1980s, the courts shifted into Marjorie Park and were renamed in 1995 for Tampa\'s first woman mayor, herself a champion player.',
    audio:
      'You made it to the final stop, and it ties the whole island together. This 17-acre waterfront ribbon is Marjorie Park, named in September 1924 for D.P. Davis\'s wife, Marjorie. Walk along Columbia Drive here and you cross four decades of Tampa civic life in three blocks. South by the basin is Marjorie Park Marina, dredged in 1926 for the yachts of Mirasol guests and still run by the city today. Next comes the 1964 Junior League of Tampa headquarters, then the 1957 mid-century Davis Islands Garden Club right on the seawall, and north of that the eight clay courts of the Sandra W. Freedman Tennis Complex. Those courts trace back to the 1925 Davis Islands Tennis Club, displaced by Tampa General Hospital parking in the 1980s and renamed in 1995 for Tampa\'s first woman mayor and former tennis champion. Look straight across Seddon Channel at downtown Tampa\'s skyline, then back toward the bridge. In 1924 this was two muddy flats under shallow water. In just over two years it became a Mediterranean resort suburb, survived a crash, a lost founder, World War II, a fire, and major hurricanes, and settled into one of the most distinctive neighborhoods in Florida. From here, it is half a mile straight back along Columbia Drive and Davis Boulevard to the bridges.',
    photo: hcplc(
      'ast-9531',
      '8352',
      'Davis Islands Garden Club at 81 Columbia Drive along Seddon Channel, April 7, 1958.',
      1958,
      false,
    ),
  },
]

export const tourDetours: TourDetour[] = [
  {
    slug: 'milam',
    title: 'Arthur Y. Milam Residence',
    address: '301 Caspian St, Tampa, FL 33606',
    lat: 27.92418,
    lng: -82.459383,
    mapsQuery: '27.92418,-82.459383',
    note: 'Built 1925 to 1926 for $40,000 by Franklin O. Adams Jr. for the vice president of D.P. Davis Properties. Still standing, National Register listed in 1989.',
    visitorNote: 'Private residence. View from the street only.',
    photo: {
      src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/Tampa_DI_301_Caspian_St01.jpg/1280px-Tampa_DI_301_Caspian_St01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
      caption: 'Arthur Y. Milam Residence at 301 Caspian Street, 2007. View from the street.',
      credit: 'Ebyabe / Wikimedia Commons (CC BY 2.5).',
      year: 2007,
      href: 'https://commons.wikimedia.org/wiki/File:Tampa_DI_301_Caspian_St01.jpg',
    },
  },
  {
    slug: 'fire-station-17',
    title: 'Tampa Fire Rescue Station No. 17',
    address: '601 E Davis Blvd, Tampa, FL 33606',
    lat: 27.921617,
    lng: -82.450059,
    mapsQuery: '27.921617,-82.450059',
    note: 'The island\'s first fire station, housing Tampa\'s marine rescue unit. Opened 1958 per Kite-Powell, or April 1959 per Old Tampa Photos. Flooded by roughly three feet of storm surge during Hurricane Helene in 2024. An elevated rebuild is planned.',
    photo: {
      src: 'https://digitalcommons.usf.edu/gandy_street/2974/preview.jpg',
      caption: 'Fire Station No. 17, Davis Islands, front view with fire trucks in the open bays, 1973.',
      credit: 'George Skip Gandy IV, Gandy Collection, University of South Florida Libraries (CC BY 3.0).',
      year: 1973,
      href: 'https://digitalcommons.usf.edu/gandy_street/1975/',
    },
  },
  {
    slug: 'baptist-church',
    title: 'Davis Islands Baptist Church / South Tampa Fellowship',
    address: '211 Como St, Tampa, FL 33606',
    lat: 27.925976,
    lng: -82.454735,
    mapsQuery: '27.925976,-82.454735',
    note: 'Two-story neighborhood sanctuary built in 1973, one block south of The Village.',
    photo: null,
  },
]

export const fullLoop = tourStops.map((s) => s.n)
export const walkableCore = tourStops.filter((s) => s.route === 'both').map((s) => s.n)

export const stopByNumber = (n: number) => tourStops.find((s) => s.n === n)

export function routeStops(mode: 'full' | 'walk') {
  return mode === 'walk' ? walkableCore : fullLoop
}

export function nextStop(mode: 'full' | 'walk', current: number) {
  const list = routeStops(mode)
  const i = list.indexOf(current)
  if (i < 0) return list[0]
  return list[(i + 1) % list.length]
}

export function prevStop(mode: 'full' | 'walk', current: number) {
  const list = routeStops(mode)
  const i = list.indexOf(current)
  if (i < 0) return list[0]
  return list[(i - 1 + list.length) % list.length]
}
