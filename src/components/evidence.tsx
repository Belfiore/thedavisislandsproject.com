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
import { standing, type Standing } from '@/content/standing'

const bylines: Record<string, string> = {
  'src-8261': 'Bain · the three teammates',
  'src-8262': 'Keystone · Wainwright',
  'src-8263': 'Manchester Evening Herald · April 26, 1926, p. 10 · archive search',
  'src-8264': 'International Swimming Hall of Fame',
  'src-8265': 'Olympedia · competition results',
  'src-8266': 'Channel Swimming Dover',
  'src-8267': 'Smithsonian · Gertrude Ederle',
  'src-0194': 'Kite-Powell · Coliseum history',
  'src-0195': 'Weiner · Old Tampa Photos',
  'src-8241': 'Burgert Brothers · Chesapeake Avenue',
  'src-8242': 'Burgert Brothers · dance floor',
  'src-8243': 'Gandy · Super Foods',
  'src-8244': 'Gandy · demolition',
  'src-8245': 'Gandy · Coliseum Lanes',
  'src-0002': 'Meyer',
  'src-0043': 'Old Tampa Photos',
  'src-0051': 'That’s So Tampa',
  'src-1201': 'National Hurricane Center',
  'src-1207': 'NOAA',
  'src-1219': 'City of Tampa',
  'src-1223': 'WTSP',
  'src-1225': 'Airport authority · October',
  'src-1226': 'Airport authority · December',
  'src-1227': 'Aviation International News',
  'src-1228': 'Bay News 9',
  'src-1229': 'FEMA',
  'src-1230': 'Florida Politics',
  'src-1238': 'Los Angeles Times',
  'src-1239': 'The Weather Channel',
  'src-2201': 'Kite-Powell · thesis',
  'src-2207': 'Burgert collection',
  'src-2209': 'Hurst v. D. P. Davis Properties',
  'src-8201': 'Kite-Powell · pool history',
  'src-8202': 'Tampa Art Programs',
  'src-8211': 'Chirnside · account and deck plan',
  'src-8212': 'Kite-Powell · Sunland Tribune, pp. 104–107',
  'src-8213': 'Evening Star · sailing list',
  'src-8214': 'Associated Press · Sarasota Herald',
  'src-8215': 'Milwaukee Sentinel · illustrated feature',
  'src-8216': 'Berengaria · passenger list',
  'src-8217': 'TampaPix · clippings and records',
  'src-8218': 'Library of Congress',
  'src-8219': 'GG Archives · Majestic',
  'src-8220': 'US National Archives',
  'src-8221': 'White Star Line · dining saloon',
  'src-8203': 'City of Tampa · reopening',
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
/**
 * One statement from the record with its sources. `plain` is for every page but the stories: how well
 * it is known is said in a reader's words, and research's own number for it is left out.
 */
function Statement({
  row,
  children,
  sources = row.source_refs,
  uncertain = false,
  plain = false,
}: {
  row: Claim
  children?: ReactNode
  sources?: string[]
  uncertain?: boolean
  plain?: boolean
}) {
  const photographs = uncertain
    ? []
    : assets.filter((a) => row.assetIds.some((id) => id === a.assetId))
  const site = ['clm-0098', 'clm-0106'].includes(row.id) ? building(row.subject) : undefined
  const kind = uncertain ? 'unverified_assertion' : row.evidence_class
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
      data-evidence={kind}
      data-alternative={uncertain || undefined}
      data-event-ids={row.eventIds.join(' ') || undefined}
    >
      {site && (
        <p className="eyebrow" data-building={site.id}>
          {site.name.split(',')[0].split(' (')[0]}
        </p>
      )}
      {row.id === 'clm-0010' && <p className="eyebrow">Small island · Map label</p>}
      {row.id === 'clm-0072' && <p className="eyebrow">A proposal at the same corner</p>}
      {label && <strong className="evidenceLabel">{plain ? (standing[kind as Standing] ?? label) : label}</strong>}
      <div className="factText">{children ?? row.value}</div>
      <SourceLinks ids={sources} />
      {!plain && <small className="claimKey">{row.id}</small>}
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
export function AddressConflict({ plain }: { plain?: boolean }) {
  return (
    <aside className="catalogNote" data-conflict-id={addressCaption.conflictId}>
      <p className="eyebrow">{plain ? 'Another address' : `Conflicting caption · ${addressCaption.conflictId}`}</p>
      <Statement row={claim('clm-0104')} sources={addressCaption.sources} uncertain plain={plain}>
        <a href={addressCaption.url} data-asset-id={addressCaption.assetId}>
          Library caption · {dateText(addressCaption.date)} · {addressCaption.title}
        </a>
      </Statement>
    </aside>
  )
}
export function Evidence({ id, plain }: { id: string; plain?: boolean }) {
  const rows = group(id)
  if (id === 'clm-0104')
    return (
      <section className="dispute">
        <h3>Which address?</h3>
        <Statement row={rows[0]} plain={plain} />
        <AddressConflict plain={plain} />
      </section>
    )
  if (id.startsWith('clm-')) return <Statement row={rows[0]} plain={plain} />
  const register = required(conflicts, id)
  const hotel = assets.find((a) => a.assetId === 'ast-0036')!
  return (
    <section className="dispute" data-conflict-id={id}>
      <p className="eyebrow">Sources disagree{!plain && ` · ${id}`}</p>
      <h3>{disputes[id as Dispute].heading}</h3>
      {id === 'cfl-2207' && (
        <p>
          Meyer and Covington spell the Atlanta buyer’s surname Cloughton. The similar firm name
          Wynne-Claughton may be unrelated. For the later Bay Circle sale, Meyer gives McNeel and
          Covington gives McNeill.
        </p>
      )}
      {rows.map((row) => (
        <Statement key={row.id} row={row} plain={plain} />
      ))}
      {id === 'cfl-0014' && (
        <Statement row={claim('clm-0088')} sources={['src-0001']} uncertain plain={plain}>
          {register.alternative}
        </Statement>
      )}
      {(id === 'cfl-0011' || id === 'cfl-0021') && (
        <div data-conflict-id="cfl-0021" className="catalogNote">
          <strong>Two dates for the same photograph</strong>
          <Statement row={claim('clm-0099')} plain={plain}>
            Inscription · {dateText(claim('clm-0099').start!)}
          </Statement>
          <Statement row={claim('clm-0099')} uncertain plain={plain}>
            Library catalog · <a href={hotel.url}>{dateText(hotel.date)}</a>
          </Statement>
        </div>
      )}
    </section>
  )
}
export function EvidenceList({ ids, plain }: { ids: string[]; plain?: boolean }) {
  return (
    <div className="evidenceList">
      {ids.map((id) => (
        <Evidence key={id} id={id} plain={plain} />
      ))}
    </div>
  )
}
export function Observation({ id, children }: { id: string; children: ReactNode }) {
  const [row] = group(id)
  if (!row || !id.startsWith('clm-')) throw new Error('Observations must identify one claim')
  return (
    <Statement row={row} plain>
      {children}
    </Statement>
  )
}
