import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { boxesKeep, pageCache, watched } from '../src/atlas/page'

// The scene asked the page for its pins and measured its controls in every frame. Now it asks when
// the page has changed. A page is stood in for here by the few things the cache asks of one.

type Rect = { left: number; top: number; right: number; bottom: number; width: number }
const rect = (left: number, top: number, right: number, bottom: number): Rect => ({ left, top, right, bottom, width: right - left })

function page() {
  const counts = { lists: 0, measures: 0 }
  const pins = [{ id: 'a' }, { id: 'b' }]
  const controls = [{ box: rect(110, 220, 210, 260), closest: () => null }]
  const heard = new Map<string, () => void>()
  const root = {
    querySelectorAll: () => controls.map((c) => ({ getBoundingClientRect: () => (counts.measures++, c.box) })),
    addEventListener: (name: string, fn: () => void) => heard.set(name, fn),
    removeEventListener: (name: string) => heard.delete(name),
  }
  const host = {
    parentElement: root,
    querySelectorAll: () => (counts.lists++, pins.slice()),
    getBoundingClientRect: () => rect(100, 200, 900, 800),
  }
  return { host: host as unknown as HTMLElement, counts, pins, controls, heard }
}

/** A MutationObserver that the test fires by hand. */
function observed() {
  const fired: ((records: { target: unknown }[]) => void)[] = []
  const seen: { options?: { attributeFilter?: string[]; childList?: boolean; subtree?: boolean; characterData?: boolean } } = {}
  ;(globalThis as unknown as { MutationObserver: unknown }).MutationObserver = class {
    constructor(fn: (records: { target: unknown }[]) => void) {
      fired.push(fn)
    }
    observe(_: unknown, options: typeof seen.options) {
      seen.options = options
    }
    disconnect() {}
  }
  return { fire: (target: unknown) => fired.forEach((fn) => fn([{ target }])), seen }
}

test('the pins are looked for once, and again only when the page has changed', () => {
  const { fire, seen } = observed()
  const p = page()
  const cache = pageCache(p.host)
  const first = cache.all('[data-lm-pin]')
  // Six hundred frames of a drag: ten seconds, and the page is asked nothing.
  for (let frame = 0; frame < 600; frame++) assert.equal(cache.all('[data-lm-pin]'), first)
  assert.equal(p.counts.lists, 1)
  // React adds a pin: the next frame finds it.
  p.pins.push({ id: 'c' })
  fire({ closest: () => null })
  assert.equal(cache.all('[data-lm-pin]').length, 3)
  assert.equal(p.counts.lists, 2)
  // What is watched: elements and text coming and going, and the attributes the placing reads. Not `style`, and not what
  // the scene writes on a pin in every frame, or each frame would mark its own work stale.
  assert.equal(seen.options?.childList && seen.options.subtree && seen.options.characterData, true)
  assert.deepEqual(seen.options?.attributeFilter, watched)
  for (const own of ['style', 'data-labelled', 'data-flip', 'data-life', 'data-level', 'data-near', 'data-village', 'hidden']) assert.ok(!watched.includes(own), own)
  for (const read of ['class', 'data-match', 'data-active', 'data-hovered', 'data-rank', 'data-filtered', 'data-state', 'data-ground', 'data-always']) assert.ok(watched.includes(read), read)
  cache.dispose()
})

test('the measuring overlay rewriting its own figures is not a change to the page', () => {
  const { fire } = observed()
  const p = page()
  const cache = pageCache(p.host)
  cache.all('[data-lm-pin]')
  const before = cache.version
  fire({ closest: (what: string) => (what === '.perfPanel' ? {} : null) })
  // A text node inside it has no `closest` of its own: its parent is asked.
  fire({ parentElement: { closest: (what: string) => (what === '.perfPanel' ? {} : null) } })
  assert.equal(cache.version, before)
  fire({ parentElement: { closest: () => null } })
  assert.equal(cache.version, before + 1)
  cache.dispose()
})

test('the controls are measured when the page changes, a panel has slid, the map is resized, or the boxes are half a second old', () => {
  const { fire } = observed()
  const p = page()
  let now = 0
  const cache = pageCache(p.host, () => now)
  const first = cache.boxes('.controls')
  // In pixels from the map's own corner.
  assert.deepEqual(first, [[10, 20, 110, 60]])
  assert.equal(p.counts.measures, 1)
  // A second of frames at sixty a second: measured twice more, not sixty times, and nothing has moved.
  for (let frame = 1; frame <= 60; frame++) {
    now = frame * (1000 / 60)
    assert.equal(cache.boxes('.controls'), first, 'the same boxes are the same array')
  }
  assert.ok(p.counts.measures <= 1 + Math.ceil(1000 / boxesKeep), `${p.counts.measures} measurings in a second`)
  assert.equal(cache.moved, 0)
  // A panel slides open: its transition ends, and the next frame has its new place.
  const had = p.counts.measures
  p.controls[0].box = rect(110, 300, 210, 340)
  p.heard.get('transitionend')!()
  assert.deepEqual(cache.boxes('.controls'), [[10, 100, 110, 140]])
  assert.equal(p.counts.measures, had + 1)
  assert.equal(cache.moved, 1)
  // A change to the page, and a resize of the map, measure again as well.
  fire({ closest: () => null })
  cache.boxes('.controls')
  cache.resized()
  cache.boxes('.controls')
  assert.equal(p.counts.measures, had + 3)
  assert.equal(cache.moved, 1)
  cache.dispose()
  assert.equal(p.heard.size, 0)
})

test('no frame asks the page for its pins or measures its controls for itself', () => {
  const scene = readFileSync(new URL('../src/atlas/scene.ts', import.meta.url), 'utf8')
  const frame = scene.slice(scene.indexOf('  function paint('), scene.indexOf('  function resize()'))
  assert.ok(frame.length > 10000)
  assert.doesNotMatch(frame, /host\.querySelectorAll|host\.querySelector</)
  assert.doesNotMatch(frame, /getBoundingClientRect\(\)\n\s*return box\.width/)
  assert.doesNotMatch(scene, /function covered\(/)
  // The bar under the map keeps its blur of the canvas behind it. Taking it off saved a card some work in every frame and
  // let the roofs show through the bar as faint sharp shapes: the picture at rest changed, and that is not allowed.
  const css = readFileSync(new URL('../src/atlas/atlas.css', import.meta.url), 'utf8')
  const dock = css.slice(css.indexOf('\n.timeDock {'), css.indexOf('}', css.indexOf('\n.timeDock {')))
  assert.match(dock, /background: #f7f3e8f0;\n\s*backdrop-filter: blur\(10px\);/)
})
