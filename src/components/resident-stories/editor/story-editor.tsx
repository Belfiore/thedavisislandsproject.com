'use client'
// The story editor. Saves on its own a moment after each change, keeps a copy on this device in
// case the connection drops, warns before leaving with unsaved work, and shows the exact page a
// reader would see before anything is sent.
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Editor } from '@tiptap/react'
import { ArrowLeft, Check, CloudOff, Eye, LoaderCircle, PenLine, Send, TriangleAlert } from 'lucide-react'
import { DateError, toStoryDate, type DateInput } from '@/resident-stories/dates'
import { readiness, TITLE_MAX } from '@/resident-stories/lifecycle'
import { makeExcerpt, sanitizeDoc, wordCount } from '@/resident-stories/rich-text'
import type { EditorState } from '@/resident-stories/service'
import { CATEGORIES, type LinkRef, type PublicPhoto, type StoryDate, type StoryDoc } from '@/resident-stories/types'
import { api } from '../api'
import { ResidentStoryReader, type ReaderStory } from '../story-reader'
import { DateField } from './date-field'
import { LinkPicker, type PickerOption } from './link-picker'
import { PhotoManager, type DraftPhoto } from './photo-manager'
import { insertPhoto, removePhotoNodes, RichEditor } from './rich-editor'

export type EditorOption = PickerOption & { href: string | null }

type Props = {
  state: EditorState
  byline: string
  places: EditorOption[]
  events: EditorOption[]
  /** The researched Island Stories and chapters a story may be linked to. */
  histories?: EditorOption[]
  /** The page the writer came from (a path on this site), for a way back. */
  from?: string | null
  photosEnabled: boolean
  consentVersion: string
}

type Draft = {
  title: string
  body: StoryDoc
  category: string
  date: DateInput
  family: boolean
  links: LinkRef[]
  photos: DraftPhoto[]
}
type SaveState = 'saved' | 'dirty' | 'saving' | 'error' | 'offline' | 'signedOut'

const AUTOSAVE_MS = 1500
const backupKey = (id: string) => 'dip-rs-draft-' + id
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

/** The same story text, ignoring empty paragraphs the editor adds at the end (after a photo). */
function sameBody(a: StoryDoc, b: StoryDoc) {
  // Compared as the server will store them, so attributes the editor adds do not count as changes.
  const trim = (d: StoryDoc) => {
    const c = [...(sanitizeDoc(d).content ?? [])]
    while (c.length && c[c.length - 1].type === 'paragraph' && !(c[c.length - 1] as { content?: unknown[] }).content?.length) c.pop()
    return JSON.stringify(c)
  }
  return trim(a) === trim(b)
}

const photoWords = (p: DraftPhoto) => [p.id, p.caption, p.alt_text, p.photo_date, p.attribution, p.is_cover]

function parseDate(input: DateInput): { date: StoryDate | null; error: string } {
  try {
    return { date: toStoryDate(input), error: '' }
  } catch (e) {
    if (e instanceof DateError) return { date: null, error: e.message }
    throw e
  }
}

export function StoryEditor({ state, byline, places, events, histories = [], from = null, photosEnabled, consentVersion }: Props) {
  const storyId = state.story.id
  const [draft, setDraft] = useState<Draft>(() => ({
    title: state.revision.title,
    body: state.revision.body_doc,
    category: state.revision.category ?? '',
    date: state.revision.date,
    family: state.revision.is_family_story,
    links: state.revision.links,
    photos: state.photos,
  }))
  const [status, setStatus] = useState(state.revision.status)
  const [save, setSave] = useState<SaveState>('saved')
  const [savedAt, setSavedAt] = useState(state.revision.updated_at)
  const [saveError, setSaveError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [mode, setMode] = useState<'write' | 'preview'>('write')
  const [consent, setConsent] = useState(false)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [restore, setRestore] = useState<{ at: string; draft: Draft } | null>(null)
  const [reopening, setReopening] = useState(false)

  const readOnly = status === 'submitted' || sent
  const editorRef = useRef<Editor | null>(null)
  const draftRef = useRef(draft)
  const version = useRef(0)
  const savedVersion = useRef(0)
  const inFlight = useRef<Promise<boolean> | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastGoodDate = useRef<DateInput>(state.revision.date)

  const dateCheck = useMemo(() => parseDate(draft.date), [draft.date])
  if (dateCheck.date) lastGoodDate.current = draft.date

  // --- Saving -------------------------------------------------------------------------------
  const payload = (d: Draft) => ({
    title: d.title,
    body_doc: d.body,
    category: d.category || null,
    date: parseDate(d.date).date ? d.date : lastGoodDate.current,
    is_family_story: d.family,
    links: d.links,
    media: d.photos.map((p, i) => ({ id: p.id, caption: p.caption, alt_text: p.alt_text, photo_date: p.photo_date, attribution: p.attribution, sort_order: i, is_cover: p.is_cover })),
  })

  const saveNow = useCallback(async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current)
    if (inFlight.current) await inFlight.current
    if (version.current === savedVersion.current) return true
    const v = version.current
    setSave('saving')
    const run = (async () => {
      const r = await api<{ savedAt: string }>(`/stories/${storyId}`, 'PUT', payload(draftRef.current))
      if (r.ok) {
        savedVersion.current = Math.max(savedVersion.current, v)
        setSavedAt(r.data.savedAt)
        setSaveError('')
        setFieldErrors((f) => (f.title || f.date ? { ...f, title: '', date: '' } : f))
        if (version.current === savedVersion.current) {
          setSave('saved')
          try {
            localStorage.removeItem(backupKey(storyId))
          } catch {}
        } else setSave('dirty')
        if (status === 'published') setStatus('draft')
        return true
      }
      if (r.status === 0) setSave('offline')
      else if (r.status === 401) setSave('signedOut')
      else setSave('error')
      setSaveError(r.error)
      if (r.field) setFieldErrors((f) => ({ ...f, [r.field!]: r.error }))
      return false
    })()
    inFlight.current = run
    const ok = await run
    inFlight.current = null
    return ok
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storyId, status])

  const change = useCallback(
    (patch: Partial<Draft>) => {
      if (readOnly) return
      setDraft((d) => {
        const next = { ...d, ...patch }
        draftRef.current = next
        try {
          localStorage.setItem(backupKey(storyId), JSON.stringify({ at: new Date().toISOString(), draft: next }))
        } catch {}
        return next
      })
      version.current += 1
      setSave((s) => (s === 'signedOut' ? s : 'dirty'))
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => void saveNow(), AUTOSAVE_MS)
    },
    [readOnly, saveNow, storyId],
  )

  // A copy left on this device that is newer than the saved one: offer it back.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(backupKey(storyId))
      if (!raw) return
      const b = JSON.parse(raw) as { at: string; draft: Draft }
      const same =
        b?.draft &&
        b.draft.title === state.revision.title &&
        sameBody(b.draft.body, state.revision.body_doc) &&
        JSON.stringify(b.draft.links) === JSON.stringify(state.revision.links) &&
        JSON.stringify(b.draft.date) === JSON.stringify(state.revision.date) &&
        b.draft.category === (state.revision.category ?? '') &&
        b.draft.family === state.revision.is_family_story &&
        JSON.stringify(b.draft.photos.map(photoWords)) === JSON.stringify(state.photos.map(photoWords))
      if (b?.draft && !same && new Date(b.at) > new Date(state.revision.updated_at)) setRestore(b)
      else if (same) localStorage.removeItem(backupKey(storyId))
      else localStorage.removeItem(backupKey(storyId))
    } catch {}
  }, [storyId, state.revision.updated_at])

  // Unsaved work: warn before the tab closes or a link is followed.
  const dirty = save !== 'saved'
  useEffect(() => {
    if (!dirty) return
    const beforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.('a[href]') as HTMLAnchorElement | null
      if (!a || a.target === '_blank' || e.defaultPrevented) return
      if (!window.confirm('Your latest changes are not saved yet. Leave anyway? A copy stays on this device.')) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    window.addEventListener('beforeunload', beforeUnload)
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('beforeunload', beforeUnload)
      document.removeEventListener('click', onClick, true)
    }
  }, [dirty])

  // Keep retrying quietly after a dropped connection.
  useEffect(() => {
    if (save !== 'offline' && save !== 'error') return
    const t = setTimeout(() => void saveNow(), 8000)
    const online = () => void saveNow()
    window.addEventListener('online', online)
    return () => {
      clearTimeout(t)
      window.removeEventListener('online', online)
    }
  }, [save, saveNow])

  const onEditorReady = useCallback((e: Editor) => {
    editorRef.current = e
  }, [])

  // --- Photos -------------------------------------------------------------------------------
  function photoAdded(photo: DraftPhoto, replacing?: string) {
    const current = draftRef.current.photos
    if (replacing) {
      const old = current.find((p) => p.id === replacing)
      const merged: DraftPhoto = old
        ? { ...photo, caption: old.caption, alt_text: old.alt_text, photo_date: old.photo_date, attribution: old.attribution, is_cover: old.is_cover }
        : photo
      removePhotoNodes(editorRef.current, replacing, photo.id)
      change({ photos: current.map((p) => (p.id === replacing ? merged : p)), body: (editorRef.current?.getJSON() as StoryDoc) ?? draftRef.current.body })
      void api(`/photos/${replacing}`, 'DELETE')
      return
    }
    change({ photos: [...current, { ...photo, is_cover: current.length === 0 }] })
  }
  function photoRemoved(id: string) {
    removePhotoNodes(editorRef.current, id)
    let photos = draftRef.current.photos.filter((p) => p.id !== id)
    if (photos.length && !photos.some((p) => p.is_cover)) photos = photos.map((p, i) => ({ ...p, is_cover: i === 0 }))
    change({ photos, body: (editorRef.current?.getJSON() as StoryDoc) ?? draftRef.current.body })
  }
  function placePhoto(id: string) {
    insertPhoto(editorRef.current, id)
    document.querySelector('.rsEditorSurface')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  // --- Preview and sending -------------------------------------------------------------------
  const all = useMemo(() => [...places, ...events, ...histories], [places, events, histories])
  const previewStory = useMemo<ReaderStory>(() => {
    const ready = draft.photos.filter((p) => p.preview)
    const photos: PublicPhoto[] = ready.map((p) => ({
      id: p.id,
      src: p.preview!,
      thumb: p.thumb ?? p.preview!,
      caption: p.caption,
      alt: p.alt_text,
      photoDate: p.photo_date,
      attribution: p.attribution,
      width: p.width,
      height: p.height,
    }))
    const body = sanitizeDoc(draft.body, { mediaIds: new Set(photos.map((p) => p.id)) })
    const date = dateCheck.date ?? parseDate(lastGoodDate.current).date!
    const coverId = draft.photos.find((p) => p.is_cover)?.id
    return {
      id: storyId,
      slug: '',
      title: draft.title.trim(),
      excerpt: makeExcerpt(body),
      body,
      category: (draft.category || null) as ReaderStory['category'],
      dateLabel: date.date_label,
      datePrecision: date.date_precision,
      dateStart: date.date_start,
      dateEnd: date.date_end,
      isFamilyStory: draft.family,
      byline,
      publishedAt: null,
      updatedAt: null,
      cover: photos.find((p) => p.id === coverId) ?? null,
      photos,
      links: draft.links.flatMap((l) => {
        const o = all.find((x) => x.entity_type === l.entity_type && x.entity_id === l.entity_id)
        return o ? [{ ...l, label: o.label, href: o.href }] : []
      }),
    }
  }, [draft, dateCheck.date, byline, storyId, all])

  const problems = readiness({
    title: draft.title,
    body_doc: draft.body,
    media: draft.photos.map((p) => ({ ...p })),
  })
  const words = wordCount(draft.body)

  async function send() {
    setSubmitError('')
    if (problems.length) {
      setFieldErrors(Object.fromEntries(problems.map((p) => [p.field, p.message])))
      return setSubmitError('A few things need a look before you send: ' + problems.map((p) => p.message).join(' '))
    }
    if (!consent) return setSubmitError('Please read and tick the box to confirm you agree before sending.')
    setSending(true)
    const ok = await saveNow()
    if (!ok) {
      setSending(false)
      return setSubmitError('We could not save your latest changes, so nothing was sent. ' + saveError)
    }
    const r = await api(`/stories/${storyId}/submit`, 'POST', { consent: true, consent_version: consentVersion })
    setSending(false)
    if (!r.ok) {
      if (r.field) setFieldErrors((f) => ({ ...f, [r.field!]: r.error }))
      return setSubmitError(r.error)
    }
    setStatus('submitted')
    setSent(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function takeBack() {
    setReopening(true)
    const r = await api(`/stories/${storyId}/reopen`, 'POST')
    setReopening(false)
    if (!r.ok) return setSaveError(r.error)
    setStatus('draft')
    setSent(false)
  }

  const live = state.story.live
  const errors = fieldErrors

  // --- Render -------------------------------------------------------------------------------
  return (
    <div className="rsEditorPage">
      <div className="rsEditorBar">
        <div className="rsBarLeft">
          <Link href="/account/stories" className="rsLinkButton">
            <ArrowLeft size={16} aria-hidden /> My stories
          </Link>
          {from && (
            <Link href={from} className="rsLinkButton" data-back-to={from}>
              Back to the page you came from
            </Link>
          )}
          <SaveIndicator state={save} savedAt={savedAt} message={saveError} />
        </div>
        <div className="rsActions" style={{ margin: 0 }}>
          {!readOnly && (
            <button type="button" className="rsQuiet rsSmall" onClick={() => void saveNow()} disabled={save === 'saving' || save === 'saved'}>
              Save now
            </button>
          )}
          <button type="button" className="rsQuiet rsSmall" aria-pressed={mode === 'preview'} onClick={() => setMode((m) => (m === 'write' ? 'preview' : 'write'))}>
            {mode === 'write' ? (
              <>
                <Eye size={16} aria-hidden /> Preview
              </>
            ) : (
              <>
                <PenLine size={16} aria-hidden /> Back to writing
              </>
            )}
          </button>
        </div>
      </div>

      {sent && (
        <div className="rsSuccess rsSentPanel" role="status" tabIndex={-1}>
          <h1 style={{ fontSize: 34 }}>Thank you. Your story is on its way.</h1>
          <p>
            One of the project’s editors will read it, usually within a week. If anything needs to change, such as a private
            name, they will send it back with a note. You will see its progress in My stories.
          </p>
          <div className="rsActions">
            <Link className="rsButton" href="/account/stories">Go to My stories</Link>
            <button type="button" className="rsQuiet" onClick={() => void takeBack()} disabled={reopening}>
              Take it back to edit
            </button>
          </div>
        </div>
      )}

      {restore && !readOnly && (
        <div className="rsNote" role="alert" style={{ marginBottom: 22 }}>
          <p>
            This device has changes from {timeOf(restore.at)} that were not saved to your account. Do you want them back?
          </p>
          <div className="rsActions">
            <button
              type="button"
              className="rsButton rsSmall"
              onClick={() => {
                editorRef.current?.commands.setContent(restore.draft.body)
                change({ ...restore.draft, photos: draft.photos.map((p) => ({ ...p, ...(restore.draft.photos.find((x) => x.id === p.id) ?? {}), preview: p.preview, thumb: p.thumb })) })
                setRestore(null)
              }}
            >
              Restore my changes
            </button>
            <button
              type="button"
              className="rsQuiet rsSmall"
              onClick={() => {
                localStorage.removeItem(backupKey(storyId))
                setRestore(null)
              }}
            >
              Keep the saved version
            </button>
          </div>
        </div>
      )}

      {status === 'submitted' && !sent && (
        <div className="rsNote" style={{ marginBottom: 22 }}>
          <p>
            <strong>This story is waiting for an editor.</strong> You can read it here. To change something, take it back first;
            you can send it again when you are ready.
          </p>
          <button type="button" className="rsButton rsSmall" onClick={() => void takeBack()} disabled={reopening}>
            Take it back to edit
          </button>
        </div>
      )}
      {state.revision.editor_note && status === 'changes_requested' && (
        <div className="rsNote rsEditorNote" style={{ marginBottom: 22 }}>
          <p className="rsLabel">A note from the editors</p>
          <p style={{ whiteSpace: 'pre-wrap' }}>{state.revision.editor_note}</p>
        </div>
      )}
      {live && !readOnly && (
        <p className="rsHint" style={{ marginBottom: 18 }}>
          Your story is published. The public version stays as it is until an editor reads these changes.
        </p>
      )}

      {mode === 'preview' ? (
        <div className="rsPreviewFrame">
          <div className="rsPreviewBanner">
            <span>Preview: this is exactly how your story will look once it is published.</span>
            <button type="button" onClick={() => setMode('write')}>Back to writing</button>
          </div>
          <div style={{ background: 'var(--paper)' }}>
            <ResidentStoryReader story={previewStory} preview />
          </div>
        </div>
      ) : (
        <div className="rsEditorGrid">
          <div className="rsWriting">
            <label htmlFor="rs-title" className="visually-hidden">Title</label>
            <textarea
              id="rs-title"
              rows={1}
              className="rsTitleInput"
              value={draft.title}
              maxLength={TITLE_MAX}
              readOnly={readOnly}
              placeholder="Give your story a title"
              aria-invalid={errors.title ? true : undefined}
              onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
              onChange={(e) => change({ title: e.target.value.replace(/\s*\n\s*/g, ' ') })}
            />
            {errors.title && <p className="rsFieldError">{errors.title}</p>}
            <RichEditor
              // The editor is remounted after Preview, so it starts from the current draft.
              initial={draftRef.current.body}
              photos={draft.photos}
              readOnly={readOnly}
              invalid={!!errors.body}
              onChange={(body) => !sameBody(body, draftRef.current.body) && change({ body })}
              onReady={onEditorReady}
            />
            <p className="rsHint" style={{ marginTop: 8 }}>
              {words} {words === 1 ? 'word' : 'words'}
              {errors.body ? <span className="rsFieldError"> · {errors.body}</span> : null}
            </p>

            {!readOnly && (
              <section className="rsSubmitBox" aria-labelledby="rs-send">
                <h2 id="rs-send" style={{ fontSize: 30 }}>{live ? 'Send your changes' : 'Send your story'}</h2>
                <p>
                  When you send it, an editor reads it before anything is public. Have a look at the{' '}
                  <button type="button" className="rsLinkButton" onClick={() => setMode('preview')}>preview</button> first.
                </p>
                <div className="rsConsent">
                  <p><strong>Before you send</strong></p>
                  <ul>
                    <li>This is my own memory, or a family story I have the right to share.</li>
                    <li>I took the photos, or I have permission to share them. I have said who took them where I know.</li>
                    <li>I have left out private details about people who are alive and have not agreed to be named.</li>
                    <li>
                      The Davis Islands Project may publish the story and photos on this site with my byline, <strong>{byline}</strong>.
                      I keep my rights, and I can ask for the story to be taken down at any time.
                    </li>
                  </ul>
                  <label className="rsCheck">
                    <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} aria-invalid={submitError && !consent ? true : undefined} />
                    I agree, and I have read the <Link href="/stories/residents/guidelines" target="_blank" className="rsLinkButton">story guidelines</Link>.
                  </label>
                </div>
                {submitError && (
                  <p className="rsAlert" role="alert">
                    <TriangleAlert size={16} aria-hidden /> {submitError}
                  </p>
                )}
                <div className="rsActions">
                  <button type="button" className="rsButton" onClick={() => void send()} disabled={sending}>
                    <Send size={18} aria-hidden /> {sending ? 'Sending…' : live ? 'Send changes for review' : 'Send for review'}
                  </button>
                </div>
              </section>
            )}
          </div>

          <aside className="rsSide" aria-label="About your story">
            <section className="rsPanel" aria-labelledby="rs-photos-h">
              <h2 id="rs-photos-h">Photos</h2>
              <PhotoManager
                storyId={storyId}
                photos={draft.photos}
                enabled={photosEnabled}
                readOnly={readOnly}
                errors={errors}
                onChange={(photos) => change({ photos })}
                onAdded={photoAdded}
                onRemoved={photoRemoved}
                onPlace={placePhoto}
              />
            </section>
            <section className="rsPanel" aria-labelledby="rs-when-h">
              <h2 id="rs-when-h" className="visually-hidden">When</h2>
              <DateField value={draft.date} label={dateCheck.date?.date_label ?? ''} error={dateCheck.error || errors.date} readOnly={readOnly} onChange={(date) => change({ date })} />
            </section>
            <section className="rsPanel" aria-labelledby="rs-where-h">
              <h2 id="rs-where-h">Places and events</h2>
              <LinkPicker
                label="Places in your story"
                hint="Streets, buildings and businesses on the island."
                options={places}
                value={draft.links}
                readOnly={readOnly}
                onChange={(links) => change({ links })}
                suggest={{ storyId }}
              />
              <LinkPicker
                label="Events"
                hint="Storms and other documented events, if your story is about one."
                options={events}
                value={draft.links}
                readOnly={readOnly}
                onChange={(links) => change({ links })}
              />
              {histories.length > 0 && (
                <LinkPicker
                  label="Island Stories"
                  hint="The site’s researched histories, if your memory belongs beside one."
                  options={histories}
                  value={draft.links}
                  readOnly={readOnly}
                  onChange={(links) => change({ links })}
                />
              )}
            </section>
            <section className="rsPanel" aria-labelledby="rs-about-h">
              <h2 id="rs-about-h">About this story</h2>
              <label className="rsField">
                Topic
                <select value={draft.category} disabled={readOnly} onChange={(e) => change({ category: e.target.value })}>
                  <option value="">Choose a topic</option>
                  {CATEGORIES.map(([k, label]) => (
                    <option key={k} value={k}>{label}</option>
                  ))}
                </select>
              </label>
              <label className="rsCheck">
                <input type="checkbox" checked={draft.family} disabled={readOnly} onChange={(e) => change({ family: e.target.checked })} />
                This is a family story, passed down to me
              </label>
              <p className="rsHint">
                Your byline: <strong data-testid="editor-byline">{byline}</strong>.{' '}
                <Link href={`/account/settings?next=${encodeURIComponent('/stories/write/' + storyId)}`} className="rsLinkButton">Change it</Link>
              </p>
            </section>
          </aside>
        </div>
      )}
    </div>
  )
}

function SaveIndicator({ state, savedAt, message }: { state: SaveState; savedAt: string; message: string }) {
  const body = {
    saved: (
      <>
        <Check size={16} aria-hidden /> Saved at {timeOf(savedAt)}
      </>
    ),
    dirty: <>Unsaved changes</>,
    saving: (
      <>
        <LoaderCircle size={16} className="rsSpin" aria-hidden /> Saving…
      </>
    ),
    error: (
      <>
        <TriangleAlert size={16} aria-hidden /> Not saved. {message} Trying again shortly.
      </>
    ),
    offline: (
      <>
        <CloudOff size={16} aria-hidden /> Offline. Your work is kept on this device and will save when you are back.
      </>
    ),
    signedOut: (
      <>
        <TriangleAlert size={16} aria-hidden /> You have been signed out. Your work is kept on this device.{' '}
        <a className="rsLinkButton" href={'/auth/sign-in?next=' + encodeURIComponent(typeof location === 'undefined' ? '/account/stories' : location.pathname)}>
          Sign in again
        </a>
      </>
    ),
  }[state]
  return (
    <span className="rsSaveState" data-state={state === 'error' || state === 'signedOut' || state === 'offline' ? 'error' : state} role="status" aria-live="polite" data-testid="save-state">
      {body}
    </span>
  )
}
