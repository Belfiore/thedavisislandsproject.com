'use client'
import { Link2, Check } from 'lucide-react'
import { useState } from 'react'
export function Share() {
  const [state, set] = useState('')
  return (
    <button
      className="secondary"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(location.href)
          set('Link copied')
          setTimeout(() => set(''), 2500)
        } catch {
          window.prompt('Copy this link', location.href)
        }
      }}
      aria-live="polite"
    >
      {state ? <Check size={18} /> : <Link2 size={18} />}
      {state || 'Copy link'}
    </button>
  )
}
