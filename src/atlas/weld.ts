// Corners that two triangles share are kept once and pointed to. The atlas gathers its models triangle by triangle, three
// corners each, and a corner is worked out by the graphics card every time it appears: for a card of leaves that is six
// times where there are four corners.
//
// Only corners alike in everything are joined, so what is drawn is the same to the last pixel, and triangles stay
// in the order they were in.
import * as T from 'three'

/** Joins the like corners of a geometry that has no index. */
export function welded<G extends T.BufferGeometry>(geometry: G): G {
  const from = Object.entries(geometry.attributes) as [string, T.BufferAttribute][]
  const count = from[0]?.[1].count ?? 0
  if (geometry.index || !count) return geometry
  const index = count > 65535 ? new Uint32Array(count) : new Uint16Array(count)
  const kept = new Uint32Array(count)
  const parts = from.map(([, a]) => ({ array: a.array, size: a.itemSize }))
  const seen = new Map<string, number>()
  let n = 0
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
  for (const [name, a] of from) {
    const to = a.array.slice(0, n * a.itemSize) as T.TypedArray
    for (let j = 0; j < n; j++) for (let k = 0; k < a.itemSize; k++) to[j * a.itemSize + k] = a.array[kept[j] * a.itemSize + k]
    geometry.setAttribute(name, new T.BufferAttribute(to, a.itemSize, a.normalized))
  }
  geometry.setIndex(new T.BufferAttribute(index, 1))
  return geometry
}
