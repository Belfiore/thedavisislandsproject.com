// Server only. Builds the backend the environment asks for (config.ts). Pages and routes call this
// instead of choosing a backend themselves.
import { FixtureAuth, SupabaseAuth, type AuthBackend } from './auth'
import { backendMode, fixtureRoot, r2Configured, type Mode } from './config'
import { FixtureRepository, FixtureStore } from './fixture-repository'
import type { Repository } from './repository'
import { FixtureStorage, R2Storage, type ObjectStorage } from './storage'
import { SupabaseRepository } from './supabase-repository'

export type Backend = {
  mode: Exclude<Mode, 'unconfigured'>
  repo: Repository
  /** Null when photo storage is not configured. */
  storage: ObjectStorage | null
  auth: AuthBackend
  fixture?: { store: FixtureStore; auth: FixtureAuth }
}

const stores = new Map<string, FixtureStore>()
let live: Backend | null = null

export function getBackend(): Backend | null {
  const mode = backendMode()
  if (mode === 'unconfigured') return null
  if (mode === 'fixture') {
    const root = fixtureRoot()
    let store = stores.get(root)
    if (!store) stores.set(root, (store = new FixtureStore(root)))
    const auth = new FixtureAuth(store)
    return { mode, repo: new FixtureRepository(store), storage: new FixtureStorage(store), auth, fixture: { store, auth } }
  }
  live ??= {
    mode,
    repo: new SupabaseRepository(),
    storage: r2Configured() ? new R2Storage() : null,
    auth: new SupabaseAuth(),
  }
  return live
}
