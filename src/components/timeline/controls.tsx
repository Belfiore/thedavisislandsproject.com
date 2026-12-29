'use client'
// The island timeline's controls, the only client components on the page besides the photo viewer
// and the Share and Save buttons. Each adds to server HTML that already works without scripts:
//
// - LegendDock wraps the server-rendered legend. On a wide window it is a panel at the top right of
//   the column that folds to a pill after the first scroll; on a phone or tablet it is a bottom sheet
//   opened from the phone bar. It keeps ?show= in the address, says what is shown in the live region,
//   holds the reading position when rows come and go, and lands deep links on their heading.
// - EraRail is the page's one menu: the six parts, and inside the part being read its events. It is
//   sticky at the left of a wide window. An IntersectionObserver (not a scroll listener) marks the
//   current part and event, and the phone bar reads the same position.
// - PhoneBar is the sticky bar on a phone or tablet: the current part and year, which opens the same
//   list as a sheet, and More events, which opens the legend.
//
// While a sheet is open the rest of the page is inert. A window that crosses 1100 px keeps focus on a
// control the reader can see. They import nothing from the server modules: the page passes the few
// strings they need.
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react'
import { flushSync } from 'react-dom'
import { ChevronDown, SlidersHorizontal } from 'lucide-react'
import {
  applyAddress,
  boxes,
  cameBack,
  focusedNow,
  go,
  hashTarget,
  inertBeside,
  keepPlace,
  navigationApi,
  reveal,
  setByScript,
  sync,
  trapTab,
  uiStore,
  type NavigationEvent,
} from './behaviour'

export type EraLabel = {
  key: string
  title: string
  span: string
  firstYear: number | null
  /** The part's main events, in order. */
  events: { slug: string; year: string; short: string }[]
}

const useUi = () => useSyncExternalStore(uiStore.subscribe, uiStore.get, uiStore.server)
/** The wide layout. timeline.css uses the same query, and its exact complement below it. */
const WIDE = '(min-width: 1100px)'
const wide = () => matchMedia(WIDE).matches
const counted = () => boxes().filter((b) => b.checked).length
/** The first control in `box` that a reader can see. */
const firstShown = (box: Element | null) =>
  [...(box?.querySelectorAll<HTMLElement>('input, a[href], button') ?? [])].find(
    (c) => c.getClientRects().length > 0,
  )

function pillText(kinds: number) {
  if (kinds === 0) return 'Show more events'
  return kinds === 1 ? 'More events · 1 kind on' : `More events · ${kinds} kinds on`
}

/** The legend's panel, pill and sheet around the server-rendered fieldset. */
export function LegendDock({ children }: { children: ReactNode }) {
  const dock = useRef<HTMLDivElement>(null)
  const pill = useRef<HTMLButtonElement>(null)
  const ui = useUi()
  // Wide windows: 'top' is the open panel before the reader scrolls, 'pill' the folded control,
  // 'open' the panel opened again from the pill.
  const [state, setState] = useState<'top' | 'pill' | 'open'>('top')
  const sheet = ui.sheet === 'legend'
  // Gives the page back from an open sheet (see inertBeside).
  const release = useRef(() => {})

  useLayoutEffect(() => {
    const el = dock.current
    // From here the scripts run the page: data-shown holds a deep-linked row open, not :target (see
    // reveal), and the phone bar's stand-in script in timeline.tsx stands down.
    el?.closest('[data-timeline]')?.setAttribute('data-js', '')
    const fullLoad = setByScript(el?.querySelector('[data-legend]'))
    // A full load ran the inline script before the first paint; keep the address in step with any
    // box a reader changed before the scripts arrived. A move inside the app (Back included) built
    // fresh checkboxes, so read the address again before the browser restores the scroll position.
    if (fullLoad) sync(false)
    else {
      applyAddress()
      uiStore.set({ kinds: counted() })
    }
    // A sheet the reader opened with Show before the scripts arrived (timeline.tsx standIn). What
    // the stand-in made inert behind it (marked data-tm-inert) is given back first: inertBeside
    // passes over what is inert already, so it would never give that back. On a phone or tablet the
    // sheet stays open, and the sheet effect below makes the page behind it inert again. A window
    // that has grown wide since then shows the legend as its panel, so there the sheet closes and
    // everything the stand-in set comes off; the wide page would otherwise stay inert, with no way
    // out in sight.
    for (const behind of document.querySelectorAll('[data-tm-inert]')) {
      behind.removeAttribute('inert')
      behind.removeAttribute('data-tm-inert')
    }
    if (el?.hasAttribute('data-sheet')) {
      if (!wide()) uiStore.set({ sheet: 'legend' })
      else {
        for (const name of ['data-sheet', 'role', 'aria-modal', 'aria-labelledby'])
          el.removeAttribute(name)
        document.querySelector('[data-show-button]')?.setAttribute('aria-expanded', 'false')
      }
    }
    // A reader who tapped the bar's button before the scripts arrived is in the list of parts the
    // stand-in showed in the page. The sheet takes its place.
    const early = document.querySelector('[data-early]')
    if (early) {
      if (!wide() && early.contains(document.activeElement)) uiStore.set({ sheet: 'eras' })
      early.removeAttribute('data-early')
    }
    const target = hashTarget()
    if (target && !cameBack(fullLoad)) go(target)
    else reveal(target)

    // How the hash last changed, from the Navigation API where there is one: "traverse" for Back or
    // Forward. Only a navigation that changes the hash is noted, since on Back or Forward the router
    // replaces the entry between popstate and hashchange. onHash reads it once: the header search
    // fires a hashchange of its own when the hash is already the card's.
    let hashNav: string | null = null
    const onNavigate = (e: Event) => {
      const n = e as NavigationEvent
      if (n.hashChange) hashNav = n.navigationType ?? null
    }
    const onHash = () => {
      const how = hashNav
      hashNav = null
      // FragmentHistory, in the root layout, has the router stamp the entry a new hash makes, so
      // Back to it from another page shows this page again.
      const to = hashTarget()
      // On Back or Forward the browser has put the reader back where they were.
      if (to && how !== 'traverse') go(to)
      else reveal(to)
    }
    // Back and Forward between two addresses of this page (the hash a header search result adds,
    // say) keep the same checkboxes, so read the address again. The browser restores the place.
    const path = location.pathname
    const onPop = () => {
      if (location.pathname !== path) return
      applyAddress()
      uiStore.set({ kinds: counted() })
      reveal(hashTarget())
    }
    // Timeline in the header or the phone menu, chosen on this page: the router pushes the address
    // without remounting the page or firing popstate, so the legend reads it as Back does, once the
    // router has finished the commit it pushes from. A push to another page can come before this
    // effect is cleaned up; onPop passes over it. Without the Navigation API the legend keeps what
    // it showed.
    const onEntry = (e: Event) => {
      if ((e as NavigationEvent).navigationType === 'push') queueMicrotask(onPop)
    }
    const nav = navigationApi()
    addEventListener('hashchange', onHash)
    addEventListener('popstate', onPop)
    nav?.addEventListener('navigate', onNavigate)
    nav?.addEventListener('currententrychange', onEntry)
    return () => {
      removeEventListener('hashchange', onHash)
      removeEventListener('popstate', onPop)
      nav?.removeEventListener('navigate', onNavigate)
      nav?.removeEventListener('currententrychange', onEntry)
      // The next timeline this reader opens starts with its sheets closed.
      release.current()
      uiStore.set({ sheet: null })
    }
  }, [])

  // The checkboxes and Reset.
  useEffect(() => {
    const el = dock.current
    if (!el) return
    const onChange = (e: Event) => {
      const box = e.target
      if (!(box instanceof HTMLInputElement) || box.name !== 'show') return
      // The browser has already switched the box. Measure the page as it was, then as it is now.
      const now = box.checked
      box.checked = !now
      keepPlace(() => (box.checked = now))
      sync(true)
    }
    const onClick = (e: MouseEvent) => {
      const reset = (e.target as Element | null)?.closest?.('a[data-reset]')
      if (!reset || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      keepPlace(() => {
        for (const box of boxes()) box.checked = false
      })
      sync(true)
    }
    el.addEventListener('change', onChange)
    el.addEventListener('click', onClick)
    return () => {
      el.removeEventListener('change', onChange)
      el.removeEventListener('click', onClick)
    }
  }, [])

  // Wide windows: fold the panel to the pill after the first scroll, unless focus is inside it. The
  // panel rides up with the page until it reaches its sticky place at the top of the window; it folds
  // only then, so a reader can scroll all of it into view first.
  useEffect(() => {
    const fold = () => {
      const el = dock.current
      if (!el || scrollY < 120 || el.contains(document.activeElement)) return false
      if (wide() && el.getBoundingClientRect().top > parseFloat(getComputedStyle(el).top) + 1)
        return false
      setState((s) => (s === 'top' ? 'pill' : s))
      return true
    }
    if (fold()) return
    const onScroll = () => {
      if (fold()) removeEventListener('scroll', onScroll)
    }
    addEventListener('scroll', onScroll, { passive: true })
    return () => removeEventListener('scroll', onScroll)
  }, [])

  // The sheet: focus its first control when it opens (unless focus is in it already), make the rest
  // of the page inert, and hear Escape and Tab wherever focus is.
  useEffect(() => {
    const el = dock.current
    if (!sheet || !el) return
    // The first control that shows in the sheet (the pill before it is hidden there).
    if (!el.contains(document.activeElement)) firstShown(el)?.focus()
    release.current = inertBeside(el)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') (e.preventDefault(), closeSheet())
      else trapTab(e, el)
    }
    document.addEventListener('keydown', onKey)
    return () => {
      release.current()
      document.removeEventListener('keydown', onKey)
    }
  }, [sheet])

  // Crossing 1100 px: the legend is a sheet below it and a panel above it. An open sheet becomes the
  // open panel, with focus where it was; focus on the sheet itself (a tap on its words), which the
  // panel cannot take, goes to the panel's first control. Focus in the panel, which a narrower
  // window hides until Show opens it, goes to Show; focus on Show, which a wider window hides, goes
  // to the pill or the panel.
  useEffect(() => {
    const media = matchMedia(WIDE)
    const onMedia = () => {
      const el = dock.current
      if (!el) return
      const had = focusedNow()
      if (media.matches) {
        if (uiStore.get().sheet === 'legend') {
          release.current()
          flushSync(() => {
            uiStore.set({ sheet: null })
            setState('open')
          })
          if (had instanceof HTMLElement && el.contains(had)) {
            had.focus({ preventScroll: true })
            if (had === el || document.activeElement !== had)
              firstShown(el.querySelector('.tmLegendBox'))?.focus({ preventScroll: true })
          }
        } else if (had?.matches('[data-show-button]')) {
          const to = el.dataset.state === 'pill' ? pill.current : el.querySelector('input')
          to?.focus({ preventScroll: true })
        }
      } else if (had && el.contains(had) && uiStore.get().sheet !== 'legend')
        document.querySelector<HTMLElement>('[data-show-button]')?.focus({ preventScroll: true })
    }
    media.addEventListener('change', onMedia)
    return () => media.removeEventListener('change', onMedia)
  }, [])

  function closeSheet() {
    // The page first, so that Show can take focus again.
    release.current()
    uiStore.set({ sheet: null })
    document.querySelector<HTMLElement>('[data-show-button]')?.focus()
  }
  function done() {
    if (sheet) return closeSheet()
    setState('pill')
    pill.current?.focus()
  }

  return (
    <>
      <div
        ref={dock}
        className="tmDock"
        data-state={state}
        data-sheet={sheet ? 'open' : undefined}
        role={sheet ? 'dialog' : undefined}
        aria-modal={sheet ? true : undefined}
        aria-labelledby={sheet ? 'tm-legend-title' : undefined}
        // A tap on the sheet's text keeps focus in the sheet.
        tabIndex={sheet ? -1 : undefined}
        onKeyDown={(e) => {
          // The open sheet hears its keys on the document (the effect above).
          if (!sheet && state === 'open' && e.key === 'Escape' && wide()) {
            e.preventDefault()
            done()
          }
        }}
      >
        <button
          ref={pill}
          type="button"
          className="tmPill"
          aria-expanded={state === 'open'}
          aria-controls="tm-legend-box"
          onClick={() => setState((s) => (s === 'open' ? 'pill' : 'open'))}
        >
          <SlidersHorizontal size={16} aria-hidden />
          {pillText(ui.kinds)}
        </button>
        <div className="tmLegendBox" id="tm-legend-box">
          {children}
          <button type="button" className="tmDone" onClick={done}>
            Done
          </button>
        </div>
        {/* What the legend now shows, said after each change (behaviour.ts sync). It lives in the
            dock, outside the box a folded panel hides, so it is heard wherever a box can be ticked:
            in the panel, and in the sheet while the page behind it is inert. */}
        <p role="status" aria-live="polite" data-timeline-status className="visuallyHidden" />
      </div>
      {sheet && <div className="tmScrim" aria-hidden onClick={closeSheet} />}
    </>
  )
}

/**
 * The reading position: the era whose section top has passed a line a third of the way down the
 * window, and the start year of the last card to pass it. An IntersectionObserver with that band as
 * its root runs the measure whenever a section or card crosses it, never on every scroll.
 */
function useReadingPosition() {
  useEffect(() => {
    const sections = [...document.querySelectorAll<HTMLElement>('[data-era]')]
    const cards = [...document.querySelectorAll<HTMLElement>('[data-card]')]
    const measure = () => {
      const line = innerHeight * 0.35
      let era: string | null = null
      for (const s of sections)
        if (s.getBoundingClientRect().top <= line) era = s.dataset.era ?? null
      let card: HTMLElement | null = null
      for (const c of cards) {
        if (c.getBoundingClientRect().top > line) break
        card = c
      }
      uiStore.set({
        era,
        year: card?.dataset.year ?? null,
        yearEra: card?.closest<HTMLElement>('[data-era]')?.dataset.era ?? null,
        card: card?.dataset.card ?? null,
      })
    }
    const io = new IntersectionObserver(measure, { rootMargin: '0px 0px -65% 0px' })
    for (const el of [...sections, ...cards]) io.observe(el)
    return () => io.disconnect()
  }, [])
}

/** Clicks on the page's own era links (the skip link, the era list, the rail): jump, never push. */
function useEraJumps() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
        return
      const link = (e.target as Element | null)?.closest?.('a[href^="#"]')
      if (!link || !link.closest('[data-timeline]')) return
      const target = hashTarget(link.getAttribute('href') ?? '')
      if (!target) return
      e.preventDefault()
      go(target, { smooth: true, hash: target.id !== 'eras' })
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])
}

/**
 * The six parts and, inside the part being read, its events: the same list on the rail and in the
 * phone's sheet. The first part is open until the reader reaches one.
 */
function Parts({
  eras,
  events,
  onPick,
}: {
  eras: EraLabel[]
  /** The class of the events' list. */
  events: string
  onPick?: (e: ReactMouseEvent, id: string) => void
}) {
  const ui = useUi()
  const open = ui.era ?? eras[0].key
  return (
    <ol>
      {eras.map((e, i) => (
        <li key={e.key} data-open={open === e.key ? '' : undefined}>
          <a
            href={'#era-' + e.key}
            className="tmPartLink"
            data-era-link={e.key}
            aria-current={ui.era === e.key ? 'true' : undefined}
            onClick={(ev) => onPick?.(ev, 'era-' + e.key)}
          >
            <span className="tmRailTitle">
              {i + 1}. {e.title}
            </span>{' '}
            <span className="tmRailSpan">{e.span}</span>
          </a>
          <ol className={events}>
            {e.events.map((m) => (
              <li key={m.slug}>
                <a
                  href={'#' + m.slug}
                  data-event-link={m.slug}
                  aria-current={ui.card === m.slug && ui.era === e.key ? 'location' : undefined}
                  onClick={(ev) => onPick?.(ev, m.slug)}
                >
                  <span className="tmRailYear">{m.year}</span> <span>{m.short}</span>
                </a>
              </li>
            ))}
          </ol>
        </li>
      ))}
    </ol>
  )
}

/** The page's menu: sticky at the left of a wide window. */
export function EraRail({ eras }: { eras: EraLabel[] }) {
  const ui = useUi()
  const rail = useRef<HTMLElement>(null)
  useReadingPosition()
  useEraJumps()
  // A window too short for the whole list scrolls it, never the page, to keep the current event in view.
  useEffect(() => {
    const box = rail.current
    const at =
      box?.querySelector('a[aria-current="location"]') ??
      box?.querySelector('a[aria-current="true"]')
    if (!box || !at || box.scrollHeight <= box.clientHeight) return
    const outer = box.getBoundingClientRect()
    const inner = at.getBoundingClientRect()
    if (inner.top < outer.top + 24) box.scrollTop -= outer.top + 24 - inner.top
    else if (inner.bottom > outer.bottom - 24) box.scrollTop += inner.bottom - outer.bottom + 24
  }, [ui.era, ui.card])
  return (
    <nav aria-label="Parts of the timeline" id="eras" data-era-rail className="tmRail" ref={rail}>
      <Parts eras={eras} events="tmRailEvents" />
    </nav>
  )
}

/** The sticky bar on a phone or tablet, and its list of eras. */
export function PhoneBar({ eras }: { eras: EraLabel[] }) {
  const ui = useUi()
  const eraButton = useRef<HTMLButtonElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const era = eras.find((e) => e.key === ui.era) ?? eras[0]
  const year = ui.year && ui.yearEra === era.key ? ui.year : era.firstYear
  const open = ui.sheet === 'eras'
  const release = useRef(() => {})

  // The sheet: focus the current era when it opens, make the rest of the page inert, and hear Escape
  // and Tab wherever focus is.
  useEffect(() => {
    const sheet = sheetRef.current
    if (!open || !sheet) return
    ;(
      sheet.querySelector<HTMLElement>('a[aria-current="location"]') ??
      sheet.querySelector<HTMLElement>('a[aria-current="true"]') ??
      sheet.querySelector('a')
    )?.focus()
    release.current = inertBeside(sheet)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') (e.preventDefault(), close())
      else trapTab(e, sheet)
    }
    document.addEventListener('keydown', onKey)
    return () => {
      release.current()
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  // Crossing 1100 px: the era rail shows above it, the phone bar below it. Focus in the era sheet or
  // on the era button goes to the rail's current era; focus in the rail goes to the era button.
  useEffect(() => {
    const media = matchMedia(WIDE)
    const onMedia = () => {
      const had = focusedNow()
      if (media.matches) {
        const fromBar = !!had && (had === eraButton.current || !!sheetRef.current?.contains(had))
        if (uiStore.get().sheet === 'eras') {
          release.current()
          flushSync(() => uiStore.set({ sheet: null }))
        }
        if (fromBar)
          (
            document.querySelector<HTMLElement>('[data-era-rail] a[aria-current="true"]') ??
            document.querySelector<HTMLElement>('[data-era-rail] a')
          )?.focus({ preventScroll: true })
      } else if (had?.closest('[data-era-rail]')) eraButton.current?.focus({ preventScroll: true })
    }
    media.addEventListener('change', onMedia)
    return () => media.removeEventListener('change', onMedia)
  }, [])

  // The next timeline this reader opens starts with its sheets closed.
  useEffect(
    () => () => {
      release.current()
      uiStore.set({ sheet: null })
    },
    [],
  )

  function close(returnFocus = true) {
    // The page first, so that the era button (or the heading a jump lands on) can take focus.
    release.current()
    uiStore.set({ sheet: null })
    if (returnFocus) eraButton.current?.focus()
  }

  return (
    <>
      <div className="tmPhoneBar" data-phone-bar>
        {/* The button's name is what it shows; its description says what it does. */}
        <button
          ref={eraButton}
          type="button"
          className="tmBarEra"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-describedby="tm-era-button-hint"
          onClick={() => uiStore.set({ sheet: open ? null : 'eras' })}
        >
          <span>
            {`Part ${eras.indexOf(era) + 1}: ${era.title} `}
            {year && <small>{year}</small>}
          </span>
          <ChevronDown size={17} aria-hidden />
        </button>
        <span id="tm-era-button-hint" hidden>
          Go to a part or an event
        </span>
        <button
          type="button"
          className="tmBarShow"
          data-show-button
          aria-haspopup="dialog"
          aria-expanded={ui.sheet === 'legend'}
          onClick={() => uiStore.set({ sheet: ui.sheet === 'legend' ? null : 'legend' })}
        >
          <SlidersHorizontal size={16} aria-hidden />
          More events
        </button>
      </div>
      {/* Outside the bar: its blurred background would hold a fixed sheet inside it. */}
      {open && (
        <>
          <div
            ref={sheetRef}
            className="tmSheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tm-era-sheet-title"
            // A tap on the sheet's title keeps focus in the sheet.
            tabIndex={-1}
          >
            <p className="tmSheetTitle" id="tm-era-sheet-title">
              Go to a part or an event
            </p>
            <div className="tmSheetEras">
              <Parts
                eras={eras}
                events="tmRailEvents"
                onPick={(ev, id) => {
                  if (ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey)
                    return
                  ev.preventDefault()
                  close(false)
                  const target = document.getElementById(id)
                  if (target) go(target, { smooth: true, hash: true })
                }}
              />
            </div>
            <button type="button" className="tmDone" onClick={() => close()}>
              Done
            </button>
          </div>
          <div className="tmScrim" aria-hidden onClick={() => close()} />
        </>
      )}
    </>
  )
}
