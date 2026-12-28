// What a page keeps out of the way until a reader asks for it, and how it says a number.
//
// Reveal is a plain <details>: it opens without scripts, by keyboard, and when the address names
// something inside it. ViewSources is a Reveal holding links to the records a section rests on, with
// any notes about them. BoldFacts is for the one or two numbers on a page worth stopping for, each
// written as a whole sentence.
import type { ReactNode } from 'react'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import './reveal.css'

export type SourceLink = {
  id: string
  title: string
  href?: string | null
  /** Who made it, who holds it and when, in one line. */
  detail?: string
}

export function Reveal({
  label,
  id,
  className = '',
  children,
}: {
  label: string
  id?: string
  className?: string
  children: ReactNode
}) {
  return (
    <details className={'reveal ' + className} id={id}>
      <summary>
        {label}
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <div className="revealBody">{children}</div>
    </details>
  )
}

export function ViewSources({
  items,
  id,
  className,
  children,
}: {
  items: SourceLink[]
  id?: string
  className?: string
  /** Notes about the sources, shown above the list. */
  children?: ReactNode
}) {
  const unique = items.filter((s, i) => items.findIndex((t) => t.id === s.id) === i)
  if (!unique.length && !children) return null
  // Library and court titles sometimes carry a dash.
  const title = (text: string) => text.replace(/\s*\u2014\s*/g, ', ')
  return (
    <Reveal label="View sources" id={id} className={'viewSources ' + (className ?? '')}>
      {children}
      {unique.length > 0 && (
        <ul className="sourceList">
          {unique.map((s) => (
            <li key={s.id} data-source-id={s.id}>
              {s.href ? (
                <a href={s.href} rel="noreferrer">
                  {title(s.title)} <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              ) : (
                <span>{title(s.title)}</span>
              )}
              {s.detail && <small>{s.detail}</small>}
            </li>
          ))}
        </ul>
      )}
    </Reveal>
  )
}

/** One or two sentences a reader should not miss. Mark the number in each with <strong>. */
export function BoldFacts({ facts }: { facts: ReactNode[] }) {
  return (
    <div className="boldFacts">
      {facts.map((fact, i) => (
        <p key={i}>{fact}</p>
      ))}
    </div>
  )
}
