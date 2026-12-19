// Private addresses. Davis Islands is a neighborhood of homes, and a memory often starts "we lived
// at...". A house number and street in a published story points strangers at someone's front door,
// so editors are shown every address-like phrase before they publish, except the public addresses
// the site already records (Village storefronts, landmarks, directory entries).
//
// This is a prompt for an editor, not a filter. It never edits a contributor's words, and nothing
// here places a story on the map: stories reach the map only through records the site already has.
import { directory } from '@/content/directory'
import { village } from '@/content/village'

const SUFFIX =
  'Avenue|Ave|Street|St|Boulevard|Blvd|Drive|Dr|Court|Ct|Place|Pl|Lane|Ln|Way|Circle|Cir|Road|Rd|Terrace|Ter|Parkway|Pkwy|Plaza|Row|Trail|Walk'
const ADDRESS = new RegExp(
  String.raw`\b\d{1,5}[A-Za-z]?\s+(?:(?:N|S|E|W|North|South|East|West)\.?\s+)?(?:[A-Z][A-Za-z'’-]+\.?\s+){1,3}(?:${SUFFIX})\b\.?`,
  'g',
)

const WORDS: Record<string, string> = {
  avenue: 'ave',
  street: 'st',
  boulevard: 'blvd',
  drive: 'dr',
  court: 'ct',
  place: 'pl',
  lane: 'ln',
  circle: 'cir',
  road: 'rd',
  terrace: 'ter',
  parkway: 'pkwy',
  north: 'n',
  south: 's',
  east: 'e',
  west: 'w',
}
/** "238 East Davis Boulevard." and "238 E. Davis Blvd" read the same. */
export const normalAddress = (s: string) =>
  s
    .toLowerCase()
    .replace(/[.,’']/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => WORDS[w] ?? w)
    .join(' ')

let known: Set<string> | null = null
/** Addresses the site already publishes from its own records. */
export function publicAddresses(): Set<string> {
  if (known) return known
  known = new Set<string>()
  const add = (a?: string | null) => {
    // An entry may list several ("201-205 E Davis Blvd; 207 E Davis Blvd").
    for (const part of (a ?? '').split(/[;/]|\band\b/)) {
      const m = part.match(ADDRESS) ?? part.match(/\b\d{1,5}[A-Za-z]?\s+.+/)
      if (m) known!.add(normalAddress(m[0]))
    }
  }
  for (const e of directory) add(e.address)
  for (const b of village.buildings) add(b.address)
  for (const u of village.units) add(u.address)
  for (const o of village.occupancies) add(o.address)
  return known
}

/** Address-like phrases in a story that are not public records: each once, as written. */
export function addressMentions(text: string, publicOnes: Set<string> = publicAddresses()): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const m of text.matchAll(ADDRESS)) {
    const phrase = m[0].replace(/[.,]$/, '').trim()
    const key = normalAddress(phrase)
    if (seen.has(key) || publicOnes.has(key)) continue
    seen.add(key)
    out.push(phrase)
  }
  return out
}
