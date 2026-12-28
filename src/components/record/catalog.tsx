'use client'
// The published catalog (src/content/evidence.ts) in the drawer's terms: a source as a numbered
// note, a claim as a cited paragraph, a question the sources answer differently with every answer.
import { Cite } from './citations'
import type { Passage } from './parts'
import type { RecordSource } from './sources'
import type { ExternalPhoto } from './media'
import { sources as catalogSources, type Claim } from '@/content/evidence'
import { otpNote } from '@/content/place-copy'
import type { OtpEntry } from '@/content/old-tampa-photos'

type CatalogSource = {
  id: string
  title: string
  href?: string | null
  creator?: string
  repository?: string
  date?: string
}

export function asSource(s: CatalogSource, extra: Partial<RecordSource> = {}): RecordSource {
  return {
    id: s.id,
    title: s.title,
    author: s.creator || undefined,
    publisher: s.repository || undefined,
    date: s.date || undefined,
    url: s.href || null,
    ...extra,
  }
}
const byId = new Map(catalogSources.map((s) => [s.id, s]))
/** A catalog source as a note, or nothing for an id the catalog does not publish. */
export const catalogNote = (id: string) => {
  const s = byId.get(id)
  return s ? asSource(s) : undefined
}

/** A claim in its own words, cited. Its evidence class is kept, and said once in View sources. */
export const claimPassage = (c: Claim): Passage => ({
  key: c.id,
  text: c.value,
  cite: c.source_refs,
  unchecked: c.label === 'Unverified' || undefined,
})

/**
 * A question the sources answer differently, with every answer and where each one comes from.
 */
export function DisputeBlock({
  id,
  question,
  accounts,
}: {
  id: string
  question: string
  accounts: Passage[]
}) {
  return (
    <aside className="rdDispute" data-conflict-id={id}>
      <h4>{question}</h4>
      <ul>
        {accounts.map((a, i) => (
          <li key={a.key ?? i} data-claim-id={a.key}>
            {a.text}
            <Cite ids={a.cite} />
          </li>
        ))}
      </ul>
    </aside>
  )
}

/** An Old Tampa Photos index entry as a card: the photograph stays at Old Tampa Photos. */
export const otpCard = (e: OtpEntry): ExternalPhoto => ({
  id: e.id,
  title: e.title,
  date: e.date_label,
  holder: 'Old Tampa Photos',
  url: e.page_url,
  note: otpNote(e) || undefined,
  rights: 'All rights reserved by Chip Weiner Photographic Arts. Link only.',
  also: e.open_archive.map((p) => ({ title: p.caption, url: p.source_url, credit: p.credit_line })),
})
