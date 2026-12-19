'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { DashboardItem } from '@/resident-stories/service'
import { api } from './api'

const when = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })

export function MyStories({ items }: { items: DashboardItem[] }) {
  const router = useRouter()
  const [confirm, setConfirm] = useState<{ id: string; kind: 'withdraw' | 'discard' } | null>(null)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  async function act() {
    if (!confirm) return
    setBusy(true)
    const r = confirm.kind === 'withdraw' ? await api(`/stories/${confirm.id}/withdraw`, 'POST', {}) : await api(`/stories/${confirm.id}`, 'DELETE')
    setBusy(false)
    setConfirm(null)
    setMessage(r.ok ? { ok: true, text: confirm.kind === 'withdraw' ? 'Your story has been taken down.' : 'Your draft has been deleted.' } : { ok: false, text: r.error })
    router.refresh()
  }

  if (!items.length)
    return (
      <div className="rsNote" style={{ marginTop: 30, maxWidth: 720 }}>
        <p>You have not started a story yet. Any memory is welcome: a house, a shop, a storm, a summer, a person.</p>
      </div>
    )

  return (
    <>
      {message && <p className={message.ok ? 'rsSuccess' : 'rsAlert'} role="status" style={{ marginTop: 22, maxWidth: 920 }}>{message.text}</p>}
      <ul className="rsDash" aria-label="Your stories">
        {items.map((s) => (
          <li key={s.id} className="rsDashItem" data-story-id={s.id}>
            <span className="rsStatus" data-tone={s.label.tone}>{s.label.label}</span>
            <h2>{s.title}</h2>
            <p className="rsMuted">{s.label.detail}</p>
            {s.editorNote && (s.label.tone === 'action' || s.status === 'declined') && (
              <div className="rsNote">
                <strong>Note from the editors:</strong> {s.editorNote}
              </div>
            )}
            <p className="rsHint">
              Last changed {when(s.updatedAt)}
              {s.photoCount ? ` · ${s.photoCount} photo${s.photoCount === 1 ? '' : 's'}` : ''}
            </p>
            <div className="rsActions">
              {s.canEdit && (
                <Link className="rsButton rsSmall" href={`/stories/write/${s.id}`}>
                  {s.status === 'published' ? 'Edit story' : s.status === 'submitted' ? 'Open' : 'Continue writing'}
                </Link>
              )}
              {s.slug && (
                <Link className="rsQuiet rsSmall" href={`/stories/residents/${s.slug}`}>
                  View published story
                </Link>
              )}
              {s.canDiscard && (
                <button type="button" className="rsQuiet rsSmall" onClick={() => setConfirm({ id: s.id, kind: 'discard' })}>
                  Delete draft
                </button>
              )}
              {!s.canDiscard && s.canWithdraw && (
                <button type="button" className="rsQuiet rsSmall" onClick={() => setConfirm({ id: s.id, kind: 'withdraw' })}>
                  Withdraw story
                </button>
              )}
            </div>
            {confirm?.id === s.id && (
              <div className="rsNote" role="alertdialog" aria-label="Please confirm">
                <p style={{ marginBottom: 12 }}>
                  {confirm.kind === 'withdraw'
                    ? 'This takes the story off the site straight away and removes its photographs from public view. You can write to us if you change your mind.'
                    : 'This deletes the draft and its photographs for good.'}
                </p>
                <div className="rsActions">
                  <button type="button" className="rsDanger rsSmall" disabled={busy} onClick={act}>
                    {confirm.kind === 'withdraw' ? 'Yes, withdraw it' : 'Yes, delete it'}
                  </button>
                  <button type="button" className="rsQuiet rsSmall" onClick={() => setConfirm(null)}>Keep it</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}
