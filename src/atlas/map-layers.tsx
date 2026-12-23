'use client'
// "On the map": every layer the island atlas can draw over the land of the year, as one list of
// switches. Each row says what the layer shows in the year chosen and, while it is on, its key, so
// what is on the map, what each mark means and how to turn it off are read in one place. The
// switches are kept in the address (`pins=0`, `events=0`, `places=0`, `stories=0`, `lots=0`, `compare=1`,
// `layer=houses`).
import { useId, type ReactNode } from 'react'
import { BookOpen } from 'lucide-react'
import { islandState } from '@/content/island-state'
import { lotSnapshots, lotSpanAt, lotStep } from '@/content/buildout'
import { houses, stateAt as houseState, LAYER_TITLE } from '@/content/houses'
import { present } from '@/content/records'
import { eventKinds, events, eventYear, happened } from './event-layer'
import { morePlaces, seenAt, spotsAt } from '@/content/place-layer'
import { pinnedIn } from './story-layer'
import { HouseLayerPanel } from './houses-layer'
import type { House } from '@/content/houses'
import './map-layers.css'

export type LayerKey = 'pins' | 'events' | 'places' | 'stories' | 'lots' | 'houses' | 'compare'
export type LayerState = Record<LayerKey, boolean>

const n = (x: number) => x.toLocaleString('en-US')
const yearText = (y: number) => (y === present ? 'today' : `by ${y}`)

/** One switch: its mark, its name, what it shows this year, and its key while on. */
function LayerRow({
  id,
  mark,
  title,
  detail,
  on,
  onChange,
  disabled,
  filtered,
  children,
}: {
  id: LayerKey | 'buildings'
  mark: ReactNode
  title: string
  detail: ReactNode
  on: boolean
  onChange?: (on: boolean) => void
  /** Why the switch cannot be used this year, in place of the switch. */
  disabled?: string
  /** The Places category or search narrowing this layer's pins, in words. */
  filtered?: string
  children?: ReactNode
}) {
  const uid = useId()
  const badge = on && !disabled && filtered
  return (
    <li className={'layerRow' + (on && !disabled ? ' on' : '') + (disabled ? ' unavailable' : '')} data-layer={id}>
      <label className="layerHead">
        <span className="layerMark" aria-hidden="true">
          {mark}
        </span>
        <span className="layerText">
          <span className="layerTitle">
            <b id={uid + 't'}>{title}</b>
            {/* A badge, not a line: choosing a category below must not move the list under the pointer. */}
            {badge && (
              <span className="layerBadge" id={uid + 'f'}>
                Filtered<span className="srOnly"> to {filtered} in Places</span>
              </span>
            )}
          </span>
          <small id={uid + 'd'}>{disabled ?? detail}</small>
        </span>
        {onChange && !disabled ? (
          <>
            <input
              type="checkbox"
              role="switch"
              checked={on}
              aria-labelledby={uid + 't'}
              aria-describedby={uid + 'd' + (badge ? ' ' + uid + 'f' : '')}
              onChange={(e) => onChange(e.target.checked)}
            />
            <span className="switchTrack" aria-hidden="true" />
          </>
        ) : null}
      </label>
      {on && !disabled && children && <div className="layerBody">{children}</div>}
    </li>
  )
}

/** A key of swatches: [class, words]. */
function Swatches({ items }: { items: [string, string][] }) {
  return (
    <ul className="landKey layerKey">
      {items.map(([kind, text]) => (
        <li key={kind}>
          <i className={kind} aria-hidden="true" />
          {text}
        </li>
      ))}
    </ul>
  )
}

export function MapLayers({
  year,
  layers,
  onLayer,
  filterLabel,
  tier3,
  onTier3,
  onSelectHouse,
}: {
  year: number
  layers: LayerState
  onLayer: (key: LayerKey, on: boolean) => void
  /** The directory's category or search while one narrows the pins, in words. */
  filterLabel?: string
  tier3: boolean
  onTier3: (on: boolean) => void
  onSelectHouse: (h: House) => void
}) {
  const today = year === present
  const state = islandState(year)
  const standing = state.landmarks.filter((l) => l.shown === 'standing').length
  const lost = state.landmarks.filter((l) => l.shown === 'lost').length
  const unbuilt = state.landmarks.filter((l) => l.shown === 'unbuilt').length
  const happenedBy = events.filter((e) => happened(e, year))
  const firstEvent = events[0]
  const span = today ? null : lotSpanAt(year)
  const at = span ? lotSnapshots[span.at] : null
  const next = span && span.next >= 0 ? lotSnapshots[span.next] : null
  const step = span?.kind === 'between' ? lotStep(span.at) : null
  const houseCount = houses.filter((h) => h.tier < 3 && houseState(h, year) !== 'unbuilt').length
  // The site's own places keep their labels; the dots are the other places with a point on this map.
  const dotted = morePlaces.filter((e) => !e.place && e.point && seenAt(e, year).on).length
  const points = spotsAt(year).length
  const told = pinnedIn(year).length
  return (
    <section className="mapLayers" aria-labelledby="mapLayersTitle">
      <h2 id="mapLayersTitle" className="sideTitle">
        On the map
      </h2>
      <ul className="layerList">
        <LayerRow
          id="pins"
          mark={<i className="markDot" />}
          title="Landmarks"
          detail={`${standing} standing${lost ? ` · ${lost} lost` : ''}${unbuilt ? ` · ${unbuilt} not yet built` : ''}${today ? '' : ` in ${year}`}`}
          on={layers.pins}
          filtered={filterLabel}
          onChange={(on) => onLayer('pins', on)}
        >
          <Swatches items={[['pinStanding', 'Standing'], ['pinLost', 'Lost: where it stood']]} />
        </LayerRow>
        <LayerRow
          id="events"
          mark={<i className="markDiamond" />}
          title="Events"
          detail={
            happenedBy.length
              ? `${happenedBy.length} ${yearText(year)}: ${eventKinds(happenedBy)}`
              : `None by ${year}. The first is in ${eventYear(firstEvent)}`
          }
          on={layers.events}
          filtered={filterLabel}
          onChange={(on) => onLayer('events', on)}
        >
          {happenedBy.length > 0 && <Swatches items={[['pinEvent', 'Where it happened. Point at a diamond for its name']]} />}
        </LayerRow>
        <LayerRow
          id="places"
          mark={<i className="markPlace" />}
          title="More places"
          detail={
            dotted
              ? `${dotted} ${yearText(year)} at ${points} ${points === 1 ? 'point' : 'points'}, shown once you zoom in`
              : `None with a known place on the map ${today ? 'today' : `in ${year}`}`
          }
          on={layers.places}
          filtered={filterLabel}
          onChange={(on) => onLayer('places', on)}
        >
          {dotted > 0 && (
            <Swatches
              items={[
                ['pinPlace', 'A place in the directory. Point at a dot for its name'],
                ['pinPlaces', 'Several places at one point: select it to list them'],
              ]}
            />
          )}
        </LayerRow>
        <LayerRow
          id="stories"
          mark={
            <i className="markStory">
              <BookOpen size={10} strokeWidth={2.4} />
            </i>
          }
          title="Island Stories"
          detail={
            year === 1926
              ? told
                ? `${told} ${yearText(year)} beside a place, and Helen Wainwright drawn swimming around the islands`
                : 'Helen Wainwright drawn swimming around the islands, an illustration'
              : told
                ? `${told} ${yearText(year)}, each beside the place where it is set`
                : `None set at a place on the map by ${year}`
          }
          on={layers.stories}
          onChange={(on) => onLayer('stories', on)}
          filtered={told ? filterLabel : undefined}
        >
          {told > 0 && (
            <ul className="landKey layerKey">
              <li>
                <i className="pinStory" aria-hidden="true">
                  <BookOpen size={8} strokeWidth={2.8} />
                </i>
                An Island Story. Point at a book for its title
              </li>
            </ul>
          )}
        </LayerRow>
        {today ? (
          <LayerRow
            id="buildings"
            mark={<i className="markBlock" />}
            title="Buildings"
            detail="Today’s, measured: City of Tampa outlines at 2025 lidar heights. Drawn for today only."
            on
          />
        ) : (
          <LayerRow
            id="lots"
            mark={<i className="markLot" />}
            title="Built lots"
            detail={
              !at
                ? ''
                : span!.kind === 'reading'
                  ? `Read from the aerial photograph of ${at.when}`
                  : span!.kind === 'between'
                    ? `No photograph of ${year}: as ${at.when} saw them, with lots built by ${next!.when} in gold`
                    : `No photograph since ${at.when}: as that one saw them`
            }
            disabled={
              at ? undefined : 'Not drawn before the first aerial photograph, of November 1938. Landmarks and houses stand as pins.'
            }
            on={layers.lots}
            onChange={(on) => onLayer('lots', on)}
          >
            {at && (
              <>
                <Swatches
                  items={[
                    ['lotBuilt', 'Built'],
                    ['lotEmpty', 'Empty'],
                    ['lotUnclear', 'Could not be told'],
                    ...(next ? ([['lotLater', `Built by ${next.years[0]}, year not known`]] as [string, string][]) : []),
                  ]}
                />
                <p className="layerNote">
                  {step
                    ? `${n(step.kept)} lots built in ${at.years.join('-')}; ${n(step.gained)} more by ${next!.years[0]}. `
                    : `${n(at.counts.built)} lots built, ${n(at.counts.unclear)} unclear. `}
                  Today’s lot lines. A lot says a building stood there, not its shape: those are known for today only.
                </p>
              </>
            )}
          </LayerRow>
        )}
        <LayerRow
          id="houses"
          mark={<i className="markHouse" />}
          title={LAYER_TITLE.replace(/, \d{4}-\d{4}$/, '')}
          detail={
            year < 1924
              ? 'Built 1924 to 1931. None yet.'
              : `${houseCount} documented ${yearText(year)}, and what has been lost`
          }
          on={layers.houses}
          onChange={(on) => onLayer('houses', on)}
        >
          <HouseLayerPanel year={year} tier3={tier3} onTier3={onTier3} onSelect={onSelectHouse} />
        </LayerRow>
        <LayerRow
          id="compare"
          mark={<i className="markShore" />}
          title="Today’s coastline"
          detail={`Today’s shore drawn over the land of ${year}`}
          disabled={today ? 'Drawn over an earlier year: choose one on the timeline.' : undefined}
          on={layers.compare}
          onChange={(on) => onLayer('compare', on)}
        >
          <Swatches items={[['today', 'Today’s coast']]} />
        </LayerRow>
      </ul>
    </section>
  )
}
