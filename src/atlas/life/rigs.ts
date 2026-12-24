// Truck-and-trailer rigs at the Seaplane Basin ramp. They drive down Severn Avenue on the island
// (not the bridges), back toward the ramp, park in a marked stall and later leave. The trailer
// swings behind the hitch. Illustrative, present day only.
import { activity, threshold } from '../day-rhythm'
import { SECOND, timetable, type Census, type Stream } from './schedule'

type Rig = { from: number; to: number; n: number; stall: number }

const stalls = Array.from({ length: 10 }, (_, i) => ({ x: i < 5 ? 1134 : 1156, z: 1236 + (i % 5) * 6.4 }))

/** A path from the south end of Severn down to the ramp apron, in scene metres. */
const path: [number, number][] = [
  [980, 1188],
  [1040, 1204],
  [1090, 1220],
  [1124, 1236],
  [1160, 1244],
  [1184, 1238],
]

function along(t: number): { x: number; z: number; turn: number } {
  const u = Math.max(0, Math.min(0.999, t)) * (path.length - 1)
  const i = Math.floor(u),
    f = u - i
  const a = path[i],
    b = path[Math.min(path.length - 1, i + 1)]
  return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, turn: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) }
}

export function rampLife(): { streams: Stream[] } {
  const trips = timetable<Rig>(42 * SECOND, 0, 8 * 60 * 1000, (n, at) => {
    if (threshold(n, 21) >= 0.45 * Math.max(activity('beachgoer', at), activity('boat', at))) return undefined
    return { from: at, to: at + 7 * 60 * 1000, n, stall: n % stalls.length }
  })
  const show = (rig: Rig, sim: number, out: Census) => {
    const age = (sim - rig.from) / (rig.to - rig.from)
    const stall = stalls[rig.stall]
    let x: number, z: number, turn: number, speed: number
    let trailerTurn: number
    if (age < 0.45) {
      const p = along(age / 0.45)
      x = p.x
      z = p.z
      turn = p.turn
      speed = 6
      trailerTurn = turn - 0.18 * Math.sin(age * 14)
    } else if (age < 0.62) {
      // Backing: the truck noses away from the ramp and the trailer swings toward the water.
      const t = (age - 0.45) / 0.17
      x = 1184 - t * 8
      z = 1238 + t * 4
      turn = Math.PI * 0.15
      trailerTurn = turn + 0.55 * t
      speed = 1.4
    } else if (age < 0.82) {
      x = stall.x
      z = stall.z
      turn = stall.x < 1145 ? 1.15 : -1.15
      trailerTurn = turn
      speed = 0
    } else {
      const t = (age - 0.82) / 0.18
      const p = along(1 - t)
      x = p.x
      z = p.z
      turn = p.turn + Math.PI
      trailerTurn = turn + 0.12 * Math.sin(t * 10)
      speed = 6
    }
    const fade = Math.min(1, (sim - rig.from) / 1500, (rig.to - sim) / 1500)
    const truck = out.next()
    if (!truck) return
    truck.model = 'pickup'
    truck.sort = 'car'
    truck.id = 9e6 + rig.n
    truck.x = x
    truck.z = z
    truck.y = 0.7
    truck.turn = turn
    truck.size = 1
    truck.r = 0.78
    truck.g = 0.8
    truck.b = 0.82
    truck.fade = Math.max(0, fade)
    truck.floor = 0.66
    truck.speed = speed
    truck.lights = 1
    truck.still = speed === 0
    const hitch = 3.4
    const trailer = out.next()
    if (!trailer) return
    trailer.model = 'trailer'
    trailer.sort = 'car'
    trailer.id = 9e6 + rig.n + 0.5
    trailer.x = x - Math.cos(trailerTurn) * hitch
    trailer.z = z + Math.sin(trailerTurn) * hitch
    trailer.y = 0.7
    trailer.turn = trailerTurn
    trailer.size = 1
    trailer.r = 0.9
    trailer.g = 0.9
    trailer.b = 0.88
    trailer.fade = truck.fade
    trailer.floor = 0.66
    trailer.speed = speed
    trailer.still = truck.still
  }
  return { streams: [{ name: 'truck and trailer at the ramp', each: (sim, out) => trips.each(sim, (rig) => show(rig, sim, out)) }] }
}
