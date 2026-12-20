'use client'
// The D. P. Davis and Davis-era houses layer on /explore: its legend and list (shown under its switch
// in map-layers.tsx), the pins over the map, and the preview card of one house. It is one layer among
// the others, on the island's own timeline: the landmarks, events and lots stay while it is on.
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import {
  architectText,
  builderText,
  conflictOf,
  costText,
  dateText,
  demolitionText,
  distanceText,
  documented,
  houseBySlug,
  houseHref,
  houses,
  sourceOf,
  timeline,
  lastYear,
  stateAt,
  statusText,
  tierBadge,
  unverified,
  TIER3_LABEL,
  type House,
  type MapState,
} from '@/content/houses'
import { StatusPill } from '@/components/houses/parts'
import type { GalleryItem } from '@/components/gallery/types'
import { RecordDrawer } from '@/components/record/drawer'
import { CitationScope, Cite, SourceNotes } from '@/components/record/citations'
import { RecordMedia } from '@/components/record/media'
import { Facts, FullRecordButton, Overview, RecordFoot, RecordLinks, RecordSection, Related, Timeline } from '@/components/record/parts'
import { orderSources, type RecordSource } from '@/components/record/sources'
import type { HouseMark } from './house-marks'
import './houses.css'

/** The houses drawn in a year: built by then, Tier 3 only on its own switch. */
export function shownHouses(year: number, tier3: boolean, selected?: House) {
  return houses
    .filter((h) => (h.tier < 3 || tier3 || h === selected) && (stateAt(h, year) !== 'unbuilt' || h === selected))
    .map((h) => ({ house: h, state: (stateAt(h, year) === 'unbuilt' ? 'standing' : stateAt(h, year)) as Exclude<MapState, 'unbuilt'> }))
}
export const marksOf = (list: ReturnType<typeof shownHouses>, selected?: House): HouseMark[] =>
  list.map(({ house, state }) => ({ slug: house.slug, point: house.point, tier: house.tier, state, selected: house === selected }))

const stateWord = (state: Exclude<MapState, 'unbuilt'>, h: House) =>
  state === 'standing' ? 'standing' : state === 'demolished' ? 'demolished ' + h.demolition!.year : 'probably demolished, date unconfirmed'

/** One pin over the map. A house that is gone is hollow and carries its demolition year. */
export function HousePins({
  list,
  selected,
  onSelect,
}: {
  list: ReturnType<typeof shownHouses>
  selected?: House
  onSelect: (h: House) => void
}) {
  return (
    <>
      {list.map(({ house: h, state }) => (
        <button
          key={h.slug}
          className={'housePin tier' + h.tier + ' ' + state + (h === selected ? ' active' : '')}
          data-house={h.slug}
          data-lon={h.point[0]}
          data-lat={h.point[1]}
          aria-label={`${h.address}: ${tierBadge(h)}, built ${h.year_built}, ${stateWord(state, h)}`}
          aria-pressed={h === selected}
          onClick={() => onSelect(h)}
        >
          <i aria-hidden="true" />
          {state !== 'standing' && (
            <span className="lossBadge" aria-hidden="true">
              {state === 'demolished' ? h.demolition!.year : '?'}
            </span>
          )}
          <span className="pinLabel" aria-hidden="true">
            {h.address}
          </span>
        </button>
      ))}
    </>
  )
}

/** The legend, the Tier 3 switch, the year's count and a list of every house shown. */
export function HouseLayerPanel({
  year,
  tier3,
  onTier3,
  onSelect,
}: {
  year: number
  tier3: boolean
  onTier3: (on: boolean) => void
  onSelect: (h: House) => void
}) {
  const at = (list: House[]) => {
    const states = list.map((h) => stateAt(h, year))
    return {
      built: states.filter((s) => s !== 'unbuilt').length,
      standing: states.filter((s) => s === 'standing').length,
      gone: states.filter((s) => s === 'demolished' || s === 'demolished_unconfirmed').length,
    }
  }
  const one = at(houses.filter((h) => h.tier === 1))
  const two = at(houses.filter((h) => h.tier === 2))
  const three = at(unverified)
  const listed = [...documented, ...(tier3 ? unverified : [])].filter((h) => stateAt(h, year) !== 'unbuilt')
  return (
    <section className="houseLayer" aria-label="Houses">
      <ul className="houseLegend">
        <li className="tier1">
          <i aria-hidden="true" />
          <span>
            <strong>D. P. Davis house</strong> · documented
          </span>
        </li>
        <li className="tier2">
          <i aria-hidden="true" />
          <span>
            <strong>Davis-era house</strong> · National Register, built by others
          </span>
        </li>
        <li className="lost">
          <i aria-hidden="true" />
          <span>
            <strong>Demolished</strong> · hollow pin, year, and a dashed ring where it stood
          </span>
        </li>
        <li className="tier3">
          <i aria-hidden="true" />
          <span>
            <strong>{TIER3_LABEL}</strong> · unverified
          </span>
        </li>
      </ul>
      <label className="tierSwitch">
        <input type="checkbox" checked={tier3} onChange={(e) => onTier3(e.target.checked)} />
        <span>
          Show the {unverified.length} Davis-era houses whose builder is not yet verified
          <small>County records date them to 1924-1926. None is attributed to Davis.</small>
        </span>
      </label>
      <p className="houseYearCount" aria-live="polite">
        <strong>{year === lastYear ? 'Today' : 'By the end of ' + year}</strong>
        <span>
          D. P. Davis houses: {one.standing} standing{one.gone ? `, ${one.gone} gone` : ''}
        </span>
        <span>
          Davis-era, National Register: {two.standing} standing{two.gone ? `, ${two.gone} gone` : ''}
        </span>
        {tier3 && <span>Builder not yet verified: {three.standing} standing</span>}
      </p>
      {year < lastYear && (
        <p className="houseMapCaveat">
          Before {lastYear} no building is drawn island-wide, only lots from aerial photographs from 1938: the pins stand on
          the land of the year.
        </p>
      )}
      <details className="houseIndex">
        <summary>Every house shown ({listed.length})</summary>
        <ul>
          {listed.map((h) => (
            <li key={h.slug}>
              <button onClick={() => onSelect(h)} className={'tier' + h.tier}>
                <span>{h.address}</span>
                <small>
                  {tierBadge(h)} · {h.year_built} · {stateWord(stateAt(h, year) as Exclude<MapState, 'unbuilt'>, h)}
                </small>
              </button>
            </li>
          ))}
        </ul>
      </details>
      <Link className="more" href="/houses">
        Read about the DPD Houses <ArrowUpRight size={17} />
      </Link>
    </section>
  )
}

/** A house's pictures as the record drawer and the gallery show them. A street scene says it is one. */
const houseItem = (m: House['media'][number]): GalleryItem => ({
  id: m.asset_id,
  src: m.image_url,
  alt: m.title,
  date: m.date_label,
  year: m.year,
  title: m.title,
  note: m.depicts === 'street' ? 'Street scene near the house' : undefined,
  creator: m.creator,
  credit: m.credit,
  rights: m.licence?.name,
  rightsHref: m.licence?.href,
  source: m.page_url,
  sourceLabel: 'See the original at ' + m.repository,
})
const houseSource = (id: string): RecordSource | undefined => {
  const s = sourceOf(id)
  return s
    ? { id: s.id, title: s.title, author: s.creator || undefined, publisher: s.repository || undefined, date: s.date || undefined, identifier: s.identifier || undefined, url: s.href }
    : undefined
}

/**
 * One house in the record drawer: its photographs, research's summary, its architectural record,
 * its dated events and any conflict in the evidence, and the houses beside it. The full dossier
 * stays on its own page.
 */
export function HouseDrawer({
  house: h,
  year,
  close,
  select,
}: {
  house: House
  year: number
  close: () => void
  /** Opens a neighbouring house in the same drawer. */
  select?: (slug: string) => void
}) {
  const state = stateAt(h, year)
  const items = h.media.map(houseItem)
  const featured = Math.max(0, h.media.findIndex((m) => m.asset_id === h.hero))
  const events = timeline.filter((t) => t.houses.includes(h.slug))
  const disputes = h.conflicts.flatMap((id) => conflictOf(id) ?? [])
  const sources = orderSources([h.sources, ...events.map((t) => t.sources), ...disputes.map((c) => c.sources)], houseSource)
  const neighbours = h.neighbors.flatMap((n) => {
    const other = houseBySlug(n.slug)
    return other ? [{ other, distance: n.distance_m }] : []
  })
  return (
    <CitationScope prefix={'house-' + h.id} sources={sources}>
      <RecordDrawer
        id="houseDrawer"
        recordKey={h.slug}
        where="explore"
        kind={tierBadge(h)}
        title={h.address}
        meta={[h.tier !== 3 && h.name !== h.address && h.name.replace(/, [^,]*$/, ''), 'Built ' + h.year_built]}
        status={
          <div className="drawerStatus">
            <StatusPill house={h} />
            {h.demolition?.confirmed && (
              <small>
                Permit {h.demolition.permit}, {dateText(h.demolition.date, true)}
              </small>
            )}
          </div>
        }
        notice={state === 'unbuilt' && <p className="drawerNote">Not yet built by the end of {year}.</p>}
        back="All places"
        onClose={close}
        closeLabel="Close house"
        className={'houseDrawer tier' + h.tier}
        data={{ 'data-house-drawer': h.slug }}
      >
        {(full) => (
          <>
            <RecordMedia title={h.address} items={items} featured={featured} />
            <Overview passages={[{ key: 'summary', text: h.summary, cite: h.sources }]} />
            {h.tier === 3 && (
              <p className="drawerNote">Not a documented D. P. Davis house. Only the county’s year of construction is known.</p>
            )}
            <FullRecordButton rest={events.length || disputes.length ? 'Its dated events and the evidence in question' : undefined} />
            <RecordSection id="house-facts" title="Architecture and first owners">
              <Facts
                facts={[
                  { label: 'Built', value: String(h.year_built), note: full ? h.year_built_basis : undefined },
                  { label: 'Architect', value: architectText(h) },
                  { label: 'Builder', value: full ? builderText(h) : undefined },
                  { label: 'Style', value: h.style ?? 'Not yet surveyed' },
                  { label: 'Original cost', value: costText(h), note: h.cost.source ?? undefined },
                  { label: 'First owners', value: full && h.first_owners.length ? h.first_owners.join('; ') : undefined },
                  {
                    label: 'National Register',
                    value: h.nrhp?.nris_id ? 'NRIS ' + h.nrhp.nris_id + (h.nrhp.listed_on ? ', listed ' + dateText(h.nrhp.listed_on) : '') : undefined,
                  },
                  { label: 'Today', value: statusText(h), note: full ? demolitionText(h) ?? undefined : undefined },
                ]}
              />
            </RecordSection>
            {full && events.length > 0 && (
              <RecordSection id="house-events" title="Dated events">
                <Timeline moments={events.map((t) => ({ key: t.id, date: t.label, text: t.title, cite: t.sources }))} />
              </RecordSection>
            )}
            {disputes.length > 0 && (
              <RecordSection id="house-evidence" title="Evidence in question">
                {disputes.map((c) => (
                  <aside className="rdDispute" key={c.id} data-conflict-id={c.id}>
                    <h4>{c.title}</h4>
                    <ul>
                      <li>
                        {c.what}
                        <Cite ids={c.sources} />
                      </li>
                    </ul>
                    {full && <p>{c.status}</p>}
                  </aside>
                ))}
              </RecordSection>
            )}
            {neighbours.length > 0 && select && (
              <RecordSection id="house-nearby" title="Houses nearby">
                <Related
                  items={neighbours.map(({ other, distance }) => ({
                    key: other.slug,
                    title: other.address,
                    detail: `${tierBadge(other)} · ${other.year_built} · ${distanceText(distance)} away`,
                    onSelect: () => select(other.slug),
                  }))}
                />
              </RecordSection>
            )}
            <RecordLinks>
              <Link className="primary" href={houseHref(h)}>
                Read house dossier
                <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
            </RecordLinks>
            <RecordFoot>
              <SourceNotes />
            </RecordFoot>
          </>
        )}
      </RecordDrawer>
    </CitationScope>
  )
}
