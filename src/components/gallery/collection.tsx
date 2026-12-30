'use client'
import { useRef, useState, useTransition } from 'react'
import dynamic from 'next/dynamic'
import { ArrowUpRight, Images, Maximize2 } from 'lucide-react'
import type { GalleryItem } from './types'
import { yearWord } from './year-word'
import { sourceSet } from '../viewer/source-set'
import { useLibraryPicture } from '../viewer/library-picture'
import './gallery.css'

// The site's photo viewer is fetched the first time a photograph is opened, so the sidebar does not wait for it.
const PhotoViewer = dynamic(() => import('./photo-viewer'))

/**
 * What a button that opens a photograph is called, before anything it shows: where the photograph stands in the set,
 * what it is of and when. The buttons take no aria-label. These words are in a span that is not shown, and whatever
 * the button does show follows them in its name: the words that stand in for a photograph that did not load, and the
 * count of the photographs that are not previewed. An aria-label would name the button without them, and words on a
 * control that are not in its name cannot be said to voice control (WCAG 2.5.3).
 */
const openWords = (item: GalleryItem, at: number, of: number) =>
  `Open photograph ${at + 1} of ${of}: ${item.title}, ${item.date}`

/** What stands in for the large photograph when it did not load. */
const unavailable = 'Photograph unavailable here'

/** The archive credit without its rights tag, for the short line under the previews. */
const shortCredit = (credit: string) =>
  credit.replace(/\s*\((?:NoC-US|CC [^)]+)\)\.?$/, '').replace(/\.$/, '')

/**
 * A place's photographs in the sidebar: one large photograph with its date, description and
 * credit, a row of previews, and a button to see them all. Any photograph opens the full-window
 * gallery at that photograph, and closing it returns the reader to the very control they used.
 * A place with no reviewed photograph draws nothing at all.
 */
export function PhotoCollection({
  title,
  items,
  featured = 0,
  note,
  previews = 3,
  large = false,
}: {
  /** The place the photographs belong to, named in the gallery. */
  title: string
  /** Every photograph, in the order the gallery moves through them (oldest first). */
  items: GalleryItem[]
  /** Which photograph leads. */
  featured?: number
  /** A line under the lead photograph, such as how its date relates to the map's year. */
  note?: string
  /** How many other photographs are previewed. */
  previews?: number
  /** Shown wide, as in a full-screen story: the lead photograph is fetched larger. */
  large?: boolean
}) {
  const [open, setOpen] = useState<number>()
  const [, startTransition] = useTransition()
  const opener = useRef<HTMLElement | null>(null)
  if (!items.length) return null
  const lead = items[Math.min(Math.max(featured, 0), items.length - 1)]
  const leadIndex = items.indexOf(lead)
  const others = items.filter((p) => p !== lead)
  const shown = others.slice(0, previews)
  const more = others.length - shown.length
  const credits = [...new Set(shown.map((p) => shortCredit(p.credit)))]

  function show(i: number, from: HTMLElement) {
    opener.current = from
    startTransition(() => setOpen(i))
  }
  function shut() {
    setOpen(undefined)
    // Back to the control that opened it, without scrolling the sidebar.
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }))
  }

  return (
    <section
      className="pcSet"
      aria-label={`Photographs of ${title}`}
      data-photo-count={items.length}
    >
      <figure className="pcLead" data-asset={lead.id}>
        <button
          className="pcLeadButton"
          onClick={(e) => show(leadIndex, e.currentTarget)}
          data-photo-open={lead.id}
        >
          <span className="srOnly">{openWords(lead, leadIndex, items.length)}</span>
          <Frame item={lead} large={large} />
          <span className="pcEnlarge" aria-hidden="true">
            <Maximize2 size={18} />
          </span>
        </button>
        <figcaption>
          <span className="pcDate">
            {lead.date}
            {lead.note && <span className="pcQualifier"> · {lead.note}</span>}
          </span>
          <span className="pcCaption">{lead.title}</span>
          {note && <span className="pcYearNote">{note}</span>}
          <span className="pcCredit">
            {lead.creator && !lead.credit.includes(lead.creator) ? `${lead.creator} · ` : ''}
            {lead.credit}
            {lead.rights && !lead.credit.includes(lead.rights) ? ` · ${lead.rights}` : ''}
            {lead.source && (
              <>
                {' '}
                <a href={lead.source} target="_blank" rel="noreferrer">
                  Archive record <ArrowUpRight size={12} aria-hidden="true" />
                </a>
              </>
            )}
          </span>
        </figcaption>
      </figure>
      {shown.length > 0 && (
        <>
          <ul className="pcPreviews" data-count={shown.length}>
            {shown.map((p, n) => {
              const i = items.indexOf(p)
              const last = n === shown.length - 1 && more > 0
              return (
                <li key={p.id} data-asset={p.id}>
                  <button onClick={(e) => show(i, e.currentTarget)} data-photo-open={p.id}>
                    <span className="srOnly">{openWords(p, i, items.length)}</span>
                    <Frame item={p} thumb />
                    {last && (
                      // Read, not hidden: the count is on the button, so it is in the button's name.
                      <span className="pcMore">
                        <span className="srOnly"> · </span>+{more}
                        <span className="srOnly"> more photographs</span>
                      </span>
                    )}
                  </button>
                  <span className="pcPreviewDate">{p.date}</span>
                </li>
              )
            })}
          </ul>
          <p className="pcPreviewCredit">Previews · {credits.join('; ')}</p>
        </>
      )}
      {items.length > 1 && (
        <button className="pcAll" onClick={(e) => show(leadIndex, e.currentTarget)} data-photo-all>
          <Images size={18} aria-hidden="true" />
          View all {items.length} photographs
        </button>
      )}
      {open !== undefined && (
        <PhotoViewer title={title} items={items} index={open} onIndex={setOpen} onClose={shut} />
      )}
    </section>
  )
}

/**
 * The picture in its own proportions, once they are known. If it cannot load, a quiet panel with
 * its year stands in, and the caption and record beside it stay.
 *
 * It is drawn only inside a button that says what the photograph is (openWords), so the picture is given no
 * description of its own, and the panel is read as it stands: it has no role and no name to put in place of its
 * words. A preview's panel shows the year of its date and nothing else, a decade as a decade (year-word.ts), so it
 * says first, unseen, what the large one shows.
 */
function Frame({ item, thumb = false, large = false }: { item: GalleryItem; thumb?: boolean; large?: boolean }) {
  const [ratio, setRatio] = useState<number>()
  const src = thumb ? (item.thumb ?? item.src) : item.src
  const picture = useLibraryPicture(src)
  if (picture.failed)
    return (
      <span className={'pcMissing' + (thumb ? ' thumb' : '')}>
        <span className="srOnly"> · {thumb && unavailable + ' · '}</span>
        {!thumb && <span>{unavailable}</span>}
        <small>
          {thumb
            ? (yearWord(item.date) ?? item.date)
            : 'The description and archive record are below'}
        </small>
      </span>
    )
  return (
    // Until its proportions are known, the frame holds a 3:2 space so the sidebar does not jump.
    <span
      className={
        thumb ? 'pcThumb' : 'pcFrame' + (ratio ? (ratio < 1 ? ' portrait' : '') : ' pending')
      }
    >
      <img
        key={picture.shown}
        src={picture.shown}
        srcSet={thumb || picture.retried ? undefined : sourceSet(item.thumb, item.src)}
        sizes={thumb ? undefined : large ? '(max-width: 740px) 100vw, 1040px' : '(max-width: 740px) 100vw, 460px'}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        ref={(node) => {
          if (!node?.complete) return
          if (node.naturalWidth === 0 && node.currentSrc) picture.refuse()
          else if (node.naturalWidth && !thumb && !ratio)
            setRatio(node.naturalWidth / node.naturalHeight)
        }}
        onLoad={(e) =>
          !thumb && setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)
        }
        onError={picture.refuse}
      />
    </span>
  )
}
