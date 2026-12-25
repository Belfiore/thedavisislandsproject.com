/** The pauses, in milliseconds, before what did not come is asked for again. */
const pauses = [1500, 6000, 20000]
/**
 * Asks for a part of the map that is added when it comes (the airfield, the ball fields, the trees), and asks again a few
 * times if it does not, as when a phone loses its connection for a moment. `wanted` says whether anyone still waits for it.
 * What does not come at all leaves the map without it, and nothing else changes.
 */
export async function again<T>(get: () => Promise<T>, wanted: () => boolean = () => true, waits = pauses): Promise<T | undefined> {
  for (let n = 0; ; n++)
    try {
      return await get()
    } catch (reason) {
      if (n >= waits.length || !wanted()) {
        if (wanted()) console.warn('A part of the map did not load', reason)
        return undefined
      }
      await new Promise((done) => setTimeout(done, waits[n]))
      if (!wanted()) return undefined
    }
}
