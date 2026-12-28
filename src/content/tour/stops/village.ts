import type { TourStop } from '../types'

export const village: TourStop = {
  slug: 'village',
  was: 15,
  title: 'The Village',
  short: 'the Village',
  route: 'both',
  fate: 'Shops here since 1926',
  why: 'For more than twenty years, this was the only shop building on the island’s one shopping street.',
  stand: {
    say: 'The corner of East Davis Boulevard and Biscayne Avenue. Look across the boulevard at the two-story building with the small towers.',
    facing: 'the Bay Isle Building and its courtyard.',
  },
  cues: [
    {
      title: 'Look up at the little towers.',
      text: 'There are three, each with its own small tile roof: one at the street end of each wing, and one at the back. They make one building look like several. Leaves may be hiding one.',
      toward: [-82.453423, 27.926355],
      shot: 'ast-9201',
      detail: [48, 27, 46, 40],
    },
    {
      title: 'Look into the courtyard.',
      text: 'The building bends around it with arches along both sides, so you could go from shop to shop in the shade. In 1941 the middle was lawn. The fountain came later.',
      toward: [-82.45342, 27.92622],
      shot: 'ast-9803',
    },
    {
      title: 'Now look upstairs.',
      text: 'Those windows were offices. After the boom, the company that had been selling the island gave up its own headquarters near the bridge and moved in up there, over the shops.',
      toward: [-82.453532, 27.926291],
      shot: 'ast-9201',
      detail: [38, 33, 32, 22],
    },
  ],
  pair: {
    then: 'ast-9201',
    now: 'ast-9802',
    say: 'Both were taken from across the intersection, the second one closer in. Find the two narrow windows with round tops, under the middle tower. In 1941 you could see the whole building. By 2007 you had to look for it through the trees.',
  },
  shots: [
    {
      asset: 'ast-9201',
      caption: 'Bay Isle when it still had these blocks to itself. Look to either side of it: trees, and no neighbors.',
      alt: 'A two-story stucco building with two arcaded wings meeting at an open corner, three small tiled towers, palms and a utility pole in front',
      note: 'The library calls it only an office building on Davis Islands. The building in the picture is Bay Isle.',
    },
    {
      asset: 'ast-9802',
      caption: 'The same corner in 2007, painted yellow, with a fence and umbrellas where the lawn was.',
      alt: 'The yellow Bay Isle Building in 2007 behind trees, a low fence and a sign reading Bay Islands Plaza',
    },
    {
      asset: 'ast-0058',
      caption: 'The street in the 1960s: a grocery with its own parking lot. The long low roof at the far left is the Coliseum, where people were bowling by then.',
      alt: 'A low modern grocery store with posters in its windows, a wide street in front, one tall palm, and a long curved roof behind it at the left',
    },
    {
      asset: 'ast-9805',
      caption: 'Close to the view from your side of the boulevard, in 2007. This is how much of a building one oak can hide.',
      alt: 'A large oak at the curb with the yellow arcaded building and courtyard umbrellas behind it',
    },
    {
      asset: 'ast-9803',
      caption: 'The courtyard in 2007. The fountain has three bowls, one above the other.',
      alt: 'A courtyard with a white three-tier fountain, umbrellas and palms, in front of a two-story yellow building with arches',
    },
  ],
  story: [
    'Bay Isle was ready in April 1926, with six shops downstairs and offices above. It was the first business block on the island. Then the boom ended. An aerial photograph from the winter of 1938 to 1939 shows it still alone on these blocks.',
    'Most of the houses came after the war, and then the shops did. The pharmacy up the block says it started in 1949, soda fountain included. By 1952 there was a supermarket under the arches here. By 1956 there were twenty-six business addresses along the boulevard, and two of them were gas stations.',
  ],
  leave: 'This is a good corner to sit down and eat something. DI Coffee Bar (214), 220 East and Grecian Island (223) are up the boulevard, on the way to the next stop. Check their hours. Before you go, look across Biscayne at the store on the other corner. In 1931 a mapmaker drew a building with arches there, marked “From Plans.” As far as we can tell, nobody ever built it.',
  more: {
    address: '200 to 340 East Davis Boulevard, Tampa, FL 33606. The Bay Isle Building is number 238.',
    history: [
      'The island’s shops were kept to East Davis Boulevard, so that people could get groceries, prescriptions and mail without going back over the bridge. This site has cataloged 18 commercial buildings in the 200 and 300 blocks. Nearly all of them are low, and the whole stretch can be walked in a few minutes.',
      'The Bay Isle Commercial Building was begun in August 1925 and finished in April 1926. The National Register papers give the cost as $75,000, and Chip Weiner gives $150,000. It had six storefronts on the ground floor and offices on the second. Grayburn H. Cooper built it.',
      'Sources name two architects. The National Register papers say Martin L. Hampton, with Franklin O. Adams Jr. supervising. The Tampa Bay History Center and one article by Rodney Kite-Powell say M. Leo Elliott.',
      'Stone & Webster, the firm that took over the development in August 1926, had offices upstairs by 1928. D.P. Davis Properties left the Administration Building near the bridge and moved its offices into the same floor in 1930.',
      'The island filled in slowly. It had 92 homes in 1931, 175 in 1941 and 1,375 in 1961. County records and maps show the next buildings on Bay Isle’s side of the block, numbers 230 and 232, going up in 1950 and 1951.',
      'The pharmacy at 232 gives its founding as 1949, with a soda fountain and a post office counter, and was open as of December 2026. Over the years the street has also had grocers, pubs and restaurants. A supermarket at number 304 opened in 1955 and lasted until 2002.',
      'The arcaded building drawn on the southeast corner appears on the 1931 Sanborn insurance map. The lot was later a gas station. The store there now dates from 1996.',
      'The church close by at 211 Como Street was built in 1973, according to the county. It was the Davis Islands Baptist Church and is now South Tampa Fellowship. The church’s own history puts its worship center in 1962 and gives the address as 97 Biscayne Avenue.',
    ],
    sources: [
      { title: 'National Register of Historic Places Registration Form, Bay Isle Commercial Building, 1989', href: 'https://npgallery.nps.gov/GetAsset/5deebfe3-7d6f-4883-b5cc-d78e8fe000f7/' },
      { title: 'Rodney Kite-Powell, Davis Islands from October 1926 Until the Crash of 1929', href: 'https://digitalcommons.usf.edu/sunlandtribune/vol25/iss1/11' },
      { title: 'Rodney Kite-Powell, The Continued Evolution of Davis Islands, 1931 to 1961', href: 'https://digitalcommons.usf.edu/sunlandtribune/vol27/iss1/9' },
      { title: 'Tampa Bay History Center, Ahead of Its Time', href: 'https://tampabayhistorycenter.org/blog/ahead-of-its-time-davis-islands-promises-more-than-florida-sunshine/' },
      { title: 'Chip Weiner, Bay Isle Building (Old Tampa Photos)', href: 'https://www.oldtampaphotos.com/bay-isle-building-238-east-davis-boulevard' },
      { title: 'Davis Islands Pharmacy, history', href: 'https://davisislandspharmacy.com/about-us/history' },
      { title: 'Davis Islands Pharmacy, post of December 10, 2026', href: 'https://x.com/DIPharmacy1/status/2131080326248108049' },
      { title: 'Hillsborough County, aerial photographs of 1938 and 1939', href: 'https://maps.hillsboroughcounty.org/arcgis/rest/services/Aerials/HC_Aerials1938_WGS/ImageServer' },
      { title: 'Sanborn Map Company, Insurance Maps of Tampa, 1931', href: 'https://ufdc.ufl.edu/AA00041226/00001' },
    ],
  },
  audio: [
    'You are at the corner of East Davis Boulevard and Biscayne Avenue. Face across the boulevard, to the two-story building with the small towers. It is called Bay Isle.',
    'Count the towers. There should be three, each with its own little tile roof. If you only get two, blame the trees.',
    'Now look down into the courtyard, where the two wings open toward the corner. The shops were behind the arches at the bottom, so you could stay in the shade and go from door to door.',
    'Look at the windows upstairs. Those were offices. The company that sold the island used to have a headquarters of its own, up by the bridge. After the boom it moved in here, above the shops.',
    'When this building opened, in the spring of 1926, it was supposed to be the start of a main street. Then the island stopped selling. In 1931 there were ninety-two homes on all of it, which is not many people to keep six shops open. The next building on that side of the street did not go up until 1950.',
    'By 1952 a sign over the arches on the left said Davis Island Super Market. Three years later the street had another supermarket, and that one lasted until 2002.',
  ],
}
