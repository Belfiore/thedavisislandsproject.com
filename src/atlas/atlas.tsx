'use client'
import { useSearchParams } from 'next/navigation'
import { useRef, useState, useEffect } from 'react'
import {
  ArrowUpRight,
  ChevronRight,
  Plus,
  Minus,
  Maximize,
  RotateCw,
  RotateCcw,
  MapPin,
  Map,
  History,
  HelpCircle,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { VillageSnapshot } from '@/components/commercial'
import { first } from '@/content/village'
import { MapNote, PeriodRecord } from './period'
import { Panel } from '@/components/panel'
import { atPlace } from '@/content/photographs'
import { places, placeBySlug, present, recordAt, yearStops, type Place } from '@/content/records'
import { type AtlasData, type Building } from './geo'
import { Footprints, ChevronLeft } from 'lucide-react'
import { length } from './street/route'
import { stops } from './street/stops'
import type { start, View } from './scene'
import './atlas.css'

export default function Atlas({ village = false }: { village?: boolean }) {
  const params = useSearchParams()
  const [data, setData] = useState<AtlasData>()
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [help, setHelp] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const engine = useRef<ReturnType<typeof start> | null>(null)
  const side = useRef<HTMLElement>(null)
  const [slide, setSlide] = useState<{ index: number; station: number }>()
  const saving = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const future = village && params.get('mode') === 'future'
  const value = Number(params.get('year'))
  // The Village has a state for every year from 1925. The island atlas has dated stops.
  const year =
    !future && (village ? Number.isInteger(value) && value >= first && value <= present : yearStops.includes(value))
      ? value
      : present
  const requested = future ? undefined : placeBySlug(params.get('place') ?? '')
  const place =
    requested && (!village || requested.district) ? recordAt(requested, year) : undefined
  const selectedPrint =
    place &&
    atPlace(place.id).find((item) => item.id === Number(params.get('photo')) && item.year <= year)
  const building =
    !future && (village || year === present) && !place
      ? data?.buildings.find((b) => b.id === Number(params.get('building')))
      : undefined
  const index = village && !future ? stops.findIndex((stop) => stop.key === params.get('walk')) : -1
  const stop = stops[index]
  const distance = params.has('m') ? Number(params.get('m')) : NaN
  const saved =
    stop && Number.isFinite(distance) ? Math.min(length, Math.max(0, distance)) : stop?.s
  const station = stop && slide?.index === index ? slide.station : saved
  const walk = stop ? { index, station } : undefined
  const view: View = { place, building, year, village, walk }
  function settle() {
    clearTimeout(saving.current)
    saving.current = undefined
    setSlide(undefined)
  }
  // Move at once but save the address after a pause. Safari throws when a page makes more than
  // 100 history updates in ten seconds, which one slider drag can exceed.
  function slideTo(m: number) {
    setSlide({ index, station: m })
    setHelp(false)
    clearTimeout(saving.current)
    saving.current = setTimeout(() => {
      saving.current = undefined
      const query = new URLSearchParams(location.search)
      // The reader may have gone back or forward during the pause.
      if (query.get('walk') !== stops[index].key) return setSlide(undefined)
      query.set('m', String(m))
      window.history.replaceState(null, '', location.pathname + '?' + query)
    }, 200)
  }
  function stroll(i: number) {
    settle()
    const query = new URLSearchParams(location.search)
    const method = query.has('walk') && i >= 0 ? 'replaceState' : 'pushState'
    if (i < 0) query.delete('walk')
    else query.set('walk', stops[i].key)
    query.delete('m')
    window.history[method](null, '', location.pathname + '?' + query)
    setHelp(false)
  }
  const list = places.filter((p) => (!village || p.district) && recordAt(p, year))
  function go(selection?: Place | Building, date = year, upcoming = false) {
    settle()
    const query = new URLSearchParams({ year: String(date) })
    if (selection)
      query.set(
        typeof selection.id === 'string' ? 'place' : 'building',
        String('slug' in selection ? selection.slug : selection.id),
      )
    if (selection === place && selectedPrint && selectedPrint.year <= date)
      query.set('photo', String(selectedPrint.id))
    if (upcoming) query.set('mode', 'future')
    const url = location.pathname + '?' + query
    if (location.pathname + location.search === url) engine.current?.reset()
    else window.history.pushState(null, '', url)
    setHelp(false)
  }
  const select = useRef<(target: Place | Building) => void>(() => {})
  useEffect(() => {
    select.current = (target) => go(target, village ? year : present)
  })
  useEffect(() => {
    // The address has caught up, unless the slider has moved again since.
    if (!saving.current) setSlide(undefined)
  }, [params])
  useEffect(() => () => clearTimeout(saving.current), [])
  useEffect(() => {
    let live = true
    const abort = new AbortController()
    function fail() {
      if (live) setStatus('failed')
    }
    Promise.all([
      import('./scene'),
      fetch('/atlas.json', { signal: abort.signal }).then((r) => {
        if (!r.ok) throw Error()
        return r.json()
      }),
    ])
      .then(([{ start }, geo]) => {
        if (!live || !canvas.current) return
        setData(geo)
        // Selecting in the Village keeps the year on screen. Elsewhere buildings are present-day.
        engine.current = start(canvas.current, geo, (b) => select.current(b), fail)
        setStatus('ready')
      })
      .catch(fail)
    return () => {
      live = false
      abort.abort()
      engine.current?.destroy()
      engine.current = null
    }
  }, [])
  useEffect(() => {
    if (status === 'ready') engine.current?.update({ place, year, village, building, walk })
  }, [place, building, year, status, village, future, index, station])
  useEffect(() => {
    side.current?.scrollTo(0, 0)
  }, [place, building, year, status, village, future])
  return (
    <div className={'atlas ' + (village ? 'village' : '') + (place || building ? ' selected' : '')}>
      <aside className="legend" ref={side}>
        {village && (
          <div className="modes">
            {['Past', 'Present', 'Future'].map((title, i) => (
              <button
                key={title}
                aria-pressed={future ? i === 2 : year === present ? i === 1 : i === 0}
                onClick={() => go(undefined, i === 0 ? 1952 : present, i === 2)}
              >
                {title}
              </button>
            ))}
          </div>
        )}
        {walk && status === 'ready' ? (
          <section className="streetLegend">
            <p className="eyebrow">East Davis Boulevard</p>
            <h1>Street level</h1>
            <p>Drag to look around. Use the slider to move between crossings.</p>
            <p className="caution">
              Illustrative present-day model. Heights, storefronts and parking are approximate.
              Signs may reflect earlier observations.
            </p>
            <details>
              <summary>View references</summary>
              <p>
                OpenStreetMap outlines and street views from 2022–2025. Little Palm’s exterior
                follows three newer photographs supplied to the project. Some shop boundaries and
                signs remain unverified.
              </p>
              <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>
              <a href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=27.926519,-82.453299&heading=251">
                East Davis street imagery
              </a>
              {stops
                .filter((s) => s.source)
                .map((s) => (
                  <a key={s.key} href={s.source}>
                    {s.name}
                  </a>
                ))}
            </details>
          </section>
        ) : place || building ? (
          <Panel view={view} photo={selectedPrint?.id} close={() => go()} />
        ) : (
          <>
            <p className="eyebrow">{village ? 'East Davis Boulevard' : 'Interactive atlas'}</p>
            <h1>{village ? 'The Village' : 'Davis Islands'}</h1>
            {village ? (
              <VillageSnapshot year={year} future={future} onYear={(y) => go(undefined, y)} />
            ) : (
              <p className="introMap">
                {year === present
                  ? 'Select a landmark or a building on the map. Choose a year to see the historical records.'
                  : year < 1924
                    ? 'Approximate historical outlines. The modern map is hidden.'
                    : 'The modern coast provides orientation. Historical building footprints are unknown.'}
              </p>
            )}
            {!future && (
              <div className="placeRows">
                {list.map((p) => (
                  <button key={p.id} onClick={() => go(p)}>
                    <MapPin size={18} />
                    {year === 1926 ? 'Interpretation · ' : ''}
                    {recordAt(p, year)?.name}
                    <ChevronRight size={17} />
                  </button>
                ))}
              </div>
            )}
            {!village && <PeriodRecord year={year} />}
            <Link className="more" href={village ? '/stories/east-davis-boulevard' : '/places'}>
              {village ? 'Read the story of East Davis' : 'Browse all places'}
              <ArrowUpRight size={17} />
            </Link>
          </>
        )}
      </aside>
      <div className="mapWrap">
        <div className="stage">
          <canvas
            aria-label="Interactive 3D map of Davis Islands. Use the place list for keyboard access."
            ref={canvas}
          />
          {places.map((p) => (
            <button
              hidden
              key={p.id}
              className={'pin marker ' + (place === p ? 'active' : '')}
              data-place={p.id}
              data-label={p.label}
              onClick={() => go(p)}
            >
              {year === 1926 ? 'Interpretation · ' : ''}
              {recordAt(p, year)?.name}
            </button>
          ))}
        </div>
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
                aria-label="Rotate left"
                title="Rotate left"
                onClick={() => engine.current?.rotate(-0.52)}
              >
                <RotateCcw />
              </button>
              <button
                aria-label="Rotate right"
                title="Rotate right"
                onClick={() => engine.current?.rotate(0.52)}
              >
                <RotateCw />
              </button>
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
                    'Drag to look around, scroll to zoom, or use the arrows beside the stop list. The slider moves along East Davis.'
                  ) : (
                    <>
                      Drag to orbit. Shift-drag or use two fingers to pan. Scroll or pinch to zoom.
                      Tap a label or a building to open its record.
                    </>
                  )}
                </p>
                <p>
                  Heights are approximate. Colors and trees are illustrative. The earliest views use
                  historical shoreline traces. Later years use the modern coast for reference.
                </p>
              </section>
            )}
          </>
        )}
        {village && !future && status === 'ready' ? (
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
                          (s) => s.id !== undefined && s.id === (building?.id ?? place?.building),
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
                <small>Illustrative · {Math.round(station)} m from north crossing</small>
              </div>
            ) : (
              <div className="streetNote">Illustrative · Modern map</div>
            )}
          </>
        ) : (
          <MapNote year={year} />
        )}
        {!village && (
          <div className="years" role="group" aria-label="Historical records by year">
            <History size={20} />
            {yearStops.map((y) => (
              <button
                key={y}
                aria-pressed={year === y}
                onClick={() => go(place && recordAt(place, y), y)}
              >
                {y === present ? 'Today' : y}
              </button>
            ))}
          </div>
        )}
        <a className="osm" href="https://www.openstreetmap.org/copyright">
          © OpenStreetMap contributors
        </a>
      </div>
    </div>
  )
}
