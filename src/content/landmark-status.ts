// Whether a landmark stands, and how that reads. No data is imported here, so the home page's pins
// and cards (src/components/landmarks/home.tsx) and the pieces they share with the map (parts.tsx)
// can use it without bringing the landmark index, or the catalog it joins, into the browser bundle.
// landmark-catalog.ts gives each of these again under its own name, for the code that reads the
// records anyway.

export type LandmarkStatus = 'standing' | 'transformed' | 'demolished'

export const isLost = (l: { status: LandmarkStatus }) => l.status === 'demolished'
/** "Standing", "Transformed" or "Lost · Demolished 1967". */
export const statusLabel = (l: { status: LandmarkStatus; year_demolished: number | null }) =>
  l.status === 'demolished' ? `Lost · Demolished ${l.year_demolished}` : l.status === 'transformed' ? 'Transformed' : 'Standing'
/** "1925–67" for a lost landmark. */
export const lifespan = (l: { year_built: number | null; year_demolished: number | null }) =>
  l.year_built && l.year_demolished ? `${l.year_built}–${String(l.year_demolished).slice(2)}` : ''
