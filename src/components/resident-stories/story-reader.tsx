'use client'
// A published resident story, and the editor's exact preview of one. Every photograph (cover,
// inline and gallery) opens in the site's one viewer, components/viewer/lightbox.tsx.
import Link from 'next/link'
import { useRef, useState } from 'react'
import { ArrowUpRight, Flag, Maximize2, MessageSquareQuote } from 'lucide-react'
import { Lightbox, ZoomImage } from '@/components/viewer/lightbox'
import { categoryLabel, type PublicPhoto, type PublicStory, REPORT_REASONS } from '@/resident-stories/types'
import { PhotoCredit, StoryBody } from './story-body'
import { api } from './api'

const longDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })

export type ReaderStory = Omit<PublicStory, 'publishedAt' | 'updatedAt' | 'featured'> & { publishedAt: string | null; updatedAt: string | null }

export function ResidentStoryReader({ story, preview = false }: { story: ReaderStory; preview?: boolean }) {
  const [index, setIndex] = useState<number | null>(null)
  const photos = story.photos
  const open = (id: string) => setIndex(Math.max(0, photos.findIndex((p) => p.id === id)))
  const item = index == null ? null : photos[index]
  const inBody = new Set(story.body.content.flatMap((b) => (b.type === 'residentPhoto' ? [b.attrs.mediaId] : [])))
  const gallery = photos.filter((p) => p.id !== story.cover?.id && !inBody.has(p.id))
  const many = photos.length > 1
  const Heading = preview ? 'h2' : 'h1'
  // On the published page, linked Island Stories have their own section below (research-links.tsx).
  const places = preview ? story.links : story.links.filter((l) => l.entity_type !== 'island_story')

  const figure = (p: PublicPhoto, className = 'rsFigure', eager = false) => (
    <figure className={className} key={p.id} data-photo-id={p.id}>
      <button type="button" onClick={() => open(p.id)} aria-label={'Open photograph: ' + (p.caption || p.alt)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={p.src} alt={p.alt} loading={eager ? 'eager' : 'lazy'} decoding="async" width={p.width ?? undefined} height={p.height ?? undefined} />
        <span className="rsEnlarge" aria-hidden>
          <Maximize2 size={15} />
        </span>
      </button>
      <PhotoCredit photo={p} />
    </figure>
  )

  return (
    <article className="rsReader" data-preview={preview || undefined}>
      <header className="rsReaderHead">
        <span className="rsResidentLabel">
          <MessageSquareQuote size={15} aria-hidden /> Resident Story
        </span>
        <Heading style={preview ? { fontSize: 'clamp(42px, 5vw, 80px)', margin: '16px 0 20px' } : undefined}>{story.title || 'Untitled story'}</Heading>
        <p className="rsByline">
          <span>
            {story.isFamilyStory ? 'A family story shared by ' : 'Shared by '}
            <strong>{story.byline}</strong>
          </span>
          {story.dateLabel && story.datePrecision !== 'unknown' && <span>About: {story.dateLabel}</span>}
          {story.category && <span>{categoryLabel(story.category)}</span>}
          {story.publishedAt && <span>Published {longDate(story.publishedAt)}</span>}
        </p>
        <p className="rsDisclaimer">
          A personal recollection, in the writer’s own words. Resident stories are reviewed for privacy and respect, but
          they are not fact-checked like our researched <Link href="/stories/island" className="rsLinkButton">Island Stories</Link>.
        </p>
      </header>

      {story.cover && figure(story.cover, 'rsCover', true)}

      <StoryBody doc={story.body} photos={photos} renderPhoto={(p) => figure(p)} />

      {gallery.length > 0 && (
        <section className="rsGallery" aria-labelledby="rs-gallery">
          <h2 id="rs-gallery">More photographs</h2>
          <ul>
            {gallery.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => open(p.id)} aria-label={'Open photograph: ' + (p.caption || p.alt)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.thumb} alt={p.alt} loading="lazy" decoding="async" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {places.length > 0 && (
        <section className="rsRelated" aria-labelledby="rs-related">
          <h2 id="rs-related">Places and events in this story</h2>
          <ul>
            {places.map((l) => (
              <li key={l.entity_type + l.entity_id}>
                {l.href ? (
                  <Link href={l.href}>
                    {l.label} <ArrowUpRight size={14} aria-hidden />
                  </Link>
                ) : (
                  <span>{l.label}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {!preview && (
        <div className="rsReaderFoot">
          <span>
            Have a memory of your own? <Link className="rsLinkButton" href="/stories/write">Share your story</Link>
          </span>
          <ReportIssue storyId={story.id} title={story.title} />
        </div>
      )}

      <Lightbox
        open={item != null}
        label={'Photographs in ' + (story.title || 'this story')}
        onClose={() => setIndex(null)}
        onStep={many ? (by) => setIndex((i) => ((i ?? 0) + by + photos.length) % photos.length) : undefined}
        className="photoViewer residentViewer"
        count={many && index != null ? `${index + 1} of ${photos.length}` : 'One photograph'}
        caption={
          item && (
            <div className="pvCaption inViewer">
              {item.photoDate && <p className="pvDate">{item.photoDate}</p>}
              <p className="pvText">{item.caption || item.alt}</p>
              <p className="pvCredit">
                {item.attribution ? 'Photo: ' + item.attribution + ' · ' : ''}Shared by {story.byline} with a resident story
              </p>
            </div>
          )
        }
      >
        {item && <ZoomImage key={item.id} src={item.src} alt={item.alt} fallback={<span className="pvMissing">This photograph could not load.</span>} />}
      </Lightbox>
    </article>
  )
}

const reasons: Record<(typeof REPORT_REASONS)[number], string> = {
  privacy: 'It shares private information about someone',
  copyright: 'It uses my photograph or words without permission',
  attribution: 'Something is credited to the wrong person',
  moderation: 'Something else is wrong or hurtful',
}

/** A quiet "Report an issue" link that opens a short form. No account needed. */
export function ReportIssue({ storyId, title }: { storyId: string; title: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [contact, setContact] = useState('')
  const [state, setState] = useState<{ kind: 'idle' | 'busy' | 'sent' } | { kind: 'error'; message: string }>({ kind: 'idle' })
  async function send(e: React.FormEvent) {
    e.preventDefault()
    setState({ kind: 'busy' })
    const r = await api('/reports', 'POST', { story_id: storyId, reason, details, contact })
    setState(r.ok ? { kind: 'sent' } : { kind: 'error', message: r.error })
  }
  return (
    <>
      <button type="button" className="rsLinkButton" onClick={() => dialog.current?.showModal()}>
        <Flag size={15} aria-hidden /> Report an issue
      </button>
      <dialog ref={dialog} className="rsDialog" aria-labelledby="rs-report-title" onClose={() => state.kind === 'sent' && setState({ kind: 'idle' })}>
        <div className="rsDialogBody">
          <h2 id="rs-report-title">Report an issue</h2>
          {state.kind === 'sent' ? (
            <>
              <p className="rsSuccess" role="status">Thank you. An editor will look at “{title}” soon. If it is a privacy problem we take the story down first and review after.</p>
              <button type="button" className="rsButton" onClick={() => dialog.current?.close()}>Close</button>
            </>
          ) : (
            <form className="rsForm" onSubmit={send}>
              <fieldset className="rsChoices" style={{ display: 'grid' }}>
                <legend>What is the problem?</legend>
                {REPORT_REASONS.map((r) => (
                  <label key={r}>
                    <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} required />
                    {reasons[r]}
                  </label>
                ))}
              </fieldset>
              <label className="rsField">
                Tell us a little more
                <textarea value={details} onChange={(e) => setDetails(e.target.value)} required minLength={5} maxLength={4000} />
              </label>
              <label className="rsField">
                Email, if you would like a reply (optional)
                <input type="email" value={contact} onChange={(e) => setContact(e.target.value)} maxLength={320} />
                <small>Only editors see this.</small>
              </label>
              {state.kind === 'error' && <p className="rsAlert" role="alert">{state.message}</p>}
              <div className="rsActions">
                <button className="rsButton" disabled={state.kind === 'busy' || !reason}>{state.kind === 'busy' ? 'Sending…' : 'Send report'}</button>
                <button type="button" className="rsQuiet" onClick={() => dialog.current?.close()}>Cancel</button>
              </div>
            </form>
          )}
        </div>
      </dialog>
    </>
  )
}
