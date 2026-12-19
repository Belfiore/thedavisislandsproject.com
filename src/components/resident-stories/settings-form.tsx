'use client'
import Link from 'next/link'
import { useState } from 'react'
import { publicByline } from '@/resident-stories/byline'
import { api } from './api'
import { refreshAccount } from './account'

type Fields = {
  first_name: string
  last_name: string
  allow_pseudonym: boolean
  pseudonym: string
  residency_status: string
  years_on_island: string
}
const residency = [
  ['current', 'I live on Davis Islands now'],
  ['former', 'I used to live here'],
  ['family', 'My family lived here'],
  ['visitor', 'I visited, worked or went to school here'],
] as const

export function SettingsForm({ email, initial, next }: { email: string; initial: Fields; next: string }) {
  const [f, setF] = useState(initial)
  const [state, setState] = useState<{ kind: 'idle' | 'busy' | 'saved' } | { kind: 'error'; message: string; field?: string }>({ kind: 'idle' })
  const [removal, setRemoval] = useState({ open: false, details: '', sent: false, error: '' })
  const set = <K extends keyof Fields>(k: K, v: Fields[K]) => setF((x) => ({ ...x, [k]: v }))
  const byline = publicByline({ ...f, pseudonym: f.pseudonym || null })

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setState({ kind: 'busy' })
    const r = await api('/profile', 'PUT', { ...f, years_on_island: f.years_on_island === '' ? null : Number(f.years_on_island), residency_status: f.residency_status || null })
    if (!r.ok) return setState({ kind: 'error', message: r.error, field: r.field })
    setState({ kind: 'saved' })
    await refreshAccount()
    if (next) window.location.assign(next)
  }
  async function askRemoval(e: React.FormEvent) {
    e.preventDefault()
    const r = await api('/removal-requests', 'POST', { scope: 'account', details: removal.details })
    setRemoval((x) => ({ ...x, sent: r.ok, error: r.ok ? '' : r.error }))
  }
  const err = (field: string) => (state.kind === 'error' && state.field === field ? state.message : null)

  return (
    <div className="rsEditorGrid">
      <div>
        <form className="rsForm" onSubmit={save} noValidate>
          {state.kind === 'error' && !state.field && <p className="rsAlert" role="alert">{state.message}</p>}
          <div className="rsRow">
            <label className="rsField">
              First name
              <input autoComplete="given-name" value={f.first_name} onChange={(e) => set('first_name', e.target.value)} aria-invalid={!!err('first_name')} maxLength={60} />
              {err('first_name') && <span className="rsFieldError">{err('first_name')}</span>}
            </label>
            <label className="rsField">
              Last name
              <input autoComplete="family-name" value={f.last_name} onChange={(e) => set('last_name', e.target.value)} aria-invalid={!!err('last_name')} maxLength={80} />
              {err('last_name') && <span className="rsFieldError">{err('last_name')}</span>}
            </label>
          </div>
          <div className="rsPreviewByline" aria-live="polite">
            <span className="rsHint">Your stories appear as</span>
            <strong data-testid="byline-preview">{byline || 'Your first name and last initial'}</strong>
          </div>
          <label className="rsCheck">
            <input type="checkbox" checked={f.allow_pseudonym} onChange={(e) => set('allow_pseudonym', e.target.checked)} />
            <span>Use a pen name instead. Editors still see your real name.</span>
          </label>
          {f.allow_pseudonym && (
            <label className="rsField">
              Pen name
              <input value={f.pseudonym} onChange={(e) => set('pseudonym', e.target.value)} maxLength={40} aria-invalid={!!err('pseudonym')} />
              {err('pseudonym') && <span className="rsFieldError">{err('pseudonym')}</span>}
            </label>
          )}
          <fieldset className="rsChoices">
            <legend>Your connection to the island (optional)</legend>
            {residency.map(([value, label]) => (
              <label key={value}>
                <input type="radio" name="residency" value={value} checked={f.residency_status === value} onChange={() => set('residency_status', value)} />
                {label}
              </label>
            ))}
            <label>
              <input type="radio" name="residency" value="" checked={f.residency_status === ''} onChange={() => set('residency_status', '')} />
              Rather not say
            </label>
          </fieldset>
          <label className="rsField" style={{ maxWidth: 260 }}>
            Years on the island (optional)
            <input inputMode="numeric" value={f.years_on_island} onChange={(e) => set('years_on_island', e.target.value.replace(/\D/g, '').slice(0, 3))} aria-invalid={!!err('years_on_island')} />
            {err('years_on_island') && <span className="rsFieldError">{err('years_on_island')}</span>}
          </label>
          <p className="rsHint">Your connection and years help editors understand your story. They are never shown publicly.</p>
          <div className="rsField">
            Email
            <span style={{ fontWeight: 400 }}>{email}</span>
            <small>Private. Used only to sign you in and to tell you about your stories.</small>
          </div>
          <div className="rsActions">
            <button className="rsButton" disabled={state.kind === 'busy'}>
              {state.kind === 'busy' ? 'Saving…' : next ? 'Save and continue' : 'Save changes'}
            </button>
            {state.kind === 'saved' && <span className="rsSuccess" role="status">Saved.</span>}
          </div>
        </form>
      </div>
      <aside className="rsSide">
        <section className="rsPanel">
          <h2>Your stories</h2>
          <p>See drafts, notes from editors and published stories.</p>
          <Link className="rsQuiet rsSmall" href="/account/stories">My stories</Link>
        </section>
        <section className="rsPanel">
          <h2>Remove your account</h2>
          {removal.sent ? (
            <p className="rsSuccess" role="status">Thank you. We have your request and will remove your account and stories, then confirm by email.</p>
          ) : removal.open ? (
            <form className="rsForm" onSubmit={askRemoval}>
              <p>We will take your stories off the site and delete your account and photographs. Anything you want us to know?</p>
              <label className="rsField">
                Note (optional)
                <textarea value={removal.details} onChange={(e) => setRemoval((x) => ({ ...x, details: e.target.value }))} maxLength={2000} />
              </label>
              {removal.error && <p className="rsAlert" role="alert">{removal.error}</p>}
              <div className="rsActions">
                <button className="rsDanger rsSmall">Ask us to remove my account</button>
                <button type="button" className="rsQuiet rsSmall" onClick={() => setRemoval((x) => ({ ...x, open: false }))}>Cancel</button>
              </div>
            </form>
          ) : (
            <>
              <p>You can ask us to delete your account and everything you shared. To take down one story, use My stories.</p>
              <button type="button" className="rsQuiet rsSmall" onClick={() => setRemoval((x) => ({ ...x, open: true }))}>
                Request removal
              </button>
            </>
          )}
        </section>
      </aside>
    </div>
  )
}
