import * as T from 'three'
import { baySurface, type XY } from './water'
import { mapControls, between, bearing, half, tiltRange, type Limits, type Pose } from './controls'
import { marina } from './marina'
import { waterfront } from './waterfront'
import { flightTime, poseOf } from './landmarks'
import { slugOfWay } from './landmark-ways'
import { catalog, placeOf, type LandmarkView } from '@/content/landmark-catalog'
import { occlusion } from './occlusion'
import { pacer } from './pace'
import { figureMesh, islandMesh, selectedMesh, streetMesh, surroundMesh } from './street/mesh'
import { streetCamera } from './street/camera'
import { world } from './street/route'
import { isFront, facing, lotBlock, walls } from './street/outline'
import { front, frontOfWay, record, type Front } from './street/record'
import { appearance } from './street/looks'
import { earlierHeight, nominal } from './street/fronts'
import type { Walk } from './street/stops'
import { geometry, dispose, details, poolModel } from './geometry'
import { eras, type Geography } from './eras'
import { lotLayer, type LotData } from './lots'
import { atPool } from './pool'
import { houseMarks, disposeMarks, type HouseMark } from './house-marks'
import { centre, local, type AtlasData, type Building, type Point } from './geo'
import { places, pool, bay, inPeriod, release, recordAt, type Place } from '@/content/records'
import { first } from '@/content/village'
import { surveyed } from '@/content/streetscape'
import type { IslandBuilding } from '@/content/island'
import { bridgesAt, landAt } from '@/content/island-state'

/** The middle of the Village's two blocks of East Davis Boulevard, where the Village view centres. */
const villagePoint: Point = [-82.45369, 27.92647]
export interface View {
  year: number
  place?: Place
  building?: Building
  /** One of the 24 landmarks, flown to and shown from its view in any year. */
  landmark?: LandmarkView & { id: string }
  village: boolean
  walk?: Walk
  /** A tide-gauge level in feet above NAVD88. Buildings show their modelled depth at that level. */
  water?: number
  /** Debug: stand a 1.8 m person and a 4.5 m car in the street to check the scale. */
  scale?: boolean
  /** False turns off the shading of corners and recesses on the street (`?shade=0`). */
  shade?: boolean
  /** Debug: a camera pose to open on (`?cam=x,z,zoom,bearing,tilt`), in metres and degrees. */
  camera?: number[]
  /** The D. P. Davis and Davis-era houses layer is on (`?layer=houses`). */
  houses?: boolean
  /** The house opened on that layer, to fly to. */
  house?: Point
  /** Today's coastline drawn over an earlier year's land, for comparison (`?compare=1`). */
  compare?: boolean
  /**
   * The lot reading to draw on an earlier island, by index, when lots are on: `at`, and between two
   * readings `next`, whose newly built lots are hatched (src/content/buildout.ts, lotSpanAt).
   */
  lots?: { at: number; next: number }
}
/**
 * The way to the sun, as a unit vector: a mid-morning sun in the east-north-east, 48 degrees up.
 * It lights the east and north walls and the west side of East Davis, and leaves the faces turned
 * from it in shade, so every block reads as a solid. One sun serves the map and the street.
 */
export const sunward = new T.Vector3(0.649, 0.743, -0.162).normalize()
/** The colour the far water and the horizon fade to. */
const haze = '#cfe2e6'
/**
 * The zoom from which trees are drawn in their detailed form. Below it a crown is under twenty
 * pixels wide and the plain form reads the same, at a fraction of the triangles.
 */
const leafy = 7
/** The middle of the houses layer: between the Aegean Avenue houses and 418 Blanca Avenue. */
const housesCentre: Point = [-82.4593, 27.9283]
export function start(
  canvas: HTMLCanvasElement,
  data: AtlasData,
  select: (b: Building | Place) => void,
  fail: () => void,
  /** Called with the Village building under the pointer, or nothing when there is none. */
  point: (building?: string) => void = () => {},
  /** Called when the map turns or tilts: the bearing looked along in degrees from north, and the tilt in radians. */
  turned: (bearing: number, tilt: number) => void = () => {},
  /** Called on the street when a key asks to walk on, with the metres to move along it. */
  stride: (metres: number) => void = () => {},
  /** Called with a landmark's slug when a click lands on a building, pier, runway or court of one. */
  landmarked: (slug: string) => void = () => {},
  /** The dated land of every year (public/geography.json). Without it, earlier years keep the modern ground. */
  geography?: Geography,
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
  const shoreline = data.land.map((ring) => ring.map(local) as XY[])
  const water = baySurface(shoreline, sunward)
  const { terrain, town, ground, poolOverview, streetOverview, greenery } = geometry(data, water.shore)
  // The waterfront, today only: the mapped piers, and docks and boats for atmosphere.
  const docks = water.shore ? marina(data, water.shore) : undefined
  if (docks) town.add(docks.group)
  // And what is painted or laid on the ground there: runway markings, court lines, sand, the basin's walk.
  const shoreside = waterfront(data)
  town.add(shoreside.ground, shoreside.paint)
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
  const walker = streetCamera(canvas, request, stride)
  const mid = new T.Vector3(...world(173, 0))
  // The land of an earlier year, from dated maps, in place of today's ground.
  const past = geography ? eras(geography) : undefined
  if (past) scene.add(past.group)
  // The lot readings, fetched only when a year with one is first shown.
  let lotView: ReturnType<typeof lotLayer> | undefined
  const showLots = () => {
    const on = view && !view.village && past?.group.visible && view.lots
    lotView?.show(on ? view.lots!.at : -1, on ? view.lots!.next : -1)
  }
  const sun = new T.DirectionalLight('#ffeed3', 2.45)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  // Shadows are drawn again only when the view or the scene changes, not for each frame of moving water.
  renderer.shadowMap.autoUpdate = false
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(innerWidth < 750 ? 1024 : 2048)
  sun.shadow.normalBias = 0.45
  sun.shadow.bias = -0.00004
  sun.shadow.camera.near = 500
  sun.shadow.camera.far = 9000
  // The shadow map is moved a whole texel at a time, so shadow edges do not crawl as the map is dragged.
  const across = new T.Vector3(0, 1, 0).cross(sunward).normalize(),
    upward = sunward.clone().cross(across).normalize()
  scene.add(water.mesh, sun.target)
  let neighborhood: T.Mesh | undefined
  let landmark: T.Mesh | undefined
  const [poolX, poolZ] = local(pool.point)
  const detailCenter = new T.Vector3(Infinity, 0, 0)
  const daylight = new T.HemisphereLight('#f3f7fb', '#e8dcc3', 1.5)
  scene.add(terrain, town, daylight, sun)
  const backdrop = new T.Color(haze)
  const mist = new T.Fog(haze, 1, 2)
  scene.background = backdrop
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 20000)
  const host = canvas.parentElement!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let width = 0,
    height = 0,
    frame = 0,
    zoom = 1
  let view: View, selected: T.Object3D | undefined
  // The middle of the view may travel a little way past the shore, and no farther.
  const xs = shoreline.flatMap((ring) => ring.map((p) => p[0])),
    zs = shoreline.flatMap((ring) => ring.map((p) => p[1]))
  const limits: Limits = {
    zoom: [0.45, 64],
    tilt: tiltRange,
    bounds: [Math.min(...xs) - 700, Math.max(...xs) + 700, Math.min(...zs) - 700, Math.max(...zs) + 700],
  }
  /** The pose that looks at a point from a given side: `from` points from the point to the camera. */
  const toward = (from: T.Vector3) => ({
    tilt: Math.acos(T.MathUtils.clamp(from.y / from.length(), -1, 1)),
    turn: Math.atan2(from.x, from.z),
  })
  // A flight carries the camera to a chosen view. Taking hold of the map ends it.
  let flight: { from: Pose; to: Pose; start: number; duration: number } | undefined
  const controls = mapControls(
    canvas,
    limits,
    { x: 0, z: 0, y: 0, zoom: 1, ...toward(new T.Vector3(4900, 4100, 3200)) },
    request,
    () => (flight = undefined),
  )
  const target = new T.Vector3()
  let heads = NaN,
    leans = NaN
  /** Stands the camera where a pose puts it. */
  function stand(p: Pose) {
    // The view is parallel, so the camera only has to stand far enough back that the ground at the
    // foot of the screen is still in front of it, however low the tilt.
    const up = (half / p.zoom) * Math.tan(p.tilt)
    const back = Math.max(2500, up * 1.2 + 900)
    const flat = Math.sin(p.tilt)
    target.set(p.x, p.y, p.z)
    camera.position.set(p.x + back * flat * Math.sin(p.turn), p.y + back * Math.cos(p.tilt), p.z + back * flat * Math.cos(p.turn))
    camera.lookAt(target)
    camera.zoom = p.zoom
    camera.near = 1
    camera.far = back + up + 1500
    camera.updateProjectionMatrix()
    // Haze gathers toward the horizon on a wide, low view. A close or steep view is clear.
    const strength = 0.62 * T.MathUtils.smoothstep(p.tilt, 0.55, 1.36) * T.MathUtils.smoothstep(up, 250, 2600)
    mist.near = back + up * 0.1
    mist.far = back + up * (0.1 + 0.9 / Math.max(strength, 0.0005))
    // The water takes its highlights from an eye a fixed way back, so they look alike at every zoom.
    water.eye(camera.position.clone().sub(target).setLength((7 * half) / p.zoom).add(target))
    const b = bearing(p)
    if (b !== heads || p.tilt !== leans) turned((heads = b), (leans = p.tilt))
  }
  const markers: { item: Place; el: HTMLElement; v: T.Vector3 }[] = places.map((p) => ({
    item: p,
    el: host.querySelector<HTMLElement>('[data-place="' + p.id + '"]')!,
    v: new T.Vector3(local(p.point)[0], 12, local(p.point)[1]),
  }))
  // A place that is one of the 24 landmarks is shown by the landmark's pin on the island map.
  const asLandmark = new Set(catalog.flatMap((l) => placeOf(l) ?? []))
  // The water moves while the map is on screen and the machine keeps up. `tide` is its clock.
  let fresh = true,
    flow = 0,
    tide = 0,
    painted = 0,
    seen = true,
    thrifty = false,
    lull = 2000
  const watcher = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting
    if (seen) drift()
  })
  watcher.observe(canvas)
  /** True when there is water in the view that may move: on the map, in sight, without reduced motion. */
  function afloat() {
    if (!view || view.walk || reduced.matches || document.hidden || !seen) return false
    // Close in over the middle of the island there is no water in the view to move.
    const p = controls.pose
    const span = Math.hypot(half * (width / height), half / Math.max(0.2, Math.cos(p.tilt))) / p.zoom
    return !water.shore || water.shore.toWater(p.x, p.z) < span
  }
  /** True when the last two frames each took too long for the water to be worth moving. */
  const labouring = () => {
    const costs = pace.recent()
    return costs.length >= 2 && Math.min(...costs) > 50
  }
  /** True when the water should be drawn moving: there is some to move, and the machine keeps up. */
  const flowing = () => afloat() && !labouring()
  function drift() {
    flow = 0
    if (!frame) frame = requestAnimationFrame(paint)
  }
  function paint(time: number) {
    frame = 0
    if (!view) return
    // On a slow machine the newest state is drawn once the last frame is done and the page has had
    // its turn, so sliders and keys are not queued behind the drawing.
    if (pace.held()) return request()
    const walk = view.walk
    if (flight) {
      const ratio = T.MathUtils.clamp((time - flight.start) / flight.duration, 0, 1)
      const u = reduced.matches ? 1 : ratio * ratio * (3 - 2 * ratio)
      controls.set(between(flight.from, flight.to, u))
      if (u === 1) flight = undefined
      else request()
    }
    if (!walk && controls.step(time, reduced.matches)) request()
    const pose = controls.pose
    stand(pose)
    if (flowing()) tide += Math.min(0.1, Math.max(0, time - painted) / 1000)
    painted = time
    water.tick(tide)
    if (
      town.visible &&
      camera.zoom >= 6 &&
      !flight &&
      detailCenter.distanceTo(target) > 100
    ) {
      detailCenter.copy(target).setY(0)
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
      fresh = true
    }
    if (landmark) {
      landmark.visible = camera.zoom >= 6
      poolOverview.visible = !landmark.visible
    }
    if (neighborhood) neighborhood.visible = camera.zoom >= 6
    // The ground in view: the frame's half-width, and its half-height stretched by the tilt.
    const span = Math.hypot(half * (width / height), half / Math.max(0.2, Math.cos(pose.tilt))) / camera.zoom
    const aim = walk ? walker.pose(width, height, time, reduced.matches) : target
    if (walk && walker.moving) request()
    // A block from the boulevard, roofs are drawn only when the map is close enough to show them.
    // Trees are drawn in full where they can be told apart: on a close map, and near the eye on the street.
    // A machine that needs more than 70 ms for each of two frames of a close map keeps the plain trees.
    const costs = pace.recent()
    if (!walk && camera.zoom >= leafy && costs.length >= 2 && Math.min(...costs) > 70) thrifty = true
    const fine = camera.zoom >= leafy && !thrifty
    if (around.group.visible && around.detail(!walk && camera.zoom >= 3, !!walk || fine, walk ? walker.camera.position : target, walk ? 240 : span)) fresh = true
    if (isle?.group.visible) isle.detail(!walk && camera.zoom >= 3, target, span)
    if (greenery.detail(walk ? true : fine, walk ? walker.camera.position : target, walk ? 240 : span)) fresh = true
    const close = view.village
      ? view.year >= first
      : town.visible && camera.zoom >= 4 && aim.distanceTo(mid) < 800
    if (close) lay(view.year)
    if (street) street.group.visible = close
    streetOverview.visible = !close
    const shadow = sun.shadow.camera
    // The shadow map covers the ground in view, in steps, so that zooming does not make its edges swim.
    const wanted = walk ? 43 : Math.min(3300, span * 1.08)
    const extent = walk ? wanted : Math.pow(2, Math.ceil(Math.log2(wanted) * 3) / 3)
    const texel = (2 * extent) / sun.shadow.mapSize.x
    const lit = aim.clone()
    if (!walk) {
      const a = lit.dot(across),
        u = lit.dot(upward)
      lit.addScaledVector(across, Math.round(a / texel) * texel - a).addScaledVector(upward, Math.round(u / texel) * texel - u)
    }
    if (shadow.right !== extent) {
      shadow.left = shadow.bottom = -extent
      shadow.top = shadow.right = extent
      shadow.updateProjectionMatrix()
    }
    sun.target.position.copy(lit)
    sun.position.copy(lit).addScaledVector(sunward, 4600)
    daylight.intensity = walk ? 2.2 : 1.5
    // On the street: a warm low-angle sun, a cool sky and light bounced up from pale paving.
    daylight.color.set(walk ? '#eef4ff' : '#f3f7fb')
    daylight.groundColor.set(walk ? '#f6ead4' : '#e8dcc3')
    sun.color.set(walk ? '#ffe6bf' : '#ffeed3')
    sun.intensity = walk ? 2.3 : 2.45
    // Shadow edges soften with distance from what casts them.
    sun.shadow.radius = walk ? 2.6 : 1.5
    sun.shadow.normalBias = walk ? 0.092 : Math.min(0.45, 0.06 + texel * 0.9)
    sun.shadow.bias = walk ? -0.000014 : -0.00004
    scene.background = walk ? walker.sky : backdrop
    scene.fog = walk ? walker.fog : mist
    if (walk) water.eye(walker.camera.position)
    renderer.shadowMap.needsUpdate = fresh
    fresh = false
    // On the street, on a screen wide enough to carry it, corners and recesses are shaded.
    // It waits until a plain frame has been timed and found quick, and a machine that then needs
    // more than a quarter of a second for each of two shaded frames goes without.
    const shadeable = !!walk && view.shade !== false && width >= 750
    const shaded = shadeable && pace.mayShade()
    unshaded = shadeable && !shaded
    if (shaded) {
      if (!shade) {
        shade = occlusion(renderer, scene, walker.camera)
        shade.resize(width, height, renderer.getPixelRatio())
      }
      shade.render()
    } else renderer.render(scene, walk ? walker.camera : camera)
    pace.drawn(shaded)
    if (!flow && afloat()) {
      // Two slow frames in a row still the water. They may have been a hitch and not the machine,
      // so one frame is tried again after a pause, and the pause doubles each time up to a minute.
      if (labouring()) flow = window.setTimeout(drift, (lull = Math.min(60000, lull * 2)))
      else {
        lull = 2000
        flow = window.setTimeout(drift, 30)
      }
    }
    if (walk) {
      for (const { el } of markers) el.hidden = true
      for (const el of host.querySelectorAll<HTMLElement>('[data-tag]')) el.hidden = true
      placeLandmarks()
      placeDots()
      return
    }
    const shown: DOMRect[] = []
    for (const { item, el, v } of markers) {
      const projected = v.clone().project(camera)
      const x = ((projected.x + 1) * width) / 2,
        y = ((1 - projected.y) * height) / 2
      const active = view.place === item
      // Once any record is open, the labels stand aside for the view. The Village keeps its map clean:
      // only the building selected and the one pointed at are named.
      const eligible = view.village
        ? item.district && active
        : (!item.district || item === bay || camera.zoom > 5) && (active || view.houses || !asLandmark.has(item))
      el.hidden =
        !recordAt(item, view.year) ||
        !eligible ||
        !!view.building ||
        !!view.landmark ||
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
    placeSpot()
    placeHouses()
    placeTags()
    placeLandmarks()
    placeDots()
  }
  /**
   * The pin of a directory place that is not one of the site's own (`?place=<slug>` from /places):
   * one marker over its cited point, shown while it is selected.
   */
  function placeSpot() {
    const el = host.querySelector<HTMLElement>('[data-spot]')
    if (!el) return
    const p = view?.place
    if (!p || view?.walk || places.includes(p)) {
      el.hidden = true
      return
    }
    const projected = new T.Vector3(local(p.point)[0], 12, local(p.point)[1]).project(camera)
    const x = ((projected.x + 1) * width) / 2,
      y = ((1 - projected.y) * height) / 2
    el.hidden = x < 6 || x > width - 6 || y < 20 || y > height - 10
    el.style.top = y + 'px'
    el.style.left = Math.min(Math.max(x, 8 + el.offsetWidth / 2), width - el.offsetWidth / 2 - 8) + 'px'
    el.style.setProperty('--stem', '0px')
  }
  // The landmark pins are placed again only when the view, the frame or the pins themselves change.
  let pinned = ''
  const labelWidths = new Map<string, number>()
  /** How far apart, in pixels, an event pin stands from a pin at the same spot. */
  const eventGap = 26
  /** The zoom from which every landmark is labelled, and the directory's other places are drawn. */
  const placeZoom = 3.4
  const villageAt = local(villagePoint)
  /** Where the landmark and event pins stand on the screen, as placeLandmarks last placed them. */
  let pinsAt: [number, number][] = []
  /**
   * Stands each landmark pin over its point and decides which carry a label. The island-wide view
   * labels only the few anchors; closer in, the featured landmarks; close up, all of them. The open,
   * hovered or searched-for landmarks are always labelled. A label that would overlap another is
   * left off: the dot stays.
   */
  function placeLandmarks() {
    const pins = [...host.querySelectorAll<HTMLElement>('[data-lm-pin], [data-event-pin], [data-story-pin]')]
    const p = controls.pose
    const key = [p.x, p.z, p.zoom, p.turn, p.tilt, width, height, !!view?.walk, !!view?.village, !!view?.houses, pins.map((el) => el.className + el.dataset.match).join()].join('|')
    if (key === pinned) return
    pinned = key
    const level = camera.zoom < 1.7 ? 1 : camera.zoom < placeZoom ? 2 : 3
    const taken: [number, number, number, number][] = []
    const order = (el: HTMLElement) => (el.dataset.active === '1' ? 0 : el.dataset.hovered === '1' ? 1 : Number(el.dataset.rank) + 1)
    const placed: { el: HTMLElement; left: number; top: number }[] = []
    const hidden = (el: HTMLElement) =>
      !view || !!view.walk || el.dataset.state === 'unbuilt' || el.dataset.ground === 'water' || el.dataset.match === '0'
    const spot = new Map<HTMLElement, [number, number]>()
    for (const el of pins) {
      if (hidden(el)) continue
      const [x, z] = local([Number(el.dataset.lon), Number(el.dataset.lat)])
      const projected = new T.Vector3(x, 8, z).project(camera)
      spot.set(el, [((projected.x + 1) * width) / 2, ((1 - projected.y) * height) / 2])
    }
    // An event recorded at a landmark's spot (the Coliseum fire at the Coliseum, the landings at the
    // airport) stands just beside it on the screen, so each can be seen and pointed at; landmarks
    // keep their places. A story's pin then stands beside its landmark or event, up and to the left
    // where it has the same point. Done before the order below, so pointing at a pin never moves it.
    const settled = [...spot].filter(([el]) => el.dataset.lmPin !== undefined).map(([, at]) => at)
    const beside = (kind: 'eventPin' | 'storyPin', away: [number, number]) => {
      for (const el of pins) {
        const at = spot.get(el)
        if (!at || el.dataset[kind] === undefined) continue
        for (let pass = 0; pass < 3; pass++) {
          const near = settled.find(([l, t]) => Math.hypot(at[0] - l, at[1] - t) < eventGap - 0.5)
          if (!near) break
          const dx = at[0] - near[0],
            dy = at[1] - near[1],
            d = Math.hypot(dx, dy)
          const [ux, uy] = d > 0.5 ? [dx / d, dy / d] : away
          at[0] = near[0] + ux * eventGap
          at[1] = near[1] + uy * eventGap
        }
        settled.push(at)
      }
    }
    beside('eventPin', [Math.SQRT1_2, -Math.SQRT1_2])
    beside('storyPin', [-Math.SQRT1_2, -Math.SQRT1_2])
    for (const el of pins.sort((a, b) => order(a) - order(b))) {
      const [left, top] = spot.get(el) ?? [-1, -1]
      const out = !spot.has(el) || left < 6 || left > width - 6 || top < 6 || top > height - 6
      el.style.visibility = out ? 'hidden' : 'visible'
      if (out) continue
      el.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`
      // Every dot keeps its little room first, so no label is drawn over one.
      taken.push([left - 7, top - 7, left + 7, top + 7])
      placed.push({ el, left, top })
    }
    pinsAt = placed.map(({ left, top }) => [left, top])
    for (const { el, left, top } of placed) {
      const forced = el.dataset.active === '1' || el.dataset.hovered === '1'
      let labelled = forced || el.dataset.filtered === '1' || Number(el.dataset.rank) <= level
      if (labelled) {
        // A lost or active pin sets its label in another face, so its width is kept by class.
        const kind = (el.dataset.lmPin ?? el.dataset.eventPin ?? el.dataset.storyPin ?? '') + el.className
        let w = labelWidths.get(kind)
        if (w === undefined) {
          const measured = el.querySelector<HTMLElement>('.lmPinLabel')?.offsetWidth ?? 0
          w = measured > 0 ? measured + 4 : 120
          if (measured > 0) labelWidths.set(kind, w)
        }
        // The label stands to the right of its dot, or to the left where the right is taken or near the edge.
        const right: [number, number, number, number] = [left + 8, top - 16, left + 14 + w, top + 16]
        const leftSide: [number, number, number, number] = [left - 14 - w, top - 16, left - 8, top + 16]
        const free = (box: number[]) => box[0] > 4 && box[2] < width - 64 && box[1] > 14 && box[3] < height - 8 && !taken.some((r) => r[0] < box[2] && r[2] > box[0] && r[1] < box[3] && r[3] > box[1])
        const box = free(right) ? right : free(leftSide) ? leftSide : forced ? right : undefined
        if (box) {
          taken.push(box)
          el.dataset.flip = box === leftSide ? '1' : '0'
        } else labelled = false
      }
      el.dataset.labelled = labelled ? '1' : '0'
    }
  }
  /** Stands the Village's two name tags, for the building selected and the one pointed at, over their roofs. */
  function placeTags() {
    for (const el of host.querySelectorAll<HTMLElement>('[data-tag]')) {
      const f = el.dataset.building && view?.village ? front(el.dataset.building) : undefined
      const top = f && drawnTop(f)
      if (!f || top === undefined) {
        el.hidden = true
        continue
      }
      const ring = plan(f)
      const s = ring.reduce((sum, [a]) => sum + a, 0) / ring.length,
        d = ring.reduce((sum, [, b]) => sum + b, 0) / ring.length
      const projected = new T.Vector3(...world(s, d, top + 0.5)).project(camera)
      const x = ((projected.x + 1) * width) / 2,
        y = ((1 - projected.y) * height) / 2
      el.hidden = x < 6 || x > width - 6 || y < 20 || y > height - 10
      el.style.left = T.MathUtils.clamp(x, 8 + el.offsetWidth / 2, width - el.offsetWidth / 2 - 8) + 'px'
      el.style.top = y + 'px'
      el.style.setProperty('--stem', '0px')
    }
  }
  /** Stands each house pin over its parcel centre, and hides those out of view. */
  function placeHouses() {
    host.dataset.near = camera.zoom >= 2.4 ? 'true' : 'false'
    for (const el of host.querySelectorAll<HTMLElement>('[data-house]')) {
      const [x, z] = local([Number(el.dataset.lon), Number(el.dataset.lat)])
      const projected = new T.Vector3(x, 1, z).project(camera)
      const left = ((projected.x + 1) * width) / 2,
        top = ((1 - projected.y) * height) / 2
      const out = !view?.houses || !!view.walk || left < 4 || left > width - 4 || top < 4 || top > height - 4
      el.style.visibility = out ? 'hidden' : 'visible'
      el.style.left = left + 'px'
      el.style.top = top + 'px'
    }
  }
  /**
   * Stands each of the directory's small place dots over its point. They are shown only once the map
   * is close (the zoom at which every landmark is labelled), so the island-wide view stays clear; a
   * dot the page marks `data-always` (its place open, pointed at, or found by a search) shows at
   * any distance. A dot the list's category or search leaves out is hidden. A place recorded at a
   * landmark's point (a swim school at the pool) stands just beside that pin on the screen, on the
   * side away from the events, so both can be pointed at; its recorded point is unchanged.
   */
  function placeDots() {
    const close = camera.zoom >= placeZoom
    // Over East Davis, close enough to tell its storefronts apart, the map offers the Village view
    // (atlas.tsx shows its chip while the stage says so). From 1925, the Village's first year.
    const p = controls.pose
    const over = !!view && !view.village && !view.walk && view.year >= first && camera.zoom >= 3 && Math.hypot(p.x - villageAt[0], p.z - villageAt[1]) < 420
    host.dataset.village = over ? 'near' : 'far'
    for (const el of host.querySelectorAll<HTMLElement>('[data-place-dot]')) {
      if (!view || view.walk || view.village || el.dataset.match === '0' || (!close && el.dataset.always !== '1')) {
        el.style.visibility = 'hidden'
        continue
      }
      const [x, z] = local([Number(el.dataset.lon), Number(el.dataset.lat)])
      const projected = new T.Vector3(x, 2, z).project(camera)
      let left = ((projected.x + 1) * width) / 2,
        top = ((1 - projected.y) * height) / 2
      const gap = eventGap - 4
      for (let pass = 0; pass < 3; pass++) {
        const near = pinsAt.find(([l, t]) => Math.hypot(left - l, top - t) < gap - 0.5)
        if (!near) break
        const dx = left - near[0],
          dy = top - near[1],
          d = Math.hypot(dx, dy)
        const [ux, uy] = d > 0.5 ? [dx / d, dy / d] : [-Math.SQRT1_2, Math.SQRT1_2]
        left = near[0] + ux * gap
        top = near[1] + uy * gap
      }
      const out = left < 6 || left > width - 6 || top < 6 || top > height - 6
      el.style.visibility = out ? 'hidden' : 'visible'
      el.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`
    }
  }
  /** Asks for a frame, with its shadows drawn afresh. */
  function request() {
    fresh = true
    if (!frame) frame = requestAnimationFrame(paint)
  }
  /** Carries the camera to a pose, or puts it there at once. */
  function fly(to: Pose, instant = false, duration = 850) {
    const goal = { ...to, zoom: T.MathUtils.clamp(to.zoom, limits.zoom[0], limits.zoom[1]), tilt: T.MathUtils.clamp(to.tilt, limits.tilt[0], limits.tilt[1]) }
    if (instant) {
      flight = undefined
      controls.set(goal)
    } else flight = { from: controls.pose, to: goal, start: performance.now(), duration }
    request()
  }
  /** The view being flown to, or the one the camera is settling on. */
  const heading = () => flight?.to ?? controls.goal
  function focus(instant = false) {
    const { place, building, village } = view
    if (view.camera?.length === 5 && view.camera.every(Number.isFinite)) {
      const [x, z, zoomed, degrees, tilt] = view.camera
      return fly({ x, z, y: 0, zoom: zoomed, turn: (-degrees * Math.PI) / 180, tilt: (tilt * Math.PI) / 180 }, true)
    }
    // A house opened on the houses layer is flown to; with none open, the layer frames the houses.
    const framesHouses = view.houses && !place && !building && (view.house || !view.landmark)
    if (framesHouses) {
      const [x, z] = local(view.house ?? housesCentre)
      const span = view.house ? 170 : 1500
      const direction = view.house ? new T.Vector3(0.76, 0.95, 0.77) : width < 650 ? new T.Vector3(0.26, 1.45, 1) : new T.Vector3(1.1, 1.5, 0.9)
      fly({ x, y: 0, z, zoom: Math.min(2400 / span, (2400 * width) / height / span), ...toward(direction) }, instant)
      return
    }
    // A landmark is shown from its own chosen view, in any year, and the camera takes its time getting there.
    const mark = !village && !place && !building ? view.landmark : undefined
    // In an earlier year there are no buildings to frame, so the view widens to show the island round it.
    if (mark) return fly(poseOf(inPeriod(release.geometry, view.year) ? mark : { ...mark, span: Math.max(mark.span * 4, 1200), tilt: 45 }, width, height), instant, flightTime)
    let point: Point = village ? villagePoint : [-82.4551, 27.9226]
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
      const at = new T.Vector3(...world(s, side * d, h * 0.35))
      const offset = new T.Vector3(...world(s + 7, side * (d - 20), 12)).sub(at)
      fly({ x: at.x, y: at.y, z: at.z, zoom: Math.min(45, (2400 * width) / height / 48), ...toward(offset) }, instant)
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
    fly({ x, y: poolView ? 3.1 : 0, z, zoom: fit, ...toward(direction) }, instant)
  }
  function resize() {
    width = host.clientWidth
    height = host.clientHeight
    if (!width || !height) return
    const aspect = width / height
    camera.top = half
    camera.bottom = -half
    camera.left = -half * aspect
    camera.right = half * aspect
    zoom = width < 650 ? Math.min(0.53, aspect * 0.88) : Math.min(0.91, aspect * 0.584)
    limits.zoom[0] = Math.min(0.45, zoom * 0.75)
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65))
    renderer.setSize(width, height, false)
    shade?.resize(width, height, renderer.getPixelRatio())
    if (!view) return
    // Opening a building narrows the map while the camera is on its way there: let it carry on.
    focus(!flight)
    // Resizing clears the canvas, so it is drawn again before the browser shows it.
    cancelAnimationFrame(frame)
    paint(performance.now())
  }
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
    return a.height?.value ?? (a.shown === 'earlier' ? earlierHeight : nominal)
  }
  /** The ground plan drawn for a Village building in the year shown: a plain lot block for an earlier one. */
  function plan(f: Front) {
    const ring = walls(f, view.year)
    return appearance(f.building, view.year).shown === 'earlier' ? lotBlock(ring) : ring
  }
  /** Lines round a Village building at the ground and at the height it is drawn. */
  function outline(f: Front) {
    const top = drawnTop(f)
    if (top === undefined) return
    const ring = plan(f)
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
    const ring = plan(f)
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
  function cast(e: { clientX: number; clientY: number }) {
    const rect = canvas.getBoundingClientRect()
    const ray = new T.Raycaster()
    ray.setFromCamera(
      new T.Vector2(((e.clientX - rect.left) * 2) / width - 1, 1 - ((e.clientY - rect.top) * 2) / height),
      view?.walk ? walker.camera : camera,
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
    // On the island atlas an earlier year stands on its own dated land, never on today's. The
    // Village keeps today's ground under its street, which is dated building by building.
    const land = past && !today && !view.village ? landAt(view.year) : null
    past?.show(land, land ? bridgesAt(view.year) : [], !!view.compare)
    showLots()
    terrain.visible = !land
    // The depth of the water is read from today's shore, so an earlier shore is given open water.
    water.coast(terrain.visible)
    town.visible = today
    around.group.visible = surveyed(view.year)
    // Measured today, so shown today and in no earlier year.
    isle?.show(view.year)
    if (view.scale && !figures) scene.add((figures = figureMesh()))
    if (figures) figures.visible = !!view.scale && view.village
    for (const { p, post } of evidence) {
      post.visible =
        !today &&
        !view.village &&
        !!recordAt(p, view.year) &&
        (!view.place || view.place === p)
    }
    markers.forEach(({ v, item }) => {
      if (!item) return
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
      flight = undefined
      request()
      return
    }
    pickOut()
    // The year moves through time without moving the camera: the reader keeps looking where they were.
    // Only a new selection, or a selection crossing between today's close view and the wider view of
    // an earlier island, frames the view again.
    // The houses layer is a switch like the others: turning it on or off leaves the camera where it is.
    // Opening or closing a house moves it.
    const selection = view.place || view.building || view.landmark || view.house
    const now = view.house || view.village || !selection ? 0 : inPeriod(release.geometry, view.year)
    const aim = JSON.stringify([view.house, view.place?.id, view.building?.id, view.camera, view.landmark?.id, now])
    if (initial || aim !== aimed) focus(initial)
    aimed = aim
  }
  let aimed = ''
  let rings: T.Group | undefined
  /** The houses layer's ground rings: one per house shown, a dashed ghost for one that is gone. */
  function houses(list: HouseMark[]) {
    if (rings) {
      scene.remove(rings)
      disposeMarks(rings)
      rings = undefined
    }
    if (list.length) scene.add((rings = houseMarks(list)))
    request()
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
      !view ||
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
      : places.find((p) => p.building === id || p.areas?.includes(id))
    // A wing, hangar, clubhouse, runway or court of a landmark opens the landmark.
    const mark = !target && !view.village && !view.houses ? slugOfWay(id) : undefined
    if (mark) landmarked(mark)
    else if (target ?? byId.get(id)) select((target ?? byId.get(id))!)
  }
  /** A double click flies to the point under it, and closer. */
  function onDouble(e: MouseEvent) {
    if (!view || view.walk) return
    e.preventDefault()
    const hit = cast(e).intersectObjects<T.Mesh>(
      [...(town.visible ? [...(isle?.pick ?? []), ground, streetOverview] : []), terrain, water.mesh],
      false,
    )[0]
    if (!hit) return
    const to = heading()
    // The ground point that stands where the clicked point does on the screen.
    const lean = Math.max(0, hit.point.y) * Math.tan(to.tilt)
    fly(
      { ...to, x: hit.point.x - lean * Math.sin(to.turn), z: hit.point.z - lean * Math.cos(to.turn), y: 0, zoom: Math.max(to.zoom * 2.2, 2.2) },
      false,
      700,
    )
  }
  /** 0 or Home goes back to the opening view. */
  function onKey(e: KeyboardEvent) {
    if (!view || view.walk || e.altKey || e.ctrlKey || e.metaKey) return
    if (e.key !== '0' && e.key !== 'Home') return
    e.preventDefault()
    focus()
  }
  const woken = () => {
    if (!document.hidden) drift()
  }
  /** Eases the map to a changed view, from wherever it is bound. */
  function ease(change: (p: Pose) => Pose) {
    const from = heading()
    flight = undefined
    controls.aim(change(from))
  }
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerleave', onLeave)
  canvas.addEventListener('dblclick', onDouble)
  canvas.addEventListener('keydown', onKey)
  canvas.addEventListener('webglcontextlost', fail)
  document.addEventListener('visibilitychange', woken)
  reduced.addEventListener('change', request)
  return {
    update,
    houses,
    /** The landmark pins changed: their year, filter, hover or selection. */
    pins: () => {
      pinned = ''
      if (!frame) frame = requestAnimationFrame(paint)
    },
    island,
    /** The lot readings, once fetched. */
    lots(data: LotData) {
      if (lotView) return
      lotView = lotLayer(data)
      scene.add(lotView.group)
      showLots()
      request()
    },
    hover,
    zoom: (factor: number) => {
      if (!view) return
      if (view.walk) walker.adjust(factor)
      else ease((p) => ({ ...p, zoom: p.zoom * factor }))
    },
    reset: () => {
      if (!view) return
      if (view.walk) walker.reset()
      else focus()
    },
    rotate: (angle: number) => {
      if (!view) return
      if (view.walk) walker.rotate(angle)
      else ease((p) => ({ ...p, turn: p.turn + angle }))
    },
    /** Turns the map to face north, keeping its place and tilt. */
    north: () => {
      if (!view || view.walk) return
      ease((p) => ({ ...p, turn: Math.round(p.turn / (2 * Math.PI)) * 2 * Math.PI }))
    },
    destroy() {
      walker.dispose()
      controls.dispose()
      observer.disconnect()
      watcher.disconnect()
      cancelAnimationFrame(frame)
      clearTimeout(flow)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('dblclick', onDouble)
      canvas.removeEventListener('keydown', onKey)
      cancelAnimationFrame(looking)
      canvas.removeEventListener('webglcontextlost', fail)
      document.removeEventListener('visibilitychange', woken)
      reduced.removeEventListener('change', request)
      if (rings) disposeMarks(rings)
      dispose(scene)
      water.dispose()
      greenery.dispose()
      around.dispose()
      docks?.dispose()
      sun.shadow.dispose()
      shade?.dispose()
      pace.dispose()
      renderer.dispose()
    },
  }
}
