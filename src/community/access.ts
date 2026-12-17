import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { readFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { localEdition } from './edition'

export const ownerCookie = 'dip-writer'
export const editorCookie = 'dip-editor'
const root = join(process.cwd(), '.local', 'community')
export const digest = (raw: string) => createHash('sha256').update(raw).digest('hex')
export const ticket = () => randomBytes(32).toString('base64url')
export function storagePath() {
  // Nothing is created on disk outside the local edition, whoever calls this.
  if (!localEdition()) throw new Error('The review store only opens in the local edition')
  const test = process.env.DIP_TEST_FOLDER
  if (test !== undefined) {
    if (!/^test-[a-f0-9]{32}$/.test(test)) throw new Error('Invalid test directory')
    const dir = join(root, test)
    mkdirSync(dir, { recursive: true, mode: 0o700 })
    return join(dir, 'review.db')
  }
  mkdirSync(root, { recursive: true, mode: 0o700 })
  return join(root, 'review.db')
}
function configuredKey() {
  if (!localEdition()) return ''
  if (process.env.DIP_TEST_FOLDER !== undefined) return process.env.DIP_TEST_KEY ?? ''
  try {
    return readFileSync(join(root, 'editor.key'), 'utf8').trim()
  } catch {
    return ''
  }
}
export function validKey(value: unknown) {
  const key = configuredKey()
  return (
    key.length >= 32 &&
    typeof value === 'string' &&
    value.length <= 128 &&
    timingSafeEqual(Buffer.from(digest(key)), Buffer.from(digest(value)))
  )
}
// The local editorial session lasts an hour at most. Restarting the process revokes it.
const editors = new Map<string, number>()
export function issueSession() {
  const token = ticket()
  for (const [id, end] of editors) if (end <= Date.now()) editors.delete(id)
  editors.set(digest(token), Date.now() + 3600000)
  return token
}
export function authenticated(token: string) {
  return (editors.get(digest(token)) ?? 0) > Date.now()
}
export function signOut(token: string) {
  editors.delete(digest(token))
}
const attempts = new Map<string, number[]>()
export function rateLimited(action: string) {
  const minute = Date.now() - 60000
  const lane = action === 'login' ? 'login' : action === 'submit' ? 'submit' : 'other'
  const times = (attempts.get(lane) ?? []).filter((t) => t > minute)
  if (times.length >= (lane === 'login' ? 8 : lane === 'submit' ? 12 : 60)) return true
  times.push(Date.now())
  attempts.set(lane, times)
  return false
}
export function localRequest(request: Request) {
  const host = request.headers.get('host') ?? ''
  return (
    localEdition() &&
    /^(?:127\.0\.0\.1|localhost)(:\d+)?$/.test(host) &&
    (request.method === 'GET' || request.headers.get('origin') === 'http://' + host)
  )
}
