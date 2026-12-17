import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { baySurface } from './water'
import { occlusion } from './occlusion'
import { pacer } from './pace'
import { figureMesh, islandMesh, selectedMesh, streetMesh, surroundMesh } from './street/mesh'
import { streetCamera } from './street/camera'
import { world } from './street/route'
import { isFront, facing, walls } from './street/outline'
import { front, frontOfWay, record, type Front } from './street/record'
import { appearance } from './street/looks'
import { nominal } from './street/fronts'
import type { Walk } from './street/stops'
import { geometry, dispose, details, poolModel } from './geometry'
import { historicalLayers } from './history'
import { atPool } from './pool'
import { centre, local, type AtlasData, type Building, type Point } from './geo'
import { places, pool, bay, inPeriod, release, recordAt, type Place } from '@/content/records'
import { first } from '@/content/village'
import { surveyed } from '@/content/streetscape'
import type { IslandBuilding } from '@/content/island'
export interface View {
  year: number
  place?: Place
  building?: Building
  village: boolean
  walk?: Walk
  /** A tide-gauge level in feet above NAVD88. Buildings show their modelled depth at that level. */
  water?: number
  /** Debug: stand a 1.8 m person and a 4.5 m car in the street to check the scale. */
  scale?: boolean
  /** False turns off the shading of corners and recesses on the street (`?shade=0`). */
  shade?: boolean
}
export function start(
  canvas: HTMLCanvasElement,
  data: AtlasData,
  select: (b: Building | Place) => void,
  fail: () => void,
  /** Called with the Village building under the pointer, or nothing when there is none. */
  point: (building?: string) => void = () => {},
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false })
  // Times each frame. A machine that draws slowly is sent one frame at a time, with a rest after it.
  // The street's shading waits for the first plain frame to be timed, then is drawn if it was quick.
  let unshaded = false
  const pace = pacer(renderer.getContext() as WebGL2RenderingContext, () => {
    // The first frame of a view is slow on any machine, so a second plain frame is timed before deciding.
    if (unshaded && (pace.mayShade() || pace.unsure())) request()
  })
  const scene = new T.Scene()
  const { terrain, town, ground, poolOverview, streetOverview } = geometry(data)
  // Around the Village, today only: City outlines at their lidar heights, and the lidar's tree crowns.
  const around = surroundMesh()
  town.add(around.group)
  // The rest of the island, today only, drawn the same way. Its data arrives after the first view.
  let isle: ReturnType<typeof islandMesh> | undefined
  let measured: ((way: number) => IslandBuilding[]) | undefined
  let figures: ReturnType<typeof figureMesh> | undefined
  let shade: ReturnType<typeof occlusion> | undefined
  let street: ReturnType<typeof streetMesh> | undefined
  // The Village street follows the year shown. Elsewhere it appears only at close range.
  function lay(year: number) {
    if (!street) scene.add((street = streetMesh(data)).group)
    street.show(year, inPeriod(release.geometry, year))
  }
  const walker = streetCamera(canvas, request)
  const mid = new T.Vector3(...world(173, 0))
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
  const daylight = new T.HemisphereLight('#fffdf8', '#eee6cd', 1.8)
  scene.add(terrain, town, daylight, sun)
  const backdrop = new T.Color('#66abae')
  scene.background = backdrop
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
  let view: View, selected: T.Object3D | undefined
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
    // On a slow machine the newest state is drawn once the last frame is done and the page has had
    // its turn, so sliders and keys are not queued behind the drawing.
    if (pace.held()) return request()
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
    const walk = view.walk
    // A block from the boulevard, roofs are drawn only when the map is close enough to show them.
    if (around.group.visible) around.detail(!walk && camera.zoom >= 3)
    if (isle?.group.visible) {
      // The ground in view: the frame's half-width, and its half-height stretched by the tilt.
      const tilt = Math.max(0.3, Math.cos(controls.getPolarAngle()))
      isle.detail(!walk && camera.zoom >= 3, controls.target, Math.hypot(1200 * (width / height), 1200 / tilt) / camera.zoom)
    }
    const target = walk ? walker.pose(width, height) : controls.target
    const close = view.village
      ? view.year >= first
      : town.visible && camera.zoom >= 4 && target.distanceTo(mid) < 800
    if (close) lay(view.year)
    if (street) street.group.visible = close
    streetOverview.visible = !close
    const shadow = sun.shadow.camera
    const extent = walk ? 43 : Math.min(3300, (1700 * Math.max(1, width / height)) / camera.zoom)
    shadow.left = shadow.bottom = -extent
    shadow.top = shadow.right = extent
    shadow.updateProjectionMatrix()
    sun.target.position.copy(target)
    sun.position.copy(target).add(lightOffset)
    daylight.intensity = walk ? 2.2 : 1.8
    // On the street: a warm low-angle sun, a cool sky and light bounced up from pale paving.
    daylight.color.set(walk ? '#eef4ff' : '#fffdf8')
    daylight.groundColor.set(walk ? '#f6ead4' : '#eee6cd')
    sun.color.set(walk ? '#ffe6bf' : '#fff1d8')
    sun.intensity = walk ? 2.3 : 2.05
    // Shadow edges soften with distance from what casts them.
    sun.shadow.radius = walk ? 2.6 : 1
    sun.shadow.normalBias = walk ? 0.092 : 0.45
    sun.shadow.bias = walk ? -0.000014 : -0.00004
    scene.background = walk ? walker.sky : backdrop
    scene.fog = walk ? walker.fog : null
    // On the street, on a screen wide enough to carry it, corners and recesses are shaded.
    // It waits until a plain frame has been timed and found quick, and a machine that then needs
    // more than a quarter of a second for each of two shaded frames goes without.
    const wanted = !!walk && view.shade !== false && width >= 750
    const shaded = wanted && pace.mayShade()
    unshaded = wanted && !shaded
    if (shaded) {
      if (!shade) {
        shade = occlusion(renderer, scene, walker.camera)
        shade.resize(width, height, renderer.getPixelRatio())
      }
      shade.render()
    } else renderer.render(scene, walk ? walker.camera : camera)
    pace.drawn(shaded)
    if (walk) {
      for (const { el } of markers) el.hidden = true
      return
    }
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
    // The Village has a street model for every year from 1925. Other past years show the island.
    const historical = !inPeriod(release.geometry, view.year) && !(village && view.year >= first)
    if (historical) point = [-82.4551, 27.9226]
    const close = !historical && !!(place || building || village)
    const [x, z] = local(point)
    const poolView = !historical && place === pool
    const facade = close ? facing(building?.id ?? place?.building ?? -1) : undefined
    if (facade) {
      const { station: s, side, d, height: h } = facade
      const target = new T.Vector3(...world(s, side * d, h * 0.35))
      const offset = new T.Vector3(...world(s + 7, side * (d - 20), 12)).sub(target)
      fly(target, Math.min(45, (2400 * width) / height / 48), offset, instant)
      return
    }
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
    shade?.resize(width, height, renderer.getPixelRatio())
    if (!view) return
    // Opening a building narrows the map while the camera is on its way there: let it carry on.
    focus(!tween || tween.duration === 1)
    // Resizing clears the canvas, so it is drawn again before the browser shows it.
    cancelAnimationFrame(frame)
    paint(performance.now())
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
  /** The height a Village building is drawn at in the year shown, if it is drawn at all. */
  function drawnTop(f: Front) {
    const a = appearance(f.building, view.year)
    if (a.shown === 'absent' || a.shown === 'unrecorded') return
    return a.height?.value ?? (a.shown === 'earlier' ? 0.3 : nominal)
  }
  /** Lines round a Village building at the ground and at the height it is drawn. */
  function outline(f: Front) {
    const top = drawnTop(f)
    if (top === undefined) return
    const ring = walls(f, view.year)
    const edges = ring.flatMap(([s, d], i) => {
      const [S, D] = ring[(i + 1) % ring.length]
      return [world(s, d, 0.2), world(S, D, 0.2), world(s, d, top + 0.3), world(S, D, top + 0.3), world(s, d, 0.2), world(s, d, top + 0.3)]
    })
    const lines = new T.LineSegments(
      new T.BufferGeometry().setFromPoints(edges.map((v) => new T.Vector3(...v))),
      new T.LineBasicMaterial({ color: '#a65032', depthTest: false }),
    )
    lines.renderOrder = 5
    return lines
  }
  // A plain solid per Village building, for finding the one under the pointer and for tinting it.
  // They are never drawn together, and are far cheaper to test than the street itself.
  let solids: T.Mesh[] | undefined
  function solid(f: Front, opacity = 0.42) {
    const top = drawnTop(f)
    if (top === undefined) return
    const ring = walls(f, view.year)
    const n = ring.length
    const points = [0.1, Math.max(top, 2) + 0.3].flatMap((h) => ring.map(([s, d]) => new T.Vector3(...world(s, d, h))))
    const faces = [
      ...ring.flatMap((_, i) => {
        const j = (i + 1) % n
        return [i, j, n + j, i, n + j, n + i]
      }),
      ...T.ShapeUtils.triangulateShape(ring.map(([s, d]) => new T.Vector2(s, d)), []).flatMap((t) => t.map((i) => n + i)),
    ]
    const mesh = new T.Mesh(
      new T.BufferGeometry().setFromPoints(points).setIndex(faces),
      new T.MeshBasicMaterial({ color: '#b3593b', transparent: true, opacity, side: T.DoubleSide, depthWrite: false,
        // Drawn just in front of the walls it covers, and behind anything standing before them.
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
    )
    mesh.userData.building = f.building
    mesh.renderOrder = 4
    return mesh
  }
  let pointed: string | undefined
  let tint: T.Group | undefined
  /** Tint the building pointed at, on the map or in the list. */
  function mark() {
    if (tint) {
      scene.remove(tint)
      dispose(tint)
      tint = undefined
    }
    const f = pointed && view.village ? front(pointed) : undefined
    const parts = f ? [solid(f), outline(f)].filter((part) => !!part) : []
    if (parts.length) scene.add((tint = new T.Group().add(...parts)))
    request()
  }
  function hover(id?: string) {
    if (id === pointed) return
    pointed = id
    if (view) mark()
  }
  let moved: PointerEvent | undefined
  let looking = 0
  function look() {
    looking = 0
    if (!moved || !view?.village) return
    solids ??= record.flatMap((f) => solid(f) ?? [])
    const id = cast(moved).intersectObjects<T.Mesh>(solids, false)[0]?.object.userData.building as string | undefined
    canvas.style.cursor = id ? 'pointer' : ''
    if (id === pointed) return
    hover(id)
    point(id)
  }
  function onMove(e: PointerEvent) {
    // A finger has no hover, and a drag is for looking around.
    if (e.pointerType === 'touch' || e.buttons || !view?.village) return
    moved = e
    if (!looking) looking = requestAnimationFrame(look)
  }
  function onLeave() {
    moved = undefined
    if (!pointed) return
    hover()
    point()
  }
  /** A ray from the eye through the pointer. */
  function cast(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect()
    const ray = new T.Raycaster()
    ray.setFromCamera(
      new T.Vector2(((e.clientX - rect.left) * 2) / width - 1, 1 - ((e.clientY - rect.top) * 2) / height),
      view.walk ? walker.camera : camera,
    )
    return ray
  }
  const byId = new Map(data.buildings.map((b) => [b.id, b]))
  function update(next: View) {
    const initial = !view
    const today = inPeriod(release.geometry, next.year)
    view = next.village && next.year >= first ? next : { ...next, walk: undefined }
    if (view.village && view.year >= first) lay(view.year)
    street?.flood(view.village ? view.water : undefined)
    controls.enabled = !view.walk
    walker.update(view.walk)
    town.visible = today
    around.group.visible = surveyed(view.year)
    // Measured today, so shown today and in no earlier year.
    isle?.show(view.year)
    if (view.scale && !figures) scene.add((figures = figureMesh()))
    if (figures) figures.visible = !!view.scale && view.village
    terrain.visible = true
    for (const layer of historical) {
      layer.mesh.visible = inPeriod(layer, view.year)
      if (layer.mesh.visible && !layer.plan) terrain.visible = false
    }
    for (const { p, post } of evidence) {
      post.visible =
        !today &&
        !view.village &&
        !!recordAt(p, view.year) &&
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
    const f = b && view.village ? frontOfWay(b.id) : undefined
    if (f) {
      // On the street the walls keep their own colours, since the reader stands in front of them.
      const parts = [outline(f), view.walk ? undefined : solid(f, 0.2)].filter((part) => !!part)
      if (parts.length) scene.add((selected = new T.Group().add(...parts)))
    }
    solids = undefined
    mark()
    if (view.walk) {
      tween = undefined
      request()
      return
    }
    pickOut()
    focus(initial)
  }
  /** Picks out the selected building on the island map, in its measured form. */
  function pickOut() {
    const b = view.building ?? byId.get(view.place?.building ?? -1)
    if (selected || !b || view.walk || !surveyed(view.year) || view.place === pool || isFront(b.id)) return
    const list = measured?.(b.id) ?? []
    if (list.length) scene.add((selected = selectedMesh(list)))
  }
  /** The island's measured buildings, once fetched. */
  function island(buildings: IslandBuilding[], find: (way: number) => IslandBuilding[]) {
    if (isle) return
    isle = islandMesh(buildings)
    measured = find
    town.add(isle.group)
    if (!view) return
    isle.show(view.year)
    pickOut()
    request()
  }
  let down: PointerEvent | undefined
  function onDown(e: PointerEvent) {
    down = e.isPrimary && e.button === 0 ? e : undefined
  }
  function onUp(e: PointerEvent) {
    if (
      !down ||
      !(town.visible || street?.group.visible) ||
      Math.hypot(down.clientX - e.clientX, down.clientY - e.clientY) > 5
    )
      return
    down = undefined
    const ray = cast(e)
    // On the street only the street model can be picked. A drag to look around never selects.
    const hit = ray.intersectObjects<T.Mesh>(
      [
        ...(town.visible && !view.walk ? [...(isle?.pick ?? []), ground, landmark?.visible ? landmark : poolOverview] : []),
        ...(street?.group.visible ? street.pick : town.visible ? [streetOverview] : []),
      ],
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
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerleave', onLeave)
  canvas.addEventListener('webglcontextlost', fail)
  return {
    update,
    island,
    hover,
    zoom: (factor: number) =>
      view.walk ? walker.adjust(factor) : fly(controls.target.clone(), camera.zoom * factor),
    reset: () => (view.walk ? walker.reset() : focus()),
    rotate: (angle: number) =>
      view.walk
        ? walker.rotate(angle)
        : fly(
            controls.target.clone(),
            camera.zoom,
            camera.position
              .clone()
              .sub(controls.target)
              .applyAxisAngle(new T.Vector3(0, 1, 0), angle),
          ),
    destroy() {
      walker.dispose()
      observer.disconnect()
      cancelAnimationFrame(frame)
      controls.dispose()
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerleave', onLeave)
      cancelAnimationFrame(looking)
      canvas.removeEventListener('webglcontextlost', fail)
      dispose(scene)
      sun.shadow.dispose()
      shade?.dispose()
      pace.dispose()
      renderer.dispose()
    },
  }
}
