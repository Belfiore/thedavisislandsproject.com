'use client'
// The published catalog (src/content/evidence.ts) in the drawer's terms: a source as a numbered
// note, a claim as a cited paragraph with its evidence label, a dispute as both accounts together.
import { Cite } from './citations'
import { Qualifier, type Passage } from './parts'
import type { RecordSource } from './sources'
import type { ExternalPhoto } from './media'
import { sources as catalogSources, type Claim } from '@/content/evidence'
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

/** A claim in its own words, cited, with its label when it is not verified. */
export const claimPassage = (c: Claim): Passage => ({
  key: c.id,
  text: c.value,
  cite: c.source_refs,
  qualifier: c.label || undefined,
})

/**
 * Accounts that disagree, under the question they answer. Every account is shown, with its sources
 * and label; the record keeps all of them until research settles one.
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
      <h4>Sources disagree: {question}</h4>
      <ul>
        {accounts.map((a, i) => (
          <li key={a.key ?? i} data-claim-id={a.key}>
            {a.text}
            <Cite ids={a.cite} />
            {a.qualifier && (
              <>
                {' '}
                <Qualifier>{a.qualifier}</Qualifier>
              </>
            )}
          </li>
        ))}
      </ul>
      <p>Each account is kept until research can settle which is right.</p>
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
  note: e.note || undefined,
  rights: 'All rights reserved by Chip Weiner Photographic Arts. Link only.',
  also: e.open_archive.map((p) => ({ title: p.caption, url: p.source_url, credit: p.credit_line })),
})
