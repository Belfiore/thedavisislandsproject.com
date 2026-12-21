// The fixed views the atlas is measured and pictured at. Every figure and every picture in
// docs/pull-requests/atlas-fidelity is taken at one of these addresses, at 1440x900 and 390x844.
//
// `cam` is the map's own debug pose (`?cam=east,south,zoom,bearing,tilt`, src/atlas/atlas.tsx):
// metres east and south of the scene origin, the zoom (1 shows 2,400 m top to bottom), the bearing
// looked along in degrees from north, and the tilt in degrees from straight down.
export const bookmarks = [
  { key: 'overview', name: 'The whole island', path: '/explore' },
  // The view of the owner's screenshot: the Village close up, from over 220 East Davis Boulevard.
  { key: 'village', name: 'The Village from 220 East', path: '/explore?cam=414,-498,17,24,52' },
  { key: 'walk', name: 'The walk on East Davis', path: '/village?walk=north-shops' },
  { key: 'marina', name: 'Marjorie Park basin', path: '/explore?cam=412,-930,20,-30,52' },
  { key: 'residential', name: 'A residential street', path: '/explore?cam=-260,330,11,40,50' },
  { key: 'past', name: 'The island in 1952', path: '/explore?year=1952' },
]
export const sizes = [
  // A desktop window at one device pixel to the CSS pixel, and a phone at three (the scene itself
  // draws at no more than 1.65).
  { key: 'desktop', width: 1440, height: 900, scale: 1 },
  { key: 'phone', width: 390, height: 844, scale: 3, touch: true },
]
/** The address of a bookmark with more of a query added. */
export function address(base, bookmark, more = '') {
  const url = base + bookmark.path
  return more ? url + (url.includes('?') ? '&' : '?') + more : url
}
