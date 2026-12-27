'use client'
// The storm replay: Helene and Milton crossing Davis Islands hour by hour, in Eastern time.
// The picture is WebGL (storm-scene.ts) and is made only once the reader has scrolled to it. The
// clock, the telemetry, the chapters and the table of the same figures are plain HTML and work
// without it. Sound is off until asked for.
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from 'react'
import { Play, Pause, Volume2, VolumeX, Plus, Minus, ChevronDown } from 'lucide-react'
import { record, feet, percent, islandGauge, type Layer } from '@/content/storms'
import { theatre } from '@/content/storm-theatre'
import { LayerTag } from './common'
import {
  snapshot,
  chapters,
  views,
  pace,
  compass,
  sunAt,
  momentAt,
  hasAftermath,
  stormShare,
  edtClock,
  expectedAtSteadyRate,
  steadyRate,
  type StormKey,
  type Snapshot,
  type ViewId,
  type Chapter,
} from './storm-sim'
import type { Engine } from './storm-scene'
import { stormAudio, type StormAudio } from './storm-audio'
import { debugWanted, probe as makeProbe, overlay, type Probe } from './storm-debug'
import { overlay as perfOverlay, perfWanted, type Stage } from '@/atlas/perf'
import { cardName } from './storm-quality'
import './storm-theatre.css'

type Status = 'waiting' | 'loading' | 'ready' | 'lost' | 'still' | 'unsupported' | 'failed'
const names: Record<StormKey, string> = { helene: 'Helene', milton: 'Milton' }
const spans: Record<StormKey, string> = {
  helene: 'Sep 25 to 28, 2024',
  milton: 'Oct 8 to 11, 2024',
}
const speeds = [1, 2, 4]
/** The label ANIMATION_SPEC asks for wherever modelled water is shown. */
const modelLabel =
  'Modeled from tide gauge and 2025 lidar. Real water entered through low seawalls and drains and drained more slowly.'
/** The label for the lights: the only outage record is the county's. */
export const outageLabel = 'County outage curve (recorded); island blackout likely during flooding'

const weekday = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})
const monthDay = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})
const reported = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})
const reportTime = (iso: string) => reported.format(new Date(iso))
const permitCount = theatre.demolitions.lots.length

/**
 * The moment the replay shows, held outside React. The picture moves it many times a second; only
 * the small parts of the page that show it subscribe, so the rest of the replay is not drawn again.
 */
type Moment = {
  get: () => Snapshot
  set: (next: Snapshot) => void
  subscribe: (listener: () => void) => () => void
}
function momentStore(initial: Snapshot): Moment {
  let value = initial
  const listeners = new Set<() => void>()
  return {
    get: () => value,
    set(next) {
      value = next
      for (const listener of listeners) listener()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}
/** A string, number or flag read off the moment: the part re-renders only when it changes. */
function useMoment<V extends string | number | boolean | undefined>(
  moment: Moment,
  pick: (s: Snapshot) => V,
): V {
  const read = () => pick(moment.get())
  return useSyncExternalStore(moment.subscribe, read, read)
}
/** The whole moment, for the readings, which show most of it. */
const useSnapshot = (moment: Moment) =>
  useSyncExternalStore(moment.subscribe, moment.get, moment.get)

/** The words for a moment: its day, its clock, and the sentence a screen reader hears. */
let textsFor: Snapshot | undefined
let texts: ReturnType<typeof makeTexts>
/** Several parts read the same words off each moment: they are made once a moment. */
function textsOf(s: Snapshot) {
  if (s !== textsFor) {
    textsFor = s
    texts = makeTexts(s)
  }
  return texts
}
function makeTexts(s: Snapshot) {
  const after = s.after !== null
  const clockText = after ? monthDay.format(new Date(s.time)) : edtClock(s.time)
  const dayText = after ? 'Aftermath · permit issue dates' : weekday.format(new Date(s.time))
  const valueText = after
    ? `${clockText}: ${s.permits.issued} of ${permitCount} demolition permits issued`
    : `${dayText}, ${clockText} EDT. East Bay ${feet(s.level)} NAVD88, ${percent(s.share)} of the island reached.`
  return { after, clockText, dayText, valueText }
}
/** A chapter's caption speaks of its own moment, so it shows only near that moment. */
function nearChapter(list: Chapter[], position: number) {
  let near: Chapter | undefined
  for (const c of list) {
    if (
      c.id === 'aftermath'
        ? position >= c.position - 0.001
        : Math.abs(position - c.position) < 0.006
    )
      near = c
  }
  return near
}

/** The measurements' probe, while ?stormdebug=1 is in the address. */
let measuring: Probe | null = null
/** Marks a React render of the replay's parts, for the measurements. */
const rendering = () => measuring?.renderStart()

/** The scrubber's track: night and day along the storm's three days, then the aftermath. */
function trackOf(storm: StormKey) {
  const split = hasAftermath(storm) ? stormShare : 1
  const stops: string[] = []
  for (let i = 0; i <= 48; i++) {
    const p = (i / 48) * split
    const { elevation } = sunAt(momentAt(storm, p).time)
    const light = Math.round(Math.min(1, Math.max(0, (elevation + 6) / 14)) * 100)
    stops.push(`color-mix(in srgb, #e9dfc4 ${light}%, #14302f) ${(p * 100).toFixed(2)}%`)
  }
  if (split < 1) stops.push(`#c98e72 ${(split * 100).toFixed(2)}%`, '#e3bfa6 100%')
  return `linear-gradient(to right, ${stops.join(', ')})`
}

/** Reads the flood raster's cells, a byte each. */
function loadCells() {
  const { src, width, height } = record.flood.raster
  return new Promise<Uint8ClampedArray>((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      const scratch = document.createElement('canvas')
      scratch.width = width
      scratch.height = height
      const context = scratch.getContext('2d', { willReadFrequently: true })
      if (!context) return reject(new Error('No canvas'))
      context.drawImage(image, 0, 0)
      const rgba = context.getImageData(0, 0, width, height).data
      const cells = new Uint8ClampedArray(width * height)
      for (let i = 0; i < cells.length; i++) cells[i] = rgba[i * 4]
      resolve(cells)
    }
    image.onerror = () => reject(new Error('The flood raster did not load'))
    image.src = src
  })
}

/** With ?stormdebug=1: &stormaa=0|1 asks for antialiasing off or on, &stormlevel=N holds a level. */
function debugOptions() {
  const q = new URLSearchParams(window.location.search)
  const aa = q.get('stormaa'),
    level = q.get('stormlevel')
  return {
    ...(aa === '0' || aa === '1' ? { antialias: aa === '1' } : {}),
    ...(level !== null && /^\d$/.test(level) ? { level: Number(level) } : {}),
  }
}

export function StormTheatre() {
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const engine = useRef<Engine | null>(null)
  const audio = useRef<StormAudio | null>(null)
  // Measurements, only with ?stormdebug=1 in the address (storm-debug.ts).
  const debug = useRef<Probe | null>(null)
  rendering()
  useLayoutEffect(() => {
    measuring?.committed()
  })
  const [status, setStatus] = useState<Status>('waiting')
  // A new canvas for each try at the picture: a canvas whose context is gone cannot have another.
  const [attempt, setAttempt] = useState(0)
  /** The graphics card's name, read once when the page checks for WebGL. */
  const card = useRef('')
  const [storm, setStorm] = useState<StormKey>('helene')
  const [playing, setPlaying] = useState(false)
  const [sound, setSound] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [viewId, setViewId] = useState<ViewId>('overview')
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState(false)
  const [allowed, setAllowed] = useState(true)
  const [moment] = useState(() => momentStore(snapshot('helene', chapters.helene[0].position)))
  // The truth of the clock lives outside React: the picture reads it sixty times a second.
  const live = useRef({
    storm: 'helene' as StormKey,
    position: chapters.helene[0].position,
    playing: false,
    speed: 1,
    shown: 0,
  })

  const show = useCallback(
    (position: number, next: StormKey = live.current.storm) => {
      live.current.storm = next
      live.current.position = Math.min(1, Math.max(0, position))
      const s = snapshot(next, live.current.position)
      moment.set(s)
      audio.current?.update({ wind: s.wind, rain: s.rain, level: s.level, calm: s.after !== null })
      engine.current?.poke(3)
      return s
    },
    [moment],
  )
  // The root keeps the moment in its data attributes, for scripts and the browser tests.
  useEffect(
    () =>
      moment.subscribe(() => {
        const s = moment.get(),
          el = root.current
        if (!el) return
        el.dataset.position = s.position.toFixed(4)
        el.dataset.level = s.level.toFixed(2)
      }),
    [moment],
  )

  useEffect(() => {
    if (!debugWanted()) return
    const p = (debug.current = measuring = makeProbe())
    const w = window as unknown as Record<string, unknown>
    w.__stormStats = (reset = false) => {
      p.manual = true
      const s = {
        ...p.stats(),
        storm: live.current.storm,
        position: live.current.position,
        playing: live.current.playing,
        engine: engine.current?.stats() ?? null,
      }
      if (reset) p.reset()
      return s
    }
    // Keeps the picture moving at the moment shown, without moving the clock: a steady state to time.
    w.__stormDebug = {
      hold: (on: boolean) => engine.current?.run(on),
      level: (next: number | null) => engine.current?.level(next),
      feed: (ms: number | number[], count: number) => engine.current?.feed(ms, count),
      flashSoon: () => engine.current?.flashSoon(),
      hide: (part: string, out: boolean) => engine.current?.hide(part, out),
    }
    return () => {
      delete w.__stormStats
      delete w.__stormDebug
      debug.current = measuring = null
    }
  }, [])

  // The reader's own setting for less motion is honoured: no picture is started until they ask.
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    // The context made to ask is let go at once, so the replay only ever holds its own.
    card.current = cardName()
    if (!card.current) setStatus('unsupported')
    else if (reduce.matches) {
      setAllowed(false)
      setStatus('still')
    }
  }, [])

  // Seen: a fair part of the stage is on screen. The picture is made after a moment of that.
  useEffect(() => {
    const stage = root.current?.querySelector('.theatreView')
    if (!stage) return
    const watcher = new IntersectionObserver(
      ([entry]) => setSeen(entry.isIntersecting && entry.intersectionRatio >= 0.3),
      { threshold: [0, 0.3, 0.6] },
    )
    watcher.observe(stage)
    return () => watcher.disconnect()
  }, [])
  const begun = useRef(false)
  const mounted = useRef(true)
  const giveUp = useRef(0)
  const unhook = useRef<(() => void) | null>(null)
  const wanted = seen && allowed && status === 'waiting'
  useEffect(() => {
    if (!wanted || begun.current) return
    const dwell = window.setTimeout(() => {
      begun.current = true
      setStatus('loading')
      Promise.all([
        import('./storm-scene'),
        fetch('/atlas.json').then((r) => {
          if (!r.ok) throw new Error('The island map did not load')
          return r.json()
        }),
        import('@/content/island'),
        import('@/content/trees'),
        loadCells(),
      ])
        .then(([scene, atlas, isle, grown, cells]) => {
          if (!mounted.current || !canvas.current) return
          engine.current = scene.start(
            canvas.current,
            { atlas, island: isle.islandBuildings, trees: grown.islandTrees, cells, raster: record.flood.raster },
            {
              tick(seconds) {
                const now = live.current
                if (now.playing && seconds > 0) {
                  now.position = Math.min(
                    1,
                    now.position + seconds * pace(now.storm, now.position) * now.speed,
                  )
                  if (now.position >= 1) {
                    now.playing = false
                    setPlaying(false)
                  }
                }
                const s = snapshot(now.storm, now.position)
                const at = performance.now()
                if (at - now.shown > 110) {
                  now.shown = at
                  debug.current?.hud()
                  moment.set(s)
                  audio.current?.update({
                    wind: s.wind,
                    rain: s.rain,
                    level: s.level,
                    calm: s.after !== null,
                  })
                }
                return s
              },
              flash: (strength, delay) => audio.current?.thunder(strength, delay),
              // The browser may give a lost context back; if it has not within a few seconds,
              // the reader is offered another try on a fresh canvas.
              lost: () => {
                setStatus('lost')
                clearTimeout(giveUp.current)
                giveUp.current = window.setTimeout(
                  () => setStatus((now) => (now === 'lost' ? 'failed' : now)),
                  5000,
                )
              },
              restored: () => {
                clearTimeout(giveUp.current)
                setStatus('ready')
              },
              probe: debug.current ?? undefined,
            },
            { card: card.current || undefined, ...(debug.current ? debugOptions() : {}), perf: perfWanted() },
          )
          const counted = engine.current.perf
          const stage = canvas.current.parentElement
          if (counted && stage) {
            // ?perf=1: the panel of measurements, and its thirty second test of the replay held, then playing at 1x and 4x.
            let turned = 0
            const turn = (to: number) => {
              engine.current?.nudge(to - turned)
              turned = to
            }
            const sway = (t: number) => turn(0.5 * Math.sin(t * 0.9))
            const play = (speed: number) => () => {
              if (live.current.position >= 0.9) show(0)
              setSpeed(speed)
              setPlaying(true)
            }
            const stages: Stage[] = [
              { name: 'held', seconds: 4, moves: true, begin: () => setPlaying(false), step: sway },
              { name: 'play 1x', seconds: 13, moves: true, begin: play(1), step: sway },
              { name: 'play 4x', seconds: 13, moves: true, begin: play(4), step: sway, end: () => (setPlaying(false), setSpeed(1), turn(0)) },
            ]
            const away = perfOverlay(stage, counted, () => stages)
            const before = unhook.current
            unhook.current = () => (away(), before?.())
          }
          if (debug.current) {
            const host = canvas.current.parentElement
            if (host) {
              const figures = overlay(host, debug.current)
              const before = unhook.current
              unhook.current = () => (figures(), before?.())
            }
          }
          setStatus('ready')
        })
        .catch(() => {
          if (mounted.current) setStatus('failed')
        })
    }, 280)
    // A load already begun is left to finish: only the wait before it is called off.
    return () => clearTimeout(dwell)
  }, [wanted, attempt])
  /** Another try at the picture, on a new canvas. */
  function retry() {
    clearTimeout(giveUp.current)
    unhook.current?.()
    unhook.current = null
    engine.current?.destroy()
    engine.current = null
    begun.current = false
    setAttempt((n) => n + 1)
    setStatus('waiting')
  }
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      begun.current = false
      clearTimeout(giveUp.current)
      unhook.current?.()
      unhook.current = null
      engine.current?.destroy()
      engine.current = null
      // If this is a hiding rather than a leaving, the picture is made again, on a new canvas,
      // when it is shown and seen.
      setStatus((now) => (now === 'ready' || now === 'loading' || now === 'lost' ? 'waiting' : now))
      setAttempt((n) => n + 1)
      audio.current?.dispose()
      audio.current = null
    }
  }, [])

  // The weather moves, and sounds, only while the replay is playing, on screen, in a tab in front.
  const [front, setFront] = useState(true)
  useEffect(() => {
    const changed = () => setFront(!document.hidden)
    changed()
    document.addEventListener('visibilitychange', changed)
    return () => document.removeEventListener('visibilitychange', changed)
  }, [])
  const moving = playing && seen && front && status === 'ready'
  // The canvas is shown only once the picture is ready: draw it afresh as it appears.
  useEffect(() => {
    if (status === 'ready') engine.current?.poke(3)
  }, [status])
  useEffect(() => {
    live.current.playing = moving
    live.current.speed = speed
    engine.current?.run(moving)
    audio.current?.play(moving)
  }, [moving, speed])
  // A replay scrolled out of sight or left in a background tab is paused, not left running blind.
  useEffect(() => {
    if (playing && (!seen || !front)) setPlaying(false)
  }, [playing, seen, front])

  const list = chapters[storm]
  const track = useMemo(() => trackOf(storm), [storm])

  /** On a phone the chapters sit below the picture: choosing one brings the picture back into view. */
  function reveal() {
    const stage = root.current?.querySelector('.theatreView')
    if (!stage) return
    const box = stage.getBoundingClientRect()
    const shown = Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 0)
    if (shown < box.height * 0.6)
      stage.scrollIntoView({
        block: 'start',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      })
  }
  function toChapter(c: Chapter) {
    reveal()
    setPlaying(false)
    show(c.position)
    setViewId(c.view)
    engine.current?.view(c.view)
  }
  function toStorm(next: StormKey) {
    if (next === storm) return
    setPlaying(false)
    setStorm(next)
    const first = chapters[next][0]
    show(first.position, next)
    setViewId('overview')
    engine.current?.view('overview')
  }
  function toView(id: ViewId) {
    reveal()
    setViewId(id)
    engine.current?.view(id)
  }
  function togglePlay() {
    if (status !== 'ready') return
    if (!playing && live.current.position >= 0.9995) show(0)
    setPlaying(!playing)
  }
  function toggleSound() {
    audio.current ??= stormAudio()
    const on = audio.current.sound(!sound)
    const now = moment.get()
    audio.current.update({
      wind: now.wind,
      rain: now.rain,
      level: now.level,
      calm: now.after !== null,
    })
    audio.current.play(moving)
    setSound(on)
  }

  const view = views.find((v) => v.id === viewId)!
  const picture = status === 'ready'
  const scrub = useCallback(
    (position: number) => {
      setPlaying(false)
      show(position)
    },
    [show],
  )
  const first = moment.get()

  return (
    <div
      className="theatre"
      ref={root}
      data-state={status}
      data-storm={storm}
      data-playing={playing}
      data-sound={sound}
      data-position={first.position.toFixed(4)}
      data-level={first.level.toFixed(2)}
      data-view={viewId}
    >
      <div className="theatreStage">
        <div className="theatreView">
          <ReplayCanvas
            key={attempt}
            moment={moment}
            storm={storm}
            picture={picture}
            canvasRef={canvas}
          />
          {!picture && (
            <div className="theatreStill">
              <p className="stillTitle">
                {status === 'unsupported'
                  ? 'This browser has 3D graphics turned off.'
                  : status === 'failed'
                    ? 'The 3D replay could not be drawn here.'
                    : status === 'lost'
                      ? 'The graphics card dropped the 3D picture.'
                      : status === 'still'
                        ? 'The replay is still, as your device asks for less motion.'
                        : status === 'loading'
                          ? 'Building the island…'
                          : 'The replay starts when it comes into view.'}
              </p>
              <p>
                {status === 'still'
                  ? 'The clock, the gauge readings and the chapters beside this work without the moving picture.'
                  : status === 'lost'
                    ? 'Waiting for the browser to give it back. The clock, the readings and the chapters beside this still work.'
                    : status === 'unsupported' || status === 'failed'
                      ? 'The clock, the gauge readings and the chapters beside this hold the same record, and the flood map below draws the same model.'
                      : 'Helene and Milton, hour by hour in Eastern time.'}
              </p>
              {status === 'failed' && (
                <button className="stillStart" onClick={retry}>
                  Try the 3D replay again
                </button>
              )}
              {status === 'still' && (
                <button
                  className="stillStart"
                  onClick={() => {
                    setAllowed(true)
                    setStatus('waiting')
                  }}
                >
                  Show the 3D replay (it moves)
                </button>
              )}
            </div>
          )}
          <Chip moment={moment} />
          {picture && (
            <div className="theatreZoom" role="group" aria-label="Zoom">
              <button onClick={() => engine.current?.zoom(1 / 1.35)} aria-label="Closer">
                <Plus size={17} />
              </button>
              <button onClick={() => engine.current?.zoom(1.35)} aria-label="Farther">
                <Minus size={17} />
              </button>
            </div>
          )}
          <Caption moment={moment} list={list} />
        </div>

        <div className="theatreBar">
          <button
            className="theatrePlay"
            onClick={togglePlay}
            disabled={!picture}
            aria-pressed={playing}
            aria-label={playing ? 'Pause the replay' : 'Play the replay'}
          >
            {playing ? <Pause size={19} /> : <Play size={19} />}
            <span>{playing ? 'Pause' : 'Play'}</span>
          </button>
          <Scrubber
            moment={moment}
            storm={storm}
            list={list}
            track={track}
            onScrub={scrub}
            onChapter={toChapter}
          />
          <button
            className="theatreSpeed"
            onClick={() => setSpeed(speeds[(speeds.indexOf(speed) + 1) % speeds.length])}
            aria-label={`Speed ${speed} times. Change speed`}
            disabled={!picture}
          >
            {speed}×
          </button>
          <button
            className="theatreSound"
            onClick={toggleSound}
            aria-pressed={sound}
            disabled={!picture}
          >
            {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
            <span>{sound ? 'Sound on' : 'Sound off'}</span>
          </button>
        </div>
      </div>

      <aside className="theatrePanel" aria-label="Replay controls and readings">
        <div className="theatreSwitch" role="group" aria-label="Storm">
          {(['helene', 'milton'] as const).map((key) => (
            <button key={key} aria-pressed={storm === key} onClick={() => toStorm(key)}>
              {names[key]}
              <small>{spans[key]}</small>
            </button>
          ))}
        </div>

        <PanelClock moment={moment} />

        <Telemetry moment={moment} open={open} setOpen={setOpen} />

        <div className="theatreGroup">
          <h3>Chapters</h3>
          <ChapterList moment={moment} list={list} onChapter={toChapter} />
        </div>

        <div className="theatreGroup">
          <h3>Camera</h3>
          <div className="theatreViews" role="group" aria-label="Camera view">
            {views.map((v) => (
              <button
                key={v.id}
                aria-pressed={viewId === v.id}
                onClick={() => toView(v.id)}
                disabled={!picture}
              >
                {v.label}
              </button>
            ))}
          </div>
          <p className="viewNote">
            {view.note} <LayerTag layer={view.layer} />
          </p>
        </div>

        <details className="theatreKey">
          <summary>How each part of the picture is known</summary>
          <ul>
            <li>
              <LayerTag layer="measured" /> The bay’s height: NOAA’s East Bay gauge, hourly, with
              the 6-minute peak and low.
            </li>
            <li>
              <LayerTag layer="modeled" /> Water over the land. {modelLabel} The island is drawn
              level, and each 4 m cell’s water stands at its modeled depth, true to scale.
            </li>
            <li>
              <LayerTag layer="estimate" /> The storm’s place and wind radii. Cloud, rain, lightning
              and sound are drawn from them; they are not radar or recordings.
            </li>
            <li>
              <LayerTag layer="recorded" /> Lights. {outageLabel}. Lamps go out with the county’s
              share and where the model has water.
            </li>
            <li>
              <LayerTag layer="recorded" /> The airfield under up to 4 ft; the hospital’s barrier
              holding; demolition permits by issue date.
            </li>
            <li>
              <span className="layerTag drawn">Illustrative</span> The bay bottom, the barrier’s
              line, and the buildings themselves: today’s outlines at January 2025 lidar heights,
              not a survey of September 2024.
            </li>
          </ul>
        </details>
      </aside>

      <ReplayTable />
      <Committed moment={moment} />
    </div>
  )
}

/** The picture's canvas. Its label carries the moment, for a screen reader. */
function ReplayCanvas({
  moment,
  storm,
  picture,
  canvasRef,
}: {
  moment: Moment
  storm: StormKey
  picture: boolean
  canvasRef: RefObject<HTMLCanvasElement | null>
}) {
  rendering()
  const valueText = useMoment(moment, (s) => textsOf(s).valueText)
  return (
    <canvas
      ref={canvasRef}
      tabIndex={picture ? 0 : -1}
      role="img"
      aria-label={`Davis Islands in three dimensions during Hurricane ${names[storm]}. ${valueText} Drag to turn the view; arrow keys turn and tilt it, plus and minus move closer and farther.`}
      hidden={!picture}
    />
  )
}

/** The clock over the picture. */
function Chip({ moment }: { moment: Moment }) {
  rendering()
  const dayText = useMoment(moment, (s) => textsOf(s).dayText)
  const clockText = useMoment(moment, (s) => textsOf(s).clockText)
  const after = useMoment(moment, (s) => s.after !== null)
  return (
    <div className="theatreChip" aria-hidden>
      <span>{dayText}</span>
      <strong>
        {clockText}
        {!after && <small> EDT</small>}
      </strong>
    </div>
  )
}

function Caption({ moment, list }: { moment: Moment; list: Chapter[] }) {
  rendering()
  const id = useMoment(moment, (s) => nearChapter(list, s.position)?.id)
  const current = list.find((c) => c.id === id)
  if (!current) return null
  return (
    <p className="theatreCaption">
      <strong>
        {current.label}
        {current.detail ? ` (${current.detail})` : ''}
      </strong>
      {current.caption}
    </p>
  )
}

function Scrubber({
  moment,
  storm,
  list,
  track,
  onScrub,
  onChapter,
}: {
  moment: Moment
  storm: StormKey
  list: Chapter[]
  track: string
  onScrub: (position: number) => void
  onChapter: (c: Chapter) => void
}) {
  rendering()
  const value = useMoment(moment, (s) => Math.round(s.position * 1000))
  const valueText = useMoment(moment, (s) => textsOf(s).valueText)
  const current = useMoment(moment, (s) => nearChapter(list, s.position)?.id)
  return (
    <div className="theatreScrub">
      <div className="scrubTrack" style={{ background: track }} aria-hidden />
      <input
        type="range"
        min={0}
        max={1000}
        step={1}
        value={value}
        aria-label={`Time in the replay of Hurricane ${names[storm]}`}
        aria-valuetext={valueText}
        onChange={(e) => onScrub(+e.target.value / 1000)}
      />
      <div className="scrubBeats">
        {list.map((c) => (
          <button
            key={c.id}
            style={{ left: c.position * 100 + '%' }}
            onClick={() => onChapter(c)}
            aria-label={`Go to ${c.label}${c.detail ? ` (${c.detail})` : ''}`}
            aria-current={current === c.id ? 'step' : undefined}
            title={c.label}
          />
        ))}
      </div>
    </div>
  )
}

function PanelClock({ moment }: { moment: Moment }) {
  rendering()
  const dayText = useMoment(moment, (s) => textsOf(s).dayText)
  const clockText = useMoment(moment, (s) => textsOf(s).clockText)
  const after = useMoment(moment, (s) => s.after !== null)
  return (
    <div className="theatreClock">
      <span className="clockDay">{dayText}</span>
      <strong className="clockTime">
        {clockText}
        {!after && <small>EDT</small>}
      </strong>
    </div>
  )
}

/** The readings, each with its tag: measured, modeled, recorded or best-track estimate. */
function Telemetry({
  moment,
  open,
  setOpen,
}: {
  moment: Moment
  open: boolean
  setOpen: (open: boolean) => void
}) {
  rendering()
  const hud = useSnapshot(moment)
  const after = hud.after !== null
  const aboveTide = hud.level - islandGauge.offset
  return (
    <>
      <button className="telemetryToggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>
          {after
            ? `${hud.permits.issued} of ${theatre.demolitions.lots.length} permits issued`
            : `Bay ${feet(hud.level)} · ${hud.outage.last ? hud.outage.last.pct + '% out' : 'no outage report'}`}
        </span>
        <ChevronDown size={18} />
      </button>
      <dl className="telemetry" data-open={open}>
        {after ? (
          <>
            <Reading
              label="Demolition permits issued"
              value={`${hud.permits.issued} of ${theatre.demolitions.lots.length}`}
              layer="recorded"
            >
              Lots with a full-demolition permit since Helene, by the day the permit was issued.
              That is not the day a house came down.
            </Reading>
            <Reading
              label="New-house permits on those lots"
              value={String(hud.permits.rebuilt)}
              layer="recorded"
            >
              A teal ring marks a lot once a new-construction permit follows its demolition permit.
            </Reading>
            <Reading
              label="Expected by now without the storm"
              value={`about ${Math.round(hud.permits.expected)}`}
              tag="Estimate"
            >
              At the island’s 2015 to 2023 pace of {steadyRate.toFixed(1)} lots a year: about{' '}
              {expectedAtSteadyRate} of the {theatre.demolitions.lots.length} by December 2026.
            </Reading>
          </>
        ) : (
          <>
            <Reading label="Bay at the East Bay gauge" value={feet(hud.level)} layer="measured">
              NAVD88 · {feet(Math.abs(aboveTide), 1)} {aboveTide >= 0 ? 'above' : 'below'} high tide
              (MHHW) · gauge {islandGauge.km} km from the island
            </Reading>
            <Reading label="Island land the bay reaches" value={percent(hud.share)} layer="modeled">
              {hud.parcels > 0
                ? `${hud.parcels.toLocaleString('en-US')} of ${theatre.parcels.count.toLocaleString('en-US')} parcels, a median of ${hud.depth.toFixed(1)} ft over each lot’s middle ground`
                : 'No parcel’s ground is under the gauge level'}
            </Reading>
            <Reading
              label="Storm centre"
              value={`${Math.round(hud.centre.nm)} nm ${compass(hud.centre.bearing)}`}
              layer="estimate"
            >
              NHC best track, between its fixes · strongest wind {Math.round(hud.centre.wind)} kt
            </Reading>
            <Reading
              label="Wind field over the island"
              value={hud.band ? `inside the ${hud.band} kt radius` : 'outside the 34 kt radius'}
              layer="modeled"
            >
              Read from the best track’s 34, 50 and 64 kt radii. Not an island anemometer.
            </Reading>
            <Reading
              label="Power out, Hillsborough County"
              value={hud.outage.last ? `${hud.outage.last.pct.toFixed(1)}%` : 'no report yet'}
              layer="recorded"
            >
              {hud.outage.last
                ? `Tampa Electric report of ${reportTime(hud.outage.last.time)}`
                : 'The first county report of this storm comes later'}
              {hud.outage.next && hud.outage.gap > 4
                ? `; none until ${reportTime(hud.outage.next.time)}`
                : ''}
              <em className="outageLabel">{outageLabel}</em>
            </Reading>
          </>
        )}
      </dl>
    </>
  )
}

function ChapterList({
  moment,
  list,
  onChapter,
}: {
  moment: Moment
  list: Chapter[]
  onChapter: (c: Chapter) => void
}) {
  rendering()
  const current = useMoment(moment, (s) => nearChapter(list, s.position)?.id)
  return (
    <ol className="theatreChapters">
      {list.map((c) => (
        <li key={c.id}>
          <button onClick={() => onChapter(c)} aria-current={current === c.id ? 'step' : undefined}>
            <span>
              {c.label}
              {c.detail ? <b> ({c.detail})</b> : null}
            </span>
            <small>{c.when}</small>
          </button>
        </li>
      ))}
    </ol>
  )
}

/** Every chapter's figures as a table. The same for every moment, so it is drawn once. */
const ReplayTable = memo(function ReplayTable() {
  return (
    <details className="tableView theatreText">
      <summary>Read the replay as text</summary>
      <div className="tableScroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Storm</th>
              <th scope="col">Chapter</th>
              <th scope="col">When</th>
              <th scope="col">East Bay (ft NAVD88)</th>
              <th scope="col">Land reached (model)</th>
              <th scope="col">County power out</th>
              <th scope="col">What the record says</th>
            </tr>
          </thead>
          <tbody>
            {(['helene', 'milton'] as const).flatMap((key) =>
              chapters[key].map((c) => {
                const s = snapshot(key, c.position)
                const later = s.after !== null
                return (
                  <tr key={key + c.id}>
                    <td>{names[key]}</td>
                    <th scope="row">
                      {c.label}
                      {c.detail ? ` (${c.detail})` : ''}
                    </th>
                    <td>{c.when}</td>
                    <td>{later ? '' : feet(s.level).replace(' ft', '')}</td>
                    <td>{later ? '' : percent(s.share)}</td>
                    <td>
                      {later
                        ? ''
                        : s.outage.last
                          ? s.outage.last.pct.toFixed(1) + '%'
                          : 'no report yet'}
                    </td>
                    <td>{c.caption}</td>
                  </tr>
                )
              }),
            )}
          </tbody>
        </table>
      </div>
    </details>
  )
})

/** For the measurements: marks the end of a batch of renders of the replay's parts. */
function Committed({ moment }: { moment: Moment }) {
  useSnapshot(moment)
  useLayoutEffect(() => {
    measuring?.committed()
  })
  return null
}

function Reading({
  label,
  value,
  layer,
  tag,
  children,
}: {
  label: string
  value: string
  layer?: Layer
  tag?: string
  children: React.ReactNode
}) {
  return (
    <div className="reading">
      <dt>
        {label}{' '}
        {layer ? <LayerTag layer={layer} /> : <span className="layerTag estimate">{tag}</span>}
      </dt>
      <dd>
        <strong>{value}</strong>
        <span>{children}</span>
      </dd>
    </div>
  )
}
