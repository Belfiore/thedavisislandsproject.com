'use client'
// The master timeline, 1860 to 1934: every event with its date precision and evidence class, filtered
// by years and by evidence. Without scripts it shows the list it opens on.
import { useState } from 'react'
import {
  eraOf,
  eras,
  eventDate,
  evidenceText,
  precisionText,
  timeline,
  type Era,
  type EvidenceClass,
} from '@/content/creation'

const groups: { key: 'all' | 'primary' | 'corroborated' | 'reading' | 'unverified'; label: string; classes: EvidenceClass[] }[] = [
  { key: 'all', label: 'All evidence', classes: [] },
  { key: 'primary', label: 'Primary record', classes: ['verified_primary_fact'] },
  { key: 'corroborated', label: 'Corroborated', classes: ['corroborated_fact'] },
  { key: 'reading', label: 'Interpretation or estimate', classes: ['interpretation', 'estimate'] },
  { key: 'unverified', label: 'Unverified', classes: ['unverified_assertion', 'speculation', 'unknown', 'community_recollection'] },
]

export function MasterTimeline({ initial = 'all', id = 'timeline' }: { initial?: Era | 'all'; id?: string }) {
  const [era, setEra] = useState<Era | 'all'>(initial)
  const [kind, setKind] = useState<(typeof groups)[number]['key']>('all')
  const classes = groups.find((g) => g.key === kind)!.classes
  const rows = timeline.filter(
    (e) => (era === 'all' || eraOf(e.start) === era) && (!classes.length || classes.includes(e.evidence_class)),
  )
  return (
    <div className="masterTimeline" id={id}>
      <div className="tlFilters">
        <div role="group" aria-label="Years" className="tlChips">
          {eras.map((e) => (
            <button key={e.key} type="button" aria-pressed={era === e.key} onClick={() => setEra(e.key)}>
              {e.label}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Evidence" className="tlChips">
          {groups.map((g) => (
            <button key={g.key} type="button" aria-pressed={kind === g.key} onClick={() => setKind(g.key)}>
              {g.label}
            </button>
          ))}
        </div>
      </div>
      <p className="tlCount" aria-live="polite">
        {rows.length} of {timeline.length} events
      </p>
      {rows.length ? (
        <ol className="tlList">
          {rows.map((e) => (
            // A link to a row (the island timeline sends readers here) lands it below the sticky
            // chapter rail, which is about 58 px tall, rather than under it.
            <li
              key={e.id}
              id={'timeline-' + e.id}
              data-event-id={e.id}
              data-evidence={e.evidence_class}
              style={{ scrollMarginTop: 76 }}
            >
              <span className="tlDate">{eventDate(e.start, e.end, e.precision)}</span>
              <span className="tlTitle">{e.title}</span>
              <span className="tlMeta">
                <span className="tlBadge precision" title="Date precision">
                  {precisionText[e.precision] ?? e.precision}
                </span>
                <span
                  className={'tlBadge evidence ' + e.evidence_class}
                  title={e.graded ? 'Graded in the research master timeline' : 'The most cautious class among this event’s claims'}
                >
                  {evidenceText[e.evidence_class]}
                  {!e.graded && '*'}
                </span>
                <span className="tlId">{e.id}</span>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="tlEmpty">No events match these filters.</p>
      )}
      <p className="tlNote">
        Evidence classes come from the research pack’s master timeline. An event marked * is not in that table,
        so it takes the most cautious class among its own claims.
      </p>
    </div>
  )
}
