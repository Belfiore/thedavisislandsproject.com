'use client'
// The content modules a record drawer is built from. Each record chooses which it needs; each looks
// and behaves the same in every drawer.
import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowUpRight, BookOpen } from 'lucide-react'
import { Cite } from './citations'
import { useRecordView } from './drawer'

/** One paragraph of a record's own words, with the sources it rests on. */
export type Passage = {
  text: ReactNode
  cite?: readonly string[]
  /** "Unverified", "Recollection": shown after the text when the evidence is not verified. */
  qualifier?: string
  key?: string
}

/** A short word on the strength of a statement. Verified statements carry none. */
export function Qualifier({ children, tone }: { children?: ReactNode; tone?: string }) {
  if (!children) return null
  return <span className={'rdQualifier' + (tone ? ' ' + tone : '')}>{children}</span>
}

/** The record's opening paragraphs, directly under its photographs. */
export function Overview({ passages, more }: { passages: Passage[]; more?: Passage[] }) {
  const { full } = useRecordView()
  const shown = full ? [...passages, ...(more ?? [])] : passages
  if (!shown.length) return null
  return (
    <div className="rdOverview" data-overview>
      {shown.map((p, i) => (
        <p key={p.key ?? i} className={i === 0 ? 'lmIntro' : undefined}>
          {p.text}
          <Cite ids={p.cite} />
          {p.qualifier && (
            <>
              {' '}
              <Qualifier>{p.qualifier}</Qualifier>
            </>
          )}
        </p>
      ))}
    </div>
  )
}

/**
 * "View full record": opens the record full in the drawer. When the record is open full it gives
 * nothing; the bar's Back to map closes it. `rest` says what the full record adds.
 */
export function FullRecordButton({
  label = 'View full record',
  rest,
}: {
  label?: string
  rest?: string
}) {
  const { full, grow } = useRecordView()
  if (full) return null
  return (
    <div className="rdFullRow">
      <button
        type="button"
        className="rdFullButton"
        onClick={(e) => grow(e.currentTarget)}
        data-record-full
      >
        <BookOpen size={17} aria-hidden="true" />
        {label}
      </button>
      {rest && <span className="rdFullRest">{rest}</span>}
    </div>
  )
}

export function RecordSection({
  id,
  title,
  children,
  lead,
  className = '',
}: {
  id: string
  title: string
  children: ReactNode
  lead?: ReactNode
  className?: string
}) {
  return (
    <section className={'lmSection rdSection ' + className} aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      {lead && <p className="rdSectionLead">{lead}</p>}
      {children}
    </section>
  )
}

export type Fact = {
  label: string
  value: ReactNode
  cite?: readonly string[]
  qualifier?: string
  note?: ReactNode
}
/** Labelled facts, two columns where there is room. */
export function Facts({ facts, className = '' }: { facts: Fact[]; className?: string }) {
  const shown = facts.filter((f) => f.value !== null && f.value !== undefined && f.value !== '')
  if (!shown.length) return null
  return (
    <dl className={'rdFacts ' + className}>
      {shown.map((f) => (
        <div key={f.label}>
          <dt>{f.label}</dt>
          <dd>
            {f.value}
            <Cite ids={f.cite} />
            {f.qualifier && (
              <>
                {' '}
                <Qualifier>{f.qualifier}</Qualifier>
              </>
            )}
            {f.note && <small>{f.note}</small>}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export type Moment = {
  date: string
  text: ReactNode
  cite?: readonly string[]
  qualifier?: string
  /** Up to the map's year: drawn filled. */
  past?: boolean
  key?: string
}
/** Dated moments, oldest first, on a line. */
export function Timeline({ moments, label }: { moments: Moment[]; label?: string }) {
  if (!moments.length) return null
  return (
    <ol className="landmarkDates rdTimeline" aria-label={label}>
      {moments.map((m, i) => (
        <li key={m.key ?? m.date + i} data-current={m.past ? 'past' : undefined}>
          <time>{m.date}</time>
          <span>
            {m.text}
            <Cite ids={m.cite} />
            {m.qualifier && (
              <>
                {' '}
                <Qualifier>{m.qualifier}</Qualifier>
              </>
            )}
          </span>
        </li>
      ))}
    </ol>
  )
}

export type RelatedItem = {
  key: string
  title: string
  detail?: string
  /** A link to a page of the site, or a button that opens the record on the map. */
  href?: string
  onSelect?: () => void
  marker?: ReactNode
  data?: Record<`data-${string}`, string>
}
/** Stories, places and events connected to this record. */
export function Related({ items }: { items: RelatedItem[] }) {
  if (!items.length) return null
  return (
    <ul className="lmNearby rdRelated">
      {items.map((r) => {
        const body = (
          <>
            {r.marker}
            <span>
              <b>{r.title}</b>
              {r.detail && <small>{r.detail}</small>}
            </span>
            <ArrowUpRight size={16} aria-hidden="true" />
          </>
        )
        return (
          <li key={r.key}>
            {r.onSelect ? (
              <button type="button" onClick={r.onSelect} {...r.data}>
                {body}
              </button>
            ) : (
              <Link href={r.href ?? '#'} {...r.data}>
                {body}
              </Link>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/**
 * A section that is folded in the compact record and open in the full one: its heading is the
 * summary, so the record keeps one outline either way.
 */
export function Fold({
  id,
  title,
  count,
  children,
  className = '',
}: {
  id: string
  title: string
  /** A short word after the heading while folded: "12 records". */
  count?: string
  children: ReactNode
  className?: string
}) {
  const { full } = useRecordView()
  if (full)
    return (
      <RecordSection id={id} title={title} className={className}>
        {children}
      </RecordSection>
    )
  return (
    <details className={'lmDetails rdFold ' + className} aria-labelledby={id}>
      <summary>
        <h3 id={id}>{title}</h3>
        {count && <span className="rdFoldCount">{count}</span>}
      </summary>
      {children}
    </details>
  )
}

/** A folded section for detail a researcher wants and a reader can skip. */
export function Disclosure({
  summary,
  children,
  technical = false,
  className = '',
}: {
  summary: ReactNode
  children: ReactNode
  technical?: boolean
  className?: string
}) {
  return (
    <details className={'lmDetails ' + className} data-technical={technical || undefined}>
      <summary>{summary}</summary>
      {children}
    </details>
  )
}

/** The foot of a record: its research notes, then its sources, each folded. */
export function RecordFoot({ children }: { children: ReactNode }) {
  return <div className="lmDisclosures rdFoot">{children}</div>
}

/** Secondary actions at the end of a record: a memory, the place's own page. */
export function RecordLinks({ children }: { children: ReactNode }) {
  return <div className="lmRecords rdLinks">{children}</div>
}

/** A plain link styled as a secondary action, opening outside the site when it is external. */
export function ActionLink({ href, children }: { href: string; children: ReactNode }) {
  const external = /^https?:/.test(href)
  return external ? (
    <a className="secondary" href={href} target="_blank" rel="noreferrer">
      {children} <ArrowUpRight size={15} aria-hidden="true" />
    </a>
  ) : (
    <Link className="secondary" href={href}>
      {children} <ArrowUpRight size={15} aria-hidden="true" />
    </Link>
  )
}
