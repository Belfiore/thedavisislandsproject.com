// Server only. Who is signed in, read from the session cookie and checked with the auth service,
// with their profile (and so their role) read from the database.
import { connection } from 'next/server'
import type { AuthUser } from './auth'
import { getBackend, type Backend } from './backend'
import { publicByline } from './byline'
import { ResidentStoriesService } from './service'
import type { Viewer } from './types'

export async function getViewer(backend: Backend): Promise<Viewer | null> {
  const user = await backend.auth.currentUser()
  return user ? viewerFor(backend, user) : null
}

export async function viewerFor(backend: Backend, user: AuthUser): Promise<Viewer> {
  let profile = await backend.repo.getProfile(user.id)
  // The fixture creates the profile from sign-up names, as the database trigger does in Supabase.
  if (!profile && backend.fixture) {
    const meta = backend.fixture.auth.signUpDetails(user.id)
    if (meta)
      profile = await backend.repo.saveProfile({
        id: user.id,
        first_name: meta.first_name,
        last_name: meta.last_name,
        allow_pseudonym: meta.allow_pseudonym,
        pseudonym: meta.pseudonym,
        public_byline: publicByline(meta),
        residency_status: null,
        years_on_island: null,
      })
  }
  return { userId: user.id, email: user.email, profile }
}

/** The service for this request, or null when Resident Stories is not configured. Always decided
 *  when the request arrives, never when the site is built, so one build serves every setup. */
export async function getService(): Promise<{ backend: Backend; service: ResidentStoriesService; viewer: Viewer | null } | null> {
  await connection()
  const backend = getBackend()
  if (!backend) return null
  const viewer = await getViewer(backend)
  return { backend, viewer, service: new ResidentStoriesService(backend.repo, backend.storage, viewer) }
}
