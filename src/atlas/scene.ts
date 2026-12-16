import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { baySurface } from './water'
import { geometry, dispose, highlight, details, poolModel } from './geometry'
import { historicalLayers } from './history'
import { atPool } from './pool'
import { centre, local, type AtlasData, type Building, type Point } from './geo'
import { places, pool, bay, inPeriod, release, recordAt, type Place } from '@/content/records'
export interface View {
  year: number
  place?: Place
  building?: Building
  village: boolean
}
export function start(
  canvas: HTMLCanvasElement,
  data: AtlasData,
  select: (b: Building | Place) => void,
  fail: () => void,
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false })
  const scene = new T.Scene()
  const { terrain, town, blocks, ground, poolOverview } = geometry(data)
  const historical = historicalLayers()
  scene.add(...historical.map((l) => l.mesh))
  const sun = new T.DirectionalLight('#fff1d8', 2.05)
  const lightOffset = new T.Vector3(2350, 3900, -1300)
  sun.position.copy(lightOffset)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(innerWidth < 750 ? 1024 : 2048)
  sun.shadow.normalBias = 0.45
  sun.shadow.bias = -0.00004
  sun.shadow.camera.near = 500
  sun.shadow.camera.far = 9000
  scene.add(baySurface(), sun.target)
  let neighborhood: T.Mesh | undefined
  let landmark: T.Mesh | undefined
  const [poolX, poolZ] = local(pool.point)
  const detailCenter = new T.Vector3(Infinity, 0, 0)
  scene.add(terrain, town, new T.HemisphereLight('#fffdf8', '#eee6cd', 1.8), sun)
  scene.background = new T.Color('#66abae')
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 20000)
  const controls = new OrbitControls(camera, canvas)
  controls.screenSpacePanning = false
  controls.minPolarAngle = 0.12
  controls.maxPolarAngle = 1.32
  controls.enableDamping = false
  controls.zoomToCursor = true
  controls.minZoom = 0.45
  controls.maxZoom = 54
  const host = canvas.parentElement!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let width = 0,
    height = 0,
    frame = 0,
    zoom = 1
  let view: View, selected: T.Mesh | undefined
  let tween:
    | {
        start: number
        duration: number
        from: T.Vector3
        to: T.Vector3
        rot: T.Quaternion
        offset: T.Vector3
        initialZoom: number
        targetZoom: number
      }
    | undefined
  const markers = places.map((p) => ({
    item: p,
    el: host.querySelector<HTMLElement>('[data-place="' + p.id + '"]')!,
    v: new T.Vector3(local(p.point)[0], 12, local(p.point)[1]),
  }))
  function paint(time: number) {
    frame = 0
    if (!view) return
    if (tween) {
      const t = tween,
        ratio = T.MathUtils.clamp((time - t.start) / t.duration, 0, 1)
      const u = reduced.matches ? 1 : ratio * ratio * (3 - 2 * ratio)
      controls.target.lerpVectors(t.from, t.to, u)
      camera.position
        .copy(t.offset)
        .applyQuaternion(new T.Quaternion().slerp(t.rot, u))
        .add(controls.target)
      camera.zoom = t.initialZoom * Math.pow(t.targetZoom / t.initialZoom, u)
      camera.updateProjectionMatrix()
      controls.update()
      if (u === 1) tween = undefined
      else request()
    }
    if (
      town.visible &&
      camera.zoom >= 6 &&
      !tween &&
      detailCenter.distanceTo(controls.target) > 100
    ) {
      detailCenter.copy(controls.target)
      if (neighborhood) {
        town.remove(neighborhood)
        dispose(neighborhood)
      }
      // Swap the simple forms for a single detailed mesh on closer modern views.
      if (!landmark && Math.hypot(poolX - detailCenter.x, poolZ - detailCenter.z) < 600) {
        landmark = poolModel(data)
        if (landmark) town.add(landmark)
      }
      neighborhood = details(data, detailCenter, !!landmark)
      town.add(neighborhood)
    }
    if (landmark) {
      landmark.visible = camera.zoom >= 6
      poolOverview.visible = !landmark.visible
    }
    if (neighborhood) neighborhood.visible = camera.zoom >= 6
    const shadow = sun.shadow.camera
    const extent = Math.min(3300, (1700 * Math.max(1, width / height)) / camera.zoom)
    shadow.left = shadow.bottom = -extent
    shadow.top = shadow.right = extent
    shadow.updateProjectionMatrix()
    sun.target.position.copy(controls.target)
    sun.position.copy(controls.target).add(lightOffset)
    renderer.render(scene, camera)
    const shown: DOMRect[] = []
    for (const { item, el, v } of markers) {
      const projected = v.clone().project(camera)
      const x = ((projected.x + 1) * width) / 2,
        y = ((1 - projected.y) * height) / 2
      const active = view.place === item
      const eligible = view.village
        ? item.district && (town.visible || active || item === bay)
        : !item.district || item === bay || camera.zoom > 5
      el.hidden =
        !recordAt(item, view.year) ||
        !eligible ||
        !!view.building ||
        (!!view.place && !active) ||
        x < 6 ||
        x > width - 6 ||
        y < 20 ||
        y > height - 10
      if (el.hidden) continue
      const w = el.offsetWidth
      const stagger = view.place ? 0 : item.label === 'right' ? 0.43 : item.label ? -0.34 : 0.34
      el.style.top = y + 'px'
      // Try both sides of a pin before hiding a crowded label during orbit.
      const placed = [stagger, -stagger, 0].some((shift) => {
        const left = T.MathUtils.clamp(x + shift * w, 8 + w / 2, width - w / 2 - 8)
        el.style.left = left + 'px'
        el.style.setProperty('--stem', x - left + 'px')
        const rect = el.getBoundingClientRect()
        if (
          shown.some(
            (r) =>
              r.right > rect.left - 5 &&
              r.left < rect.right + 5 &&
              r.bottom > rect.top - 6 &&
              r.top < rect.bottom + 6,
          )
        )
          return false
        shown.push(rect)
        return true
      })
      el.hidden = !placed
    }
  }
  function request() {
    if (!frame) frame = requestAnimationFrame(paint)
  }
  function fly(to: T.Vector3, toZoom: number, direction?: T.Vector3, instant = false) {
    const offset = camera.position.clone().sub(controls.target)
    const rot = new T.Quaternion()
    if (direction) rot.setFromUnitVectors(offset.clone().normalize(), direction.normalize())
    tween = {
      from: controls.target.clone(),
      to,
      offset,
      rot,
      initialZoom: camera.zoom,
      targetZoom: Math.min(54, Math.max(controls.minZoom, toZoom)),
      start: performance.now(),
      duration: instant ? 1 : 850,
    }
    request()
  }
  function focus(instant = false) {
    const { place, building, village } = view
    let point: Point = village ? [-82.45369, 27.92647] : [-82.4551, 27.9226]
    if (place) point = place.point
    if (building) point = centre(building)
    const historical = !inPeriod(release.geometry, view.year)
    if (historical) point = [-82.4551, 27.9226]
    const close = !historical && !!(place || building || village)
    const [x, z] = local(point)
    const poolView = !historical && place === pool
    const direction = poolView
      ? new T.Vector3(1, 0.9, 0.13)
      : close
        ? new T.Vector3(0.76, 0.95, 0.77)
        : width < 650
          ? new T.Vector3(0.26, 1.45, 1)
          : new T.Vector3(1.5, 1.23, 0.98)
    const span = historical
      ? 0
      : poolView
        ? 66
        : place?.kind === 'Aviation'
          ? 1430
          : building || place
            ? 143
            : village
              ? 250
              : 0
    // Leave room above the plan for the always-visible accuracy note on narrow screens.
    const overview = width < 650 && view.year === 1927 ? zoom * 0.83 : zoom
    const fit = span ? Math.min(2400 / span, (2400 * width) / height / span) : overview
    fly(new T.Vector3(x, poolView ? 3.1 : 0, z), fit, direction, instant)
  }
  function resize() {
    width = host.clientWidth
    height = host.clientHeight
    if (!width || !height) return
    const aspect = width / height
    camera.top = 1200
    camera.bottom = -1200
    camera.left = -1200 * aspect
    camera.right = 1200 * aspect
    zoom = width < 650 ? Math.min(0.53, aspect * 0.88) : Math.min(0.91, aspect * 0.584)
    controls.minZoom = Math.min(0.45, zoom * 0.75)
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65))
    renderer.setSize(width, height, false)
    if (view) focus(true)
  }
  camera.position.set(4900, 4100, 3200)
  controls.update()
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()
  const evidence = places.map((p) => {
    const [x, z] = local(p.point)
    const post = new T.Mesh(
      new T.CylinderGeometry(14, 14, 70, 20),
      new T.MeshLambertMaterial({ color: '#b3593b' }),
    )
    post.position.set(x, 36, z)
    scene.add(post)
    return { p, post }
  })
  const byId = new Map(data.buildings.map((b) => [b.id, b]))
  function update(next: View) {
    const initial = !view
    view = next
    const today = inPeriod(release.geometry, view.year)
    town.visible = today
    terrain.visible = true
    for (const layer of historical) {
      layer.mesh.visible = inPeriod(layer, view.year)
      if (layer.mesh.visible && !layer.plan) terrain.visible = false
    }
    for (const { p, post } of evidence) {
      post.visible =
        !today &&
        !!recordAt(p, view.year) &&
        (!view.village || p === bay || view.place === p) &&
        (!view.place || view.place === p)
    }
    markers.forEach(({ v, item }) => {
      // Anchor the selected label over the pavilion to keep the water visible.
      const origin =
        item === pool && today && view.place === pool ? byId.get(item.building ?? -1) : undefined
      const [x, z] = local(origin ? centre(origin) : item.point)
      v.set(x, today ? 9 : 73, z)
    })
    terrain.material.color.set(today ? '#ffffff' : '#cbe0db')
    if (selected) {
      scene.remove(selected)
      dispose(selected)
      selected = undefined
    }
    const b = view.building ?? byId.get(view.place?.building ?? -1)
    if (b && today && view.place !== pool) {
      selected = highlight(b)
      scene.add(selected)
    }
    focus(initial)
  }
  let down: PointerEvent | undefined
  function onDown(e: PointerEvent) {
    down = e.isPrimary && e.button === 0 ? e : undefined
  }
  function onUp(e: PointerEvent) {
    if (
      !down ||
      !town.visible ||
      Math.hypot(down.clientX - e.clientX, down.clientY - e.clientY) > 5
    )
      return
    down = undefined
    const rect = canvas.getBoundingClientRect()
    const ray = new T.Raycaster()
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - rect.left) * 2) / width - 1,
        1 - ((e.clientY - rect.top) * 2) / height,
      ),
      camera,
    )
    const hit = ray.intersectObjects<T.Mesh>(
      [blocks, ground, landmark?.visible ? landmark : poolOverview],
      false,
    )[0]
    if (!hit) return
    const id = hit.object.userData.ids[hit.faceIndex!]
    const target = atPool(id)
      ? pool
      : (places.find((p) => p.building === id || p.areas?.includes(id)) ?? byId.get(id))
    if (target) select(target)
  }
  const stop = () => {
    tween = undefined
  }
  controls.addEventListener('change', request)
  controls.addEventListener('start', stop)
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('webglcontextlost', fail)
  return {
    update,
    zoom: (factor: number) => fly(controls.target.clone(), camera.zoom * factor),
    reset: () => focus(),
    rotate: (angle: number) =>
      fly(
        controls.target.clone(),
        camera.zoom,
        camera.position
          .clone()
          .sub(controls.target)
          .applyAxisAngle(new T.Vector3(0, 1, 0), angle),
      ),
    destroy() {
      observer.disconnect()
      cancelAnimationFrame(frame)
      controls.dispose()
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('webglcontextlost', fail)
      dispose(scene)
      sun.shadow.dispose()
      renderer.dispose()
    },
  }
}
