// The walks between the stops, as somebody would give them. Every `to` and `via` is a place on the
// ground (longitude, latitude); scripts/compile-tour.ts runs the line between them over measured
// sidewalks and mapped or painted crossings and works out the distances. The tests check the turns
// and "with the road on your left" against that line. Compass words here are not checked.
import type { Leg, Point } from './types'

/** The inside corner of the small public lot at Marjorie Park, where the tour begins and ends. OpenStreetMap way 263659980, access=yes. */
export const start: Point = [-82.456005, 27.933905]

export const walks: readonly Leg[] = [
  {
    from: 'start',
    to: 'marjorie-park',
    steps: [
      { say: 'Walk to the back corner of the parking lot, the end farthest from Columbia Drive. Turn left on the paved path.', to: [-82.455955, 27.933995] },
      { say: 'Follow the path beside the long parking lot, with the cars on your left and the tennis courts on your right.', to: [-82.4562446, 27.9345223] },
      { say: 'Where the lawn opens up, turn right and cross the grass toward the water. Go past the tall palm.' },
    ],
    arrive: 'You are there when the grass ends at the shrubs along the water and the tennis courts are behind you.',
    audio: 'From the back corner of the parking lot, turn left on the paved path. Keep the long parking lot on your left. Where the lawn opens up, turn right and cross the grass toward the water, to the shrubs.',
  },
  {
    from: 'marjorie-park',
    to: 'tampa-general',
    steps: [
      { say: 'Go back across the lawn to the path. Turn left and return to the parking lot, then walk out to Columbia Drive.', via: [[-82.4562446, 27.9345223]], to: [-82.456293, 27.933747] },
      { say: 'Turn right on the Columbia Drive sidewalk, with the road on your left. Walk to the corner of Arbor Place.', to: [-82.4572455, 27.9350518] },
      { say: 'Take the crosswalk to the far side of Columbia, then cross Arbor Place. Keep going up Columbia, now with the road on your right.', via: [[-82.4573825, 27.9349136]], to: [-82.459627, 27.936819] },
      { say: 'At the end of the sidewalk, take the two crosswalks toward the hospital. A small island splits them.', via: [[-82.459834, 27.936772]], to: [-82.459770, 27.936983] },
      { say: 'Follow the path around the little garden to its far edge, facing the hospital driveway.' },
    ],
    arrive: 'You are there when the garden is behind you and the hospital fills the view across the driveway.',
    along: {
      title: 'La Torreta',
      text: 'After the crosswalk on Columbia Drive, look left at the corner house with the square tower. Newspapers of the 1920s called it La Torreta, the Tower. It was built in 1926 for a broker named Herbert Draper, who gave it up to the island’s new owners after the crash. It is still a private home.',
      at: [-82.457449, 27.934742],
    },
    audio: 'Go back past the parking lot to Columbia Drive and turn right. At Arbor Place, take the crosswalk to the far side and keep going up Columbia. At the end, use the two crosswalks toward the hospital, then follow the path around the little garden to its far edge.',
  },
  {
    from: 'tampa-general',
    to: 'bridges',
    steps: [
      { say: 'Go back around the garden and over the same two crosswalks, to the corner of Davis Boulevard.', via: [[-82.459770, 27.936983]], to: [-82.459834, 27.936772] },
      { say: 'Take the next crosswalk over Davis Boulevard, to the sidewalk on the water side.', to: [-82.459959, 27.936648] },
      { say: 'Turn right and follow the sidewalk under the concrete ramp until the seawall is right beside you.' },
    ],
    arrive: 'You are there when open water is right beside you, with one bridge ahead and the other coming ashore on your left.',
    audio: 'Go back over the same two crosswalks, then take the crosswalk over Davis Boulevard to the water side. Turn right and follow the sidewalk under the ramp to the seawall.',
  },
  {
    from: 'bridges',
    to: 'villa-de-leon',
    steps: [
      { say: 'Turn around and go back under the ramp, with the road on your left, to the crosswalk.', to: [-82.459959, 27.936648] },
      { say: 'Cross Davis Boulevard to the far sidewalk.', to: [-82.459823, 27.936684] },
      { say: 'Turn right and walk down Davis Boulevard, with the road on your right.' },
    ],
    arrive: 'Stop at the next crosswalk. The stucco building at number 16, with tile roofs that step down toward the corner, is across the street from you.',
    audio: 'Go back under the ramp and cross Davis Boulevard at the crosswalk. Turn right and walk down the boulevard, with the road on your right, until the stucco apartments with the stepped tile roofs are across the street.',
  },
  {
    from: 'villa-de-leon',
    to: 'administration-building',
    steps: [{ say: 'Keep walking down Davis Boulevard the same way, with the road on your right. You stay on this side.' }],
    arrive: 'You are there when a low building with a round tower is across the street from you.',
    audio: 'Keep walking the same way down Davis Boulevard, on the same side, until you are across from the low building with the round tower.',
  },
  {
    from: 'administration-building',
    to: 'aegean-avenue',
    steps: [
      { say: 'Turn around and walk back up Davis Boulevard, with the road on your left, to the crosswalk by Villa de Leon.', to: [-82.4591512, 27.9356389] },
      { say: 'Cross the boulevard, turn left, and follow the sidewalk as it bends into Aegean Avenue.', via: [[-82.459226, 27.935335]], to: [-82.459189, 27.934954] },
      { say: 'Cross Aegean Avenue and turn right. Walk down the quiet side of the street with the road on your right.' },
    ],
    arrive: 'You are there when number 36 is across the street, with an empty lot to the right of it.',
    audio: 'Go back up to the crosswalk by Villa de Leon and cross the boulevard. Turn left and follow the sidewalk as it bends into Aegean Avenue. Cross Aegean and walk down the far side until number 36 is across the street.',
  },
  {
    from: 'aegean-avenue',
    to: 'palace-of-florence',
    steps: [
      { say: 'Walk back up Aegean Avenue, with the road on your left, to Davis Boulevard.', to: [-82.459029, 27.935028] },
      { say: 'Turn right on Davis Boulevard, with the road on your left. You pass right in front of the old sales office, the one with the round tower.' },
    ],
    arrive: 'You are there when the building with the notched roofline is across the boulevard.',
    audio: 'Walk back up Aegean to Davis Boulevard and turn right. Pass in front of the old sales office and keep going until the building with the notched roofline is across the street.',
  },
  {
    from: 'palace-of-florence',
    to: 'mirasol',
    steps: [
      { say: 'Take the crosswalk over Davis Boulevard, toward the Palace of Florence.', to: [-82.4577995, 27.9343348] },
      { say: 'Turn right and walk down the boulevard, with the road on your right. The tall tower ahead is the Mirasol.' },
    ],
    arrive: 'You are there just before the corner of Bering Street, when the tower is straight across the boulevard.',
    along: {
      title: 'The empty apartments',
      text: 'Across the boulevard on your right, number 58 is a three-story building with its narrow end to the street. It was built as the Boulevard Apartments, and builders were still finishing it in November 1926, after the boom had broken. In 1927, the historian Rodney Kite-Powell writes, it was entirely vacant. It is still apartments.',
      at: [-82.45762, 27.933386],
    },
    audio: 'Take the crosswalk over Davis Boulevard and turn right. Walk down the boulevard with the road on your right. Stop just before Bering Street, across from the tower.',
  },
  {
    from: 'mirasol',
    to: 'west-davis',
    steps: [
      { say: 'Cross Bering Street and keep walking down the boulevard, with the road on your right.', via: [[-82.456462, 27.931153]], to: [-82.456167, 27.930298] },
      { say: 'Where the boulevard splits in two, turn right at the crosswalk. Cross to the point of land between the two streets.', to: [-82.456497, 27.930232] },
      { say: 'Turn left and follow West Davis Boulevard, with the road on your right, to Danube Avenue.', to: [-82.457003, 27.928809] },
      { say: 'Cross Danube Avenue and stop at the corner.' },
    ],
    arrive: 'You are there when the open corner lot at 116 is across West Davis Boulevard.',
    audio: 'Cross Bering Street and keep going down the boulevard. Where it splits, turn right at the crosswalk and cross to the point of land in the middle. Turn left and follow West Davis Boulevard to Danube Avenue. Cross Danube and stop at the corner.',
  },
  {
    from: 'west-davis',
    to: 'merry-makers',
    steps: [
      { say: 'Go back over Danube Avenue, the way you came, and turn right. Walk away from the boulevard, with the road on your right.', via: [[-82.457003, 27.928809]], to: [-82.456399, 27.928555] },
      { say: 'Cross Bosphorous Avenue and keep going on Danube, on the same side.' },
    ],
    arrive: 'You are there when the clubhouse doors are straight across Danube Avenue, a little before Chippewa Avenue comes in on that side.',
    audio: 'Go back over Danube Avenue, the way you came, and turn right. Walk down Danube with the road on your right, and cross Bosphorous Avenue. Stop when the clubhouse doors are across the street.',
  },
  {
    from: 'merry-makers',
    to: 'coliseum',
    steps: [
      { say: 'Keep going down Danube Avenue the same way, with the road on your right. Chippewa Avenue meets it on the other side. Stay on this side and cross Barbados Avenue.', to: [-82.454281, 27.926545] },
      { say: 'Stay on the same side. Cross Biscayne Avenue and go on to Chesapeake Avenue.' },
    ],
    arrive: 'You are there at the corner of Danube and Chesapeake, with rows of townhouses across the intersection.',
    along: {
      title: 'Two blocks of grass',
      text: 'Just before Barbados Avenue, 137 and 141 on your left are two small apartment buildings from 1948. In an aerial photograph from about 1938, this side of the street is open grass. So are both sides of the next two blocks, with street trees along the curbs and no houses.',
      at: [-82.454692, 27.927612],
    },
    audio: 'Keep going down Danube Avenue on the same side, with the road on your right. Cross Barbados and Biscayne avenues. Stop at the corner of Chesapeake Avenue.',
  },
  {
    from: 'coliseum',
    to: 'village',
    steps: [
      { say: 'Turn your back on the townhouses. Walk along Chesapeake Avenue for one short block, with the road on your right, to East Davis Boulevard.', to: [-82.452533, 27.924790] },
      { say: 'Take the crosswalk over East Davis Boulevard and turn left.', to: [-82.452292, 27.924891] },
      { say: 'Walk up the boulevard past the shops, with the road on your left, to Biscayne Avenue.', to: [-82.452927, 27.926103] },
      { say: 'Cross Biscayne Avenue and stop at the corner.' },
    ],
    arrive: 'You are there when the two-story building with the small towers is across the boulevard.',
    audio: 'Turn your back on the townhouses and walk along Chesapeake Avenue to East Davis Boulevard. Take the crosswalk and turn left. Walk up past the shops to Biscayne Avenue, cross it, and stop at the corner.',
  },
  {
    from: 'village',
    to: 'palmerin',
    steps: [
      { say: 'Walk up East Davis Boulevard past the shops, with the road on your left. Cross Barbados Avenue.', via: [[-82.453744, 27.927572]], to: [-82.453848, 27.927688] },
      { say: 'Follow the boulevard as it curves left, almost to Bosphorous Avenue.', to: [-82.455347, 27.929190] },
      { say: 'Take the crosswalk over the boulevard, turn right, and cross Bosphorous Avenue.', via: [[-82.455544, 27.929031], [-82.455672, 27.929131]], to: [-82.455833, 27.929299] },
      { say: 'Walk a few more steps up the boulevard, with the road on your right.' },
    ],
    arrive: 'You are there when the pointed arches are across the boulevard.',
    along: {
      title: 'The island drugstore',
      text: 'Across the boulevard on your left, number 232 is the Davis Islands Pharmacy. The store says it has been here since 1949. For years it had a soda fountain, and later a post office counter, so you could fill a prescription and mail a package in one stop.',
      at: [-82.45369, 27.92658],
    },
    audio: 'Walk up East Davis Boulevard with the road on your left, across Barbados Avenue and around the curve. Just before Bosphorous Avenue, take the crosswalk over the boulevard. Turn right, cross Bosphorous, and stop across from the pointed arches.',
  },
  {
    from: 'palmerin',
    to: 'roy-jenkins-pool',
    steps: [
      { say: 'Go back across Bosphorous Avenue and over the same crosswalk to the other side of the boulevard.', via: [[-82.455833, 27.929299], [-82.455672, 27.929131], [-82.455544, 27.929031]], to: [-82.455347, 27.929190] },
      { say: 'Turn left, then right on Bosphorous Avenue. Walk one short block, with the road on your left, to Columbia Drive.', via: [[-82.455498, 27.929333]], to: [-82.454945, 27.929702] },
      { say: 'Cross Columbia Drive to the water side and turn right. We found no crosswalk marked here, so look both ways.' },
    ],
    arrive: 'You are there when the pool building is across the street and the marina is behind you.',
    audio: 'Go back over Bosphorous Avenue and the same crosswalk. Turn left, then right on Bosphorous, and walk to Columbia Drive. Look both ways, cross to the water side and turn right. The pool is across the street.',
  },
  {
    from: 'roy-jenkins-pool',
    to: 'start',
    steps: [
      { say: 'Turn around and follow Columbia Drive, with the marina on your right and the road on your left.', to: [-82.455586, 27.931415] },
      { say: 'Keep going along the edge of Marjorie Park, under the oaks, to the parking lot.', to: [-82.456293, 27.933747] },
      { say: 'Turn right into the lot.' },
    ],
    arrive: 'You are back where you started.',
    along: {
      title: 'The Garden Club',
      text: 'Just past Bering Street, look right for a long, low building set back behind a driveway. This is the Davis Islands Garden Club, which goes back to 1936. The clubhouse went up in 1957, on land that had been part of Marjorie Park.',
      at: [-82.45495, 27.93213],
    },
    audio: 'Follow Columbia Drive with the marina on your right and the road on your left. Keep going along the edge of the park to the parking lot where you started.',
  },
]

/** For those who leave the hospital out: from the park straight to the bridges. */
export const shortcut: Leg = {
  from: 'marjorie-park',
  to: 'bridges',
  steps: [
    walks[1].steps[0],
    walks[1].steps[1],
    walks[1].steps[2],
    { say: 'Follow the sidewalk around the corner to Davis Boulevard. Take the crosswalk to the water side.', via: [[-82.459834, 27.936772], [-82.459823, 27.936684]], to: [-82.459959, 27.936648] },
    walks[2].steps[2],
  ],
  arrive: walks[2].arrive,
  along: walks[1].along,
  audio: 'Go back past the parking lot to Columbia Drive and turn right. At Arbor Place, take the crosswalk to the far side and keep going up Columbia to the end. Go around the corner, take the crosswalk over Davis Boulevard, turn right, and follow the sidewalk under the ramp to the seawall.',
}
