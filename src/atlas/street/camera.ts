import * as T from 'three'
import { world } from './route'
import { stops, type Walk } from './stops'

/** How far up and down the eye may look, in radians: never through the paving, never over backwards. */
export const pitchRange: [number, number] = [-0.8, 0.94]
/** The narrowest and widest the street view zooms. */
export const zoomRange: [number, number] = [0.78, 3.6]
/** The eye covers most of the way to where it is headed in this many seconds. */
export const settle = 0.11
/** Walking pace with a key held, and with Shift, in metres a second. */
export const pace: [number, number] = [5, 13]

/** One step of easing a value toward its goal over `dt` seconds. */
export const toward = (from: number, to: number, dt: number, time = settle) => from + (to - from) * (1 - Math.exp(-dt / time))

// Constrain travel to the street. Looking around never changes a building selection.
// Every input moves a goal and the eye eases to it, as on the map.
//
//   drag                look around
//   wheel               zoom
//   left and right      turn (A and D too)
//   up and down         walk along the boulevard (W and S too; with Shift, faster)
export function streetCamera(canvas: HTMLCanvasElement, request: () => void, stride: (metres: number) => void = () => {}) {
  // Nothing on the street stands within 0.2 m of the eye, and the nearer the near plane the
  // coarser the depth far off, where paint lies a few millimetres over asphalt.
  const camera = new T.PerspectiveCamera(55, 1, 0.2, 690)
  const fog = new T.Fog('#d5e7e6', 65, 345)
  const sky = new T.Color('#adcfe4')
  let state: Walk | undefined
  // Where the eye is headed, and where it is drawn now.
  const goal = { yaw: 0, pitch: 0, zoom: 1 }
  const now = { yaw: 0, pitch: 0, zoom: 1, station: 0 }
  let last = 0,
    moving = false,
    owed = 0
  const held = new Set<string>()
  let fast = false
  let drag: { x: number; y: number; id: number } | undefined
  const clamp = T.MathUtils.clamp
  const down = (e: PointerEvent) => {
    if (!state || !e.isPrimary) return
    canvas.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
  }
  const move = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return
    goal.yaw += ((e.clientX - drag.x) * 0.004) / goal.zoom
    goal.pitch = clamp(goal.pitch + ((e.clientY - drag.y) * 0.003) / goal.zoom, ...pitchRange)
    drag.x = e.clientX
    drag.y = e.clientY
    request()
  }
  const release = () => {
    drag = undefined
  }
  function adjust(factor: number) {
    goal.zoom = clamp(goal.zoom * factor, ...zoomRange)
    request()
  }
  const wheel = (e: WheelEvent) => {
    if (!state) return
    e.preventDefault()
    adjust(Math.exp(-clamp(e.deltaY, -240, 240) * 0.001))
  }
  const turns: Record<string, number> = { arrowleft: -1, a: -1, arrowright: 1, d: 1 }
  const walks: Record<string, number> = { arrowup: 1, w: 1, arrowdown: -1, s: -1 }
  const keydown = (e: KeyboardEvent) => {
    if (!state || e.altKey || e.ctrlKey || e.metaKey) return
    const key = e.key.toLowerCase()
    fast = e.shiftKey
    if (!(key in turns) && !(key in walks)) return
    e.preventDefault()
    if (!held.size) last = 0
    // A tap is over before a frame has seen it: the key counts for a step, or a turn of some degrees, from the moment it goes down.
    if (!held.has(key) && !e.repeat) tapped.push(key)
    held.add(key)
    request()
  }
  const keyup = (e: KeyboardEvent) => {
    fast = e.shiftKey
    held.delete(e.key.toLowerCase())
  }
  const blur = () => held.clear()
  const tapped: string[] = []
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', release)
  canvas.addEventListener('pointercancel', release)
  canvas.addEventListener('wheel', wheel, { passive: false })
  canvas.addEventListener('keydown', keydown)
  canvas.addEventListener('keyup', keyup)
  canvas.addEventListener('blur', blur)
  function reset() {
    if (!state) return
    const stop = stops[state.index]
    // The short way round to the stop's heading, from wherever the eye has turned to.
    goal.yaw = now.yaw + Math.atan2(Math.sin(stop.angle - now.yaw), Math.cos(stop.angle - now.yaw))
    goal.pitch = stop.pitch ?? 0.055
    goal.zoom = stop.zoom ?? 1
    request()
  }
  return {
    sky,
    fog,
    /** How far the eye sees along the street on a clear day, in metres: where the haze closes. */
    reach: fog.far,
    camera,
    reset,
    adjust,
    /** True while the eye is still easing to where it is headed, or a key is held. */
    get moving() {
      return moving
    },
    rotate: (angle: number) => {
      goal.yaw += angle
      request()
    },
    update(next: Walk | undefined) {
      const change = state?.index !== next?.index
      const arrived = !state
      state = next
      if (change) {
        reset()
        // Arriving on the street, or at another stop, the eye is put there and not swung round.
        if (state && (arrived || change)) {
          Object.assign(now, goal, { station: state.station })
          last = 0
        }
      }
      if (!state) {
        release()
        held.clear()
      }
    },
    /** Stands the eye for a frame drawn at `time` (milliseconds) and returns the point it looks toward. */
    pose(width: number, height: number, time = 0, still = false) {
      const { index, station } = state!
      const dt = last && time ? Math.min(0.1, Math.max(0, time - last) / 1000) : 1 / 60
      last = time
      let turn = 0,
        walk = 0
      for (const key of held) {
        turn += turns[key] ?? 0
        walk += walks[key] ?? 0
      }
      if (turn) goal.yaw += (turn * 1.15 * dt) / Math.sqrt(goal.zoom)
      // "Forward" is whichever way along the boulevard the eye faces.
      const ahead = Math.cos(goal.yaw) >= 0 ? 1 : -1
      let steps = 0
      for (const key of tapped.splice(0)) {
        if (turns[key]) goal.yaw += (turns[key] * 0.06) / Math.sqrt(goal.zoom)
        if (walks[key]) steps += 0.5 * walks[key]
      }
      if (!walk) owed = 0
      owed += (walk * pace[fast ? 1 : 0] * dt + steps) * ahead
      // The page keeps the position in half metres, so whole steps are handed over.
      if (Math.abs(owed) >= 0.5) {
        const step = Math.trunc(owed * 2) / 2
        owed -= step
        stride(step)
      }
      if (still) Object.assign(now, goal, { station })
      else {
        now.yaw = toward(now.yaw, goal.yaw, dt)
        now.pitch = toward(now.pitch, goal.pitch, dt)
        now.zoom = toward(now.zoom, goal.zoom, dt)
        // A long jump (another stop, a link) is made at once. A step along the street is eased.
        now.station = Math.abs(station - now.station) > 25 ? station : toward(now.station, station, dt, 0.16)
      }
      const near = (a: number, b: number, by: number) => Math.abs(a - b) < by
      if (near(now.yaw, goal.yaw, 0.0006) && near(now.pitch, goal.pitch, 0.0006) && near(now.zoom, goal.zoom, 0.002) && near(now.station, station, 0.01))
        Object.assign(now, goal, { station })
      moving = held.size > 0 || now.yaw !== goal.yaw || now.pitch !== goal.pitch || now.zoom !== goal.zoom || now.station !== station
      if (!moving) last = 0
      const d = stops[index].offset ?? 0
      camera.position.set(...world(now.station, d, 1.83))
      camera.aspect = width / height
      camera.fov = T.MathUtils.clamp(
        T.MathUtils.radToDeg(2 * Math.atan(0.71 / camera.aspect)),
        43,
        78,
      )
      camera.zoom = now.zoom
      // The walk's own bar has the lower part of a low, narrow map. What is looked at stands higher there,
      // between that bar and the map's buttons.
      if (width < 650 && height < 560) camera.setViewOffset(width, height, 0, 40, width, height)
      else camera.clearViewOffset()
      camera.updateProjectionMatrix()
      camera.lookAt(...world(now.station + Math.cos(now.yaw), d + Math.sin(now.yaw), 1.83 + Math.tan(now.pitch)))
      return new T.Vector3(...world(now.station + 13 * Math.cos(now.yaw), d + 13 * Math.sin(now.yaw), 2))
    },
    dispose() {
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', release)
      canvas.removeEventListener('pointercancel', release)
      canvas.removeEventListener('wheel', wheel)
      canvas.removeEventListener('keydown', keydown)
      canvas.removeEventListener('keyup', keyup)
      canvas.removeEventListener('blur', blur)
    },
  }
}
