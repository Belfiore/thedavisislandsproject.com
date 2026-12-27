// What stands on the ground of today's island: parked cars, tree trunks, poles, lamps, fences and walls, read from what the
// site compiles, and in the Village the trees its street survey gives and the seats at the tables. The plan of the streets
// (compile-traffic.ts) takes no way that runs into one of them, and the tests of the movers see to it that nobody drives,
// rides or walks into one.
import { readFileSync } from 'node:fs'
import type { Flat, Grounds } from '../src/content/grounds'
import type { Grove } from '../src/content/scene'
import type { PeoplePlaces } from '../src/atlas/life/places'
import { rig, waits } from '../src/atlas/life/rigs'
import { local } from '../src/atlas/geo'
import { planted } from '../src/atlas/street/props'
import { world } from '../src/atlas/street/route'

export type Thing = { what: 'car' | 'trunk' | 'shrub' | 'pole' | 'lamp' | 'barrier' | 'pillar' | 'seat'; ax: number; az: number; bx: number; bz: number; r: number }
const read = <V>(path: string) => JSON.parse(readFileSync(path, 'utf8')) as V
const side = 8
export function standing() {
  const grounds = read<Grounds>('src/content/grounds.generated.json')
  const squares = new Map<number, Thing[]>()
  const key = (i: number, j: number) => (i + 2048) * 4096 + j + 2048
  const put = (t: Thing) => {
    const reach = t.r + 3
    for (let i = Math.floor((Math.min(t.ax, t.bx) - reach) / side); i <= Math.floor((Math.max(t.ax, t.bx) + reach) / side); i++)
      for (let j = Math.floor((Math.min(t.az, t.bz) - reach) / side); j <= Math.floor((Math.max(t.az, t.bz) + reach) / side); j++) {
        const list = squares.get(key(i, j))
        if (list) list.push(t)
        else squares.set(key(i, j), [t])
      }
  }
  const post = (what: Thing['what'], x: number, z: number, r: number) => put({ what, ax: x, az: z, bx: x, bz: z, r })
  for (const g of [read<Grove>('src/content/trees.generated.json'), read<{ canopy: Grove | null }>('src/content/scene.generated.json').canopy])
    for (const [x, z, high, wide, base, kind, , ex = 0, ez = 0] of g?.trees ?? []) {
      const low = g!.kinds[kind] === 'shrub' || g!.kinds[kind] === 'areca' || base <= 6
      post(low ? 'shrub' : 'trunk', (x + ex) / 10, (z + ez) / 10, low ? Math.min(2, wide / 10) * 0.6 : Math.min(0.45, 0.1 + high / 10 / 50))
    }
  const each = (list: number[] | undefined, by: number, visit: (row: number[]) => void) => {
    for (let i = 0; i + by - 1 < (list?.length ?? 0); i += by) visit(list!.slice(i, i + by))
  }
  each(grounds.poles, 5, ([x, z]) => post('pole', x / 10, z / 10, 0.15))
  for (const l of grounds.lamps ?? []) each(l.p, 4, ([x, z]) => post('lamp', x / 10, z / 10, 0.1))
  for (const p of grounds.pillars ?? []) each(p.p, 5, ([x, z, , w]) => post('pillar', x / 10, z / 10, w / 20))
  // The street's own trees are not in the grounds, for the model of the street has them. Whoever sits at a table takes his chair's place.
  for (const { drawn, station, offset, height } of planted()) {
    const [x, , z] = world(station, offset)
    if (drawn) post('trunk', x, z, Math.min(0.45, 0.1 + height / 50))
  }
  for (const spot of read<PeoplePlaces>('data/scene/people-places.json').spots) if (spot.place === 'village') post('seat', ...local(spot.at), 0.3)
  const line = (flat: Flat) => Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2] / 10, flat[i * 2 + 1] / 10])
  // A seawall is lower than the ground behind it, and the bridges go over it.
  for (const b of grounds.barriers) if (b.k !== 'seawall') line(b.p).forEach((p, i, all) => i && put({ what: 'barrier', ax: all[i - 1][0], az: all[i - 1][1], bx: p[0], bz: p[1], r: Math.min(0.15, (b.w ?? 1) / 20) }))
  const long = [4.7, 4.8, 5.6],
    broad = [0.88, 0.9, 0.95]
  const cars: { x: number; z: number; turn: number; long: number }[] = []
  // The trucks and trailers that stand at the ramp are drawn with the moving ones (life/rigs.ts) and are not in the grounds.
  for (const { x, z, truck, ax, az, trailer } of waits)
    for (const [ex, ez, turn, front, back, half] of [[x, z, truck, rig.nose, rig.tail, rig.half], [ax, az, trailer, rig.tongue, rig.end, rig.wide]]) {
      const [c, s] = [Math.cos(turn), Math.sin(turn)]
      put({ what: 'car', ax: ex - c * (back - half), az: ez - s * (back - half), bx: ex + c * (front - half), bz: ez + s * (front - half), r: half })
    }
  each(grounds.cars, 5, ([x, z, bearing, body]) => {
    const [c, s] = [Math.sin((bearing * Math.PI) / 180), -Math.cos((bearing * Math.PI) / 180)]
    const h = long[body] / 2 - broad[body]
    put({ what: 'car', ax: x / 10 - c * h, az: z / 10 - s * h, bx: x / 10 + c * h, bz: z / 10 + s * h, r: broad[body] })
    cars.push({ x: x / 10, z: z / 10, turn: Math.atan2(-s, c), long: long[body] })
  })
  return {
    cars,
    /** The nearest thing to a rod from (x, z) both ways along (c, s), and how much room there is between them: less than nothing where they touch, and half a meter at the most. */
    near(x: number, z: number, c: number, s: number, front: number, back: number, half: number): { room: number; thing?: Thing } {
      let room = 0.5,
        thing: Thing | undefined
      for (const t of squares.get(key(Math.floor(x / side), Math.floor(z / side))) ?? []) {
        // Places along the mover, a quarter of a meter apart, against the thing.
        const [dx, dz] = [t.bx - t.ax, t.bz - t.az]
        const l = dx * dx + dz * dz
        // Too far off to be reached by either end of the rod.
        const m = l ? Math.min(1, Math.max(0, ((x - t.ax) * dx + (z - t.az) * dz) / l)) : 0
        if (Math.hypot(x - t.ax - dx * m, z - t.az - dz * m) - t.r - Math.max(front, back) > room) continue
        for (let u = -back + half; u <= front - half + 1e-6; u += 0.4) {
          const [px, pz] = [x + c * u, z + s * u]
          const k = l ? Math.min(1, Math.max(0, ((px - t.ax) * dx + (pz - t.az) * dz) / l)) : 0
          const d = Math.hypot(px - t.ax - dx * k, pz - t.az - dz * k) - t.r - half
          if (d < room) [room, thing] = [d, t]
        }
      }
      return { room, thing }
    },
  }
}
