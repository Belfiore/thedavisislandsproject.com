// The island timeline's behaviour in the browser, shared by its client components. There is no
// React here. The page is server-rendered HTML that works without scripts: the legend's checkboxes
// filter the rows through CSS (:has), and every link is a plain link. These helpers add the rest:
// the address (?show=), the live region, a steady reading position when rows come and go, deep
// links that land on a heading, and the small shared state the phone bar, the era rail and the
// legend read.
//
// Only the browser runs these functions. The module reads no data: everything comes from the DOM.
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'

export type Ui = {
  /** The phone and tablet sheet that is open, if any. */
  sheet: 'legend' | 'eras' | null
  /** The era section whose top has passed the reading line, or null above the first one. */
  era: string | null
  /** The start year of the card nearest the top, and that card's era. */
  year: string | null
  yearEra: string | null
  /** How many kinds of rows the legend has switched on. */
  kinds: number
}

const initial: Ui = { sheet: null, era: null, year: null, yearEra: null, kinds: 0 }
let ui = initial
const listeners = new Set<() => void>()

export const uiStore = {
  get: () => ui,
  server: () => initial,
  subscribe(fn: () => void) {
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  },
  set(patch: Partial<Ui>) {
    const next = { ...ui, ...patch }
    if ((Object.keys(next) as (keyof Ui)[]).every((k) => next[k] === ui[k])) return
    ui = next
    for (const fn of listeners) fn()
  },
}

/** The legend's checkboxes, in legend order. */
export const boxes = () => [
  ...document.querySelectorAll<HTMLInputElement>('[data-legend] input[name="show"]'),
]

/** The kinds the address asks for: "?show=storms,village" (the comma may arrive encoded). */
export function shownInAddress(search = location.search): string[] {
  const m = /[?&]show=([^&#]*)/.exec(search)
  if (!m) return []
  let value = m[1].replace(/\+/g, ' ')
  try {
    value = decodeURIComponent(value)
  } catch {}
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

/** Sets the checkboxes from the address, as the inline script does before the first paint. */
export function applyAddress() {
  const wanted = shownInAddress()
  for (const box of boxes()) box.checked = wanted.includes(box.value)
}

/**
 * The address for the kinds switched on: "?show=" and the kinds in legend order, joined by plain
 * commas (URLSearchParams would write %2C), left out when there are none. Other parameters and the
 * hash stay as they are.
 */
export function addressFor(kinds: string[]) {
  const rest = location.search
    .slice(1)
    .split('&')
    .filter((p) => p && !/^show=/.test(p))
  if (kinds.length) rest.push('show=' + kinds.join(','))
  return location.pathname + (rest.length ? '?' + rest.join('&') : '') + location.hash
}

/**
 * Replaces the address without a new history entry. Next's router patches replaceState once it has
 * hydrated: given null, its version keeps the router's own entry state (__NA and the tree) and moves
 * the router to the new address. Until then (a deep link handled while the page hydrates) the browser's
 * own replaceState is in place, so the entry's state is kept here and the router is told once the
 * patch is in.
 */
const nativeHistory = () =>
  Function.prototype.toString.call(history.replaceState).includes('[native code]')
export function replaceAddress(address: string) {
  if (!nativeHistory()) return history.replaceState(null, '', address)
  history.replaceState(history.state, '', address)
  let tries = 0
  const tell = () => {
    if (!nativeHistory())
      history.replaceState(null, '', location.pathname + location.search + location.hash)
    else if (++tries < 40) setTimeout(tell, 50)
  }
  setTimeout(tell, 0)
}

/** What the live region says, from the rows that are on the page. */
const nouns: Record<string, [string, string]> = {
  storms: ['storm', 'storms'],
  landmarks: ['landmark and building event', 'landmark and building events'],
  village: ['Village event', 'Village events'],
  davis: ['D. P. Davis event', 'D. P. Davis events'],
  sky: ['sky and water event', 'sky and water events'],
  law: ['land and law event', 'land and law events'],
  maps: ['map or aerial photograph', 'maps and aerial photographs'],
  memories: ["neighbor's memory", "neighbors' memories"],
}
export function sentence() {
  const main = document.querySelectorAll('[data-card]').length
  const parts = [main + (main === 1 ? ' main event' : ' main events')]
  for (const box of boxes()) {
    if (!box.checked) continue
    const n = document.querySelectorAll(`[data-row][data-category="${box.value}"]`).length
    const [one, many] = nouns[box.value] ?? [box.value, box.value]
    parts.push(n + ' ' + (n === 1 ? one : many))
  }
  const last = parts.pop()!
  return 'Showing ' + (parts.length ? parts.join(', ') + ' and ' + last : last) + '.'
}

/**
 * After the checkboxes change: the address (replaced, never pushed), the shared count and, when the
 * reader changed them, the live region.
 */
export function sync(announce: boolean) {
  const on = boxes()
    .filter((b) => b.checked)
    .map((b) => b.value)
  const address = addressFor(on)
  if (address !== location.pathname + location.search + location.hash) replaceAddress(address)
  if (announce) {
    const status = document.querySelector('[data-timeline-status]')
    if (status) status.textContent = sentence()
  }
  uiStore.set({ kinds: on.length })
}

/**
 * Runs `change` without moving what the reader is looking at: the last card or visible row whose top
 * is above the reading line stays where it was. Rows of `skip` are left out, because the change
 * shows or hides them. Above the first card nothing is held, so the page reads on from the top.
 */
export function keepPlace(change: () => void, skip?: string) {
  const line = innerHeight * 0.4
  let anchor: HTMLElement | null = null
  for (const el of document.querySelectorAll<HTMLElement>('[data-card], [data-row]')) {
    if (skip && el.dataset.category === skip) continue
    const box = el.getClientRects()[0]
    if (!box) continue
    if (box.top > line) break
    anchor = el
  }
  const before = anchor?.getBoundingClientRect().top
  change()
  if (!anchor || before == null) return
  const moved = anchor.getBoundingClientRect().top - before
  if (Math.abs(moved) >= 1) scrollBy({ top: moved, behavior: 'instant' })
}

/** The page element the hash names, if it is part of the timeline. */
export function hashTarget(hash = location.hash): HTMLElement | null {
  let id = hash.replace(/^#/, '')
  if (!id) return null
  try {
    id = decodeURIComponent(id)
  } catch {}
  const el = document.getElementById(id)
  return el && el.closest('[data-timeline]') ? el : null
}

/**
 * A row the reader was sent to shows even when its kind is switched off, and only that row: the CSS
 * does this for :target on a full load, and data-shown does it after a move inside the app, where
 * the browser does not set :target. The legend and the address stay as they were.
 */
function reveal(el: HTMLElement) {
  for (const row of document.querySelectorAll('[data-row][data-shown]'))
    if (row !== el) row.removeAttribute('data-shown')
  if (el.hasAttribute('data-row')) el.setAttribute('data-shown', '')
}

/** Where focus goes when a reader lands on a target: a card's title, a row's link, an era's heading. */
function landing(el: HTMLElement): HTMLElement | null {
  if (el.hasAttribute('data-card')) return el.querySelector('h3')
  if (el.hasAttribute('data-row')) return el.querySelector('[data-row-link]')
  if (el.hasAttribute('data-era')) return el.querySelector('h2')
  return el.querySelector('a')
}

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Takes the reader to a card, a row, an era or the era list. `smooth` only for a click, and never
 * with reduced motion. `hash` replaces the address's hash (an explicit jump); nothing here pushes a
 * history entry.
 */
export function go(el: HTMLElement, { smooth = false, hash = false } = {}) {
  reveal(el)
  el.scrollIntoView({ block: 'start', behavior: smooth && !reducedMotion() ? 'smooth' : 'instant' })
  if (hash && el.id) replaceAddress(location.pathname + location.search + '#' + el.id)
  landing(el)?.focus({ preventScroll: true })
}

// Back and Forward. On a history traversal the browser puts the reader back where they were, so
// the page must not jump to the hash then. A traversal inside the app fires popstate just before
// the page renders (listened to in the capture phase, so before the router's own listener whenever
// this module loaded); the Navigation API, where there is one, names it too; a full load says so in
// its navigation entry.
let poppedAt = -Infinity
if (typeof window !== 'undefined')
  addEventListener('popstate', () => (poppedAt = performance.now()), true)

/**
 * True when the page's inline script set this legend's checkboxes, which it does only on a full page
 * load. After a move inside the app the script does not run (React never runs a script it inserts),
 * so the legend reads the address itself.
 */
export function setByScript(legend: Element | null | undefined) {
  return legend != null && (window as { __tmLegend?: Element }).__tmLegend === legend
}

/** True when the reader arrived by Back or Forward (or a reload), so the browser restores the place. */
export function cameBack(fullLoad: boolean) {
  if (performance.now() - poppedAt < 2000) return true
  const nav = (window as { navigation?: { transition?: { navigationType?: string } | null } })
    .navigation
  if (nav?.transition?.navigationType === 'traverse') return true
  if (!fullLoad) return false
  const entry = performance.getEntriesByType?.('navigation')[0] as
    PerformanceNavigationTiming | undefined
  return entry?.type === 'back_forward' || entry?.type === 'reload'
}

/** Keeps Tab inside an open sheet. */
export function trapTab(e: KeyboardEvent | ReactKeyboardEvent, box: HTMLElement | null) {
  if (e.key !== 'Tab' || !box) return
  const stops = [
    ...box.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled])'),
  ].filter((el) => el.getClientRects().length > 0)
  if (!stops.length) return
  const first = stops[0]
  const last = stops[stops.length - 1]
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault()
    first.focus()
  }
}
