'use client'
import { useEffect } from 'react'

/** Carries an old identity fragment across after a client-side navigation or a fragment change. */
export function MovedOnClient({ fragments, to }: { fragments: string[]; to: string }) {
  useEffect(() => {
    const carry = () => {
      const fragment = window.location.hash.slice(1)
      if (fragments.includes(fragment)) window.location.replace(to + '#' + fragment)
    }
    carry()
    window.addEventListener('hashchange', carry)
    return () => window.removeEventListener('hashchange', carry)
  }, [fragments, to])
  return null
}
