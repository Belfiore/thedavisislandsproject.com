'use client'
// The one drawer every record opens in: a landmark, a place, an event, a Village building, a house,
// a map footprint. What a record says comes from its own modules (./parts, ./media, ./citations);
// how the drawer behaves is decided here, once:
//
// - The bar: back to the list, the record's name once its heading scrolls away, previous and next
//   where the record has neighbours, share (copy link), expand or collapse, and close. On a phone
//   the back button gives way to the sheet's handle.
// - Two states. Compact, beside the map (or as a bottom sheet on a phone). Full, over the map, for
//   reading: "View full record" opens it, "Back to map" or Esc closes it. On /explore the full state
//   is in the address (`view=full`) and in the history, so the browser's Back closes it and a copied
//   link opens it. The map, the year and the selection are never touched: the canvas stays where
//   it is, under the record, and the compact drawer comes back at the place it was read to.
// - Esc collapses a full record, then closes it, unless a dialog is open or the reader is typing.
// - A new record starts at its top, and focus moves to its heading for screen readers.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Link2,
  Maximize2,
  Minimize2,
  X,
} from 'lucide-react'
import { ResizeHandle, usePanelWidth, useWide } from '@/components/landmarks/resize'
import { useScrolledPast } from '@/components/sheet-bar'
import './record.css'
import '@/components/landmarks/landmarks.css'

export type Where = 'explore' | 'home'
/** Compact beside the map, full over it, or on its way back from full. */
export type RecordView = 'side' | 'full' | 'shrinking'

type ViewControl = {
  full: boolean
  grow: (from?: HTMLElement | null) => void
  shrink: () => void
  where: Where
}
const ViewContext = createContext<ViewControl>({
  full: false,
  grow: () => {},
  shrink: () => {},
  where: 'explore',
})
/** Whether the record is open full, and the way to open or close it, for the modules inside. */
export const useRecordView = () => useContext(ViewContext)

const motion = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches
const fullInAddress = () => new URLSearchParams(location.search).get('view') === 'full'
/** The address with or without `view=full`. */
function addressWith(full: boolean) {
  const query = new URLSearchParams(location.search)
  if (full) query.set('view', 'full')
  else query.delete('view')
  const search = query.toString()
  return location.pathname + (search ? '?' + search : '') + location.hash
}
// The address this drawer pushed when it opened a record full, so collapsing can step back to the
// entry before it instead of adding another.
let pushed: string | undefined

/** Copies a link, with a fallback for browsers without the clipboard API. */
async function copy(text: string) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {}
  const field = document.createElement('textarea')
  field.value = text
  field.setAttribute('readonly', '')
  field.style.position = 'fixed'
  field.style.opacity = '0'
  document.body.appendChild(field)
  field.select()
  const ok = document.execCommand?.('copy') ?? false
  field.remove()
  return ok
}

/** The share control: a compact icon in the bar, with a visible and announced copied state. */
export function ShareButton({
  url,
  label = 'Copy link to this record',
}: {
  url?: () => string
  label?: string
}) {
  const [state, setState] = useState<'done' | 'failed'>()
  useEffect(() => {
    if (!state) return
    const t = setTimeout(() => setState(undefined), 2400)
    return () => clearTimeout(t)
  }, [state])
  return (
    <button
      type="button"
      className={'rdIcon rdShare' + (state ? ' ' + state : '')}
      onClick={async () => setState((await copy(url ? url() : location.href)) ? 'done' : 'failed')}
      aria-label={label}
      title={label}
      data-share
    >
      {state === 'done' ? (
        <Check size={18} aria-hidden="true" />
      ) : (
        <Link2 size={18} aria-hidden="true" />
      )}
      <span className="rdShareState" aria-live="polite">
        {state === 'done' ? 'Link copied' : state === 'failed' ? 'Copy failed' : ''}
      </span>
    </button>
  )
}

export type Neighbour = { label: string; go: () => void }

export function RecordDrawer({
  id,
  recordKey,
  where,
  kind,
  title,
  meta,
  status,
  notice,
  back,
  onClose,
  closeLabel,
  shareUrl,
  previous,
  next,
  neighbourLabel = 'record',
  expandable = true,
  className = '',
  data,
  children,
}: {
  /** Unique on the page: the heading's id starts with it. */
  id: string
  /** Changes with the record shown: a new record starts at its top. */
  recordKey: string
  where: Where
  /** What the record is, in a reader's words: "Historical event", "Village building". */
  kind?: string
  title: string
  /** When and where, joined with " · ". Empty parts are left out. */
  meta?: (ReactNode | false | null | undefined)[]
  /** A line under the date and place, such as standing or demolished. */
  status?: ReactNode
  /** How the record relates to the map's year. */
  notice?: ReactNode
  /** The back button's words, or none on a page with no list behind the record. */
  back?: string
  onClose: () => void
  closeLabel: string
  /** The link copied by Share. The page's own address when not given. */
  shareUrl?: () => string
  previous?: Neighbour
  next?: Neighbour
  /** "building", for "Previous building". */
  neighbourLabel?: string
  expandable?: boolean
  className?: string
  data?: Record<`data-${string}`, string | undefined>
  /** The record's modules. A function is given whether the record is open full. */
  children: ReactNode | ((full: boolean) => ReactNode)
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const sheet = useRef<HTMLElement>(null)
  const scrolled = useScrolledPast(heading, recordKey)
  const wide = useWide()
  const [expanded, setExpanded] = useState(false)
  const [view, setView] = useState<RecordView>(() =>
    where === 'explore' && expandable && typeof window !== 'undefined' && fullInAddress()
      ? 'full'
      : 'side',
  )
  const full = view === 'full'
  // The element that scrolls: the sidebar round the drawer on /explore, the sheet itself at home.
  const scroller = useCallback(
    () => (where === 'explore' ? sheet.current?.parentElement : sheet.current),
    [where],
  )
  const { width, shown, viewport, choose } = usePanelWidth(where, scroller, wide)
  const sideWidth = useRef(0)
  if (view === 'side' && shown) sideWidth.current = shown
  // Where the compact record was read to, and the control that opened the full one.
  const resume = useRef<{ top: number; page: number; from: HTMLElement | null }>({
    top: 0,
    page: 0,
    from: null,
  })
  const setFrom = useCallback(() => {
    const target = where === 'explore' ? scroller()?.closest<HTMLElement>('.atlas') : sheet.current
    target?.style.setProperty('--lm-from', (sideWidth.current || 420) + 'px')
  }, [where, scroller])

  const grow = useCallback(
    (from?: HTMLElement | null) => {
      if (!expandable) return
      resume.current = {
        top: scroller()?.scrollTop ?? 0,
        // Where the page itself scrolls, its place too.
        page: window.scrollY,
        from: from ?? (document.activeElement as HTMLElement | null),
      }
      setFrom()
      setView('full')
      // The full record opens at its top, with focus on its title: the control used is gone.
      requestAnimationFrame(() => {
        scroller()?.scrollTo(0, 0)
        if (sheet.current && sheet.current.getBoundingClientRect().top < 0)
          sheet.current.scrollIntoView({ block: 'start' })
        heading.current?.focus({ preventScroll: true })
      })
      if (where === 'explore' && !fullInAddress()) {
        pushed = addressWith(true)
        window.history.pushState(null, '', pushed)
      }
    },
    [expandable, scroller, setFrom, where],
  )
  // Back in the compact drawer at the place it was read to, with focus on the control used.
  const restore = useCallback(() => {
    requestAnimationFrame(() => {
      const el = scroller()
      if (el) el.scrollTop = resume.current.top
      if (window.scrollY !== resume.current.page) window.scrollTo(0, resume.current.page)
      const from = resume.current.from
      if (from?.isConnected) from.focus({ preventScroll: true })
      else
        sheet.current
          ?.querySelector<HTMLElement>('[data-record-full]')
          ?.focus({ preventScroll: true })
    })
  }, [scroller])
  const settle = useCallback(() => {
    setFrom()
    setView(wide && motion() ? 'shrinking' : 'side')
    restore()
  }, [setFrom, wide, restore])
  const shrink = useCallback(() => {
    if (where === 'explore' && fullInAddress()) {
      // Opened from here: step back, so the history holds no extra entry. Opened from a link: drop
      // `view=full` in place.
      if (pushed && pushed === location.pathname + location.search + location.hash) {
        pushed = undefined
        window.history.back()
      } else window.history.replaceState(null, '', addressWith(false))
    }
    settle()
  }, [where, settle])
  useEffect(() => {
    if (view !== 'shrinking') return
    const t = setTimeout(() => setView('side'), 260)
    return () => clearTimeout(t)
  }, [view])
  // The browser's Back and Forward open and close the full record.
  useEffect(() => {
    if (where !== 'explore' || !expandable) return
    const sync = () => {
      const want = fullInAddress()
      setView((v) => {
        if (want && v !== 'full') return 'full'
        if (!want && v === 'full') {
          restore()
          return 'side'
        }
        return v
      })
    }
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [where, expandable, restore])
  // A new record: its top, its heading focused, and the full state as its address says.
  useEffect(() => {
    scroller()?.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
    if (where === 'explore') setView(expandable && fullInAddress() ? 'full' : 'side')
    setExpanded(false)
  }, [recordKey, where, expandable, scroller])
  // Esc collapses a full record, then closes it. Captured, so the page's own Esc does not also run.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return
      if ((e.target as HTMLElement).closest?.('input:not([type=range]), select, textarea')) return
      e.preventDefault()
      if (full) shrink()
      else onClose()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [full, shrink, onClose])

  const parts = (meta ?? []).filter((p) => p !== false && p !== null && p !== undefined && p !== '')
  return (
    <ViewContext.Provider value={{ full, grow, shrink, where }}>
      <section
        ref={sheet}
        className={
          'lmDrawer recordDrawer ' +
          where +
          (expanded ? ' expanded' : '') +
          (view !== 'side' ? ' ' + view : '') +
          (className ? ' ' + className : '')
        }
        style={where === 'home' && width && view === 'side' ? { width } : undefined}
        data-view={view}
        data-record={recordKey}
        aria-labelledby={id + '-title'}
        role={where === 'home' ? 'dialog' : 'region'}
        aria-modal={where === 'home' ? false : undefined}
        {...data}
      >
        <div className={'lmBar rdBar' + (scrolled ? ' scrolled' : '')}>
          {full ? (
            <button type="button" className="lmBack rdToMap" onClick={shrink}>
              <ArrowLeft size={18} aria-hidden="true" />
              {where === 'explore' ? 'Back to map' : 'Back'}
            </button>
          ) : (
            back && (
              <button type="button" className="lmBack" onClick={onClose}>
                <ArrowLeft size={18} aria-hidden="true" />
                {back}
              </button>
            )
          )}
          {!full && (
            <button
              type="button"
              className="lmHandle"
              onClick={() => setExpanded(!expanded)}
              aria-expanded={expanded}
              // The handle shows one word, and its name holds that word (WCAG 2.5.3): "More" is in "Show more of
              // the record". Drawn up, it shows "Map", which "Show less of the record" left out, so the name
              // begins with it.
              aria-label={expanded ? 'Map: show less of the record' : 'Show more of the record'}
            >
              <span className="lmGrip" aria-hidden="true" />
              <span className="lmHandleText" aria-hidden="true">
                {expanded ? (
                  <>
                    Map <ChevronDown size={16} />
                  </>
                ) : (
                  <>
                    More <ChevronUp size={16} />
                  </>
                )}
              </span>
            </button>
          )}
          <p className="lmBarTitle" aria-hidden="true">
            {title}
          </p>
          <div className="rdTools">
            {(previous || next) && (
              <div
                className="rdStep"
                role="group"
                aria-label={`Previous and next ${neighbourLabel}`}
              >
                <button
                  type="button"
                  className="rdIcon"
                  disabled={!previous}
                  onClick={previous?.go}
                  aria-label={`Previous ${neighbourLabel}${previous ? ': ' + previous.label : ''}`}
                  title={previous ? 'Previous · ' + previous.label : undefined}
                >
                  <ChevronLeft size={19} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="rdIcon"
                  disabled={!next}
                  onClick={next?.go}
                  aria-label={`Next ${neighbourLabel}${next ? ': ' + next.label : ''}`}
                  title={next ? 'Next · ' + next.label : undefined}
                >
                  <ChevronRight size={19} aria-hidden="true" />
                </button>
              </div>
            )}
            <ShareButton url={shareUrl} />
            {expandable && (
              <button
                type="button"
                className="rdIcon lmFull"
                onClick={(e) => (full ? shrink() : grow(e.currentTarget))}
                aria-pressed={full}
                aria-label={
                  full
                    ? 'Collapse the record to the side panel'
                    : 'Expand the record to full screen'
                }
                title={full ? 'Collapse (Esc)' : 'Expand'}
              >
                {full ? (
                  <Minimize2 size={17} aria-hidden="true" />
                ) : (
                  <Maximize2 size={17} aria-hidden="true" />
                )}
              </button>
            )}
            <button
              type="button"
              className="lmClose rdIcon"
              onClick={onClose}
              aria-label={closeLabel}
              title="Close"
            >
              <X size={21} aria-hidden="true" />
            </button>
          </div>
        </div>

        <header className="lmHead rdHead">
          {kind && <p className="lmKind">{kind}</p>}
          <h2 id={id + '-title'} ref={heading} tabIndex={-1}>
            {title}
          </h2>
          {parts.length > 0 && (
            <p className="rdMeta">
              {parts.map((p, i) => (
                <span key={i}>{p}</span>
              ))}
            </p>
          )}
          {status}
          {notice}
        </header>

        <div className="lmBody rdBody">
          {typeof children === 'function' ? children(full) : children}
        </div>
      </section>
      {wide && view === 'side' && (
        <ResizeHandle
          where={where}
          sized={scroller}
          shown={shown}
          viewport={viewport}
          choose={choose}
        />
      )}
    </ViewContext.Provider>
  )
}
