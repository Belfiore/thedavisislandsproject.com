// What each of the tour's maps shows.
import { stopOf, tourMap, type RouteLeg, type Route, type Spot, type StopSlug } from '@/content/tour'
import { metres } from '@/content/tour/ground'
import { places } from '@/content/tour/places'
import { start } from '@/content/tour/walks'
import { pairs, type Mark, type Scene, type XY } from './plan'

const minus = (a: XY, b: XY): [number, number] => [a[0] - b[0], a[1] - b[1]]
const capital = (s: string) => s[0].toUpperCase() + s.slice(1)
export const nameOf = (spot: Spot) => (spot === 'start' ? 'the parking lot' : stopOf(spot).short)
export const placeOf = (spot: Spot) => (spot === 'start' ? start : places[spot].stand)

/** One stop: where to stand, which way to face, and what is looked at. */
export function stopScene(slug: StopSlug): Scene {
  const spot = tourMap.spots[slug],
    stand = metres(places[slug].stand),
    face = metres(places[slug].face),
    reach = places[slug].reach ?? 110
  const shapes = [...spot.subject, ...spot.ground, ...spot.lost.map((l) => l.ring)].flatMap(pairs)
  const cues = stopOf(slug).cues.flatMap((c) => (c.toward ? [metres(c.toward)] : [])).filter((p) => Math.hypot(...minus(p, stand)) < reach)
  // A subject as big as a park or a bridge is not held in full: the near part of it is enough.
  const near = shapes.filter((p) => Math.hypot(p[0] - stand[0], p[1] - stand[1]) < 130)
  const ahead: XY = [stand[0] + (face[0] - stand[0]) * 0.6, stand[1] + (face[1] - stand[1]) * 0.6]
  // Enough of the way ahead for the fan that shows it.
  const turn = (spot.facing * Math.PI) / 180,
    fan: XY = [stand[0] + Math.sin(turn) * 30, stand[1] + Math.cos(turn) * 30]
  // What is all farther off, like the clubhouse across the basin, is held by its nearest corner.
  const far = shapes.length && !near.length ? [...shapes].sort((a, b) => Math.hypot(...minus(a, stand)) - Math.hypot(...minus(b, stand))).slice(0, 1) : [ahead]
  return {
    hold: [stand, fan, ...cues, ...(near.length ? near : far)],
    least: 120,
    subject: spot.subject,
    ground: spot.ground,
    lost: spot.lost,
    // Where a building is gone, the label on its outline says what the place is.
    name: (spot.subject.length || spot.ground.length) && !spot.lost.length ? (places[slug].label ?? capital(stopOf(slug).short.replace(/^the /, ''))) : undefined,
    streets: namedIn(stopOf(slug).stand.say),
    stand: { at: stand, facing: spot.facing },
    // The numbers of "Look for these", where the thing itself is near enough to be on this map.
    marks: stopOf(slug).cues.flatMap((cue, i): Mark[] => (cue.toward && Math.hypot(...minus(metres(cue.toward), stand)) < Math.max(reach, 130) ? [{ at: metres(cue.toward), text: String(i + 1), look: 'cue' }] : [])),
  }
}

const streetsOf = [...new Set(tourMap.roads.map((r) => r.name).filter(Boolean))].sort((a, b) => b.length - a.length)
/** The streets that some words name, in the order they come up. "Barbados and Biscayne avenues" names two. */
export function namedIn(text: string): string[] {
  const found = new Map<string, number>()
  let left = text.replace(/((?:[A-Z]\w+, )*[A-Z]\w+,?) and ([A-Z]\w+) avenues/g, (_, some: string, last: string) => [...some.split(/, ?/).filter(Boolean), last].map((n) => n + ' Avenue').join(', '))
  for (const name of streetsOf) {
    const at = left.indexOf(name)
    if (at < 0) continue
    found.set(name, at)
    left = left.replaceAll(name, ' '.repeat(name.length))
  }
  return [...found].sort((a, b) => a[1] - b[1]).map(([name]) => name)
}

/** One walk: from here to there, along the measured line, with a number where each step begins. */
export function legScene(leg: RouteLeg): Scene {
  const from = metres(placeOf(leg.from)),
    to = metres(placeOf(leg.to))
  const turns: Mark[] = leg.run.steps.slice(1).map((s, i) => ({ at: [s.line[0], s.line[1]], text: String(i + 2), look: 'turn' }))
  const spot = leg.to === 'start' ? null : tourMap.spots[leg.to]
  // The near side of the building that says you have arrived.
  const goal = [...(spot?.subject ?? []), ...(spot?.ground ?? [])].flatMap(pairs).filter((p) => Math.hypot(p[0] - to[0], p[1] - to[1]) < 60)
  return {
    hold: [from, to, ...goal, ...leg.run.steps.flatMap((s) => pairs(s.line))],
    least: 110,
    route: leg.run.steps,
    subject: spot && spot.subject.every((r) => r.length < 120) ? spot.subject : undefined,
    ground: spot?.ground,
    streets: namedIn([...leg.steps.map((s) => s.say), leg.arrive].join(' ')),
    marks: [
      ...(leg.along ? [{ at: metres(leg.along.at), text: '', look: 'along' as const, label: leg.along.title }] : []),
      ...turns.filter((t) => Math.hypot(t.at[0] - from[0], t.at[1] - from[1]) > 6),
      { at: from, text: 'A', look: 'here', label: 'You are here' },
      { at: to, text: 'B', look: 'go', label: 'Go here' },
    ],
  }
}

/** The whole route, every stop with its number. */
export function routeScene(route: Route, seen: readonly StopSlug[] = [], here?: StopSlug): Scene {
  return {
    hold: route.legs.flatMap((l) => l.run.steps.flatMap((s) => pairs(s.line))),
    least: 400,
    route: route.legs.flatMap((l) => l.run.steps),
    marks: [
      ...route.stops.map((s, i): Mark => ({ at: metres(places[s].stand), text: String(i + 1), look: s === here ? 'go' : seen.includes(s) ? 'done' : 'stop' })),
      { at: metres(start), text: 'P', look: 'go', label: 'Start' },
    ],
    spread: true,
    waters: true,
  }
}
