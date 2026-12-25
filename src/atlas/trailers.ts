// The trailers in the lot at the Seaplane Basin ramp, each where the aerial of December 2022 has it, behind the car or the
// pickup that brought it (data/scene/trailers-2026.json; the cars are those of parked.ts). Most are empty: their boats are out
// on the water. Those with a boat on them are among the boats of the harbor (marina.ts). They are drawn with what else stands at
// the south end (south-end.ts). Today only.
import data from '../../data/scene/trailers-2026.json'
import { local } from './geo'
import { chance } from './flora'
import { lawn, type XY } from './kit'
import type { Sheet } from './sheet'

type Row = { id: string; hitch: number[]; end: number[]; behind?: string; carries?: string; moves?: boolean }

/** Each trailer in scene meters: its hitch, its end, and what lies on it. One that `moves` is driven about among the rigs of the ramp (life/rigs.ts) and does not stand here as well. */
export const trailers = (data.trailers as Row[]).filter((row) => !row.moves).map((row) => {
  const hitch = local(row.hitch as [number, number]) as XY,
    end = local(row.end as [number, number]) as XY
  return { ...row, hitch, end, long: Math.hypot(hitch[0] - end[0], hitch[1] - end[1]) }
})

const galvanized = '#a9aeac',
  carpets = ['#d8d7d0', '#c9cbc8', '#5c5f61', '#e2e0d8', '#8d9294'],
  tire = '#26292b',
  lamp = '#a5372c'

/** An empty boat trailer: the tongue and its jack, a frame that opens like a V, cross members, two bunks for the hull, wheels under their fenders and lamps. */
function empty(k: Pick<Sheet, 'quad' | 'tri'>, hitch: XY, end: XY, seed: number) {
  const long = Math.hypot(hitch[0] - end[0], hitch[1] - end[1])
  const [ux, uz] = [(hitch[0] - end[0]) / long, (hitch[1] - end[1]) / long]
  const wide = Math.min(1.15, 0.62 + long * 0.07)
  // Bunks are mostly pale, bleached by the sun, and here and there dark.
  const carpet = carpets[Math.floor(chance(seed, 92) * carpets.length)]
  const at = (a: number, s: number, y: number): [number, number, number] => [end[0] + ux * a - uz * s, y, end[1] + uz * a + ux * s]
  const low = lawn + 0.09
  /** A bar from one place on the trailer to another, `w` wide and `h` high. */
  const bar = (a: [number, number, number], b: [number, number, number], w: number, h: number, hex: string) => {
    const [dx, dz] = [b[0] - a[0], b[2] - a[2]],
      n = Math.hypot(dx, dz) || 1
    const [px, pz] = [(-dz / n) * (w / 2), (dx / n) * (w / 2)]
    const p = (q: [number, number, number], side: number, up: number): [number, number, number] => [q[0] + px * side, q[1] + up, q[2] + pz * side]
    k.quad(p(a, 1, h), p(b, 1, h), p(b, -1, h), p(a, -1, h), hex)
    k.quad(p(a, 1, 0), p(b, 1, 0), p(b, 1, h), p(a, 1, h), hex)
    k.quad(p(b, -1, 0), p(a, -1, 0), p(a, -1, h), p(b, -1, h), hex)
    k.quad(p(b, 1, 0), p(b, -1, 0), p(b, -1, h), p(b, 1, h), hex)
    k.quad(p(a, -1, 0), p(a, 1, 0), p(a, 1, h), p(a, -1, h), hex)
  }
  const deck = low + 0.42
  const neck = long * 0.66
  for (const s of [-1, 1]) {
    bar(at(0, s * wide, deck), at(neck * 0.72, s * wide, deck), 0.08, 0.13, galvanized)
    bar(at(neck * 0.72, s * wide, deck), at(long * 0.86, 0, deck), 0.08, 0.13, galvanized)
    bar(at(0.15, s * wide * 0.46, deck + 0.2), at(neck * 0.8, s * wide * 0.4, deck + 0.2), 0.14, 0.09, carpet)
  }
  bar(at(long * 0.8, 0, deck), at(long, 0, deck - 0.02), 0.1, 0.12, galvanized)
  for (const a of [0.12, neck * 0.36, neck * 0.7]) bar(at(a, -wide, deck + 0.05), at(a, wide, deck + 0.05), 0.08, 0.1, galvanized)
  // The post for the bow with its winch, and the jack at the tongue.
  bar(at(long * 0.8, 0, deck), at(long * 0.8 + 0.09, 0, deck), 0.09, 0.62, galvanized)
  bar(at(long * 0.92, 0.12, low), at(long * 0.92 + 0.07, 0.12, low), 0.07, 0.75, galvanized)
  // The longer ones stand on two axles.
  const axles = long > 6.4 ? [neck * 0.22, neck * 0.22 + 0.86] : [neck * 0.3]
  for (const a of axles)
    for (const s of [-1, 1]) {
      const c = at(a, s * (wide + 0.2), low + 0.33)
      const rim: [number, number, number][][] = [-0.1, 0.1].map((out) =>
        Array.from({ length: 10 }, (_, i) => {
          const turn = (i / 10) * Math.PI * 2
          return [c[0] + ux * Math.cos(turn) * 0.33 - uz * out, c[1] + Math.sin(turn) * 0.33, c[2] + uz * Math.cos(turn) * 0.33 + ux * out]
        }),
      )
      for (let i = 0; i < 10; i++) {
        const j = (i + 1) % 10
        k.quad(rim[0][i], rim[1][i], rim[1][j], rim[0][j], tire)
        const face = s > 0 ? rim[1] : rim[0]
        if (s > 0) k.tri([c[0] - uz * 0.1, c[1], c[2] + ux * 0.1], face[j], face[i], i % 2 ? tire : '#3a3e40')
        else k.tri([c[0] + uz * 0.1, c[1], c[2] - ux * 0.1], face[i], face[j], i % 2 ? tire : '#3a3e40')
      }
      bar(at(a - 0.42, s * (wide + 0.2), low + 0.72), at(a + 0.42, s * (wide + 0.2), low + 0.72), 0.26, 0.04, chance(seed, 91) < 0.5 ? galvanized : '#33383a')
    }
  // The upright guides at the end, white pipe that shows a driver where the trailer is, and the lamps.
  for (const s of [-1, 1]) {
    if (long > 5) bar(at(0.1, s * (wide + 0.04), deck), at(0.16, s * (wide + 0.04), deck), 0.06, 1.05, '#e9e8e2')
    bar(at(-0.03, s * wide * 0.86, deck), at(0.02, s * wide * 0.86, deck), 0.2, 0.1, lamp)
  }
  return { at, bar, deck, wide }
}

export function trailerLot(k: Pick<Sheet, 'quad' | 'tri'>) {
  for (const [n, { hitch, end, long, carries }] of trailers.entries()) {
    if (carries === 'boat') continue
    const { at, bar, deck, wide } = empty(k, hitch, end, n)
    if (carries === 'jet ski') {
      bar(at(0.2, 0, deck + 0.3), at(long * 0.62, 0, deck + 0.3), 0.95, 0.35, '#d9812d')
      bar(at(0.35, 0, deck + 0.65), at(long * 0.42, 0, deck + 0.65), 0.42, 0.28, '#35393b')
    }
    if (carries === 'covered') bar(at(0.1, 0, deck + 0.28), at(long * 0.72, 0, deck + 0.28), wide * 1.5, 0.6, '#4d555b')
    if (carries === 'box') bar(at(0, 0, deck - 0.12), at(long * 0.8, 0, deck - 0.12), 2.1, 1.95, '#e6e4dc')
  }
}
