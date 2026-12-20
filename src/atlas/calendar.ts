// Dated events on and round the island that the atlas names when its clock stands inside them.
// Pure data and pure functions. An event is listed only with a date and time from an official
// source (the City of Tampa, the organiser, the Coast Guard), named here and in DATA_SOURCES.md.
// Nothing is worked out, guessed or carried from one year to the next.
//
// The three events below are as the owner's brief of 2026-12-20 gives them, with the sources it
// names and the checks it reports. The official pages could not be read from the machine this
// was written on, so no date or time here was confirmed again, and nothing was added to what the
// brief states. Before an event is relied on, its page should be read again.
//
// What the map shows of an event is decided here too, and it is never more than the record
// supports. None of the three has a route the atlas can draw honestly today, so each is a name
// and a date beside the time control and nothing on the map.
import { dayText, instantOf, type Wall } from './clock'

export type Source = { name: string; url?: string; says: string }

export type AtlasEvent = {
  id: string
  name: string
  /** The first moment of the event, on the island's clock. */
  start: Wall
  /** The moment it is over: the window is start (inclusive) to end (exclusive). */
  end: Wall
  /** True where the sources give the times as "about". */
  about: boolean
  /** True where the end is not settled by the sources and is kept loose. */
  endLoose: boolean
  /**
   * 'held': the sources say it took place. 'listed': its date has passed and an official listing
   * is the record; nothing here says whether it took place as listed. 'planned': still to come,
   * and weather or the organiser can change it.
   */
  status: 'held' | 'listed' | 'planned'
  /** Where it takes place, in a few words. */
  where: string
  sources: Source[]
  /** How the date and time were checked, and when. */
  checked: string
  /** Where the sources disagree: both sides are kept. */
  conflict?: string
  /** 'label only': named beside the time control, with nothing drawn on the map. 'not shown': not named either. */
  drawn: 'label only' | 'not shown'
  /** Why the map shows no more of it than that. */
  why: string
  /** A few words for the label, after the name and the date. */
  note: string
}

const checked = 'As checked by the owner’s brief on 2026-12-20. Not read again in the session that wrote this file: the official pages cannot be reached from it.'

export const events: AtlasEvent[] = [
  {
    id: 'evt-gasparilla-invasion-2026',
    name: 'Gasparilla invasion',
    start: { year: 2026, month: 1, day: 31, hour: 11, minute: 30 },
    end: { year: 2026, month: 1, day: 31, hour: 13, minute: 0 },
    about: true,
    endLoose: false,
    status: 'held',
    where: 'A shortened route in 2026. The usual route is up Hillsborough Bay and through Seddon Channel to the Convention Center',
    sources: [
      {
        name: 'The owner’s brief of 2026-12-20',
        says: 'The invasion on Saturday, January 31, 2026, about 11:30 AM to 1 PM. The usual route brings the José Gasparilla and its flotilla up Hillsborough Bay and through Seddon Channel to the Convention Center. In 2026 the route was shortened because of wind and did not go out into the bay as usual. The brief says the date was checked with an official source and does not name the page.',
      },
    ],
    checked,
    drawn: 'label only',
    why: 'The route sailed in 2026 was shortened for wind, and no source in this repository says what was sailed. The usual route is not drawn for that date.',
    note: 'route shortened for wind; not drawn',
  },
  {
    id: 'evt-holiday-lighted-boat-parade-2026',
    name: 'Holiday Lighted Boat Parade',
    start: { year: 2026, month: 12, day: 19, hour: 18, minute: 15 },
    end: { year: 2026, month: 12, day: 19, hour: 20, minute: 30 },
    about: false,
    endLoose: true,
    status: 'listed',
    where: 'The Hillsborough River, from near Sparkman Wharf through the Convention Center Basin to Armature Works',
    sources: [
      {
        name: 'City of Tampa, Holiday Lighted Boat Parade',
        url: 'https://www.tampa.gov/events/holiday-lighted-boat-parade/198021',
        says: 'Saturday, December 19, 2026. Starts at 6:15 PM on the Hillsborough River near Sparkman Wharf and runs through the Convention Center Basin to Armature Works. Gives no end time.',
      },
      {
        name: 'Tampa Riverwalk calendar',
        says: '6:15 to 8:30 PM, with the boats returning to Sparkman Wharf.',
      },
    ],
    checked,
    conflict:
      'The sources disagree on the end. The City’s page has the parade run from near Sparkman Wharf to Armature Works and gives no end time. The Tampa Riverwalk calendar lists 6:15 to 8:30 PM and has the boats return to Sparkman Wharf. The City’s page is used for the start and the route. 8:30 PM is the only end time either source gives, so it closes the window here, marked loose.',
    drawn: 'label only',
    why: 'The route is on the Hillsborough River, north of the island and outside the area the atlas draws. Nothing on the map can show it honestly.',
    note: 'on the Hillsborough River, outside this map',
  },
  {
    id: 'evt-gasparilla-invasion-2027',
    name: 'Gasparilla invasion',
    start: { year: 2027, month: 1, day: 30, hour: 11, minute: 30 },
    end: { year: 2027, month: 1, day: 30, hour: 13, minute: 0 },
    about: true,
    endLoose: false,
    status: 'planned',
    where: 'Hillsborough Bay and Seddon Channel, to the Convention Center',
    sources: [
      {
        name: 'Gasparilla Pirate Fest schedule (gasparillapiratefest.com)',
        says: 'The invasion on Saturday, January 30, 2027, about 11:30 AM to 1 PM.',
      },
      {
        name: 'City of Tampa, 2027 parade information page',
        says: 'To be confirmed against the Pirate Fest schedule before the day. Not read for this file.',
      },
      {
        name: 'U.S. Coast Guard special local regulation for the Gasparilla marine parade',
        says: 'Published each year; defines the regulated area, which is where the flotilla can go. The 2027 regulation was not read for this file.',
      },
    ],
    checked,
    drawn: 'label only',
    why: 'Planned, and weather can change it, as it did in 2026. The flotilla’s water is set by the Coast Guard’s regulated area for the year, which is not in this repository, and the atlas has no moving boats to draw a flotilla with. The usual route may be drawn, labelled as planned, once both are in hand.',
    note: 'planned; weather can change the route',
  },
]

/** The first moment of an event, and the moment it is over, as instants. */
export const windowOf = (event: AtlasEvent) => ({ from: instantOf(event.start), to: instantOf(event.end) })

/** The events whose window holds an instant: from the start, up to but not including the end. Those not shown at all are left out. */
export function eventsAt(ms: number): AtlasEvent[] {
  return events.filter((event) => {
    if (event.drawn === 'not shown') return false
    const { from, to } = windowOf(event)
    return ms >= from && ms < to
  })
}

/** The small label beside the time control while an event is on: its name and its date. */
export const eventLabel = (event: AtlasEvent) => `${event.name} · ${dayText(event.start)}`
/** The label with the few words that say what the map does and does not show of it. */
export const eventLine = (event: AtlasEvent) => `${eventLabel(event)} · ${event.note}`

/**
 * The one exception to "no big ships in Seddon Channel": the Gasparilla ship and its flotilla,
 * inside an invasion's window only. This says when the exception holds. It draws nothing, and
 * no route is drawn for either invasion today.
 */
export const flotillaAllowed = (ms: number) => eventsAt(ms).some((event) => event.id.startsWith('evt-gasparilla-invasion'))
