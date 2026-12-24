// Corners that two triangles share are kept once and pointed to. The atlas gathers its models triangle by triangle, three
// corners each, and a corner is worked out by the graphics card every time it appears: for a card of leaves that is six
// times where there are four corners.
//
// Only corners alike in everything are joined, so what is drawn is the same to the last pixel, and triangles stay
// in the order they were in.
import * as T from 'three'

/** Whether two corners have the same figures throughout. */
function alike(parts: { array: ArrayLike<number>; size: number }[], a: number, b: number) {
  for (const { array, size } of parts) for (let k = 0; k < size; k++) if (array[a * size + k] !== array[b * size + k]) return false
  return true
}
/** Joins the like corners of a geometry that has no index. */
export function welded<G extends T.BufferGeometry>(geometry: G): G {
  const from = Object.entries(geometry.attributes) as [string, T.BufferAttribute][]
  const count = from[0]?.[1].count ?? 0
  if (geometry.index || !count) return geometry
  const index = count > 65535 ? new Uint32Array(count) : new Uint16Array(count)
  const kept = new Uint32Array(count)
  const parts = from.map(([, a]) => ({ array: a.array, size: a.itemSize }))
  // A table of the corners kept so far, found by a number made from all their figures. (Keys of text took five times as long,
  // and every form of every tree is joined before the first picture.)
  let room = 1024
  while (room < count * 2) room *= 2
  const table = new Int32Array(room).fill(-1)
  const figure = new Float32Array(1),
    word = new Int32Array(figure.buffer)
  let n = 0
  for (let i = 0; i < count; i++) {
    let hash = 0
    for (const { array, size } of parts)
      for (let k = i * size; k < (i + 1) * size; k++) {
        // Nothing and minus nothing are one number.
        figure[0] = array[k] + 0
        hash = Math.imul(hash ^ word[0], 0x5bd1e995)
        hash ^= hash >>> 15
      }
    let slot = hash & (room - 1)
    while (table[slot] >= 0 && !alike(parts, kept[table[slot]], i)) slot = (slot + 1) & (room - 1)
    if (table[slot] < 0) {
      table[slot] = n
      kept[n++] = i
    }
    index[i] = table[slot]
  }
  for (const [name, a] of from) {
    const to = a.array.slice(0, n * a.itemSize) as T.TypedArray
    for (let j = 0; j < n; j++) for (let k = 0; k < a.itemSize; k++) to[j * a.itemSize + k] = a.array[kept[j] * a.itemSize + k]
    geometry.setAttribute(name, new T.BufferAttribute(to, a.itemSize, a.normalized))
  }
  geometry.setIndex(new T.BufferAttribute(index, 1))
  return geometry
}
