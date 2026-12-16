import * as T from 'three'
import { world } from './route'
import { stops, type Walk } from './stops'

// Constrain travel to the street. Looking around never changes a building selection.
export function streetCamera(canvas: HTMLCanvasElement, request: () => void) {
  const camera = new T.PerspectiveCamera(55, 1, 0.09, 690)
  const fog = new T.Fog('#d5e7e6', 65, 345)
  const sky = new T.Color('#adcfe4')
  let state: Walk | undefined,
    yaw = 0,
    pitch = 0,
    zoom = 1
  let drag: { x: number; y: number; id: number } | undefined
  const down = (e: PointerEvent) => {
    if (!state || !e.isPrimary) return
    canvas.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
  }
  const move = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return
    yaw += ((e.clientX - drag.x) * 0.004) / zoom
    pitch = T.MathUtils.clamp(pitch + ((e.clientY - drag.y) * 0.003) / zoom, -0.8, 0.94)
    drag.x = e.clientX
    drag.y = e.clientY
    request()
  }
  const release = () => {
    drag = undefined
  }
  function adjust(factor: number) {
    zoom = T.MathUtils.clamp(zoom * factor, 0.78, 3.6)
    request()
  }
  const wheel = (e: WheelEvent) => {
    if (!state) return
    e.preventDefault()
    adjust(Math.exp(-e.deltaY * 0.001))
  }
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', release)
  canvas.addEventListener('pointercancel', release)
  canvas.addEventListener('wheel', wheel, { passive: false })
  function reset() {
    if (!state) return
    const stop = stops[state.index]
    yaw = stop.angle
    pitch = stop.pitch ?? 0.055
    zoom = stop.zoom ?? 1
    request()
  }
  return {
    sky,
    fog,
    camera,
    reset,
    adjust,
    rotate: (angle: number) => {
      yaw += angle
      request()
    },
    update(next: Walk | undefined) {
      const change = state?.index !== next?.index
      state = next
      if (change) reset()
      if (!state) release()
    },
    pose(width: number, height: number) {
      const { index, station } = state!
      const d = stops[index].offset ?? 0
      camera.position.set(...world(station, d, 1.83))
      camera.aspect = width / height
      camera.fov = T.MathUtils.clamp(
        T.MathUtils.radToDeg(2 * Math.atan(0.71 / camera.aspect)),
        43,
        78,
      )
      camera.zoom = zoom
      camera.updateProjectionMatrix()
      camera.lookAt(...world(station + Math.cos(yaw), d + Math.sin(yaw), 1.83 + Math.tan(pitch)))
      return new T.Vector3(...world(station + 13 * Math.cos(yaw), d + 13 * Math.sin(yaw), 2))
    },
    dispose() {
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', release)
      canvas.removeEventListener('pointercancel', release)
      canvas.removeEventListener('wheel', wheel)
    },
  }
}
