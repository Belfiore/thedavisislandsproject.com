'use client'
import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { ArrowUpRight, Check, LockKeyhole, LogOut, RefreshCw } from 'lucide-react'
import { places, sources } from '@/content/records'
import type { Revision, Submission } from './types'
import { community, message, useCollection } from './client'
import './community.css'
type ReviewData = { items: Submission[]; revisions: Revision[] }
type Mode = 'Pending' | 'Reviewed' | 'Key dates'
export function Review() {
  const { data, problem, refresh } = useCollection<ReviewData>('review')
  const [mode, select] = useState<Mode>('Pending')
  const [record, choose] = useState(places[0].id)
  const [busy, setBusy] = useState(false)
  const [status, notice] = useState('')
  const [error, warn] = useState('')
  const pending = data?.items.filter((s) => s.status === 'pending') ?? []
  async function post(action: string, body: object, info: string) {
    notice('')
    warn('')
    setBusy(true)
    try {
      await community(action, body)
      notice(info)
      refresh()
    } catch (e) {
      warn(message(e))
      refresh()
    } finally {
      setBusy(false)
    }
  }
  if (!data) {
    if (!problem) return <p>Checking access…</p>
    if (problem.status !== 401)
      return (
        <p>
          {problem.message}{' '}
          <button className="textlink" onClick={refresh}>
            Retry
          </button>
        </p>
      )
    return (
      <form
        className="paperForm unlock"
        onSubmit={(e) => {
          e.preventDefault()
          const key = new FormData(e.currentTarget).get('key')
          e.currentTarget.reset()
          post('login', { key }, '')
        }}
      >
        <p>
          Run <code>npm run editor:key</code> in the project terminal to get your private key. This
          session ends after one hour or a server restart.
        </p>
        <label>
          Editor key
          <input type="password" name="key" autoComplete="off" required maxLength={128} />
        </label>
        {error && (
          <p className="errorNote" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy}>
          <LockKeyhole size={18} />
          Sign in
        </button>
      </form>
    )
  }
  const shown = mode === 'Pending' ? pending : data.items.filter((s) => s.status !== 'pending')
  return (
    <>
      <div className="editorTools">
        <div className="switches">
          {(['Pending', 'Reviewed', 'Key dates'] as const).map((t) => (
            <button
              key={t}
              aria-pressed={mode === t}
              onClick={() => {
                select(t)
                notice('')
                warn('')
              }}
            >
              {t}
              {t === 'Pending' ? ' (' + pending.length + ')' : ''}
            </button>
          ))}
        </div>
        <div>
          <button aria-label="Refresh" className="secondary" onClick={refresh}>
            <RefreshCw size={18} />
          </button>
          <button disabled={busy} className="secondary" onClick={() => post('logout', {}, '')}>
            <LogOut size={18} />
            Sign out
          </button>
        </div>
      </div>
      {status && (
        <p className="notice" role="status">
          {status}
        </p>
      )}
      {error && (
        <p role="alert" className="errorNote">
          {error}
        </p>
      )}
      {mode === 'Key dates' ? (
        <Dates
          placeId={record}
          choose={choose}
          revisions={data.revisions}
          busy={busy}
          post={post}
        />
      ) : (
        <>
          <p className="reviewHelp">
            Check consent, attribution and privacy before publishing. Corrections stay private.
            Update key dates separately after checking the evidence.
          </p>
          {shown.length === 0 && (
            <p className="deck">
              {mode === 'Pending'
                ? 'No contributions are waiting for review.'
                : 'No decisions yet.'}
            </p>
          )}
          <div className="myNotes reviewList">
            {shown.map((m) => {
              const p = places.find((p) => p.id === m.placeId)!
              function decide(status: 'approved' | 'declined') {
                post(
                  'moderate',
                  { id: m.id, version: m.version, status },
                  status === 'declined'
                    ? 'Contribution kept private.'
                    : m.kind === 'memory'
                      ? 'Memory published on the place page.'
                      : 'Suggestion reviewed. No public text has changed.',
                )
              }
              return (
                <article key={m.id}>
                  <p className="eyebrow">
                    {m.kind} · {m.status} · v{m.version}
                  </p>
                  <h3>
                    <Link href={'/places/' + p.slug}>
                      {p.name} <ArrowUpRight size={18} />
                    </Link>
                  </h3>
                  <p>{[m.byline || 'Anonymous', m.when].filter(Boolean).join(' · ')}</p>
                  <p className="noteBody">{m.body}</p>
                  {m.source && (
                    <a className="textlink" href={m.source} target="_blank" rel="noreferrer">
                      Source · {new URL(m.source).hostname} <ArrowUpRight size={16} />
                    </a>
                  )}
                  <div className="actions">
                    {m.status !== 'approved' && (
                      <button
                        disabled={busy}
                        className="primary"
                        onClick={() => decide('approved')}
                      >
                        <Check size={17} />
                        {m.kind === 'memory' ? 'Publish memory' : 'Mark reviewed'}
                      </button>
                    )}
                    {m.status !== 'declined' && (
                      <button
                        disabled={busy}
                        className="secondary danger"
                        onClick={() => decide('declined')}
                      >
                        {m.kind === 'memory' && m.status === 'approved' ? 'Unpublish' : 'Decline'}
                      </button>
                    )}
                    {m.kind === 'correction' && (
                      <button
                        className="secondary"
                        onClick={() => {
                          choose(p.id)
                          select('Key dates')
                        }}
                      >
                        Check dates
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        </>
      )}
    </>
  )
}
type EditorProps = {
  placeId: string
  choose: (id: string) => void
  revisions: Revision[]
  busy: boolean
  post: (action: string, body: object, info: string) => void
}
function Dates({ placeId, choose, revisions, busy, post }: EditorProps) {
  const p = places.find((p) => p.id === placeId)!
  const [event, change] = useState('')
  const entry = p.dates.find((d) => d[3] === event) ?? p.dates[0]
  const [date, text, source, eventId] = entry
  const changes = revisions.filter((r) => r.placeId === placeId && r.eventId === eventId)
  const current = changes[0]
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fields = Object.fromEntries(new FormData(e.currentTarget))
    post(
      'revise',
      { ...fields, placeId, eventId, previousId: current?.id ?? '' },
      'Published the revision on the place page. Earlier entries remain available.',
    )
  }
  return (
    <div className="dateEditor">
      <div className="paperForm">
        <label>
          Place
          <select
            value={placeId}
            onChange={(e) => {
              choose(e.target.value)
              change('')
            }}
          >
            {places.map((p) => (
              <option value={p.id} key={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Entry
          <select value={eventId} onChange={(e) => change(e.target.value)}>
            {p.dates.map(([y, t, , id]) => (
              <option key={id} value={id}>
                {y} · {t}
              </option>
            ))}
          </select>
        </label>
        <form key={eventId + (current?.id ?? '')} onSubmit={save} className="paperForm">
          <label>
            Date label
            <input name="date" maxLength={60} defaultValue={current?.date ?? date} required />
          </label>
          <label>
            Description
            <textarea
              rows={4}
              name="text"
              minLength={5}
              maxLength={500}
              defaultValue={current?.text ?? text}
              required
            />
          </label>
          <label>
            Evidence link
            <input
              name="source"
              type="url"
              placeholder="https://…"
              defaultValue={current?.source ?? sources[source][1]}
              required
            />
          </label>
          <label>
            Reason for this revision <span>Private</span>
            <textarea name="reason" minLength={5} maxLength={500} rows={2} required />
          </label>
          <button disabled={busy} className="primary">
            Publish revision
          </button>
        </form>
      </div>
      <section>
        <h2>Entry history</h2>
        <p>
          Changes appear under Key dates on the{' '}
          <Link className="textlink" href={'/places/' + p.slug}>
            place page
          </Link>
          . Map dates and stories need a separate evidence review.
        </p>
        {changes.map((r) => (
          <article key={r.id}>
            <b>{r.date}</b>
            <p>{r.text}</p>
            <small>
              {r.createdAt.slice(0, 10)} · {r.reason}
            </small>
            <a className="inlineSource" href={r.source} target="_blank" rel="noreferrer">
              Source <ArrowUpRight size={13} />
            </a>
          </article>
        ))}
        <article>
          <b>Original · {date}</b>
          <p>{text}</p>
          <a className="inlineSource" href={sources[source][1]} target="_blank" rel="noreferrer">
            Source <ArrowUpRight size={13} />
          </a>
        </article>
      </section>
    </div>
  )
}
