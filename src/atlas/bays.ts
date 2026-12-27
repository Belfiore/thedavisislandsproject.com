// What stands and is painted in the bays of a parking lot besides their lines: the bar of concrete that stops the wheels
// at the head of a bay, and in a bay for the disabled the blue square with the wheelchair on the ground and the blue sign
// on its post. Which bays have a bar and which are painted for the disabled was read off the photograph
// (scripts/scene/lots.py). The sign is estimated: Florida asks for one at every such bay, and none is big enough to be seen from
// the air. It has the wheelchair and no words, for no source shows what this one says.
import { number, type P, type Sheet, type XY } from './sheet'

/** The middle of a bay in meters, the way its head points in degrees, how wide and how long it is, and what is in it: 1 a bar, 2 for the disabled. */
export type Bay = { x: number; z: number; bearing: number; wide: number; long: number; kind: number }
/** The bays of the compiled survey, six figures each (src/content/grounds.ts). */
export const baysIn = (p: number[]): Bay[] => Array.from({ length: Math.floor(p.length / 6) }, (_, i) => ({ x: p[i * 6] / 10, z: p[i * 6 + 1] / 10, bearing: p[i * 6 + 2], wide: p[i * 6 + 3] / 10, long: p[i * 6 + 4] / 10, kind: p[i * 6 + 5] }))

const [cement, blue, white, steel] = ['#c9c4b6', '#2b5d9c', '#eef0ee', '#8d918f']
/** The bar as it is cast: six feet long, a hand and a half wide, half a foot high, its top narrower than its foot. */
const bar = { long: 1.83, foot: 0.16, top: 0.09, high: 0.13, from: 0.62 }
/** The wheelchair in a square of one: a head, a back that bends to a seat and a leg, and the wheel, each a stroke of so many corners. */
const figure: { line: XY[]; wide: number }[] = [
  { line: [[-0.09, 0.4], [-0.09, 0.29]], wide: 0.12 },
  { line: [[-0.08, 0.23], [-0.05, -0.04], [0.17, -0.04], [0.27, -0.33]], wide: 0.085 },
  { line: [[-0.06, 0.1], [0.13, 0.1]], wide: 0.06 },
  { line: Array.from({ length: 8 }, (_, i): XY => [Math.cos(2.15 + i * 0.56) * 0.24 - 0.04, Math.sin(2.15 + i * 0.56) * 0.24 - 0.17]), wide: 0.07 },
]

/** Puts on a sheet what stands or is painted in one bay, `ground` meters up. */
export function furnish(s: Sheet, { x, z, bearing, long, kind }: Bay, ground: number) {
  const turn = (bearing * Math.PI) / 180
  // Out toward the head, and to the right of one who looks that way.
  const [hx, hz] = [Math.sin(turn), -Math.cos(turn)]
  const at = (out: number, right: number, y: number): P => [x + hx * out - hz * right, y, z + hz * out + hx * right]
  if (kind & 1) {
    const [mid, half] = [long / 2 - bar.from, bar.long / 2]
    const [low, high] = [ground, ground + bar.high]
    const [f, t] = [bar.foot / 2, bar.top / 2]
    const made = number('concrete')
    s.quad(at(mid - t, -half, high), at(mid + t, -half, high), at(mid + t, half, high), at(mid - t, half, high), cement, made)
    s.quad(at(mid - f, -half, low), at(mid - t, -half, high), at(mid - t, half, high), at(mid - f, half, low), cement, made)
    s.quad(at(mid + f, half, low), at(mid + t, half, high), at(mid + t, -half, high), at(mid + f, -half, low), cement, made)
    for (const side of [-half, half]) s.quad(at(mid - f, side, low), at(mid + f, side, low), at(mid + t, side, high), at(mid - t, side, high), cement, made)
  }
  if (!(kind & 2)) return
  // On the ground, to be read by one who drives in: its top toward the head.
  const [size, back] = [1.25, -long / 2 + 1.15]
  const painted = (u: number, v: number, y: number) => at(back + v * size, u * size, y)
  s.quad(painted(-0.5, -0.5, ground + 0.016), painted(-0.5, 0.5, ground + 0.016), painted(0.5, 0.5, ground + 0.016), painted(0.5, -0.5, ground + 0.016), blue)
  strokes((a, b, c, d) => s.quad(painted(...a, ground + 0.021), painted(...b, ground + 0.021), painted(...c, ground + 0.021), painted(...d, ground + 0.021), white))
  // The sign, a foot wide and a foot and a half high, five feet up on a post behind the head of the bay.
  const [post, foot, top] = [long / 2 + 0.35, 1.52, 1.98]
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]].map((p, i, all) => [p, all[(i + 1) % 4]])) s.quad(at(post + a[0] * 0.025, a[1] * 0.025, ground), at(post + b[0] * 0.025, b[1] * 0.025, ground), at(post + b[0] * 0.025, b[1] * 0.025, ground + top), at(post + a[0] * 0.025, a[1] * 0.025, ground + top), steel)
  const plate = (u: number, v: number, off: number) => at(post - 0.03 - off, u, ground + v)
  s.quad(plate(-0.15, foot, 0), plate(-0.15, top, 0), plate(0.15, top, 0), plate(0.15, foot, 0), blue)
  s.quad(plate(0.15, foot, -0.008), plate(0.15, top, -0.008), plate(-0.15, top, -0.008), plate(-0.15, foot, -0.008), steel)
  const on = ([u, v]: XY) => plate(u * 0.3, (foot + top) / 2 + 0.05 + v * 0.3, 0.006)
  strokes((a, b, c, d) => s.quad(on(a), on(b), on(c), on(d), white))
}
/** Each stroke of the figure as squares end to end. */
function strokes(put: (a: XY, b: XY, c: XY, d: XY) => void) {
  for (const { line, wide } of figure)
    for (let i = 0; i + 1 < line.length; i++) {
      const [[ax, ay], [bx, by]] = [line[i], line[i + 1]]
      const long = Math.hypot(bx - ax, by - ay) || 1
      const [nx, ny] = [((ay - by) / long) * wide * 0.5, ((bx - ax) / long) * wide * 0.5]
      put([ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny])
    }
}
