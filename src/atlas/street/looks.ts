// Which look a building may be drawn with in a given year. Pure rules, no rendering.
// A look is used only inside the dates it was seen, or forward from the newest view to the
// present. It is never used for a year before its first dated view.
import {
  building,
  changesOf,
  existence,
  heightAt,
  latestHeight,
  occupanciesOf,
  presenceIn,
  present,
  unitsOf,
  yearOf,
  type Change,
  type Standing,
} from '../../content/village'
import { front, record, type Front, type Level, type Look, type View } from './record'
import { met, type Shared } from './outline'
import { today } from './today'

export type Shown =
  /** Not drawn: open ground on dated evidence, or nothing recorded yet. */
  | Exclude<Standing, 'standing'>
  /** Standing, but no dated view covers the year. Drawn as a plain ghost block. */
  | 'unknown'
  /** The year falls within the dates this look was seen. */
  | 'observed'
  /** The newest look, shown after its last dated view. */
  | 'carried'
export type Appearance = {
  building: string
  shown: Shown
  look?: Look
  /** A short badge for the interface. */
  label: string
  /** One or two plain sentences on what is drawn and why. */
  detail: string
  height?: { value: number; level: Level; basis: string }
  confidence: Record<'position' | 'outline' | 'height' | 'facade' | 'colour' | 'signage', Level>
  /** Recorded physical changes after the last dated view, up to the year shown. */
  since: Change[]
  /**
   * Walls set on the parcel line so that neighbours touch. An interpretation of the city outline,
   * applied to each wall from the year its own evidence starts.
   */
  shared: Shared[]
  /** The present-day street survey laid over the look: what it changed and the survey rows used. */
  survey?: { note: string; rows: string[] }
}
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/** "2022-04" reads as "April 2022". */
export const monthText = (date: string) => {
  const [y, m] = date.split('-')
  return m ? months[Number(m) - 1] + ' ' + y : y
}
const dateOf = (v: View) => (v.kind === 'pano' ? v.month : v.date)
export const viewDates = (look: Look) => [look.from, ...look.views.flatMap((v) => dateOf(v) ?? [])].sort()
export const firstYear = (look: Look) => yearOf(look.from)!
export const lastYear = (look: Look) => Math.max(...viewDates(look).map((d) => yearOf(d)!))
const none: Appearance['confidence'] = { position: 'unknown', outline: 'unknown', height: 'unknown', facade: 'unknown', colour: 'unknown', signage: 'unknown' }

export function appearance(id: string, year: number): Appearance {
  const e = existence(id, year)
  const base = { building: id, since: [], shared: [], confidence: none }
  if (e.status !== 'standing')
    return {
      ...base,
      shown: e.status,
      label: e.status === 'absent' ? 'Open ground' : e.status === 'earlier' ? 'Earlier building' : 'Nothing known here',
      detail: e.note,
    }
  const f = front(id)
  const looks = f?.looks ?? []
  const b = building(id)!
  // Each shared wall is closed from the year the pair was first seen touching, and not before.
  const shared = f ? met(f, year).shared : []
  // The city outline is dated 2026. Used for an earlier year it only marks the position.
  const outlined: Level = year >= yearOf(b.outline.asOf)! ? 'measured' : 'approximate'
  let i = -1
  looks.forEach((look, k) => {
    if (firstYear(look) <= year) i = k
  })
  const dated = looks[i]
  const next = looks[i + 1]
  // The street survey is laid over the newest look for the present year, and for no other.
  const now = dated && year === present ? today(id, dated) : undefined
  const look = now?.look ?? dated
  if (!look || (year > lastYear(look) && next)) {
    return {
      ...base,
      shared,
      shown: 'unknown',
      label: 'Drawn as a plain block',
      detail:
        e.note +
        (look
          ? ` It was seen in ${monthText(viewDates(look).at(-1)!)} and looked different by ${monthText(next.from)}. We have no picture of it from ${year}.`
          : looks[0]
            ? ` The earliest picture we have of it is from ${monthText(looks[0].from)}.`
            : ' We have no picture of it yet.'),
      confidence: { ...none, position: 'approximate' },
    }
  }
  const dates = viewDates(look)
  const last = dates.at(-1)!
  const carried = year > lastYear(look)
  const survey = heightAt(id, year)
  const measured = survey ?? latestHeight(id)
  const value = f?.wall?.height ?? measured?.edge ?? 3.6
  const since = changesOf(id).filter((c) => c.physical && c.date > last && yearOf(c.date)! <= year)
  const seenIn = [...new Set(dates.map(monthText))]
  return {
    building: id,
    shown: carried ? 'carried' : 'observed',
    look,
    label: look.views.every((v) => v.kind === 'supplied')
      ? 'From undated photographs'
      : carried
        ? `Last seen ${monthText(last)}`
        : `As seen ${seenIn.length > 1 ? seenIn[0] + ' to ' + seenIn.at(-1) : seenIn[0]}`,
    detail:
      (now ? now.note + ' The drawing is an illustration. Signs follow the street survey of 2022 to 2025, and colors are estimates.' : look.note) +
      (now
        ? ''
        : carried
        ? ` Drawn from the ${monthText(last)} view.`
        : '') +
      (since.length ? ` ${since.length === 1 ? 'A change was' : since.length + ' changes were'} made after that view (${since.map((c) => c.date.slice(0, 7)).join(', ')}), so details may differ.` : ''),
    height: {
      value,
      level: f?.wall ? 'approximate' : survey ? 'measured' : 'approximate',
      basis: f?.wall?.basis.replace(/^Inferred\. /, '') ?? (survey ? `Its height is from the lidar survey of ${monthText(survey.asOf)}.` : measured ? `Its height is from the lidar survey of ${monthText(measured.asOf)}, later than this view.` : ''),
    },
    confidence: {
      position: outlined,
      outline: outlined,
      height: f?.wall ? 'approximate' : survey ? 'measured' : 'approximate',
      facade: carried && look.confidence.facade === 'observed' ? 'approximate' : look.confidence.facade,
      colour: look.confidence.colour,
      signage: look.confidence.signage,
    },
    since,
    shared,
    survey: now && { note: now.note, rows: now.rows },
  }
}

/** Shop bays of a building: one per research unit that has a frontage estimate, north to south. */
export function bays(f: Front, look: Look) {
  const from = Math.min(...look.faces.map((face) => face.from)),
    to = Math.max(...look.faces.map((face) => face.to))
  const units = unitsOf(f.building)
    .filter((u) => u.frontage && u.station !== null)
    .sort((a, b) => a.station! - b.station!)
  const total = units.reduce((sum, u) => sum + u.frontage!, 0)
  let at = from
  return units.map((unit) => {
    const width = (unit.frontage! / total) * (to - from)
    at += width
    return { unit, from: at - width, to: at }
  })
}
/** A sign is lettered only in a year with a dated sighting of that business in this building. */
export function signed(business: string, id: string, year: number) {
  return occupanciesOf(id).some((o) => o.business === business && presenceIn(o, year)?.presence === 'definite')
}
/** The street layout as matched to dated views. Earlier years show the roadway alone. */
export const streetscape = {
  from: '2022-04',
  views: [
    { kind: 'pano', id: 'bM-wJsLTLx4oLIomttbguw', month: '2022-04' },
    { kind: 'pano', id: 'hyfdUz6PvPG64M2uY1unww', month: '2024-07' },
    { kind: 'pano', id: '5RT51PiuB91jSHj7ek9Gfw', month: '2025-12' },
  ] satisfies View[],
  note: 'Two traffic lanes with a double yellow line and no median. Angled parking on both sides, planted kerb build-outs with oaks, gooseneck lamps and red brick crossings.',
  confidence: { layout: 'observed', widths: 'approximate', counts: 'approximate', planting: 'approximate' } satisfies Record<string, Level>,
}
export const furnished = (year: number) => year >= yearOf(streetscape.from)!
export const appearances = (year: number) => record.map((f) => appearance(f.building, year))
