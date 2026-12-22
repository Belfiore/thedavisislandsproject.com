'use client'
// The island timeline's controls, the only client components on the page besides the photo viewer
// and the Share and Save buttons. Each adds to server HTML that already works without scripts:
//
// - LegendDock wraps the server-rendered legend. On a wide window it is a panel at the top right of
//   the column that folds to a pill after the first scroll; on a phone or tablet it is a bottom sheet
//   opened from the phone bar. It keeps ?show= in the address, says what is shown in the live region,
//   holds the reading position when rows come and go, and lands deep links on their heading.
// - EraRail is the sticky list of eras on a wide window. An IntersectionObserver (not a scroll
//   listener) marks the current era, and the phone bar reads the same position.
// - PhoneBar is the sticky bar on a phone or tablet: the current year and era, which opens the list
//   of eras, and Show, which opens the legend.
//
// They import nothing from the server modules: the page passes the few strings they need.
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { ChevronDown, SlidersHorizontal } from 'lucide-react'
import {
  applyAddress,
  boxes,
  cameBack,
  go,
  hashTarget,
  keepPlace,
  setByScript,
  sync,
  trapTab,
  uiStore,
} from './behaviour'

export type EraLabel = { key: string; title: string; span: string; firstYear: number | null }

const useUi = () => useSyncExternalStore(uiStore.subscribe, uiStore.get, uiStore.server)
const wide = () => matchMedia('(min-width: 1100px)').matches

function pillText(kinds: number) {
  if (kinds === 0) return 'Show more kinds of events'
  return kinds === 1 ? 'Show · 1 more kind' : `Show · ${kinds} more kinds`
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

  useLayoutEffect(() => {
    const fullLoad = setByScript(dock.current?.querySelector('[data-legend]'))
    // A full load ran the inline script before the first paint; keep the address in step with any
    // box a reader changed before the scripts arrived. A move inside the app (Back included) built
    // fresh checkboxes, so read the address again before the browser restores the scroll position.
    if (fullLoad) sync(false)
    else {
      applyAddress()
      uiStore.set({ kinds: boxes().filter((b) => b.checked).length })
    }
    const target = hashTarget()
    if (target && !cameBack(fullLoad)) go(target)

    const onHash = () => {
      const el = hashTarget()
      if (el) go(el)
    }
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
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
      keepPlace(() => (box.checked = now), box.value)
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

  // The sheet: focus its first control when it opens; a wide window closes it.
  useEffect(() => {
    if (!sheet) return
    // The first control that shows in the sheet (the pill before it is hidden there).
    const controls = dock.current?.querySelectorAll<HTMLElement>('input, a[href], button') ?? []
    ;[...controls].find((el) => el.getClientRects().length > 0)?.focus()
    const media = matchMedia('(min-width: 1100px)')
    const onMedia = () => media.matches && uiStore.set({ sheet: null })
    media.addEventListener('change', onMedia)
    return () => media.removeEventListener('change', onMedia)
  }, [sheet])

  function closeSheet() {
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
        onKeyDown={(e) => {
          if (sheet) {
            if (e.key === 'Escape') (e.preventDefault(), closeSheet())
            else trapTab(e, dock.current)
          } else if (state === 'open' && e.key === 'Escape' && wide()) {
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

/** The sticky list of eras on a wide window. */
export function EraRail({ eras }: { eras: EraLabel[] }) {
  const ui = useUi()
  useReadingPosition()
  useEraJumps()
  return (
    <nav aria-label="Timeline eras" data-era-rail className="tmRail">
      <ol>
        {eras.map((e) => (
          <li key={e.key}>
            <a
              href={'#era-' + e.key}
              data-era-link={e.key}
              aria-current={ui.era === e.key ? 'true' : undefined}
            >
              <span className="tmRailTitle">{e.title}</span>
              <span className="tmRailSpan">{e.span}</span>
            </a>
          </li>
        ))}
      </ol>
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

  useEffect(() => {
    if (!open) return
    const sheet = sheetRef.current
    ;(
      sheet?.querySelector<HTMLElement>('a[aria-current="true"]') ?? sheet?.querySelector('a')
    )?.focus()
    const media = matchMedia('(min-width: 1100px)')
    const onMedia = () => media.matches && uiStore.set({ sheet: null })
    media.addEventListener('change', onMedia)
    return () => media.removeEventListener('change', onMedia)
  }, [open])

  function close(returnFocus = true) {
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
          <span>{(year ? year + ' · ' : '') + era.title}</span>
          <ChevronDown size={17} aria-hidden />
        </button>
        <span id="tm-era-button-hint" hidden>
          Jump to an era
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
          Show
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
            onKeyDown={(e) => {
              if (e.key === 'Escape') (e.preventDefault(), close())
              else trapTab(e, sheetRef.current)
            }}
          >
            <p className="tmSheetTitle" id="tm-era-sheet-title">
              Jump to an era
            </p>
            <ol className="tmSheetEras">
              {eras.map((e) => (
                <li key={e.key}>
                  <a
                    href={'#era-' + e.key}
                    aria-current={ui.era === e.key ? 'true' : undefined}
                    onClick={(ev) => {
                      if (ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey)
                        return
                      ev.preventDefault()
                      close(false)
                      const target = document.getElementById('era-' + e.key)
                      if (target) go(target, { smooth: true, hash: true })
                    }}
                  >
                    <span className="tmRailTitle">{e.title}</span>
                    <span className="tmRailSpan">{e.span}</span>
                  </a>
                </li>
              ))}
            </ol>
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
