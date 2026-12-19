// Server. One section for every page that shows memories beside the record: a place, a storm, a
// Village building, an Island Story. It reads the shared cache (queries.ts) and has three states:
//
// - Stories: a small collection under a heading of the page's choosing, marked as recollections so
//   no one takes them for the research above.
// - None yet: one quiet line inviting a first memory. No empty grid, nothing that makes the page
//   look unfinished.
// - Not available (switched off, or not answering): nothing at all. An outage is not "no stories",
//   and the historical page around it renders exactly as before.
import Link from 'next/link'
import { ArrowRight, PenLine } from 'lucide-react'
import { memoriesFor } from '@/resident-stories/queries'
import { writeHref } from '@/resident-stories/write-href'
import type { LinkRef } from '@/resident-stories/types'
import { ContextualSharePrompt, ResidentStoryGrid } from './cards'

export type MemoriesProps = {
  /** Every record whose stories belong here. The first is the one a new story is linked to. */
  refs: LinkRef[]
  /** The record's name, as the page gives it. */
  name: string
  heading?: string
  /** The invitation when there are no stories yet. */
  invite?: string
  /** The page a writer came from, to find their way back. */
  from?: string
  /** How many cards to show. More than this links to the full list. */
  limit?: number
  /** A link to every related story, when there are more than `limit`. */
  allHref?: string
  id?: string
  className?: string
}

export async function ResidentMemoriesSection({
  refs,
  name,
  heading,
  invite,
  from,
  limit = 3,
  allHref,
  id = 'resident-memories',
  className = '',
}: MemoriesProps) {
  if (!refs.length) return null
  const { stories, total, available } = await memoriesFor(refs, limit)
  if (!available) return null
  const share = refs[0]
  const context = { ref: share, name }
  if (!stories.length)
    return (
      <section className={'rsMemories empty ' + className} aria-label="Resident stories" data-memories="0">
        <ContextualSharePrompt inline context={context} from={from} title={invite ?? `Have a memory of ${name}?`} />
      </section>
    )
  const titleId = id + '-title'
  return (
    <section className={'rsMemories ' + className} aria-labelledby={titleId} data-memories={total}>
      <div className="rsMemoriesHead">
        <p className="rsLabel">Resident stories</p>
        <h2 id={titleId}>{heading ?? `Memories of ${name}`}</h2>
        <p className="rsMemoriesNote">
          Recollections shared by people who were there, each read by an editor. They sit beside the record. They do not
          change it.
        </p>
      </div>
      <ResidentStoryGrid stories={stories} label={heading ?? `Memories of ${name}`} />
      <p className="rsMemoriesFoot">
        <Link className="rsInlineLink" href={writeHref(share, from)}>
          <PenLine size={16} aria-hidden /> {(invite ?? `Have a memory of ${name}?`) + ' Share your story'}
        </Link>
        {total > stories.length && allHref && (
          <Link className="rsInlineLink" href={allHref}>
            All {total} stories <ArrowRight size={16} aria-hidden />
          </Link>
        )}
      </p>
    </section>
  )
}

/** The listing page filtered to one record. */
export const aboutHref = (r: LinkRef) => '/stories/residents?about=' + encodeURIComponent(r.entity_type + ':' + r.entity_id)
