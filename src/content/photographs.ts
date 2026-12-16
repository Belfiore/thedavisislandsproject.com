import type { PhotoId } from './records'

type Photograph = {
  id: PhotoId
  year: number
  precision: 'day' | 'month' | 'season'
  collection: 'From the air' | 'Swimming pool' | 'The Village' | 'Airport'
  print: string
  negative: string
  placeId?: string
  storyId?: string
  note: string
}

export const collection: Photograph[] = [
  {
    id: 4262,
    year: 1926,
    precision: 'day',
    collection: 'From the air',
    print: 'PA 3045',
    negative: '17603',
    storyId: 'S001',
    note: 'A narrow strip of land curls into the bay. The library catalogs this print in the Burgert Brothers collection. A Harrison Maxfield imprint is visible on the image.',
  },
  {
    id: 2390,
    year: 1927,
    precision: 'day',
    collection: 'From the air',
    print: 'PA 1115',
    negative: '23976',
    storyId: 'S001',
    note: 'Looking north, a dark line leads from the dredge toward the pale ground of the new development.',
  },
  {
    id: 4604,
    year: 1930,
    precision: 'day',
    collection: 'Swimming pool',
    print: 'PA 3391',
    negative: '31139',
    placeId: 'P001',
    storyId: 'S002',
    note: 'Spectators crowd both sides of the water. This photograph documents a competition by February 1930. The exact date of the first public swim remains open.',
  },
  {
    id: 4605,
    year: 1930,
    precision: 'day',
    collection: 'Swimming pool',
    print: 'PA 3393',
    negative: '32400',
    placeId: 'P001',
    storyId: 'S002',
    note: 'From a corner of the raised deck, the photographer could see across the rooftops. The garden entrance was photographed on the same day.',
  },
  {
    id: 4606,
    year: 1930,
    precision: 'day',
    collection: 'Swimming pool',
    print: 'PA 3392',
    negative: '32399',
    placeId: 'P001',
    storyId: 'S002',
    note: 'Two towers frame the entrance to the pool. Look above the garden for the diving platform on the upper level.',
  },
  {
    id: 4617,
    year: 1932,
    precision: 'month',
    collection: 'Swimming pool',
    print: 'PA 3403',
    negative: '34936',
    placeId: 'P001',
    storyId: 'S002',
    note: 'A diver is just visible above the entrance. The catalog records 1932, with June specified in the notes for the negative.',
  },
  {
    id: 5396,
    year: 1939,
    precision: 'month',
    collection: 'Airport',
    print: 'PA 4200',
    negative: 'V2029',
    placeId: 'P003',
    storyId: 'S004',
    note: 'At ground level, the administration building almost disappears behind the engines of a parked aircraft.',
  },
  {
    id: 4205,
    year: 1939,
    precision: 'day',
    collection: 'Airport',
    print: 'PA 2989',
    negative: 'V2103',
    placeId: 'P003',
    storyId: 'S004',
    note: 'Crossing runways fill the foreground. Across the channel, Tampa’s skyline is visible through the haze.',
  },
  {
    id: 1980,
    year: 1947,
    precision: 'day',
    collection: 'Swimming pool',
    print: 'PA 693',
    negative: '62156',
    placeId: 'P001',
    storyId: 'S002',
    note: 'Swimmers share the deck with sunbathers on folding chairs. The library lists the Chamber of Commerce as the commissioner.',
  },
  {
    id: 7768,
    year: 1952,
    precision: 'day',
    collection: 'The Village',
    print: 'PA 6925',
    negative: '69241',
    placeId: 'P002',
    storyId: 'S003',
    note: 'A car sits beneath the palms opposite the arches of 238 East Davis Boulevard.',
  },
  {
    id: 7769,
    year: 1952,
    precision: 'day',
    collection: 'The Village',
    print: 'PA 6926',
    negative: '69242',
    placeId: 'P002',
    storyId: 'S003',
    note: 'A second view from the same day shows how the arcade follows the corner of Biscayne Avenue.',
  },
  {
    id: 5414,
    year: 1956,
    precision: 'season',
    collection: 'From the air',
    print: 'PA 4219',
    negative: 'V3186-1',
    note: 'The breakwater curves around the boats in the basin. The print record gives the year and its notes place the photograph in spring.',
  },
]
export const atPlace = (id: string) => collection.filter((photo) => photo.placeId === id)
