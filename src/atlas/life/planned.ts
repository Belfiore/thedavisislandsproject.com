// What the plan of the streets is kept as, and what whoever makes it (planner.ts) and whoever shows it (traffic.ts) have
// to agree on.
import type { Bridges } from '@/content/bridges'
import { threshold } from '../day-rhythm'
import type { AtlasData } from '../geo'
import type { Slots } from './bayshore'
import type { Body } from './plan'
import { network, travelled } from './roads'
import type { Line } from './tracks'
import { underfoot } from './village'
import type { Ways } from './ways'

/** The plan. `edges` are the stretches it goes over (ways.ts, `keyOf`), `lines` the ways along them, of which the first two are the trucks' with their boats, and `trips` who goes by them: a trip is the number of its stream and of its kind, its own number, its line, and then in hundredths of a second when in the round it sets out and at which second of its track, and how long and how far on along it from each place to the next at which its pace changes. */
export type Plan = { built: string; /** What is known of the ground along the stretches it goes over: as much as it needs of what ways.ts reads. */ ways: Ways; edges: string[]; lines: Line[]; slots: Slots; trips: number[][]; /** Which of the Village's marked spaces (village.ts, `stalls`) are free for cars that come and go: in the others the photograph has a car already, or something stands. */ spaces: number[] }
/** The graph of the streets with the Village's street, which lies higher than the flat island's. */
export function graph(data: AtlasData, dry?: (x: number, z: number) => boolean, bridges?: Bridges) {
  const net = network(data, travelled, 90, dry, bridges)
  for (const e of net.edges) if (!e.over && !e.y && e.line.some(([x, z]) => underfoot({ x, y: 0, z }))) e.over = underfoot
  return net
}
/** What each kind takes up, in meters. */
export const bodies = { car: { front: 2.4, back: 2.4, half: 0.95, kind: 0 }, pickup: { front: 2.8, back: 2.8, half: 0.98, kind: 0 }, cart: { front: 1.2, back: 1.2, half: 0.62, kind: 0 } } satisfies Record<string, Body>
/** Whether the car of a trip is a pickup, which is longer than the others: the trip's own, and the same every time round. */
export const isPickup = (seed: number) => threshold(seed, 12) < 0.15
/** How long a car stands in the drive before it sets out, and after it has come, in seconds. */
export const stands = { over: 5, about: 4 }

