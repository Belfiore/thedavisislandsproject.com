// Server only. One main event on the island timeline, always in the same order: the date as the
// record gives it, with the event's place in its part ("Event 2 of 8"), the title, the text, then the
// pictures, films and charts, the links, and View sources, closed. How well a thing is known, and any
// dispute, is said inside View sources.
//
// Every date is printed exactly as the data writes it (when.text), never worked out again here.
// No link on the page prefetches: a reader scrolling past the events would otherwise fetch every
// story page, with its photographs, before choosing one.
import { standing } from '@/content/standing'
import type { CSSProperties } from 'react'
import Link from 'next/link'
import { Archive, ArrowRight, ArrowUpRight, BookOpen, MapPin } from 'lucide-react'
import { Save } from '@/components/bookmark'
import { Share } from '@/components/share'
import { fullResolution } from '@/components/viewer/full-resolution'
import {
  claimById,
  conflictById,
  sourceName,
  storyLink,
  videoById,
  type MediaItem,
  type Milestone,
  type MilestonePhoto,
  type TimelineClaim,
  type When,
} from '@/content/timeline'
import { Chart } from './figures'
import { VideoPoster } from './video'

/** The machine-readable date: the start at its precision, or only the month when the day is disputed. */
export const machineDate = (w: Pick<When, 'start' | 'either'>) =>
  w.either ? w.start.slice(0, 7) : w.start

/**
 * A link's name: the words it shows, then the card's (or the story's) title, so a list of the page's
 * links tells the "On the map" links apart. Written whole, as Share and Save write theirs.
 */
const named = (text: string, title: string) => `${text}: ${title}`

/**
 * Every photograph an event shows, in order: its own, then the stills on its videos. photoKey names
 * the one at a place in that list for the photo viewer.
 */
export const photosOf = (m: Milestone): MilestonePhoto[] => [
  ...m.media.flatMap((item) => (item.type === 'photo' ? [item] : [])),
  ...m.media.flatMap((item) => (item.type === 'video' && item.still ? [item.still] : [])),
]
export const photoKey = (slug: string, i: number) => (i ? `${slug}:${i + 1}` : slug)

export function Card({ m, place, of }: { m: Milestone; place: number; of: number }) {
  const story = storyLink(m)
  return (
    <article
      id={m.slug}
      data-card={m.slug}
      data-year={m.when.start.slice(0, 4)}
      className="tmCard"
      aria-labelledby={m.slug + '-title'}
    >
      <p className="tmDateLine">
        <time dateTime={machineDate(m.when)}>{m.when.text}</time>
        <span className="tmPlace">
          Event {place} of {of}
        </span>
      </p>
      <h3 id={m.slug + '-title'} tabIndex={-1}>
        {m.title}
      </h3>
      <div className="tmText">
        {m.paragraphs.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
      <Media m={m} />
      <div className="tmLinks">
        <Link href={m.links.map} prefetch={false} aria-label={named('On the map', m.title)}>
          <MapPin size={17} aria-hidden />
          On the map
        </Link>
        {story && (
          <Link
            href={story.href}
            prefetch={false}
            aria-label={named('Read the story', story.title)}
          >
            <BookOpen size={17} aria-hidden />
            Read the story
          </Link>
        )}
        {m.photo?.archive && (
          <Link
            href={m.photo.archive}
            prefetch={false}
            aria-label={named('In the archive', m.title)}
          >
            <Archive size={17} aria-hidden />
            In the archive
          </Link>
        )}
        {m.links.page && (
          <Link
            href={m.links.page.href}
            prefetch={false}
            aria-label={named(m.links.page.text, m.title)}
          >
            <ArrowRight size={17} aria-hidden />
            {m.links.page.text}
          </Link>
        )}
        <Share href={'/timeline#' + m.slug} label={m.title} />
        <Save id={'T:' + m.slug} label={m.title} />
      </div>
      <CardSources m={m} />
    </article>
  )
}

/** Neighbouring items of one type, so photographs sit beside photographs and films beside films. */
function groups(media: MediaItem[]) {
  const out: { type: MediaItem['type']; items: MediaItem[] }[] = []
  for (const item of media) {
    const last = out.at(-1)
    if (last?.type === item.type) last.items.push(item)
    else out.push({ type: item.type, items: [item] })
  }
  return out
}

/**
 * How a group's photographs share the width. Three wide ones are one large and two stacked beside it;
 * otherwise they stand in rows (two and two, two and three), each picture as wide as its shape needs
 * to match its neighbours' height, so none is cropped. The CSS reads the numbers.
 */
function arrange(photos: MilestonePhoto[]) {
  const ratios = photos.map((p) => p.width / p.height)
  const lead = photos.length === 3 && ratios.every((r) => r > 1.15)
  const rows = photos.length > 3 ? [photos.slice(0, 2), photos.slice(2)] : [photos]
  const styles = rows.flatMap((row) => {
    const sum = row.reduce((n, p) => n + p.width / p.height, 0)
    return row.map((p) => ({
      '--ratio': (p.width / p.height).toFixed(4),
      '--share': (p.width / p.height / sum).toFixed(4),
      '--row': row.length,
    }))
  })
  return { lead, styles: styles as CSSProperties[] }
}

/** The event's pictures, charts, films and links, in the record's order. An event with none shows none. */
function Media({ m }: { m: Milestone }) {
  if (!m.media.length) return null
  const photos = photosOf(m)
  return (
    <div className="tmMedia">
      {groups(m.media).map(({ type, items }, g) => {
        const { lead, styles } = arrange(items.flatMap((x) => (x.type === 'photo' ? [x] : [])))
        return (
          <div
            key={g}
            className="tmGroup"
            data-media={type}
            data-count={items.length}
            data-lead={lead ? '' : undefined}
          >
            {items.map((item, at) => {
              if (item.type === 'photo') {
                const i = photos.indexOf(item)
                return (
                  <Photo
                    key={item.asset}
                    open={photoKey(m.slug, i)}
                    title={m.title}
                    photo={item}
                    style={styles[at]}
                  />
                )
              }
              if (item.type === 'figure')
                return (
                  <figure key={item.kind} className="tmFigure" data-chart={item.kind}>
                    <p className="tmFigureTitle">{item.title}</p>
                    <Chart figure={item} id={`${m.slug}-${item.kind}`} />
                    <figcaption className="tmCaption">{item.caption}</figcaption>
                  </figure>
                )
              if (item.type === 'video') return <Video key={item.video} item={item} />
              return (
                <p key={item.href} className="tmPanel tmLinkOut">
                  <a href={item.href} rel="noopener noreferrer">
                    See photographs of this at {item.holder}
                    <ArrowUpRight size={16} aria-hidden />
                  </a>
                </p>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

/**
 * A film from linked-videos.ts. Nothing loads from its host until the reader plays it: the still is
 * one of the site's own photographs, or the film's title on a plain ground. Without scripts, and for
 * a film that cannot play here, the poster is a link to the film at its host.
 */
function Video({ item }: { item: Extract<MediaItem, { type: 'video' }> }) {
  const v = videoById(item.video)
  return (
    <figure className="tmVideo" data-video-id={v.id}>
      <VideoPoster
        youtubeId={v.youtubeId ?? null}
        href={v.href}
        title={v.title}
        still={
          item.still
            ? { src: item.still.src, width: item.still.width, height: item.still.height }
            : null
        }
      />
      <figcaption>
        <p className="tmCaption">
          <a href={v.href} target="_blank" rel="noreferrer">
            {v.title}
            <ArrowUpRight size={14} aria-hidden />
          </a>
        </p>
        <p className="tmCredit">
          Video: {v.host} · {v.date}
        </p>
        {v.note && <p className="tmCredit">{v.note}</p>}
        {item.still && (
          <p className="tmCredit">
            Still: {item.still.caption} <CreditText photo={item.still} />
          </p>
        )}
      </figcaption>
    </figure>
  )
}

/**
 * A photograph, whole on a mat, never cropped and never enlarged past half again its own width. The link to the full file works without scripts; with them the viewer opens. If the file
 * does not load, the panel in its place says so and links to the record at its repository.
 */
function Photo({
  open,
  title,
  photo,
  style,
}: {
  /** The photograph's name in the photo viewer. */
  open: string
  title: string
  photo: MilestonePhoto
  style?: CSSProperties
}) {
  return (
    <figure className="tmPhoto" style={style} data-photo-fig>
      <div className="tmMat">
        <a
          className="tmPhotoLink"
          href={fullResolution(photo.src) ?? photo.src}
          data-photo-open={open}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo.src}
            alt={photo.alt}
            width={photo.width}
            height={photo.height}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            style={{ maxWidth: Math.round(photo.width * 1.5) }}
          />
        </a>
        <p className="tmMissing">
          This photograph did not load.{' '}
          <a
            href={photo.credit.pageUrl}
            rel="noreferrer"
            aria-label={named('See it at ' + photo.credit.repository, title)}
          >
            See it at {photo.credit.repository}
          </a>
        </p>
      </div>
      <figcaption>
        <p className="tmCaption">{photo.caption}</p>
        <Credit photo={photo} />
      </figcaption>
    </figure>
  )
}

/** Creator, date as catalogued, repository and licence; a CC licence is linked, with the work's title. */
function Credit({ photo, className = 'tmCredit' }: { photo: MilestonePhoto; className?: string }) {
  return (
    <p className={className}>
      <CreditText photo={photo} />
    </p>
  )
}
function CreditText({ photo }: { photo: MilestonePhoto }) {
  const c = photo.credit
  return (
    <>
      {c.title && (
        <>
          <a href={c.pageUrl} rel="noreferrer">
            “{c.title}”
          </a>
          {' · '}
        </>
      )}
      {c.creator} · {c.date} · {c.repository} ·{' '}
      {c.licenceUrl ? (
        <a href={c.licenceUrl} rel="license noreferrer">
          {c.licence}
        </a>
      ) : (
        c.licence
      )}
    </>
  )
}

/** The caption in the photo viewer, in the viewer's own classes (components/gallery/gallery.css). */
export function ViewerCaption({ photo }: { photo: MilestonePhoto }) {
  return (
    <div className="pvCaption">
      <p className="pvDate">{photo.credit.date}</p>
      <p className="pvText">{photo.caption}</p>
      <Credit photo={photo} className="pvCredit" />
      {photo.dateNote && <p className="pvCredit">{photo.dateNote}</p>}
      <p className="pvLinks">
        <a href={photo.credit.pageUrl} target="_blank" rel="noreferrer">
          See it at {photo.credit.repository}
        </a>
        {photo.archive && (
          <Link href={photo.archive} prefetch={false}>
            In the archive
          </Link>
        )}
      </p>
    </div>
  )
}

function Claim({ c }: { c: TimelineClaim }) {
  const known = standing[c.evidence_class]
  return (
    <li className="tmClaim">
      <p className="tmClaimValue">{c.value}</p>
      <p className="tmClaimMeta">
        {known && <span className="tmClaimEvidence">{known}</span>}
        {c.sources.length > 0 && (
          <span>
            {c.sources.length === 1 ? 'Source: ' : 'Sources: '}
            {c.sources.map((id, i) => (
              <span key={id}>
                {i > 0 && '; '}
                <Link href={'/sources#' + id} prefetch={false}>
                  {sourceName(id)}
                </Link>
              </span>
            ))}
          </span>
        )}
      </p>
    </li>
  )
}

/**
 * View sources, closed until opened: the claims the card's words rest on with their sources, any
 * dispute with every account of it, and the full record of each photograph and chart. The disputes are the
 * ones the card shows, then the ones it waives (data-waived): each of those carries a claim the card
 * quotes, so its other accounts are here too. A dispute's words are the editors' public wording where
 * they gave one, and a field that wording leaves empty shows nothing.
 */
function CardSources({ m }: { m: Milestone }) {
  const shown = new Set(m.claims)
  const disputes = [
    ...m.conflicts.map((id) => ({ id, waived: null as string | null })),
    ...m.waived
      .filter((w) => !m.conflicts.includes(w.id))
      .map((w) => ({ id: w.id, waived: w.reason })),
  ]
  const conflicts = disputes.map(({ id, waived }) => {
    const c = conflictById(id)
    // Claims of the dispute that the card does not already list, each listed once.
    const more = c.members.filter((claim) => !shown.has(claim))
    for (const claim of more) shown.add(claim)
    return { c, waived, more: more.map(claimById) }
  })
  const photos = photosOf(m)
  return (
    <details data-how-we-know data-evidence={m.evidence} className="tmKnow">
      <summary aria-label={named('View sources', m.title)}>View sources</summary>
      <div className="tmKnowBody">
        <h4>What the sources say</h4>
        <ul className="tmClaims">
          {m.claims.map((id) => (
            <Claim key={id} c={claimById(id)} />
          ))}
        </ul>
        {conflicts.length > 0 && (
          <>
            <h4 data-accounts-differ={m.accountsDiffer ? '' : undefined}>Where accounts differ</h4>
            {conflicts.map(({ c, waived, more }) => (
              <div
                className="tmConflict"
                key={c.id}
                data-conflict={c.id}
                data-waived={waived ? '' : undefined}
              >
                {c.title && <p className="tmConflictTitle">{c.title}</p>}
                {c.sides && <p>{c.sides}</p>}
                {c.reason && <p>{c.reason}</p>}
                {c.status && <p>{c.status}</p>}
                {more.length > 0 && (
                  <ul className="tmClaims">
                    {more.map((claim) => (
                      <Claim key={claim.id} c={claim} />
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </>
        )}
        {photos.length > 0 && (
          <>
            <h4>{photos.length > 1 ? 'The photographs' : 'The photograph'}</h4>
            {photos.map((photo, i) => (
              <div className="tmRecord" key={photo.asset} data-photo-record={photoKey(m.slug, i)}>
                <p>{photo.caption}</p>
                <Credit photo={photo} />
                {photo.dateNote && <p className="tmRecordNote">{photo.dateNote}</p>}
                <p className="tmRecordLinks">
                  <a
                    href={photo.credit.pageUrl}
                    rel="noreferrer"
                    aria-label={named('See it at ' + photo.credit.repository, photo.caption)}
                  >
                    See it at {photo.credit.repository}
                  </a>
                  {photo.archive && (
                    <Link
                      href={photo.archive}
                      prefetch={false}
                      aria-label={named('In the archive', photo.caption)}
                    >
                      In the archive
                    </Link>
                  )}
                </p>
              </div>
            ))}
          </>
        )}
        {m.media.map(
          (item) =>
            item.type === 'figure' && (
              <div key={item.kind}>
                <h4>The chart</h4>
                <div className="tmRecord">
                  <p>
                    {item.title}. {item.caption}
                  </p>
                  <p className="tmRecordNote">{item.alt}</p>
                </div>
              </div>
            ),
        )}
      </div>
    </details>
  )
}
