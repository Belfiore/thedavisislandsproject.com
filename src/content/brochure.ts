// The booklet Old Tampa Photos titles "Davis Islands Sales Brochure 1924". The cover reads
// "Life on Davis Islands, Tampa in the Bay, Florida's $30,000,000 Development". The copyright
// page reads "COPYRIGHT 1925 D. P. DAVIS PROPERTIES". Chip Weiner photographed the Hillsborough
// County Library Archives copy; those photographs are All Rights Reserved, so each page is a
// link to that page, never a picture on this site. Captions below were read from the published
// page images on 23 December 2026. Page order follows the Old Tampa Photos gallery.

export const brochureSource = {
  otp_title: 'Davis Islands Sales Brochure 1924',
  otp_url: 'https://www.oldtampaphotos.com/davis-islands-sales-brochure-1924',
  index_title: 'Davis Islands sales brochure circa 1925',
  booklet_title: 'Life on Davis Islands, Tampa in the Bay, Florida\'s $30,000,000 Development',
  copyright_line: 'COPYRIGHT 1925 D. P. DAVIS PROPERTIES',
  printer: 'Courier-Journal Litho., Louisville, Kentucky',
  art: 'By Harold K. Bement, Tampa, Florida',
  holder: 'Hillsborough County Library Archives',
  credit:
    'Booklet by D. P. Davis Properties, copyright 1925. Photographs of the Hillsborough County Library Archives copy by Chip Weiner, Old Tampa Photos. All rights reserved. Link only.',
}

export type BrochurePage = {
  n: number
  file: string
  title: string
  caption: string
  places: string[]
  landmarks: string[]
  stories: string[]
}

export const brochurePages: BrochurePage[] = [
  {
    n: 1,
    file: 'Davis Islands Sales brochure',
    title: 'Cover: Life on Davis Islands',
    caption:
      'Cover of the booklet. It reads "Life on Davis Islands, Tampa in the Bay, Florida\'s $30,000,000 Development" and "D. P. Davis Properties, Tampa, Florida."',
    places: [],
    landmarks: ['dp-davis-administration-building'],
    stories: ['first-land-sale', 'making-the-islands'],
  },
  {
    n: 2,
    file: 'Brochure pages from the Tampa-Davis Island folder',
    title: 'The library folder of brochure pages',
    caption:
      'Old Tampa Photos opens with a photograph of pages from the Tampa-Davis Island folder in the Tampa Hillsborough County Library newspaper archive, showing the pictorial map spread.',
    places: [],
    landmarks: [],
    stories: ['first-land-sale'],
  },
  {
    n: 3,
    file: 'IMG_20220921_0002',
    title: 'Copyright page, 1925',
    caption:
      'Copyright page: "COPYRIGHT 1925 D. P. DAVIS PROPERTIES TAMPA, FLORIDA." Art by Harold K. Bement, Tampa. Offset lithography by Courier-Journal Litho., Louisville, Kentucky.',
    places: [],
    landmarks: [],
    stories: ['first-land-sale'],
  },
  {
    n: 4,
    file: 'IMG_20220921_0003',
    title: 'He Visioned a Romanceful Paradise',
    caption:
      'Portrait of D. P. Davis under the heading "He Visioned a Romanceful Paradise," with the opening of the creator\'s story.',
    places: [],
    landmarks: [],
    stories: ['disappearance-of-d-p-davis', 'first-land-sale'],
  },
  {
    n: 5,
    file: 'IMG_20220921_0004',
    title: 'Adventure! Romance! Island Life!',
    caption:
      'Continuation of the Davis biography. The page uses the phrases "Adventure! Romance! Island Life!" and "a Temple to the Happiness of Posterity."',
    places: [],
    landmarks: [],
    stories: ['first-land-sale', 'making-the-islands'],
  },
  {
    n: 6,
    file: 'IMG_20220921_0005',
    title: 'Courtyard rendering',
    caption: 'A full-page rendering of a Mediterranean Revival courtyard with fountain, striped awnings and figures.',
    places: [],
    landmarks: [],
    stories: ['making-the-islands', 'davis-mediterranean-revival-houses'],
  },
  {
    n: 7,
    file: 'IMG_20220921_0006',
    title: 'Only One-half Mile from Tampa\'s City Hall',
    caption:
      'Left half of the pictorial location spread: a villa rendering, an aerial of Tampa, and the City Hall vignette "Only One-half Mile from Tampa\'s City Hall."',
    places: [],
    landmarks: ['davis-islands-bridges'],
    stories: ['making-the-islands', 'first-land-sale'],
  },
  {
    n: 8,
    file: 'IMG_20220921_0007',
    title: 'The Limitable Davis Islands — aerial of the islands',
    caption: 'Aerial rendering of Davis Islands in the bay, from the spread titled "The Limitable Davis Islands — the Most…" ',
    places: [],
    landmarks: [],
    stories: ['making-the-islands'],
  },
  {
    n: 9,
    file: 'IMG_20220921_008',
    title: 'Biscayne Island and the location text',
    caption:
      'Aerial rendering looking across the islands, with location copy that Davis Islands lots "kept buyers in line for over forty hours."',
    places: [],
    landmarks: [],
    stories: ['making-the-islands', 'first-land-sale'],
  },
  {
    n: 10,
    file: 'IMG_20220921_0010',
    title: 'Just 1500 Feet from Fashionable Bayshore Boulevard',
    caption:
      'Right half of the location spread: Biscayne Island rendering, a shopfront vignette, and "Just 1500 Feet from the Fashionable Bayshore Boulevard."',
    places: [],
    landmarks: ['davis-islands-bridges'],
    stories: ['making-the-islands'],
  },
  {
    n: 11,
    file: 'IMG_20220921_010.5',
    title: 'Roman Pools — last word in Bathing Luxury',
    caption:
      'Rendering of a bathing pool and casino headed "Roman Pools — last word in Bathing Luxury." Old Tampa Photos published this page twice in the gallery.',
    places: ['roy-jenkins-pool'],
    landmarks: ['roy-jenkins-pool'],
    stories: ['upstairs-for-a-swim'],
  },
  {
    n: 12,
    file: 'IMG_20220921_0011',
    title: 'Distinguished Homes — where pleasureful living abounds',
    caption: 'Renderings of Mediterranean Revival houses under "Distinguished Homes — where pleasureful living abounds."',
    places: [],
    landmarks: [],
    stories: ['making-the-islands', 'davis-mediterranean-revival-houses'],
  },
  {
    n: 13,
    file: 'IMG_20220921_0013',
    title: 'Business Center — to make shopping a delight',
    caption:
      'Rendering of a shopping street with arcaded storefronts, parked cars and a fountain, headed "Business Center — to make shopping a delight."',
    places: ['bay-isle-building'],
    landmarks: ['the-village-east-davis-blvd'],
    stories: ['east-davis-boulevard', 'postwar-village-and-golf-course'],
  },
  {
    n: 14,
    file: 'IMG_20220921_0014',
    title: 'Roman Pools, second photograph of the same page',
    caption:
      'A second photograph of the Roman Pools page. Old Tampa Photos placed it after the Business Center page; the printed heading is the same as page 11 of this gallery.',
    places: ['roy-jenkins-pool'],
    landmarks: ['roy-jenkins-pool'],
    stories: ['upstairs-for-a-swim'],
  },
  {
    n: 15,
    file: 'IMG_20220921_0015',
    title: 'Entrance Towers — to Beckon a Cordial Welcome',
    caption: 'Rendering of the entrance towers and bridge approach, headed "Entrance Towers — to Beckon a Cordial Welcome."',
    places: [],
    landmarks: ['davis-islands-bridges'],
    stories: ['making-the-islands'],
  },
  {
    n: 16,
    file: 'IMG_20220921_0016',
    title: 'Wide Boulevards winding through the Islands',
    caption: 'Street rendering headed "Wide Boulevards winding through the Islands," with hotels, palms and motor cars.',
    places: [],
    landmarks: ['the-village-east-davis-blvd'],
    stories: ['making-the-islands', 'postwar-village-and-golf-course'],
  },
  {
    n: 17,
    file: 'IMG_20220921_0017',
    title: 'The Yacht Club — Center of Brilliant Activities',
    caption: 'Yacht Club rendering with aquaplane and motor boat, headed "The Yacht Club — Center of Brilliant Activities."',
    places: [],
    landmarks: ['davis-island-yacht-club', 'marjorie-park-marina'],
    stories: ['making-the-islands'],
  },
  {
    n: 18,
    file: 'IMG_20220921_0018',
    title: 'The Tennis Club — scene of absorbing pleasures',
    caption: 'Tennis Club rendering with courts and a terrace, headed "The Tennis Club — scene of absorbing pleasures."',
    places: [],
    landmarks: ['sandra-freedman-tennis-complex'],
    stories: ['making-the-islands'],
  },
  {
    n: 19,
    file: 'IMG_20220921_0019',
    title: 'Alluring Waterways — of Rare Venetian Charm',
    caption: 'Canal rendering with motor boats, headed "Alluring Waterways — of Rare Venetian Charm."',
    places: [],
    landmarks: ['marjorie-park-marina'],
    stories: ['making-the-islands'],
  },
  {
    n: 20,
    file: 'IMG_20220921_0020',
    title: 'The Davis Arms — Ultimate in Hotel Magnificence',
    caption:
      'Hotel rendering headed "The Davis Arms — Ultimate in Hotel Magnificence." The Island Story of the two hotel sites treats the Davis Arms and the Mirasol as a disputed identification.',
    places: [],
    landmarks: ['hotel-mirasol'],
    stories: ['two-hotel-sites'],
  },
  {
    n: 21,
    file: 'IMG_20220921_0021',
    title: 'Marjorie Park — a place for all to play',
    caption: 'Park rendering headed "Marjorie Park — a place for all to play," with the booklet\'s "fifty-five acres" wording.',
    places: [],
    landmarks: ['marjorie-park-marina'],
    stories: ['making-the-islands'],
  },
  {
    n: 22,
    file: 'IMG_20220921_0022',
    title: 'Family Hotels — Opulent in Home Comforts',
    caption:
      'Apartment-hotel rendering and lobby scene, headed "Family Hotels — Opulent in Home Comforts." The copy describes hostelries "robed in quiet refinement."',
    places: [],
    landmarks: ['palace-of-florence', 'palmerin-hotel'],
    stories: ['two-hotel-sites'],
  },
]

export const brochurePagesFor = (key: { place?: string; landmark?: string; story?: string }) =>
  brochurePages.filter(
    (p) =>
      (key.place && p.places.includes(key.place)) ||
      (key.landmark && p.landmarks.includes(key.landmark)) ||
      (key.story && p.stories.includes(key.story)),
  )
