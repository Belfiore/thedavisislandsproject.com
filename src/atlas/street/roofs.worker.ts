// A square of the island's roofs, worked out away from the frames.
//
// The roofs of a square are some seventy buildings, each with its walls, its roof planes, its
// windows and what stands on it, then all their triangles put in the order of their patches: a
// third of a second of work and more. Made in the frame that first came close, that was the
// hitch of a zoom. Here it costs the page's frames nothing: the map hands over the buildings
// (roofs-remote.ts), goes on drawing their level tops, and is handed back lists of numbers to
// make its meshes from (mesh.ts, `raised`).
//
// What is made is what the map would make itself (`roofsOf`), and tests/roofs-remote.test.ts
// holds the two to the same triangles.
import { buffersOf, roofsOf } from './mesh'
import type { SceneBuilding } from '../../content/scene'

type Asked = { id: number; list: SceneBuilding[]; dressed: boolean; pieces: boolean }
const scope = self as unknown as { onmessage: ((event: MessageEvent<Asked>) => void) | null; postMessage(message: unknown, transfer?: Transferable[]): void }
scope.onmessage = ({ data }) => {
  try {
    const made = roofsOf(data.list, data.dressed, data.pieces)
    scope.postMessage({ id: data.id, made }, buffersOf(made))
  } catch (error) {
    scope.postMessage({ id: data.id, failed: String(error) })
  }
}
