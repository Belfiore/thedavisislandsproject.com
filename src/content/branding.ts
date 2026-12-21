// "Selling the Dream": Davis Islands advertising, postcards and signs, compiled from research batch
// 97xx by scripts/compile-branding.mjs. Every item links to its repository; pictures load from the
// repository's own address and nothing is copied. Items whose rights are not cleared (copyright
// undetermined, no statement, all rights reserved) carry no image address and open at the source.
import data from './branding.generated.json'

export type Group = 'ads' | 'postcards' | 'street' | 'maps'
export type Display = 'image' | 'link_only'
export type BrandClaim = {
  id: string
  value: string
  evidence: 'verified_primary_fact' | 'unverified_assertion' | 'interpretation'
  evidence_label: string
  citation: string
}
export type BrandItem = {
  id: string
  title: string
  short_title: string
  category: string
  category_label: string
  group: Group
  era: string
  year: number | null
  date_label: string
  sort: number
  /** The printed words exactly as research read them, quotation marks included. */
  copy: string | null
  /** How the words were read: "caption read on the preview", "title from item" … */
  copy_source: string | null
  visual_notes: string | null
  type_notes: string | null
  creator: string | null
  repository: string
  rights_status: string
  rights_label: string
  display: Display
  credit_line: string
  source_url: string
  image_url: string | null
  featured: boolean
  caution: string | null
  claims: BrandClaim[]
}
export type Exhibit = {
  hero: string[]
  ads: string[]
  emblem: string
  seal: string
  dredge: string
  street: string[]
  linen: string[]
  rendering: string
  quotes: { id: string; text: string }[]
  panels: string[]
  dredge_caption: string
}
export type BrandingRecord = {
  asOf: string
  batch: string
  groups: { key: Group; label: string; count: number }[]
  counts: { total: number; featured: number; shown: number; link_only: number }
  exhibit: Exhibit
  items: BrandItem[]
}

export const record = data as BrandingRecord
/** All items, oldest first; undated items last. */
export const items = record.items
export const exhibit = record.exhibit
export const groups = record.groups

const index = new Map(items.map((i) => [i.id, i]))
export const itemById = (id: string | null | undefined) => (id ? index.get(id) : undefined)
export const item = (id: string) => {
  const found = index.get(id)
  if (!found) throw new Error('Unknown branding item ' + id)
  return found
}

export const itemHref = (id: string) => '/branding?item=' + encodeURIComponent(id)

export type ArchiveFilter = { group: Group | ''; query: string; featured: boolean }
const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, "'")
/** The archive's one control bar: a category pill, a search box and the featured toggle. */
export function filterItems({ group, query, featured }: ArchiveFilter, list: BrandItem[] = items) {
  const terms = fold(query).split(/\s+/).filter(Boolean)
  return list.filter((i) => {
    if (group && i.group !== group) return false
    if (featured && !i.featured) return false
    if (!terms.length) return true
    const hay = fold(
      [
        i.title,
        i.copy,
        i.creator,
        i.repository,
        i.date_label,
        i.category_label,
        i.visual_notes,
        i.id,
      ]
        .filter(Boolean)
        .join(' '),
    )
    return terms.every((t) => hay.includes(t))
  })
}

/** The host a link-only card opens at, for its button: "oldtampaphotos.com". */
export const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, '')

/**
 * The rooftop sign over D. P. Davis Properties' sales office at 502 South Franklin Street, Tampa,
 * in three Burgert Brothers photographs of January 1925: by day, at dusk with the sign lit, and with
 * the corner crowded. The project names the sign among its logo's references (/about/branding).
 * Identified by comparing the photographs with the owner's description of the reference: a
 * two-storey corner building, shopfronts, awnings over the upper windows and an open-frame sign.
 */
export const roofSign = { day: 'ast-2202', dusk: 'ast-2204', corner: 'ast-2203' } as const
/** The Davis Islands Garage at 6 Columbia Drive and its corner sign, March 9, 1927. */
export const garageSign = 'ast-0049'
