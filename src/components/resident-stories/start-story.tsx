'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { PenLine } from 'lucide-react'
import type { LinkRef } from '@/resident-stories/types'
import { api } from './api'

export function StartStory({ links, from = null }: { links: LinkRef[]; from?: string | null }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function start() {
    setBusy(true)
    const r = await api<{ id: string }>('/stories', 'POST', { links })
    if (!r.ok) {
      setBusy(false)
      return setError(r.error)
    }
    router.push('/stories/write/' + r.data.id + (from ? '?from=' + encodeURIComponent(from) : ''))
  }
  return (
    <div className="rsActions">
      <button type="button" className="rsButton" onClick={start} disabled={busy}>
        <PenLine size={19} aria-hidden /> {busy ? 'Opening…' : 'Start writing'}
      </button>
      {error && <p className="rsAlert" role="alert">{error}</p>}
    </div>
  )
}
