// The island map's camera: where it looks, how far in, which way and how steeply. Every input
// moves a goal, and the camera eases toward it, so the map glides and settles and never jumps.
//
//   drag, or the middle button      move the map
//   right drag, Shift or Ctrl drag  turn and tilt
//   wheel or pinch                  zoom toward the pointer
//   two fingers                     pinch to zoom, twist to turn, slide up or down to tilt
//   W A S D or the arrows           glide (with Shift, faster); Q and E turn, R and F tilt
//   + and -                         zoom; N faces north; 0 or Home goes back to the opening view
//
// The rules themselves are plain functions on a pose, kept apart from the events so they can be
// tested without a browser.

/** Where the camera stands. Angles in radians. */
export type Pose = {
  /** The ground point at the middle of the view: metres east and south of the scene origin. */
  x: number
  z: number
  /** Height of that point above the ground, for a view centred on a wall. */
  y: number
  /** 1 shows 2400 m top to bottom. */
  zoom: number
  /** Which side of the point the camera stands on: 0 is due south of it, looking north. */
  turn: number
  /** From straight overhead (0) toward the horizon. */
  tilt: number
}
export type Limits = {
  zoom: [number, number]
  tilt: [number, number]
  /** How far the middle of the view may travel: west, east, north, south. */
  bounds: [number, number, number, number]
}
/** Half the height of the view in metres at zoom 1. */
export const half = 1200
/** Never straight down (the turn would be undefined), never below 12 degrees above the ground. */
export const tiltRange: [number, number] = [0.1, 1.36]
/** How long the camera takes to cover most of the way to its goal, in seconds. */
export const ease = 0.13

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v))
/** The same angle within half a turn of zero. */
export const wrap = (angle: number) => angle - Math.round(angle / (2 * Math.PI)) * 2 * Math.PI

/** The pose brought inside the limits. A turn is kept as it is: every bearing is allowed. */
export function clampPose(p: Pose, limits: Limits): Pose {
  const [west, east, north, south] = limits.bounds
  return {
    x: clamp(p.x, west, east),
    z: clamp(p.z, north, south),
    y: clamp(p.y, 0, 80),
    zoom: clamp(p.zoom, limits.zoom[0], limits.zoom[1]),
    turn: p.turn,
    tilt: clamp(p.tilt, limits.tilt[0], limits.tilt[1]),
  }
}
/**
 * How far over the ground a step across the screen reaches, in metres east and south. `across`
 * and `up` are metres in the plane of the screen. A tilted view covers more ground up the screen.
 */
export function ground(p: Pose, across: number, up: number): [number, number] {
  const sin = Math.sin(p.turn),
    cos = Math.cos(p.turn),
    far = up / Math.cos(p.tilt)
  return [across * cos - far * sin, -across * sin - far * cos]
}
/** Metres of screen plane to one pixel, for a view `height` pixels tall. */
export const metresPerPixel = (p: Pose, height: number) => (2 * half) / (p.zoom * height)

/** The pose after dragging the map by a number of pixels: the ground follows the pointer. */
export function pan(p: Pose, dx: number, dy: number, height: number): Pose {
  const k = metresPerPixel(p, height)
  const [east, south] = ground(p, -dx * k, dy * k)
  return { ...p, x: p.x + east, z: p.z + south }
}
/**
 * The pose after zooming by `factor` with the pointer `px`, `py` pixels right of and below the
 * middle of the view. The ground under the pointer stays under it.
 */
export function zoomAbout(p: Pose, factor: number, px: number, py: number, height: number, limits: Limits): Pose {
  const zoom = clamp(p.zoom * factor, limits.zoom[0], limits.zoom[1])
  const k = metresPerPixel(p, height)
  const [east, south] = ground(p, px * k, -py * k)
  const keep = 1 - p.zoom / zoom
  return { ...p, zoom, x: p.x + east * keep, z: p.z + south * keep }
}
/** The pose after turning and tilting by a drag of so many pixels. */
export function orbit(p: Pose, dx: number, dy: number, height: number): Pose {
  const k = (1.2 * Math.PI) / height
  return { ...p, turn: p.turn - dx * k, tilt: p.tilt - dy * k }
}
/** One step of easing from `from` toward `to` over `dt` seconds. The turn takes the short way round. */
export function approach(from: Pose, to: Pose, dt: number, time = ease): Pose {
  const k = 1 - Math.exp(-dt / time)
  const mix = (a: number, b: number) => a + (b - a) * k
  return {
    x: mix(from.x, to.x),
    z: mix(from.z, to.z),
    y: mix(from.y, to.y),
    // Zoom is eased by ratio, so zooming in and out feel alike.
    zoom: from.zoom * Math.pow(to.zoom / from.zoom, k),
    turn: from.turn + wrap(to.turn - from.turn) * k,
    tilt: mix(from.tilt, to.tilt),
  }
}
/** True when two poses differ by less than can be seen. */
export function settled(a: Pose, b: Pose, height = 800) {
  const k = metresPerPixel(a, height) * 0.25
  return (
    Math.abs(a.x - b.x) < k &&
    Math.abs(a.z - b.z) < k &&
    Math.abs(a.y - b.y) < k &&
    Math.abs(Math.log(a.zoom / b.zoom)) < 0.0015 &&
    Math.abs(wrap(a.turn - b.turn)) < 0.0015 &&
    Math.abs(a.tilt - b.tilt) < 0.0015
  )
}
/** True when the reader has moved the map from the view that was chosen for them, whose limits may since have changed. */
export const strayed = (chosen: Pose, now: Pose, limits: Limits, height = 800) => !settled(clampPose(now, limits), clampPose(chosen, limits), height)
/** A pose part of the way from one to another, for a flight. `t` runs from 0 to 1. */
export function between(a: Pose, b: Pose, t: number): Pose {
  const mix = (u: number, v: number) => u + (v - u) * t
  return { x: mix(a.x, b.x), z: mix(a.z, b.z), y: mix(a.y, b.y), zoom: a.zoom * Math.pow(b.zoom / a.zoom, t), turn: a.turn + wrap(b.turn - a.turn) * t, tilt: mix(a.tilt, b.tilt) }
}
/** The compass bearing the camera looks along, in degrees clockwise from north. */
export const bearing = (p: Pose) => ((((-p.turn * 180) / Math.PI) % 360) + 360) % 360

/** The keys that move the map, and what each does: east, south (on the screen), turn, tilt, zoom. */
export const keys: Record<string, [across: number, up: number, turn: number, tilt: number, zoom: number]> = {
  w: [0, 1, 0, 0, 0],
  arrowup: [0, 1, 0, 0, 0],
  s: [0, -1, 0, 0, 0],
  arrowdown: [0, -1, 0, 0, 0],
  a: [-1, 0, 0, 0, 0],
  arrowleft: [-1, 0, 0, 0, 0],
  d: [1, 0, 0, 0, 0],
  arrowright: [1, 0, 0, 0, 0],
  q: [0, 0, 1, 0, 0],
  e: [0, 0, -1, 0, 0],
  r: [0, 0, 0, 1, 0],
  f: [0, 0, 0, -1, 0],
  '+': [0, 0, 0, 0, 1],
  '=': [0, 0, 0, 0, 1],
  '-': [0, 0, 0, 0, -1],
  _: [0, 0, 0, 0, -1],
}
/** The pose after holding a set of keys for `dt` seconds. Gliding covers the view in about two seconds. */
export function glide(p: Pose, held: Iterable<string>, dt: number, fast = false): Pose {
  let across = 0,
    up = 0,
    turn = 0,
    tilt = 0,
    zoom = 0
  for (const key of held) {
    const k = keys[key]
    if (!k) continue
    across += k[0]
    up += k[1]
    turn += k[2]
    tilt += k[3]
    zoom += k[4]
  }
  const speed = ((fast ? 2.6 : 1.1) * half) / p.zoom
  const [east, south] = ground(p, across * speed * dt, up * speed * dt * Math.cos(p.tilt) ** 0.5)
  return { ...p, x: p.x + east, z: p.z + south, turn: p.turn + turn * 1.3 * dt, tilt: p.tilt + tilt * 0.9 * dt, zoom: p.zoom * Math.exp(zoom * 1.5 * dt) }
}

type Touch = { id: number; x: number; y: number }
/** How far a finger may slip and still have tapped, in pixels. */
const slack = 5
/**
 * Listens on the canvas and keeps the pose. `changed` is called whenever a frame is wanted, and
 * `grabbed` when the reader takes hold of the map (which ends any flight in progress).
 *
 * The pins lie over the canvas, beside it in the page. A finger that comes down on one has the map too, as soon
 * as it moves or a second one joins it. If it only taps, it is the pin's.
 */
export function mapControls(canvas: HTMLElement, limits: Limits, start: Pose, changed: () => void, grabbed: () => void = () => {}) {
  let now = clampPose(start, limits),
    goal = now,
    enabled = true,
    last = 0
  const height = () => canvas.clientHeight || 800
  const held = new Set<string>()
  let fast = false
  let drag: { id: number; x: number; y: number; turning: boolean } | undefined
  const touches: Touch[] = []
  /** Fingers that came down on a pin and have not moved yet, and when one that did was last lifted. */
  const waiting: Touch[] = []
  let slid = -Infinity
  const pinned = new Set<number>()
  let pinch: { span: number; angle: number; mode?: 'pinch' | 'tilt'; moved: number[] } | undefined
  let time = ease

  const aim = (next: Pose, quick = false) => {
    goal = clampPose(next, limits)
    time = quick ? ease * 0.45 : ease
    changed()
  }
  const middle = (e: { clientX: number; clientY: number }) => {
    const box = canvas.getBoundingClientRect()
    return [e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2] as const
  }
  /** A finger takes hold of the map. */
  function hold(finger: Touch) {
    touches.push(finger)
    pinch = undefined
    if (touches.length === 2) {
      const [a, b] = touches
      pinch = { span: Math.hypot(b.x - a.x, b.y - a.y), angle: Math.atan2(b.y - a.y, b.x - a.x), moved: [0, 0] }
    }
    canvas.setPointerCapture(finger.id)
  }
  /** So do those that wait on a pin. */
  function take() {
    if (!waiting.length) return
    grabbed()
    for (const finger of waiting.splice(0)) {
      pinned.add(finger.id)
      hold(finger)
    }
  }
  function down(e: PointerEvent) {
    if (!enabled) return
    if (e.pointerType === 'touch') {
      take()
      grabbed()
      hold({ id: e.pointerId, x: e.clientX, y: e.clientY })
      return
    }
    grabbed()
    if (e.button > 2) return
    // The middle button would otherwise start the browser's own scrolling.
    if (e.button === 1) e.preventDefault()
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, turning: e.button === 2 || (e.button === 0 && (e.shiftKey || e.ctrlKey || e.metaKey)) }
    canvas.setPointerCapture(e.pointerId)
    canvas.focus({ preventScroll: true })
  }
  function move(e: PointerEvent) {
    if (!enabled) return
    if (e.pointerType === 'touch') {
      const t = touches.find((p) => p.id === e.pointerId)
      if (!t) return
      const dx = e.clientX - t.x,
        dy = e.clientY - t.y
      if (touches.length === 1) aim(pan(goal, dx, dy, height()), true)
      else if (touches.length === 2 && pinch) {
        const other = touches.find((p) => p !== t)!
        pinch.moved[touches.indexOf(t)] += dy
        const span = Math.hypot(e.clientX - other.x, e.clientY - other.y),
          angle = Math.atan2(e.clientY - other.y, e.clientX - other.x) + (touches.indexOf(t) === 0 ? Math.PI : 0)
        const twist = wrap(angle - pinch.angle)
        // Two fingers sliding up or down together tilt the map. Anything else is a pinch.
        if (!pinch.mode) {
          const [m0, m1] = pinch.moved
          const together = Math.sign(m0) === Math.sign(m1) && Math.min(Math.abs(m0), Math.abs(m1)) > 10
          const stretched = Math.abs(Math.log(span / pinch.span)) > 0.07 || Math.abs(twist) > 0.09
          if (stretched) pinch.mode = 'pinch'
          else if (together) pinch.mode = 'tilt'
        }
        if (pinch.mode === 'tilt') aim({ ...goal, tilt: goal.tilt - dy * 0.004 }, true)
        else if (pinch.mode === 'pinch') {
          const [cx, cy] = middle({ clientX: (e.clientX + other.x) / 2, clientY: (e.clientY + other.y) / 2 })
          let next = zoomAbout(goal, span / pinch.span, cx, cy, height(), limits)
          next = { ...next, turn: next.turn + twist }
          // Half the finger's travel is the travel of the point between the two.
          aim(pan(next, dx / 2, dy / 2, height()), true)
          pinch.span = span
          pinch.angle = angle
        }
      }
      t.x = e.clientX
      t.y = e.clientY
      return
    }
    if (!drag || e.pointerId !== drag.id) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    drag.x = e.clientX
    drag.y = e.clientY
    aim(drag.turning ? orbit(goal, dx, dy, height()) : pan(goal, dx, dy, height()), true)
  }
  const onPin = (e: Event) => e.target instanceof Element && e.target !== canvas && !!e.target.closest('button') && !e.target.closest('[role="dialog"]')
  function overDown(e: PointerEvent) {
    if (!enabled || e.pointerType !== 'touch' || !onPin(e)) return
    waiting.push({ id: e.pointerId, x: e.clientX, y: e.clientY })
    if (waiting.length + touches.length > 1) take()
  }
  function overMove(e: PointerEvent) {
    const finger = waiting.find((p) => p.id === e.pointerId)
    if (!finger || Math.hypot(e.clientX - finger.x, e.clientY - finger.y) <= slack) return
    take()
    move(e)
  }
  function overUp(e: PointerEvent) {
    const i = waiting.findIndex((p) => p.id === e.pointerId)
    if (i >= 0) waiting.splice(i, 1)
    if (pinned.delete(e.pointerId)) slid = e.timeStamp
  }
  // The browser may still call a short drag a tap.
  function overClick(e: MouseEvent) {
    if (e.detail === 0 || e.timeStamp - slid > 500 || !onPin(e)) return
    e.stopPropagation()
    e.preventDefault()
  }
  function up(e: PointerEvent) {
    const i = touches.findIndex((p) => p.id === e.pointerId)
    if (i >= 0) touches.splice(i, 1)
    pinch = undefined
    if (drag?.id === e.pointerId) drag = undefined
  }
  function wheel(e: WheelEvent) {
    if (!enabled) return
    e.preventDefault()
    grabbed()
    // A line or page of wheel travel is worth so many pixels. A pinch on a trackpad arrives with Ctrl.
    const travel = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1)
    const [px, py] = middle(e)
    aim(zoomAbout(goal, Math.exp(-clamp(travel, -240, 240) * (e.ctrlKey ? 0.012 : 0.0022)), px, py, height(), limits))
  }
  function keydown(e: KeyboardEvent) {
    if (!enabled || e.altKey || e.ctrlKey || e.metaKey) return
    const key = e.key.toLowerCase()
    fast = e.shiftKey
    if (key === 'n') return aim({ ...goal, turn: Math.round(goal.turn / (2 * Math.PI)) * 2 * Math.PI })
    if (!keys[key]) return
    e.preventDefault()
    if (!held.size) {
      grabbed()
      last = 0
    }
    held.add(key)
    changed()
  }
  function keyup(e: KeyboardEvent) {
    fast = e.shiftKey
    held.delete(e.key.toLowerCase())
    // Releasing Shift renames the key that is still down ("+" becomes "=").
    if (e.key === 'Shift') held.clear()
  }
  const blur = () => held.clear()
  const menu = (e: Event) => e.preventDefault()
  // The middle button's autoscroll starts on mousedown, which a pointer event cannot stop.
  const mouse = (e: MouseEvent) => {
    if (e.button === 1) e.preventDefault()
  }
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  canvas.addEventListener('wheel', wheel, { passive: false })
  canvas.addEventListener('keydown', keydown)
  canvas.addEventListener('keyup', keyup)
  canvas.addEventListener('blur', blur)
  canvas.addEventListener('contextmenu', menu)
  canvas.addEventListener('mousedown', mouse)
  const stage = canvas.parentElement
  stage?.addEventListener('pointerdown', overDown)
  stage?.addEventListener('pointermove', overMove)
  stage?.addEventListener('pointerup', overUp)
  stage?.addEventListener('pointercancel', overUp)
  stage?.addEventListener('click', overClick, true)
  return {
    /** The pose drawn now. */
    get pose() {
      return now
    },
    /** The pose the camera is easing toward. */
    get goal() {
      return goal
    },
    get limits() {
      return limits
    },
    set enabled(on: boolean) {
      enabled = on
      if (!on) {
        held.clear()
        drag = undefined
        touches.length = waiting.length = 0
        pinned.clear()
      }
    },
    /** True while the reader is holding the map or a key. */
    get busy() {
      return !!drag || touches.length > 0 || held.size > 0
    },
    /** Eases toward a pose. */
    aim,
    /** Goes to a pose at once, with no easing. */
    set(next: Pose) {
      now = goal = clampPose(next, limits)
    },
    /** Moves the camera one frame on. Returns true while it is still on its way. */
    step(clock: number, still = false) {
      const dt = last ? Math.min(0.1, (clock - last) / 1000) : 1 / 60
      last = clock
      if (held.size) goal = clampPose(glide(goal, held, dt, fast), limits)
      now = still ? goal : approach(now, goal, dt, time)
      if (settled(now, goal, height())) now = goal
      const moving = held.size > 0 || now !== goal
      if (!moving) last = 0
      return moving
    },
    dispose() {
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
      canvas.removeEventListener('wheel', wheel)
      canvas.removeEventListener('keydown', keydown)
      canvas.removeEventListener('keyup', keyup)
      canvas.removeEventListener('blur', blur)
      canvas.removeEventListener('contextmenu', menu)
      canvas.removeEventListener('mousedown', mouse)
      stage?.removeEventListener('pointerdown', overDown)
      stage?.removeEventListener('pointermove', overMove)
      stage?.removeEventListener('pointerup', overUp)
      stage?.removeEventListener('pointercancel', overUp)
      stage?.removeEventListener('click', overClick, true)
    },
  }
}
