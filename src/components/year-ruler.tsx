'use client'
import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type Ref, type RefObject } from 'react'
import { flingTime, followTime, give, markName, pullOf, restOf, roomFor, scaleYears, slop, speedOf, toward, wheelYears, type Sample } from './ruler-motion'

export type RulerMark = {
  year: number
  /** What is on record in the year: one dot each, coloured by its class. */
  kinds: string[]
  /** Written over the dot. */
  text?: string
  /**
   * What the mark stands for, in full: the year. Where the mark is a button this names it, after what is written
   * over the dot if that is short for it (markName in ruler-motion.ts).
   */
  name?: string
  title?: string
}
/** For what stands beside the ruler and changes the year itself: a step button, a key, a period. */
export type RulerHandle = {
  /** Stops a throw where it is, so that the year chosen next is the last word. */
  stop: () => void
}
type RulerProps = {
  ref?: Ref<RulerHandle>
  id: string
  first: number
  last: number
  year: number
  marks: RulerMark[]
  /** The year as it stands over the marker. */
  text: string
  /** The year as the slider says it. */
  valueText: string
  onYear: (year: number) => void
  /** With this, each mark is a button that opens its year. */
  onMark?: (year: number) => void
  marksLabel?: string
}

const span = (n: number, room?: number) => ({ '--n': n, '--room': room }) as CSSProperties
const placed = (years: number) => `translateX(calc(${years} * var(--year)))`

/**
 * The timeline: a ruler of years, longer than the screen, that slides under a marker that stays
 * where it is. The year under the marker is the year shown.
 *
 * It is dragged by mouse, pen or finger and carries on when it is thrown, it follows a trackpad or a
 * wheel, and a tap on it brings that year to the marker. It always comes to rest on a whole year. What
 * the keyboard and a screen reader use is the range input that lies over it, unseen: arrows for a
 * year, Home and End for the ends. A device that asks for less motion gets the year with no glide.
 */
export function YearRuler(props: RulerProps) {
  const { ref, id, first, last, year, marks, text, valueText, onYear, onMark, marksLabel } = props
  const view = useRef<HTMLDivElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  // Where the strip is first drawn. After that `slide` moves it, and React must not move it back.
  const [start] = useState(year)
  const latest = useRef(props)
  latest.current = props
  const sliding = useRef<ReturnType<typeof slide> | undefined>(undefined)
  useEffect(() => {
    const it = slide(view.current!, strip.current!, input.current!, latest, first, last)
    sliding.current = it
    return it.end
  }, [first, last])
  useEffect(() => sliding.current?.follow(year), [year])
  useImperativeHandle(ref, () => ({ stop: () => sliding.current?.stop() }), [])
  const room = roomFor(marks.map((mark) => mark.year))
  const dots = (mark: RulerMark) => (
    <span className="rulerDots">
      {mark.kinds.map((kind) => (
        <i key={kind} className={kind} />
      ))}
    </span>
  )
  return (
    <div className="ruler">
      <input
        ref={input}
        id={id}
        type="range"
        aria-label="Year"
        aria-valuetext={valueText}
        min={first}
        max={last}
        step={1}
        value={year}
        onChange={(e) => {
          sliding.current?.stop()
          onYear(Number(e.target.value))
        }}
      />
      <div className="rulerView" ref={view}>
        <div className="rulerStrip" ref={strip} style={{ ...span(last - first), transform: placed(first - start) }}>
          <div className="rulerScale" aria-hidden="true">
            {scaleYears(first, last).map((y) => (
              <span key={y} className={y % 10 ? undefined : 'decade'} style={span(y - first)}>
                {y}
              </span>
            ))}
          </div>
          <div className="rulerMarks" role={onMark && 'group'} aria-label={onMark && marksLabel} aria-hidden={onMark ? undefined : true}>
            {marks.map((mark, i) =>
              onMark ? (
                // Not a stop of the Tab key, which could land on one far out of sight: Page Up and Page Down go through them.
                <button
                  key={mark.year}
                  type="button"
                  tabIndex={-1}
                  style={span(mark.year - first, room[i])}
                  // What is written on the mark is in its name: one that shows "82" and is called "1982" cannot be reached by saying "82".
                  aria-label={markName(mark.text, mark.name)}
                  aria-pressed={mark.year === year}
                  title={mark.title}
                  onClick={(e) => {
                    sliding.current?.stop()
                    onMark(mark.year)
                    // The mark is about to slide away, out of sight it may be. The keys go on from the ruler.
                    if (e.detail > 0) input.current?.focus({ preventScroll: true })
                  }}
                >
                  <b>{mark.text}</b>
                  {dots(mark)}
                </button>
              ) : (
                <span key={mark.year} style={span(mark.year - first, room[i])} title={mark.title}>
                  {dots(mark)}
                </span>
              ),
            )}
          </div>
        </div>
      </div>
      <span className="rulerMarker" aria-hidden="true" />
      {/* Not read out as it runs: the slider says its own value, and the dock says the year it settles on. */}
      <output className="dockYear" htmlFor={id} aria-live="off">
        {text}
      </output>
    </div>
  )
}

/**
 * Moves the strip under the marker. It holds the one number the ruler has, `at`, the year with its
 * fraction that lies under the marker, and tells the page each whole year as it passes. The page's
 * own year is the one that counts: at rest the ruler always stands on it.
 */
function slide(
  view: HTMLElement,
  strip: HTMLElement,
  input: HTMLElement,
  props: RefObject<RulerProps>,
  first: number,
  last: number,
) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)')
  const within = (n: number) => Math.min(last, Math.max(first, n))
  let at = props.current.year,
    target = at,
    time = followTime
  // A glide the reader set going tells the years it passes; one that follows the page has nothing to tell.
  let own = false
  let told = at
  // Years told to the page that it has not yet shown: when one comes back it is no news.
  let coming: number[] = []
  let frame = 0,
    then = 0
  let perYear = 1
  let finger: number | undefined,
    pressed: Element | null = null,
    held = false,
    caught = false,
    hush = false
  let grip = { x: 0, at }
  let samples: Sample[] = []
  let turning: ReturnType<typeof setTimeout> | undefined
  let agreeing: ReturnType<typeof setTimeout> | undefined

  const measure = () => (perYear = strip.offsetWidth / (last - first) || 1)
  const place = () => (strip.style.transform = placed(first - at))
  function tell() {
    const y = Math.round(within(at))
    if (y === told) return
    told = y
    coming.push(y)
    props.current.onYear(y)
  }
  function halt() {
    cancelAnimationFrame(frame)
    frame = 0
    clearTimeout(agreeing)
    clearTimeout(turning)
    turning = undefined
  }
  /** At rest: a moment later, once the page has drawn what it was told, make sure the two agree. */
  function rest() {
    clearTimeout(agreeing)
    agreeing = setTimeout(() => {
      coming = []
      if (!held && !frame && !turning && at !== props.current.year) glide((told = props.current.year), followTime, false)
    }, 400)
  }
  function step(now: number) {
    frame = 0
    at = toward(at, target, now - then, time)
    then = Math.max(then, now)
    if (Math.abs(target - at) * perYear < 0.5) at = target
    place()
    if (own) tell()
    if (at === target) rest()
    else if (!frame) frame = requestAnimationFrame(step)
  }
  function glide(to: number, over: number, mine: boolean) {
    clearTimeout(agreeing)
    target = to
    time = over
    own = mine
    if (still.matches) {
      cancelAnimationFrame(frame)
      frame = 0
      at = to
      place()
      if (own) tell()
      return rest()
    }
    if (frame) return
    then = performance.now()
    frame = requestAnimationFrame(step)
  }

  function down(e: PointerEvent) {
    if (e.button !== 0 || finger !== undefined) return
    measure()
    hush = false
    // A finger put down on a ruler still running from a throw stops it, and is not a tap on a year.
    caught = own && frame !== 0 && Math.abs(target - at) > 0.5
    if (caught) halt()
    finger = e.pointerId
    pressed = e.target instanceof Element ? e.target.closest('button') : null
    grip = { x: e.clientX, at }
    samples = [{ at: e.timeStamp, x: e.clientX }]
  }
  function move(e: PointerEvent) {
    if (e.pointerId !== finger) return
    // Let go where no word of it came: outside the window, or under a menu.
    if (!e.buttons) return up(e)
    if (!held) {
      if (Math.abs(e.clientX - grip.x) < slop) return
      held = true
      halt()
      view.setPointerCapture(finger)
      view.dataset.held = ''
      // Less the few pixels that made this a drag, so that the ruler does not jump by them.
      grip = { x: grip.x + Math.sign(e.clientX - grip.x) * slop, at: pullOf(at, first, last) }
    }
    // While the map is busy drawing, the browser folds several moves into one. The speed is in all of them.
    const moves = e.getCoalescedEvents?.() ?? []
    for (const m of moves.length ? moves : [e]) samples.push({ at: m.timeStamp, x: m.clientX })
    while (samples.length > 2 && e.timeStamp - samples[0].at > 200) samples.shift()
    at = give(grip.at - (e.clientX - grip.x) / perYear, first, last)
    place()
    tell()
  }
  function up(e: PointerEvent) {
    if (e.pointerId !== finger) return
    finger = undefined
    const lifted = e.type === 'pointerup'
    if (held) {
      held = false
      hush = true
      delete view.dataset.held
      const speed = lifted ? speedOf(samples, e.timeStamp) : 0
      glide(restOf(at, -speed / perYear, first, last), Math.abs(speed) > 0.05 ? flingTime : followTime, true)
    } else if (caught) {
      hush = true
      glide(Math.round(within(at)), followTime, true)
    } else if (lifted && e.target instanceof Element && view.contains(e.target)) {
      // A press that began and ended on one mark is that mark's click.
      if (pressed?.contains(e.target)) return
      const box = view.getBoundingClientRect()
      const y = Math.round(at + (e.clientX - box.left - box.width / 2) / perYear)
      if (y >= first && y <= last) props.current.onYear(y)
    } else return
    // The arrow keys go on from here, as they do after a click on any slider.
    if (lifted) input.focus({ preventScroll: true })
  }
  /** After a plain release this finds nothing held. Without one it is all the word there is. */
  function lost(e: PointerEvent) {
    // A finger is first held by what it came down on. That lets go when the ruler takes it over.
    if (e.target === view) up(e)
  }
  /** The click that ends a drag is not a click on the year it ended over. */
  function click(e: MouseEvent) {
    if (hush && e.detail > 0) {
      e.preventDefault()
      e.stopPropagation()
    }
    hush = false
  }
  function wheel(e: WheelEvent) {
    // With Ctrl held it is the browser's zoom.
    if (e.ctrlKey) return
    e.preventDefault()
    if (finger !== undefined) return
    measure()
    const to = within((turning ? target : at) + wheelYears(e, perYear))
    clearTimeout(turning)
    turning = setTimeout(() => {
      turning = undefined
      glide(Math.round(target), followTime, true)
    }, 140)
    glide(to, 45, true)
  }

  /** Another control has the year now: whatever was running ends here, and what it told is forgotten. */
  function stop() {
    halt()
    coming = []
    told = props.current.year
    if (!held) rest()
  }

  view.addEventListener('pointerdown', down)
  view.addEventListener('pointermove', move)
  view.addEventListener('lostpointercapture', lost)
  view.addEventListener('click', click, true)
  view.addEventListener('wheel', wheel, { passive: false })
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)
  // Back and Forward bring a year of their own. Heard before the page hears them, whichever was there first:
  // after it, this would stop the ruler on its way to that year.
  window.addEventListener('popstate', stop, true)
  measure()
  place()
  return {
    stop,
    /** The page shows a year: unless the ruler told it of that year itself, the ruler goes there. */
    follow(year: number) {
      const heard = coming.lastIndexOf(year)
      if (heard >= 0) {
        coming.splice(0, heard + 1)
        return
      }
      coming = []
      told = year
      if (held || (at === year && !frame)) return
      clearTimeout(turning)
      turning = undefined
      glide(year, followTime, false)
    },
    end() {
      halt()
      view.removeEventListener('pointerdown', down)
      view.removeEventListener('pointermove', move)
      view.removeEventListener('lostpointercapture', lost)
      view.removeEventListener('click', click, true)
      view.removeEventListener('wheel', wheel)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('popstate', stop, true)
    },
  }
}
