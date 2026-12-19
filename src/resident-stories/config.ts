// Which backend Resident Stories uses, decided from the environment on every request.
//
// - supabase: the live service. Needs the Supabase URL, its public anon key and the server-only
//   service role key. Photos also need the five R2 settings; without them stories work, photos 503.
// - fixture: a file-backed stand-in for the browser tests and for trying the editor on this
//   computer. It is refused on any host (Vercel, Netlify...), and needs RESIDENT_STORIES_FIXTURE=1
//   plus either `next dev` or a disposable test folder. Supabase settings always win over it.
// - unconfigured: public pages still render (with an invitation, not fake content). Every write
//   and sign-in route answers 503 with a plain message.
import { join } from 'node:path'
import { hosted } from '@/community/edition'

type Env = Record<string, string | undefined>
export type Mode = 'supabase' | 'fixture' | 'unconfigured'

export const SUPABASE_VARS = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'] as const
export const R2_VARS = [
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_PRIVATE_BUCKET',
  'R2_PUBLIC_BUCKET',
  'R2_PUBLIC_BASE_URL',
] as const

const present = (env: Env, names: readonly string[]) => names.every((n) => !!env[n]?.trim())
export const supabaseConfigured = (env: Env = process.env) => present(env, SUPABASE_VARS)
export const r2Configured = (env: Env = process.env) => present(env, R2_VARS)

const testFolder = /^test-[a-f0-9]{32}$/
export function fixtureAllowed(env: Env = process.env) {
  if (env.RESIDENT_STORIES_FIXTURE !== '1' || hosted(env) || supabaseConfigured(env)) return false
  if (env.DIP_TEST_FOLDER !== undefined) return testFolder.test(env.DIP_TEST_FOLDER)
  return env.NODE_ENV === 'development'
}

export function backendMode(env: Env = process.env): Mode {
  if (supabaseConfigured(env)) return 'supabase'
  if (fixtureAllowed(env)) return 'fixture'
  return 'unconfigured'
}

export const photosAvailable = (env: Env = process.env) => {
  const mode = backendMode(env)
  return mode === 'fixture' || (mode === 'supabase' && r2Configured(env))
}

/** Where the fixture keeps its data. Only ever under .local/, which Git ignores. */
export function fixtureRoot(env: Env = process.env) {
  if (!fixtureAllowed(env)) throw new Error('The Resident Stories fixture is not available here')
  return join(process.cwd(), '.local', 'resident-stories', env.DIP_TEST_FOLDER ?? 'dev')
}

export const NOT_CONFIGURED =
  'Story sharing is not switched on yet. Reading stays open to everyone. Please check back soon.'
export const PHOTOS_NOT_CONFIGURED =
  'Photo uploads are not switched on yet. You can still write and save your story.'
