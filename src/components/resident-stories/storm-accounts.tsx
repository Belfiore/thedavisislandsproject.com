'use client'
// Resident accounts of the storm chosen on /storms. Every storm's accounts arrive with the page in
// one read (memoriesByEntity), so changing storms never waits on the network and an answer for an
// earlier choice can never land under a later one.
import Link from 'next/link'
import { PenLine } from 'lucide-react'
import { writeHref } from '@/resident-stories/write-href'
import type { StorySummary } from '@/resident-stories/types'
import { ContextualSharePrompt, ResidentStoryGrid } from './cards'

export type StormAccountsData = {
  groups: Record<string, { stories: StorySummary[]; total: number }>
  available: boolean
}

/** "Hurricane Helene", "Tropical Storm Eta", "the 1921 Tampa Bay hurricane". */
export function stormName(s: { name: string | null; title: string; label: string }) {
  if (s.name) {
    const at = s.title.indexOf(s.name)
    return at >= 0 ? s.title.slice(0, at + s.name.length) : s.name
  }
  return 'the ' + s.label
}

export function StormAccounts({
  storm,
  data,
}: {
  storm: { id: string; name: string | null; title: string; label: string }
  data?: StormAccountsData
}) {
  if (!data?.available) return null
  const ref = { entity_type: 'event' as const, entity_id: storm.id }
  const name = stormName(storm)
  const group = data.groups['event:' + storm.id]
  const invite = `What do you remember about ${name}?`
  // Back to this storm, not to Helene, after writing.
  const from = '/storms?event=' + storm.id + '#tracks'
  if (!group?.stories.length)
    return (
      <div className="stormAccounts empty" data-storm-accounts={storm.id} data-memories="0">
        <ContextualSharePrompt inline context={{ ref, name }} from={from} title={invite} />
      </div>
    )
  return (
    <section className="stormAccounts" aria-labelledby="storm-accounts-title" data-storm-accounts={storm.id} data-memories={group.total}>
      <div className="rsMemoriesHead">
        <p className="rsLabel">Resident accounts · not measurements</p>
        <h3 id="storm-accounts-title">Resident accounts of {name}</h3>
        <p className="rsMemoriesNote">
          What people on the island remember. The water levels, tracks and flood maps on this page come from gauges and
          models, and these accounts do not change them.
        </p>
      </div>
      <ResidentStoryGrid stories={group.stories} headingLevel={4} label={`Resident accounts of ${name}`} />
      <p className="rsMemoriesFoot">
        <Link className="rsInlineLink" href={writeHref(ref, from)}>
          <PenLine size={16} aria-hidden /> {invite} Share your story
        </Link>
        {group.total > group.stories.length && (
          <Link className="rsInlineLink" href={'/stories/residents?about=' + encodeURIComponent('event:' + storm.id)}>
            All {group.total} accounts
          </Link>
        )}
      </p>
    </section>
  )
}
