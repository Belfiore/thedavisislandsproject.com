// Server only. One main card on the island timeline: its photograph (or the figure, the link to
// the holder, or the photo-wanted panel that stands in for one), the date as the record gives it with
// its evidence word, the title, one or two sentences, its links, and How we know, closed.
//
// Every date is printed exactly as the data writes it (when.text), never worked out again here.
// No link on the page prefetches: a reader scrolling past 25 cards would otherwise fetch every story
// page, with its photographs, before choosing one.
import Link from 'next/link'
import { Archive, ArrowRight, ArrowUpRight, BookOpen, MapPin } from 'lucide-react'
import { Save } from '@/components/bookmark'
import { Share } from '@/components/share'
import { fullResolution } from '@/components/viewer/full-resolution'
import {
  claimById,
  conflictById,
  sourceById,
  storyLink,
  type Milestone,
  type MilestonePhoto,
  type TimelineClaim,
  type When,
} from '@/content/timeline'
import { BuildoutBar, GaugeLine } from './figures'

/** The machine-readable date: the start at its precision, or only the month when the day is disputed. */
export const machineDate = (w: Pick<When, 'start' | 'either'>) =>
  w.either ? w.start.slice(0, 7) : w.start

/**
 * A link's name: the words it shows, then the card's (or the story's) title, so a list of the page's
 * links tells the 25 "On the map" links apart. Written whole, as Share and Save write theirs.
 */
const named = (text: string, title: string) => `${text}: ${title}`

/**
 * `write`: whether story sharing is open (Resident Stories configured and answering). When it is
 * not, the photo-wanted panel does not link to /stories/write, a page that would only say so.
 */
export function Card({ m, first, write }: { m: Milestone; first: boolean; write: boolean }) {
  const story = storyLink(m)
  return (
    <article
      id={m.slug}
      data-card={m.slug}
      data-year={m.when.start.slice(0, 4)}
      className="tmCard"
      aria-labelledby={m.slug + '-title'}
    >
      <Media m={m} first={first} write={write} />
      <p className="tmDateLine">
        <time dateTime={machineDate(m.when)}>{m.when.text}</time>
        <span data-evidence>{m.evidence}</span>
        {m.accountsDiffer && <span data-accounts-differ>Accounts differ</span>}
      </p>
      <h3 id={m.slug + '-title'} tabIndex={-1}>
        {m.title}
      </h3>
      <p className="tmText">{m.text}</p>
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
      <HowWeKnow m={m} />
    </article>
  )
}

/** The photograph, or what stands in for one. */
function Media({ m, first, write }: { m: Milestone; first: boolean; write: boolean }) {
  if (m.photoState === 'photo' && m.photo)
    return (
      <div className="tmMedia" data-photo-state="photo">
        <Photo slug={m.slug} title={m.title} photo={m.photo} first={first} />
      </div>
    )
  if (m.photoState === 'figure' && m.figure) {
    const id = m.slug + '-figure'
    return (
      <div className="tmMedia" data-photo-state="figure">
        <figure className="tmFigure">
          <p className="tmFigureLabel">Figure</p>
          {m.figure.kind === 'buildout-1957' ? (
            <BuildoutBar figure={m.figure} id={id} />
          ) : (
            <GaugeLine figure={m.figure} id={id} />
          )}
          <figcaption className="tmCaption">{m.figure.caption}</figcaption>
        </figure>
      </div>
    )
  }
  if (m.photoState === 'link_out' && m.linkOut)
    return (
      <div className="tmMedia" data-photo-state="link_out">
        <div className="tmPanel tmLinkOut">
          <p>Photographs of this are held by {m.linkOut.holder}.</p>
          <a href={m.linkOut.href} rel="noopener noreferrer">
            See them at {m.linkOut.holder}
            <ArrowUpRight size={16} aria-hidden />
          </a>
        </div>
      </div>
    )
  return (
    <div className="tmMedia" data-photo-state="wanted">
      <div className="tmPanel tmWanted">
        <p className="tmWantedDate" aria-hidden="true">
          {m.when.text}
        </p>
        {write ? (
          <Link href="/stories/write" prefetch={false}>
            We don&apos;t have a photograph of this yet. Do you?
          </Link>
        ) : (
          <p className="tmWantedNote">We don&apos;t have a photograph of this yet.</p>
        )}
      </div>
    </div>
  )
}

/**
 * A card's photograph, whole on a mat, never cropped and never enlarged past half again its own
 * width. The link to the full file works without scripts; with them the viewer opens. If the file
 * does not load, the panel in its place says so and links to the record at its repository.
 */
function Photo({
  slug,
  title,
  photo,
  first,
}: {
  slug: string
  title: string
  photo: MilestonePhoto
  first: boolean
}) {
  return (
    <figure className="tmPhoto" data-photo-fig>
      <div className="tmMat">
        <a
          className="tmPhotoLink"
          href={fullResolution(photo.src) ?? photo.src}
          data-photo-open={slug}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo.src}
            alt={photo.alt}
            width={photo.width}
            height={photo.height}
            loading={first ? 'eager' : 'lazy'}
            fetchPriority={first ? 'high' : undefined}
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
  const c = photo.credit
  return (
    <p className={className}>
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
    </p>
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
  return (
    <li className="tmClaim">
      <p className="tmClaimValue">{c.value}</p>
      <p className="tmClaimMeta">
        <span className="tmClaimEvidence">{c.evidence}</span>
        {c.sources.length > 0 && (
          <span>
            {c.sources.length === 1 ? 'Source: ' : 'Sources: '}
            {c.sources.map((id, i) => (
              <span key={id}>
                {i > 0 && '; '}
                <Link href={'/sources#' + id} prefetch={false}>
                  {sourceById(id).title}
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
 * How we know, closed until opened: the claims the card's words rest on with their sources, any
 * dispute with both accounts and its status, and the photograph's or figure's full record. The
 * disputes are the ones the card shows (marked Accounts differ), then the ones it waives: each of
 * those carries a claim the card quotes, so its other accounts are here too, with the reason the
 * card is not marked. A dispute's words are the editors' public wording where they gave one, and a
 * field that wording leaves empty shows nothing rather than an empty line or a bare "Status:".
 */
function HowWeKnow({ m }: { m: Milestone }) {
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
  return (
    <details data-how-we-know className="tmKnow">
      <summary>How we know</summary>
      <div className="tmKnowBody">
        <h4>What the record says</h4>
        <ul className="tmClaims">
          {m.claims.map((id) => (
            <Claim key={id} c={claimById(id)} />
          ))}
        </ul>
        {conflicts.length > 0 && (
          <>
            <h4>Where accounts differ</h4>
            {conflicts.map(({ c, waived, more }) => (
              <div className="tmConflict" key={c.id} data-conflict={c.id}>
                {c.title && <p className="tmConflictTitle">{c.title}</p>}
                {c.sides && <p>{c.sides}</p>}
                {c.reason && <p>{c.reason}</p>}
                {c.status && <p className="tmConflictStatus">Status: {c.status}</p>}
                {waived && (
                  <p className="tmConflictStatus" data-waived>
                    Not marked “Accounts differ” on this card: {waived}
                  </p>
                )}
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
        {m.photo && (
          <>
            <h4>The photograph</h4>
            <div className="tmRecord">
              <p>{m.photo.caption}</p>
              <Credit photo={m.photo} />
              {m.photo.dateNote && <p className="tmRecordNote">{m.photo.dateNote}</p>}
              <p className="tmRecordLinks">
                <a
                  href={m.photo.credit.pageUrl}
                  rel="noreferrer"
                  aria-label={named('See it at ' + m.photo.credit.repository, m.title)}
                >
                  See it at {m.photo.credit.repository}
                </a>
                {m.photo.archive && (
                  <Link
                    href={m.photo.archive}
                    prefetch={false}
                    aria-label={named('In the archive', m.title)}
                  >
                    In the archive
                  </Link>
                )}
              </p>
            </div>
          </>
        )}
        {m.figure && (
          <>
            <h4>The figure</h4>
            <div className="tmRecord">
              <p>{m.figure.caption}</p>
            </div>
          </>
        )}
      </div>
    </details>
  )
}
