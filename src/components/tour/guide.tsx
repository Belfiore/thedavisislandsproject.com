'use client'
import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, MapPin } from 'lucide-react'
import { Print } from '@/components/print'
import {
  mapsHref,
  nextStop,
  prevStop,
  routeStops,
  stopByNumber,
  tourDetours,
  tourStops,
  type TourStop,
} from '@/content/tour'
import { AudioPlayer } from './audio-player'
import { RouteMap } from './route-map'

type Mode = 'full' | 'walk'
const MODE_KEY = 'dip-tour-mode'
const DONE_KEY = 'dip-tour-done'
const STOP_KEY = 'dip-tour-stop'

function readDone(): number[] {
  try {
    const raw = localStorage.getItem(DONE_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : []
  } catch {
    return []
  }
}

export function TourGuide() {
  const [mode, setMode] = useState<Mode>('full')
  const [current, setCurrent] = useState(1)
  const [done, setDone] = useState<number[]>([])
  const [audioStop, setAudioStop] = useState<number | null>(null)
  const [ready, setReady] = useState(false)

  const list = routeStops(mode)
  const stop = stopByNumber(current) ?? tourStops[0]
  const position = Math.max(1, list.indexOf(current) + 1)

  useEffect(() => {
    const savedMode = localStorage.getItem(MODE_KEY)
    const savedStop = Number(localStorage.getItem(STOP_KEY) || '1')
    const hash = Number((location.hash.match(/stop-(\d+)/) || [])[1])
    const nextMode: Mode = savedMode === 'walk' ? 'walk' : 'full'
    const allowed = routeStops(nextMode)
    const start = allowed.includes(hash) ? hash : allowed.includes(savedStop) ? savedStop : allowed[0]
    setMode(nextMode)
    setCurrent(start)
    setDone(readDone())
    setReady(true)
  }, [])

  useEffect(() => {
    function fromHash() {
      const hash = Number((location.hash.match(/stop-(\d+)/) || [])[1])
      if (!hash) return
      setCurrent((cur) => (routeStops(mode).includes(hash) ? hash : cur))
    }
    window.addEventListener('hashchange', fromHash)
    return () => window.removeEventListener('hashchange', fromHash)
  }, [mode])

  useEffect(() => {
    if (!ready) return
    localStorage.setItem(MODE_KEY, mode)
    localStorage.setItem(STOP_KEY, String(current))
    localStorage.setItem(DONE_KEY, JSON.stringify(done))
    const hash = '#stop-' + current
    if (location.hash !== hash) history.replaceState(null, '', hash)
  }, [mode, current, done, ready])

  const visibleStops = useMemo(() => list.map((n) => stopByNumber(n)!).filter(Boolean), [list])

  function go(n: number, nextMode = mode) {
    const allowed = routeStops(nextMode)
    const target = allowed.includes(n) ? n : allowed[0]
    setAudioStop(null)
    setCurrent(target)
    document.getElementById('tour-stop')?.scrollIntoView({ block: 'start' })
  }

  function switchMode(next: Mode) {
    setMode(next)
    const allowed = routeStops(next)
    if (!allowed.includes(current)) go(next === 'walk' && current > 10 ? 15 : allowed[0], next)
    else setAudioStop(null)
  }

  function toggleDone() {
    setDone((prev) => (prev.includes(current) ? prev.filter((n) => n !== current) : [...prev, current]))
  }

  return (
    <article className="tourPage">
      <header className="wrap tourHead">
        <p className="eyebrow">Davis Islands · self-guided tour</p>
        <h1>Walk or ride the island loop</h1>
        <p className="deck">
          Eighteen historic stops in geographic order, starting at the 1924 bridges. Use the full loop by golf
          cart or car, or stay on foot in the historic core.
        </p>
        <div className="tourIntroGrid">
          <section>
            <h2>Two ways around</h2>
            <p>
              The <strong>Full Island Loop</strong> covers all 18 stops, about 6.1 miles by road, and usually
              takes 90 to 120 minutes with stops. It is the route for the Country Club site, Yacht Club,
              Seaplane Basin, and airport.
            </p>
            <p>
              The <strong>Walkable Historic Core</strong> keeps 14 stops: 1 to 10, then 15 to 18, about 3.0 to
              3.2 miles on foot, or about 2.5 miles if you skip the hospital spur. Allow 75 to 100 minutes.
            </p>
          </section>
          <section>
            <h2>Parking, carts, and phones</h2>
            <p>
              Public parking is easiest along Marjorie Park and Columbia Drive, near stops 17 and 18, or in the
              Village on East Davis Boulevard at stop 15. You can join at any stop. Starting at stop 1 puts the
              1924 entry first.
            </p>
            <p>
              The City of Tampa permits standard golf carts, capable of no more than 20 mph, on public roads
              within Davis Islands, excluding the bridges to the mainland. Carts need efficient brakes, reliable
              steering, safe tires, a rearview mirror, and front and rear reflectors. Night driving also needs
              headlights, brake lights, turn signals, and a windshield. Check the current city ordinance and
              driver age rule before you drive.
            </p>
            <p>
              Bookmark this page. Each stop has a Google Maps pin, things to look for, the history, and a spoken
              clip. Early morning is cooler. Late afternoon light is best at the south-end seawall or Marjorie
              Park.
            </p>
          </section>
        </div>
      </header>

      <div className="tourSticky" role="region" aria-label="Tour controls">
        <div className="tourModes" role="group" aria-label="Route">
          <button type="button" aria-pressed={mode === 'full'} className={mode === 'full' ? 'on' : undefined} onClick={() => switchMode('full')}>
            Full Island Loop
            <small>All 18 stops</small>
          </button>
          <button type="button" aria-pressed={mode === 'walk'} className={mode === 'walk' ? 'on' : undefined} onClick={() => switchMode('walk')}>
            Walkable Core
            <small>14 stops</small>
          </button>
        </div>
        <div className="tourStepper">
          <button type="button" onClick={() => go(prevStop(mode, current))} aria-label="Previous stop">
            <ChevronLeft size={22} aria-hidden />
            Previous
          </button>
          <p>
            Stop {stop.n}
            <span>
              {position} of {list.length}
            </span>
          </p>
          <button type="button" onClick={() => go(nextStop(mode, current))} aria-label="Next stop">
            Next
            <ChevronRight size={22} aria-hidden />
          </button>
        </div>
      </div>

      <div className="wrap tourBody">
        <StopCard
          stop={stop}
          done={done.includes(stop.n)}
          onToggleDone={toggleDone}
          audioActive={audioStop === stop.n}
          onAudioPlay={() => setAudioStop(stop.n)}
          onAudioStop={() => setAudioStop((n) => (n === stop.n ? null : n))}
        />

        <RouteMap stops={visibleStops} current={current} onPick={go} />

        <nav className="tourIndex" aria-label="Jump to a stop">
          <h2>Stops on this route</h2>
          <ol>
            {visibleStops.map((s) => (
              <li key={s.n}>
                <button
                  type="button"
                  onClick={() => go(s.n)}
                  aria-current={s.n === current ? 'step' : undefined}
                  aria-label={'Stop ' + s.n + ': ' + s.title}
                >
                  <span className="tourNum">{s.n}</span>
                  <span>{s.title}</span>
                  {done.includes(s.n) && (
                    <span className="tourDoneMark">
                      <Check size={16} aria-hidden /> Visited
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <section className="tourDetours" aria-labelledby="tour-detours">
          <h2 id="tour-detours">Optional detours</h2>
          <p>If you have an extra 15 minutes on a golf cart or bike, these three verified stops fit the loop.</p>
          <ul>
            {tourDetours.map((d) => (
              <li key={d.slug}>
                <h3>{d.title}</h3>
                <p className="tourAddress">{d.address}</p>
                {d.visitorNote && <p className="tourPrivate">{d.visitorNote}</p>}
                <p>{d.note}</p>
                {d.photo && (
                  <figure>
                    <Print src={d.photo.src} alt={d.photo.caption} missing="Photograph unavailable. The caption and credit remain." />
                    <figcaption>
                      {d.photo.caption} {d.photo.credit}{' '}
                      <a href={d.photo.href} target="_blank" rel="noreferrer">
                        Source
                      </a>
                    </figcaption>
                  </figure>
                )}
                <a className="tourMaps" href={mapsHref(d.mapsQuery)} target="_blank" rel="noreferrer">
                  <MapPin size={18} aria-hidden />
                  Open in Google Maps
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </article>
  )
}

function StopCard({
  stop,
  done,
  onToggleDone,
  audioActive,
  onAudioPlay,
  onAudioStop,
}: {
  stop: TourStop
  done: boolean
  onToggleDone: () => void
  audioActive: boolean
  onAudioPlay: () => void
  onAudioStop: () => void
}) {
  return (
    <section className="tourStop" id="tour-stop" aria-labelledby="tour-stop-title">
      <p className="tourBadge">{stop.route === 'cart' ? 'Cart or car only' : 'Walk, cart, or car'}</p>
      <h2 id="tour-stop-title">
        Stop {stop.n}: {stop.title}
      </h2>
      <p className="tourStatus">{stop.status}</p>
      <p className="tourAddress">{stop.address}</p>
      {stop.visitorNote && <p className="tourPrivate">{stop.visitorNote}</p>}
      <div className="tourStopActions">
        <a className="tourMaps" href={mapsHref(stop.mapsQuery)} target="_blank" rel="noreferrer">
          <MapPin size={18} aria-hidden />
          Open in Google Maps
        </a>
        <button type="button" className="tourCheck" aria-pressed={done} onClick={onToggleDone}>
          <Check size={18} aria-hidden />
          {done ? 'Visited' : 'Mark as visited'}
        </button>
      </div>
      {stop.photo && (
        <figure className="tourPhoto">
          <Print src={stop.photo.src} alt={stop.photo.caption} missing="Photograph unavailable. The caption and credit remain." />
          <figcaption>
            {stop.photo.caption} {stop.photo.credit}{' '}
            <a href={stop.photo.href} target="_blank" rel="noreferrer">
              Source
            </a>
          </figcaption>
        </figure>
      )}
      <AudioPlayer
        key={stop.n}
        stop={stop.n}
        script={stop.audio}
        active={audioActive}
        onPlay={onAudioPlay}
        onStop={onAudioStop}
      />
      <h3>What to look for</h3>
      <ul className="tourLook">
        {stop.lookFor.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <h3>The history</h3>
      <p className="tourHistory">{stop.history}</p>
    </section>
  )
}
