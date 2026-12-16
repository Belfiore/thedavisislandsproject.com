'use client'
import { Bookmark, BookmarkCheck } from 'lucide-react'
import { useSyncExternalStore, useState } from 'react'

const key = 'dip-saved-v1'
function subscribe(fn: () => void) {
  window.addEventListener('storage', fn)
  window.addEventListener('dip-saved', fn)
  return () => {
    window.removeEventListener('storage', fn)
    window.removeEventListener('dip-saved', fn)
  }
}
function read() {
  try {
    return localStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}
export function useSaved() {
  const saved = useSyncExternalStore(subscribe, read, () => null)
  return saved === null ? null : saved.split(',').filter(Boolean)
}
export function Save({ id }: { id: string }) {
  const items = useSaved() ?? []
  const saved = items.includes(id)
  const [error, setError] = useState(false)
  function toggle() {
    try {
      localStorage.setItem(key, (saved ? items.filter((k) => k !== id) : [id, ...items]).join(','))
      window.dispatchEvent(new Event('dip-saved'))
      setError(false)
    } catch {
      setError(true)
    }
  }
  return (
    <button type="button" aria-pressed={saved} onClick={toggle} className="secondary">
      {saved ? <BookmarkCheck size={19} /> : <Bookmark size={19} />}
      {error ? 'Storage unavailable' : saved ? 'Saved' : 'Save'}
    </button>
  )
}
