import { ArrowUpRight } from 'lucide-react'
import { type ReactNode } from 'react'
import {
  source,
  claim,
  group,
  building,
  addressCaption,
  disputes,
  conflicts,
  required,
  assets,
  dateText,
  type Claim,
  type Dispute,
} from '@/content/evidence'

const bylines: Record<string, string> = {
  'src-0001': 'Covington',
  'src-0003': 'Kite-Powell',
  'src-0004': 'Kite-Powell',
  'src-0005': 'Civic Association',
  'src-0009': 'Kite-Powell',
  'src-0010': 'Tampa Bay History Center',
  'src-0011': 'National Register',
  'src-0012': 'National Register',
  'src-0013': 'Florida Supreme Court',
  'src-0016': 'Coast Survey',
  'src-0017': 'USGS',
  'src-0018': 'USGS',
  'src-0020': 'Burgert collection',
  'src-0023': 'Young plan · USF',
  'src-0031': 'City of Tampa',
  'src-0034': 'OpenStreetMap',
}
export function SourceLinks({ ids }: { ids: string[] }) {
  return (
    <span className="sourceLinks">
      {ids.map((id) => {
        const s = source(id)
        return (
          <a
            key={id}
            data-source-id={id}
            href={s.href}
            title={s.title}
            target={s.href.startsWith('/') ? undefined : '_blank'}
            rel="noreferrer"
          >
            {bylines[id] ?? s.title}
            {['src-0011', 'src-0012'].includes(id) && ' · ' + s.date.slice(0, 4)}{' '}
            <ArrowUpRight size={12} />
          </a>
        )
      })}
    </span>
  )
}
function Statement({
  row,
  children,
  sources = row.source_refs,
  uncertain = false,
}: {
  row: Claim
  children?: ReactNode
  sources?: string[]
  uncertain?: boolean
}) {
  const photographs = uncertain
    ? []
    : assets.filter((a) => row.assetIds.some((id) => id === a.assetId))
  const site = ['clm-0098', 'clm-0106'].includes(row.id) ? building(row.subject) : undefined
  const label = uncertain ? 'Unverified' : row.label
  if (
    !row.id ||
    !sources.length ||
    (!label && !['verified_primary_fact', 'corroborated_fact'].includes(row.evidence_class))
  )
    throw new Error('Missing evidence')
  return (
    <div
      className="statement"
      data-claim-id={row.id}
      data-evidence={uncertain ? 'unverified_assertion' : row.evidence_class}
      data-alternative={uncertain || undefined}
      data-event-ids={row.eventIds.join(' ') || undefined}
    >
      {site && (
        <p className="eyebrow" data-building={site.id}>
          {site.name.split(',')[0].split(' (')[0]} · {site.id}
        </p>
      )}
      {row.id === 'clm-0010' && <p className="eyebrow">Small island · Map label</p>}
      {row.id === 'clm-0072' && <p className="eyebrow">A proposal at the same corner</p>}
      {label && <strong className="evidenceLabel">{label}</strong>}
      <div className="factText">{children ?? row.value}</div>
      <SourceLinks ids={sources} />
      <small className="claimKey">{row.id}</small>
      {photographs.length > 0 && !children && (
        <div className="sourceLinks printSources">
          {photographs.map((a) => (
            <a
              key={a.assetId}
              data-asset-id={a.assetId}
              href={a.url}
              target="_blank"
              rel="noreferrer"
            >
              Negative {a.negative} <ArrowUpRight size={12} />
            </a>
          ))}
        </div>
      )}
    </div>
  )
}
export function AddressConflict() {
  return (
    <aside className="catalogNote" data-conflict-id={addressCaption.conflictId}>
      <p className="eyebrow">Conflicting caption · {addressCaption.conflictId}</p>
      <Statement row={claim('clm-0104')} sources={addressCaption.sources} uncertain>
        <a href={addressCaption.url} data-asset-id={addressCaption.assetId}>
          Library caption · {dateText(addressCaption.date)} · {addressCaption.title}
        </a>
      </Statement>
    </aside>
  )
}
export function Evidence({ id }: { id: string }) {
  const rows = group(id)
  if (id === 'clm-0104')
    return (
      <section className="dispute">
        <h3>Which address?</h3>
        <Statement row={rows[0]} />
        <AddressConflict />
      </section>
    )
  if (id.startsWith('clm-')) return <Statement row={rows[0]} />
  const register = required(conflicts, id)
  const hotel = assets.find((a) => a.assetId === 'ast-0036')!
  return (
    <section className="dispute" data-conflict-id={id}>
      <p className="eyebrow">Sources disagree · {id}</p>
      <h3>{disputes[id as Dispute].heading}</h3>
      {rows.map((row) => (
        <Statement key={row.id} row={row} />
      ))}
      {id === 'cfl-0014' && (
        <Statement row={claim('clm-0088')} sources={['src-0001']} uncertain>
          {register.alternative}
        </Statement>
      )}
      {(id === 'cfl-0011' || id === 'cfl-0021') && (
        <div data-conflict-id="cfl-0021" className="catalogNote">
          <strong>Two dates for the same photograph</strong>
          <Statement row={claim('clm-0099')}>
            Inscription · {dateText(claim('clm-0099').start!)}
          </Statement>
          <Statement row={claim('clm-0099')} uncertain>
            Library catalog · <a href={hotel.url}>{dateText(hotel.date)}</a>
          </Statement>
        </div>
      )}
    </section>
  )
}
export function EvidenceList({ ids }: { ids: string[] }) {
  return (
    <div className="evidenceList">
      {ids.map((id) => (
        <Evidence key={id} id={id} />
      ))}
    </div>
  )
}
export function Observation({ id, children }: { id: string; children: ReactNode }) {
  const [row] = group(id)
  if (!row || !id.startsWith('clm-')) throw new Error('Observations must identify one claim')
  return <Statement row={row}>{children}</Statement>
}
