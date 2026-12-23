// Server only. One main card on the island timeline: its photograph (or the chart, or the link to the
// holder, that stands in for one), the date as the record gives it, the title, one or two sentences,
// its links, and View sources, closed. How well a thing is known, and any dispute, is said inside
// View sources and nowhere on the card. A card without a photograph starts at its date.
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
  sourceName,
  storyLink,
  type EvidenceClass,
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

export function Card({ m, first }: { m: Milestone; first: boolean }) {
  const story = storyLink(m)
  return (
    <article
      id={m.slug}
      data-card={m.slug}
      data-year={m.when.start.slice(0, 4)}
      className="tmCard"
      aria-labelledby={m.slug + '-title'}
    >
      <Media m={m} first={first} />
      <p className="tmDateLine">
        <time dateTime={machineDate(m.when)}>{m.when.text}</time>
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
      <CardSources m={m} />
    </article>
  )
}

/** The photograph, or what stands in for one. A moment nobody has a photograph of shows nothing. */
function Media({ m, first }: { m: Milestone; first: boolean }) {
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
          <a href={m.linkOut.href} rel="noopener noreferrer">
            See photographs of this at {m.linkOut.holder}
            <ArrowUpRight size={16} aria-hidden />
          </a>
        </div>
      </div>
    )
  return null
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

/** How well a claim is known, in a reader's words. The data keeps the research class. */
const standing: Record<EvidenceClass, string | null> = {
  verified_primary_fact: 'From an original record',
  corroborated_fact: 'Supported by the sources',
  interpretation: 'Our reading of the sources',
  estimate: 'An estimate',
  community_recollection: 'A resident’s memory',
  unverified_assertion: 'As reported',
  speculation: 'A theory',
  unknown: null,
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
 * dispute with every account of it, and the photograph's or chart's full record. The disputes are the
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
            <h4>The chart</h4>
            <div className="tmRecord">
              <p>{m.figure.caption}</p>
            </div>
          </>
        )}
      </div>
    </details>
  )
}
