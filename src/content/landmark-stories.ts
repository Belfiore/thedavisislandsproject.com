// A landmark's story, highlights, photographs in date order and sources, compiled from research
// batch 95xx (and, for the five waterfront landmarks, batch 93xx) by
// scripts/compile-landmark-catalog.mjs. Fetched with the drawer the first time one opens, so no
// page waits for it. Photographs are never copied: each is shown from its repository's address.
import type { Milestone } from './landmarks'

export type StoryPhoto = {
  asset_id: string
  year: number
  /** "16 November 1926", or the year alone. */
  date: string
  sort: string
  /** What the library that holds it says about the date, where that differs from ours. */
  date_note?: string
  caption: string
  creator: string
  repository: string
  rights_status: 'public_domain' | 'credited_link' | 'cc_by' | 'cc_by_sa'
  licence: { name: string; href: string }
  credit_line: string
  /** The picture research verified, served by its repository. */
  image_url: string
  /** A smaller rendition of the same item from the same repository, for strips and cards. */
  thumb_url: string
  /** The repository's record of the picture. */
  source_url: string
  batch: string
}
export type StorySource = { id: string; title: string; publisher: string; date: string | null; url: string | null }
export type LandmarkStory = {
  slug: string
  paragraphs: string[]
  highlights: string[]
  lead: string | null
  media: StoryPhoto[]
  sources: StorySource[]
  /** The verified waterfront record of PR #29, for the five waterfront landmarks. */
  record: { kind: string; summary: string; facts: [string, string][]; milestones: Milestone[]; cautions: string[] } | null
}

let all: Promise<Record<string, LandmarkStory>> | undefined
/** The story of one landmark, fetched once with all the others. */
export function loadStory(slug: string): Promise<LandmarkStory | undefined> {
  all ??= import('./landmark-stories.generated.json').then((m) => (m.default ?? m) as unknown as Record<string, LandmarkStory>)
  return all.then((stories) => stories[slug])
}
