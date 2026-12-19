'use client'
// One story, as an editor sees it: the exact public page, the contributor's private details, the
// photos with their originals, and every action. Each action is checked on the server and logged.
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { makeExcerpt, sanitizeDoc } from '@/resident-stories/rich-text'
import type { ReviewDetail } from '@/resident-stories/service'
import { categoryLabel, type LinkRef, type PublicPhoto } from '@/resident-stories/types'
import { api } from '../api'
import { LinkPicker } from '../editor/link-picker'
import type { EditorOption } from '../editor/story-editor'
import { ResidentStoryReader, type ReaderStory } from '../story-reader'
import { VoiceCard } from '../voice-card'

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''
const kb = (n: number) => (n > 1024 * 1024 ? (n / 1024 / 1024).toFixed(1) + ' MB' : Math.round(n / 1024) + ' KB')
const ACTION_WORDS: Record<string, string> = {
  approve: 'Approved and published',
  request_changes: 'Sent back for changes',
  decline: 'Declined',
  unpublish: 'Taken down by an editor',
  republish: 'Put back up',
  feature: 'Featured',
  unfeature: 'No longer featured',
  set_quote: 'Homepage quote chosen',
  clear_quote: 'Homepage quote cleared',
  set_links: 'Links changed',
  set_cover: 'Cover changed',
  contributor_withdraw: 'Withdrawn by the contributor',
  resolve_report: 'Report resolved',
  dismiss_report: 'Report dismissed',
  review_place: 'Place suggestion reviewed',
  decline_place: 'Place suggestion declined',
  removal_request_done: 'Removal request closed',
}

type Props = { detail: ReviewDetail; places: EditorOption[]; events: EditorOption[]; histories?: EditorOption[] }

export function ReviewPanel({ detail, places, events, histories = [] }: Props) {
  const router = useRouter()
  const { story, revision, content, contributor } = detail
  const [note, setNote] = useState('')
  const [quote, setQuote] = useState(story.quote ?? '')
  const [links, setLinks] = useState<LinkRef[]>(content?.links ?? [])
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState('')

  async function act(action: string, extra: Record<string, unknown> = {}, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return
    setBusy(action)
    setError('')
    setDone('')
    const r = await api<{ slug?: string }>(`/admin/stories/${story.id}`, 'POST', { action, ...extra })
    setBusy('')
    if (!r.ok) return setError(r.error)
    setDone(
      {
        approve: 'Published.',
        request_changes: 'Sent back to the writer with your note.',
        decline: 'Declined. The writer will see your note.',
        unpublish: 'Taken down.',
        republish: 'Back up.',
        feature: 'Saved.',
        quote: 'Quote saved.',
        links: 'Links saved.',
        cover: 'Cover saved.',
      }[action] ?? 'Done.',
    )
    setNote('')
    router.refresh()
  }

  const all = useMemo(() => [...places, ...events, ...histories], [places, events, histories])
  const preview = useMemo<ReaderStory | null>(() => {
    if (!content) return null
    const photos: PublicPhoto[] = detail.photos
      .filter((p) => p.preview)
      .map((p) => ({ id: p.id, src: p.preview!, thumb: p.thumb ?? p.preview!, caption: p.caption, alt: p.alt_text, photoDate: p.photo_date, attribution: p.attribution, width: p.width, height: p.height }))
    const body = sanitizeDoc(content.body_doc, { mediaIds: new Set(photos.map((p) => p.id)) })
    const coverId = detail.photos.find((p) => p.is_cover)?.id
    return {
      id: story.id,
      slug: story.slug ?? '',
      title: content.title,
      excerpt: makeExcerpt(body),
      body,
      category: content.category,
      dateLabel: content.date_label,
      datePrecision: content.date_label === 'Date not known' ? 'unknown' : 'approximate',
      dateStart: null,
      dateEnd: null,
      isFamilyStory: content.is_family_story,
      byline: contributor?.byline ?? '',
      publishedAt: null,
      updatedAt: null,
      cover: photos.find((p) => p.id === coverId) ?? null,
      photos,
      links: content.links.flatMap((l) => {
        const o = all.find((x) => x.entity_type === l.entity_type && x.entity_id === l.entity_id)
        return o ? [{ ...l, label: o.label, href: o.href }] : []
      }),
    }
  }, [content, detail.photos, story, contributor, all])

  const waiting = revision?.status === 'submitted'
  const original = (id: string) => detail.originals.find((o) => o.id === id)

  return (
    <section className="rsPage">
      <Link href="/admin" className="rsLinkButton">
        <ArrowLeft size={16} aria-hidden /> All queues
      </Link>
      <h1 style={{ fontSize: 'clamp(34px, 4vw, 52px)', marginTop: 14 }}>{content?.title || story.publishedTitle || 'Untitled story'}</h1>
      <p className="rsHint" style={{ marginBottom: 24 }}>
        Story status: <strong>{story.status.replace('_', ' ')}</strong>
        {revision && (
          <>
            {' '}· Version {revision.number}: <strong>{revision.status.replace('_', ' ')}</strong>
            {revision.submittedAt && <> · sent {when(revision.submittedAt)}</>}
          </>
        )}
        {story.live && story.slug && (
          <>
            {' '}·{' '}
            <Link href={'/stories/residents/' + story.slug} className="rsLinkButton">
              Public page <ExternalLink size={13} aria-hidden />
            </Link>
          </>
        )}
      </p>
      {story.live && waiting && (
        <p className="rsNote" style={{ marginBottom: 20 }}>
          This is an edit to a published story. The public page keeps the earlier version until you approve this one.
        </p>
      )}

      <div className="rsReview">
        <div>
          {preview ? (
            <div className="rsPreviewFrame">
              <div className="rsPreviewBanner">
                <span>{waiting ? 'What will be published' : 'Current version'}</span>
              </div>
              <div style={{ background: 'var(--paper)' }}>
                <ResidentStoryReader story={preview} preview />
              </div>
            </div>
          ) : (
            <p className="rsNote">There is no version of this story to show.</p>
          )}
        </div>

        <aside className="rsSide" aria-label="Review">
          <section className="rsPanel" aria-labelledby="rv-actions">
            <h2 id="rv-actions">Decision</h2>
            {detail.addresses.length > 0 && (
              <div className="rsAlert rsAddressCheck" data-address-check>
                <p>
                  <strong>Check for a private address.</strong> This story mentions{' '}
                  {detail.addresses.map((a, i) => (
                    <span key={a}>
                      {i > 0 ? ', ' : ''}“{a}”
                    </span>
                  ))}
                  , which is not a public place on the site. A home address should come out before publishing unless the
                  writer is clearly describing a public building.
                </p>
              </div>
            )}
            {done && <p className="rsSuccess" role="status">{done}</p>}
            {error && <p className="rsAlert" role="alert">{error}</p>}
            {(waiting || story.status === 'published') && (
              <label className="rsField">
                Note to the writer {waiting ? '(needed to send back or decline)' : '(needed to take down)'}
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4} maxLength={4000} />
              </label>
            )}
            {waiting ? (
              <div className="rsActions">
                <button type="button" className="rsButton" disabled={!!busy} onClick={() => void act('approve', { note }, 'Publish this story now?')}>
                  Approve and publish
                </button>
                <button type="button" className="rsQuiet" disabled={!!busy} onClick={() => void act('request_changes', { note })}>
                  Request changes
                </button>
                <button type="button" className="rsDanger" disabled={!!busy} onClick={() => void act('decline', { note }, 'Decline this story? The writer will see your note.')}>
                  Decline
                </button>
              </div>
            ) : (
              <p className="rsHint">
                {revision?.status === 'changes_requested'
                  ? 'Waiting on the writer to make changes.'
                  : revision?.status === 'draft'
                    ? 'The writer is working on changes that have not been sent.'
                    : 'Nothing is waiting for a decision.'}
              </p>
            )}
            {story.status === 'published' && (
              <div className="rsActions">
                <button type="button" className="rsDanger rsSmall" disabled={!!busy} onClick={() => void act('unpublish', { note }, 'Take this story off the site now?')}>
                  Take down
                </button>
              </div>
            )}
            {story.status === 'archived' && story.publishedTitle && !story.withdrawn && (
              <div className="rsActions">
                <button type="button" className="rsQuiet rsSmall" disabled={!!busy} onClick={() => void act('republish')}>
                  Put back up
                </button>
              </div>
            )}
            {story.withdrawn && <p className="rsHint">The writer withdrew this story. It stays down.</p>}
          </section>

          {story.status === 'published' && (
            <section className="rsPanel" aria-labelledby="rv-feature">
              <h2 id="rv-feature">Featuring</h2>
              <label className="rsCheck">
                <input type="checkbox" checked={story.featured} disabled={!!busy} onChange={(e) => void act('feature', { featured: e.target.checked })} />
                Feature on the homepage and the Resident Stories page
              </label>
              <form
                className="rsForm"
                onSubmit={(e) => {
                  e.preventDefault()
                  void act('quote', { quote })
                }}
              >
                <label className="rsField">
                  Homepage quote
                  <small>Copy it exactly from the published story, 12 to 320 characters. Leave empty to clear.</small>
                  <textarea value={quote} onChange={(e) => setQuote(e.target.value)} rows={3} maxLength={400} />
                </label>
                <button type="submit" className="rsQuiet rsSmall" disabled={!!busy}>Save quote</button>
              </form>
              {story.featured && (
                <p className="rsHint" data-featured-rank={story.featuredRank ?? ''}>
                  {story.featuredRank === null
                    ? 'Not yet placed in the homepage order. It shows after the ordered stories, newest first.'
                    : `Homepage position ${story.featuredRank + 1}.`}{' '}
                  <Link className="rsLinkButton" href="/admin?queue=featured">
                    Change the order
                  </Link>
                </p>
              )}
              {preview && (
                <div className="rsHomePreview" aria-label="Homepage preview">
                  <p className="rsLabel">On the homepage it will look like this</p>
                  <ul className="rsVoicesList">
                    <VoiceCard
                      preview
                      quoted
                      story={{
                        ...preview,
                        // The saved quote, not the one being typed: only a saved quote is checked against the story.
                        quote: story.quote,
                      }}
                    />
                  </ul>
                </div>
              )}
            </section>
          )}

          <section className="rsPanel" aria-labelledby="rv-who">
            <h2 id="rv-who">
              Contributor <span className="rsPrivate">Private</span>
            </h2>
            {contributor ? (
              <dl>
                <dt>Name</dt>
                <dd>{contributor.name}</dd>
                <dt>Email</dt>
                <dd>{contributor.email ? <a href={'mailto:' + contributor.email}>{contributor.email}</a> : 'Not available'}</dd>
                <dt>Byline</dt>
                <dd>{contributor.byline}</dd>
                <dt>Connection</dt>
                <dd>{contributor.residency ? { current: 'Lives on the island', former: 'Used to live here', visitor: 'Visits often', family: 'Family ties' }[contributor.residency] : 'Not given'}</dd>
                {contributor.years != null && (
                  <>
                    <dt>Years</dt>
                    <dd>{contributor.years}</dd>
                  </>
                )}
                <dt>Kind</dt>
                <dd>{contributor.familyStory ? 'Family story, passed down' : 'Own memory'}</dd>
                {content?.category && (
                  <>
                    <dt>Topic</dt>
                    <dd>{categoryLabel(content.category)}</dd>
                  </>
                )}
                {revision?.consentedAt && (
                  <>
                    <dt>Consent</dt>
                    <dd>
                      {revision.consentVersion}, {when(revision.consentedAt)}
                    </dd>
                  </>
                )}
              </dl>
            ) : (
              <p className="rsHint">The contributor’s profile is missing.</p>
            )}
          </section>

          {detail.photos.length > 0 && (
            <section className="rsPanel" aria-labelledby="rv-photos">
              <h2 id="rv-photos">Photos</h2>
              <ul className="rsPhotos">
                {detail.photos.map((p, i) => {
                  const o = original(p.id)
                  return (
                    <li key={p.id} className="rsPhotoItem" data-cover={p.is_cover}>
                      <div className="rsPhotoTop">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {p.thumb ? <img src={p.thumb} alt="" /> : <span className="rsThumbEmpty" />}
                        <div className="rsSmallText">
                          <strong>Photo {i + 1}</strong>
                          {p.is_cover && <span className="rsCoverFlag"> · Cover</span>}
                          <br />
                          {p.width && p.height ? `${p.width} × ${p.height}` : ''}
                          {o ? ` · original ${kb(o.bytes)}, ${o.mime}` : ''}
                          <br />
                          {o?.original && (
                            <a href={o.original} target="_blank" rel="noopener noreferrer" className="rsLinkButton">
                              Open original
                            </a>
                          )}
                        </div>
                      </div>
                      <p className="rsSmallText">
                        <strong>Description:</strong> {p.alt_text || <em>missing</em>}
                        <br />
                        <strong>Caption:</strong> {p.caption || 'not given'}
                        <br />
                        <strong>Date:</strong> {p.photo_date || 'not given'} · <strong>Taken by:</strong> {p.attribution || 'not given'}
                      </p>
                      {!p.is_cover && (
                        <div className="rsPhotoButtons">
                          <button type="button" disabled={!!busy} onClick={() => void act('cover', { mediaId: p.id })}>
                            Make cover
                          </button>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
              <p className="rsHint">Originals are private and keep their camera details. Only the stripped copies are ever published.</p>
            </section>
          )}

          <section className="rsPanel" aria-labelledby="rv-links">
            <h2 id="rv-links">Places and events</h2>
            <LinkPicker label="Places" hint="Only records already on the site." options={places} value={links} readOnly={false} onChange={setLinks} />
            <LinkPicker label="Events" hint="Storms and documented events." options={events} value={links} readOnly={false} onChange={setLinks} />
            {histories.length > 0 && (
              <LinkPicker label="Island Stories" hint="The researched histories this memory belongs beside." options={histories} value={links} readOnly={false} onChange={setLinks} />
            )}
            <button type="button" className="rsQuiet rsSmall" disabled={!!busy} onClick={() => void act('links', { links })}>
              Save links
            </button>
          </section>

          {(detail.reports.length > 0 || detail.places.length > 0) && (
            <section className="rsPanel" aria-labelledby="rv-flags">
              <h2 id="rv-flags">Reports and suggestions</h2>
              {detail.reports.map((r) => (
                <p key={r.id} className="rsSmallText">
                  <strong>Report ({r.status}):</strong> {r.reason}. {r.details}
                </p>
              ))}
              {detail.places.map((p) => (
                <p key={p.id} className="rsSmallText">
                  <strong>Suggested place ({p.status}):</strong> {p.name}. {p.description}
                </p>
              ))}
              <Link href="/admin?queue=reports" className="rsLinkButton">Open the queues</Link>
            </section>
          )}

          <section className="rsPanel" aria-labelledby="rv-history">
            <h2 id="rv-history">History</h2>
            {detail.history.length ? (
              <ol className="rsHistory">
                {detail.history.map((h) => (
                  <li key={h.id}>
                    <strong>{ACTION_WORDS[h.action] ?? h.action}</strong> <span className="rsHint">{when(h.created_at)}</span>
                    {h.note && <p className="rsSmallText" style={{ whiteSpace: 'pre-wrap' }}>{h.note}</p>}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="rsHint">No editor actions yet.</p>
            )}
          </section>
        </aside>
      </div>
    </section>
  )
}
