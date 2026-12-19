'use client'
// The D. P. Davis and Davis-era houses layer on /explore: its switch and legend, the pins over the
// map, the year slider that walks the houses from 1924 to today, and the preview card of one house.
// The list of houses in the panel gives every house without the map.
import Link from 'next/link'
import { ArrowUpRight, X, History } from 'lucide-react'
import {
  architectText,
  costText,
  dateText,
  documented,
  firstYear,
  heroOf,
  houseHref,
  houses,
  lastYear,
  stateAt,
  statusText,
  tierBadge,
  unverified,
  LAYER_TITLE,
  TIER3_LABEL,
  type House,
  type MapState,
} from '@/content/houses'
import { HouseFigure, SpecPlate, StatusPill, TierBadge } from '@/components/houses/parts'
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

/** The switch for the layer, in the panel beside the map. */
export function HouseLayerSwitch({ on, onToggle }: { on: boolean; onToggle: (on: boolean) => void }) {
  return (
    <label className="layerSwitch">
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onToggle(e.target.checked)} />
      <span className="switchTrack" aria-hidden="true" />
      <span>
        <strong>{LAYER_TITLE}</strong>
        <small>Davis’s houses, the Davis-era houses around them, and what has been lost</small>
      </span>
    </label>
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
    <section className="houseLayer" aria-label={LAYER_TITLE}>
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
          Before {lastYear} the map shows the coast only. Today’s buildings are drawn for {lastYear} alone, so
          the pins stand on open ground.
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

/** The year slider that replaces the dated stops while the houses layer is on. */
export function HouseYearBar({ year, onYear }: { year: number; onYear: (y: number) => void }) {
  const stops = [1926, 1931, 1989, 2014, 2020, lastYear]
  return (
    <div className="houseYears" role="group" aria-label="Houses by year">
      <History size={18} aria-hidden="true" />
      <input
        type="range"
        min={firstYear}
        max={lastYear}
        step={1}
        value={year}
        aria-label="Year"
        aria-valuetext={year === lastYear ? 'Today, December 2026' : 'End of ' + year}
        onChange={(e) => onYear(Number(e.target.value))}
      />
      <output>{year === lastYear ? 'Today' : year}</output>
      <div className="houseYearStops">
        {stops.map((y) => (
          <button key={y} aria-pressed={year === y} onClick={() => onYear(y)}>
            {y === lastYear ? 'Today' : y}
          </button>
        ))}
      </div>
    </div>
  )
}

/** The compact, photo-first preview of one house, with the way into its dossier. */
export function HouseDrawer({ house: h, year, close }: { house: House; year: number; close: () => void }) {
  const hero = heroOf(h)
  const state = stateAt(h, year)
  return (
    <section className={'houseDrawer tier' + h.tier} aria-labelledby="houseDrawerTitle">
      <div className="bar">
        <TierBadge house={h} />
        <button aria-label="Close house" title="Close" onClick={close}>
          <X size={20} />
        </button>
      </div>
      {hero ? <HouseFigure item={hero} eager className="drawerFigure" /> : <SpecPlate house={h} as="header" />}
      <h2 id="houseDrawerTitle">{h.address}</h2>
      {h.tier !== 3 && <p className="drawerName">{h.name}</p>}
      <div className="drawerStatus">
        <StatusPill house={h} />
        {h.demolition?.confirmed && (
          <small>
            Permit {h.demolition.permit}, {dateText(h.demolition.date, true)}
          </small>
        )}
      </div>
      {state === 'unbuilt' && <p className="drawerNote">Not yet built by the end of {year}.</p>}
      <dl className="drawerFacts">
        <div>
          <dt>Built</dt>
          <dd>{h.year_built}</dd>
        </div>
        <div>
          <dt>Original cost</dt>
          <dd>
            {costText(h)}
            {h.cost.source && <small>{h.cost.source}</small>}
          </dd>
        </div>
        <div>
          <dt>Architect</dt>
          <dd>{architectText(h)}</dd>
        </div>
        <div>
          <dt>Today</dt>
          <dd>{statusText(h)}</dd>
        </div>
      </dl>
      {h.tier === 3 && (
        <p className="drawerNote">
          Not a documented D. P. Davis house. Only the county’s year of construction is known.
        </p>
      )}
      <Link className="primary" href={houseHref(h)}>
        Read house dossier
        <ArrowUpRight size={18} />
      </Link>
    </section>
  )
}
