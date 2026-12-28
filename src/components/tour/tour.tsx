'use client'
// The self-guided tour. Before any script runs the page is the whole tour in order: the overview,
// every stop and every walk between them. Once this has started it shows one screen at a time, each
// with its own address, so Back moves one screen and a reload comes back to the same one. Moving on
// needs no network: the words and the maps come with the page.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { ArrowLeft, ArrowRight, ChevronDown, Pause, Play, X } from 'lucide-react'
import Link from 'next/link'
import { distance, legFrom, legMinutes, legTo, minutes, routeOf, shotsOf, slugs, stopOf, type Mode, type StopSlug } from '@/content/tour'
import { addressOf, modeFor, onRoute, screenAt, spotOf, type Screen } from '@/content/tour/screens'
import { fetchAhead, readyViewer } from './photos'
import { nameOf } from './scenes'
import { Finish, legClip, Overview, Stop, stopClip, StopList, Walk, type Shared } from './screens'
import { clipTime, useVoice } from './voice'
import { useWhere } from './where'

/** `last` is the screen to come back to. `turned` is where a walker was when a link to a cart stop changed the route. */
type Kept = { mode: Mode; skip: boolean; seen: StopSlug[]; last: string | null; turned: string | null }
const KEY = 'davis-islands-tour',
  PLACE = 'davis-islands-tour-place',
  NAME = 'Walking tour · The Davis Islands Project',
  fresh: Kept = { mode: 'walk', skip: false, seen: [], last: null, turned: null }

function kept(): Kept {
  try {
    const was = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Kept> | null
    if (!was) return fresh
    return {
      mode: was.mode === 'cart' ? 'cart' : 'walk',
      skip: was.skip === true,
      seen: Array.isArray(was.seen) ? was.seen.filter((s) => slugs.includes(s)) : [],
      last: typeof was.last === 'string' ? was.last : null,
      turned: typeof was.turned === 'string' ? was.turned : null,
    }
  } catch {
    return fresh
  }
}

const never = () => () => {}

/** The part of the whole page that is at the top of the window. */
const under = () => [...document.querySelectorAll('.tourApp.whole > #overview, .tourApp.whole section[id]')].filter((e) => e.getBoundingClientRect().top < 120).at(-1)?.id

/** The heading a reader has reached on the whole page, for a phone on which the script comes late. */
function reached(part: Element) {
  if (-part.getBoundingClientRect().top < 160) return null
  const passed = [...part.querySelectorAll('h1, h2, h3')].filter((h) => h.getBoundingClientRect().top < innerHeight / 2).at(-1)
  return passed ? { text: passed.textContent, top: passed.getBoundingClientRect().top } : null
}

export function Tour() {
  const [screen, setScreen] = useState<Screen | null>(null),
    [state, setState] = useState<Kept>(fresh),
    [listing, setListing] = useState(false)
  const voice = useVoice(),
    where = useWhere()
  // Whether the page itself came from the server, and not from a link on another page of the site, which leaves that page's scroll position behind.
  const loaded = useSyncExternalStore(never, () => false, () => true)
  const route = routeOf(state.mode, state.skip)
  const { hush } = voice,
    { stop: quitLooking } = where

  // Where each screen was left, so that Back and Forward return to the same line and not to the top.
  const left = useRef(new Map<string, number>()),
    here = useRef<string | null>(null),
    arrive = useRef<{ y: number; focus: boolean; at?: ReturnType<typeof reached> } | null>(null)

  const show = useCallback(
    (next: Screen, y: number, focus = true, at: ReturnType<typeof reached> = null) => {
      hush()
      setListing(false)
      // Two screens have no map to show the reader on, so the phone stops looking.
      if (!spotOf(next)) quitLooking()
      arrive.current = { y, focus, at }
      here.current = addressOf(next)
      setState((s) => {
        const mode = modeFor(next, s.mode)
        return {
          ...s,
          mode,
          skip: spotOf(next) === 'tampa-general' ? false : s.skip,
          last: next.at === 'overview' ? s.last : next.at === 'finish' ? null : addressOf(next),
          turned: mode === s.mode ? s.turned : (s.last ?? ''),
        }
      })
      setScreen(next)
    },
    [hush, quitLooking],
  )

  // The first screen, and Back, Forward and plain links after it.
  useLayoutEffect(() => {
    // Until now the page was the whole tour, and somebody on a slow connection may have begun to read it, or tapped a
    // link in it whose address was lost as the page came to life. Where they are says which screen comes first.
    const by = loaded && scrollY > 0 ? under() : undefined
    const was = kept(),
      first = screenAt(by && by !== 'overview' ? '#' + by : location.hash),
      page = () => location.pathname + location.search
    // The line a reload or Back returns to: written as the page goes, or kept with the page's place in the history. It is the line of the screen in the address.
    let y = addressOf(first) === addressOf(screenAt(location.hash)) ? ((history.state as { tourLine?: number } | null)?.tourLine ?? 0) : 0
    try {
      const at = JSON.parse(sessionStorage.getItem(PLACE) ?? 'null') as { address: string; y: number } | null
      if (at?.address === addressOf(first)) y = at.y
    } catch {}
    setState(was)
    const part = document.getElementById(addressOf(first).slice(1) || 'overview')
    show(first, y, first.at !== 'overview', y || !part || !loaded ? null : reached(part))
    const manner = history.scrollRestoration
    history.scrollRestoration = 'manual'
    // An old or a mistyped address is set right without adding to the history.
    if (location.hash !== addressOf(first)) history.replaceState(null, '', page() + addressOf(first))
    const moved = () => {
      const next = screenAt(location.hash)
      // A link to a part of the page, like "Skip to content", is not a screen of the tour.
      if (location.hash.length > 1 && !addressOf(next)) return history.replaceState(null, '', page() + here.current)
      if (addressOf(next) === here.current) return
      left.current.set(here.current!, scrollY)
      // Back from a stop of the cart loop to where a walker was gives the walk back.
      setState((s) => (s.turned !== null && (s.turned === addressOf(next) || next.at === 'overview') ? { ...s, mode: 'walk', turned: null, last: s.turned || null } : s))
      show(next, left.current.get(addressOf(next)) ?? 0)
    }
    const leave = () => {
      try {
        sessionStorage.setItem(PLACE, JSON.stringify({ address: location.hash, y: scrollY }))
      } catch {}
    }
    // A link to another page of the site does not unload this one, so the line is kept with this place in the history.
    const away = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null
      if (a && a.origin === location.origin && a.pathname !== location.pathname) history.replaceState({ ...history.state, tourLine: scrollY }, '')
    }
    document.addEventListener('click', away, true)
    addEventListener('popstate', moved)
    addEventListener('hashchange', moved)
    addEventListener('pagehide', leave)
    return () => {
      history.scrollRestoration = manner
      document.removeEventListener('click', away, true)
      removeEventListener('popstate', moved)
      removeEventListener('hashchange', moved)
      removeEventListener('pagehide', leave)
    }
  }, [show])

  useEffect(() => {
    if (!screen) return
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
      // Used once. Left here, it would open a later visit part of the way down.
      sessionStorage.removeItem(PLACE)
    } catch {}
  }, [screen, state])

  const address = screen && addressOf(screen)
  useLayoutEffect(() => {
    // Until there is a screen, the place to go to waits: the browser has already jumped to the address's part of the whole page.
    if (address === null) return
    const at = arrive.current
    arrive.current = null
    if (!at) return
    const same = at.at && [...document.querySelectorAll('.tourApp :is(h1, h2, h3)')].find((h) => h.textContent === at.at!.text)
    window.scrollTo({ top: same ? scrollY + same.getBoundingClientRect().top - at.at!.top : at.y, behavior: 'instant' })
    if (at.focus) document.querySelector<HTMLElement>('.tourApp [data-title]')?.focus({ preventScroll: true })
  }, [address])

  // The main button comes to life a moment after its screen, so that a double tap does not skip the directions.
  const [settled, setSettled] = useState<string | null>(null)
  useEffect(() => {
    const wait = window.setTimeout(() => setSettled(address), 350)
    return () => window.clearTimeout(wait)
  }, [address])

  // When the voice fails, the message stays long enough to read and then leaves the page free.
  const [told, setTold] = useState(false)
  useEffect(() => {
    setTold(false)
    if (!voice.trouble) return
    const wait = window.setTimeout(() => setTold(true), 8000)
    return () => window.clearTimeout(wait)
  }, [voice.trouble, voice.id])

  // The tab's name. The page's own arrives a little after the first screen and would replace it.
  useLayoutEffect(() => {
    if (!screen) return
    const name = screen.at === 'stop' ? stopOf(screen.stop).title : screen.at === 'walk' ? `The way to ${nameOf(screen.to)}` : screen.at === 'finish' ? 'The end of the tour' : '',
      full = name ? `${name} · ${NAME}` : NAME
    const say = () => {
      if (document.title !== full) document.title = full
    }
    say()
    const watch = new MutationObserver(say)
    watch.observe(document.head, { childList: true, subtree: true, characterData: true })
    return () => watch.disconnect()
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
      // Closed as its own button closes it, so that the focus goes back to where it was.
      if (hash === location.hash) return document.querySelector<HTMLDialogElement>('dialog.tourList')?.close()
      left.current.set(location.hash, scrollY)
      left.current.delete(hash)
      // Going on from an overview that shows the cart loop takes the loop, and Back then keeps it.
      if (here.current === '') setState((s) => (s.turned === null ? s : { ...s, turned: null }))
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
    const spot = spotOf(was)!
    if (!onRoute(route, was)) return null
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
      // The same pause as below, but not on the first screen of a visit, which nobody has double tapped to reach.
      early={settled !== null && settled !== address}
      again={() => {
        setState((s) => ({ ...fresh, mode: s.mode }))
        document.querySelector<HTMLElement>('.coverGo .tourMain')?.focus({ preventScroll: true })
      }}
      begin={() => {
        // Setting out a second time, after the whole of it, starts with a clean list.
        if (route.stops.every((s) => state.seen.includes(s))) setState((s) => ({ ...s, seen: [] }))
        to('#walk-' + route.stops[0])
      }}
      setMode={(mode) => setState((s) => ({ ...s, mode, turned: null }))}
    />
  )

  if (!screen)
    return (
      <div className="tourApp whole">
        <div id="overview">{overview}</div>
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
  const clip = screen.at === 'stop' ? stopClip(screen.stop) : screen.at === 'walk' && leg ? legClip(leg, route.mode) : null
  const playing = clip && voice.id === clip.id && voice.playing
  const rides = leg?.run.steps.some((s) => !s.foot),
    early = settled !== address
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
        {clip && voice.id === clip.id && voice.trouble && !told && (
          <p className="barTrouble" role="alert">
            The voice could not start on this phone. Everything it says is also written on this page.
          </p>
        )}
      </div>

      {state.turned !== null && spot && stopOf(spot).route === 'cart' && (
        <p className="turned">
          Only the loop by cart or car comes here, so the tour has changed to it.{' '}
          <button
            type="button"
            onClick={() => {
              const back = state.turned!
              setState((s) => ({ ...s, mode: 'walk', turned: null, last: back || null }))
              to(back)
            }}
          >
            Go back to the walk
          </button>
        </p>
      )}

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
          <button type="button" className="tourMain" disabled={early} onClick={() => onward(screen.stop, leg.to === 'start' ? '#walk-back' : '#walk-' + leg.to)}>
            <span>
              {leg.to === 'start' ? (rides ? 'Go back to the parking lot' : 'Walk back to the car') : `${rides ? 'Go' : 'Walk'} to ${nameOf(leg.to)}`}
              <small>
                {minutes(legMinutes(leg))}, {distance(leg.run.metres)}
              </small>
            </span>
            <ArrowRight size={22} aria-hidden="true" />
          </button>
        )}
        {screen.at === 'walk' && (
          <button type="button" className="tourMain" disabled={early} onClick={() => onward(null, screen.to === 'start' ? '#finish' : '#' + screen.to)}>
            <span>I’m here</span>
            <ArrowRight size={22} aria-hidden="true" />
          </button>
        )}
        {screen.at === 'finish' && (
          <button type="button" className="tourMain" disabled={early} onClick={() => go('')}>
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
