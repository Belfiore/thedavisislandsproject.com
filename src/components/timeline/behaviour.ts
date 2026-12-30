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
  /** The slug of that card, which the list of parts marks. */
  card: string | null
  /** How many kinds of rows the legend has switched on. */
  kinds: number
}

const initial: Ui = { sheet: null, era: null, year: null, yearEra: null, card: null, kinds: 0 }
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
 * Runs `change` without moving what the reader is looking at. Before the change it notes the last
 * card, shown row or era heading whose top is above the reading line, 40 percent of the way down
 * the window. After it, that item is where it was. When the change hid it (the kind it belongs to
 * was switched off, or Reset), the first item after it that is still on the page takes its place,
 * so the reader goes on from where they were and nothing is passed over. The era headings take part
 * so that when the row that ends an era goes, the next era's heading takes its place rather than
 * that era's first card, which would push the heading, its years and its sentence above the window.
 * Above the first item nothing is held, so the page reads on from the top.
 */
export function keepPlace(change: () => void) {
  const line = innerHeight * 0.4
  // In the order of the page: an era's heading comes before its cards and rows.
  const items = [
    ...document.querySelectorAll<HTMLElement>('[data-card], [data-row], [data-era] h2'),
  ]
  let at = -1
  let before = 0
  for (const [i, el] of items.entries()) {
    const box = el.getClientRects()[0]
    if (!box) continue
    if (box.top > line) break
    at = i
    before = box.top
  }
  change()
  if (at < 0) return
  const shown = (el: HTMLElement) => el.getClientRects().length > 0
  let held = items[at]
  let want = before
  if (!shown(held)) {
    const next = items.slice(at + 1).find(shown)
    const previous = items.slice(0, at).reverse().find(shown)
    if (next) {
      held = next
      // Below anything sticky, as a jump to it would be.
      want = Math.max(before, parseFloat(getComputedStyle(next).scrollMarginTop) || 0)
    } else if (previous) held = previous
    else return
  }
  const moved = held.getBoundingClientRect().top - want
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
 * does this for :target until the scripts run, and data-shown does it from then on, since :target
 * does not follow an address the page replaces. The legend and the address stay as they were.
 * Given null (an address with no row in it), no row is held open.
 */
export function reveal(el: HTMLElement | null) {
  for (const row of document.querySelectorAll('[data-row][data-shown]'))
    if (row !== el) row.removeAttribute('data-shown')
  if (el?.hasAttribute('data-row')) el.setAttribute('data-shown', '')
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

/**
 * The parts of the Navigation API the page reads, which TypeScript's DOM types do not have yet. A
 * browser without the API does without what it tells.
 */
export type NavigationApi = EventTarget & { transition?: { navigationType?: string } | null }
/**
 * A navigate or currententrychange event: how the address changed (push, replace, traverse or
 * reload) and, for navigate, whether only its hash did.
 */
export type NavigationEvent = Event & { navigationType?: string | null; hashChange?: boolean }
export const navigationApi = () => (window as { navigation?: NavigationApi }).navigation

// Back and Forward. On a history traversal the browser puts the reader back where they were, so
// the page must not jump to the hash then. A traversal inside the app fires popstate just before
// the page renders (listened to in the capture phase, so before the router's own listener whenever
// this module loaded); the Navigation API, where there is one, names it too; a full load says so in
// its navigation entry. Chrome also fires popstate for a jump to a fragment (Skip to content, say),
// and a reader can follow a link to the timeline a moment after one, so the address it fired at is
// kept with the time: the page came back only if it mounts at that address.
let popped = { at: -Infinity, href: '' }
if (typeof window !== 'undefined')
  addEventListener(
    'popstate',
    () => (popped = { at: performance.now(), href: location.href }),
    true,
  )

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
  if (popped.href === location.href && performance.now() - popped.at < 2000) return true
  if (navigationApi()?.transition?.navigationType === 'traverse') return true
  if (!fullLoad) return false
  const entry = performance.getEntriesByType?.('navigation')[0] as
    PerformanceNavigationTiming | undefined
  return entry?.type === 'back_forward' || entry?.type === 'reload'
}

/**
 * Keeps Tab inside an open sheet. With focus on the sheet itself, or anywhere outside its controls,
 * Tab starts at its first control and Shift+Tab at its last.
 */
export function trapTab(e: KeyboardEvent | ReactKeyboardEvent, box: HTMLElement | null) {
  if (e.key !== 'Tab' || !box) return
  const stops = [
    ...box.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled])'),
  ].filter((el) => el.getClientRects().length > 0)
  if (!stops.length) return
  const first = stops[0]
  const last = stops[stops.length - 1]
  const at = stops.indexOf(document.activeElement as HTMLElement)
  let to: HTMLElement | null = null
  if (at < 0) to = e.shiftKey ? last : first
  else if (e.shiftKey && at === 0) to = last
  else if (!e.shiftKey && at === stops.length - 1) to = first
  if (!to) return
  e.preventDefault()
  to.focus()
}

/**
 * While a sheet is open on a phone or tablet, the rest of the page is inert, as the sheet's
 * aria-modal says: a tap beside its controls cannot send focus behind it, and assistive technology
 * reads only the sheet. The scrim stays live, so a tap on it still closes the sheet. Returns what
 * gives the page back, which is safe to call more than once; call it before focus goes back to the
 * page.
 */
export function inertBeside(sheet: HTMLElement) {
  const made: Element[] = []
  for (let el: Element = sheet; el.parentElement && el !== document.body; el = el.parentElement)
    for (const other of el.parentElement.children)
      if (
        other !== el &&
        !other.hasAttribute('inert') &&
        !other.classList.contains('tmScrim') &&
        !/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|LINK|META)$/.test(other.tagName)
      ) {
        other.setAttribute('inert', '')
        made.push(other)
      }
  return () => {
    for (const el of made.splice(0)) el.removeAttribute('inert')
  }
}

// The control that last had focus, kept for a moment after the browser drops it: a window that
// crosses 1100 px hides one set of controls and shows another, and the browser may take focus off a
// control it has just hidden before the page hears that the width changed.
let dropped: { el: Element; at: number } | null = null
if (typeof window !== 'undefined') {
  addEventListener(
    'focusout',
    (e) => {
      if (!e.relatedTarget && e.target instanceof Element)
        dropped = { el: e.target, at: performance.now() }
    },
    true,
  )
  addEventListener('focusin', () => (dropped = null), true)
}
/** The element with focus, or the one that lost it a moment ago without focus going anywhere. */
export function focusedNow(): Element | null {
  const el = document.activeElement
  if (el && el !== document.body && el !== document.documentElement) return el
  return dropped && performance.now() - dropped.at < 500 ? dropped.el : null
}
