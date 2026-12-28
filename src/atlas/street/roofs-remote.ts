// The map's side of roofs.worker.ts: asks for a square's roofs, and is told when they are made.
//
// One worker, started the first time a square is asked for. Where there is none to be had, or it
// fails, `ask` answers with nothing and the map makes the roofs itself, a building at a time
// within its frame's allowance (mesh.ts, budget.ts): slower to appear, and never wrong.
import { basinsHeld } from './basins'
import type { Remote, Roofs } from './mesh'

type Told = { id: number; made?: Roofs; failed?: string }

/**
 * `wake` is called whenever an answer has come: the map then draws a frame, and makes the meshes in it. What the page
 * knows and a house is modelled by, the worker is told before it is asked for a square: the `pools` of the yards, which
 * the steps at a back door stop short of (basins.ts). Without them its houses would not be the page's.
 */
export function roofsRemote(wake: () => void, start: () => Worker = () => new Worker(new URL('./roofs.worker.ts', import.meta.url)), pools = basinsHeld): Remote {
  let worker: Worker | undefined,
    dead = typeof Worker === 'undefined',
    count = 0,
    sent = -1
  const waiting = new Map<number, (made: Roofs | undefined) => void>()
  /** Nothing more is asked of it: what was asked is answered with nothing, and made by the map. */
  function fail() {
    dead = true
    worker?.terminate()
    worker = undefined
    const all = [...waiting.values()]
    waiting.clear()
    for (const done of all) done(undefined)
    if (all.length) wake()
  }
  return {
    ask(list, dressed, pieces, done) {
      if (!dead && !worker) {
        try {
          worker = start()
          worker.onmessage = ({ data }: MessageEvent<Told>) => {
            const told = waiting.get(data.id)
            if (!told) return
            waiting.delete(data.id)
            told(data.failed ? undefined : data.made)
            wake()
          }
          worker.onerror = fail
          worker.onmessageerror = fail
        } catch {
          dead = true
        }
      }
      // Answered in a turn of its own, as an answer from the worker is: the map is in the middle of a frame.
      if (dead || !worker) return void Promise.resolve().then(() => (done(undefined), wake()))
      const id = ++count
      waiting.set(id, done)
      try {
        const { told, outlines } = pools()
        if (told !== sent) worker.postMessage({ pools: outlines })
        sent = told
        worker.postMessage({ id, list, dressed, pieces })
      } catch {
        fail()
      }
    },
    dispose() {
      waiting.clear()
      dead = true
      worker?.terminate()
      worker = undefined
    },
  }
}
