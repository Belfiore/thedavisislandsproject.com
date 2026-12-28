import type { TourStop } from '../types'

export const seaplaneBasin: TourStop = {
  slug: 'seaplane-basin',
  was: 13,
  title: 'The Seaplane Basin',
  short: 'the seaplane basin',
  route: 'cart',
  fate: 'Enclosed about 1941, still a harbor',
  why: 'This bowl of water was made for planes. The concrete at your feet was their way ashore.',
  stand: {
    say: 'The patch of old concrete between Severn Avenue and the round basin.',
    facing: 'the water and the boats at anchor.',
  },
  cues: [
    {
      title: 'Look down first.',
      text: 'You are on a ramp. In photographs from 1953 and 1954 this slab runs out of the water and up to the end of a runway, so a plane that had landed on the basin could be brought ashore.',
      toward: [-82.44762, 27.91119],
      shot: 'ast-9321',
    },
    {
      title: 'Follow the shore around the bowl.',
      text: 'The arm of land across from you, trees and masts and all, is not natural. In 1939 it was open bay. A few years later there was a curve of bare white sand, put there to keep the waves out.',
      toward: [-82.45, 27.9079],
      shot: 'ast-4276',
    },
    {
      title: 'Now look for dogs.',
      text: 'The sand beyond the bushes is Dog Beach, where they run loose and swim. The storms of 2024 closed it for a while, and the City has since opened it again.',
      toward: [-82.4469, 27.9098],
    },
  ],
  pair: {
    then: 'ast-4254',
    now: 'ast-13716',
    say: 'The same view from over the ship channel, seventy years apart. Find the arm of land in both. In 1953 it has a dirt track and a few boats. In 2024 it has a yacht club, and the basin is dotted with masts.',
  },
  shots: [
    {
      asset: 'ast-9321',
      caption: 'The basin from high above. The ramp is at the far left, a pale slab joining the water to the end of the runway. That is where you are.',
      alt: 'Aerial view of a round basin enclosed by a hooked arm of sand with scattered trees and a dirt road, and a concrete ramp and runway end at the left',
    },
    {
      asset: 'ast-4276',
      caption: 'The arm of sand when it was new, without a tree or a track on it. The white building beside the water is the old airport terminal.',
      alt: 'Aerial view of the airport and a curved arm of bare white sand reaching around a basin, with more new ground at the left',
      note: 'The library gives no date. The arm is missing from pictures of 1939, and the new ground at the left is being filled in one from July 1941.',
    },
    {
      asset: 'ast-9324',
      caption: 'Seaplanes at a boat race in 1926. They could stop anywhere there was water. Look for the rope from the near one to the shore.',
      alt: 'Two biplanes with boat hulls floating in the shallows beside a new seawall, with spectators sitting on it and a pier with a large clock behind',
      note: 'This is not the basin, which was still fifteen years off. The library does not say which shore it is.',
    },
    {
      asset: 'ast-4254',
      caption: 'The whole basin in 1953, with the airport behind it. The old terminal is on the seawall, and the ramp is just around the corner from it.',
      alt: 'Aerial view of the round basin, its arm of land, the airport runways and the houses of Davis Islands beyond',
    },
    {
      asset: 'ast-13716',
      caption: 'The basin in February 2024, seven months before Hurricane Helene. The pale sand on the inside of the curve is Dog Beach.',
      alt: 'Color aerial view of the south end of Davis Islands, with sailboats in the round basin, the airport behind it and tank farms across the channel',
    },
    {
      asset: 'ast-13014',
      caption: 'A small plane at the airport next door in 2016. Look underneath: the body is shaped like a boat, and it has wheels as well.',
      alt: 'A small white airplane with a boat-shaped hull, short fins low on its sides and a propeller at the back, parked among people at an airport',
    },
  ],
  story: [
    'A flying boat needs only a long stretch of quiet water. When Tampa dedicated its airport in November 1937, with three days of celebration, the program called it a land and seaplane base. The water here was still open bay. The arm of sand that shelters it came about four years later, and a map from 1944 labels it the Seaplane Basin.',
    'Then the airlines moved to longer runways on the mainland. Sailors took the basin, and the dogs got the beach.',
    'The idea never quite died. In 2016 a company opened a school at the airport for people who wanted to fly a two-seat plane that can land on a runway or on the bay.',
  ],
  leave: 'Look for two small piers beside the ramp, or what is left of them. By late 2022 they were mostly bare posts. As of December 2026 the City planned to replace the docks here and lay proper moorings for the boats, starting in the spring of 2027.',
  more: {
    address: '846 to 1002 Severn Avenue, Tampa, FL 33606',
    history: [
      'The basin was part of the plan for Peter O. Knight Airport, and older accounts say it was dredged in the 1930s. The photographs tell it more slowly. Aerials of February 1938, March 1939 and July 1939 show open water where the arm of land is now. An undated aerial shows it in fresh sand, and the 1944 and 1947 government maps label the finished basin.',
      'It gave seaplanes sheltered water to land on, taxi and tie up, close to the terminal. We have not found a photograph of a seaplane in the basin, or a record that names the concrete slab as the seaplane ramp. We read that from the aerials of 1953 and 1954, where it joins the runway to the water.',
      'As airliners with wheels took over after World War II, the basin passed to public recreation. It is still charted as the Seaplane Basin.',
      'The City of Tampa runs a boat ramp at 846 Severn Avenue, with two lanes and a dock. It opens on the ship channel, on the other side of the road from the basin. As of December 2026 the City listed it as open day and night, and people launch kayaks here too.',
      'Davis Islands Beach is listed at 864 Severn Avenue, and the dog park and Dog Beach at 1002 Severn, one of the few places in the middle of Tampa where a dog can wade straight into Hillsborough Bay. After Hurricanes Helene and Milton in the fall of 2024 the City’s notice said that Dog Beach had reopened and that the dog park was still closed. We could not confirm whether the dog park has opened since. The City also posts warnings when the water at Davis Islands Beach tests high for bacteria, so look for a sign before anybody swims.',
      'You do not need a boat or a dog to like it here. The strip has views of the ship channel, the sunset over the basin and small planes coming in to land.',
      'The City’s project page for new docks, moorings and channel markers in the basin gives a cost of $1.5 million and construction from March 2027 to January 2028.',
      'ICON Aircraft opened its flight school for the amphibious A5 at the airport in 2016.',
    ],
    sources: [
      { title: 'City of Tampa, Boat Ramps', href: 'https://www.tampa.gov/parks-and-recreation/parks-and-facilities/boat-ramps' },
      { title: 'City of Tampa, Beaches', href: 'https://www.tampa.gov/parks-and-recreation/parks-and-facilities/beaches' },
      { title: 'City of Tampa, Dog Parks', href: 'https://www.tampa.gov/parks-and-recreation/parks-and-facilities/dog-parks' },
      { title: 'City of Tampa, Parks and Recreation Advisories and Notices', href: 'https://www.tampa.gov/parks-and-recreation/advisories-and-notices' },
      { title: 'City of Tampa, Davis Islands Seaplane Basin Mooring Field project', href: 'https://www.tampa.gov/project/pr-21017' },
      { title: 'U.S. Geological Survey, Tampa quadrangles, 1944 and 1947', href: 'https://ngmdb.usgs.gov/topoview/' },
      { title: 'Rodney Kite-Powell, Tampa General Hospital and Peter O. Knight Airport, Then and Now', href: 'https://dicivic.org/tampa-general-and-peter-o-knight-airport-then-and-now' },
      { title: 'Burgert Brothers photographs, Tampa-Hillsborough County Public Library System', href: 'https://digitalcollections.hcplc.org/digital/collection/p15391coll1' },
      { title: 'Flying, Icon Opens Training Center in Tampa', href: 'https://www.flyingmag.com/icon-opens-training-center-in-tampa/' },
    ],
  },
  audio: [
    'You are on a patch of old concrete between Severn Avenue and a round basin. Face the water.',
    'Before you look out, look down. This slab is a ramp. In the early nineteen fifties you can see it from the air, running out of the water and straight up to the end of a runway. The basin was built for seaplanes, and this is where they came ashore.',
    'Now follow the shoreline all the way around. It looks as if it has always been here. In nineteen thirty-nine there was only open bay. A couple of years later a long curved arm of sand kept the waves out, so that a plane could come down on flat water and tie up near the terminal, like a boat.',
    'Look along the sand past the bushes. That is Dog Beach. You may hear it before you see it. The airlines left this end of the island in nineteen forty-six, and in time the dogs moved in. They land on the water too, with a good deal more splash.',
    'If an engine comes up behind you, look back over the road. The airfield is right there, and when the wind suits, small planes come in low beside you.',
  ],
}
