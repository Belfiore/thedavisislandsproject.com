'use client'
import { useRef, useState, type FormEvent } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Feather,
  History,
  LockKeyhole,
  Pencil,
  Trash2,
} from 'lucide-react'
import Link from 'next/link'
import { places } from '@/content/records'
import { Photo } from '@/components/archive'
import { community, message, useCollection } from './client'
import type { Submission, Draft } from './types'
import './community.css'

export function Contribute({
  initialPlace,
  initialKind,
}: {
  initialPlace: string
  initialKind: Draft['kind']
}) {
  const blank: Draft = {
    placeId: initialPlace,
    kind: initialKind,
    body: '',
    byline: '',
    when: '',
    source: '',
    consent: false,
  }
  const [draft, set] = useState<Draft>(blank)
  const [editing, edit] = useState<Submission>()
  const [done, finish] = useState<Submission>()
  const [busy, sending] = useState(false)
  const [error, warn] = useState('')
  const [confirm, setConfirm] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const { data, problem, refresh } = useCollection<{ items: Submission[] }>('mine')
  const place = places.find((p) => p.id === draft.placeId)
  const correction = draft.kind === 'correction'
  function patch(value: Partial<Draft>) {
    set((d) => ({ ...d, ...value }))
    warn('')
  }
  function reset(item?: Submission) {
    finish(undefined)
    edit(item)
    warn('')
    setConfirm('')
    if (item) {
      const { placeId, kind, body, when, byline, source } = item
      set({ placeId, kind, body, when, byline, source, consent: false })
    } else set(blank)
    requestAnimationFrame(() => heading.current?.focus())
  }
  async function send(e: FormEvent) {
    e.preventDefault()
    sending(true)
    warn('')
    try {
      const result = await community<{ item: Submission }>(editing ? 'edit' : 'submit', {
        ...draft,
        id: editing?.id,
        version: editing?.version,
      })
      finish(result.item)
      edit(undefined)
      refresh()
      requestAnimationFrame(() => heading.current?.focus())
    } catch (e) {
      warn(message(e))
    } finally {
      sending(false)
    }
  }
  async function remove(id: string) {
    sending(true)
    warn('')
    try {
      await community('withdraw', { id })
      if (editing?.id === id || done?.id === id) reset()
      setConfirm('')
      refresh()
    } catch (e) {
      warn(message(e))
    } finally {
      sending(false)
    }
  }
  if (problem?.status === 403)
    return (
      <section className="wrap communityPage">
        <p className="eyebrow">Community archive</p>
        <h1>Submissions are closed</h1>
        <p className="deck">
          Memories and corrections are available for local review only. You can still explore the
          photographs and place records.
        </p>
        <div className="actions">
          <Link className="primary" href="/archive">
            Photo archive
          </Link>
          <Link className="secondary" href="/places">
            Places
          </Link>
        </div>
      </section>
    )
  return (
    <div className="wrap communityPage">
      <div className="contributeGrid">
        <section>
          <p className="eyebrow">Community archive</p>
          <h1 tabIndex={-1} ref={heading}>
            {done
              ? 'Sent for review'
              : editing
                ? 'Edit your contribution'
                : correction
                  ? 'Suggest a correction'
                  : 'Share a memory'}
          </h1>
          {done ? (
            <div className="receipt" role="status">
              <Check size={32} />
              <p className="deck">Thank you for adding to the record of {place?.name}.</p>
              <p>
                {correction
                  ? 'An editor can review your evidence privately. Suggestions never change a date automatically.'
                  : 'Your memory stays private until an editor approves it.'}{' '}
                You can make changes or withdraw it below in this browser.
              </p>
              <div className="actions">
                <Link className="primary" href={'/places/' + place?.slug}>
                  Visit the place <ArrowRight size={17} />
                </Link>
                <button className="secondary" onClick={() => reset()}>
                  Start another
                </button>
              </div>
            </div>
          ) : (
            <>
              {!editing && (
                <div className="switches" role="group" aria-label="Contribution type">
                  <button
                    aria-pressed={!correction}
                    onClick={() => patch({ kind: 'memory', source: '', consent: false })}
                  >
                    <Feather size={17} />
                    Memory
                  </button>
                  <button
                    aria-pressed={correction}
                    onClick={() => patch({ kind: 'correction', byline: '', consent: false })}
                  >
                    <History size={17} />
                    Correction
                  </button>
                </div>
              )}
              <form className="paperForm" onSubmit={send}>
                <label>
                  Which place is this about?
                  <select
                    required
                    value={draft.placeId}
                    onChange={(e) => patch({ placeId: e.target.value })}
                    disabled={!!editing}
                  >
                    <option value="">Choose a place</option>
                    {places.map((p) => (
                      <option value={p.id} key={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {correction ? 'What should we check?' : 'What do you remember?'}
                  <textarea
                    required
                    minLength={10}
                    maxLength={3000}
                    rows={5}
                    value={draft.body}
                    onChange={(e) => patch({ body: e.target.value })}
                    placeholder={
                      correction
                        ? 'Tell us which detail might be wrong and what you found.'
                        : 'Start with a moment that comes to mind…'
                    }
                  />
                </label>
                <small className="hint">
                  Keep private details and contact information out of your note. {draft.body.length}{' '}
                  / 3,000
                </small>
                <div className="formPair">
                  <label>
                    When? <span>Optional</span>
                    <input
                      value={draft.when}
                      onChange={(e) => patch({ when: e.target.value })}
                      maxLength={60}
                      placeholder="Around the 1970s"
                    />
                  </label>
                  {correction ? (
                    <label>
                      Source link <span>Optional</span>
                      <input
                        type="url"
                        maxLength={1000}
                        value={draft.source}
                        onChange={(e) => patch({ source: e.target.value })}
                        placeholder="https://…"
                      />
                    </label>
                  ) : (
                    <label>
                      Display name <span>Optional</span>
                      <input
                        value={draft.byline}
                        onChange={(e) => patch({ byline: e.target.value })}
                        maxLength={60}
                        placeholder="Anonymous"
                      />
                    </label>
                  )}
                </div>
                <label className="permission">
                  <input
                    type="checkbox"
                    required
                    checked={draft.consent}
                    onChange={(e) => patch({ consent: e.target.checked })}
                  />
                  {correction
                    ? 'I agree to share this suggestion privately with the editor.'
                    : 'This is my own memory. I agree to publish it with the display name above, or anonymously if blank, after review.'}
                </label>
                {editing && (
                  <p>Edits return to the review queue. Previously published text will be hidden.</p>
                )}
                <div className="actions">
                  <button className="primary" disabled={busy}>
                    {busy ? 'Saving…' : editing ? 'Resubmit for review' : 'Send for review'}{' '}
                    <ArrowRight size={18} />
                  </button>
                  {editing && (
                    <button type="button" className="secondary" onClick={() => reset()}>
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </>
          )}
          {error && (
            <p role="alert" className="errorNote">
              {error}
            </p>
          )}
        </section>
        <aside>
          {(!place || place.photo) && <Photo id={place?.photo ?? 7769} />}
          <div className="localNote">
            <LockKeyhole size={19} />
            <div>
              <b>Local preview</b>
              <p>
                Contributions stay on this computer. Manage yours in this browser for up to a year.
                Clearing cookies removes your access, so withdraw first if you want to delete a
                submission.
              </p>
            </div>
          </div>
        </aside>
      </div>
      <section className="myNotes">
        <h2>Your contributions</h2>
        {problem ? (
          <p>
            {problem.message}{' '}
            <button className="textlink" onClick={refresh}>
              Try again
            </button>
          </p>
        ) : !data ? (
          <p>Checking this browser…</p>
        ) : !data.items.length ? (
          <p>No contributions from this browser yet.</p>
        ) : (
          data.items.map((m) => (
            <article key={m.id}>
              <p className="eyebrow">
                {m.kind === 'correction' ? 'Correction' : 'Memory'} ·{' '}
                {m.status === 'approved' && m.kind === 'correction' ? 'Reviewed' : m.status}
              </p>
              <h3>
                <Link href={'/places/' + places.find((p) => p.id === m.placeId)?.slug}>
                  {places.find((p) => p.id === m.placeId)?.name} <ArrowUpRight size={20} />
                </Link>
              </h3>
              <p className="noteBody">{m.body}</p>
              <small>{[m.byline, m.when].filter(Boolean).join(' · ')}</small>
              <div className="actions">
                {confirm === m.id ? (
                  <>
                    <b>Delete this contribution permanently?</b>
                    <button
                      disabled={busy}
                      className="secondary danger"
                      onClick={() => remove(m.id)}
                    >
                      Yes, delete
                    </button>
                    <button className="secondary" onClick={() => setConfirm('')}>
                      Cancel
                    </button>
                  </>
                ) : (
                  <>
                    <button className="secondary" disabled={busy} onClick={() => reset(m)}>
                      <Pencil size={16} />
                      Edit
                    </button>
                    <button className="secondary" disabled={busy} onClick={() => setConfirm(m.id)}>
                      <Trash2 size={17} />
                      Withdraw
                    </button>
                  </>
                )}
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  )
}
