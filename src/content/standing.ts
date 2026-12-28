/**
 * How well a statement is known, in a reader's words, for View sources. The data keeps research's own
 * evidence class; `null` says nothing.
 */
export const standing = {
  verified_primary_fact: 'From an original record',
  corroborated_fact: 'Supported by the sources',
  interpretation: 'Our reading of the sources',
  estimate: 'An estimate',
  community_recollection: 'A resident’s memory',
  unverified_assertion: 'As reported',
  speculation: 'A theory',
  unknown: null,
} as const
export type Standing = keyof typeof standing
