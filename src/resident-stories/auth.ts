// Server only. Passwordless sign-in: an email link, or the six-digit code in the same email for
// anyone whose link opens in a different browser. Who is signed in is always read on the server
// from the session cookie, checked with the auth service. Nothing a browser says about itself
// (an id, a role, an email) is trusted.
import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import type { FixtureStore } from './fixture-repository'

export type AuthUser = { id: string; email: string }
export type SignUpDetails = { first_name: string; last_name: string; allow_pseudonym: boolean; pseudonym: string | null }
export type SentLink = {
  /** Test fixture only: the link and code a real email would carry. */
  fixture?: { link: string; code: string }
}

export interface AuthBackend {
  currentUser(): Promise<AuthUser | null>
  sendLink(email: string, opts: { signUp: SignUpDetails | null; callbackUrl: string }): Promise<SentLink>
  verifyCode(email: string, code: string): Promise<AuthUser | null>
  /** Finishes sign-in from the link's query string. */
  callback(params: URLSearchParams): Promise<AuthUser | null>
  signOut(): Promise<void>
}

export class AuthError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message)
    this.name = 'AuthError'
  }
}

// ---------------------------------------------------------------------------------------------
async function supabaseServer() {
  const store = await cookies()
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options)
        } catch {
          // A server component cannot set cookies. The proxy (src/proxy.ts) refreshes them instead.
        }
      },
    },
  })
}

export class SupabaseAuth implements AuthBackend {
  async currentUser() {
    const supabase = await supabaseServer()
    // getUser asks the auth server to check the token. Never trust getSession alone on the server.
    const { data, error } = await supabase.auth.getUser()
    if (error || !data.user?.email) return null
    return { id: data.user.id, email: data.user.email }
  }

  async sendLink(email: string, opts: { signUp: SignUpDetails | null; callbackUrl: string }) {
    const supabase = await supabaseServer()
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: opts.callbackUrl,
        shouldCreateUser: !!opts.signUp,
        data: opts.signUp ?? undefined,
      },
    })
    if (error) {
      if (/signups not allowed|user not found/i.test(error.message))
        throw new AuthError('We could not find an account for that email. Choose "Create account" to make one.', 404)
      if (error.status === 429) throw new AuthError('Too many emails in a short time. Please wait a few minutes and try again.', 429)
      console.error('[resident-stories] sign-in email: ' + error.message)
      throw new AuthError('We could not send the email just now. Please try again in a minute.', 502)
    }
    return {}
  }

  async verifyCode(email: string, code: string) {
    const supabase = await supabaseServer()
    const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' })
    if (error || !data.user?.email) return null
    return { id: data.user.id, email: data.user.email }
  }

  async callback(params: URLSearchParams) {
    const supabase = await supabaseServer()
    const code = params.get('code')
    const tokenHash = params.get('token_hash')
    const type = params.get('type')
    if (tokenHash && (type === 'email' || type === 'magiclink' || type === 'signup')) {
      const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type === 'signup' ? 'signup' : 'email' })
      if (error || !data.user?.email) return null
      return { id: data.user.id, email: data.user.email }
    }
    if (code) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code)
      if (error || !data.user?.email) return null
      return { id: data.user.id, email: data.user.email }
    }
    return null
  }

  async signOut() {
    const supabase = await supabaseServer()
    await supabase.auth.signOut()
  }
}

// ---------------------------------------------------------------------------------------------
export const FIXTURE_COOKIE = 'dip-rs-session'
const hash = (v: string) => createHash('sha256').update(v).digest('hex')
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

/** Test fixture. Behaves like the real thing, but the "email" is handed back to the test. */
export class FixtureAuth implements AuthBackend {
  constructor(private readonly store: FixtureStore) {}

  private async startSession(userId: string) {
    const token = randomBytes(32).toString('base64url')
    await this.store.write((d) => {
      d.sessions = d.sessions.filter((s) => s.expires > Date.now())
      d.sessions.push({ token: hash(token), userId, expires: Date.now() + 7 * 86400000 })
    })
    const store = await cookies()
    store.set(FIXTURE_COOKIE, token, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 7 * 86400 })
  }

  async currentUser() {
    const token = (await cookies()).get(FIXTURE_COOKIE)?.value
    if (!token || !/^[\w-]{43}$/.test(token)) return null
    const d = this.store.read()
    const session = d.sessions.find((s) => same(s.token, hash(token)) && s.expires > Date.now())
    const user = session && d.users.find((u) => u.id === session.userId)
    return user ? { id: user.id, email: user.email } : null
  }

  async sendLink(email: string, opts: { signUp: SignUpDetails | null; callbackUrl: string }) {
    const known = this.store.read().users.some((u) => u.email === email)
    if (!known && !opts.signUp)
      throw new AuthError('We could not find an account for that email. Choose "Create account" to make one.', 404)
    const token = randomBytes(24).toString('base64url')
    const code = String(randomInt(0, 1000000)).padStart(6, '0')
    await this.store.write((d) => {
      d.pending = d.pending.filter((p) => p.expires > Date.now() && p.email !== email)
      d.pending.push({ token: hash(token), code: hash(code), email, meta: opts.signUp, expires: Date.now() + 3600000 })
    })
    const link = new URL(opts.callbackUrl)
    link.searchParams.set('fixture_token', token)
    return { fixture: { link: link.pathname + link.search, code } }
  }

  private async finish(match: (p: { token: string; code: string; email: string }) => boolean) {
    const found = await this.store.write((d) => {
      const pending = d.pending.find((p) => p.expires > Date.now() && match(p))
      if (!pending) return null
      d.pending = d.pending.filter((p) => p !== pending)
      let user = d.users.find((u) => u.email === pending.email)
      if (!user) {
        user = { id: randomUUID(), email: pending.email, meta: pending.meta ?? {} }
        d.users.push(user)
      }
      return user
    })
    if (!found) return null
    await this.startSession(found.id)
    return { id: found.id, email: found.email }
  }

  verifyCode(email: string, code: string) {
    return this.finish((p) => p.email === email && same(p.code, hash(code)))
  }

  callback(params: URLSearchParams) {
    const token = params.get('fixture_token') ?? ''
    return this.finish((p) => same(p.token, hash(token)))
  }

  async signOut() {
    const store = await cookies()
    const token = store.get(FIXTURE_COOKIE)?.value
    if (token)
      await this.store.write((d) => {
        d.sessions = d.sessions.filter((s) => !same(s.token, hash(token)))
      })
    store.delete(FIXTURE_COOKIE)
  }

  /** The names given at sign-up, for the profile the callback creates. */
  signUpDetails(userId: string): SignUpDetails | null {
    const meta = this.store.read().users.find((u) => u.id === userId)?.meta
    return meta && typeof meta.first_name === 'string' ? (meta as SignUpDetails) : null
  }
}
