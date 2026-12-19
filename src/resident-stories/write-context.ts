// What a "Share your story" link carries into the writing page. Each parameter names a record by
// id (or a place page's slug); anything that is not a real record is dropped and reported, never
// stored. `from` is a path on this site to offer as a way back, checked like a sign-in redirect.
import { findLinkOption, islandStoryLinkOptions, linkOptionForPlaceParam, type LinkOption } from './entities'
import { safeNext } from './next-path'
import type { EntityType } from './types'
import { WRITE_PARAM } from './write-href'

export type WriteContext = {
  links: LinkOption[]
  /** Parameters that named nothing we know, by parameter name. */
  unknown: string[]
  from: string | null
  /** The same context, cleaned, as a query string for a redirect back here. */
  query: string
}

type Params = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)
const ORDER: EntityType[] = ['place', 'building', 'business', 'event', 'island_story']

/** A same-site path worth going back to: never the writing pages, sign-in or the API. */
export function safeFrom(value: unknown): string | null {
  const path = safeNext(value, '')
  if (!path || /^\/(stories\/write|auth|account|admin)(\/|$|\?|#)/.test(path)) return null
  return path
}

function resolve(type: EntityType, raw: string): LinkOption | undefined {
  const value = raw.trim().slice(0, 200)
  if (!value) return undefined
  if (type === 'place') return linkOptionForPlaceParam(value)
  if (type === 'island_story') return islandStoryLinkOptions().find((o) => o.entity_id === value)
  const hit = findLinkOption({ entity_type: type, entity_id: value })
  return hit?.entity_type === type ? hit : undefined
}

export function writeContext(params: Params): WriteContext {
  const links: LinkOption[] = []
  const unknown: string[] = []
  const query = new URLSearchParams()
  for (const type of ORDER) {
    const name = WRITE_PARAM[type]
    const raw = one(params[name])
    if (raw === undefined) continue
    const option = resolve(type, raw)
    if (!option) {
      unknown.push(name)
      continue
    }
    if (links.some((l) => l.entity_type === option.entity_type && l.entity_id === option.entity_id)) continue
    links.push(option)
    query.set(name, option.entity_id)
  }
  const from = safeFrom(one(params.from))
  if (from) query.set('from', from)
  const q = query.toString()
  return { links, unknown, from, query: q ? '?' + q : '' }
}
