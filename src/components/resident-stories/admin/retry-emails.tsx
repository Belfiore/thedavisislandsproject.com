'use client'
// Shown on the moderation page only when some emails to contributors did not go out. One press
// sends them again and says what happened. The page is not refreshed afterwards: with nothing left
// unsent it would no longer render this box, and the editor would never see the outcome.
import { useState } from 'react'
import { api } from '../api'

type Result = { sent: number; failed: number; skipped: number; configured: boolean }

const emails = (n: number) => n + (n === 1 ? ' email' : ' emails')

export function RetryEmails({ count }: { count: number }) {
  const [left, setLeft] = useState(count)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')

  async function retry() {
    setBusy(true)
    setError('')
    const r = await api<Result>('/admin/emails', 'POST', {})
    setBusy(false)
    if (!r.ok) return setError(r.error)
    const { sent, failed, skipped, configured } = r.data
    if (!configured) return setStatus('Emails are not set up on this site, so nothing was sent.')
    const parts = [
      sent ? emails(sent) + ' sent' : '',
      failed ? emails(failed) + ' failed again' : '',
      skipped ? emails(skipped) + ' no longer needed' : '',
    ].filter(Boolean)
    setStatus(parts.length ? parts.join(', ') + '.' : 'Nothing was left to send.')
    // Failed ones can be tried again; any beyond this batch show on the next visit.
    setLeft(failed)
  }

  return (
    <div className="rsNote rsRetryEmails" data-unsent-emails={left}>
      {left > 0 && (
        <p>
          {left === count && count >= 10 ? 'At least ' : ''}
          {emails(left)} to contributors did not go out. Sending again uses the story as it is now: an email that is no
          longer true, such as “Your story is published” for a story since taken down, is dropped. Each email is tried
          at most five times.
        </p>
      )}
      {error && (
        <p className="rsAlert" role="alert">
          {error}
        </p>
      )}
      {left > 0 && (
        <div className="rsActions">
          <button type="button" className="rsButton rsSmall" onClick={() => void retry()} disabled={busy}>
            {busy ? 'Sending…' : 'Send them again'}
          </button>
        </div>
      )}
      <p className="rsHint" role="status" aria-live="polite">
        {status}
      </p>
    </div>
  )
}
