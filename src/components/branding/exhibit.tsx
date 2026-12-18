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

/** A link to an item's lightbox. A plain click opens it in place; a modified click opens a tab. */
export function ItemLink({
  id,
  sequence,
  className,
  label,
  children,
}: {
  id: string
  sequence?: string[]
  className?: string
  label?: string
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
    <a href={itemHref(id)} className={className} onClick={open} aria-label={label} data-item={id}>
      {children}
    </a>
  )
}

/** A typographic stand-in, used when a repository's preview cannot load. */
function Plate({ item, note }: { item: BrandItem; note: string }) {
  return (
    <span className="brandPlate" role="img" aria-label={item.title}>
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
  const [failed, setFailed] = useState<string | null>(null)
  const fail = () => {
    setFailed(item.image_url)
    onMissing?.()
  }
  if (item.display === 'link_only' || !item.image_url)
    return <Plate item={item} note={'Link only · ' + hostOf(item.source_url)} />
  if (failed === item.image_url)
    return <Plate item={item} note="Preview unavailable · see the original record" />
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={item.image_url}
      src={item.image_url}
      alt={item.title}
      referrerPolicy="no-referrer"
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      // An eager image can fail before hydration, when no error handler is attached yet.
      ref={(node) => {
        if (node?.complete && node.naturalWidth === 0 && failed !== item.image_url) fail()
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

/** The scholarly detail beside the picture. */
function Detail({ item }: { item: BrandItem }) {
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
              ? 'Printed copy · ' + item.copy_source
              : 'Printed copy, as read on the original'}
          </figcaption>
        </figure>
      )}
      {item.visual_notes && (
        <section>
          <h3>On the piece</h3>
          <p>{item.visual_notes}</p>
        </section>
      )}
      {item.type_notes && (
        <section>
          <h3>Colour, type and print</h3>
          <p>{item.type_notes}</p>
        </section>
      )}
      {item.claims.length > 0 && (
        <section>
          <h3>On the record</h3>
          <ul className="viewerClaims">
            {item.claims.map((c) => (
              <li key={c.id}>
                <span className={'evidencePill ' + c.evidence}>{c.evidence_label}</span>
                <p>{c.value}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {item.caution && <p className="viewerCaution">{item.caution}</p>}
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
      <p className="viewerId">{item.id}</p>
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
