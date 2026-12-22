'use client'
import { Link2, Check } from 'lucide-react'
import { useState } from 'react'
/**
 * Copies a link to the page. `href` copies another address instead (resolved against the page, so
 * '/timeline#slug' becomes the full link) and marks the button data-share with it; `label` names
 * what is shared for assistive tech when a page has many buttons ("Copy link: The Coliseum burns").
 * With neither, the button is exactly as before.
 */
export function Share({ href, label }: { href?: string; label?: string } = {}) {
  const [state, set] = useState('')
  const text = state || 'Copy link'
  return (
    <button
      className="secondary"
      onClick={async () => {
        const url = href ? new URL(href, location.href).href : location.href
        try {
          await navigator.clipboard.writeText(url)
          set('Link copied')
          setTimeout(() => set(''), 2500)
        } catch {
          window.prompt('Copy this link', url)
        }
      }}
      aria-live="polite"
      aria-label={label ? text + ': ' + label : undefined}
      data-share={href}
    >
      {state ? <Check size={18} /> : <Link2 size={18} />}
      {text}
    </button>
  )
}
