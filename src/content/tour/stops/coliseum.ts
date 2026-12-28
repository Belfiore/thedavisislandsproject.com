import type { TourStop } from '../types'

export const coliseum: TourStop = {
  slug: 'coliseum',
  was: 10,
  title: 'Where the Coliseum stood',
  short: 'the Coliseum site',
  route: 'both',
  fate: 'Burned in 1967',
  why: 'A dance hall as long as a city block stood here. It burned in one night in January 1967.',
  stand: {
    say: 'The corner of Danube and Chesapeake avenues. Look diagonally across the intersection, at the rows of townhouses.',
    facing: 'the townhouse on the opposite corner.',
    note: 'The townhouses are private homes. You can take in the whole block from this corner.',
  },
  cues: [
    {
      title: 'Start at the corner townhouse.',
      text: 'The nearest corner of the Coliseum stood about where that house and its fence are now. The walls were rough stucco over a wooden frame. Nothing of it is left.',
      toward: [-82.45334, 27.92418],
    },
    {
      title: 'Look along Danube.',
      text: 'The front was on this side. You walked in under a wide arch, between two towers with open tops and little roofs. The name was up on the wall and again in letters on the roof.',
      toward: [-82.45325, 27.9239],
      shot: 'ast-13204',
      detail: [2, 12, 62, 50],
    },
    {
      title: 'Follow Chesapeake to the end of the houses.',
      text: 'The side of the hall ran that way, to a stage at the far end. Count the front doors you can see. One hall took up about the same ground.',
      toward: [-82.45425, 27.92402],
      shot: 'ast-13207',
    },
  ],
  hold: {
    shot: 'ast-13204',
    say: 'The photographer stood on the empty lot behind you. Hold the picture up and put the building’s nearest corner, a little right of the middle, on the corner townhouse. The towers were along Danube. The long low side was along Chesapeake.',
  },
  shots: [
    {
      asset: 'ast-13204',
      caption: 'The Coliseum from this corner, two years after it opened. The sand and weeds in front are where the apartment building behind you is now.',
      alt: 'A large stucco hall with two square towers, a curved gable between them and a rooftop sign reading Coliseum, seen across an empty sandy lot',
    },
    {
      asset: 'ast-13207',
      caption: 'The floor with nobody on it. Find the stage at the far end and the trees painted on its scenery.',
      alt: 'A very long empty dance floor under rows of lit arches, with chairs along both walls and a stage at the far end',
    },
    {
      asset: 'ast-9507',
      caption: 'The same floor on the night of an American Legion ball. Look past the couples in front: the crowd goes all the way back to the stage.',
      alt: 'Hundreds of couples dancing on a crowded floor under a wide arched ceiling, with a dark stage at the far end',
    },
    {
      asset: 'ast-13209',
      caption: 'The crew of a movie company, lined up where people used to dance. The big lamp is on, and it is pointed at you.',
      alt: 'About fifteen people standing on the dance floor among studio lamps and canvas, with one large lamp lit in front and the edge of the stage at the left',
    },
    {
      asset: 'ast-13652',
      caption: 'Bowling came last. About twenty women step up at once, and a man has walked out onto the lanes to face them. It looks like a lesson.',
      alt: 'About twenty women in a row at a bowling alley, all stepping up to the lanes at once, with a man standing on the lanes in front of them',
      note: 'The collection files this under 1970. The lanes had closed by 1965 and the building burned in 1967, so it has to be earlier.',
    },
    {
      asset: 'ast-0057',
      caption: 'After the fire. Look at the lumber on the ground. Under the stucco, the whole place was wood.',
      alt: 'The ruined front of the hall with lumber on the ground, and a square tower with a small roof tipping over in mid-air at the end of a cable',
    },
  ],
  story: [
    'It had been burning for an hour before anybody noticed. That was a Thursday night, January 26, 1967. The hall had been empty for more than a year, and it was not insured. Twenty-three fire trucks came. So did about a thousand people, to watch.',
    'Embers came down all over the neighborhood. People stood in their yards with garden hoses and put them out. The Coliseum was lost, and not one other building was.',
    'It had opened in 1925 with fireworks and three orchestras. When the boom ended it took whatever work it could get: auto shows, a movie studio, twenty years of roller skating, thirty-six lanes of bowling.',
  ],
  leave: 'Go back to the 1967 picture and follow the thin line that runs up from the street. It is a cable, and it is pulling a tower over with its little roof still on.',
  more: {
    address: 'Danube and Chesapeake avenues, Tampa, FL 33606. The lot is 90 Chesapeake Avenue today; the 1931 insurance map numbers the hall 410.',
    history: [
      'The Davis Islands Coliseum Corporation raised $450,000 by selling stock. The hall was built in nine months by the group behind the St. Petersburg Coliseum. It covered about 40,000 square feet, nearly an acre, in a Moorish style, and it was among the largest halls in the Southeast.',
      'It opened on December 15, 1925, billed as the World’s Greatest Dance Coliseum. It held Gasparilla Coronation Balls, concerts, auto shows and conventions.',
      'The insurance map of 1931 records a frame building with the stage at the west end, electric lights and no heat.',
      'In 1932 the Beecroft-Florida Motion Picture Studio leased the floor and built sets on it. No feature film was finished.',
      'Harry J. Warner, a former manager, bought the hall in 1936 and ran it as a roller rink for more than two decades.',
      'Accounts differ on the bowling. Chip Weiner dates the conversion to 1959. Rodney Kite-Powell puts it after a sale in 1963. The plans called for 36 lanes, a nursery and a playground. There was a bar called the Peacock Lounge. The lanes closed in 1965.',
      'An earlier version of this tour had the hall sold for $100,000 in 1963. In Kite-Powell’s account that was a price nobody paid: Warner got the building back when the buyers defaulted, could not get the zoning to make it a grocery, and offered it to the City for $100,000 as a recreation center. The City said no.',
      'The fire began at about 9:30 in the evening and was not reported for more than an hour; firefighters went to work at 10:40. More than a hundred of them fought it past midnight. Kite-Powell writes that it could be seen from St. Petersburg and that it smoldered into the next night. The fire marshal, Joe Gomez, blamed vandals.',
      'County records date the townhouses on the corner to 1976. Others on the block are from the early 1980s.',
      'People sometimes ask where the Venetian Pool or the Casino was. They are usually thinking of the pool that was nicknamed the Roman Pool. It is still open, as Roy Jenkins Pool, at 154 Columbia Drive.',
    ],
    sources: [
      { title: 'Rodney Kite-Powell, The Davis Islands Coliseum', href: 'https://dicivic.org/davis-islands-coliseum' },
      { title: 'Chip Weiner, Davis Islands Coliseum (Old Tampa Photos)', href: 'https://www.oldtampaphotos.com/davis-islands-coliseum' },
      { title: 'Sanborn Map Company, Insurance Maps of Tampa, 1931', href: 'https://ufdc.ufl.edu/AA00041226/00001' },
      { title: 'Skip Gandy, Davis Islands Coliseum Bowling Demolition, 1967', href: 'https://digitalcommons.usf.edu/gandy_street/1054' },
      { title: 'Hillsborough County Property Appraiser, parcel records', href: 'https://maps.hillsboroughcounty.org/arcgis/rest/services/InfoLayers/HC_Parcels/FeatureServer/0' },
    ],
  },
  audio: [
    'Stand at the corner of Danube and Chesapeake and look diagonally across the intersection, at the townhouses.',
    'Take the corner house first. The nearest corner of the Davis Islands Coliseum stood about there. Now look along Danube. That was the front: two towers with open tops, and a wide arch between them to walk in under.',
    'Then follow Chesapeake the other way, to the end of the houses. The building went about that far. Inside was one long dance floor, with a stage at the end.',
    'There is a photograph of it from 1929, on the night of an American Legion ball. Hundreds of couples are on the floor, and the crowd goes all the way back to the stage. The insurance men noted that the hall had electric lights and no heat.',
    'Filling a room that size got harder when the boom was over. In 1932 a movie company rented the floor and put up sets on it, and never finished a feature. After that it was a roller rink, for more than twenty years. Then it was a bowling alley.',
    'The lanes closed in 1965. The building was empty when it caught fire, one night in January of 1967. The fire marshal blamed vandals. You could see it burning from St. Petersburg.',
  ],
}
