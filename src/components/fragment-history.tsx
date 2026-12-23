'use client'
import { useEffect } from 'react'

/**
 * Lets Back return to an address reached by a plain fragment link: Skip to content, a page's own
 * contents, a citation. Following one adds a history entry that holds none of the router's state,
 * and Next's router ignores Back to such an entry from another page: the address changes and the
 * other page stays on screen. Replacing the entry with its own address through
 * history.replaceState, which the router patches, has the router restore the page it is showing at
 * that address and write its state into the entry, without adding one. An entry that already holds
 * the router's state, reached by Back or Forward, is left alone. A link to the address already
 * shown fires no hashchange, and Chrome keeps that entry's state. Mounted once, in the root layout.
 */
export function FragmentHistory() {
  useEffect(() => {
    const stamp = () => {
      if (!history.state?.__NA)
        history.replaceState(null, '', location.pathname + location.search + location.hash)
    }
    addEventListener('hashchange', stamp)
    return () => removeEventListener('hashchange', stamp)
  }, [])
  return null
}
