'use client'
// The self-guided tour. Before any script runs the page is the whole tour in order: the overview,
// every stop and every walk between them. Once this has started it shows one screen at a time, each
// with its own address, so Back moves one screen and a reload comes back to the same one. Moving on
// needs no network: the words and the maps come with the page.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ChevronDown, Pause, Play, X } from 'lucide-react'
import Link from 'next/link'
import { distance, legFrom, legMinutes, legTo, minutes, routeOf, shotsOf, slugs, stopOf, type Mode, type Spot, type StopSlug } from '@/content/tour'
import { addressOf, modeFor, screenAt, type Screen } from '@/content/tour/screens'
import { fetchAhead, readyViewer } from './photos'
import { nameOf } from './scenes'
import { Finish, legClip, Overview, Stop, stopClip, StopList, Walk, type Shared } from './screens'
import { clipTime, useVoice } from './voice'
import { useWhere } from './where'

type Kept = { mode: Mode; skip: boolean; seen: StopSlug[]; last: string | null }
const KEY = 'davis-islands-tour',
  PLACE = 'davis-islands-tour-place',
  fresh: Kept = { mode: 'walk', skip: false, seen: [], last: null }

function kept(): Kept {
  try {
    const was = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Kept> | null
    if (!was) return fresh
    return {
      mode: was.mode === 'cart' ? 'cart' : 'walk',
      skip: was.skip === true,
      seen: Array.isArray(was.seen) ? was.seen.filter((s) => slugs.includes(s)) : [],
      last: typeof was.last === 'string' ? was.last : null,
    }
  } catch {
    return fresh
  }
}

export function Tour() {
  const [screen, setScreen] = useState<Screen | null>(null),
    [state, setState] = useState<Kept>(fresh),
    [listing, setListing] = useState(false)
  const voice = useVoice(),
    where = useWhere()
  const route = routeOf(state.mode, state.skip)
  const { hush } = voice

  // Where each screen was left, so that Back returns to the same line and not to the top.
  const left = useRef(new Map<string, number>()),
    arrive = useRef<{ y: number; focus: boolean } | null>(null)

  const show = useCallback(
    (next: Screen, y: number, focus = true) => {
      hush()
      setListing(false)
      arrive.current = { y, focus }
      setState((s) => ({ ...s, mode: modeFor(next, s.mode), skip: next.at !== 'overview' && 'stop' in next && next.stop === 'tampa-general' ? false : s.skip, last: next.at === 'overview' || next.at === 'finish' ? s.last : addressOf(next) }))
      setScreen(next)
    },
    [hush],
  )

  // The first screen, and Back, Forward and plain links after it.
  useLayoutEffect(() => {
    const was = kept(),
      first = screenAt(location.hash)
    let y = 0
    try {
      const at = JSON.parse(sessionStorage.getItem(PLACE) ?? 'null') as { address: string; y: number } | null
      if (at?.address === addressOf(first)) y = at.y
    } catch {}
    setState({ ...was, mode: modeFor(first, was.mode) })
    show(first, y, first.at !== 'overview')
    const manner = history.scrollRestoration
    history.scrollRestoration = 'manual'
    // An old or a mistyped address is set right without adding to the history.
    if (location.hash !== addressOf(first)) history.replaceState(null, '', location.pathname + location.search + addressOf(first))
    const moved = () => {
      const next = screenAt(location.hash)
      show(next, left.current.get(addressOf(next)) ?? 0)
    }
    const leave = () => {
      try {
        sessionStorage.setItem(PLACE, JSON.stringify({ address: location.hash, y: scrollY }))
      } catch {}
    }
    addEventListener('popstate', moved)
    addEventListener('hashchange', moved)
    addEventListener('pagehide', leave)
    return () => {
      history.scrollRestoration = manner
      removeEventListener('popstate', moved)
      removeEventListener('hashchange', moved)
      removeEventListener('pagehide', leave)
    }
  }, [show])

  useEffect(() => {
    if (!screen) return
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {}
  }, [screen, state])

  const address = screen && addressOf(screen)
  useLayoutEffect(() => {
    // Until there is a screen, the place to go to waits: the browser has already jumped to the address's part of the whole page.
    if (address === null) return
    const at = arrive.current
    arrive.current = null
    if (!at) return
    window.scrollTo({ top: at.y, behavior: 'instant' })
    if (at.focus) document.querySelector<HTMLElement>('.tourApp [data-title]')?.focus({ preventScroll: true })
  }, [address])
  const plain = useRef('')
  useEffect(() => {
    if (!screen) return
    plain.current ||= document.title
    const name = screen.at === 'stop' ? stopOf(screen.stop).title : screen.at === 'walk' ? `The way to ${nameOf(screen.to)}` : screen.at === 'finish' ? 'The end of the walk' : ''
    document.title = name ? `${name} · ${plain.current}` : plain.current
  }, [screen])

  const next = useMemo(() => {
    if (!screen) return null
    if (screen.at === 'stop') return legFrom(route, screen.stop)?.to ?? null
    if (screen.at === 'walk') return screen.to
    return screen.at === 'overview' ? route.stops[0] : null
  }, [screen, route])
  // While there is a signal: the first picture of the stop ahead, and the photo viewer's code.
  useEffect(() => {
    if (!screen) return
    const wait = window.setTimeout(() => {
      readyViewer()
      if (next && next !== 'start') fetchAhead(shotsOf(next)[0], '(max-width: 740px) 86vw, 420px')
    }, 1200)
    return () => window.clearTimeout(wait)
  }, [screen, next])

  const to = useCallback(
    (hash: string) => {
      if (hash === location.hash) return setListing(false)
      left.current.set(location.hash, scrollY)
      left.current.delete(hash)
      history.pushState(null, '', location.pathname + location.search + hash)
      show(screenAt(hash), 0)
    },
    [show],
  )
  const go = useCallback(
    (hash: string) => {
      if (hash === 'keep') return setState((s) => ({ ...s, skip: false }))
      if (hash === 'skip') {
        setState((s) => ({ ...s, skip: true, seen: s.seen.includes('marjorie-park') ? s.seen : [...s.seen, 'marjorie-park'] }))
        return to('#walk-bridges')
      }
      to(hash)
    },
    [to],
  )
  const onward = (from: StopSlug | null, hash: string) => {
    if (from) setState((s) => (s.seen.includes(from) ? s : { ...s, seen: [...s.seen, from] }))
    to(hash)
  }

  const shared: Shared = { route, voice, where, seen: state.seen, alone: !!screen, go }

  // Coming back: the screen that was left, by name.
  const resume = (() => {
    if (!state.last) return null
    const was = screenAt(state.last)
    if (was.at === 'overview' || was.at === 'finish') return null
    const spot: Spot = was.at === 'stop' ? was.stop : was.to
    if (was.at === 'walk' && spot === route.stops[0] && !state.seen.length) return null
    const n = spot === 'start' ? 0 : route.stops.indexOf(spot) + 1
    return {
      address: state.last,
      label: spot === 'start' ? 'Continue the way back' : n ? `Continue at stop ${n}` : 'Continue',
      under: spot === 'start' ? 'To the parking lot' : stopOf(spot).title,
    }
  })()
  const overview = (
    <Overview
      {...shared}
      resume={screen ? resume : null}
      again={() => {
        setState((s) => ({ ...fresh, mode: s.mode }))
      }}
      setMode={(mode) => setState((s) => ({ ...s, mode, last: null, seen: s.seen }))}
    />
  )

  if (!screen)
    return (
      <div className="tourApp whole">
        {overview}
        {route.legs.map((leg) => (
          <div key={leg.to} className="tourSheet">
            <section id={leg.to === 'start' ? 'walk-back' : 'walk-' + leg.to}>
              <Walk {...shared} leg={leg} />
            </section>
            {leg.to !== 'start' && (
              <section id={leg.to}>
                <Stop {...shared} slug={leg.to} />
              </section>
            )}
          </div>
        ))}
        {slugs
          .filter((s) => !route.stops.includes(s))
          .map((s) => (
            <section key={s} id={s} className="tourSheet">
              <Stop {...shared} slug={s} />
            </section>
          ))}
        <section id="finish" className="tourSheet">
          <Finish {...shared} />
        </section>
      </div>
    )

  if (screen.at === 'overview') return <div className="tourApp" data-screen="overview">{overview}</div>

  // Where the reader is on the route, for the bar at the top.
  const spot = screen.at === 'stop' ? screen.stop : screen.at === 'walk' && screen.to !== 'start' ? screen.to : null,
    at = spot ? route.stops.indexOf(spot) + 1 : 0,
    total = route.stops.length,
    gone = screen.at === 'finish' || !spot ? total : screen.at === 'stop' ? at : at - 0.5
  const leg = screen.at === 'walk' ? legTo(route, screen.to) : screen.at === 'stop' ? legFrom(route, screen.stop) : undefined
  const clip = screen.at === 'stop' ? stopClip(screen.stop) : screen.at === 'walk' && leg ? legClip(leg) : null
  const playing = clip && voice.id === clip.id && voice.playing
  const rides = leg?.run.steps.some((s) => !s.foot)
  const before =
    screen.at === 'stop'
      ? legTo(route, screen.stop) && { hash: addressOf({ at: 'walk', to: screen.stop }), name: 'the directions to this stop' }
      : screen.at === 'walk' && leg
        ? leg.from === 'start'
          ? { hash: '', name: 'the overview' }
          : { hash: '#' + leg.from, name: stopOf(leg.from).title }
        : { hash: '#walk-back', name: 'the way back' }

  return (
    <div className="tourApp" data-screen={screen.at}>
      <div className="tourBar">
        <button type="button" className="barStops" onClick={() => setListing(true)} aria-haspopup="dialog">
          <span className="visuallyHidden">All stops. You are at </span>
          {spot ? (at ? `${screen.at === 'walk' ? 'To stop ' : 'Stop '}${at} of ${total}` : stopOf(spot).title) : screen.at === 'finish' ? `All ${total} stops` : 'The way back'}
          <ChevronDown size={18} aria-hidden="true" />
        </button>
        {clip && (voice.able || clip.file) && (
          <button type="button" className="barVoice" onClick={() => voice.toggle(clip)}>
            {playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
            {playing ? 'Pause' : 'Listen'}
            {playing ? <span className="visuallyHidden">the voice</span> : <small>{clipTime(clip, voice.speed)}</small>}
          </button>
        )}
        <span className="barLine" aria-hidden="true">
          <i style={{ width: (gone / total) * 100 + '%' }} />
        </span>
      </div>

      <div className="tourScreen" key={address}>
        {screen.at === 'stop' && <Stop {...shared} slug={screen.stop} />}
        {screen.at === 'walk' && leg && <Walk {...shared} leg={leg} />}
        {screen.at === 'finish' && <Finish {...shared} />}
      </div>

      <div className="tourGo" role="group" aria-label="Move through the tour">
        {before && (
          <button type="button" className="tourBack" onClick={() => go(before.hash)} aria-label={'Back to ' + before.name}>
            <ArrowLeft size={22} aria-hidden="true" />
          </button>
        )}
        {screen.at === 'stop' && leg && (
          <button type="button" className="tourMain" onClick={() => onward(screen.stop, leg.to === 'start' ? '#walk-back' : '#walk-' + leg.to)}>
            <span>
              {leg.to === 'start' ? 'Walk back to the car' : `${rides ? 'Go' : 'Walk'} to ${nameOf(leg.to)}`}
              <small>
                {minutes(legMinutes(leg))}, {distance(leg.run.metres)}
              </small>
            </span>
            <ArrowRight size={22} aria-hidden="true" />
          </button>
        )}
        {screen.at === 'walk' && (
          <button type="button" className="tourMain" onClick={() => onward(null, screen.to === 'start' ? '#finish' : '#' + screen.to)}>
            <span>I’m here</span>
            <ArrowRight size={22} aria-hidden="true" />
          </button>
        )}
        {screen.at === 'finish' && (
          <button type="button" className="tourMain" onClick={() => go('')}>
            <span>Back to the overview</span>
            <ArrowRight size={22} aria-hidden="true" />
          </button>
        )}
      </div>

      {listing && (
        <Sheet onClose={() => setListing(false)}>
          <StopList route={route} seen={state.seen} here={spot ?? undefined} go={go} />
          <p className="sheetEnds">
            <button type="button" onClick={() => go('')}>
              The overview and the whole map
            </button>
            <Link href="/" prefetch={false}>
              Leave the tour
            </Link>
          </p>
        </Sheet>
      )}
    </div>
  )
}

function Sheet({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    if (el && !el.open) el.showModal()
    el?.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' })
  }, [])
  return (
    <dialog ref={ref} className="tourList" aria-labelledby="tour-list" onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <div>
        <header>
          <h2 id="tour-list">The stops</h2>
          <button type="button" onClick={() => ref.current?.close()} aria-label="Close the list of stops">
            <X size={22} aria-hidden="true" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
