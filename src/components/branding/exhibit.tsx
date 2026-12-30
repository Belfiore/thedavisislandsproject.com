'use client'
// The /branding exhibit's moving parts: a provider that remembers which run of items a reader
// opened from, links that open the lightbox in place, the artwork with its typographic fallback, and
// the lightbox itself, which lives in the address as `/branding?item=<asset_id>`.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import { useSearchParams } from 'next/navigation'
import { ArrowUpRight, Check, Link2 } from 'lucide-react'
import { Lightbox, StagePlain, ZoomImage } from '@/components/viewer/lightbox'
import { fullResolution } from '@/components/viewer/full-resolution'
import { useLibraryPicture } from '@/components/viewer/library-picture'
import { Reveal } from '@/components/reveal'
import { hostOf, itemById, itemHref, items, type BrandItem } from '@/content/branding'

type Exhibit = {
  /** The run of ids the open item was chosen from, for ← and →. Null means the whole archive. */
  sequence: RefObject<string[] | null>
  /** Whether this page added the lightbox's history entry, so closing can step back over it. */
  pushed: RefObject<boolean>
}
const Context = createContext<Exhibit | null>(null)

export function ExhibitProvider({ children }: { children: ReactNode }) {
  const sequence = useRef<string[] | null>(null)
  const pushed = useRef(false)
  return <Context.Provider value={{ sequence, pushed }}>{children}</Context.Provider>
}
function useExhibit() {
  const value = useContext(Context)
  if (!value) throw new Error('Branding links need the ExhibitProvider')
  return value
}

const withItem = (id: string | null) => {
  const query = new URLSearchParams(window.location.search)
  if (id) query.set('item', id)
  else query.delete('item')
  const search = query.toString()
  return window.location.pathname + (search ? '?' + search : '')
}

/**
 * A link to an item's lightbox. A plain click opens it in place; a modified click opens a tab. It takes no
 * aria-label: it is named by what it holds, so a plate's words are in its name (WCAG 2.5.3).
 */
export function ItemLink({
  id,
  sequence,
  className,
  children,
}: {
  id: string
  sequence?: string[]
  className?: string
  children: ReactNode
}) {
  const exhibit = useExhibit()
  function open(e: MouseEvent<HTMLAnchorElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    exhibit.sequence.current = sequence ?? null
    exhibit.pushed.current = true
    window.history.pushState(null, '', withItem(id))
  }
  return (
    <a href={itemHref(id)} className={className} onClick={open} data-item={id}>
      {children}
    </a>
  )
}

/**
 * A typographic stand-in, used when a repository's preview cannot load. Its words are read as they stand: marked as
 * an image with a name of its own, it kept them out of the name of the link around it.
 */
function Plate({ item, note }: { item: BrandItem; note: string }) {
  return (
    <span className="brandPlate">
      <span className="brandPlateKind">{item.category_label}</span>
      <span className="brandPlateTitle">{item.short_title}</span>
      <span className="brandPlateDate">{item.date_label}</span>
      <span className="brandPlateNote">{note}</span>
    </span>
  )
}

/**
 * The artwork, loaded from its repository's own address. A link-only item, or a preview the
 * repository refuses, becomes a quiet typographic plate.
 */
export function Artwork({
  item,
  eager = false,
  onMissing,
}: {
  item: BrandItem
  eager?: boolean
  /** Told when the repository's preview cannot load. */
  onMissing?: () => void
}) {
  const picture = useLibraryPicture(item.image_url ?? '')
  const fail = () => picture.refuse()
  useEffect(() => {
    if (picture.failed) onMissing?.()
  }, [picture.failed, onMissing])
  if (item.display === 'link_only' || !item.image_url)
    return <Plate item={item} note={'Link only · ' + hostOf(item.source_url)} />
  if (picture.failed)
    return <Plate item={item} note="Preview unavailable · see the original record" />
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={picture.shown}
      src={picture.shown}
      alt={item.title}
      referrerPolicy="no-referrer"
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      // An eager image can fail before hydration, when no error handler is attached yet.
      ref={(node) => {
        if (node?.complete && node.naturalWidth === 0) fail()
      }}
      onError={fail}
    />
  )
}

function CopyLink({ id }: { id: string }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => setCopied(false), [id])
  return (
    <button
      type="button"
      className="viewerAction"
      onClick={async () => {
        const href = window.location.origin + itemHref(id)
        try {
          await navigator.clipboard.writeText(href)
          setCopied(true)
          setTimeout(() => setCopied(false), 2400)
        } catch {
          window.prompt('Copy this link', href)
        }
      }}
    >
      {copied ? <Check size={17} aria-hidden /> : <Link2 size={17} aria-hidden />}
      <span aria-live="polite">{copied ? 'Link copied' : 'Copy link'}</span>
    </button>
  )
}

/** The picture on the lightbox stage, whole and zoomable, or for a link-only item its source card. */
function Stage({ item }: { item: BrandItem }) {
  if (item.display === 'image' && item.image_url)
    return (
      <ZoomImage
        key={item.image_url}
        src={item.image_url}
        full={fullResolution(item.image_url)}
        alt={item.title}
        fallback={<Plate item={item} note="Preview unavailable · see the original record" />}
      />
    )
  return (
    <StagePlain>
      <div className="sourceCard">
        <span className="sourceCardKind">
          {item.category_label} · {item.date_label}
        </span>
        <span className="sourceCardTitle">{item.short_title}</span>
        <span className="sourceCardText">
          This item is shown by link only. Its rights are{' '}
          {item.rights_label.split(' · ')[0].toLowerCase()}, so the picture stays with{' '}
          {hostOf(item.source_url)}.
        </span>
        <a className="sourceCardLink" href={item.source_url} target="_blank" rel="noreferrer">
          Open at {hostOf(item.source_url)} <ArrowUpRight size={17} aria-hidden />
        </a>
      </div>
    </StagePlain>
  )
}

/** How a statement about a piece was made, in the words a visitor would use. */
const basisWords: Record<BrandItem['claims'][number]['evidence'], string> = {
  verified_primary_fact: 'Read on the piece itself',
  unverified_assertion: 'From another website',
  interpretation: 'Our reading',
}

/** The detail beside the picture. What it rests on opens on request. */
function Detail({ item }: { item: BrandItem }) {
  // Research's note sometimes only repeats the title above it.
  const notes = item.visual_notes?.replace(/\.$/, '') === item.short_title ? null : item.visual_notes
  return (
    <div className="viewerDetail">
      <p className="viewerKind">
        {item.category_label} · {item.date_label}
      </p>
      <h2 id="viewerTitle">{item.title}</h2>
      {item.copy && (
        <figure className="viewerCopy">
          <blockquote>{item.copy}</blockquote>
          <figcaption>
            {item.copy_source
              ? 'Printed words · ' + item.copy_source
              : 'Printed words'}
          </figcaption>
        </figure>
      )}
      {notes && (
        <section>
          <h3>What it shows</h3>
          <p>{notes}</p>
        </section>
      )}
      {item.type_notes && (
        <section>
          <h3>About the print</h3>
          <p>{item.type_notes}</p>
        </section>
      )}
      <dl className="viewerFacts">
        {item.creator && (
          <>
            <dt>Made by</dt>
            <dd>{item.creator}</dd>
          </>
        )}
        <dt>Held by</dt>
        <dd>{item.repository}</dd>
        <dt>Credit</dt>
        <dd>{item.credit_line}</dd>
        <dt>Rights</dt>
        <dd>
          <span className={'rightsPill ' + item.display}>{item.rights_label}</span>
        </dd>
      </dl>
      <div className="viewerActions">
        <a
          className="viewerAction primaryAction"
          href={item.source_url}
          target="_blank"
          rel="noreferrer"
        >
          View original record <ArrowUpRight size={17} aria-hidden />
        </a>
        <CopyLink id={item.id} />
      </div>
      <Reveal label="View sources" className="viewerSources">
        {item.claims.length > 0 && (
          <ul className="viewerClaims">
            {item.claims.map((c) => (
              <li key={c.id}>
                <span className={'evidencePill ' + c.evidence}>{basisWords[c.evidence]}</span>
                <p>{c.value}</p>
              </li>
            ))}
          </ul>
        )}
        {item.caution && <p>{item.caution}</p>}
        <p className="viewerId">Our record number: {item.id}</p>
      </Reveal>
    </div>
  )
}

/**
 * The museum lightbox, on the site's shared viewer. Esc zooms out, then closes; ← and → step
 * through the run it was opened from.
 */
export function Viewer() {
  const params = useSearchParams()
  const current = itemById(params.get('item'))
  const { sequence, pushed } = useExhibit()

  useEffect(() => {
    if (!current) pushed.current = false
  }, [current, pushed])

  const close = useCallback(() => {
    if (!new URLSearchParams(window.location.search).has('item')) return
    if (pushed.current) {
      pushed.current = false
      window.history.back()
    } else window.history.replaceState(null, '', withItem(null))
  }, [pushed])

  const runOf = useCallback(
    (id: string) => (sequence.current?.includes(id) ? sequence.current : items.map((i) => i.id)),
    [sequence],
  )
  const run = current ? runOf(current.id) : []
  const at = current ? run.indexOf(current.id) : -1
  // Read the open item from the address, not from this render: the hook updates in a transition,
  // so two quick key presses would otherwise both step from the same item.
  const step = useCallback(
    (delta: number) => {
      const id = new URLSearchParams(window.location.search).get('item')
      if (!id || !itemById(id)) return
      const list = runOf(id)
      const next = list[(list.indexOf(id) + delta + list.length) % list.length]
      window.history.replaceState(null, '', withItem(next))
    },
    [runOf],
  )

  return (
    <Lightbox
      open={!!current}
      labelledBy="viewerTitle"
      onClose={close}
      onStep={run.length > 1 ? step : undefined}
      className="brandViewer"
      count={
        current && (
          <>
            {at + 1} <span>of {run.length}</span>
          </>
        )
      }
      caption={
        current && (
          <p className="brandCaption">
            <span>{current.short_title}</span> · {current.credit_line}
          </p>
        )
      }
      aside={current && <Detail item={current} />}
    >
      {current && <Stage key={current.id} item={current} />}
    </Lightbox>
  )
}
