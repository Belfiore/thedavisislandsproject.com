// How a contributor's name appears on a story. The default is first name and last initial,
// "Margaret W.", so a legal last name is never published. A contributor may choose a pseudonym
// instead. The browser shows a live preview with the same function, but the server always
// recomputes the byline itself and never stores one a browser sent.

const space = /\s+/g
/** Letters (any script), marks, spaces, apostrophes, hyphens and full stops. No digits, no symbols. */
const nameShape = /^[\p{L}\p{M}][\p{L}\p{M}' .\u2019-]*$/u

export function cleanName(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  return value.normalize('NFC').replace(space, ' ').trim().slice(0, max)
}

export function validName(value: string, max: number) {
  return value.length >= 1 && value.length <= max && nameShape.test(value)
}

/** "Margaret" + "Whitaker" gives "Margaret W.". A hyphenated or two-part surname uses its first letter. */
export function defaultByline(first: string, last: string): string {
  const given = cleanName(first, 60)
  const family = cleanName(last, 80)
  if (!given) return ''
  const initial = [...family.replace(/^[^\p{L}]+/u, '')][0]
  return initial ? `${given} ${initial.toLocaleUpperCase('en-US')}.` : given
}

export const PSEUDONYM_MAX = 40
/** A pen name: short, letters, spaces and simple punctuation. No email addresses or links. */
export function validPseudonym(value: string) {
  return (
    value.length >= 2 &&
    value.length <= PSEUDONYM_MAX &&
    /^[\p{L}\p{M}0-9][\p{L}\p{M}0-9' .,\u2019-]*$/u.test(value) &&
    !/@|https?:|www\./i.test(value)
  )
}

/** The byline readers will see, from the fields a contributor controls. */
export function publicByline(input: {
  first_name: string
  last_name: string
  allow_pseudonym: boolean
  pseudonym: string | null
}): string {
  const pen = cleanName(input.pseudonym ?? '', PSEUDONYM_MAX)
  if (input.allow_pseudonym && pen && validPseudonym(pen)) return pen
  return defaultByline(input.first_name, input.last_name)
}
