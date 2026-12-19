// What a resident story may link to: the site's own places, buildings, businesses, events and
// island stories, each by its stable id. Links are chosen from this list. A place name typed in a
// story is never matched to a record.
//
// Place ids. A directory entry links by its research record (plc-, bld- or biz-) when that record
// describes this one entry. Several gazetteer entries share one research record (plc-0004 covers six
// apartment buildings), so those link by their own gazetteer id (gaz-NNN) instead, which is also
// stable and never renumbered.
import { directory, type DirectoryEntry } from '@/content/directory'
import { storms } from '@/content/storms'
import { timeline } from '@/content/creation'
import { stories } from '@/content/stories'
import { chapters, chapterHref, series } from '@/content/creation'
import type { EntityType, LinkRef, PublicLink } from './types'

export type LinkOption = {
  entity_type: EntityType
  entity_id: string
  label: string
  /** A short second line: an address, a year, a kind of place. */
  hint: string
  href: string | null
  /** Extra words a search should match. */
  aliases: string[]
}

export const ENTITY_ID_PATTERN: Record<EntityType, RegExp> = {
  place: /^(plc-[0-9]{4,}|gaz-[0-9]{3,}|P[0-9]{3})$/,
  building: /^bld-[0-9]{4,}$/,
  business: /^biz-[0-9]{4,}$/,
  event: /^evt-[0-9]{4,}$/,
  island_story: /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)?$/,
}

const typeOf = (id: string): EntityType =>
  id.startsWith('bld-') ? 'building' : id.startsWith('biz-') ? 'business' : 'place'

function placeOptions(entries: DirectoryEntry[]): LinkOption[] {
  const uses = new Map<string, number>()
  for (const e of entries) if (e.researchId) uses.set(e.researchId, (uses.get(e.researchId) ?? 0) + 1)
  const seen = new Set<string>()
  const out: LinkOption[] = []
  for (const e of entries) {
    const research = e.researchId && /^(plc|bld|biz)-\d{4,}$/.test(e.researchId) ? e.researchId : null
    const id = research && uses.get(research) === 1 ? research : (e.gazetteerId ?? e.id)
    if (seen.has(id)) continue
    seen.add(id)
    out.push({
      entity_type: typeOf(id),
      entity_id: id,
      label: e.name,
      hint: [e.address, e.years].filter(Boolean).join(' · ') || (e.kind ?? ''),
      href: '/places/' + e.slug,
      aliases: e.aliases,
    })
  }
  return out
}

function eventOptions(): LinkOption[] {
  const out: LinkOption[] = []
  const seen = new Set<string>()
  // Storms first, newest first: Helene and Milton are what most people will look for.
  for (const s of [...storms].sort((a, b) => b.year - a.year)) {
    if (seen.has(s.id)) continue
    seen.add(s.id)
    out.push({
      entity_type: 'event',
      entity_id: s.id,
      label: s.name ? `Hurricane ${s.name} (${s.year})` : s.title,
      hint: s.name ? s.title : String(s.year),
      href: '/storms',
      aliases: [s.label, s.title, 'storm', 'hurricane'],
    })
  }
  for (const t of timeline) {
    if (seen.has(t.id)) continue
    seen.add(t.id)
    out.push({
      entity_type: 'event',
      entity_id: t.id,
      label: t.title,
      hint: t.start ? t.start.slice(0, 4) : '',
      href: null,
      aliases: [],
    })
  }
  return out
}

function islandStoryOptions(): LinkOption[] {
  return [
    ...stories.map((s) => ({
      entity_type: 'island_story' as const,
      entity_id: s.slug,
      label: s.title,
      hint: s.topic,
      href: '/stories/' + s.slug,
      aliases: [],
    })),
    ...chapters.map((c) => ({
      entity_type: 'island_story' as const,
      entity_id: `${series.slug}/${c.slug}`,
      label: c.title,
      hint: 'Creation & Land Boom, 1924 to 1926',
      href: chapterHref(c),
      aliases: [],
    })),
  ]
}

let cache: LinkOption[] | null = null
export function linkOptions(): LinkOption[] {
  cache ??= [...placeOptions(directory), ...eventOptions(), ...islandStoryOptions()]
  return cache
}
export const placeLinkOptions = () => linkOptions().filter((o) => o.entity_type !== 'event' && o.entity_type !== 'island_story')
export const eventLinkOptions = () => linkOptions().filter((o) => o.entity_type === 'event')

const key = (r: LinkRef) => r.entity_type + ':' + r.entity_id
let index: Map<string, LinkOption> | null = null
export function findLinkOption(ref: LinkRef): LinkOption | undefined {
  index ??= new Map(linkOptions().map((o) => [key(o), o]))
  return index.get(key(ref))
}

/** Keeps only links to records that exist, once each, in the order given. */
export function cleanLinks(input: unknown, max = 24): LinkRef[] {
  if (!Array.isArray(input)) return []
  const out: LinkRef[] = []
  const seen = new Set<string>()
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') continue
    const { entity_type, entity_id } = raw as Record<string, unknown>
    if (typeof entity_type !== 'string' || typeof entity_id !== 'string') continue
    const ref = { entity_type, entity_id } as LinkRef
    const pattern = ENTITY_ID_PATTERN[ref.entity_type]
    if (!pattern || !pattern.test(entity_id) || !findLinkOption(ref) || seen.has(key(ref))) continue
    seen.add(key(ref))
    out.push(ref)
    if (out.length >= max) break
  }
  return out
}

export function publicLinks(refs: LinkRef[]): PublicLink[] {
  return refs.flatMap((r) => {
    const o = findLinkOption(r)
    return o ? [{ ...r, label: o.label, href: o.href }] : []
  })
}

/** For the place filter and contextual prompts: the option for a place given by id or slug. */
export function linkOptionForPlaceParam(value: string | null | undefined): LinkOption | undefined {
  if (!value) return undefined
  const byId = placeLinkOptions().find((o) => o.entity_id === value)
  if (byId) return byId
  return placeLinkOptions().find((o) => o.href === '/places/' + value)
}
export const eventOption = (id: string | null | undefined) =>
  id ? eventLinkOptions().find((o) => o.entity_id === id) : undefined
