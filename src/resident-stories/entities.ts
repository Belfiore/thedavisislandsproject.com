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
import { village, villageHref } from '@/content/village'
import { canonicalPlaceId, refsForEntry, typeOfPlaceId } from './entity-refs'
import { timeline } from '@/content/creation'
import { timeline as interwarTimeline } from '@/content/interwar'
import { stories } from '@/content/stories'
import { chapters, chapterHref, series } from '@/content/creation'
import { chapters as interwarChapters, chapterHref as interwarHref, series as interwar } from '@/content/interwar'
import { chapters as afterChapters, chapterHref as afterHref, series as afterSeries } from '@/content/after-1945'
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

function placeOptions(entries: DirectoryEntry[]): LinkOption[] {
  const seen = new Set<string>()
  const out: LinkOption[] = []
  for (const e of entries) {
    // Events in the directory (a crash, a fire) are offered as events, not places.
    if (e.category === 'events') continue
    const id = canonicalPlaceId(e)
    if (seen.has(id)) continue
    seen.add(id)
    out.push({
      entity_type: typeOfPlaceId(id),
      entity_id: id,
      label: e.name,
      hint: [e.address, e.years].filter(Boolean).join(' · ') || (e.kind ?? ''),
      href: '/places/' + e.slug,
      // Research's own name too, so a writer's search finds what it always has.
      aliases: e.found ? [...e.aliases, e.found] : e.aliases,
    })
  }
  return out
}

/**
 * The Village's own buildings and businesses that have no directory entry of their own. They come
 * from the Village record (research's buildings, units and occupancies), so a story can be about
 * a shop that stood at 220 East Davis in 1962 even when the directory does not list it.
 */
function villageOptions(taken: Set<string>): LinkOption[] {
  const out: LinkOption[] = []
  for (const b of village.buildings) {
    if (taken.has(b.id)) continue
    out.push({
      entity_type: 'building',
      entity_id: b.id,
      label: b.name,
      hint: b.address + ' · Village building',
      href: villageHref(b.id),
      aliases: [b.address],
    })
  }
  for (const biz of village.businesses) {
    if (taken.has(biz.id)) continue
    const stays = village.occupancies
      .filter((o) => o.business === biz.id)
      .sort((a, b) => (b.last ?? b.latest ?? '').localeCompare(a.last ?? a.latest ?? ''))
    const where = stays[0]
    const years = [stays.at(-1)?.first ?? stays.at(-1)?.earliest, where?.last ?? where?.latest]
      .map((d) => d?.slice(0, 4))
      .filter(Boolean)
    out.push({
      entity_type: 'business',
      entity_id: biz.id,
      label: biz.name,
      hint: [where?.address, years.length ? [...new Set(years)].join(' to ') : ''].filter(Boolean).join(' · ') || 'Village business',
      href: where ? villageHref(where.building) : '/village/records',
      aliases: biz.alternates,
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
  // Documented events with a page of their own in the directory.
  for (const e of directory) {
    if (e.category !== 'events' || !/^evt-\d{4,}$/.test(e.id) || seen.has(e.id)) continue
    seen.add(e.id)
    out.push({
      entity_type: 'event',
      entity_id: e.id,
      label: e.name,
      hint: [e.years, e.address].filter(Boolean).join(' · '),
      href: '/places/' + e.slug,
      aliases: e.aliases,
    })
  }
  for (const t of [...timeline, ...interwarTimeline]) {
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
    ...interwarChapters.map((c) => ({
      entity_type: 'island_story' as const,
      entity_id: `${interwar.slug}/${c.slug}`,
      label: c.title,
      hint: 'After the Boom, 1927 to 1945',
      href: interwarHref(c),
      aliases: [],
    })),
    ...afterChapters.map((c) => ({
      entity_type: 'island_story' as const,
      entity_id: `${afterSeries.slug}/${c.slug}`,
      label: c.title,
      hint: 'After 1945, 1945 to 2026',
      href: afterHref(c),
      aliases: [],
    })),
  ]
}

let cache: LinkOption[] | null = null
export function linkOptions(): LinkOption[] {
  if (!cache) {
    const places = placeOptions(directory)
    cache = [...places, ...villageOptions(new Set(places.map((o) => o.entity_id))), ...eventOptions(), ...islandStoryOptions()]
  }
  return cache
}
export const placeLinkOptions = () => linkOptions().filter((o) => o.entity_type !== 'event' && o.entity_type !== 'island_story')
export const eventLinkOptions = () => linkOptions().filter((o) => o.entity_type === 'event')
export const islandStoryLinkOptions = () => linkOptions().filter((o) => o.entity_type === 'island_story')

const key = (r: LinkRef) => r.entity_type + ':' + r.entity_id
let index: Map<string, LinkOption> | null = null
let aliases: Map<string, LinkOption> | null = null
/**
 * The record a link names. A link made under an id the record no longer goes by (its gazetteer id,
 * its P-id, a research id that was once its alone) still finds it, so renaming never orphans a story.
 */
export function findLinkOption(ref: LinkRef): LinkOption | undefined {
  index ??= new Map(linkOptions().map((o) => [key(o), o]))
  const hit = index.get(key(ref))
  if (hit) return hit
  if (!aliases) {
    aliases = new Map()
    for (const e of directory) {
      const [own, ...others] = refsForEntry(e)
      const option = own && index.get(key(own))
      if (option) for (const r of others) if (!index.has(key(r))) aliases.set(key(r), option)
    }
  }
  return aliases.get(key(ref))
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
    const given = { entity_type, entity_id } as LinkRef
    const pattern = ENTITY_ID_PATTERN[given.entity_type]
    const option = pattern?.test(entity_id) ? findLinkOption(given) : undefined
    // Stored under the record's current id, whatever id it was given by.
    const ref = option ? { entity_type: option.entity_type, entity_id: option.entity_id } : null
    if (!ref || seen.has(key(ref))) continue
    seen.add(key(ref))
    out.push(ref)
    if (out.length >= max) break
  }
  return out
}

/** Labels and addresses for a story's links. A link to a record that is gone is left out. */
export function publicLinks(refs: LinkRef[]): PublicLink[] {
  const seen = new Set<string>()
  return refs.flatMap((r) => {
    const o = findLinkOption(r)
    if (!o || seen.has(key(o))) return []
    seen.add(key(o))
    return [{ entity_type: o.entity_type, entity_id: o.entity_id, label: o.label, href: o.href }]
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

/**
 * A record named as "type:id", with every id it answers to, for "all stories about this". Unknown
 * or malformed values give nothing, so the listing falls back to every story.
 */
export function aboutRecord(value: string | null | undefined): { option: LinkOption; refs: LinkRef[] } | undefined {
  const m = /^(place|building|business|event|island_story):(.{1,200})$/.exec(value ?? '')
  if (!m) return undefined
  const type = m[1] as EntityType
  if (!ENTITY_ID_PATTERN[type].test(m[2])) return undefined
  const option = findLinkOption({ entity_type: type, entity_id: m[2] })
  if (!option) return undefined
  const own: LinkRef = { entity_type: option.entity_type, entity_id: option.entity_id }
  const refs = [own, ...directory.filter((e) => canonicalPlaceId(e) === option.entity_id).flatMap(refsForEntry)]
  const seen = new Set<string>()
  return { option, refs: refs.filter((r) => !seen.has(key(r)) && !!seen.add(key(r))) }
}
