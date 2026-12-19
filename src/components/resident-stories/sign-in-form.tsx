'use client'
// Passwordless sign-in and account creation. One email field (plus names when creating an
// account), a live preview of the public byline, then "check your email" with a six-digit code
// box for anyone whose link opens on another device. Typed details are kept in this tab's session
// storage, so leaving to read the email loses nothing.
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { Mail } from 'lucide-react'
import { defaultByline, publicByline } from '@/resident-stories/byline'

type Mode = 'sign-in' | 'create'
type Fields = { email: string; first_name: string; last_name: string; allow_pseudonym: boolean; pseudonym: string }
const blank: Fields = { email: '', first_name: '', last_name: '', allow_pseudonym: false, pseudonym: '' }
const KEY = 'dip-rs-signin'

export function SignInForm({ mode, next, context, problem }: { mode: Mode; next: string; context: string | null; problem: string | null }) {
  const [fields, setFields] = useState<Fields>(blank)
  const [error, setError] = useState<{ message: string; field?: string } | null>(problem ? { message: problem } : null)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState<{ email: string; fixture?: { link: string; code: string } } | null>(null)
  const [code, setCode] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
      if (saved) setFields({ ...blank, ...saved })
    } catch {}
  }, [])
  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(fields))
    } catch {}
  }, [fields])
  useEffect(() => {
    if (sent) heading.current?.focus()
  }, [sent])

  const set = <K extends keyof Fields>(k: K, v: Fields[K]) => setFields((f) => ({ ...f, [k]: v }))
  const byline = publicByline({ ...fields, pseudonym: fields.pseudonym || null }) || 'Your first name and last initial'
  const switchHref = (m: Mode) => '/auth/sign-in?' + new URLSearchParams({ ...(m === 'create' ? { mode: 'create' } : {}), next }).toString()

  async function send(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const res = await fetch('/api/resident-stories/auth/sign-in', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...fields, mode, next }),
    }).catch(() => null)
    setBusy(false)
    const data = res ? await res.json().catch(() => ({})) : {}
    if (!res || !res.ok) return setError({ message: data.error ?? 'We could not reach the site. Check your connection and try again.', field: data.field })
    setSent({ email: fields.email.trim().toLowerCase(), fixture: data.fixture })
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const res = await fetch('/api/resident-stories/auth/verify', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: sent!.email, code, next }),
    }).catch(() => null)
    const data = res ? await res.json().catch(() => ({})) : {}
    if (!res || !res.ok) {
      setBusy(false)
      return setError({ message: data.error ?? 'That did not work. Please try again.', field: 'code' })
    }
    try {
      sessionStorage.removeItem(KEY)
    } catch {}
    window.location.assign(data.next ?? next)
  }

  const err = (field: string) => (error?.field === field ? error.message : null)

  if (sent)
    return (
      <div className="rsForm" aria-live="polite">
        <h2 ref={heading} tabIndex={-1} style={{ fontSize: 34 }}>
          <Mail size={28} aria-hidden /> Check your email
        </h2>
        <p className="rsLede">
          We sent a sign-in link to <strong>{sent.email}</strong>. Open the email and choose the link. It works once and
          lasts one hour.
        </p>
        <p>If the email opens on another phone or computer, type the six-digit code from the same email here instead.</p>
        {sent.fixture && (
          <div className="rsNote" data-testid="fixture-email">
            <strong>Test mode.</strong> No email was sent. <a href={sent.fixture.link}>Open the sign-in link</a> or use
            code <code>{sent.fixture.code}</code>.
          </div>
        )}
        <form className="rsForm" onSubmit={verify} noValidate>
          <label className="rsField">
            Six-digit code
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              aria-invalid={!!err('code')}
              aria-describedby={err('code') ? 'code-error' : undefined}
              maxLength={10}
            />
            {err('code') && <span className="rsFieldError" id="code-error">{err('code')}</span>}
          </label>
          <div className="rsActions">
            <button className="rsButton" disabled={busy || code.replace(/\s/g, '').length < 6}>
              {busy ? 'Checking…' : 'Sign in with code'}
            </button>
            <button type="button" className="rsQuiet" onClick={() => setSent(null)}>
              Use a different email
            </button>
          </div>
        </form>
        <p className="rsHint">No email after a few minutes? Check your spam or junk folder, then try again.</p>
      </div>
    )

  return (
    <div className="rsEditorGrid">
      <form className="rsForm" onSubmit={send} noValidate>
        {context && (
          <p className="rsNote">
            You came from <strong>{context}</strong>. We will bring you back to it after you sign in.
          </p>
        )}
        {error && !error.field && <p className="rsAlert" role="alert">{error.message}</p>}
        {mode === 'create' && (
          <>
            <div className="rsRow">
              <label className="rsField">
                First name
                <input
                  autoComplete="given-name"
                  value={fields.first_name}
                  onChange={(e) => set('first_name', e.target.value)}
                  aria-invalid={!!err('first_name')}
                  required
                  maxLength={60}
                />
                {err('first_name') && <span className="rsFieldError">{err('first_name')}</span>}
              </label>
              <label className="rsField">
                Last name
                <input
                  autoComplete="family-name"
                  value={fields.last_name}
                  onChange={(e) => set('last_name', e.target.value)}
                  aria-invalid={!!err('last_name')}
                  required
                  maxLength={80}
                />
                {err('last_name') && <span className="rsFieldError">{err('last_name')}</span>}
              </label>
            </div>
            <div>
              <p className="rsHint" id="byline-help">
                Your full last name stays private. Stories show your first name and last initial.
              </p>
              <div className="rsPreviewByline" aria-live="polite" aria-describedby="byline-help">
                <span className="rsHint">Your stories will appear as</span>
                <strong data-testid="byline-preview">{byline}</strong>
              </div>
            </div>
            <label className="rsCheck">
              <input type="checkbox" checked={fields.allow_pseudonym} onChange={(e) => set('allow_pseudonym', e.target.checked)} />
              <span>
                Use a pen name instead
                <small className="rsHint" style={{ display: 'block' }}>
                  For example “Island kid, 1960s”. Editors still see your real name.
                </small>
              </span>
            </label>
            {fields.allow_pseudonym && (
              <label className="rsField">
                Pen name
                <input value={fields.pseudonym} onChange={(e) => set('pseudonym', e.target.value)} maxLength={40} aria-invalid={!!err('pseudonym')} />
                {err('pseudonym') && <span className="rsFieldError">{err('pseudonym')}</span>}
                <small>If you leave this empty we use {defaultByline(fields.first_name, fields.last_name) || 'your first name and last initial'}.</small>
              </label>
            )}
          </>
        )}
        <label className="rsField">
          Email
          <input
            type="email"
            autoComplete="email"
            inputMode="email"
            value={fields.email}
            onChange={(e) => set('email', e.target.value)}
            aria-invalid={!!err('email')}
            required
            maxLength={320}
          />
          {err('email') && <span className="rsFieldError">{err('email')}</span>}
          <small>We never show your email. We use it only to sign you in and to tell you when your story is published.</small>
        </label>
        <div className="rsActions">
          <button className="rsButton" disabled={busy}>
            {busy ? 'Sending…' : mode === 'create' ? 'Create account and email me a link' : 'Email me a sign-in link'}
          </button>
        </div>
        <p>
          {mode === 'create' ? (
            <>
              Already have an account? <Link href={switchHref('sign-in')} className="rsLinkButton">Sign in</Link>
            </>
          ) : (
            <>
              New here? <Link href={switchHref('create')} className="rsLinkButton">Create an account</Link>
            </>
          )}
        </p>
      </form>
      <aside className="rsWhy">
        <h2>Why an account?</h2>
        <ul>
          <li>Save your story as you write, and finish it another day.</li>
          <li>Add photographs and keep them private until an editor publishes them.</li>
          <li>Edit or take down your story whenever you like.</li>
          <li>Get a note from our editors if something needs a change.</li>
        </ul>
        <p style={{ marginTop: 14 }}>
          There is no password to remember. Each time, we email you a link. Reading stories and looking at photographs
          never needs an account.
        </p>
        <p style={{ marginTop: 14 }}>
          <Link className="rsLinkButton" href="/stories/residents/guidelines">How we handle your stories and privacy</Link>
        </p>
      </aside>
    </div>
  )
}
