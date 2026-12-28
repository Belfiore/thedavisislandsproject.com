// The self-guided tour, put together: the words of the stops and the walks beside what
// scripts/compile-tour.ts measured, for the page (src/components/tour) and its tests.
import mapped from '../tour-map.generated.json'
import pictured from '../tour-photos.generated.json'
import { drives } from './drives'
import { stops } from './stops'
import type { Closeup, CompiledLeg, Dropped, Leg, Mode, Picture, Shot, Spot, StopSlug, TourMap, TourStop } from './types'
import { shortcut, walks } from './walks'

export * from './types'
export { stops } from './stops'
export { start } from './walks'

export const tourMap = mapped as unknown as TourMap
const photographs = pictured as unknown as { pictures: Record<string, Picture>; closeups: Record<string, readonly (Closeup | null)[]>; dropped: Dropped[]; recordings: Record<string, string> }
export const pictures = photographs.pictures
/** The details beside the cues, in the order of the cues. */
export const closeups = photographs.closeups
/** Recorded clips by name ("mirasol", "palace-of-florence-to-mirasol"), where there are any. The browser's own voice reads the rest. */
export const recordings = photographs.recordings

const bySlug = new Map(stops.map((s) => [s.slug, s]))
export const stopOf = (slug: StopSlug): TourStop => bySlug.get(slug)!
export const isStop = (slug: string): slug is StopSlug => bySlug.has(slug as StopSlug)
/** The stop that `#stop-7` meant on the tour of December 2026. */
export const wasStop = (n: number) => stops.find((s) => s.was === n)?.slug

/** A stop's photographs: those chosen from the archive, then those taken for the tour since. */
export const shotsOf = (slug: StopSlug): readonly Shot[] => [...stopOf(slug).shots, ...photographs.dropped.filter((d) => d.stop === slug).map((d) => d.shot)]
/** Its then-and-now pair. One taken for the tour comes before an older one. */
export function pairOf(slug: StopSlug) {
  const taken = photographs.dropped.find((d) => d.stop === slug && d.pair)
  return taken ? { then: taken.pair!, now: taken.shot.asset, say: taken.say ?? 'The same view, then and now. Look for what has not changed.' } : stopOf(slug).pair
}

export type RouteLeg = Leg & { run: CompiledLeg }
export type Route = { mode: Mode; stops: readonly StopSlug[]; legs: readonly RouteLeg[]; metres: number }

const join = (words: readonly Leg[], runs: readonly CompiledLeg[]): RouteLeg[] => words.map((leg, i) => ({ ...leg, run: runs[i] }))
const walked = join(walks, tourMap.walk.legs),
  driven = join(drives, tourMap.cart.legs),
  short: RouteLeg = { ...shortcut, run: tourMap.shortcut }
const made = (mode: Mode, legs: RouteLeg[]): Route => ({
  mode,
  legs,
  stops: legs.map((l) => l.to).filter((s): s is StopSlug => s !== 'start'),
  metres: legs.reduce((n, l) => n + l.run.metres, 0),
})
const routes = {
  walk: made('walk', walked),
  short: made('walk', walked.flatMap((l) => (l.from === 'marjorie-park' ? [short] : l.from === 'tampa-general' ? [] : [l]))),
  cart: made('cart', driven),
}
/** The tour as it was chosen: on foot, on foot without the hospital, or by cart. */
export const routeOf = (mode: Mode, skip = false): Route => (mode === 'cart' ? routes.cart : skip ? routes.short : routes.walk)
export const legTo = (route: Route, to: Spot) => route.legs.find((l) => l.to === to)
export const legFrom = (route: Route, from: Spot) => route.legs.find((l) => l.from === from)

// Distances and times, always from the measured line.
const FEET = 3.28084,
  MILE = 1609.344
/** Metres to a minute: a person who looks around, and a cart that keeps under the speed limit. */
export const pace = { walk: 80, cart: 270 }
export const minutesOf = (steps: CompiledLeg['steps']) => Math.max(1, Math.round(steps.reduce((n, s) => n + s.metres / (s.foot ? pace.walk : pace.cart), 0)))
export const legMinutes = (leg: RouteLeg) => minutesOf(leg.run.steps)
/** "550 feet", "0.4 miles". */
export function distance(metres: number) {
  const feet = metres * FEET
  if (feet < 100) return `${Math.max(10, Math.round(feet / 10) * 10)} feet`
  if (feet < 1000) return `${Math.round(feet / 50) * 50} feet`
  const miles = (metres / MILE).toFixed(1).replace(/\.0$/, '')
  return `${miles} ${miles === '1' ? 'mile' : 'miles'}`
}
export const minutes = (n: number) => `${n} min`
/** Minutes at a stop, to read the screen, listen and look. */
export const AT_A_STOP = 4
export const walkingMinutes = (route: Route) => Math.round(route.legs.reduce((n, l) => n + l.run.steps.reduce((m, s) => m + s.metres / (s.foot ? pace.walk : pace.cart), 0), 0))
/** The whole tour with time to look, to the nearest quarter of an hour: "About 2 hours". */
export function wholeTime(route: Route) {
  const quarters = Math.round((walkingMinutes(route) + route.stops.length * AT_A_STOP) / 15),
    hours = Math.floor(quarters / 4),
    rest = (quarters % 4) * 15
  return [hours && `${hours} ${hours === 1 ? 'hour' : 'hours'}`, rest && `${rest} minutes`].filter(Boolean).join(' ')
}

/** Google's own walking directions to a standing spot, for anybody who wants a second opinion. */
export const directionsTo = ([lon, lat]: readonly [number, number], mode: Mode = 'walk') =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=${mode === 'cart' ? 'driving' : 'walking'}`
