// Corners that two triangles share are kept once and pointed to. The atlas gathers its models triangle by triangle, three
// corners each, and a corner is worked out by the card every time it appears: for a card of leaves that is six where
// there are four, and for a level sheet of ground three where there is about one.
//
// Only corners alike in everything are joined, so what is drawn is the same to the last pixel, and triangles stay
// in the order they were in.
import * as T from 'three'

/**
 * Joins the like corners of a geometry that has no index. Each corner is looked for among the last `back` that were kept,
 * which finds the corners of a square and of a fan and stays quick over half a million; without `back`, among all of them.
 */
export function welded<G extends T.BufferGeometry>(geometry: G, back = Infinity): G {
  const from = Object.entries(geometry.attributes) as [string, T.BufferAttribute][]
  const count = from[0]?.[1].count ?? 0
  if (geometry.index || !count) return geometry
  const index = count > 65535 ? new Uint32Array(count) : new Uint16Array(count)
  const kept = new Uint32Array(count)
  const parts = from.map(([, a]) => ({ array: a.array, size: a.itemSize }))
  let n = 0
  if (back === Infinity) {
    const seen = new Map<string, number>()
    for (let i = 0; i < count; i++) {
      let key = ''
      for (const { array, size } of parts) for (let k = 0; k < size; k++) key += array[i * size + k] + ','
      let at = seen.get(key)
      if (at === undefined) {
        seen.set(key, (at = n))
        kept[n++] = i
      }
      index[i] = at
    }
  } else
    for (let i = 0; i < count; i++) {
      let at = -1
      search: for (let j = n - 1; j >= 0 && j >= n - back; j--) {
        const other = kept[j]
        for (const { array, size } of parts) for (let k = 0; k < size; k++) if (array[i * size + k] !== array[other * size + k]) continue search
        at = j
        break
      }
      if (at < 0) {
        at = n
        kept[n++] = i
      }
      index[i] = at
    }
  for (const [name, a] of from) {
    const to = a.array.slice(0, n * a.itemSize) as T.TypedArray
    for (let j = 0; j < n; j++) for (let k = 0; k < a.itemSize; k++) to[j * a.itemSize + k] = a.array[kept[j] * a.itemSize + k]
    geometry.setAttribute(name, new T.BufferAttribute(to, a.itemSize, a.normalized))
  }
  geometry.setIndex(new T.BufferAttribute(index, 1))
  return geometry
}
