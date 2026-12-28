// The cart loop, for a golf cart or a car: all eighteen stops. Same rules as walks.ts. A step marked
// `foot` is walked. A cart may not use the bridges to the mainland, so it stays on Columbia Drive at
// the hospital, and those two stops are seen on foot.
import type { Leg, Point } from './types'
import { start, walks } from './walks'

const leg = (from: string, to: string) => walks.find((l) => l.from === from && l.to === to)!
const onFoot = (l: Leg): Leg => ({ ...l, steps: l.steps.map((s) => ({ ...s, foot: true as const })) })

/** Columbia Drive, short of the hospital's lanes. */
const hospital: Point = [-82.4588759, 27.9364462],
  davis: Point = [-82.458551, 27.9348933],
  bering: Point = [-82.4562, 27.9314835],
  danube: Point = [-82.45687, 27.9286],
  bosphorous: Point = [-82.4558, 27.92917]

export const drives: readonly Leg[] = [
  { ...onFoot(leg('start', 'marjorie-park')), audio: 'Leave the cart in the lot for this one. ' + leg('start', 'marjorie-park').audio },
  {
    from: 'marjorie-park',
    to: 'tampa-general',
    steps: [
      { say: 'Walk back across the lawn and down the path to the parking lot.', foot: true, via: [[-82.4562446, 27.9345223]], to: start },
      { say: 'Turn right out of the lot onto Columbia Drive. Go past Arbor Place and look for a legal place to park before the hospital’s lanes begin.', to: hospital },
      { say: 'Walk to the end of the Columbia Drive sidewalk and take the two crosswalks toward the hospital. Follow the path around the little garden to its far edge.', foot: true, via: [[-82.459627, 27.936819], [-82.459834, 27.936772], [-82.45977, 27.936983]] },
    ],
    arrive: leg('marjorie-park', 'tampa-general').arrive,
    audio: 'Walk back to the lot. Turn right onto Columbia Drive, go past Arbor Place, and park before the hospital lanes begin. Then walk to the end of the sidewalk, take the two crosswalks, and follow the path around the little garden.',
  },
  { ...onFoot(leg('tampa-general', 'bridges')), audio: 'Leave the cart where it is. ' + leg('tampa-general', 'bridges').audio },
  {
    from: 'bridges',
    to: 'administration-building',
    steps: [
      { say: 'Walk back under the ramp and over the crosswalk. Turn left and follow the sidewalk around the corner to the cart on Columbia Drive.', foot: true, via: [[-82.459959, 27.936648], [-82.459823, 27.936684], [-82.459627, 27.936819]], to: hospital },
      { say: 'Drive back down Columbia Drive and turn right on Arbor Place.', via: [[-82.4573834, 27.9350147]], to: [-82.458066, 27.93443] },
      { say: 'Turn right on Davis Boulevard. Pull over on the right before Aegean Avenue.' },
    ],
    arrive: 'You are there when a low building with a round tower is across the street from you.',
    audio: 'Walk back over the crosswalk and around the corner to the cart. Drive back down Columbia, turn right on Arbor Place, then right on Davis Boulevard. Pull over on the right, across from the low building with the round tower.',
  },
  {
    from: 'administration-building',
    to: 'villa-de-leon',
    steps: [{ say: 'Leave the cart and walk up Davis Boulevard, with the road on your left, to just before the crosswalk.', foot: true }],
    arrive: 'You are there when the stucco building at number 16, with tile roofs that step down toward the corner, is across the street from you.',
    audio: 'Leave the cart and walk up Davis Boulevard, with the road on your left, until the stucco apartments with the stepped tile roofs are across the street.',
  },
  {
    from: 'villa-de-leon',
    to: 'aegean-avenue',
    steps: [
      { say: 'Walk back to the cart, with the road on your right.', foot: true, to: [-82.45851, 27.935034] },
      { say: 'Drive on up Davis Boulevard and turn left on Aegean Avenue. Number 36 is on your right, just past an empty lot. Pull over near it.', via: [davis] },
    ],
    arrive: 'The spot is on the sidewalk across the street from number 36.',
    audio: 'Walk back to the cart. Drive on up Davis Boulevard, turn left on Aegean Avenue, and pull over near number 36, on your right, just past an empty lot.',
  },
  {
    from: 'aegean-avenue',
    to: 'palace-of-florence',
    steps: [
      { say: 'Turn around and go back up Aegean Avenue to Davis Boulevard.', to: [-82.4590399, 27.9353424] },
      { say: 'Turn right on Davis Boulevard. Go past Arbor Place and pull over on the right.' },
    ],
    arrive: 'You are there when the building with the notched roofline is across the boulevard.',
    audio: 'Turn around, go back to Davis Boulevard and turn right. Pull over on the right, across from the building with the notched roofline.',
  },
  {
    from: 'palace-of-florence',
    to: 'mirasol',
    steps: [
      { say: 'Drive on down Davis Boulevard toward the tall tower.', to: [-82.4566292, 27.9314474] },
      { say: 'Turn left on Bering Street and park where the signs allow it.', to: bering },
      { say: 'Walk back to the corner of the boulevard.', foot: true },
    ],
    arrive: 'You are there when the tower is straight across the boulevard.',
    audio: 'Drive on down Davis Boulevard toward the tall tower. Turn left on Bering Street, park, and walk back to the corner.',
  },
  {
    from: 'mirasol',
    to: 'west-davis',
    steps: [
      { say: 'Walk back to the cart on Bering Street.', foot: true, to: bering },
      { say: 'Turn around and go left on Davis Boulevard. Where it splits, keep right on West Davis Boulevard.', via: [[-82.4566292, 27.9314474]], to: [-82.4571711, 27.928763] },
      { say: 'Turn left on Danube Avenue and park.', to: danube },
      { say: 'Walk back to the corner of West Davis Boulevard.', foot: true },
    ],
    arrive: 'You are there when the open corner lot at 116 is across West Davis Boulevard.',
    audio: 'Walk back to the cart. Go left on Davis Boulevard, and keep right where it splits. Turn left on Danube Avenue, park, and walk back to the corner.',
  },
  {
    from: 'west-davis',
    to: 'merry-makers',
    steps: [
      { say: 'Walk back to the cart on Danube Avenue.', foot: true, to: danube },
      { say: 'Drive on along Danube, across Bosphorous Avenue. Pull over before Chippewa Avenue.' },
    ],
    arrive: 'The clubhouse is on your right. The spot is on the sidewalk across from its doors.',
    audio: 'Drive on along Danube Avenue, across Bosphorous, and pull over before Chippewa. The clubhouse is on your right.',
  },
  {
    from: 'merry-makers',
    to: 'coliseum',
    steps: [{ say: 'Stay on Danube Avenue, past Chippewa Avenue and across Barbados and Biscayne avenues, to Chesapeake Avenue. Pull over before the corner.' }],
    arrive: 'The spot is the corner on your left. Rows of townhouses are across the intersection.',
    audio: 'Stay on Danube Avenue, across Barbados and Biscayne, and pull over just before Chesapeake Avenue.',
  },
  {
    from: 'coliseum',
    to: 'country-club',
    steps: [
      { say: 'Stay on Danube Avenue to Trinidad Avenue and turn right.', via: [[-82.4525633, 27.9225042]], to: [-82.45286, 27.92137] },
      { say: 'Turn right on Luzon Avenue. Pull over just before Itasca Avenue.' },
    ],
    arrive: 'The spot is the corner of Luzon and Itasca, on your left.',
    audio: 'Take Danube Avenue to Trinidad Avenue and turn right. Turn right again on Luzon Avenue, and pull over just before Itasca.',
  },
  {
    from: 'country-club',
    to: 'airport',
    steps: [
      { say: 'Turn left on Itasca Avenue and go down to Bosphorous Avenue.', to: [-82.45514, 27.92068] },
      { say: 'Turn left on Bosphorous Avenue and follow it to its end. Turn left on Hudson Avenue, then right on Danube Avenue, to South Davis Boulevard. Turn right there.', to: [-82.4501927, 27.9183992] },
      { say: 'Follow South Davis Boulevard down the west side of the airport to the traffic circle. Take the third exit, Severn Avenue, with the airport on your left.', to: [-82.453819, 27.909933] },
      { say: 'Keep on Severn Avenue to the airport terminal, on your left. Park where the signs allow it.' },
    ],
    arrive: 'You are there at the crossing in front of the terminal.',
    along: {
      title: 'Streets under the airfield',
      text: 'On South Davis Boulevard, look left through the airport fence. In an aerial photograph from about 1938 there are streets out there, and a canal curving past them to the bay. In one from 1957 the canal is filled, the streets are gone, and a runway crosses both.',
      at: [-82.4526, 27.9151],
    },
    audio: 'Turn left on Itasca Avenue, then left on Bosphorous Avenue, and follow it to its end. Turn left on Hudson, right on Danube, and right on South Davis Boulevard. At the traffic circle, take the third exit, Severn Avenue, and keep the airport on your left until you come to the terminal.',
  },
  {
    from: 'airport',
    to: 'seaplane-basin',
    steps: [{ say: 'Go on along Severn Avenue and follow it as it turns right along the water. Pull off the road where the signs allow it.' }],
    arrive: 'You are there when a patch of pale concrete crosses the road, with the round basin on your right.',
    audio: 'Go on along Severn Avenue and follow it as it turns right. Stop where a patch of pale concrete crosses the road, with the basin on your right.',
  },
  {
    from: 'seaplane-basin',
    to: 'yacht-club',
    steps: [{ say: 'Stay on Severn Avenue around the basin until the public road ends. Pull off the road where the signs allow it.' }],
    arrive: 'You are there when the sign says private. The club is across the water of the basin.',
    audio: 'Stay on Severn Avenue around the basin until the public road ends.',
  },
  {
    from: 'yacht-club',
    to: 'village',
    steps: [
      { say: 'Turn around and take Severn Avenue back past the terminal to the traffic circle.', to: [-82.4561417, 27.9108679] },
      { say: 'Take the first exit, South Davis Boulevard, and follow it back up the west side of the airport.', to: [-82.449202, 27.9194372] },
      { say: 'Keep on the boulevard as it bends left and becomes East Davis Boulevard. The shops begin after Chesapeake Avenue. Park in a marked space before Biscayne Avenue and cross it on foot.' },
    ],
    arrive: 'You are there at the far corner of Biscayne Avenue, when the two-story building with the small towers is across the boulevard.',
    along: {
      title: 'The pickleball bank',
      text: 'Just past Chesapeake Avenue, number 337 on your right was a bank for 46 years. It began in 1975 as the Ellis National Bank of Davis Islands and closed in 2021 as a Bank of America. By December 2025 it was a private pickleball court.',
      at: [-82.452329, 27.925339],
    },
    audio: 'Take Severn Avenue back past the terminal to the traffic circle. Take the first exit, South Davis Boulevard, up the west side of the airport. Keep on as it becomes East Davis Boulevard, park near the shops, and walk to the corner of Biscayne Avenue.',
  },
  {
    from: 'village',
    to: 'palmerin',
    steps: [
      { say: 'Drive up East Davis Boulevard past the shops, across Barbados Avenue and around the curve.', to: [-82.4556352, 27.929287] },
      { say: 'Turn left on Bosphorous Avenue and park.', to: bosphorous },
      { say: 'Walk back to the boulevard and turn left. Go a few steps.', foot: true, via: [[-82.455833, 27.929299]] },
    ],
    arrive: 'You are there when the pointed arches are across the boulevard.',
    audio: 'Drive up East Davis Boulevard to Bosphorous Avenue, turn left and park. Walk back to the boulevard and turn left. Stop across from the pointed arches.',
  },
  {
    from: 'palmerin',
    to: 'roy-jenkins-pool',
    steps: [
      { say: 'Walk back to the cart on Bosphorous Avenue.', foot: true, to: bosphorous },
      { say: 'Turn around, cross East Davis Boulevard, and go one block to Columbia Drive.', to: [-82.4549122, 27.9298243] },
      { say: 'Turn right on Columbia Drive. Park where the signs allow it, then cross to the water side.' },
    ],
    arrive: 'You are there when the pool building is across the street and the marina is behind you.',
    audio: 'Walk back to the cart. Cross East Davis Boulevard, go one block to Columbia Drive, and turn right. The pool is on your right. Park, and cross to the water side.',
  },
  {
    from: 'roy-jenkins-pool',
    to: 'start',
    steps: [{ say: 'Turn around and follow Columbia Drive, with the marina and then Marjorie Park on your right. Turn right into the parking lot.' }],
    arrive: 'You are back where you started.',
    audio: 'Turn around and follow Columbia Drive, with the marina and then the park on your right, to the parking lot where you started.',
  },
]
