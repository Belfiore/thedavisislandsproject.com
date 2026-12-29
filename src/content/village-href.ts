// The Village's address on the 3D map. No data is imported here, so a file that only links to the
// Village can use it without bringing the Village's record into the browser bundle: the landmark
// drawer the home page opens is one (src/components/landmarks/drawer.tsx). village.ts gives it
// again under its own name, for the code that reads the record anyway.

/** The Village view of the 3D map, on a building's record if one is given. /village is the same view. */
export const villageHref = (building?: string) => '/explore?view=village' + (building ? '&building=' + encodeURIComponent(building) : '')
