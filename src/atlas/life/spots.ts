// People standing where the island is used: tennis, the ball field, café tables, the pool, the
// dog beach and the docks. Illustrative, present day only, following the day's rhythm. Tennis
// and ball-field geometry are not changed here: people stand on the ground those places already
// have.
import { activity, threshold } from '../day-rhythm'
import { SECOND, timetable, type Census, type Stream } from './schedule'

type Spot = { x: number; z: number; kind: 'tennis' | 'field' | 'cafe' | 'pool' | 'beach' | 'dock'; dog?: boolean }

const spots: Spot[] = [
  { x: 248, z: -1288, kind: 'tennis' },
  { x: 256, z: -1276, kind: 'tennis' },
  { x: 242, z: -1294, kind: 'tennis' },
  { x: 470, z: -770, kind: 'field' },
  { x: 488, z: -762, kind: 'field' },
  { x: 455, z: -780, kind: 'field' },
  { x: 418, z: -492, kind: 'cafe' },
  { x: 410, z: -504, kind: 'cafe' },
  { x: 422, z: -500, kind: 'cafe' },
  { x: 250, z: -1188, kind: 'pool' },
  { x: 258, z: -1182, kind: 'pool' },
  { x: 1062, z: 1410, kind: 'beach', dog: true },
  { x: 1054, z: 1444, kind: 'beach', dog: true },
  { x: 1070, z: 1388, kind: 'beach', dog: true },
  { x: 1048, z: 1472, kind: 'beach' },
  { x: 780, z: 1548, kind: 'dock' },
  { x: 820, z: 1488, kind: 'dock' },
  { x: 372, z: -948, kind: 'dock' },
  { x: 1148, z: 1248, kind: 'dock' },
]

const shirts: [number, number, number][] = [
  [0.86, 0.85, 0.8],
  [0.3, 0.42, 0.55],
  [0.72, 0.36, 0.28],
  [0.27, 0.42, 0.33],
  [0.85, 0.72, 0.35],
]

export function spotLife(): { streams: Stream[] } {
  const busy = (kind: Spot['kind'], at: number) => {
    if (kind === 'beach') return activity('beachgoer', at)
    if (kind === 'cafe') return activity('village', at)
    if (kind === 'pool' || kind === 'tennis' || kind === 'field') return Math.max(activity('walker', at), activity('beachgoer', at) * 0.6)
    return activity('walker', at)
  }
  const standing = timetable<{ from: number; to: number; spot: Spot; n: number }>(18 * SECOND, 0, 40 * 60 * 1000, (n, at) => {
    const spot = spots[n % spots.length]
    if (threshold(n, 12) >= 0.55 * busy(spot.kind, at)) return undefined
    return { from: at, to: at + 25 * 60 * 1000, spot, n }
  })
  const show = (one: { spot: Spot; n: number; from: number; to: number }, sim: number, out: Census) => {
    const seen = out.next()
    if (!seen) return
    const child = threshold(one.n, 14) < 0.18
    seen.model = child ? 'child' : 'person'
    seen.sort = one.spot.dog ? 'dog-walker' : 'walker'
    seen.id = 8e6 + one.n
    seen.x = one.spot.x + (threshold(one.n, 15) - 0.5) * 2.4
    seen.z = one.spot.z + (threshold(one.n, 16) - 0.5) * 2.4
    seen.y = 0.66
    seen.turn = threshold(one.n, 17) * Math.PI * 2
    seen.size = child ? 0.62 : 0.96 + 0.1 * threshold(one.n, 18)
    const tone = shirts[Math.floor(threshold(one.n, 19) * shirts.length)]
    seen.r = tone[0]
    seen.g = tone[1]
    seen.b = tone[2]
    const fade = Math.min(1, (sim - one.from) / 2000, (one.to - sim) / 2000)
    seen.fade = Math.max(0, fade)
    seen.floor = 0.63
    seen.speed = 0
    seen.still = true
    seen.small = true
    seen.grow = 1
    if (one.spot.dog) {
      const dog = out.next()
      if (!dog) return
      dog.model = 'dog'
      dog.sort = 'dog-walker'
      dog.id = 8e6 + one.n + 0.5
      dog.x = seen.x + 0.7
      dog.z = seen.z + 0.4
      dog.y = 0.66
      dog.turn = seen.turn
      dog.size = 1
      dog.r = 0.45
      dog.g = 0.32
      dog.b = 0.22
      dog.fade = seen.fade
      dog.floor = 0.63
      dog.small = true
      dog.still = true
    }
  }
  return { streams: [{ name: 'people at the places they use', each: (sim, out) => standing.each(sim, (one) => show(one, sim, out)) }] }
}

export const spotCount = spots.length
