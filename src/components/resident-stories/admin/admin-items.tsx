'use client'
// Reports, suggested places and removal requests: each closed with a short note, which is logged.
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { api } from '../api'

type Item = { id: string; title: string; href: string | null; lines: string[] }
type Kind = 'report' | 'place' | 'removal'

const OUTCOMES: Record<Kind, [string, string][]> = {
  report: [
    ['resolved', 'Resolved'],
    ['dismissed', 'Dismiss'],
  ],
  place: [
    ['reviewed', 'Mark reviewed'],
    ['declined', 'Decline'],
  ],
  removal: [['done', 'Mark done']],
}

export function AdminItems({ kind, items, empty }: { kind: Kind; items: Item[]; empty: string }) {
  if (!items.length) return <p className="rsNote">{empty}</p>
  return (
    <ul className="rsDash">
      {items.map((i) => (
        <ItemRow key={i.id} kind={kind} item={i} />
      ))}
    </ul>
  )
}

function ItemRow({ kind, item }: { kind: Kind; item: Item }) {
  const router = useRouter()
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function close(outcome: string) {
    setBusy(true)
    const r = await api('/admin/items', 'POST', { kind, id: item.id, outcome, note })
    setBusy(false)
    if (!r.ok) return setError(r.error)
    router.refresh()
  }
  return (
    <li className="rsDashItem">
      <h2 style={{ fontSize: 22 }}>{item.href ? <Link href={item.href}>{item.title}</Link> : item.title}</h2>
      {item.lines.filter(Boolean).map((l, n) => (
        <p key={n} className={n === 0 ? undefined : 'rsHint'} style={{ whiteSpace: 'pre-wrap' }}>{l}</p>
      ))}
      <label className="rsField">
        Note for the log
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
      </label>
      {error && <p className="rsAlert" role="alert">{error}</p>}
      <div className="rsActions">
        {OUTCOMES[kind].map(([o, label], n) => (
          <button key={o} type="button" className={n === 0 ? 'rsButton rsSmall' : 'rsQuiet rsSmall'} disabled={busy} onClick={() => void close(o)}>
            {label}
          </button>
        ))}
      </div>
    </li>
  )
}
