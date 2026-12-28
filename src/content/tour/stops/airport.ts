import type { TourStop } from '../types'

export const airport: TourStop = {
  slug: 'airport',
  was: 14,
  title: 'Peter O. Knight Airport',
  short: 'the airport',
  route: 'cart',
  fate: 'Flying since the 1930s, still open',
  why: 'In 2012 an Air Force cargo jet landed here by mistake and stopped just short of the grass.',
  stand: {
    say: 'The airport side of the crossing on Severn Avenue, in front of the terminal.',
    facing: 'the airfield, past the near end of the building.',
  },
  cues: [
    {
      title: 'Find the long runway, across the fence.',
      text: 'It runs down toward the bay. On July 20, 2012 an Air Force jet more than half as long as a football field touched down on it and stopped with about ten feet to spare, by witnesses’ reckoning.',
      toward: [-82.45205, 27.9134],
      shot: 'ast-13013',
    },
    {
      title: 'Look past the end of the building.',
      text: 'These are the planes the runway is meant for, small ones, parked out in the open. In September 2024 salt water from Hurricane Helene stood three to four feet deep over all of this.',
      toward: [-82.4502, 27.9136],
    },
    {
      title: 'Picture a tower in the parking lot.',
      text: 'The old terminal stood about there, beside the seawall. It was pale stone with a control tower on top, and it had a restaurant and a dance floor. It came down in 1965.',
      toward: [-82.4493, 27.9121],
      shot: 'ast-13285',
    },
  ],
  hold: {
    shot: 'ast-13285',
    say: 'Look toward the parking lot and hold this up. The photographer was on this side of the old terminal, with the water on the right, as it is for you.',
  },
  shots: [
    {
      asset: 'ast-13285',
      caption: 'The old terminal from the road along the water. The rounded front looked back toward where you are. The striped cones in the grass carry lights.',
      alt: 'A white stepped terminal building with a glass control tower and a rounded front, seen across grass and a post fence, with parked cars and the bay at the right',
      note: 'The library is not sure that the Burgert Brothers took this one.',
    },
    {
      asset: 'ast-13284',
      caption: 'A plane pulled up at the door in 1939. Look past the nose at the tower, with its glass room on top.',
      alt: 'A twin-engine propeller plane seen head on in front of the terminal and its control tower, with people and cars at the right',
    },
    {
      asset: 'ast-13649',
      caption: 'Three men and their luggage beside a National Airlines plane at night. You dressed for it.',
      alt: 'Three men in jackets beside a stack of luggage, with other men behind them under the wing of a dark airplane lettered National Airlines System',
    },
    {
      asset: 'ast-13280',
      caption: 'The Goodyear blimp Ranger, tied to a mast by the nose. The car beside it gives you the size.',
      alt: 'A large silver blimp lettered Goodyear moored to a mast on a grass field, with a pale car and equipment under it',
    },
    {
      asset: 'ast-9322',
      caption: 'The terminal empty in 1962, sixteen years after the airlines left. A later tenant’s name is still on the rounded front.',
      alt: 'The abandoned terminal with stained walls, broken windows and overgrown shrubs, and part of a sign that ends in Institute Inc.',
    },
    {
      asset: 'ast-13013',
      caption: 'What a pilot sees coming in over the channel, in 2016. MacDill Air Force Base is on the far shore, and in 2012 its runway carried the same number.',
      alt: 'A runway seen from the air on approach, with the number 22 painted on it, grass on both sides and a wide bay with a low shore beyond',
    },
  ],
  story: [
    'The pilot was looking for MacDill Air Force Base, about four miles farther on. Its runway points the same way as this one and is more than three times as long. With 42 people aboard, the C-17 came down here instead. It sat for hours, burning off fuel to get lighter. That evening a new crew flew it the last four miles. The Air Force blamed fatigue and human error.',
    'For ten years or so this was where Tampa caught a plane. Work began in 1934 with New Deal labor, on land built up out of the bay. Eastern and National flew from here until 1946, when their new airliners needed more room and went to the field that became Tampa International.',
  ],
  leave: 'Seven murals about flying hung in the old terminal, starting with Icarus. They were saved before it came down. Tampa International lists them in Airside E, if you ever fly out of that one.',
  more: {
    address: '825 Severn Avenue, Tampa, FL 33606',
    history: [
      'Peter O. Knight Airport is named for Peter Oliphant Knight, a Tampa attorney and civic leader. It was begun in June 1934 as a New Deal project and finished with labor of the Works Progress Administration. It was Tampa’s main commercial airport until after World War II.',
      'To make the ground, crews filled the southeast entrance of the Currituck Channel and joined part of the original three-island plan into one piece of about 110 acres at the water’s edge. A Burgert Brothers aerial of October 8, 1936 shows the runways laid out with water on three sides.',
      'Sources give the opening as 1935, 1936 or early 1937. A printed program survives for the dedication, November 27 to 29, 1937, as a combined land and seaplane base. The airport’s own master plan puts the total cost at $426,264.',
      'The administration building was named for the pilot Tony Jannus and faced in limestone from the Florida Keys. It was finished in 1938 with a restaurant, a dance floor and seven murals about aviation, painted by George Snow Hill for the Works Progress Administration. From aerials of 1953 we place it about where the parking lot is now. It was abandoned by 1962 and demolished in 1965. The murals were restored and are listed in the public art collection of Tampa International Airport, in Airside E.',
      'Eastern and National Airlines flew from here until 1946, then moved to Drew Field, which became Tampa International. Another account ends the field’s time as the main airport in 1945.',
      'The C-17 Globemaster III landed on the afternoon of Friday, July 20, 2012 with 23 passengers and 19 crew. The runway was then reported as about 3,400 feet long; the jet is 174 feet long. Witnesses’ estimates of the pavement left over run from six to ten feet. Nobody was hurt. A different crew flew it to MacDill before dark. The Air Force announced its finding of pilot fatigue and error in January 2013.',
      'The runway the jet used is Runway 4/22, now listed at 3,583 by 100 feet. The other is Runway 18/36, 2,687 by 75 feet. They were renumbered in 2011 from 3/21 and 17/35 as magnetic north drifted. The airport’s letters are TPF.',
      'The Hillsborough County Aviation Authority owns the field, which has 11 hangars and service buildings, a ramp for visiting planes and no control tower. Hurricane Helene flooded it on September 26, 2024 and Hurricane Milton followed two weeks later. Night flights resumed on December 6, 2024.',
    ],
    sources: [
      { title: 'Hillsborough County Aviation Authority, Peter O. Knight Airport Master Plan, 2018', href: 'https://www.tampaairport.com/sites/default/files/HCAA%20MP%20-%20TPF%20%20-%20Peter%20O%20Knight%20-%20March%202018.pdf' },
      { title: 'AirNav, KTPF', href: 'https://www.airnav.com/airport/KTPF' },
      { title: 'Rodney Kite-Powell, Tampa General Hospital and Peter O. Knight Airport, Then and Now', href: 'https://dicivic.org/tampa-general-and-peter-o-knight-airport-then-and-now' },
      { title: 'Chip Weiner, Peter O. Knight Airport on Davis Islands, Old Tampa Photos', href: 'https://www.oldtampaphotos.com/peter-o-knight-airport-on-davis-islands' },
      { title: 'Burgert Brothers aerial, October 8, 1936, University of South Florida', href: 'https://digitalcommons.usf.edu/burgert/210/' },
      { title: 'WPA photograph of the administration building, March 3, 1938, University of South Florida', href: 'https://digitalcommons.usf.edu/florida_photograph/79/' },
      { title: 'Tampa International Airport, Public Art Collection', href: 'https://tampaairport.com/public-art-collection' },
      { title: 'The Aviationist, C-17 lands at the wrong airport in Florida, 2012', href: 'https://theaviationist.com/2012/07/21/c-17-wrong-airport/' },
      { title: 'WUSF, A military cargo plane mistakenly lands on a civilian airfield, 2012', href: 'https://www.wusf.org/american-homefront/2012-07-20/a-military-cargo-plane-mistakenly-lands-on-a-civilian-airfield' },
      { title: 'Flying, Cause of C-17 Landing at Too-Small Airport Revealed, 2013', href: 'https://www.flyingmag.com/news-cause-c-17-landing-too-small-airport-revealed/' },
      { title: 'Tampa International Airport news, Peter O. Knight Airport after Hurricane Helene, 2024', href: 'https://news.tampaairport.com/peter-o-knight-airport-remains-closed-after-storm-surge-washes-over-tampas-davis-islands/' },
      { title: 'Tampa International Airport news, Peter O. Knight Airport resumes nighttime operations, 2024', href: 'https://news.tampaairport.com/peter-o-knight-airport-resumes-nighttime-operations/' },
    ],
  },
  audio: [
    'You are at the crossing in front of the terminal, on the airport side of Severn Avenue. Face the field, past the near end of the building.',
    'Look to your left first, over the fence, to the long runway. Now put a jet on it that is longer than half a football field. On a Friday afternoon in July of twenty twelve, an Air Force cargo plane came down right there. It was supposed to be at MacDill, the big base across the bay. It braked as hard as it could, and people who saw it said it stopped about ten feet from the end.',
    'Nobody was hurt. They burned off fuel until the plane was light enough, and just before sunset it got itself off the ground and went the last four miles.',
    'Now look straight ahead. Those little planes are what this field is for these days.',
    'It started out grander. Look to your right, to the parking lot. Tampa’s airline terminal stood about there, pale stone with a glass control tower on the roof. You could have dinner and dance there, and then fly out on Eastern or National. That lasted until nineteen forty-six, when airliners got too big for the island.',
  ],
}
