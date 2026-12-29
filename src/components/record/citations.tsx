'use client'
// Editorial citations for every record drawer: a small superscript number in the text, and a
// numbered list of sources folded at the foot of the record.
//
// - Selecting a number opens the list, scrolls its source into view, highlights it and moves focus
//   to it. "Back to the text" returns focus and the scroll position to the number that was used.
// - Each number is a real link to its note (`#<scope>-ref-<n>`), so it works without JavaScript
//   and can be opened in place by a screen reader.
// - A source is numbered once per record (see ./sources.ts), so the same source cited by three
//   statements is one note.
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { ArrowUp, ArrowUpRight } from 'lucide-react'
import {
  citeLabel,
  citeNumbers,
  citeText,
  numbering,
  runs,
  sourceByline,
  type RecordSource,
} from './sources'

type Scope = {
  prefix: string
  sources: RecordSource[]
  numbers: Map<string, number>
  open: boolean
  setOpen: (open: boolean) => void
  active?: number
  reveal: (n: number, from: HTMLElement) => void
  back: () => void
  canReturn: boolean
}
const CitationContext = createContext<Scope | null>(null)

const smooth = () =>
  typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 'smooth'
    : 'auto'

/** The record's sources, numbered, for the citations and the list inside it. */
export function CitationScope({
  prefix,
  sources,
  children,
}: {
  /** Unique on the page: the notes' ids start with it. */
  prefix: string
  /** In reading order, deduplicated (orderSources). */
  sources: RecordSource[]
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState<number>()
  const from = useRef<HTMLElement | null>(null)
  const [canReturn, setCanReturn] = useState(false)
  const numbers = useMemo(() => numbering(sources), [sources])
  const reveal = useCallback(
    (n: number, origin: HTMLElement) => {
      from.current = origin
      setCanReturn(true)
      setOpen(true)
      setActive(n)
      // The list opens on this render; its note is there on the next frame.
      requestAnimationFrame(() => {
        const note = document.getElementById(`${prefix}-ref-${n}`)
        if (!note) return
        note.scrollIntoView({ block: 'center', behavior: smooth() })
        note.focus({ preventScroll: true })
      })
    },
    [prefix],
  )
  const back = useCallback(() => {
    const origin = from.current
    setActive(undefined)
    setCanReturn(false)
    if (!origin?.isConnected) return
    origin.scrollIntoView({ block: 'center', behavior: smooth() })
    origin.focus({ preventScroll: true })
  }, [])
  const value = useMemo(
    () => ({ prefix, sources, numbers, open, setOpen, active, reveal, back, canReturn }),
    [prefix, sources, numbers, open, active, reveal, back, canReturn],
  )
  return <CitationContext.Provider value={value}>{children}</CitationContext.Provider>
}

export const useCitations = () => useContext(CitationContext)

/**
 * The note numbers for a statement, as superscript links. A run of three or more reads as a range
 * ("1–6") with one link to its first note; otherwise every number is its own link.
 */
export function Cite({ ids }: { ids?: readonly string[] | null }) {
  const scope = useContext(CitationContext)
  if (!scope || !ids?.length) return null
  const numbers = citeNumbers(ids, scope.numbers)
  if (!numbers.length) return null
  const open = (n: number) => (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    scope.reveal(n, e.currentTarget)
  }
  const link = (n: number, text: string, label: string, title?: string) => (
    <a
      key={text}
      href={`#${scope.prefix}-ref-${n}`}
      onClick={open(n)}
      aria-label={label}
      title={title}
      data-cite={n}
    >
      {text}
    </a>
  )
  // A range is one link, and both what it shows and what it is called are written from the same numbers, so the
  // name always holds the figures on screen: "15–17" is called "Sources 15–17".
  const range = (a: number, b: number) => numbers.filter((n) => n >= a && n <= b)
  const parts = runs(numbers).flatMap(([a, b]) =>
    b - a >= 2
      ? [link(a, citeText(range(a, b)), citeLabel(range(a, b)))]
      : (a === b ? [a] : [a, b]).map((n) =>
          link(n, String(n), `Source ${n}`, plainTitle(scope.sources[n - 1]?.title ?? '')),
        ),
  )
  return (
    <sup className="rdCite" data-cite-text={citeText(numbers)}>
      {parts.flatMap((p, i) =>
        i
          ? [
              <span key={'s' + i} aria-hidden="true">
                ,
              </span>,
              p,
            ]
          : [p],
      )}
    </sup>
  )
}

/** A source's title as printed, with a middle dot where the catalog joins two parts with a dash. */
const plainTitle = (title: string) => title.replace(/\s*\u2014\s*/g, ' · ')

/** One source in the numbered list. */
function Note({ s, n }: { s: RecordSource; n: number }) {
  const scope = useContext(CitationContext)!
  const byline = sourceByline(s)
  const title = plainTitle(s.title)
  const here = scope.active === n
  return (
    <li
      id={`${scope.prefix}-ref-${n}`}
      tabIndex={-1}
      className={here ? 'active' : undefined}
      data-source-id={s.id}
      value={n}
    >
      <span className="rdNoteNo" aria-hidden="true">
        {n}
      </span>
      <div className="rdNoteBody">
        <span className="rdNoteTitle">
          {s.url ? (
            <a href={s.url} target="_blank" rel="noreferrer">
              {title} <ArrowUpRight size={13} aria-hidden="true" />
              <span className="visuallyHidden"> (opens in a new tab)</span>
            </a>
          ) : (
            title
          )}
        </span>
        {byline && <small>{byline}</small>}
        {s.identifier && <small>{s.identifier}</small>}
        {s.note && <small className="rdNoteNote">{s.note}</small>}
        {s.rights && <small className="rdNoteRights">Rights: {s.rights}</small>}
        {here && scope.canReturn && (
          <button type="button" className="rdBack" onClick={scope.back}>
            <ArrowUp size={14} aria-hidden="true" /> Back to the text
          </button>
        )}
      </div>
    </li>
  )
}

/**
 * "View sources (8)", folded at the foot of the record. Opening a citation opens it. A record with
 * no source draws nothing. `unchecked`: parts of the record rest on a source research has not
 * checked, which is said here and nowhere on the reading surface.
 */
export function SourceNotes({
  children,
  title = 'View sources',
  unchecked = false,
}: {
  children?: ReactNode
  title?: string
  unchecked?: boolean
}) {
  const scope = useContext(CitationContext)
  if (!scope || !scope.sources.length) return null
  return (
    <details
      className="lmDetails lmSources rdSources"
      open={scope.open}
      onToggle={(e) => scope.setOpen(e.currentTarget.open)}
      data-sources={scope.sources.length}
    >
      <summary>
        {title} ({scope.sources.length})
      </summary>
      {children}
      {unchecked && <p>Parts of this account have not been checked against an original record.</p>}
      <ol className="rdNotes">
        {scope.sources.map((s, i) => (
          <Note key={s.id} s={s} n={i + 1} />
        ))}
      </ol>
    </details>
  )
}
