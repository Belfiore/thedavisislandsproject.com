// The few who paddle off the dog beach on a dry day: each in a kayak of his own, on a round of the shallow water between
// the sand and the moorings, a little under a walker's pace.
//
// No picture of the beach has a kayak on the water in it, so where they go and how many there are is estimated. The harbour used to
// have three kayaks lying out there with nobody in them, day and night (marina.ts, 'The dog beach'): while map life is drawn those
// are taken in (`adrift`, asked by scene.ts), and these are there in their stead, and none after sunset.
//
// Pure: no clock, no drawing.
import { threshold } from '../day-rhythm'
import { sunAt } from '../sky'
import { waterLevel } from '../water'
import type { Census, Stream } from './schedule'

type XY = [number, number]
/** The rounds, in the scene's meters: each closed, over the bottom that shows pale in the aerial or just beyond it, and clear of the boats at their moorings. */
export const rounds: XY[][] = [
  [[1046, 1338], [1044, 1362], [1041, 1386], [1030, 1404], [1017, 1392], [1019, 1366], [1027, 1346], [1037, 1331]],
  [[1037, 1398], [1033, 1414], [1022, 1430], [1007, 1441], [994, 1437], [995, 1420], [1008, 1406], [1023, 1394]],
  [[1012, 1452], [1000, 1466], [985, 1474], [978, 1468], [990, 1452], [1003, 1444]],
]
/** Meters a second, and the first and last hour of the day by how high the sun is, in degrees. */
const speeds = [1.05, 0.9, 0.75],
  up = 6
const hulls = ['#e0b23f', '#c8643c', '#5d86a8'].map((hex) => [1, 3, 5].map((i) => ((parseInt(hex.slice(i, i + 2), 16) / 255 + 0.055) / 1.055) ** 2.4))

/** A round as a smooth line of short steps, with how far along it each is. */
const lines = rounds.map((ring) => {
  const at: { x: number; z: number; s: number }[] = []
  const n = ring.length
  let s = 0
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 8; k++) {
      const t = k / 8
      const [a, b, c, d] = [ring[(i + n - 1) % n], ring[i], ring[(i + 1) % n], ring[(i + 2) % n]]
      const [x, z] = [0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))
      const last = at[at.length - 1]
      if (last) s += Math.hypot(x - last.x, z - last.z)
      at.push({ x, z, s })
    }
  return { at, long: s + Math.hypot(at[0].x - at[at.length - 1].x, at[0].z - at[at.length - 1].z) }
})
/** True for a kayak the harbour has afloat off the beach with nobody in her. */
export const adrift = (boat: { kind: string; x: number; z: number; ashore?: unknown }) => boat.kind === 'kayak' && !boat.ashore && Math.hypot(boat.x - 1030, boat.z - 1392) < 75

export function paddlers(): Stream {
  return {
    name: 'Kayaks off the dog beach',
    each(sim: number, out: Census) {
      const { elevation } = sunAt(sim)
      if (elevation <= up) return
      lines.forEach((line, i) => {
        const gone = (sim / 1000) * speeds[i]
        const s = (((gone + line.long * 0.37 * i) % line.long) + line.long) % line.long
        const { at } = line
        let lo = 0,
          hi = at.length
        while (hi - lo > 1) at[(lo + hi) >> 1].s <= s ? (lo = (lo + hi) >> 1) : (hi = (lo + hi) >> 1)
        const a = at[lo],
          b = at[(lo + 1) % at.length],
          c = at[(lo + 2) % at.length]
        const t = Math.min(1, (s - a.s) / (Math.hypot(b.x - a.x, b.z - a.z) || 1))
        const one = out.next()
        if (!one) return
        const [now, next] = [Math.atan2(a.z - b.z, b.x - a.x), Math.atan2(b.z - c.z, c.x - b.x)]
        one.model = one.sort = 'kayak'
        one.id = 4990000 + i
        one.x = a.x + (b.x - a.x) * t
        one.z = a.z + (b.z - a.z) * t
        one.y = one.floor = waterLevel
        one.turn = now + Math.atan2(Math.sin(next - now), Math.cos(next - now)) * t
        // She rolls a little with the stroke, which goes by the same clock as the paddler's (index.ts).
        one.roll = 0.03 * Math.sin((sim / stroke + share(one.id)) * Math.PI * 2)
        one.speed = speeds[i]
        one.fade = Math.min(1, (elevation - up) / 0.05)
        ;[one.r, one.g, one.b] = hulls[i]
        one.lights = 3
      })
    },
  }
}
/** How long a stroke on either side takes, in milliseconds, and how far on in it one of them is. */
export const stroke = 2900
export const share = (id: number) => threshold(id % 1e6, 71)
