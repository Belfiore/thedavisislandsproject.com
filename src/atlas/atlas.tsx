'use client'
import { usePathname, useSearchParams } from 'next/navigation'
import { useRef, useState, useEffect, type RefObject } from 'react'
import {
  ArrowUpRight,
  ChevronRight,
  Plus,
  Minus,
  Maximize,
  RotateCw,
  RotateCcw,
  Map,
  HelpCircle,
  Keyboard,
  X,
} from 'lucide-react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { Surge, VillageYear } from '@/components/village'
import { TimeDock, type Period } from '@/components/time-dock'
import type { RulerHandle } from '@/components/year-ruler'
import { building as villageBuilding, first, lotAt, surge, titleOf, village as villageRecord } from '@/content/village'
import { appearances, streetscape, monthText } from './street/looks'
import { PeriodRecord } from './period'
import { pinnedFlow, pinnedLevel } from './quality'
import { DayClock, IslandDock, LandNote, YearPanel } from './island-time'
import { nextMinute } from './clock'
import { addressOf, showingOf, type Showing } from './day-clock'
import { lotSpanAt } from '@/content/buildout'
import { firstYear as islandFirst } from '@/content/island-state'
import { Panel } from '@/components/panel'
import { BuildingList } from '@/components/building-list'
import { StreetscapeStrip } from '@/components/village-media'
import { BuildingStory } from '@/components/story'
import { front, frontOfWay } from './street/record'
import { atPlace } from '@/content/photographs'
import { places, placeBySlug, present, recordAt, type Place } from '@/content/records'
import { entryBySlug, spotPlace } from '@/content/directory'
import { categoryLabel, type CategoryKey } from '@/content/directory-filter'
import { landmarkWanted, openYear, spotsAt } from '@/content/place-layer'
import { storyBySlug, type StoryAnchor } from '@/content/story-places'
import { StoryCard, StoryPins, YearStories, storyView, toldAt } from './story-layer'
import { swimCaption, swimShown, swimSlug } from './wainwright'
import { type AtlasData, type Building } from './geo'
import { Footprints, ChevronLeft } from 'lucide-react'
import { length } from './street/route'
import { stops } from './street/stops'
import type { start, View } from './scene'
import type { IslandBuilding } from '@/content/island'
import { catalog, landmarkBySlug, placeOf, viewOf } from '@/content/landmark-catalog'
import { everyPlace, LandmarkDirectory, LandmarkPins, PlaceDots, type Filter } from './landmark-layer'
import { EventPins, eventWanted, events, eventYear, happened } from './event-layer'
import { MapLayers, type LayerKey } from './map-layers'
import type { AtlasMemories } from '@/resident-stories/types'
import { houseBySlug, type House } from '@/content/houses'
import { HouseDrawer, HousePins, marksOf, shownHouses } from './houses-layer'
import { TimelineYear } from '@/components/timeline/year-link'
import { usePhone } from './phone'
import { PhoneBar, type PhoneSheet } from './phone-bar'
import { PinClusters } from './pin-cluster'
import { again } from './again'
import './atlas.css'
import './village-view.css'
import './phone.css'

// A landmark's story and photographs arrive with its drawer, the first time one is opened.
const StoryDrawer = dynamic(() => import('@/components/landmarks/drawer'), {
  loading: () => <p className="introMap">Opening the landmark…</p>,
})

/** The Village building a map footprint or a place stands for, if research has a record of it. */
const siteAt = (target?: Place | Building) =>
  target && frontOfWay((typeof target.id === 'number' ? target.id : (target as Place).building) ?? -1)?.building

/** An address of the atlas, written one way whichever way it came. */
const addressAt = (path: string, query: { toString(): string }) => {
  const search = query.toString()
  return path + (search ? '?' + search : '')
}
/** A choice shown at once and written in the address after a pause: Safari throws when a page makes more than
    100 history updates in ten seconds, which one slider drag can exceed. */
type Due = { timer: ReturnType<typeof setTimeout>; write: () => void } | undefined
function after(due: RefObject<Due>, write: () => void) {
  clearTimeout(due.current?.timer)
  due.current = {
    write,
    timer: setTimeout(() => {
      due.current = undefined
      write()
    }, 200),
  }
}
/** Ends the pause: what was waiting is written now, or dropped. */
function end(due: RefObject<Due>, write: boolean) {
  const { current } = due
  if (!current) return
  clearTimeout(current.timer)
  due.current = undefined
  if (write) current.write()
}

export default function Atlas({ memories }: { memories?: AtlasMemories }) {
  const params = useSearchParams()
  const pathname = usePathname()
  // The Village is a view of the one map: East Davis Boulevard building by building from 1925, on
  // today's ground. /village is its own address, and /explore?view=village opens the same view.
  const village = pathname === '/village' || params.get('view') === 'village'
  const [data, setData] = useState<AtlasData>()
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [help, setHelp] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [stageEl, setStageEl] = useState<HTMLDivElement | null>(null)
  const engine = useRef<ReturnType<typeof start> | null>(null)
  const phone = usePhone()
  const [sheet, setSheet] = useState<PhoneSheet | null>(null)
  // The measured buildings that stand where a mapped block was drawn, once the island data is in.
  const [measured, setMeasured] = useState<(way: number) => IslandBuilding[]>()
  const side = useRef<HTMLElement>(null)
  const [slide, setSlide] = useState<{ index: number; station: number }>()
  const saving = useRef<Due>(undefined)
  // The hour shown on the Hurricane Helene water-level layer. Undefined when the layer is off.
  const [hour, setHour] = useState<number>()
  // The year just chosen on the timeline, ahead of the address.
  const [dial, setDial] = useState<number>()
  const turning = useRef<Due>(undefined)
  const ruler = useRef<RulerHandle>(null)
  // The time of day (island-time.tsx, DayClock). `now` is the real instant, known once the page is
  // on screen and moved on by the scene each minute while the map is live. `ahead` is the time the
  // reader has just chosen, ahead of the address, which follows after a pause like the year's.
  const [now, setNow] = useState<number>()
  const [ahead, setAhead] = useState<Showing>()
  const clocking = useRef<Due>(undefined)
  const ticked = useRef<(at: number, live: boolean) => void>(() => {})
  // The addresses this page has written that the router has not brought back yet, oldest first. On a slow
  // machine it brings one back after the next is written, and puts the old one in the browser's bar again
  // meanwhile: so neither the bar nor `params` says what was asked for last, and this does.
  const written = useRef<string[]>([])
  const last = () => new URL(written.current.at(-1) ?? location.pathname + location.search, location.origin)
  const newest = () => last().searchParams
  // Stay on /village while the Village view is open; every other map address is /explore.
  const atlasPath = (inVillage: boolean) => (inVillage && last().pathname === '/village' ? '/village' : '/explore')
  /** Writes the address, as a new entry in the browser's history or over the present one. False if it is the same. */
  function write(query: URLSearchParams, entry: 'new' | 'same', path = last().pathname) {
    const url = addressAt(path, query)
    if (url === addressAt(last().pathname, newest())) return false
    written.current.push(url)
    window.history[entry === 'new' ? 'pushState' : 'replaceState'](null, '', url)
    return true
  }
  const value = Number(params.get('year'))
  // The D. P. Davis and Davis-era houses layer (`?layer=houses`), the house opened on it
  // (`&house=<slug>`), and its separate switch for the unverified Tier 3 houses (`&tier3=1`). It is
  // one layer over the island like the others, on the island's timeline.
  const layer = !village && params.get('layer') === 'houses'
  const house: House | undefined = layer ? houseBySlug(params.get('house') ?? '') : undefined
  const tier3 = layer && (params.get('tier3') === '1' || house?.tier === 3)
  // The Village has a state for every year from 1925, and the island atlas every year from the 1879 chart.
  const year =
    dial ??
    (Number.isInteger(value) && value >= (village ? first : islandFirst) && value <= present ? value : present)
  // Today's coast drawn over an earlier year (`?compare=1`), the landmark pins (`?pins=0` hides them),
  // the event pins (`?events=0`), the other places' dots (`?places=0`), the Island Stories
  // (`?stories=0`) and the lots (`?lots=0`). A switch answers at once; the address follows, and once
  // it has, it decides again.
  const [flags, setFlags] = useState<{ compare?: boolean; pins?: boolean; lots?: boolean; events?: boolean; places?: boolean; stories?: boolean }>({})
  const address = params.toString()
  useEffect(() => setFlags({}), [address])
  const compare = !village && (flags.compare ?? params.get('compare') === '1')
  const pinsOn = village || (flags.pins ?? params.get('pins') !== '0')
  // Map life: the cars, boats, people and aircraft that move on today's island. It is always on and has
  // no switch on the page; `?life=0` leaves it out, for links, pictures and tests.
  const lifeOn = params.get('life') !== '0'
  // In the Village view the landmarks, events and stories around East Davis stay on the map.
  const eventsOn = flags.events ?? params.get('events') !== '0'
  const placesOn = !village && (flags.places ?? params.get('places') !== '0')
  const storiesOn = flags.stories ?? params.get('stories') !== '0'
  // The lots of an earlier year (`?lots=0` hides them): the reading of the year, or between two
  // readings the earlier with the lots the next shows built hatched (src/content/buildout.ts).
  const lotsOn = flags.lots ?? params.get('lots') !== '0'
  const span = !village && lotsOn && year !== present ? lotSpanAt(year) : null
  const lotsAt = span?.at ?? -1
  const lotsNext = span?.next ?? -1
  const lots = lotsAt >= 0 ? { at: lotsAt, next: lotsNext } : undefined
  // A place in the neighbourhood directory that is not one of the site's own is shown at its cited point.
  const requested = house ? undefined : (placeBySlug(params.get('place') ?? '') ?? spotPlace(params.get('place') ?? ''))
  // A Village building is addressed by its research ID. Links by map footprint or place still open it.
  const asked = params.get('building') ?? ''
  const site =
    village
      ? (villageBuilding(asked)?.id ?? frontOfWay(Number(asked))?.building ?? siteAt(requested))
      : undefined
  // An event's record opens from the year it happened (`since`); the site's places have one by year.
  const place =
    !site && requested && (!village || requested.district) ? recordAt(requested, year) : undefined
  const selectedPrint =
    place &&
    atPlace(place.id).find((item) => item.id === Number(params.get('photo')) && item.year <= year)
  const building =
    (village || year === present) && !place && !house
      ? data?.buildings.find((b) => b.id === (site ? front(site)!.ways[0] : Number(asked)))
      : undefined
  // One of the 24 landmarks, in any year: `?landmark=davis-islands-coliseum&year=1926`. Older links
  // by a waterfront landmark's short id (`?landmark=tgh`) still open it. A place, a building or a
  // house asked for by name comes first.
  // The landmark story told about the selected place, if research wrote one.
  const story = !village && place ? catalog.find((l) => placeOf(l) === place) : undefined
  const mark = !village && !house && !requested && !asked ? landmarkBySlug(params.get('landmark')) : undefined
  // An Island Story's card (`?story=<slug>`), flown to the place it is set at. A record asked for comes first.
  const essay = !village && !house && !requested && !asked && !mark ? storyBySlug(params.get('story')) : undefined
  const essayView = essay && storyView(essay)
  const index = village ? stops.findIndex((stop) => stop.key === params.get('walk')) : -1
  const stop = stops[index]
  const distance = params.has('m') ? Number(params.get('m')) : NaN
  const saved =
    stop && Number.isFinite(distance) ? Math.min(length, Math.max(0, distance)) : stop?.s
  const station = stop && slide?.index === index ? slide.station : saved
  const walk = stop ? { index, station } : undefined
  const storm = village && year === 2024 ? hour : undefined
  const water = storm === undefined ? undefined : surge.hours[storm].ft
  // `?scale=1` stands a 1.8 m person and a 4.5 m car in the street: a check that one unit is one metre.
  const scale = village && params.get('scale') === '1'
  // `?shade=0` draws the street without ambient occlusion, for slow machines and for comparing.
  const shade = params.get('shade') !== '0'
  // `?cam=east,south,zoom,bearing,tilt` opens the map on one exact view, for checking the drawing.
  const camera = params.get('cam')?.split(',').map(Number)
  const aim = mark ? { id: mark.slug, ...viewOf(mark) } : essayView ? { id: 'story-' + essay!.slug, ...essayView } : undefined
  const view: View = { place, building, landmark: aim, year, village, walk, water, scale, shade, camera, houses: layer, house: house?.point, compare, lots, stories: storiesOn }
  // The time of day is drawn for today's island only: an earlier year keeps its own still light.
  // `?at=2026-12-19T19:00` is a chosen time on Tampa's clock; with none the map follows the real time.
  const timed = year === present
  const showing = now === undefined ? undefined : (ahead ?? showingOf(params.get('at'), now))
  const drawnAt = !timed || !showing || showing.mode === 'fixed' ? undefined : showing.mode === 'live' ? 'live' : showing.at
  ticked.current = (at, live) => {
    if (live) setNow(at)
  }
  // The scene moves `now` on only while the map is live. It is looked up again when today's map comes back
  // from another year, and when the page is seen again after a while.
  useEffect(() => {
    if (!timed) return
    const look = () => document.visibilityState === 'visible' && setNow(Date.now())
    look()
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [timed])
  // With no map there is no scene to move it on, and the time in Tampa is a line of text: the page does it.
  useEffect(() => {
    if (status !== 'failed' || now === undefined) return
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, nextMinute(now) - Date.now()))
    return () => clearTimeout(timer)
  }, [status, now])
  /** Shows a time of day at once, and saves it in the address after a pause, without a history entry. */
  function setClock(next: Showing) {
    setNow(Date.now())
    setAhead(next)
    after(clocking, () => {
      const query = newest()
      const value = addressOf(next)
      if (value) query.set('at', value)
      else query.delete('at')
      write(query, 'same')
    })
  }
  // The compass needle is turned by the scene itself, so turning the map redraws nothing else.
  const needle = useRef<SVGSVGElement>(null)
  const bearing = useRef(0)
  const point = (degrees: number) => {
    bearing.current = degrees
    if (needle.current) needle.current.style.transform = 'rotate(' + -degrees + 'deg)'
  }
  /**
   * Before the address changes for another reason: what was still to be written in it is written, so
   * that Back returns to the year and the time last seen. The year going to is shown at once and not
   * the old address's in between; the new address takes over when it arrives. A ruler still running
   * from a throw stops, or it would carry what is opened off its year.
   */
  function settle(y?: number) {
    ruler.current?.stop()
    ;[turning, clocking, saving].forEach((due) => end(due, true))
    setSlide(undefined)
    if (y !== undefined) setDial(y)
  }
  // Show the year at once and save the address after a pause.
  function turn(y: number) {
    setDial(y)
    setHelp(false)
    after(turning, () => {
      const query = newest()
      // The Village's present needs no year in its address, so today's link stays today's.
      if (village && y === present) query.delete('year')
      else query.set('year', String(y))
      query.delete('mode')
      query.delete('photo')
      write(query, 'same')
    })
  }
  /** The Village's period, from the time dock. The building open, the walk and the camera are kept. */
  function timeTo(period: Period) {
    const to = period === 'present' ? present : year === present ? 1952 : year
    settle(to)
    const query = newest()
    query.delete('photo')
    query.delete('mode')
    if (period === 'present') query.delete('year')
    else query.set('year', String(to))
    write(query, 'new')
    setHelp(false)
  }
  /** Turns one of the island map's switches on or off, in the address, without a history entry. */
  function setSwitch(key: 'compare' | 'pins' | 'lots' | 'events' | 'places' | 'stories', on: boolean) {
    setFlags((f) => ({ ...f, [key]: on }))
    const query = newest()
    if (key === 'compare' ? on : !on) query.set(key, key === 'compare' ? '1' : '0')
    else query.delete(key)
    write(query, 'same')
  }
  /** A switch in the sidebar's list of layers: the houses layer has its own part of the address. */
  function setLayer(key: LayerKey, on: boolean) {
    if (key === 'houses') houseQuery({ layer: on })
    else setSwitch(key, on)
  }
  // The switches kept across a change of year, place or landmark.
  const switches = ['compare', 'pins', 'lots', 'events', 'places', 'stories', 'layer', 'tier3', 'at', 'life']
  /** Carries them into a new address, as they stand in the present one (`settle` has just brought it up to date). */
  function keep(query: URLSearchParams) {
    const old = newest()
    for (const k of switches) if (old.has(k)) query.set(k, old.get(k)!)
  }
  /** A year with a dated record, chosen on the timeline: kept in the history, like opening a record. */
  function toRecord(y: number) {
    if (mark) visit(mark.slug, y)
    else go(place && recordAt(place, y), y)
  }
  // Move at once but save the address after a pause.
  function slideTo(m: number) {
    setSlide({ index, station: m })
    setHelp(false)
    after(saving, () => {
      const query = newest()
      // The reader may have gone back or forward during the pause.
      if (query.get('walk') !== stops[index].key) return setSlide(undefined)
      query.set('m', String(m))
      write(query, 'same')
    })
  }
  function stroll(i: number) {
    settle()
    const query = newest()
    const entry = query.has('walk') && i >= 0 ? 'same' : 'new'
    if (i < 0) query.delete('walk')
    else query.set('walk', stops[i].key)
    query.delete('m')
    write(query, entry)
    setHelp(false)
  }
  // The list's filter and position are kept while a building is open, and restored on the way back.
  const [query, setQuery] = useState('')
  const listed = useRef({ top: 0, id: '' })
  const [hovered, setHovered] = useState<{ id: string; map: boolean }>()
  function pointAt(id?: string) {
    setHovered(id ? { id, map: false } : undefined)
  }
  function open(id?: string) {
    if (id && !selection) listed.current = { top: side.current?.scrollTop ?? 0, id }
    if (id) listed.current.id = id
    pointAt()
    go(id)
  }
  /** Changes the houses layer's part of the address: the layer, its Tier 3 switch, the house open. */
  function houseQuery(change: { layer?: boolean; tier3?: boolean; house?: string | null }, push = false) {
    settle()
    const query = newest()
    if (change.layer === false) ['layer', 'tier3', 'house'].forEach((k) => query.delete(k))
    else if (change.layer) query.set('layer', 'houses')
    if (change.tier3 !== undefined) {
      if (change.tier3) query.set('tier3', '1')
      else query.delete('tier3')
      if (!change.tier3 && house?.tier === 3) query.delete('house')
    }
    if (change.house !== undefined) {
      if (change.house) {
        query.set('house', change.house)
        for (const k of ['place', 'building', 'photo', 'landmark', 'story']) query.delete(k)
      } else query.delete('house')
    }
    write(query, push ? 'new' : 'same')
    setHelp(false)
  }
  const openHouse = (h: House) => houseQuery({ house: h.slug }, true)
  const pinned = layer ? shownHouses(year, tier3, house) : []
  function go(selection?: Place | Building | string, date = year) {
    settle(date)
    const found = typeof selection === 'string' ? selection : village ? siteAt(selection) : undefined
    // In the Village view its own records open in the view: a Village building, a surveyed building
    // around it, the district. Any other place (an event, a place of the directory) has its record
    // on the island, so it opens there; Back returns to the view.
    const elsewhere =
      !!selection && typeof selection !== 'string' && !found && typeof selection.id === 'string' && !(selection as Place).district
    const inView = village && !elsewhere
    const query = new URLSearchParams(inView && last().pathname !== '/village' ? { view: 'village' } : undefined)
    if (!inView || date !== present) query.set('year', String(date))
    if (found) query.set('building', found)
    else if (selection && typeof selection !== 'string')
      query.set(
        typeof selection.id === 'string' ? 'place' : 'building',
        String('slug' in selection ? selection.slug : selection.id),
      )
    if (place && selection === place && selectedPrint && selectedPrint.year <= date)
      query.set('photo', String(selectedPrint.id))
    // Opening a place or a building keeps the switches, the houses layer among them, and closes any house.
    keep(query)
    // Opening or closing a record on the street keeps the reader where they stand.
    if (walk && inView) {
      query.set('walk', stops[index].key)
      if (station !== stops[index].s) query.set('m', String(station))
    }
    if (!write(query, 'new', atlasPath(inView))) engine.current?.reset()
    setHelp(false)
    if (selection) setSheet(null)
  }
  /**
   * Opens the Village view, on a building's record if one is given. The year is kept from 1925, the
   * Village's first; before that the view opens today.
   */
  function toVillage(id?: string) {
    settle(year >= first ? year : present)
    const query = new URLSearchParams(last().pathname === '/village' ? undefined : { view: 'village' })
    if (year !== present && year >= first) query.set('year', String(year))
    if (id) query.set('building', id)
    // The time of day goes with the reader, and so does a map asked to stand still.
    keep(query)
    write(query, 'new', atlasPath(true))
    setHelp(false)
  }
  /** Leaves the Village view for the whole island, in the year shown, with the island's switches. */
  function toIsland() {
    settle()
    const query = new URLSearchParams()
    if (year !== present) query.set('year', String(year))
    keep(query)
    write(query, 'new', atlasPath(false))
    setHelp(false)
  }
  /** Flies to a landmark and opens its story, or closes it, keeping the year shown unless told another. */
  function visit(slug?: string, date = year) {
    if (slug) setSheet(null)
    settle(date)
    const query = new URLSearchParams()
    if (slug) query.set('landmark', slug)
    if (date !== present) query.set('year', String(date))
    keep(query)
    if (!write(query, 'new', atlasPath(false))) engine.current?.reset()
    setHelp(false)
  }
  // The list's search and category, shared by the list, the pins and the dots, and the landmark,
  // event or place pointed at, in the list or on the map.
  const [filter, setFilter] = useState<Filter>(everyPlace)
  const [pointedAt, setPointedAt] = useState<string>()
  // A point chosen on the map narrows the list, not the map: the pins answer the category and search only.
  const onMap = filter.spot ? everyPlace : filter
  const filterLabel = filter.spot
    ? undefined
    : filter.query.trim()
      ? `matches for “${filter.query.trim()}”`
      : filter.group === 'memories'
        ? 'Resident Stories'
        : filter.group !== 'all'
          ? categoryLabel(filter.group as CategoryKey)
          : undefined
  /** Opens an Island Story's card over the map, or closes it, keeping the year shown and the switches. */
  function openStory(slug?: string) {
    settle()
    const query = new URLSearchParams()
    if (slug) query.set('story', slug)
    if (year !== present) query.set('year', String(year))
    keep(query)
    if (!write(query, 'new', atlasPath(village && !slug))) engine.current?.reset()
    setHelp(false)
  }
  /** Whether the list's category and search keep the place a story is set at: its pin follows that place's. */
  const storyKept = (at: StoryAnchor) => {
    if ('landmark' in at) {
      const l = landmarkBySlug(at.landmark)
      return !!l && landmarkWanted(l, onMap, memories?.landmarks)
    }
    const e = events.find((x) => x.slug === at.event)
    return !!e && eventWanted(e, onMap)
  }
  /** Opens an event's record, on the map of its year if it had not happened by the year shown. */
  function openEvent(slug: string) {
    const e = events.find((x) => x.slug === slug)
    const spot = spotPlace(slug)
    if (e && spot) go(spot, happened(e, year) ? year : eventYear(e))
  }
  /** Opens one of the directory's other places, in the year shown when it is on that map, or else in a year it is. */
  function openPlace(slug: string) {
    const e = entryBySlug(slug)
    const target = e && (e.place ?? spotPlace(slug))
    if (e && target) go(target, openYear(e, year))
  }
  /** Lists the places that share one point on the map, closing any record so the list is seen. */
  function showSpot(key: string) {
    setFilter({ ...everyPlace, spot: key })
    setTab('places')
    setSheet('places')
    if (place || building || mark || house || essay) go()
    requestAnimationFrame(() => {
      const aside = side.current
      const list = aside?.querySelector<HTMLElement>('.lmDirectory.panel-variant')
      if (!aside || !list?.offsetParent) return
      aside.scrollTo({ top: list.getBoundingClientRect().top - aside.getBoundingClientRect().top + aside.scrollTop - 12 })
    })
  }
  // The sidebar's two views under the switches: the places on the map, and the year shown.
  const [tab, setTab] = useState<'places' | 'year'>('places')
  const select = useRef<(target: Place | Building) => void>(() => {})
  const landmarked = useRef<(slug: string) => void>(() => {})
  const leave = useRef<() => void>(() => {})
  const stride = useRef<(metres: number) => void>(() => {})
  useEffect(() => {
    // A key held on the street walks on from wherever the slider stands.
    stride.current = (metres) => {
      if (station === undefined) return
      const to = Math.min(length, Math.max(0, Math.round((station + metres) * 2) / 2))
      if (to !== station) slideTo(to)
    }
    select.current = (target) => {
      // A Village storefront opens its building's record, in the Village view, from anywhere on the map.
      const id = siteAt(target)
      if (id) {
        if (village) open(id)
        else toVillage(id)
      } else go(target, village ? year : present)
    }
    landmarked.current = visit
    leave.current = () => (help ? setHelp(false) : selection && go())
  })
  useEffect(() => {
    if (!village) return
    // Escape goes back to the list, unless it belongs to a dialog or to the control being used.
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return
      if ((e.target as HTMLElement).closest?.('select, textarea, input:not([type=range])')) return
      leave.current()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [village])
  useEffect(() => {
    // An address this page wrote is back. If it has written another since, that one is on its way: to go
    // by this one would put the slider back to where it was. An address from anywhere else counts at once.
    const back = written.current.indexOf(addressAt(pathname, params))
    written.current = back < 0 ? [] : written.current.slice(back + 1)
    if (written.current.length) return
    // The address has caught up, unless the slider has moved again since.
    if (!saving.current) setSlide(undefined)
    if (!turning.current) setDial(undefined)
    if (!clocking.current) setAhead(undefined)
  }, [pathname, params])
  useEffect(() => {
    const drop = () => [saving, turning, clocking].forEach((due) => end(due, false))
    // Back and Forward: the address gone to is what counts, at once, and nothing still waiting is written over it.
    const back = () => {
      drop()
      written.current = []
      const query = new URLSearchParams(location.search)
      const y = Number(query.get('year'))
      setSlide(undefined)
      setDial(Number.isInteger(y) && y >= (location.pathname === '/village' || query.get('view') === 'village' ? first : islandFirst) && y <= present ? y : present)
      setAhead(showingOf(query.get('at'), Date.now()))
    }
    // A link, to another page or to another view of this one: what was waiting is written before the link is
    // followed. Written after, it would call the reader back.
    const leave = (e: MouseEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest('a[href]')) return
      ruler.current?.stop()
      ;[turning, clocking, saving].forEach((due) => end(due, true))
    }
    window.addEventListener('popstate', back)
    document.addEventListener('click', leave, true)
    return () => {
      window.removeEventListener('popstate', back)
      document.removeEventListener('click', leave, true)
      drop()
    }
  }, [])
  useEffect(() => {
    let live = true
    const abort = new AbortController()
    function fail() {
      if (live) setStatus('failed')
    }
    // The island's measured buildings are a large file. It is fetched alongside the map and
    // added when it arrives, so the first view never waits for it.
    // Each part is asked for again if it does not come, and the map goes without what never does.
    const isle = Promise.all([
      again(() => import('@/content/island'), () => live),
      again(() => import('@/content/trees'), () => live),
      again(() => import('@/content/grounds-view'), () => live).then((grounds) => {
        if (!grounds) return

        // A close address already knows where it will look: fetch those squares while the scene starts.
        const params = new URLSearchParams(location.search)
        const year = Number(params.get('year') || 2026)
        const cam = params.get('cam')?.split(',').map(Number)
        if (year >= 2026) {
          if (cam && cam.length >= 3 && cam[2] >= 2) grounds.prefetchGroundTiles(cam[0], cam[1], cam[2] >= 8 ? 4 : 6)
          else if (params.get('walk') || location.pathname.startsWith('/village')) grounds.prefetchGroundTiles(414, -498, 4)
        }
        return grounds
      }),
    ])
    Promise.all([
      import('./scene'),
      fetch('/atlas.json', { signal: abort.signal }).then((r) => {
        if (!r.ok) throw Error()
        return r.json()
      }),
      // The dated land of every year. The Village view draws today's ground, but the island is a step away.
      fetch('/geography.json', { signal: abort.signal }).then((r) => {
        if (!r.ok) throw Error()
        return r.json()
      }),
    ])
      .then(([{ start }, geo, land]) => {
        if (!live || !canvas.current) return
        setData(geo)
        // Selecting in the Village keeps the year on screen. Elsewhere buildings are present-day.
        engine.current = start(
          canvas.current,
          geo,
          (b) => select.current(b),
          fail,
          (id) => setHovered(id ? { id, map: true } : undefined),
          point,
          (metres) => stride.current(metres),
          (slug) => landmarked.current(slug),
          land,
          // ?atlaslevel=0 to 3 holds the picture at one level of the ladder (quality.ts), for measuring it,
          // and ?atlasflow=1 keeps what moves moving on a machine that would still it, for checking the rules of motion.
          // The scene tells the minute when a live map is drawn in a new one: the time beside the slider.
          // `found`: the graphics card, once lost, is back, and with it the map.
          {
            level: pinnedLevel(location.search),
            flow: pinnedFlow(location.search),
            minute: (at, live) => ticked.current(at, live),
            found: () => live && setStatus('ready'),
          },
        )
        setStatus('ready')
        void isle.then(([m, trees, grounds]) => {
          if (!live || !m) return
          engine.current?.island(
            m.islandBuildings,
            m.islandFor,
            trees?.islandTrees,
            grounds?.groundsOverview,
            grounds && { keys: grounds.groundsOverview.tiles, load: grounds.loadGroundTile },
          )
          setMeasured(() => m.islandFor)
        })
      })
      .catch(fail)
    return () => {
      live = false
      abort.abort()
      engine.current?.destroy()
      engine.current = null
    }
  }, [])
  // The time of day is given to the scene before its first view, so the first picture is already of that time.
  useEffect(() => {
    if (status === 'ready' && now !== undefined) engine.current?.time(drawnAt)
    // `now` only has to be known: it moves each minute and the scene keeps its own time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, drawnAt, now === undefined])
  useEffect(() => {
    if (status === 'ready') engine.current?.life(lifeOn)
  }, [status, lifeOn])
  useEffect(() => {
    if (status === 'ready') engine.current?.update({ place, year, village, building, landmark: aim, walk, water, scale, shade, camera, houses: layer, house: house?.point, compare, lots, stories: storiesOn })
    // `aim` follows `mark`, and `lots` follows `lotsAt` and `lotsNext`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place, building, mark, essay, year, status, village, index, station, water, scale, shade, layer, house, compare, lotsAt, lotsNext, storiesOn])
  // The lot readings are fetched the first time a year with lots is shown.
  const lotsFetched = useRef(false)
  useEffect(() => {
    if (status !== 'ready' || lotsAt < 0 || lotsFetched.current) return
    lotsFetched.current = true
    fetch('/buildout.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(Error('No lot readings'))))
      .then((data) => engine.current?.lots(data))
      .catch(() => (lotsFetched.current = false))
  }, [status, lotsAt])
  // What lies beyond the island is fetched once the map is up: Harbour Island, the far shores and the ships in the
  // channel, and the bridges with Bayshore. All of it is today's, and the map waits for none of it. Without the files the island is as it was.
  useEffect(() => {
    if (status !== 'ready') return
    let live = true
    const had = (file: string) =>
      again(
        () => fetch(file).then((r) => (r.ok ? r.json() : Promise.reject(Error(file + ' did not come')))),
        () => live,
      )
    // The city on the far shores is the largest of the three and the least needed: past two seconds nothing waits for it.
    const city = had('/far.json')
    const soon = Promise.race([city, new Promise<undefined>((done) => setTimeout(done, 2000))])
    Promise.all([had('/port.json'), had('/bridges.json'), soon]).then(async ([port, bridges, far]) => {
      if (!live) return
      engine.current?.port(port, bridges, far)
      // Said again where it has come: a map that lost its graphics card before the city was there has the rest already.
      const late = await city
      if (live && late) engine.current?.shores(late)
    })
    return () => {
      live = false
    }
  }, [status])
  useEffect(() => {
    if (status === 'ready') engine.current?.pins()
  }, [status, year, filter, pointedAt, mark, place, layer, village, pinsOn, eventsOn, placesOn, storiesOn, essay])
  // A link by a waterfront landmark's old short id is rewritten to the landmark's slug.
  useEffect(() => {
    const asked = params.get('landmark')
    if (!mark || asked === mark.slug) return
    const query = newest()
    query.set('landmark', mark.slug)
    write(query, 'same')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mark, params])
  useEffect(() => {
    if (status === 'ready') engine.current?.houses(marksOf(pinned, house))
    // The marks follow the year, the switches and the house open; `pinned` is derived from them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, layer, tier3, year, house])
  const selection = site ?? (asked || params.get('place') || house?.slug || (mark ? 'landmark-' + mark.slug : essay ? 'story-' + essay.slug : ''))
  useEffect(() => {
    if (status === 'ready') engine.current?.hover(hovered?.id)
  }, [hovered, status])
  useEffect(() => {
    side.current?.scrollTo(0, 0)
  }, [village])
  // The Village view names itself in the tab. The page's own title is the island's, and Next.js may
  // write it after this runs, so the view keeps its name while it is open.
  useEffect(() => {
    if (!village) return
    const named = 'The Village · The Davis Islands Project'
    let island = document.title === named ? 'Explore the island · The Davis Islands Project' : document.title
    const name = () => {
      if (document.title === named) return
      island = document.title
      document.title = named
    }
    name()
    const watch = new MutationObserver(name)
    watch.observe(document.head, { childList: true, subtree: true, characterData: true })
    return () => {
      watch.disconnect()
      if (document.title === named) document.title = island
    }
  }, [village])
  const shown = useRef<string>(undefined)
  useEffect(() => {
    const before = shown.current
    shown.current = selection
    // Nothing moves on the first view, so a reader who has already started is not interrupted.
    if (before === undefined || before === selection) return
    window.scrollTo(0, 0)
    if (selection || !village) {
      side.current?.scrollTo(0, 0)
      if (!before) side.current?.querySelector<HTMLElement>('.buildingStory')?.focus({ preventScroll: true })
      return
    }
    side.current?.scrollTo(0, listed.current.top)
    side.current
      ?.querySelector<HTMLElement>('.buildingRow[data-building="' + listed.current.id + '"] .rowOpen')
      ?.focus({ preventScroll: true })
  }, [selection, village])
  return (
    <div
      className={'atlas ' + (village ? 'village' : 'islandTime') + (site ? ' selected story' : place || building || house || mark || essay ? ' selected' : '')}
      data-sheet={phone && sheet && !(site || place || building || house || mark || essay) ? sheet : undefined}
    >
      <aside className="legend" ref={side}>
        {phone && sheet && !(site || place || building || house || mark || essay) && (
          <div className="phoneSheetBar">
            <b>{sheet === 'places' ? (village ? 'Buildings' : 'Places') : sheet === 'time' ? 'Time' : 'Layers'}</b>
            <button type="button" onClick={() => setSheet(null)} aria-label="Close the sheet">
              Close
            </button>
          </div>
        )}
        {phone && sheet === 'time' && !(site || place || building || house || mark || essay) && (
          <>
            {village ? (
              <TimeDock
                ruler={ruler}
                year={year}
                period={year === present ? 'present' : 'past'}
                count={villageRecord.buildings.filter((b) => lotAt(b.id, year) !== 'none').length}
                onYear={turn}
                onPeriod={timeTo}
              />
            ) : (
              <IslandDock ruler={ruler} year={year} onYear={turn} onRecord={toRecord} />
            )}
            {village && year !== present && <p className="sheetNote">The Village in {year} · surroundings not drawn</p>}
            {timed && showing && now !== undefined && status !== 'loading' && (
              <DayClock showing={showing} now={now} still={status === 'failed'} onShow={setClock} />
            )}
          </>
        )}
        {phone && village && sheet === 'layers' && !site && (
          <section className="villageLayers">
            <p>The Village draws East Davis building by building on today’s ground. Walk East Davis from the button on the map.</p>
          </section>
        )}
        {house ? (
          <HouseDrawer
            house={house}
            year={year}
            close={() => houseQuery({ house: null }, true)}
            select={(slug) => houseQuery({ house: slug }, true)}
          />
        ) : site ? (
          <BuildingStory id={site} year={year} open={open} close={() => go()} memories={memories?.buildings?.[site]}>
            {year === 2024 && <Surge hour={storm} onHour={setHour} />}
          </BuildingStory>
        ) : mark ? (
          <StoryDrawer
            slug={mark.slug}
            where="explore"
            year={year}
            close={() => visit()}
            select={(slug) => visit(slug)}
            seeYear={(y) => visit(mark.slug, y)}
            openPlace={(slug) => go(placeBySlug(slug))}
            openEvent={openEvent}
            memories={memories?.landmarks?.[mark.slug]}
          />
        ) : essay ? (
          <StoryCard story={essay} year={year} close={() => openStory()} openLandmark={(slug) => visit(slug)} openEvent={openEvent} />
        ) : place || building ? (
          <>
            <Panel view={view} photo={selectedPrint?.id} close={() => go()} measured={building && year === present ? measured?.(building.id)[0] : undefined} story={story ? () => visit(story.slug) : undefined} openLandmark={(slug) => visit(slug)}>
              {village && year === 2024 && <Surge hour={storm} onHour={setHour} />}
            </Panel>
          </>
        ) : walk && status === 'ready' ? (
          <section className="streetLegend">
            <p className="eyebrow">East Davis Boulevard</p>
            <h1>Street level</h1>
            <p>Drag to look around. Select a storefront to see who was there. The slider moves between crossings.</p>
            <p className="caution">
              {(() => {
                const drawn = appearances(year)
                const dated = drawn.filter((a) => a.look).length
                const plain = drawn.filter((a) => a.shown === 'unknown').length
                return `${year === present ? 'Today' : year} · ${dated} of ${drawn.length} buildings drawn from dated views${plain ? `, ${plain} as plain blocks of unknown form` : ''}.`
              })()}{' '}
              Footprints follow the City’s 2026 outlines and heights the 2025 lidar survey. Storefront
              details and colours are approximate. A sign appears only where that business was seen
              in the year shown.
            </p>
            {year === 2024 && <Surge hour={storm} onHour={setHour} />}
            <details>
              <summary>View references</summary>
              <p>
                City of Tampa building outlines, the 2025 lidar survey and dated street views from
                2014 to 2025. Each building’s record lists the views it was matched to. The street
                layout is drawn from {monthText(streetscape.from)} on.
              </p>
              <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>
              {streetscape.views.map((v) => (
                <a key={v.id} href={'https://www.google.com/maps/@?api=1&map_action=pano&pano=' + v.id}>
                  Street view · {monthText(v.month)}
                </a>
              ))}
              {stops
                .filter((s) => s.source)
                .map((s) => (
                  <a key={s.key} href={s.source}>
                    {s.name}
                  </a>
                ))}
            </details>
          </section>
        ) : (
          <>
            {village && (
              <button className="viewBack" onClick={toIsland} data-view-back>
                <ChevronLeft size={18} aria-hidden="true" /> The whole island
              </button>
            )}
            <p className="eyebrow">{village ? 'East Davis Boulevard' : 'Interactive atlas'}</p>
            <h1>{village ? 'The Village' : 'Davis Islands'}</h1>
            {village ? (
              <>
                <BuildingList
                  year={year}
                  query={query}
                  onQuery={setQuery}
                  hovered={hovered}
                  onHover={pointAt}
                  open={open}
                />
                {year === present && <StreetscapeStrip />}
                <VillageYear year={year} onYear={(y) => go(undefined, y)} open={open}>
                  {year === 2024 && <Surge hour={storm} onHour={setHour} />}
                </VillageYear>
              </>
            ) : (
              <>
                <p className="introMap">
                  Move the timeline under the map from 1879 to today. Switch what the map shows here, and select a pin or a row to
                  open it.
                </p>
                <MapLayers
                  year={year}
                  layers={{ pins: pinsOn, events: eventsOn, places: placesOn, stories: storiesOn, lots: lotsOn, houses: layer, compare }}
                  onLayer={setLayer}
                  filterLabel={filterLabel}
                  tier3={tier3}
                  onTier3={(on) => houseQuery({ tier3: on })}
                  onSelectHouse={openHouse}
                />
                <div
                  className="sideTabs"
                  role="tablist"
                  aria-label="Places and the year"
                  onKeyDown={(e) => {
                    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
                    e.preventDefault()
                    const to = tab === 'places' ? 'year' : 'places'
                    setTab(to)
                    document.getElementById('side-tab-' + to)?.focus()
                  }}
                >
                  <button
                    role="tab"
                    id="side-tab-places"
                    aria-selected={tab === 'places'}
                    aria-controls="side-panel-places"
                    tabIndex={tab === 'places' ? 0 : -1}
                    onClick={() => setTab('places')}
                  >
                    Places
                  </button>
                  <button
                    role="tab"
                    id="side-tab-year"
                    aria-selected={tab === 'year'}
                    aria-controls="side-panel-year"
                    tabIndex={tab === 'year' ? 0 : -1}
                    onClick={() => setTab('year')}
                  >
                    {year === present ? 'About today' : `About ${year}`}
                  </button>
                </div>
                <div
                  role="tabpanel"
                  id="side-panel-places"
                  aria-labelledby="side-tab-places"
                  className="sidePanel placesPanel"
                  hidden={tab !== 'places'}
                >
                  <LandmarkDirectory
                    variant="panel"
                    year={year}
                    filter={filter}
                    onFilter={setFilter}
                    hovered={pointedAt}
                    onSelect={(slug) => visit(slug)}
                    onSelectEvent={openEvent}
                    onSelectPlace={openPlace}
                    onHover={setPointedAt}
                    hidden={{ landmarks: !pinsOn, events: !eventsOn, places: !placesOn }}
                    onShow={(kind) => setSwitch(kind === 'landmarks' ? 'pins' : kind, true)}
                    memories={memories?.landmarks}
                  />
                </div>
                <div
                  role="tabpanel"
                  id="side-panel-year"
                  aria-labelledby="side-tab-year"
                  className="sidePanel yearTab"
                  hidden={tab !== 'year'}
                >
                  <YearPanel year={year} compare={compare}>
                    <YearStories year={year} onOpen={openStory} />
                    <PeriodRecord year={year} />
                    <TimelineYear year={year} />
                  </YearPanel>
                </div>
              </>
            )}
            <Link className="more" href={village ? '/stories/east-davis-boulevard' : '/places'}>
              {village ? 'Read the story of East Davis' : 'See every place as a list'}
              <ArrowUpRight size={17} />
            </Link>
          </>
        )}
      </aside>
      <div className="mapWrap">
        <div className="stage" ref={setStageEl}>
          <canvas
            aria-label="Interactive 3D map of Davis Islands. Arrow keys move the map, plus and minus zoom. The place list gives every record without the map."
            tabIndex={0}
            ref={canvas}
          />
          {places.map((p) => (
            <button
              hidden
              key={p.id}
              className={'pin marker ' + (place === p ? 'active' : '')}
              data-place={p.id}
              data-label={p.label}
              onClick={() => select.current(p)}
            >
              {year === 1926 ? 'Interpretation · ' : ''}
              {recordAt(p, year)?.name}
            </button>
          ))}
          {place && !places.includes(place) && (
            <span hidden className="pin marker active" data-spot={place.slug} aria-hidden="true">
              {place.name}
            </span>
          )}
          {!village && status === 'ready' && placesOn && (
            <PlaceDots year={year} filter={filter} active={place?.slug} hovered={pointedAt} onSelect={openPlace} onSpot={showSpot} onHover={setPointedAt} />
          )}
          {status === 'ready' && pinsOn && (
            <LandmarkPins
              year={year}
              filter={onMap}
              active={mark?.slug}
              hovered={pointedAt}
              onSelect={(slug) => visit(slug)}
              onHover={setPointedAt}
              memories={memories?.landmarks}
              tales={storiesOn ? (slug) => toldAt('landmark', slug, year) : undefined}
              without={village ? 'the-village-east-davis-blvd' : undefined}
            />
          )}
          {status === 'ready' && eventsOn && (
            <EventPins
              year={year}
              filter={onMap}
              active={place?.slug}
              hovered={pointedAt}
              onSelect={openEvent}
              onHover={setPointedAt}
              tales={storiesOn ? (slug) => toldAt('event', slug, year) : undefined}
            />
          )}
          {status === 'ready' && storiesOn && (
            <StoryPins year={year} match={storyKept} active={essay?.slug} hovered={pointedAt} onSelect={openStory} onHover={setPointedAt} />
          )}
          {status === 'ready' && swimShown(year, storiesOn) && !village && !walk && (
            <button
              type="button"
              className={'wainwrightPin' + (essay?.slug === swimSlug ? ' active' : '')}
              data-wainwright-pin={swimSlug}
              aria-label="Island Story: Olympian Helen Wainwright swims around Davis Islands. Helen Wainwright, drawn swimming around the islands"
              aria-pressed={essay?.slug === swimSlug}
              onClick={() => openStory(swimSlug)}
              style={{ visibility: 'hidden' }}
            >
              <i aria-hidden="true" />
              <span className="lmPinLabel" aria-hidden="true">
                Island Story · Helen Wainwright
              </span>
            </button>
          )}
          {layer && status === 'ready' && <HousePins list={pinned} selected={house} onSelect={openHouse} />}
          {phone && status === 'ready' && (
            <PinClusters
              stage={stageEl}
              shut={!!sheet}
              onList={() => setSheet(null)}
              onOpen={(kind, id) => {
                if (kind === 'landmark') visit(id)
                else if (kind === 'event') openEvent(id)
                else if (kind === 'house') houseQuery({ house: id }, true)
                else {
                  const spot = spotsAt(year).find((s) => s.key === id)
                  if (spot?.entries.length === 1) openPlace(spot.entries[0].slug)
                  else showSpot(id)
                }
              }}
            />
          )}
          {/* Close over East Davis from 1925 on, the map offers the Village view (scene.ts says when). */}
          {!village && !walk && status === 'ready' && year >= first && (
            <button className="villageChip" data-village-chip onClick={() => toVillage()}>
              <b>The Village</b>
              <span>East Davis, building by building</span>
            </button>
          )}
          {village &&
            status === 'ready' &&
            [site, hovered?.id !== site ? hovered?.id : undefined].map((id, i) => {
              const b = id ? villageBuilding(id) : undefined
              const earlier = b && lotAt(b.id, year) === 'earlier'
              // Decorative: the list and the open record already name the building.
              return (
                <span key={i} hidden aria-hidden="true" className={'pin marker buildingTag' + (i === 0 ? ' active' : '')} data-tag={i ? 'hovered' : 'selected'} data-building={id ?? ''}>
                  {b ? (earlier ? b.address + ' · earlier building' : year === present ? titleOf(b) : b.address) : ''}
                </span>
              )
            })}
        </div>
        {!village && status === 'ready' && !mark && !house && !essay && (
          <LandmarkDirectory
            variant="floating"
            year={year}
            filter={filter}
            onFilter={setFilter}
            active={place?.slug}
            hovered={pointedAt}
            onSelect={(slug) => visit(slug)}
            onSelectEvent={openEvent}
            onSelectPlace={openPlace}
            onHover={setPointedAt}
            hidden={{ landmarks: !pinsOn, events: !eventsOn, places: !placesOn }}
            onShow={(kind) => setSwitch(kind === 'landmarks' ? 'pins' : kind, true)}
            memories={memories?.landmarks}
          />
        )}
        {status === 'loading' && (
          <div className="mapState">
            <Map size={30} />
            Loading the island…
          </div>
        )}
        {status === 'failed' && (
          <div className="mapState">
            <Map size={30} />
            <strong>The 3D map couldn’t load.</strong>Choose a place in the list or try again.
            <button className="primary" onClick={() => location.reload()}>
              Retry map
            </button>
            <Link href="/places">Browse the directory</Link>
          </div>
        )}
        {status === 'ready' && (
          <>
            <div className="controls">
              <button
                aria-label="Zoom in"
                title="Zoom in"
                onClick={() => engine.current?.zoom(1.7)}
              >
                <Plus />
              </button>
              <button
                aria-label="Zoom out"
                title="Zoom out"
                onClick={() => engine.current?.zoom(1 / 1.7)}
              >
                <Minus />
              </button>
              <button
                className="phoneExtra"
                aria-label="Rotate left"
                title="Rotate left"
                onClick={() => engine.current?.rotate(-0.52)}
              >
                <RotateCcw />
              </button>
              <button
                className="phoneExtra"
                aria-label="Rotate right"
                title="Rotate right"
                onClick={() => engine.current?.rotate(0.52)}
              >
                <RotateCw />
              </button>
              {!walk && (
                <button
                  className="compass phoneExtra"
                  aria-label="Face north"
                  title="Face north"
                  onClick={() => engine.current?.north()}
                >
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    ref={(el) => {
                      needle.current = el
                      if (el) el.style.transform = 'rotate(' + -bearing.current + 'deg)'
                    }}
                  >
                    <circle className="ring" cx="12" cy="12" r="10.4" />
                    <path className="north" d="M12 3.4 15.6 12H8.4z" />
                    <path className="south" d="M12 20.6 8.4 12h7.2z" />
                  </svg>
                </button>
              )}
              <button
                aria-label="Reset view"
                title="Reset view"
                onClick={() => engine.current?.reset()}
              >
                <Maximize />
              </button>
              <button aria-label="Map help" title="Map help" onClick={() => setHelp(!help)}>
                <HelpCircle />
              </button>
            </div>
            {help && (
              <section className="guide">
                <button onClick={() => setHelp(false)} aria-label="Close help">
                  <X size={19} />
                </button>
                <h3>Map controls</h3>
                <p>
                  {walk ? (
                    'Drag to look around and scroll to zoom. The arrow keys turn and walk, and the slider moves along East Davis. The arrows beside the stop list go from crossing to crossing.'
                  ) : (
                    <>
                      Drag to move the map. Right-drag or Shift-drag to turn and tilt it. Scroll or
                      pinch to zoom toward the pointer, and double-click to fly to a spot. With two
                      fingers, twist to turn and slide to tilt. Tap a label or a building to open
                      its record.
                    </>
                  )}
                </p>
                <p>
                  Today’s buildings stand on City of Tampa outlines. Their heights are measured
                  from the 2025 lidar survey, and a height not yet measured is an estimate that
                  says so. The shore, the roofs and the trees come from the same survey. Roof
                  colours, streets, pools, docks and paint are read from an aerial of the winter of
                  2022 to 2023, and wall colours from photographs where there are any. What no
                  picture shows, such as most windows, is an ordinary estimate. An earlier year stands on the land of dated maps:
                  research traces of the 1879 chart and 1921 map, the 1927 plan while the islands
                  were made, and USGS surveys from 1942 to 1995. {phone ? 'The Time sheet' : 'The note on the map'} says
                  which, and how accurate. The cars, boats, people and aircraft that move, and the lights
                  at night, are illustrations too.
                </p>
                {phone && !walk && (
                  <div className="phoneMapActs">
                    <button type="button" onClick={() => engine.current?.rotate(-0.52)}>
                      Rotate left
                    </button>
                    <button type="button" onClick={() => engine.current?.rotate(0.52)}>
                      Rotate right
                    </button>
                    <button type="button" onClick={() => engine.current?.north()}>
                      Face north
                    </button>
                  </div>
                )}
              </section>
            )}
          </>
        )}
        {phone && village && !site && status === 'ready' && (
          <button className="viewBack mapBack" onClick={toIsland} data-view-back>
            <ChevronLeft size={18} aria-hidden="true" /> The whole island
          </button>
        )}
        {phone && status === 'ready' && <p className="touchHint">Drag to move, pinch to zoom</p>}
        {status === 'ready' && (
          <details className="hint">
            <summary>
              <Keyboard size={16} /> Controls
            </summary>
            {walk ? (
              <dl>
                <dt>Drag</dt>
                <dd>Look around</dd>
                <dt>Scroll</dt>
                <dd>Zoom</dd>
                <dt>← →</dt>
                <dd>Turn</dd>
                <dt>↑ ↓</dt>
                <dd>Walk the boulevard</dd>
              </dl>
            ) : (
              <dl>
                <dt>Drag</dt>
                <dd>Move the map (middle button too)</dd>
                <dt>Right-drag</dt>
                <dd>Turn and tilt (or Shift-drag)</dd>
                <dt>Scroll</dt>
                <dd>Zoom to the pointer</dd>
                <dt>Double-click</dt>
                <dd>Fly there</dd>
                <dt>W A S D</dt>
                <dd>Glide (arrows too)</dd>
                <dt>Q E · R F</dt>
                <dd>Turn · tilt</dd>
                <dt>N · 0</dt>
                <dd>North up · reset</dd>
              </dl>
            )}
          </details>
        )}
        {village && status === 'ready' ? (
          <>
            <button
              className="streetEntry"
              onClick={() =>
                stroll(
                  walk
                    ? -1
                    : Math.max(
                        0,
                        stops.findIndex(
                          (s) =>
                            s.id !== undefined &&
                            (site ? front(site)!.ways.includes(s.id) : s.id === (building?.id ?? place?.building)),
                        ),
                      ),
                )
              }
            >
              {walk ? (
                <>
                  <Map size={17} /> Map view
                </>
              ) : (
                <>
                  <Footprints size={18} /> Walk East Davis
                </>
              )}
            </button>
            {walk ? (
              <div className="walkBar" aria-label="East Davis walk" role="group">
                <div>
                  <button
                    aria-label="Previous stop"
                    disabled={!index}
                    onClick={() => stroll(index - 1)}
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <select
                    aria-label="Street stop"
                    value={index}
                    onChange={(e) => stroll(Number(e.target.value))}
                  >
                    {stops.map((s, i) => (
                      <option key={s.key} value={i}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <button
                    aria-label="Next stop"
                    disabled={index === stops.length - 1}
                    onClick={() => stroll(index + 1)}
                  >
                    <ChevronRight size={20} />
                  </button>
                </div>
                <div>
                  <span>N</span>
                  <input
                    aria-label="Position along East Davis"
                    type="range"
                    min="0"
                    max={length}
                    step="0.5"
                    value={station}
                    onChange={(e) => slideTo(Number(e.target.value))}
                  />
                  <span>S</span>
                </div>
                <small>
                  {year === present ? 'Today' : year} · {Math.round(station ?? 0)} m from north crossing
                </small>
              </div>
            ) : (
              year !== present && <div className="streetNote">The Village in {year} · surroundings not drawn</div>
            )}
          </>
        ) : (
          !village && <LandNote year={year} compare={compare} />
        )}
        {status === 'ready' && swimShown(year, storiesOn) && !village && !walk && !essay && (
          <p className="swimCaption" data-wainwright-caption>
            {swimCaption}
          </p>
        )}
        {!phone && timed && showing && now !== undefined && status !== 'loading' && (
          <DayClock
            showing={showing}
            now={now}
            still={status === 'failed'}
            onShow={setClock}
          />
        )}
        {!phone && village && (
          <TimeDock
            ruler={ruler}
            year={year}
            period={year === present ? 'present' : 'past'}
            count={villageRecord.buildings.filter((b) => lotAt(b.id, year) !== 'none').length}
            onYear={turn}
            onPeriod={timeTo}
          />
        )}
        {!phone && !village && (
          <IslandDock ruler={ruler} year={year} onYear={turn} onRecord={toRecord} />
        )}
        <a className="osm" href="https://www.openstreetmap.org/copyright">
          © OpenStreetMap<span> contributors</span>
        </a>
      </div>
      {phone && (
        <PhoneBar
          sheet={site || place || building || house || mark || essay ? null : sheet}
          onSheet={(next) => {
            if (site || place || building || house || mark || essay) {
              if (mark) visit()
              else if (house) houseQuery({ house: null }, true)
              else if (essay) openStory()
              else go()
            }
            setSheet(next)
          }}
          yearLabel={year === present ? 'Today' : String(year)}
        />
      )}
    </div>
  )
}
