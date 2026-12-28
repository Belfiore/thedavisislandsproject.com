'use client'
// The header's quiet account actions. Signed out: "Sign in" and "Create account". Signed in: a
// small menu with My stories, Write a story, Account settings and Sign out (and Moderation for
// editors). Who is signed in is asked of the server; nothing here grants access to anything.
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { BookOpen, LogOut, PenLine, Settings, ShieldCheck, UserRound } from 'lucide-react'

export type AccountState = {
  configured: boolean | null
  user: { byline: string | null; firstName: string | null; admin: boolean; needsProfile: boolean } | null
}

const listeners = new Set<(s: AccountState) => void>()
let current: AccountState = { configured: null, user: null }
let loading: Promise<void> | null = null

function load(force = false) {
  if (loading && !force) return loading
  loading = fetch('/api/resident-stories/session', { cache: 'no-store', credentials: 'same-origin' })
    .then((r) => (r.ok ? r.json() : { configured: false, user: null }))
    .catch(() => ({ configured: false, user: null }))
    .then((s: AccountState) => {
      current = s
      for (const l of listeners) l(s)
    })
  return loading
}

/** Signed-in state for any client component. One request per page load, shared. */
export function useAccount(): AccountState {
  const [state, set] = useState(current)
  useEffect(() => {
    listeners.add(set)
    load()
    return () => {
      listeners.delete(set)
    }
  }, [])
  return state
}
export const refreshAccount = () => load(true)

async function signOut() {
  await fetch('/api/resident-stories/auth/sign-out', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  }).catch(() => undefined)
  window.location.assign('/stories/residents')
}

function withNext(path: string, route: string) {
  // Return to the page the person was reading, unless that is an account page itself.
  if (!route || route.startsWith('/auth') || route === '/') return path
  return path + (path.includes('?') ? '&' : '?') + 'next=' + encodeURIComponent(route)
}

const signedInLinks = (admin: boolean) =>
  [
    ['My stories', '/account/stories', BookOpen],
    ['Write a story', '/stories/write', PenLine],
    ['Account settings', '/account/settings', Settings],
    ...(admin ? ([['Moderation', '/admin', ShieldCheck]] as const) : []),
  ] as const

/** Top right of the desktop header. */
export function AccountArea() {
  const { configured, user } = useAccount()
  const route = usePathname()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  // A change of page closes the menu. Only a change does: closing it as the page became interactive
  // would undo a tap the reader had just made (the header does the same for its search and menu).
  const shown = useRef(route)
  useEffect(() => {
    if (shown.current !== route) setOpen(false)
    shown.current = route
  }, [route])
  useEffect(() => {
    if (!open) return
    const away = (e: Event) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        box.current?.querySelector<HTMLButtonElement>('button')?.focus()
      }
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', esc)
    }
  }, [open])
  if (configured === false) return null

  if (!user)
    return (
      <div className="accountArea" ref={box}>
        <Link className="accountSignIn" href={withNext('/auth/sign-in', route)}>
          Sign in
        </Link>
        <Link className="accountCreate" href={withNext('/auth/sign-in?mode=create', route)}>
          Create account
        </Link>
        <button
          type="button"
          className="accountIcon"
          aria-label="Account options"
          aria-expanded={open}
          aria-controls="account-menu"
          onClick={() => setOpen(!open)}
        >
          <UserRound size={21} aria-hidden />
        </button>
        {open && (
          <div className="accountMenu" id="account-menu">
            <Link href={withNext('/auth/sign-in', route)}>Sign in</Link>
            <Link href={withNext('/auth/sign-in?mode=create', route)}>Create account</Link>
          </div>
        )}
      </div>
    )

  const initial = (user.firstName ?? user.byline ?? '?').trim().charAt(0).toUpperCase()
  return (
    <div className="accountArea" ref={box}>
      <button
        type="button"
        className="accountButton"
        aria-expanded={open}
        aria-controls="account-menu"
        aria-label="Your account"
        onClick={() => setOpen(!open)}
      >
        <span className="accountInitial" aria-hidden>
          {initial}
        </span>
        <span className="accountName">{user.firstName ?? 'Account'}</span>
      </button>
      {open && (
        <div className="accountMenu" id="account-menu">
          {user.byline && <p>Your stories appear as {user.byline}</p>}
          {user.needsProfile && <p>Please add your name in Account settings.</p>}
          {signedInLinks(user.admin).map(([label, href, Icon]) => (
            <Link key={href} href={href}>
              <Icon size={18} aria-hidden /> {label}
            </Link>
          ))}
          <button type="button" onClick={signOut}>
            <LogOut size={18} aria-hidden /> Sign out
          </button>
        </div>
      )}
    </div>
  )
}

/** The same choices at the foot of the mobile menu. */
export function NavAccount({ onNavigate }: { onNavigate: () => void }) {
  const { configured, user } = useAccount()
  const route = usePathname()
  if (configured === false) return null
  return (
    <div className="navAccount">
      {user ? (
        <>
          {user.byline && <p>Signed in. Your stories appear as {user.byline}.</p>}
          {signedInLinks(user.admin).map(([label, href]) => (
            <Link key={href} href={href} onClick={onNavigate}>
              {label}
            </Link>
          ))}
          <button type="button" onClick={signOut}>
            Sign out
          </button>
        </>
      ) : (
        <>
          <Link href={withNext('/auth/sign-in', route)} onClick={onNavigate}>
            Sign in
          </Link>
          <Link className="navCreate" href={withNext('/auth/sign-in?mode=create', route)} onClick={onNavigate}>
            Create account
          </Link>
        </>
      )}
    </div>
  )
}
