/**
 * What the page lays over the map, found once and kept until the page changes.
 *
 * Every frame of a drag the scene asked the page for its pins, tags, house dots and place dots
 * (four `querySelectorAll`), and measured the controls and notes that a label must not lie under
 * (`getBoundingClientRect` on each). The measuring came after the frame before had moved the pins,
 * so the browser laid the page out again inside every frame. None of it changes while a map is
 * dragged: the lists change when React adds or removes a pin, and the boxes when a panel opens,
 * the window is resized or a transition ends.
 *
 * So the lists and the boxes are kept, and a `MutationObserver` on the map's own part of the page
 * marks them stale. It watches for elements and their text coming and going, and for the
 * attributes the scene reads of them. What the scene itself writes each frame (a pin's transform, its `data-labelled`)
 * is not among them, or a frame would mark its own work stale. As a guard against a change that
 * no event tells of, boxes are measured again once they are half a second old, while frames are
 * drawn: twice a second and not sixty times.
 */

/** A box on the page, in pixels from the map's top left corner: left, top, right, bottom. */
export type Box = [number, number, number, number]

/** The attributes of a pin, a dot or a control that the scene's placing goes by. */
export const watched = ['class', 'data-match', 'data-active', 'data-hovered', 'data-filtered', 'data-rank', 'data-state', 'data-ground', 'data-always', 'data-building', 'data-lon', 'data-lat', 'data-label']

/** How old a measured box may grow while frames are drawn, in milliseconds. */
export const boxesKeep = 500

export function pageCache(host: HTMLElement, now: () => number = () => performance.now()) {
  const root = host.parentElement ?? host
  let version = 0
  const lists = new Map<string, { at: number; found: HTMLElement[] }>()
  const boxes = new Map<string, { at: number; when: number; found: Box[]; told: string }>()
  /** Counts up whenever a measured box turned out to have moved. */
  let moved = 0
  let stale = 0
  const changed = () => {
    version++
  }
  const remeasure = () => {
    stale++
  }
  // The measuring overlay (?perf=1) rewrites its own figures a few times a second: that is not a change to the page.
  const own = (node: Node) => !!('closest' in node ? (node as Element) : node.parentElement)?.closest('.perfPanel')
  const observer = typeof MutationObserver === 'function' ? new MutationObserver((records) => records.some((r) => !own(r.target)) && changed()) : undefined
  observer?.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: watched })
  // A panel that slides open has its last place when its transition ends, and no attribute changes then.
  root.addEventListener('transitionend', remeasure)
  root.addEventListener('animationend', remeasure)
  if (typeof window !== 'undefined') window.addEventListener('resize', remeasure)
  // A label is as wide as its words in the face it is set in: when the page's own faces arrive, every width is measured again.
  const faces = typeof document !== 'undefined' ? document.fonts : undefined
  faces?.addEventListener?.('loadingdone', changed)
  return {
    /** Counts up with every change to the page that the scene's placing may go by. */
    get version() {
      return version
    },
    /** Counts up whenever a control or a note was found somewhere else than before. */
    get moved() {
      return moved
    },
    /** The elements inside the map that match, in the order of the page. The same array until the page changes: do not sort it in place. */
    all(what: string): HTMLElement[] {
      const had = lists.get(what)
      if (had && had.at === version) return had.found
      const found = [...host.querySelectorAll<HTMLElement>(what)]
      lists.set(what, { at: version, found })
      return found
    },
    /** Where the page's controls and notes that match lie over the map. Measured when the page changed, and again when half a second old. */
    boxes(what: string): Box[] {
      const had = boxes.get(what)
      const time = now()
      if (had && had.at === version + stale * 1e6 && time - had.when < boxesKeep) return had.found
      const frame = host.getBoundingClientRect()
      const found = [...root.querySelectorAll(what)].flatMap((el): Box[] => {
        const box = el.getBoundingClientRect()
        return box.width ? [[box.left - frame.left, box.top - frame.top, box.right - frame.left, box.bottom - frame.top]] : []
      })
      const told = found.join()
      if (had && had.told !== told) moved++
      // The same array where nothing moved, so that what is worked out from it need not be worked out again.
      boxes.set(what, { at: version + stale * 1e6, when: time, found: had && had.told === told ? had.found : found, told })
      return boxes.get(what)!.found
    },
    /** Says that the map itself changed size: the boxes are measured again. */
    resized: remeasure,
    /** Says that the page changed in a way no attribute tells of: everything is found again. */
    touch: changed,
    dispose() {
      observer?.disconnect()
      root.removeEventListener('transitionend', remeasure)
      root.removeEventListener('animationend', remeasure)
      if (typeof window !== 'undefined') window.removeEventListener('resize', remeasure)
      faces?.removeEventListener?.('loadingdone', changed)
    },
  }
}
