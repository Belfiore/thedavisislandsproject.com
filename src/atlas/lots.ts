// The lot build-out drawn on the land of a year: each of today's lots, filled if the aerial reading
// shows a building on it, outlined if it shows the lot empty, hatched if it could not be told. Lots the
// reading left out (large parcels) are not drawn. Lighter fills are less certain readings. Between two
// readings the earlier one is drawn, and a lot the next reading first shows built is hatched in gold,
// as land a later map shows made is: built by then, at a date not known. These are today's lot lines,
// used for every year; no building's shape is drawn, because the readings say only whether a lot was
// built (src/content/buildout.ts).
import * as T from 'three'
import { local, type Point } from './geo'
import { Surface } from './geometry'
import { fill, hatched, type XY } from './eras'

export type Lot = { p: Point[][][]; s: string; c: string }
export type LotData = { snapshots: string[]; lots: Lot[] }

export const lotTone = { built: '#6f5c4c', empty: '#8f876b', unclear: '#6f5c4c', later: '#b8892b', laterGround: '#c8b67c', ground: '#cfc99f' }
const sureness: Record<string, number> = { h: 1, m: 0.8, l: 0.55 }

export function lotLayer(data: LotData) {
  const group = new T.Group()
  group.visible = false
  const rings = data.lots.map((lot) => lot.p.map((polygon) => polygon.map((ring) => ring.map(local) as XY[])))
  const drawn = new Map<string, T.Group>()
  /** The reading at `index`; with `next`, the lots that reading first shows built are hatched as later. */
  function draw(index: number, next: number) {
    const built = new Surface()
    const empty = new Surface()
    const unsure: XY[][][] = []
    const later: XY[][][] = []
    const ground = new T.Color(lotTone.ground)
    data.lots.forEach((lot, i) => {
      const status = lot.s[index]
      if (status !== 'b' && next >= 0 && lot.s[next] === 'b') later.push(...rings[i])
      else if (status === 'b') {
        const color = ground.clone().lerp(new T.Color(lotTone.built), sureness[lot.c[index]] ?? 0.55)
        for (const polygon of rings[i]) fill(built, polygon, 0.72, '#' + color.getHexString())
      } else if (status === 'v') {
        for (const polygon of rings[i]) for (const ring of polygon) empty.strip(ring, 0.9, 0.74, lotTone.empty)
      } else if (status === 'u') unsure.push(...rings[i])
    })
    const out = new T.Group()
    for (const surface of [built, empty]) {
      if (!surface.positions.length) continue
      const mesh = surface.mesh()
      mesh.receiveShadow = true
      mesh.renderOrder = 3
      out.add(mesh)
    }
    // A finer hatch than the land's, so it reads on a single lot.
    if (unsure.length) out.add(hatched(unsure, lotTone.unclear, 0.73, 7, 'rgba(207, 201, 159, 1)'))
    // On a warmer ground than the land's, so the lots read as built from far off, not only up close.
    if (later.length) out.add(hatched(later, lotTone.later, 0.735, 7, lotTone.laterGround))
    group.add(out)
    return out
  }
  /** Shows the reading at `index` (with the lots `next` first shows built hatched), or none with -1. */
  function show(index: number, next = -1) {
    for (const g of drawn.values()) g.visible = false
    group.visible = index >= 0
    if (index < 0) return
    const key = index + ':' + next
    let g = drawn.get(key)
    if (!g) drawn.set(key, (g = draw(index, next)))
    g.visible = true
  }
  return { group, show }
}
