import type { TourStop } from '../types'

export const seaplaneBasin: TourStop = {
  slug: 'seaplane-basin',
  was: 13,
  title: 'The Seaplane Basin',
  short: 'the seaplane basin',
  route: 'cart',
  fate: 'Enclosed in the early 1940s, still a harbor',
  why: 'This round harbor was built for airplanes. Sailboats have it now.',
  stand: {
    say: 'The patch of old concrete between Severn Avenue and the round basin.',
    facing: 'the water and the boats at anchor.',
  },
  cues: [
    {
      title: 'Look down first.',
      text: 'Photographs from 1953 and 1954 show this slab running from the end of a runway down into the water. We take it for the ramp where seaplanes came ashore, though we have found no record that says so.',
      shot: 'ast-9321',
      detail: [0, 20, 38, 38],
    },
    {
      title: 'Follow the shore around the bowl.',
      text: 'The arm of land across from you, trees and masts and all, is not natural. In 1939 it was open bay. By the time a map was made in 1944, somebody had laid down a long curve of white sand to keep the waves out.',
      toward: [-82.45, 27.9079],
      shot: 'ast-4276',
      detail: [46, 30, 54, 42],
    },
    {
      title: 'Find the sand past the bushes.',
      text: 'That is Davis Islands Beach, and dogs are not allowed on it. They have a beach of their own behind you, across the road on the ship channel, where they can run loose and swim. We could not confirm what has reopened since the storms of 2024, so go by the signs.',
      toward: [-82.4472, 27.9098],
    },
  ],
  pair: {
    then: 'ast-4254',
    now: 'ast-13716',
    say: 'Nearly the same view from over the ship channel, seventy-one years apart. Find the arm of land in both. In 1953 it has a dirt track and a few boats. In 2024 it has a yacht club, and the basin is dotted with masts.',
  },
  shots: [
    {
      asset: 'ast-9321',
      caption: 'The basin from high above. You are at the far left, on the pale slab that joins the water to the end of the runway.',
      alt: 'Aerial view of a round basin enclosed by a hooked arm of sand with scattered trees and a dirt road, and a concrete slab and the end of a runway at the left',
    },
    {
      asset: 'ast-4276',
      caption: 'The arm of sand when it was new, without a tree or a track on it. The white building beside the water is the old airport terminal.',
      alt: 'Aerial view of the airport and a curved arm of bare white sand reaching around a basin, with more new ground at the left',
      note: 'The library gives no date. The ground at the left, finished here, was still being filled in photographs of July 1941, so the picture is later than that.',
    },
    {
      asset: 'ast-9324',
      caption: 'Seaplanes at a boat race in 1926. They could stop anywhere there was water. Look for the rope from the near one to the shore.',
      alt: 'Two biplanes with boat hulls floating in the shallows beside a new seawall, with spectators sitting on it and a pier with a large clock behind',
      note: 'This is not the basin, which was still years off. The library does not say which shore it is.',
    },
    {
      asset: 'ast-4254',
      caption: 'The whole basin in 1953, with the airport behind it. The old terminal is on the seawall, and the slab is just around the corner from it.',
      alt: 'Aerial view of the round basin, its arm of land, the airport runways and the houses of Davis Islands beyond',
    },
    {
      asset: 'ast-13716',
      caption: 'The basin in February 2024, seven months before Hurricane Helene. Dog Beach is the pale strip on the near shore, just to the right of the boat ramp’s docks.',
      alt: 'Color aerial view of the south end of Davis Islands, with sailboats in the round basin, the airport behind it and tank farms across the channel',
    },
    {
      asset: 'ast-13014',
      caption: 'A small plane at the airport next door in 2016. Look underneath: the body is shaped like a boat, and it has wheels as well.',
      alt: 'A small white airplane with a boat-shaped hull, short fins low on its sides and a propeller at the back, parked among people at an airport',
    },
  ],
  story: [
    'A flying boat needs only a long stretch of quiet water. When Tampa dedicated its airport in November 1937, with three days of celebration, the program called it a land and seaplane base. The water here was still open bay. The arm of sand that closes it in came in the early 1940s, and a government map from 1944 labels the finished circle the Seaplane Basin.',
    'Then the airlines moved to longer runways on the mainland, and the sailboats came in. We have looked for a photograph of a seaplane floating here, without luck.',
    'The idea came back in 2016, when a company opened a school at the airport for people who wanted to fly a two-seat plane that can land on a runway or on the bay.',
  ],
  leave: 'Two small piers stand beside the slab, or what is left of them. In an aerial photograph from January 2023 they are mostly bare posts. As of December 2026 the City planned to replace the docks here and lay proper moorings for the boats, starting in the spring of 2027.',
  more: {
    address: '846 to 1002 Severn Avenue, Tampa, FL 33606',
    history: [
      'The basin was part of the plan for Peter O. Knight Airport, and older accounts say it was dredged in the 1930s, with part of the money from the Works Progress Administration. The photographs tell it more slowly. Aerials of February 1938, March 1939 and July 1939 show open water where the arm of land is now. An undated aerial, taken after July 1941, shows it in fresh sand, and the 1944 and 1947 government maps label the finished basin.',
      'It was meant to give seaplanes sheltered water to land on, taxi and tie up, close to the terminal. We have not found a photograph of a seaplane in the basin, or a record that names the concrete slab as the seaplane ramp. We read that from the aerials of 1953 and 1954, where it joins the runway to the water.',
      'As airliners with wheels took over after World War II, the basin passed to public recreation. It is still charted as the Seaplane Basin.',
      'The City of Tampa runs a boat ramp at 846 Severn Avenue, with two lanes and a dock. It opens on the ship channel, on the other side of the road from the basin. As of December 2026 the City listed it as open day and night, and people launch kayaks here too.',
      'Davis Islands Beach, on the basin, is listed at 864 Severn Avenue. The City allows dogs only on the beaches it sets aside for them. The one here, Dog Beach, is at 1002 Severn, a fenced strip of sand on the ship channel, north of the boat ramp, and one of the few places in the middle of Tampa where a dog can wade straight into Hillsborough Bay. The dog park is a separate lot south of the ramp. A City notice after Hurricanes Helene and Milton in the fall of 2024 is reported to have said that Dog Beach was open and the dog park closed. As of December 2026 we could not confirm either one. The City also posts warnings when the water at Davis Islands Beach tests high for bacteria, so look for a sign before anybody swims.',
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
    'Before you look out, look down. In photographs taken from the air in the early nineteen fifties, this slab runs from the end of a runway straight down into the water. The basin was built for seaplanes, and we think this is where they came ashore.',
    'Now follow the shoreline all the way around. It looks as if it has always been here. In nineteen thirty-nine there was only open bay. A few years later a long curved arm of sand kept the waves out, so that a plane could come down on flat water and tie up near the terminal, like a boat.',
    'The sand past the bushes is for people. Dogs have a beach of their own behind you, across the road on the ship channel, and you may hear it from here. The airlines left this end of the island in nineteen forty-six, and in time the dogs moved in. They land on the water too, with a good deal more splash.',
    'If you hear an engine, look back over the road. The end of a runway is right there, and when the wind suits, small planes come in low beside you.',
  ],
}
