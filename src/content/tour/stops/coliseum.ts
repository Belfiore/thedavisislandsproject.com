import type { TourStop } from '../types'

export const coliseum: TourStop = {
  slug: 'coliseum',
  was: 10,
  title: 'Where the Coliseum stood',
  short: 'the Coliseum site',
  route: 'both',
  fate: 'Burned in 1967',
  why: 'A dance hall as long as the block stood here. It burned in one night in January 1967.',
  stand: {
    say: 'The corner of Danube and Chesapeake avenues. Look diagonally across the intersection, at the rows of townhouses.',
    facing: 'the townhouse on the opposite corner.',
    note: 'The townhouses are private homes. You can take in the whole block from this corner.',
  },
  cues: [
    {
      title: 'Start at the corner townhouse.',
      text: 'The nearest corner of the Coliseum stood about where that house and its fence are now. The walls were rough stucco over a wooden frame. Nothing of it is left above the ground.',
      toward: [-82.4534, 27.92425],
    },
    {
      title: 'Look along Danube.',
      text: 'The front was on this side. You walked in under a wide arch, between two towers with open tops and little roofs. The name was up on the wall and again in letters on the roof.',
      toward: [-82.45325, 27.9239],
      shot: 'ast-13204',
    },
    {
      title: 'Follow Chesapeake to the end of the houses.',
      text: 'The side of the hall ran that way, to a stage at the far end. Count the front doors you can see. One hall took up about the same ground.',
      toward: [-82.4538, 27.924],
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
      caption: 'The Coliseum from this corner, two years after it opened. The sand and weeds in front are where the houses behind you are now.',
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
      asset: 'ast-9508',
      caption: 'Carpenters building a movie set where people used to dance. Look for the studio lamps on their stands, back toward the stage.',
      alt: 'Men with lumber and a long work table on the dance floor, with more people and studio lamps behind them and the stage at the far end',
    },
    {
      asset: 'ast-13652',
      caption: 'Bowling came last. Somebody has lined these women up and told them all to bowl at once.',
      alt: 'About twenty women in a row at a bowling alley, all stepping up to the lanes at once, with a man standing on the lanes in front of them',
      note: 'The collection files this under 1970. The lanes had closed by 1965 and the building burned in 1967, so it has to be earlier.',
    },
    {
      asset: 'ast-0057',
      caption: 'After the fire. Follow the thin line from the roof of the tower to see what is pulling it over.',
      alt: 'The ruined front of the hall with lumber on the ground, and a square tower with a small roof tipping over in mid-air at the end of a cable',
    },
  ],
  story: [
    'It had been burning for an hour before anybody noticed. That was a Thursday night, January 26, 1967. The hall had been empty for more than a year, and it was not insured. Twenty-three fire trucks came. So did about a thousand people, to watch.',
    'Embers came down all over the neighborhood. People stood in their yards with garden hoses and put them out. The Coliseum was lost, and not one other building was.',
    'It had opened in 1925 with fireworks and three orchestras. When the boom ended it took whatever work it could get: auto shows, a movie studio, twenty years of roller skating, thirty-six lanes of bowling.',
  ],
  leave: 'Go back to the 1967 picture and look at the top of the tower. It is on its way to the ground, and it still has its little roof on.',
  more: {
    address: 'Danube and Chesapeake avenues, Tampa, FL 33606. The lot is 90 Chesapeake Avenue today; the 1931 insurance map numbers the hall 410.',
    history: [
      'The Davis Islands Coliseum Corporation raised $450,000 by selling stock. The hall was built in nine months by the group behind the St. Petersburg Coliseum. It covered about 40,000 square feet, nearly an acre, in a style its owners called Moorish, and it was among the largest halls in the Southeast.',
      'It opened on December 15, 1925, billed as the World’s Greatest Dance Coliseum. It held Gasparilla Coronation Balls, concerts, auto shows and conventions.',
      'The insurance map of 1931 records a frame building with the stage at the west end, electric lights and no heat.',
      'In 1932 the Beecroft-Florida Motion Picture Studio leased the floor and built sets on it. No feature film was finished.',
      'Harry J. Warner, a former manager, bought the hall in 1936 and ran it as a roller rink for more than two decades.',
      'Accounts differ on the bowling. Chip Weiner dates the conversion to 1959. Rodney Kite-Powell puts it after a sale in 1963. The plans called for 36 lanes, a nursery and a playground. The lanes closed in 1965.',
      'This tour used to say that the hall was sold for $100,000 in 1963. Kite-Powell’s account is different: Warner got the building back when the buyers defaulted, was refused permission to make it a grocery, and offered it to the City for $100,000 as a recreation center. The City said no.',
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
    'Then follow Chesapeake the other way, to the end of the houses. The building went that far. Inside there was a dance floor with a stage at the end of it, nearly an acre under one roof.',
    'It opened ten days before Christmas in 1925, with fireworks and three orchestras. When the good times stopped, it tried everything. A movie company moved in and never finished a movie. Then it was a roller rink for more than twenty years, and then a bowling alley. By 1967 it was empty.',
    'The fire started on a Thursday night in January. Nobody noticed for an hour. Then a thousand people came out to watch, and it could be seen from St. Petersburg. Burning embers came down all over the neighborhood. People stood in their yards with garden hoses and put them out.',
    'The Coliseum was the only building lost.',
  ],
}
