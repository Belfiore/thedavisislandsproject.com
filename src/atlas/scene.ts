import * as T from 'three'
import { baySurface, shoreField, waterLevel, type XY } from './water'
import { mapControls, between, bearing, clampPose, half, orbit, pan, strayed, tiltRange, type Limits, type Pose } from './controls'
import { marina } from './marina'
import { waterfront } from './waterfront'
import { fields, mown } from './fields'
import { southEnd } from './south-end'
import { airport } from './airport-ground'
import { flightTime, poseOf } from './landmarks'
import { slugOfWay } from './landmark-ways'
import { catalog, placeOf, type LandmarkView } from '@/content/landmark-catalog'
import { occlusion } from './occlusion'
import { allowance, allowanceFor, budget, type Budget } from './budget'
import { fewer } from './fewer'
import { roofsRemote } from './street/roofs-remote'
import { pageCache, type Box } from './page'
import { mayDraw, pacer } from './pace'
import { meter, overlay, type Stage } from './perf'
import { fixedSun, rig, type Rig } from './light'
import { sunAt, sunVector, type Sun } from './sky'
import { clock } from './clock'
import { again } from './again'
import { atlasLoop } from './loop'
import { boatAway } from './day-rhythm'
import { adrift } from './life/paddlers'
import { nightOf } from './day-clock'
import { lampGlow } from './lamps'
import { shopLamps } from './street/fronts'
import { alight } from './street/hospital'
import { present } from '../content/village'
import { islandLife, type IslandLife } from './life'
import { graph } from './life/planned'
import { streetLife } from './life/traffic'
import { simClock, stride as clockStride } from './life/schedule'
import { waterLife, type FarWater } from './life/waterways'
import { airLife } from './life/airways'
import { shipLife } from './life/shipping'
import { boatExits, portScene, type Port, type PortData } from './port'
import type { FarData } from './far-city'
import { farRings, farShore, farTop, type FarShore } from './far-shore'
import { bridgeMesh } from './bridges'
import { bayshoreMesh } from './bayshore'
import { basins } from './street/basins'
import { helipads } from './street/surround'
import { levels, lookEvery, nextFrame, startFor, tierOf } from './quality'
import { governor, measureDisplay, ratioFor, type Motion } from './governor'
import { covers, extentAfoot, extentFor, margin, serves, type Cast, type Trodden } from './shadow-frame'
import { bared, disposeSurfaces, grained, shared as surfaces, nowadays } from './surface'
import { beside, breeze, clearOf, flora, grove, leavesNight, leavesReady } from './flora'
import { shoulderGLSL } from './tone'
import { figureMesh, islandMesh, poolMesh, selectedMesh, sender, signLight, streetMesh, surroundMesh } from './street/mesh'
import { streetCamera } from './street/camera'
import { world } from './street/route'
import { isFront, facing, lotBlock, walls } from './street/outline'
import { front, frontOfWay, record, type Front } from './street/record'
import { appearance } from './street/looks'
import { earlierHeight, nominal } from './street/fronts'
import type { Walk } from './street/stops'
import { breathe } from './breathe'
import { geometry, dispose, details, poolModel, undergrowth } from './geometry'
import { unpaved } from './mainstreet'
import { afar, bedding, hedgerows, lawned, yards, type GroundTiles } from './yards'
import { amongRocks, landward, presentLand, presentShore, rooted, shoreToday, thicket, trimmer } from './shore'
import { headsOf, poles } from './poles'
import { castInto, inView, packed, patched } from './patches'
import { courtPlants, kerbside } from './street/villa-de-leon'
import { eras, type Geography } from './eras'
import { lotLayer, type LotData } from './lots'
import { swimAt, swimCircuit, swimLandIds, swimShown, figureLong, lap } from './wainwright'
import { disposeSwim, swimFigure } from './wainwright-mesh'
import { atPool } from './pool'
import { houseMarks, disposeMarks, type HouseMark } from './house-marks'
import { centre, local, type AtlasData, type Building, type Point } from './geo'
import { phoneQuery } from './phone'
import { places, pool, bay, inPeriod, release, recordAt, type Place } from '@/content/records'
import { first } from '@/content/village'
import { surveyed } from '@/content/streetscape'
import type { IslandBuilding } from '@/content/island'
import type { Grounds, Lamps } from '@/content/grounds'
import type { Grove } from '@/content/scene'
import type { Bridges } from '@/content/bridges'
import { bridgesAt, landAt } from '@/content/island-state'
import villagePools from '@/content/village-pools.generated.json'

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
  /** Island Stories are on (`?stories=0` hides them), including the 1926 swimmer. */
  stories?: boolean
}
/**
 * The way to the sun when the atlas is given no time of day, as a unit vector: a mid-morning sun
 * in the east-north-east, 48 degrees up (light.ts). One sun serves the map and the street.
 */
export const sunward = new T.Vector3(...sunVector(fixedSun))
// The picture is fitted to the screen by the atlas's own curve, which leaves surveyed colours
// alone (tone.ts). three.js keeps one empty curve for the purpose.
T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', shoulderGLSL)
/** How far the sun must move before the shadows are drawn again and the light re-aimed, in degrees. */
const sunStep = 0.2
/**
 * The zoom from which trees are drawn in their detailed form. Below it a crown is under twenty
 * pixels wide and the plain form reads the same, at a fraction of the triangles.
 */
const leafy = 7
/** The middle of the houses layer: between the Aegean Avenue houses and 418 Blanca Avenue. */
const housesCentre: Point = [-82.4593, 27.9283]
/**
 * What the scene is made from that needs no canvas: the shore, the ground, the docks, the south end
 * and the Village's surroundings. It is made before `start`, a piece to a task (breathe.ts), so that
 * the page answers a press between two pieces. Nothing is returned once `live` says the page has gone.
 */
export async function prepare(data: AtlasData, live: () => boolean) {
  const made: (() => void)[] = []
  /** Ends the task. False, with what was made let go, where the page has gone meanwhile. */
  const next = async () => {
    await breathe()
    if (live()) return true
    for (const letGo of made) letGo()
    return false
  }
  if (!(await next())) return
  const shoreline = data.land.map((ring) => ring.map(local) as XY[])
  // Today the island is drawn on its measured shore; earlier years, and the Village in them, keep the old outline (shore.ts).
  const water = baySurface(shoreline, sunward, presentShore)
  made.push(() => water.dispose())
  if (!(await next())) return
  const shore = shoreToday()
  if (shore) made.push(() => shore.dispose())
  if (!(await next())) return
  const current = shore ? { ...data, land: presentLand } : data
  const trim = shore && water.present ? trimmer(water.present) : undefined
  const ground = geometry(data, trim)
  made.push(() => {
    dispose(ground.terrain)
    dispose(ground.town)
  })
  if (!(await next())) return
  // The waterfront, today only: the mapped piers, and docks and boats for atmosphere.
  const docks = water.present ? marina(current, water.present) : undefined
  if (docks) made.push(() => docks.dispose())
  if (!(await next())) return
  // And what is painted or laid on the ground there: runway markings, court lines, sand, the basin's walk.
  // What it lays along the shore line goes by the old one: today's has its own.
  const shoreside = waterfront(shore ? { ...data, land: [] } : data, false)
  made.push(() => {
    dispose(shoreside.ground)
    dispose(shoreside.paint)
  })
  // What stands and lies about at the south end, from the boat ramp to the yard of the yacht club: today only, with the rest of the town.
  const south = southEnd()
  made.push(() => south.dispose())
  if (!(await next())) return
  // Around the Village, today only: City outlines at their lidar heights, and the lidar's tree crowns.
  // Its houses are built once, before the pools of the island have arrived, so the few beside them come first.
  basins(villagePools)
  const around = surroundMesh(true)
  made.push(() => around.dispose())
  if (!(await next())) return
  return { shoreline, water, shore, current, trim, ground, docks, shoreside, south, around }
}

export function start(
  canvas: HTMLCanvasElement,
  data: AtlasData,
  prepared: NonNullable<Awaited<ReturnType<typeof prepare>>>,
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
  /**
   * Debug: `level` holds one level of the quality ladder (`?atlaslevel=N`), for measuring it.
   * `flow` (`?atlasflow=1`) draws what moves by itself moving on a machine with no graphics card, which holds it still otherwise (`calm`).
   * `minute` is told the instant whenever a frame drawn for a time of day shows another minute
   * from the last, and whether the clock is following the real time: the time beside the slider.
   * `found` is called when the graphics card, once lost, is back and the map is drawn again.
   * `perf` shows the measurements over the map (`?perf=1`, perf.ts).
   */
  options: { level?: number; flow?: boolean; minute?: (at: number, live: boolean) => void; found?: () => void; perf?: boolean } = {},
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false })
  renderer.toneMapping = T.CustomToneMapping
  const gl = renderer.getContext() as WebGL2RenderingContext
  // How much is drawn: a level chosen from the card's name, then moved by what its frames cost (quality.ts).
  const card = gl.getExtension('WEBGL_debug_renderer_info')
  const held = options.level !== undefined
  const tier = tierOf(String(gl.getParameter(card ? card.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? ''), matchMedia('(pointer: coarse)').matches)
  /** True where WebGL is drawn on the processor: such a machine is sent one frame at a time (pace.ts). */
  const software = tier === 'software'
  const quality = governor({ levels: levels.length, start: held ? options.level! : startFor(tier), pinned: held })
  let level = levels[quality.level]
  // The measurements, only when the address asks for them (perf.ts).
  /** The time a frame may spend building what a view has newly come to: one allowance for all of it (budget.ts). */
  const building = budget()
  const perf = options.perf ? meter(renderer, () => ({ built: building.told, level: quality.level, scale: drawnRatio / restRatio, pixelRatio: Math.round(drawnRatio * 100) / 100, antialias: renderer.getContextAttributes()?.antialias ?? null, aim: Math.round(quality.aim('camera') * 10) / 10 })) : undefined
  /** The device pixels to a CSS pixel that a picture at rest is drawn with: what the level allows, by ratio and by count. What is drawn in detail goes by this, so a picture drawn smaller while it moves keeps every plant and every line. */
  let restRatio = 1
  /** The device pixels to the CSS pixel the last picture was drawn with, which is fewer than the canvas has while the picture moves on a slow card. */
  let drawnRatio = 1
  const lesser = fewer(renderer)
  /** True once the card has finished a frame. */
  let landed = false,
    readied = 0,
    // Whether the island's houses and ground have been on the screen. The first picture of them is the one for a view from afar.
    seenPlain = false
  /** What is shown of the scene, for the renderer to make shaders ready for: it would do so for all that is hidden as well. */
  const insight = { traverse: (each: (o: T.Object3D) => void) => scene.traverseVisible(each), traverseVisible() {} }
  // The first picture is drawn without the atlas's surfaces: their shader is compiled after that picture, not in front of it.
  bared(true)
  grained(level.grain)
  canvas.dataset.level = String(quality.level)
  // Tells when the card has finished a frame: the first picture, and on a machine with no card every one (pace.ts).
  const pace = pacer(gl, () => {
    const first = !landed
    landed = true
    // What is made ready ahead of need waits for the first picture to be finished, and is not made beside it.
    if (!warmed && !warming && view && !view.walk) warming = idle(warm)
    if (!readiedAhead && !readying && view && !view.walk && !view.village && town.visible) readying = idle(readyAhead, true)
    if (!life && !making && lifeWanted()) making = idle(enliven)
    // The first frame is drawn plain, and the next adds the surfaces, the leaves of the crowns and the shading of
    // the street's corners: their shaders are not compiled in front of the first picture.
    if (first) bared(false)
    // The display's own rate, timed once the first picture is out: what the governor aims the moving map at.
    if (first) measureDisplay((ms) => quality.display(ms))
    // So do the roofs of the houses and the fine ground: they are made after the island has been seen, not in front of it.
    const next = !seenPlain && !!isle
    if (next) seenPlain = true
    if ((first || next) && view) request()
  })
  const scene = new T.Scene()
  const { shoreline, water, shore, current, trim, docks, shoreside, south, around } = prepared
  const { terrain, town, ground, strips, greens, ways, crossings, poolOverview, streetOverview } = prepared.ground
  if (shore) town.add(shore.group)
  if (docks) town.add(docks.group)
  /** The piles of every dock on the island, of which a close view draws only its own. */
  const piles = docks?.group.getObjectByName('piles')
  const moored = piles instanceof T.InstancedMesh ? inView([piles]) : undefined
  /** The decks of all the docks, whole for a wide view and in patches for a close one. */
  const decks = docks?.group.getObjectByName('decks')
  const deck = decks instanceof T.Mesh ? { whole: decks, near: patched(decks) } : undefined
  if (deck) docks!.group.add(deck.near)
  // What the marina may offer the clock: which docked boats are out, and the share that show a light after dark.
  type Harbour = { away?: (isAway: (index: number) => boolean) => boolean; lights?: (share: number) => void }
  const harbour = docks as (typeof docks & Harbour) | undefined
  let lamps: ReturnType<typeof lampGlow> | undefined
  let shopGlow: ReturnType<typeof lampGlow> | undefined
  town.add(shoreside.ground, shoreside.paint)
  town.add(south.group)
  // The airfield, whose ground and paint come a moment later with their own data.
  const airfield = airport(request)
  town.add(airfield.group)
  town.add(around.group)
  // The rest of the island, today only, drawn the same way. Its data arrives after the first view.
  let isle: ReturnType<typeof islandMesh> | undefined
  /** Where the squares of roofs are worked out away from the frames (street/roofs.worker.ts). */
  let roofing: ReturnType<typeof roofsRemote> | undefined
  // And its trees, every one where the lidar found it, which arrive with the buildings, with the
  // shrubs and hedges against the walls and what lies on the ground between them.
  let trees: ReturnType<typeof flora> | undefined
  let greenery: ReturnType<typeof flora> | undefined
  let yard: ReturnType<typeof yards> | undefined
  let pitches: ReturnType<typeof fields> | undefined
  let lines: ReturnType<typeof poles> | undefined
  let shownLamps: Lamps[] = []
  let lanterns: ReturnType<typeof lampGlow> | undefined
  let beacons: ReturnType<typeof lampGlow> | undefined,
    // Whether the lamps of Bayshore are among them: the boulevard is laid after the bridges.
    beaconsAshore = false
  let farLamps: ReturnType<typeof lampGlow> | undefined
  let campusGlow: ReturnType<typeof lampGlow>[] = [],
    campusLit = 0
  let measured: ((way: number) => IslandBuilding[]) | undefined
  let figures: ReturnType<typeof figureMesh> | undefined
  let shade: ReturnType<typeof occlusion> | undefined
  let street: ReturnType<typeof streetMesh> | undefined
  // The Village street follows the year shown. Elsewhere it appears only at close range.
  function lay(year: number) {
    if (!street) scene.add((street = streetMesh(data)).group)
    street.show(year, inPeriod(release.geometry, year))
  }
  // The surveyed street is the heaviest thing the map makes, and it was made inside the frame
  // that first came close to the Village: a tenth of a second in which a drag stood still. It is
  // now made ready ahead of that, a step at a time while the page has nothing else to do, with
  // its lettering sent to the card and its shaders compiled. A view that gets there first still
  // makes what is missing on the spot.
  // What moves is drawn on every display frame, and a page whose frames fill their time is given no idle
  // moment by the browser: on a slow card the walkers and the street were minutes in the making. So a
  // step waits for an idle moment, and where none comes the frame loop gives it one (`spare`): the
  // time a processor-drawn frame spends on its way to the screen, or what is left of a frame's own
  // allowance for building (budget.ts). While the reader's own hand moves the view a step waits its
  // turn, three seconds at most, so that a drag is not the frame in which a step lands.
  //
  // A step marked `heavy` is one that cannot be cut finer and takes a tenth of a second (what `readyAhead` makes): it is
  // never given a frame's time on a graphics card, and waits for as long as the reader's hand is on the view.
  // A step that `waits` does the same for the hand, and is given a frame's time like any other: the making of map life.
  const steps = new Map<number, { run: () => void; began: number; handle: number; heavy: boolean; waits: boolean }>()
  let stepped = 0
  /** When the browser last gave a step an idle moment, or a step began to wait after none had for a while; and when a step last ran at all. */
  let idled = 0,
    ranAt = -Infinity
  const later: (run: (moment?: IdleDeadline) => void) => number =
    typeof requestIdleCallback === 'function' ? (run) => requestIdleCallback(run, { timeout: 3000 }) : (run) => window.setTimeout(run, 180)
  /** How long the step now running may take, in milliseconds: what the browser says is left of its idle moment, or a little where a frame gives the step its time. */
  let room = 2
  const never: (handle: number) => void = typeof cancelIdleCallback === 'function' ? cancelIdleCallback : clearTimeout
  // A machine that draws on the processor draws in another process, a quarter of a second to a frame, and this thread
  // has nothing to do meanwhile: but the browser, whose frames are all late, reports no idle moment. There the steps
  // are also run as tasks between the frames, ten milliseconds at a time, so that a press or a key is never behind
  // more than one of them. (At the browser's background priority they were held back for as long as the page loaded.)
  const tasks = (globalThis as { scheduler?: { postTask?: (run: () => void, options: { priority: 'user-visible' }) => Promise<unknown> } }).scheduler
  const post =
    software && tasks && typeof tasks.postTask === 'function' ? (run: () => void) => void tasks.postTask!(run, { priority: 'user-visible' }).catch(() => undefined) : undefined
  let pumping = false
  function pump() {
    pumping = false
    if (!steps.size) return
    const before = ranAt
    // A step that asks for the next one does not ask for a second task.
    pumping = true
    try {
      spare(10)
    } finally {
      pumping = false
    }
    // Nothing ran while the reader's hand was on the view: the next frame asks again.
    if (ranAt === before) return
    idled = performance.now()
    prod()
  }
  function prod() {
    if (!post || pumping || !steps.size) return
    pumping = true
    post(pump)
  }
  // A wheel turned at the end of the zoom moves nothing, and the hand is on the map all the same: a step of a twentieth of
  // a second that ran between two notches made the first frame of the way back late. So the hand counts as on the map for
  // a moment after every press, notch and key (`heldAt`), whether or not the view moved for it.
  const handsOff = (step: { began: number; waits: boolean }, now = performance.now()) => (now - movedAt < linger || now - heldAt < holdFor) && (step.waits || now - step.began < 3000)
  /** Says on the canvas whether anything still waits for an idle moment: what is made after the first picture, and ahead of need. For the measurements. */
  const stepsTold = () => {
    const ahead = steps.size ? 'making' : 'made'
    if (canvas.dataset.ahead !== ahead) canvas.dataset.ahead = ahead
  }
  function idle(run: () => void, heavy = false, waits = heavy) {
    const token = ++stepped
    const turn = (moment?: IdleDeadline) => {
      const step = steps.get(token)
      if (!step) return
      if (handsOff(step)) return void (step.handle = later(turn))
      steps.delete(token)
      idled = ranAt = performance.now()
      // A millisecond short of the moment's end, and never more than half a frame.
      room = moment && !moment.didTimeout ? Math.max(1, Math.min(8, moment.timeRemaining() - 1)) : 2
      run()
      stepsTold()
    }
    // One step asks for the next as it ends: only the first of a row is given the time to wait for an idle moment.
    if (!steps.size && performance.now() - ranAt > 400) idled = performance.now()
    steps.set(token, { run, began: performance.now(), handle: later(turn), heavy, waits })
    stepsTold()
    prod()
    return token
  }
  function settle(token: number) {
    const step = steps.get(token)
    if (step) never(step.handle)
    steps.delete(token)
    stepsTold()
  }
  /** Gives the steps that wait for an idle moment up to `most` milliseconds of this one, the oldest first. A step may ask for another. */
  function spare(most: number) {
    const from = performance.now()
    for (;;) {
      // The oldest that may be given a frame's time: on a graphics card a heavy step may not.
      let next: [number, { run: () => void; began: number; handle: number; heavy: boolean; waits: boolean }] | undefined
      for (const entry of steps) {
        if (entry[1].heavy && !software) continue
        next = entry
        break
      }
      if (!next) return
      const [token, step] = next
      if (handsOff(step, from)) return
      never(step.handle)
      steps.delete(token)
      ranAt = performance.now()
      room = 2
      step.run()
      stepsTold()
      if (performance.now() - from >= most) return
    }
  }
  // What the first close view would make all at once is made before it, a part to an idle moment: the roofs of the
  // blocks round the Village (three quarters of a second in one frame, as it was), the streets given to their squares,
  // the sheet of lawns and the standing cars. Nothing of it is shown before the view that shows it.
  const forth = budget(6)
  let readying = 0,
    readiedAhead = false
  function readyAhead() {
    readying = 0
    if (readiedAhead || !view || view.village || view.walk || !town.visible) return
    forth.begin()
    // And the close form of the bridges and of Bayshore, a piece to a moment: a zoom in from the whole island came to them
    // unmade, and made them in its own frames, pieces of ten and twenty milliseconds each.
    const span = () => [decksOver, landing].some((part) => !!part?.waiting && (part.prepare(), true))
    // And the close forms of the plants, a kind to a moment: they are modelled when first wanted (flora.ts).
    const more = (around.group.visible && around.ahead(forth)) || !!yard?.ahead() || span() || [greenery, trees, avenue].some((green) => !!green?.ahead())
    if (more) readying = idle(readyAhead, true)
    else {
      readiedAhead = true
      // And the shaders of what was made: a thing drawn for the first time with a shader not yet compiled waits for it in
      // its frame, twenty to fifty milliseconds for each, and a zoom in from the whole island met eight of them. They are
      // compiled here, off the frames where the card can, so that the view that first shows these things finds them made.
      for (const made of [around.group, yard?.group, shore?.group, decksOver?.group, landing?.group]) if (made) void renderer.compileAsync(made, camera, scene).catch(() => {})
      // And what they are made of: the card is sent a thing's numbers in the frame that first draws it, all at once, and the
      // roofs round the Village are twenty megabytes of them. They go ahead of that frame, a few megabytes to each (`handOver`).
      if (!software) for (const made of [around.group, yard?.group, decksOver?.group, landing?.group]) if (made) handAhead(made)
    }
  }
  /** Hands numbers to the card ahead of the frame that first draws them (street/mesh.ts, `sender`). A machine with no card has none to hand them to. */
  const handing = sender()
  scene.add(handing.mesh)
  let posting: { of: T.Object3D; part: T.BufferAttribute }[] = []
  function handAhead(made: T.Object3D) {
    const known = new Set(posting.map(({ part }) => part))
    made.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      for (const part of Object.values(o.geometry.attributes)) if (part instanceof T.BufferAttribute && !known.has(part)) posting.push((known.add(part), { of: o, part }))
    })
    if (posting.length) pending()
  }
  /** A frame's share of what waits to be handed over. What has left the scene since it was listed is let go. */
  function handOver() {
    handing.begin()
    while (posting.length) {
      const { of, part } = posting[0]
      let top: T.Object3D = of
      while (top.parent) top = top.parent
      if (top === scene && !handing.take(part)) break
      posting.shift()
    }
    if (posting.length) pending()
  }
  // The ground and the shore a view has newly come to are made in the frames, four milliseconds to each (budget.ts). Where
  // the browser has a moment to spare between two frames they are gone on with in it, for as long as it says the moment
  // lasts: a view that has come to rest is then whole sooner, and no frame is the longer for it.
  const spared = budget()
  /** True when a builder has said, since the frame began, that something still waits. */
  let unbuilt = false
  /** True when a picture that something asked for was put off for the building (a processor only). */
  let owed = false
  /** True when the next frame must be drawn whatever waits: the canvas was cleared by a resize. */
  let urgent = false
  /** How long, in milliseconds, a processor is left to build between two pictures while something in view waits to be built. */
  const spell = 1000
  /** The display's time at which the processor was done with its last picture, and whether the last frame was one. */
  let free = 0,
    drew = false
  /** How long, in milliseconds, a frame that is not drawn may build. */
  const unshown = 12
  /** Something still waits to be built: another frame is asked for, which need not be drawn if nothing else asks for one (loop.ts). */
  function pending() {
    unbuilt = true
    loop.build()
  }
  const sought: { on: boolean; near: boolean; sharp?: number; shoreNear: boolean; shoreSharp?: number; frame?: Parameters<NonNullable<typeof yard>['detail']>[2]; eye: T.Vector3 } = { on: false, near: false, shoreNear: false, eye: new T.Vector3() }
  let buildingOn = 0
  function buildOn() {
    buildingOn = 0
    if (!view || !town.visible || !sought.on) return
    spared.begin(room)
    let made = false
    if (yard?.waiting && yard.detail(sought.near, sought.sharp, sought.frame, sought.eye, spared)) made = true
    if (shore?.waiting && shore.detail(sought.shoreNear, sought.shoreSharp, sought.frame, sought.eye, spared)) made = true
    // What was finished is to be seen, and throws a shadow.
    if (made) {
      fresh = true
      pending()
    }
    if (yard?.waiting || shore?.waiting) buildingOn = idle(buildOn)
  }
  let warming = 0,
    warmed = false
  function warm() {
    warming = 0
    if (warmed || !view || view.village || !town.visible) return
    // One step a turn: first the leaves of the crowns, drawn once for every tree on the page.
    if (leavesReady()) return void (warming = idle(warm))
    if (!street) {
      scene.add((street = streetMesh(data)).group)
      street.group.visible = false
    } else if (!street.prepare(view.year)) {
      warmed = true
      street.group.traverse((o) => {
        const material = (o as T.Mesh).material
        for (const one of Array.isArray(material) ? material : material ? [material] : []) {
          const map = (one as T.MeshBasicMaterial).map
          if (map) renderer.initTexture(map)
        }
      })
      void renderer.compileAsync(street.group, camera, scene).catch(() => {})
      // And the town's own shaders that no frame has needed yet: the leaf crowns, which are drawn only close to.
      void renderer.compileAsync(town, camera, scene).catch(() => {})
      prime()
      return
    }
    warming = idle(warm)
  }
  /**
   * Makes ready the shaders of the level beside this one. A change of level dresses every surface
   * again, with its grain or without, and a surface dressed for the first time has a shader to
   * compile: in the frame that changed level, a hitch. Compiled here, while the page is idle, the
   * change finds them made. Each is kept by the renderer under its own key, so dressing the
   * surfaces back afterwards costs nothing.
   */
  let primed = false
  function prime() {
    if (primed || quality.pinned) return
    primed = true
    const now = level.grain
    grained(!now)
    for (const what of [insight as unknown as T.Object3D, town, ...(street ? [street.group] : [])]) void renderer.compileAsync(what, camera, scene).catch(() => {})
    grained(now)
    loop.request()
  }
  // A look round or a step asks for a frame, and not for the street's shadows again: those are kept for as long as they serve (shadow-frame.ts).
  const walker = streetCamera(canvas, () => loop.request(), stride)
  const mid = new T.Vector3(...world(173, 0))
  /** The middle of the water that the bridges to Bayshore cross. */
  const overBay = { x: -420, z: -1780 }
  // The land of an earlier year, from dated maps, in place of today's ground.
  const past = geography ? eras(geography) : undefined
  if (past) scene.add(past.group)
  // Helen Wainwright, drawn only in 1926. The circuit is made once from the land that year draws, when that year is first shown.
  const swimCourse = () => {
    const land = landAt(1926)
    if (!geography || !land) return undefined
    const ids = new Set(swimLandIds(land))
    const rings = geography.outlines
      .filter((o) => ids.has(o.id))
      .flatMap((o) => (o.polygons ?? []).flatMap((polygon) => polygon.map((ring) => ring.map(local) as XY[])))
    return swimCircuit(rings)
  }
  let swimPath: ReturnType<typeof swimCourse>, swimmer: ReturnType<typeof swimFigure> | undefined
  let swimMade = false
  /** Whether she can be shown: her course and her figure are made here the first time they are asked for. */
  const swimReady = () => {
    if (!swimMade) {
      swimMade = true
      swimPath = swimCourse()
      if (swimPath) scene.add((swimmer = swimFigure()))
    }
    return !!swimmer
  }
  const swimPose = poseOfSwim()
  let swimRun = 0,
    swimThen = NaN,
    swimTold = ''
  function poseOfSwim() {
    return { x: 0, y: 0, z: 0, turn: 0, slope: 0 }
  }
  // The lot readings, fetched only when a year with one is first shown.
  let lotView: ReturnType<typeof lotLayer> | undefined
  const showLots = () => {
    const on = view && !view.village && past?.group.visible && view.lots
    lotView?.show(on ? view.lots!.at : -1, on ? view.lots!.next : -1)
  }
  const sun = new T.DirectionalLight('#ffffff', 1)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  // Shadows are drawn again only when the view or the scene changes, not for each frame of moving water.
  renderer.shadowMap.autoUpdate = false
  sun.castShadow = true
  /** The shadow map's size: what the level draws, and never more than 1024 on a narrow screen. */
  const shadowSize = () => Math.min(level.shadow, innerWidth < 750 ? 1024 : 2048)
  sun.shadow.mapSize.setScalar(shadowSize())
  sun.shadow.normalBias = 0.45
  sun.shadow.bias = -0.00004
  sun.shadow.camera.near = 500
  sun.shadow.camera.far = 9000
  // The shadow map is moved a whole texel at a time, so shadow edges do not crawl as the map is dragged.
  // `sunway` is the way to the light that casts them, and `across` and `upward` the map's own axes.
  const sunway = new T.Vector3(),
    across = new T.Vector3(),
    upward = new T.Vector3(),
    sunTo = new T.Vector3()
  // The light for the sun as it stands, on the map, on the map of today and on the walk (light.ts).
  let light: { map: Rig; today: Rig; walk: Rig }
  /**
   * Lights the scene for a sun. Colours and strengths follow it at once. The direction of the
   * light, and with it the shadows, moves only when the sun has moved `sunStep` degrees, so a
   * clock that ticks does not redraw the shadow map every time.
   */
  function illuminate(by: Sun) {
    light = { map: rig(by, 'map'), today: rig(by, 'today'), walk: rig(by, 'walk') }
    sunTo.set(...light.map.toward)
    if (sunway.lengthSq() && sunway.angleTo(sunTo) < (sunStep * Math.PI) / 180) return
    sunway.copy(sunTo)
    across.set(0, 1, 0).cross(sunway).normalize()
    upward.copy(sunway).cross(across).normalize()
    fresh = true
  }
  // The water is drawn after everything that stands in front of it, so the pixels the land covers
  // are not worked out twice: its surface is the most costly thing in the picture to fill.
  water.mesh.renderOrder = 1
  // The land lies under everything that stands on it: drawn after that and before the water, the part of it nobody sees is not shaded.
  terrain.renderOrder = 0.5
  scene.add(water.mesh, sun.target)
  let neighborhood: T.Mesh | undefined
  let landmark: T.Mesh | undefined
  const [poolX, poolZ] = local(pool.point)
  const detailCenter = new T.Vector3(Infinity, 0, 0)
  const daylight = new T.HemisphereLight('#ffffff', '#ffffff', 1)
  scene.add(terrain, town, daylight, sun)
  const backdrop = new T.Color()
  const mist = new T.Fog('#ffffff', 1, 2)
  scene.background = backdrop
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 20000)
  const host = canvas.parentElement!
  /**
   * What the page lays over the map: its pins and dots, and where its own controls and notes lie, which a label that would
   * be half under one goes round or is left off for. Found when the page changes, and not in every frame (page.ts).
   */
  const page = pageCache(host)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  // Where WebGL is drawn on the processor a picture takes a quarter of a second and more, and the page can answer
  // nothing meanwhile. There what moves by itself (the water and the leaves on its clock, map life, the swimmer) stands where the time
  // puts it, as it does for a reader who asked for less motion, and only what the reader moves is drawn. No card is
  // ever stilled for being slow: this is told from the card's name before the first frame, not from how frames go.
  // `?atlasflow=1` draws it moving all the same, for checking the rules of motion where there is no card.
  const calm = () => reduced.matches || (software && !options.flow)
  let width = 0,
    height = 0,
    zoom = 1
  // The time of day the atlas is drawn at (clock.ts), and the one loop that draws it (loop.ts).
  // Until the page gives a time the clock is held and nothing is drawn by it: the light is the
  // fixed sun the atlas has always had, which is also the light of every earlier year.
  const hours = clock()
  hours.hold(hours.time())
  /** True while the scene is drawn for a time of day: today's island only (the page decides). */
  let timed = false
  const loop = atlasLoop({ paint, clock: hours, minute: (at) => timed && options.minute?.(at, hours.live) })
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
    glide,
    () => {
      flight = undefined
      heldAt = performance.now()
    },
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
  /** A label's size and where it stands off the point it is put at, as measured for a state of the page and a class; and where it was last put. */
  type Fit = { at: number; as: string; wide: number; w: number; h: number; dx: number; dy: number }
  const onScreen = new T.Vector3()
  const markers: { item: Place; el: HTMLElement; v: T.Vector3; fit?: Fit; at?: string }[] = places.map((p) => ({
    item: p,
    el: host.querySelector<HTMLElement>('[data-place="' + p.id + '"]')!,
    v: new T.Vector3(local(p.point)[0], 12, local(p.point)[1]),
  }))
  // A place that is one of the 24 landmarks is shown by the landmark's pin on the island map.
  const asLandmark = new Set(catalog.flatMap((l) => placeOf(l) ?? []))
  // The water moves while the map is on screen and the machine keeps up. `tide` is its clock.
  // The shadow map as last drawn, and whether the map is being moved (shadow-frame.ts).
  let trodden: Trodden | undefined
  let shadowed: Cast | undefined,
    gliding = false
  let lost = false,
    missing: ReturnType<typeof setTimeout> | undefined
  let fresh = true,
    unfitted = true,
    shape = '',
    // The timer of the look taken a few times a second while everything that moves is out of sight. Motion itself has no timer.
    glance = 0,
    tide = 0,
    painted = 0,
    seen = true,
    // The display's time of the last frame drawn, what was moving in it if it asked for the next, and when the camera last moved.
    lastFrame = 0,
    frameGap = 0,
    following: Motion | '' = '',
    movedAt = -Infinity
  /** How long after the camera's last move the picture is still drawn as for a moving one, in milliseconds: a hand that stops for a moment does not change the picture's size twice. */
  const linger = 150
  /** When the reader last pressed, turned the wheel or struck a key on the map, and for how long after it a step that waits for the hand goes on waiting, in milliseconds. */
  let heldAt = -Infinity
  const holdFor = 400
  /** How long after the camera's last move the plants of the view are chosen for it as it stands, in milliseconds: longer than one notch of a wheel is from the next. */
  const settling = 300
  let greenFirst = 0
  /** What the last drawn frames took apart from their building, in milliseconds; and what a frame is taken to have for all of it. */
  let unbuilding = 0
  const allowanceWhole = 11
  /**
   * The plants' own time in a frame, in milliseconds. A choice of plants under way is a piece of work like the ground and the
   * roofs, and takes of their allowance while there is some (budget.ts). But they come before it in the frame, and a zoom out
   * over ground not yet made leaves it nothing frame after frame, while the view nears the edge of the plants drawn: so it has
   * a little time that is its own.
   */
  const greening = budget(1.5)
  const greenTime: Budget = {
    get open() {
      return greening.open || building.open
    },
    spend(ms) {
      greening.spend(ms)
      building.spend(ms)
    },
    take(piece) {
      if (!greenTime.open) return false
      const from = performance.now()
      piece()
      greenTime.spend(performance.now() - from)
      return true
    },
  }
  // Map life (life/index.ts): everything that moves on today's island. It is made once, after the
  // first picture, and drawn only for today's island at a time of day, on the map. It has no loop
  // and no timer of its own: it is stood for each frame the one loop draws, and it keeps the loop
  // drawing through the water's own timer below, under the water's own rules.
  let life: IslandLife | undefined,
    // The same, while its routes are being worked out.
    waiting: IslandLife | undefined,
    lively = true,
    stirring = false,
    nearby = false,
    making = 0,
    told = ''
  const motion = simClock()
  // The hospital's rooftop helipads, known once the island's buildings arrive: where the helicopters land.
  let roofPads: [number, number, number][] = []
  // The port beyond the island, once fetched: the far shores, and the channel the ships keep to.
  // Life waits for the answer, found or not, so that the boats are laid out once, round what is there.
  let beyond: Port | undefined,
    far: FarShore | undefined,
    // The measured bridges, and Bayshore where they land, with its trees.
    spans: Bridges | undefined,
    decksOver: ReturnType<typeof bridgeMesh> | undefined,
    landing: ReturnType<typeof bayshoreMesh> | undefined,
    avenue: ReturnType<typeof flora> | undefined,
    founding = 0,
    laying = 0,
    answered = false
  /** The city on the far shores is made while the page has nothing else to do, a few milliseconds at a time. */
  function buildFar() {
    const from = performance.now()
    let more = true
    // Never past the idle moment it was given, and not while the hand is on the map.
    while (more && performance.now() - from < Math.min(6, room)) more = !!far?.city?.prepare()
    founding = more ? idle(buildFar, true) : 0
    if (!more) request()
  }
  const lifeWanted = () => lively && timed && answered && town.visible && !!view && !view.walk
  /**
   * Makes what moves, a piece to an idle moment: together the pieces hold the page for half a second, and a press that comes
   * then waits for all of them. Between two of them the browser answers, and none is started while the hand moves the view.
   */
  function enliven() {
    making = 0
    if (life || !lifeWanted()) return
    const pieces = rouse()
    const turn = () => {
      making = 0
      // No longer wanted, and nothing of it is shown yet: it is made afresh when it is.
      if (lifeWanted() && !pieces.next().done) making = idle(turn, false, true)
    }
    turn()
  }
  function* rouse(): Generator<void, void, void> {
    const shore = water.present,
      round = current.land.map((ring) => ring.map(local) as XY[])
    // The far shores as the boats need them, on a grid kept to the water round the island: its
    // reach is the lane's offing, the ways off the map and the field's own reach of 520 m.
    let farWater: FarWater | undefined
    if (beyond && shore) {
      const xs = shoreline.flatMap((ring) => ring.map((p) => p[0])),
        zs = shoreline.flatMap((ring) => ring.map((p) => p[1]))
      const around = 1150
      // With the landing, its own shore in place of the chart's, which draws a tongue of land under the north bridge.
      const flat = (ring: number[]) => Array.from({ length: ring.length / 2 }, (_, i): [number, number] => [ring[i * 2], ring[i * 2 + 1]])
      const coasts = spans?.landing ? [...farRings(beyond, spans.landing).flat(), ...spans.landing.region.map(flat)] : beyond.shores.flatMap((s) => s.rings)
      const field = shoreField(coasts, undefined, {
        west: Math.min(...xs) - around,
        north: Math.min(...zs) - around,
        east: Math.max(...xs) + around,
        south: Math.max(...zs) + around,
      })
      farWater = { field, exits: boatExits(beyond), ships: beyond.line }
      yield
    }
    // A shadow from the air falls on the land where there is land under it, and on the water where there is not.
    const ground = (x: number, z: number) =>
      shore && shore.toLand(x, z) > 0 ? (farWater && farWater.field.toLand(x, z) <= 0 ? farTop + 0.05 : waterLevel + 0.05) : 0.72
    // The way over the water as it is now: the boats and the streets are to have the same.
    const over = spans
    const boats = shore && docks ? [waterLife(round, shore, docks.plan, farWater, over)] : []
    yield
    const net = graph(current, undefined, over)
    yield
    const streets = streetLife(current, undefined, over, net)
    yield
    const made = islandLife(
      current,
      undefined,
      [
        ...boats,
        airLife(current, ground, () => roofPads),
        ...(beyond ? [shipLife(beyond)] : []),
        // Who stays at a place: on the courts and the fields, at the pool, at a table, on a dock.
        // They are a twentieth of a second to make, and the view that first wants them is a zoom in: they are made once the
        // hand is off the map, in a moment between frames, and not in the turn their code happened to arrive in.
        { streams: [], crowd: { from: 4.5, make: () => again(() => import('./life/places')).then((m) => (m ? new Promise<ReturnType<typeof m.peopleInPlaces>>((made) => void idle(() => (setTimeout(request), made(m.peopleInPlaces())), true)) : Promise.reject(Error('No people')))) } },
      ],
      over,
      streets,
    )
    // Who is about is worked out a stream at a time while nothing else is wanted, for the first picture asks for hundreds of routes at once.
    const ready = () => {
      making = 0
      if (!lifeWanted()) {
        waiting = undefined
        return made.dispose()
      }
      // A stream's first routes take a tenth of a second and more, and so does the first frame that draws them all:
      // neither is to land while the reader's hand moves the view.
      if (made.warm(hours.time())) return void (making = idle(ready, false, true))
      life = made
      waiting = undefined
      town.add(life.group)
      request()
    }
    waiting = made
    making = idle(ready, false, true)
  }
  illuminate(fixedSun)
  const watcher = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting
    if (seen) drift()
  })
  watcher.observe(canvas)
  /** True when there is water in the view that may move: on the map, in sight, and not held still (`calm`). */
  function afloat() {
    if (!view || view.walk || calm() || document.hidden || !seen) return false
    // Close in over the middle of the island there is no water in the view to move.
    const p = controls.pose
    const span = Math.hypot(half * (width / height), half / Math.max(0.2, Math.cos(p.tilt))) / p.zoom
    const coast = town.visible ? water.present : water.shore
    return !coast || coast.toWater(p.x, p.z) < span
  }
  /** True when some water may be in the view: over the middle of the island, close in, there is none to draw. */
  function wet() {
    const coast = town.visible ? water.present : water.shore
    if (!coast || !(terrain.visible || (shore && town.visible)) || view?.walk) return true
    const p = controls.pose
    const span = Math.hypot(half * (width / height), half / Math.max(0.2, Math.cos(p.tilt))) / p.zoom
    // The pool and the basins lie inside the shore: anything within the view's reach of water counts.
    return coast.toWater(p.x, p.z) < span * 1.15 + 30
  }
  /** True when something on the map is moving and may be seen to: map life is on and about, the page is in sight, and nothing holds it still (`calm`). */
  const astir = () => stirring && !!view && !view.walk && !calm() && !document.hidden && seen
  /** True when the 1926 swimmer is on the map. */
  const swimWanted = () =>
    !!view && swimShown(view.year, view.stories !== false) && !view.village && !view.walk && swimReady()
  /** True when she may be seen to swim: on the map, in sight, not held still (`calm`) and without `life=0`. */
  const swimming = () => swimWanted() && lively && !calm() && !document.hidden && seen
  /** True when the water should be drawn moving: there is some in the view to move. However slowly a card draws, it is never stilled. */
  const flowing = () => afloat()
  function drift() {
    glance = 0
    loop.request()
  }
  // What was last lit: the second of the clock, or -1 for the fixed sun.
  let litFor = NaN,
    boatsFor = NaN
  /**
   * Sets everything that follows the time of day, for the instant a frame is drawn at: the sun
   * and with it the light, the share of windows lit, the lamps, and which docked boats are out.
   * All of it is worked out from the instant alone, so the same time gives the same picture,
   * forward or back. With no time of day the sun is the fixed one and nothing is lit.
   */
  let openShops = 0
  function shine(at: number) {
    const second = timed ? Math.floor(at / 1000) : -1
    if (second === litFor) return
    litFor = second
    illuminate(timed ? sunAt(at) : fixedSun)
    leavesNight.value = timed ? light.map.lamps : 0
    const night = nightOf(timed ? at : undefined, light.map.lamps)
    surfaces.atlasLit.value = night.lit
    openShops = night.shops
    surfaces.atlasGlow.value = night.glow
    surfaces.atlasHomes.value = night.homes
    harbour?.lights?.(night.boats)
  }
  /**
   * Which docked boats are out, for an instant. They come and go by the minute, so the marina is
   * asked only when the minute or the mode changes; with map life drawn a boat that leaves her
   * berth is seen to, so the marina is asked every frame, and her berth empties in the frame she
   * sets out.
   */
  function dock(when: number | undefined, exact: boolean) {
    const minute = when === undefined ? -1 : exact ? when : Math.floor(when / 60000)
    if (minute === boatsFor) return
    boatsFor = minute
    if (harbour?.away?.(when === undefined ? () => false : (index) => boatAway(index, when) > 0.5 || (!!docks && adrift(docks.plan.boats[index])))) fresh = true
  }
  /** Stands everything that moves for a frame, or clears it away. Returns the instant the docked boats are away at. */
  function stir(time: number, at: number, pose: Pose) {
    const alive = !!life && lifeWanted()
    if (life) life.group.visible = alive
    if (!life || !alive) {
      stirring = nearby = false
      tell(life && lively ? 'idle' : lively ? 'unmade' : 'off')
      return dock(timed ? at : undefined, false)
    }
    // Things move in a frame the same way the water does: where the page is in sight and nothing holds them still.
    const moving = !calm() && !document.hidden && seen
    // Nothing in or near the view on the last look: a slow frame must not leave a held hour behind,
    // or what comes into the view is met late. The stride still holds while anything is in sight.
    const sim = motion.step(at, hours.live, moving, time, nearby ? clockStride : Infinity)
    dock(sim, true)
    const rigged = light.map
    stirring =
      life.update(sim, {
        scale: (height * pose.zoom) / (2 * half),
        dark: rigged.lamps,
        sun: sunway,
        // A shadow takes the sun's own light from the ground and leaves the sky's: so much of what lit it is lost.
        shade: rigged.casts ? (rigged.sun.strength * sunway.y) / (rigged.sun.strength * sunway.y + rigged.sky.strength) : 0,
        share: level.life,
        arrive: motion.arrive(moving, time),
        x: pose.x,
        z: pose.z,
        // A little more than the view holds, so that what is about to come into it counts.
        reach: (Math.hypot(half * (width / height), half / Math.max(0.2, Math.cos(pose.tilt))) / pose.zoom) * 1.15 + 40,
        pane: view?.walk ? undefined : { across: (half * (width / height)) / pose.zoom, deep: half / Math.max(0.2, Math.cos(pose.tilt)) / pose.zoom, bearing: bearing(pose), rise: Math.tan(pose.tilt) },
      }) > 0
    const c = life.census()
    nearby = c.near > 0
    // Written out only when a figure of it changed: once a second, and when something comes into the view or leaves it.
    const figures: Record<string, number> = { moving: moving ? 1 : 0, second: Math.floor(sim / 1000), run: Math.floor(motion.run / 1000), ...c }
    let same = !!census
    if (census) for (const key in figures) if (figures[key] !== census[key]) same = false
    if (same) return
    census = figures
    tell(JSON.stringify({ state: moving ? 'moving' : 'still', second: figures.second, run: figures.run, ...c }))
  }
  /**
   * Stands the 1926 swimmer for a frame. Her place is a function of `swimRun` alone. The run
   * advances only while she may move, on the frames the one loop already draws, and stays put
   * under reduced motion and where there is no graphics card. No timer of her own.
   */
  function swim(time: number) {
    const wanted = swimWanted()
    if (swimmer) swimmer.visible = wanted
    if (!wanted || !swimmer || !swimPath) {
      swimThen = NaN
      if (geography) tellSwim('off')
      return
    }
    const moving = swimming()
    if (moving && Number.isFinite(swimThen)) swimRun = (swimRun + Math.min(250, Math.max(0, time - swimThen))) % lap
    swimThen = time
    if (!moving) swimThen = NaN
    swimAt(swimPath, swimRun, swimPose)
    const scalePx = (height * camera.zoom) / (2 * half)
    const drawn = Math.max(1, Math.min(18, 32 / Math.max(0.001, figureLong * scalePx)))
    swimmer.position.set(swimPose.x, swimPose.y, swimPose.z)
    swimmer.rotation.set(0, swimPose.turn, 0)
    swimmer.scale.setScalar(drawn)
    tellSwim(moving ? 'moving' : 'still')
  }
  function tellSwim(what: string) {
    if (what === swimTold) return
    swimTold = what
    canvas.dataset.wainwright = what
  }
  /** Stands the swimmer's button over her, so a click or a key can open her story. */
  function placeSwim() {
    const el = page.all('[data-wainwright-pin]')[0]
    if (!el) return
    if (!swimWanted() || !swimmer?.visible) {
      el.style.visibility = 'hidden'
      return
    }
    const projected = new T.Vector3(swimPose.x, swimPose.y + 1, swimPose.z).project(camera)
    const left = ((projected.x + 1) * width) / 2,
      top = ((1 - projected.y) * height) / 2
    const out = left < 8 || left > width - 8 || top < 8 || top > height - 8
    el.style.visibility = out ? 'hidden' : 'visible'
    el.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`
  }
  /** The figures map life last told of itself. */
  let census: Record<string, number> | undefined
  /** What map life is doing, on the canvas for the page's tests. Written only when it changes: at most once a second. */
  function tell(what: string) {
    if (!what.startsWith('{')) census = undefined
    if (what === told) return
    told = what
    canvas.dataset.life = what
  }
  /** Takes up the governor's level: the surfaces' grain, the shadow map's size, and the pixels a picture at rest is drawn with. */
  function relevel() {
    level = levels[quality.level]
    canvas.dataset.level = String(quality.level)
    grained(level.grain)
    fit()
    fresh = true
  }
  function paint(time: number, at: number, wanted: boolean) {
    if (!view || lost) return
    // A frame asked for only because something still waits to be built has nothing new to show. With a card it is
    // drawn all the same, and costs little. On a processor a drawn frame is half a second in which this thread can
    // do nothing, the building included: drawn back to back, the frames left the building a hundredth of the time.
    // So there, a frame with nothing to show builds and is not drawn; and while something
    // in view still waits, what there is to show (a piece finished, the water moving, a square of ground arrived) is
    // drawn a second after the last picture was finished, and at once when the last of it is done. The map is whole
    // in seconds, and the page answers meanwhile. The reader's own move is drawn in the next frame, and a resize in
    // its own.
    const hand = time - movedAt < linger
    // The first frame after a picture is the moment the processor was done with it.
    if (drew) free = time
    drew = false
    if (software && landed && (!wanted || (unbuilt && !urgent && !hand && time - free < spell))) {
      // The gap this leaves is not a frame's time for the governor.
      if (wanted) {
        owed = true
        following = ''
      }
      return void picture(time, at, true)
    }
    urgent = false
    owed = false
    drew = true
    // A machine that draws on the processor is sent one frame at a time: while one is on its way this one waits
    // for the display's next frame, and is drawn with the newest state as soon as the last has landed. No rest is added.
    if (!mayDraw(software, pace.inFlight)) {
      // The processor is still drawing the last frame, and this thread has nothing to do till it lands.
      prod()
      if (performance.now() - idled > 400) spare(8)
      return loop.request()
    }
    // The time since the last frame is a frame's time only when that frame asked for this one because something moved.
    if (following && lastFrame && quality.sample(time - lastFrame, following)) relevel()
    perf?.frameStart(time, !!following)
    frameGap = lastFrame ? time - lastFrame : 0
    lastFrame = time
    picture(time, at)
    perf?.frameEnd()
  }
  /** Draws the frame for the display's time `time` and the atlas's instant `at`. One that is `undrawn` only goes on building. */
  function picture(time: number, at: number, undrawn = false) {
    // The canvas is given its new size only when a frame is drawn into it: that clears it.
    if (unfitted && !undrawn) size()
    const walk = view.walk
    unbuilt = false
    const began = performance.now()
    perf?.part('camera and life')
    if (flight) {
      const ratio = T.MathUtils.clamp((time - flight.start) / flight.duration, 0, 1)
      const u = reduced.matches ? 1 : ratio * ratio * (3 - 2 * ratio)
      controls.set(between(flight.from, flight.to, u))
      if (u === 1) flight = undefined
      else glide()
    }
    const easing = !walk && controls.step(time, reduced.matches)
    if (easing) glide()
    const pose = controls.pose
    stand(pose)
    shine(at)
    // In a frame that is not drawn nothing that moves is stood anew.
    if (!undrawn) {
      stir(time, at, pose)
      swim(time)
    }
    if (flowing()) tide += Math.min(0.1, Math.max(0, time - painted) / 1000)
    painted = time
    water.tick(tide)
    // The leaves stir on the water's clock, so they move only in frames the water has already asked for, and not at all with reduced motion.
    breeze.leafTime.value = tide
    breeze.leafWind.value = reduced.matches ? 0 : 1
    perf?.part('neighbourhood')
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
        landmark = poolMesh(data) ?? poolModel(data)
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
    // The same as a frame on the ground, for what is drawn in detail inside it only, and the way its shadows run.
    const long = 1 / Math.max(0.16, sunway.y)
    const frame = walk ? undefined : { across: (half * (width / height)) / camera.zoom, deep: half / Math.max(0.2, Math.cos(pose.tilt)) / camera.zoom, bearing: bearing(pose), tilt: (pose.tilt * 180) / Math.PI, sharp: ((height * camera.zoom) / half / 2) * restRatio, fall: [-sunway.x * long, -sunway.z * long] as [number, number] }
    // A slow machine's plants are drawn as if from a little farther off: fewer cards to a crown, and the smallest crowns whole.
    const planted = frame && !level.leaves ? { ...frame, sharp: frame.sharp * 0.6 } : frame
    const aim = walk ? walker.pose(width, height, time, reduced.matches) : target
    if (walk && walker.moving) loop.request()
    // What moves in this frame: the reader's camera, or only the scene, or nothing. A hand that has just stopped still counts for a moment.
    if (!!flight || easing || (!!walk && walker.moving)) movedAt = time
    const lingering = time - movedAt < linger
    // A block from the boulevard, roofs are drawn only when the map is close enough to show them.
    // Trees are drawn in full where they can be told apart: on a close map, and near the eye on the street.
    // A level for a slow machine keeps the plain trees (quality.ts).
    // Leaves wait for the first picture to be finished: it is drawn with plain crowns, and the leaves and their shader come in the frame after.
    // After dark the leaf cards' cut-out edges catch the sky and speckle, so night keeps the plain crowns.
    const fine = level.leaves && landed && light.map.lamps < 0.45 && (!!walk || camera.zoom >= leafy)
    perf?.part('roofs')
    // A frame that is drawn builds for four milliseconds. One that is not (a processor's, above) has no picture to
    // be late with, and builds for twelve: still short enough for a press or a key to be answered in the next frame.
    if (undrawn) building.begin(unshown)
    else building.begin(software ? allowance : allowanceFor(unbuilding, allowance, allowanceWhole))
    if (around.group.visible && around.detail(!walk && camera.zoom >= 3, fine, walk ? walker.camera.position : target, walk ? 240 : span, walk ? 'street' : true, frame, building)) fresh = true
    if (around.group.visible && around.waiting) pending()
    // Whatever this frame builds, it builds within one allowance (budget.ts): the island's roofs a building at a time, then the
    // ground, the shore and the bridges. While something waits, another frame is asked for.
    // A frame asked for because something still waits to be built is not one whose shadows must be drawn again: they are
    // when a piece is finished, and each builder says so.
    const roofed = isle?.finished
    if (isle?.group.visible && isle.detail(seenPlain && !walk && camera.zoom >= 3, target, span, false, false, frame, building)) pending()
    if (isle && isle.finished !== roofed) fresh = true
    // From the street, what is farther than the haze lets through is not drawn.
    const about = walk ? { across: walker.reach + 20, deep: walker.reach + 20, bearing: 0, tilt: 0 } : camera.zoom >= 5 ? frame : undefined
    const eye = walk ? walker.camera.position : target
    perf?.part('ground')
    // Squares of ground are fetched as soon as the view leaves the sheet drawn from afar, and made when the view first reaches them.
    if (town.visible && yard && (!!walk || camera.zoom >= 5 || (frame?.sharp ?? 0) >= afar)) yard.prefetch(about ?? frame, eye)
    // Fences and pool cages are drawn once they are wider than a hair, and each square of ground is made when the view first reaches it.
    sought.on = town.visible
    sought.near = seenPlain && (!!walk || camera.zoom >= 5)
    sought.sharp = seenPlain ? frame?.sharp : 0
    sought.shoreNear = !!walk || camera.zoom >= 5
    sought.shoreSharp = frame?.sharp
    sought.frame = about ?? frame
    sought.eye.copy(eye)
    if (town.visible && yard?.detail(sought.near, sought.sharp, sought.frame, eye, building)) fresh = true
    // Only while today is shown: in an earlier year nothing would ever make the squares that wait.
    if (town.visible && yard?.waiting) pending()
    perf?.part('shore')
    if (town.visible && shore?.detail(sought.shoreNear, sought.shoreSharp, sought.frame, eye, building)) fresh = true
    if (town.visible && shore?.waiting) pending()
    if (town.visible && (yard?.waiting || shore?.waiting) && !buildingOn) buildingOn = idle(buildOn)
    perf?.part('fields and docks')
    if (town.visible && pitches?.detail(seenPlain ? frame?.sharp : 0)) fresh = true
    if (town.visible && airfield.detail(seenPlain ? frame?.sharp : 0, seenPlain && (!!walk || camera.zoom >= 5))) fresh = true
    if (town.visible && south.detail(seenPlain ? frame?.sharp : 0, seenPlain && (!!walk || camera.zoom >= 5))) fresh = true
    if (lines?.detail(!!walk || camera.zoom >= 5, about, eye)) fresh = true
    // The piles of a dock are hairs until the map is near enough for a dock to be more than a line.
    if (piles) piles.visible = !!walk || camera.zoom >= 2.5
    if (deck) deck.whole.visible = !(deck.near.visible = !!walk || camera.zoom >= 5)
    if (moored?.(about, eye)) fresh = true
    perf?.part('bridges')
    // The bridges and Bayshore. Their close detail is made when a view first comes near them, a piece or two a picture.
    for (const part of town.visible ? [decksOver, landing] : []) {
      if (!part) continue
      // The canal bridges are two kilometers from the bay, so the bridges say for themselves what is near.
      const nearby = part === decksOver ? decksOver.reaches(eye, walk ? 300 : span + 500) : !walk && Math.hypot(target.x - overBay.x, target.z - overBay.z) < span + 500
      if (seenPlain && (walk || camera.zoom >= 3) && nearby) {
        let more = part.waiting
        while (more && building.take(() => (more = part.prepare()))) {}
        if (more) pending()
      }
      if (part.detail(frame, eye)) fresh = true
    }
    perf?.part('plants')
    if (town.visible && far?.city?.detail(frame, eye, walker.reach + 20)) fresh = true
    // On the map the plants of a view are chosen a kind at a time, in the frames that have time for it, while what is drawn
    // still covers the view; and a view on its way is given more ground than it shows, so that it is seldom chosen for
    // (flora.ts, `Spread`). Come to rest, the view is chosen for exactly, as it always was. The sheets take turns to
    // be first in a frame, and frames are asked for until none is owed a choice.
    const settled = time - movedAt >= settling
    greening.begin()
    const greens = town.visible ? [greenery, trees, avenue, ...(far?.city?.greens(frame, eye, walker.reach + 20) ?? [])] : []
    greenFirst = (greenFirst + 1) % Math.max(1, greens.length)
    const spread = walk ? undefined : { pace: settled ? ('still' as const) : ('moving' as const), budget: greenTime }
    for (let k = 0; k < greens.length; k++) {
      const green = greens[(k + greenFirst) % greens.length]
      if (green?.detail(fine, walk ? walker.camera.position : target, walk ? 240 : span, walk ? 'street' : true, planted, spread)) fresh = true
    }
    if (!walk && greens.some((green) => green?.owing)) pending()
    perf?.part('street and lamps')
    // The water is not drawn at all where none can be seen.
    water.mesh.visible = wet()
    const close = view.village
      ? view.year >= first
      : town.visible && camera.zoom >= 4 && aim.distanceTo(mid) < 800
    if (close) lay(view.year)
    // Today's street stands on the ground that the yards lay under it (mainstreet.ts).
    if (close && view.year === present && yard?.street) unpaved(street!.group)
    if (street) street.group.visible = close
    if (street && close && street.leaves(level.leaves && landed && light.map.lamps < 0.45, walk ? walker.camera.position : target, walk ? 320 : span * 1.15 + 60)) fresh = true
    streetOverview.visible = !close
    // After dark the surveyed lamps of the street glow, where the street itself is drawn: one mesh, made the first night it is needed.
    const glowing = close && surveyed(view.year) && light.map.lamps > 0.01
    if (glowing && !lamps) scene.add((lamps = lampGlow()).mesh)
    // Today's strings of lights and the lamps over the shops' names glow too.
    const festive = glowing && view.year === present
    if (festive && !shopGlow) scene.add((shopGlow = lampGlow(shopLamps.map(({ at, size, pool }, i) => ({ id: `shop-${i}`, form: 'lantern', head: at, pool: pool?.at ?? at, reach: pool?.reach ?? 0, size })))).mesh)
    if (shopGlow) {
      shopGlow.mesh.visible = festive
      if (festive) shopGlow.glow(light.map.lamps * (0.35 + 0.65 * openShops))
    }
    // And the City's lamps along every other street, once those are known.
    const beyond = !!lines && surveyed(view.year) && light.map.lamps > 0.01
    if (beyond && !lanterns) scene.add((lanterns = lampGlow(headsOf(shownLamps))).mesh)
    if (lanterns) {
      lanterns.mesh.visible = beyond
      if (beyond) lanterns.glow(light.map.lamps)
    }
    // The lamps of the bridges and of Bayshore.
    const crossed = town.visible && !walk && !!decksOver && light.map.lamps > 0.01
    if (crossed && (!beacons || beaconsAshore !== !!landing)) {
      if (beacons) scene.remove(beacons.mesh)
      beacons?.dispose()
      beaconsAshore = !!landing
      scene.add((beacons = lampGlow([...decksOver!.lamps, ...(landing?.lamps ?? [])])).mesh)
    }
    if (beacons) {
      beacons.mesh.visible = crossed
      if (crossed) beacons.glow(light.map.lamps)
    }
    // And along the main streets of the far shores, once they are made and where they are in view.
    const faraway = town.visible && !walk && !founding && !!far?.city?.shown && light.map.lamps > 0.01
    if (faraway && !farLamps) scene.add((farLamps = lampGlow(far!.city!.lamps())).mesh)
    if (farLamps) {
      farLamps.mesh.visible = faraway
      if (faraway) farLamps.glow(light.map.lamps)
    }
    // And those of the courts and the ball fields, in the evening.
    pitches?.glow(town.visible ? light.map.lamps : 0, timed ? at : undefined)
    // And those of the airfield, all night.
    airfield.glow(town.visible ? light.map.lamps : 0)
    // And the masts at the boat ramp and the lamp in the yacht club's yard.
    south.glow(town.visible ? light.map.lamps : 0)
    // The lamps on the hospital's garages and the red lights on its cranes, once it has been drawn.
    const nursing = beyond && view.year === present
    // The blocks of the campus are drawn as a view reaches them, and each brings its own lamps.
    if (nursing && campusLit !== alight.decks.size + alight.cranes.size) {
      campusLit = alight.decks.size + alight.cranes.size
      for (const glow of campusGlow) {
        scene.remove(glow.mesh)
        glow.dispose()
      }
      const [decks, cranes] = [alight.decks, alight.cranes].map((lit) => [...lit].map(([id, { at, size, pool }]) => ({ id, form: 'cobra' as const, head: at, pool: pool?.at ?? at, reach: pool?.reach ?? 0, size })))
      campusGlow = [lampGlow(decks, [1, 0.84, 0.62]), lampGlow(cranes, [1, 0.16, 0.1])]
      for (const { mesh } of campusGlow) scene.add(mesh)
    }
    for (const glow of campusGlow) {
      glow.mesh.visible = nursing
      if (nursing) glow.glow(light.map.lamps)
    }
    if (lamps) {
      lamps.mesh.visible = glowing
      if (glowing) lamps.glow(light.map.lamps)
    }
    // For the tests and the measuring: whether something in view still waits to be built.
    if (canvas.dataset.unbuilt !== (unbuilt ? 'yes' : 'no')) canvas.dataset.unbuilt = unbuilt ? 'yes' : 'no'
    if (undrawn) {
      // What was finished, or was put off, is drawn at once when nothing more waits, and otherwise a second after the
      // last picture was done, so that the pictures do not take the time the building needs.
      if ((fresh || owed) && (!unbuilt || time - free >= spell)) loop.request()
      prod()
      return
    }
    perf?.part('light and shadow')
    const shadow = sun.shadow.camera
    // The shadow map covers the ground in view, in steps, so that zooming does not make its edges swim.
    // While the map is moving, the one last drawn is kept for as long as the view stays inside it (shadow-frame.ts).
    // At the least levels the shadows stand while the map is moved, and are drawn again where it comes to rest.
    const holding = !level.movingShadows && lingering && !walk && !!shadowed
    // On the street it is kept while the eye walks or turns, for as long as the point it is drawn round stays within its
    // room, and drawn tight again in the frame the eye comes to rest in.
    const striding = !!walk && walker.moving
    const kept = walk ? !fresh && serves(trodden, aim.x, aim.z, striding) : holding || (!fresh && covers(shadowed, aim.dot(across), aim.dot(upward), span))
    if (!kept) {
      const extent = walk ? extentAfoot(striding) : extentFor(span, gliding)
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
      sun.position.copy(lit).addScaledVector(sunway, 4600)
      shadowed = walk ? undefined : { across: lit.dot(across), upward: lit.dot(upward), extent }
      trodden = walk ? { x: lit.x, z: lit.z, extent } : undefined
      fresh = true
    }
    const texel = (2 * shadow.right) / sun.shadow.mapSize.x
    // The light, from the rig: on the street a warmer sun, a cooler sky and light bounced up from pale paving.
    const by = walk ? light.walk : town.visible ? light.today : light.map
    daylight.intensity = by.sky.strength
    daylight.color.setRGB(...by.sky.colour)
    daylight.groundColor.setRGB(...by.sky.ground)
    sun.color.setRGB(...by.sun.colour)
    sun.intensity = by.sun.strength
    // Shadow edges soften with distance from what casts them, and with a low sun.
    sun.shadow.radius = by.blur
    // How far a surface is held off its own shadow: about a texel. Kept under that from far off, every flat roof shaded itself in stripes,
    // which earlier years still show, as they are drawn as they were.
    sun.shadow.normalBias = walk ? 0.092 : Math.min(town.visible ? 2.4 : 0.45, 0.06 + texel * 0.9)
    sun.shadow.bias = walk ? -0.000014 : -0.00004
    backdrop.setRGB(...by.backdrop)
    scene.background = backdrop
    const fog = walk ? walker.fog : mist
    fog.color.setRGB(...by.haze)
    if (walk) fog.far = walker.reach * by.reach
    else mist.far = mist.near + (mist.far - mist.near) * by.reach
    scene.fog = fog
    water.light((town.visible ? light.today : light.map).water, sunway)
    // What glass mirrors is the sky behind the eye.
    surfaces.atlasSky.value.setRGB(...by.backdrop)
    surfaces.atlasShade.value = !by.casts ? 0 : level.grain ? 5 : 1
    // Lettering takes no light of its own, so it is dimmed with the day: a sign does not shine after dark.
    signLight.setRGB(...by.unlit)
    renderer.toneMappingExposure = by.exposure
    if (walk) water.eye(walker.camera.position)
    water.around(walk ? walker.camera.position : undefined)
    // The shadow map is drawn again when the view or the sun has moved, and not at all once the sun is down.
    renderer.shadowMap.needsUpdate = fresh && by.casts && !holding
    if (renderer.shadowMap.needsUpdate) perf?.shadow()
    // A map drawn wide for a move holds the shadows of the ground beside the view as well.
    if (fresh && !holding) castInto(frame && gliding ? { ...frame, across: frame.across * margin, deep: frame.deep * margin } : frame, target, [...(isle?.patches ?? []), ...around.patches, ...(yard?.casting ?? []), ...(pitches?.casting ?? []), ...airfield.casting, ...south.casting, ...(decksOver?.patches ?? []), ...(landing?.patches ?? []), ...(far?.city ? [far.city.patches] : []), ...(deck ? [deck.near] : [])], walk ? 0 : texel)
    // Shadows held for a move are still owed: they are drawn in the first frame after it.
    if (!holding) fresh = false
    // On the street, on a screen wide enough to carry it, corners and recesses are shaded,
    // at the level that draws them.
    const shaded = !!walk && view.shade !== false && width >= 750 && level.occlusion && landed
    if (shaded && !shade) {
      shade = occlusion(renderer, scene, walker.camera)
      shade.resize(width, height, renderer.getPixelRatio())
    }
    // Asked for all together, the shaders of the first picture, and then of the second, are made ready side by side and not one after another.
    if (readied < (landed ? 2 : 1)) {
      readied = landed ? 2 : 1
      const ready = () => void renderer.compile(insight as unknown as T.Object3D, walk ? walker.camera : camera, scene)
      if (shaded) shade!.before(ready)
      else ready()
    }
    perf?.part('render')
    if (posting.length || handing.bytes) handOver()
    // The water or a mover in the view keeps the picture moving. While it moves, or the camera does, it may be drawn with
    // fewer pixels, as many as this machine draws in time (governor.ts). A picture in which nothing moves is drawn whole.
    const ambient = flowing() || (astir() && nearby) || swimming()
    const motion: Motion | 'still' = lingering ? 'camera' : ambient ? 'ambient' : 'still'
    const ratio = ratioFor(width, height, window.devicePixelRatio, level, quality.scale(motion), motion === 'camera')
    // The canvas keeps the size of the picture at rest, and a moving picture with fewer pixels is drawn into a part of it
    // (fewer.ts): a canvas made smaller for every move and larger after it made the first frame of each late. Only the
    // street's second picture, which is drawn in sheets of its own, still has the canvas made smaller.
    const whole = ratioFor(width, height, window.devicePixelRatio, level)
    const sized = shaded ? ratio : whole
    if (Math.abs(sized - renderer.getPixelRatio()) > 0.001) {
      renderer.setPixelRatio(sized)
      shade?.resize(width, height, sized)
    }
    drawnRatio = ratio
    // For the measurements and the tests: the share of the canvas's pixels, each way, that the picture is drawn with.
    const share = shaded ? '1' : Math.min(1, ratio / whole).toFixed(2)
    if (canvas.dataset.scale !== share) canvas.dataset.scale = share
    // The shading of corners is drawn from a second picture of the whole street: while the eye walks or turns it is left
    // out, and it is there again in the frame the eye comes to rest in.
    if (shaded) shade!.render(!striding)
    else if (ratio > whole * 0.999) renderer.render(scene, walk ? walker.camera : camera)
    else lesser.draw(scene, walk ? walker.camera : camera, ratio / whole)
    pace.drawn()
    // What this frame took apart from what it built, which is what the next may count on having to pay (budget.ts,
    // `allowanceFor`): the mean of the last few, and no single long frame counts for more than two.
    unbuilding += (Math.min(performance.now() - began - building.spent, 2 * allowanceWhole) - unbuilding) * 0.3
    perf?.part('page')
    if (gliding && !easing && !flight) {
      // The map has come to rest: if its shadows were drawn wide for the move, they are drawn once more, tight.
      gliding = false
      if (shadowed && shadowed.extent > extentFor(span, false)) request()
    }
    // What this frame asks for (quality.ts). Something moving in the picture asks for the display's next frame, straight
    // from this one: no timer paces it and no slow frame holds it back. With map life on and all of it out of sight, the
    // view is looked at again a few times a second.
    // A card whose frames fill their time leaves the browser no idle moment: what waits for one is then given a step a
    // frame. On a processor the steps are run between the frames (`pump`); where the browser cannot do that, or has
    // not for 0.4 s, the frame gives them a third as long again as it took, 60 ms at most, while the view is at rest.
    prod()
    if (steps.size && !lingering && performance.now() - idled > 400) spare(software ? Math.min(60, Math.max(24, frameGap * 0.3)) : 0)
    following = motion === 'still' ? '' : motion
    const next = nextFrame({ moving: motion !== 'still', about: astir() })
    if (next === 'display') loop.request()
    else if (next === 'look' && !glance) glance = window.setTimeout(drift, lookEvery)
    if (walk) {
      for (const { el } of markers) if (!el.hidden) el.hidden = true
      for (const el of page.all('[data-tag]')) if (!el.hidden) el.hidden = true
      placeLandmarks()
      placeDots()
      placeSwim()
      return
    }
    // The labels of the places. Each is as large as its words, and stands off its point by what its class says: both are
    // measured when the page changes, all of them in one go, and not in every frame. Whether two labels would lie over
    // each other is then worked out from those figures, and a label is moved once, to where it stays.
    const wanted: { marker: (typeof markers)[number]; x: number; y: number }[] = []
    for (const marker of markers) {
      const { item, el, v } = marker
      const projected = onScreen.copy(v).project(camera)
      const x = ((projected.x + 1) * width) / 2,
        y = ((1 - projected.y) * height) / 2
      const active = view.place === item
      // Once any record is open, the labels stand aside for the view. The Village keeps its map clean:
      // only the building selected and the one pointed at are named.
      const eligible = view.village
        ? item.district && active
        : (!item.district || item === bay || camera.zoom > 5) && (active || view.houses || !asLandmark.has(item))
      const out =
        !recordAt(item, view.year) ||
        !eligible ||
        !!view.building ||
        !!view.landmark ||
        (!!view.place && !active) ||
        x < 6 ||
        x > width - 6 ||
        y < 20 ||
        y > height - 10
      if (out) {
        if (!el.hidden) el.hidden = true
        continue
      }
      wanted.push({ marker, x, y })
    }
    const unmeasured = wanted.filter(({ marker }) => marker.fit?.at !== page.version || marker.fit.as !== marker.el.className)
    if (unmeasured.length) {
      // Stood at the map's corner, all of them, and then read, all of them: the page is laid out once for it.
      for (const { marker } of unmeasured) {
        const { el } = marker
        if (el.hidden) el.hidden = false
        el.style.left = el.style.top = '0px'
        marker.at = ''
      }
      const corner = host.getBoundingClientRect()
      for (const { marker } of unmeasured) {
        const box = marker.el.getBoundingClientRect()
        marker.fit = { at: page.version, as: marker.el.className, wide: marker.el.offsetWidth, w: box.width, h: box.height, dx: box.left - corner.left, dy: box.top - corner.top }
      }
    }
    const shown: Box[] = []
    for (const { marker, x, y } of wanted) {
      const { item, el } = marker
      const fit = marker.fit!
      const w = fit.wide
      const stagger = view.place ? 0 : item.label === 'right' ? 0.43 : item.label ? -0.34 : 0.34
      // Try both sides of a pin before hiding a crowded label during orbit.
      let placed: number | undefined
      for (let side = 0; side < 3 && placed === undefined; side++) {
        const left = T.MathUtils.clamp(x + (side === 0 ? stagger : side === 1 ? -stagger : 0) * w, 8 + w / 2, width - w / 2 - 8)
        const [l, t] = [left + fit.dx, y + fit.dy]
        const [r, b] = [l + fit.w, t + fit.h]
        if (shown.some((box) => box[2] > l - 5 && box[0] < r + 5 && box[3] > t - 6 && box[1] < b + 6)) continue
        shown.push([l, t, r, b])
        placed = left
      }
      if (el.hidden !== (placed === undefined)) el.hidden = placed === undefined
      if (placed === undefined) continue
      const at = placed + '|' + y + '|' + x
      if (at === marker.at) continue
      marker.at = at
      el.style.top = y + 'px'
      el.style.left = placed + 'px'
      el.style.setProperty('--stem', x - placed + 'px')
    }
    placeSpot()
    placeHouses()
    placeTags()
    placeLandmarks()
    placeDots()
    placeSwim()
  }
  /**
   * The pin of a directory place that is not one of the site's own (`?place=<slug>` from /places):
   * one marker over its cited point, shown while it is selected.
   */
  function placeSpot() {
    const el = page.all('[data-spot]')[0]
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
    const p = controls.pose
    const over = page.boxes('.dockYear, .controls, .dayBar')
    const notes = page.boxes('.dayEvent, .villageChip, .lmDirectory.floating, .landNote, .swimCaption')
    // Nothing to do where neither the view nor the page has changed: the page counts its own changes, and says when a control moved.
    const key = [page.version, page.moved, p.x, p.z, p.zoom, p.turn, p.tilt, width, height, !!view?.walk, !!view?.village, !!view?.houses].join('|')
    if (key === pinned) return
    pinned = key
    // A list of its own to put in order: the page's is kept from frame to frame.
    const pins = [...page.all('[data-lm-pin], [data-event-pin], [data-story-pin]')]
    const level = camera.zoom < 1.7 ? 1 : camera.zoom < placeZoom ? 2 : 3
    const taken = [...over, ...notes]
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
        const under = (box: number[], these: number[][]) => these.some((r) => r[0] < box[2] && r[2] > box[0] && r[1] < box[3] && r[3] > box[1])
        const free = (box: number[]) => box[0] > 4 && box[2] < width - 64 && box[1] > 14 && box[3] < height - 8 && !under(box, taken)
        // The one the reader opened or points at is written all the same: over another dot if it must be, not under a control.
        const least = under(right, over) && leftSide[0] > 4 && !under(leftSide, over) ? leftSide : right
        const box = free(right) ? right : free(leftSide) ? leftSide : forced ? least : undefined
        if (box) {
          taken.push(box)
          el.dataset.flip = box === leftSide ? '1' : '0'
        } else labelled = false
      }
      el.dataset.labelled = labelled ? '1' : '0'
    }
  }
  const tagWidths = new Map<HTMLElement, { at: number; w: number }>()
  /** Stands the Village's two name tags, for the building selected and the one pointed at, over their roofs. */
  function placeTags() {
    for (const el of page.all('[data-tag]')) {
      const f = el.dataset.building && view?.village ? front(el.dataset.building) : undefined
      const top = f && drawnTop(f)
      if (!f || top === undefined) {
        if (!el.hidden) el.hidden = true
        continue
      }
      const ring = plan(f)
      const s = ring.reduce((sum, [a]) => sum + a, 0) / ring.length,
        d = ring.reduce((sum, [, b]) => sum + b, 0) / ring.length
      const projected = new T.Vector3(...world(s, d, top + 0.5)).project(camera)
      const x = ((projected.x + 1) * width) / 2,
        y = ((1 - projected.y) * height) / 2
      const out = x < 6 || x > width - 6 || y < 20 || y > height - 10
      if (el.hidden !== out) el.hidden = out
      if (out) continue
      // A tag is as wide as its name: measured when the page changes, and not in every frame of a drag.
      let wide = tagWidths.get(el)
      if (!wide || wide.at !== page.version) tagWidths.set(el, (wide = { at: page.version, w: el.offsetWidth }))
      el.style.left = T.MathUtils.clamp(x, 8 + wide.w / 2, width - wide.w / 2 - 8) + 'px'
      el.style.top = y + 'px'
      el.style.setProperty('--stem', '0px')
    }
  }
  /** Stands each house pin over its parcel centre, and hides those out of view. */
  function placeHouses() {
    host.dataset.near = camera.zoom >= 2.4 ? 'true' : 'false'
    for (const el of page.all('[data-house]')) {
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
    for (const el of page.all('[data-place-dot]')) {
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
    loop.request()
  }
  /** Asks for a frame because the map is moving: its shadows are drawn again only if the view has left the map that holds them. */
  function glide() {
    gliding = true
    loop.request()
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
  /** Where the last view chosen for the reader put the camera. */
  let framed: Pose | undefined
  /** The view being flown to, or the one the camera is settling on. */
  const heading = () => flight?.to ?? controls.goal
  /**
   * A pose with what is opened in the part of the map that stays in sight: what the pose looks at, or the
   * point given. On a phone a record is a sheet of half the atlas, standing on the bar at the foot
   * (landmarks.css, phone.css), and the middle of the map lies behind it. The sheet itself is not measured:
   * it is lower while a record is still loading, and it may be drawn up over the whole screen.
   */
  function inSight(to: Pose, point?: Point): Pose {
    const atlas = host.closest<HTMLElement>('.atlas.selected')
    if (!atlas || !window.matchMedia(phoneQuery).matches) return to
    const strip = height - atlas.clientHeight / 2
    // The name of a place or a building stands some 120 px over the middle of what is shown.
    const named = view.place || view.building
    const [x, z] = point ? local(point) : [to.x, to.z]
    const below = (((x - to.x) * Math.sin(to.turn) + (z - to.z) * Math.cos(to.turn)) * Math.cos(to.tilt) * to.zoom * height) / 2400
    const up = Math.max(0, height / 2 + below - (named ? Math.min(strip - 20, Math.max(0.55 * strip, 215)) : 0.55 * strip))
    const back = (up * 2400) / height / to.zoom / Math.cos(to.tilt)
    return { ...to, x: to.x + back * Math.sin(to.turn), z: to.z + back * Math.cos(to.turn) }
  }
  function focus(instant = false) {
    choose(instant)
    framed = heading()
  }
  /** Flies to what is selected, or to the whole island with nothing selected. */
  function choose(instant: boolean) {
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
      fly(inSight({ x, y: 0, z, zoom: Math.min(2400 / span, (2400 * width) / height / span), ...toward(direction) }), instant)
      return
    }
    // A landmark is shown from its own chosen view, in any year, and the camera takes its time getting there.
    const mark = !village && !place && !building ? view.landmark : undefined
    // In an earlier year there are no buildings to frame, so the view widens to show the island round it.
    if (mark) return fly(inSight(poseOf(inPeriod(release.geometry, view.year) ? mark : { ...mark, span: Math.max(mark.span * 4, 1200), tilt: 45 }, width, height)), instant, flightTime)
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
      fly(inSight({ x: at.x, y: at.y, z: at.z, zoom: Math.min(45, (2400 * width) / height / 48), ...toward(offset) }), instant)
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
    // A narrow map with the time and the years over it, as beside the panel on a phone held sideways, shows the
    // whole island between the two. Its pins reach 0.29 of the map's height below the middle, and its labels
    // 16 px more. A map too low for both keeps the island at a fair size.
    const between = width < 650 && !span && page.boxes('.dockYear').length > 0
    const room = between ? Math.min(1, Math.max(0.75, (height - 180) / (0.63 * height))) : 1
    const lift = between ? Math.min(0.12 * height, Math.max(0, 118 - (0.5 - 0.29 * room) * height)) : 0
    // Leave room above the plan for the always-visible accuracy note on narrow screens.
    const overview = zoom * room * (width < 650 && view.year === 1927 ? 0.83 : 1)
    const fit = span ? Math.min(2400 / span, (2400 * width) / height / span) : Math.max(limits.zoom[0], overview)
    const tilted = direction.y / direction.length()
    // An earlier year shows the island, not the place, and a record may lie over where the place is.
    const opened = historical ? place?.point : undefined
    fly(inSight({ x, y: poolView ? 3.1 : 0, z: z + (lift * 2400) / height / fit / tilted, zoom: fit, ...toward(direction) }, opened), instant)
  }
  /** Sizes what goes by the level: the pixels a picture at rest is drawn with, and the shadow map. The picture's own pixels are set as it is drawn. */
  function fit() {
    if (!width || !height) return
    restRatio = ratioFor(width, height, window.devicePixelRatio, level)
    packed.pixels = Math.max(1, restRatio)
    if (sun.shadow.mapSize.x !== shadowSize()) {
      // A map of another size is made afresh the next time shadows are drawn.
      sun.shadow.mapSize.setScalar(shadowSize())
      sun.shadow.map?.dispose()
      sun.shadow.map = null
      fresh = true
    }
  }
  function resize() {
    width = host.clientWidth
    height = host.clientHeight
    page.resized()
    if (!width || !height) return
    const reshaped = shape !== (shape = `${width}x${height}`)
    const aspect = width / height
    camera.top = half
    camera.bottom = -half
    camera.left = -half * aspect
    camera.right = half * aspect
    zoom = width < 650 ? Math.min(0.53, aspect * 0.88) : Math.min(0.91, aspect * 0.584)
    limits.zoom[0] = Math.min(0.45, zoom * 0.75)
    camera.updateProjectionMatrix()
    unfitted = true
    if (!view) return
    // A view chosen for the reader is framed again in a map of another shape. Where they have gone by themselves they
    // stay.
    // Opening a building narrows the map while the camera is on its way there: let it carry on.
    if (reshaped && !(framed && strayed(framed, heading(), limits, height))) focus(!flight)
    // Drawn before the browser shows the map in its new shape.
    urgent = true
    loop.draw(performance.now())
  }
  /**
   * Gives the canvas the size of the map. That clears it, so it is done only right before a frame is drawn: until then the
   * last picture stays, stretched to the new shape.
   */
  function size() {
    unfitted = false
    renderer.setSize(width, height, false)
    fit()
    shade?.resize(width, height, renderer.getPixelRatio())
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
    water.today(today)
    // Today's land is part of what is shown today only (`town`).
    if (today && shore) terrain.visible = false
    nowadays(today)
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
  let arriving = false,
    gone = false
  /**
   * The island's measured buildings and trees, once fetched. Made a piece to a task (breathe.ts) and
   * held aside until all of it is made, so that no frame draws half an island.
   */
  async function island(buildings: IslandBuilding[], find: (way: number) => IslandBuilding[], grown?: Grove, grounds?: Grounds, tiles?: GroundTiles) {
    if (arriving) return
    arriving = true
    const made: (() => void)[] = []
    /** Ends the task. False, with what was made let go, where the map has gone meanwhile. */
    const next = async () => {
      await breathe()
      if (!gone) return true
      for (const letGo of made) letGo()
      return false
    }
    if (!(await next())) return
    if (grounds) basins(grounds.pools.map((p) => p.r))
    // Its worker is let go with the rest of the scene (`destroy`).
    const mesh = islandMesh(buildings, true, true, undefined, (roofing = roofsRemote(() => pending())))
    made.push(() => dispose(mesh.group))
    if (!(await next())) return
    // What lies on the ground, cut back to today's shore, for all that is made of it below.
    // The squares of close ground come cut back already (scripts/compile-tiles.ts).
    if (trim && grounds && !tiles) grounds = landward(grounds, trim)
    const laidOut = grounds && yards({ ...grounds, cars: [...(grounds.cars ?? []), ...kerbside] }, grown, tiles && { ...tiles, ready: () => request() })
    if (laidOut) made.push(() => laidOut.dispose())
    if (!(await next())) return
    const posts = grounds && poles(grounds)
    if (posts) made.push(() => posts.dispose())
    if (!(await next())) return
    const under = undergrowth(data, water.present, laidOut?.covered, grounds && [...rooted(beside(hedgerows(grounds.barriers, undefined, (x, z) => !!water.present && (water.present.toLand(x, z) > 0 || amongRocks(x, z))), grounds.barriers)), ...thicket().filter(({ x, z }) => !mown(x, z)), ...bedding(grounds.planting ?? { strips: [], shrubs: [] }), ...courtPlants])
    made.push(() => under.dispose())
    if (!(await next())) return
    // Of the thousands of surveyed trees, those little over a pixel across are not drawn over the whole island.
    const surveyedTrees = grown && flora(rooted(grounds ? clearOf(grove(grown), grounds.pools.map((p) => p.r), [...(grounds.cars ?? []), ...kerbside]) : grove(grown)), 0.5, 0.0032)
    if (surveyedTrees) made.push(() => surveyedTrees.dispose())
    if (!(await next())) return

    isle = mesh
    // The ground arrives with it: what is made ahead of need now has that to make.
    readiedAhead = false
    if (grounds && laidOut) {
      yard = laidOut
      town.add(yard.group)
      // The ball fields, the courts and the playground, which come a moment later with their own data.
      town.add((pitches = fields(request)).group)
      shownLamps = grounds.lamps ?? []
      town.add((lines = posts!).group)
      // The surveyed streets take the place of the mapped ones, and the lawns, paths and courts that of a park's one sheet.
      // The sheets still answer a click: a court opens the landmark it belongs to.
      ways.visible = !grounds.roads.length
      greens.visible = !grounds.lawns
      strips.visible = false
      if (grounds.lawns) for (const land of shore ? [terrain, shore.land] : [terrain]) lawned(land, grounds.lawns, land !== terrain)
    }
    greenery = under
    town.add(greenery.group)
    if (surveyedTrees) {
      trees = surveyedTrees
      trees.group.name = 'Trees'
      town.add(trees.group)
    }
    roofPads = helipads(buildings)
    measured = find
    town.add(isle.group)
    if (!view) return
    isle.show(view.year)
    pickOut()
    request()
  }
  /**
   * What lies beyond the island, once fetched: Harbour Island and the mainland and port shores, the
   * ships that come and go in the channel between them, and the bridges with Bayshore Boulevard where
   * they land. Today's, and added to what an earlier year hides. Called without a part that could not
   * be had: life then goes on without it, and without the bridges the map's own flat lines stand for them.
   */
  function port(found?: PortData, across?: Bridges, city?: FarData) {
    if (answered) return
    answered = true
    if (found) {
      beyond = portScene(found)
      if (found.water) water.bed(found.water)
    }
    spans = across ?? undefined
    if (across) {
      // Each of them takes the page a good part of a second to make: one at a time, with the page's own turn between them,
      // and none while the hand is on the map.
      const next = [
        () => {
          decksOver = bridgeMesh(across)
          town.add(decksOver.group)
          crossings.visible = false
          // Their close forms are made ahead of need too.
          readiedAhead = false
        },
        () => {
          town.add((landing = bayshoreMesh(across)).group)
          readiedAhead = false
        },
        () => {
          avenue = flora(landing!.trees, 0.5, 0.0032)
          avenue.group.name = 'Bayshore trees'
          town.add(avenue.group)
          readiedAhead = false
        },
      ]
      const lay = () => {
        next.shift()!()
        laying = next.length ? idle(lay, true) : 0
        request()
      }
      laying = idle(lay, true)
    }
    shores(city)
    request()
  }
  /** The far shores, plain without `city` and with it as they stand. It may come after the rest, and they are then made anew. */
  function shores(city?: FarData) {
    // Without the city there is nothing to add to the shores that stand, and with it nothing to add to those that have it.
    if (!beyond || (far && (!city || far.city))) return
    if (far) {
      town.remove(far.group)
      far.dispose()
    }
    // The docks of the far shores were read from a map that has the finger piers of the island's own marina too, as slabs twice as wide as they are:
    // they lay across the boats and over the piers that marina.ts draws there from the lidar.
    if (city && water.present) {
      const own = water.present
      city = { ...city, docks: city.docks.filter(([, , x, z]) => own.toLand(x, z) >= 125) }
    }
    far = farShore(beyond, spans?.landing, city)
    town.add(far.group)
    if (far.city) founding = idle(buildFar, true)
    request()
  }
  let down: PointerEvent | undefined
  function onDown(e: PointerEvent) {
    down = e.isPrimary && e.button === 0 ? e : undefined
  }
  function onUp(e: PointerEvent) {
    const from = down
    down = undefined
    if (!from || !view || !(town.visible || street?.group.visible) || Math.hypot(from.clientX - e.clientX, from.clientY - e.clientY) > 5) return
    const ray = cast(e)
    // On the street only the street model can be picked. A drag to look around never selects.
    const hit = ray.intersectObjects<T.Mesh>(
      [
        ...(town.visible && !view.walk ? [...(isle?.pick ?? []), ground, strips, greens, landmark?.visible ? landmark : poolOverview] : []),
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
      [...(town.visible ? [...(isle?.pick ?? []), ground, strips, greens, streetOverview] : []), ...(shore && town.visible ? [shore.land] : [terrain]), water.mesh],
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
  // A hidden page is not woken by the clock. Shown again, it is drawn once, at the real time if the clock is live.
  const woken = () => {
    if (document.hidden) loop.hide()
    else drift()
  }
  /** Eases the map to a changed view, from wherever it is bound. */
  function ease(change: (p: Pose) => Pose) {
    const from = heading()
    flight = undefined
    controls.aim(change(from))
  }
  /** The thirty second test of the measurements: the map at rest, dragged, zoomed and turned, or the street walked and looked along. */
  function trial(): Stage[] {
    if (view?.walk) {
      const key = (type: 'keydown' | 'keyup') => canvas.dispatchEvent(new KeyboardEvent(type, { key: 'ArrowUp', bubbles: true }))
      let turned = 0
      const look = (to: number) => {
        walker.rotate(to - turned)
        turned = to
      }
      return [
        { name: 'rest', seconds: 6 },
        { name: 'walk', seconds: 12, moves: true, begin: () => key('keydown'), end: () => key('keyup') },
        { name: 'look', seconds: 12, moves: true, step: (t) => look(0.9 * Math.sin(t * 1.2)), end: () => look(0) },
      ]
    }
    let from = controls.goal
    const hold = () => {
      flight = undefined
      from = controls.goal
    }
    const back = () => controls.aim(from)
    // The same calls a pointer makes (controls.ts), so the map moves as it does under a hand.
    return [
      { name: 'rest', seconds: 6 },
      { name: 'drag', seconds: 8, moves: true, begin: hold, step: (t) => controls.aim(pan(from, 320 * Math.sin(t * 1.6), 140 * Math.sin(t * 0.8), height), true), end: back },
      { name: 'zoom', seconds: 8, moves: true, begin: hold, step: (t) => controls.aim({ ...from, zoom: from.zoom * Math.exp(0.9 * Math.sin(t * 1.3)) }, true), end: back },
      { name: 'turn', seconds: 8, moves: true, begin: hold, step: (t) => controls.aim(orbit(from, 420 * Math.sin(t * 1.1), 60 * Math.sin(t * 0.7), height), true), end: back },
    ]
  }
  const panel = perf ? overlay(host, perf, trial) : undefined
  // A phone takes the graphics card away from a page behind another, and a driver may start anew. Nothing is drawn until it
  // is given back, which the renderer asks for, and then all of it is. Only when it stays away does the page say so.
  function onLost() {
    lost = true
    clearTimeout(missing)
    missing = setTimeout(fail, 4000)
  }
  function onFound() {
    lost = false
    clearTimeout(missing)
    // Everything is sent to the card again of its own accord, but for the shadows, which were drawn there.
    fresh = true
    options.found?.()
    request()
  }
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerleave', onLeave)
  canvas.addEventListener('dblclick', onDouble)
  canvas.addEventListener('keydown', onKey)
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onFound)
  document.addEventListener('visibilitychange', woken)
  reduced.addEventListener('change', request)
  return {
    update,
    houses,
    /** The landmark pins changed: their year, filter, hover or selection. */
    pins: () => {
      pinned = ''
      page.touch()
      loop.request()
    },
    /**
     * The time of day to draw: an instant the reader chose, 'live' to follow the real time, or
     * nothing for the fixed sun (an earlier year, or the atlas as it was before it had a clock).
     * It changes only the clock and asks for one frame; however fast a slider is dragged, one
     * frame waits. Shadows are drawn again only when the sun has moved enough to show.
     */
    time(at?: number | 'live') {
      timed = at !== undefined
      if (at === 'live') hours.resume()
      else hours.hold(at ?? hours.time())
      loop.request()
    },
    /** Map life on or off. Off, nothing that moves is drawn or worked out, and nothing asks for a frame on its account. */
    life(on: boolean) {
      if (lively === on) return
      lively = on
      loop.request()
    },
    island,
    port,
    shores,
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
      gone = true
      panel?.()
      perf?.dispose()
      walker.dispose()
      controls.dispose()
      observer.disconnect()
      watcher.disconnect()
      page.dispose()
      loop.dispose()
      clearTimeout(glance)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('dblclick', onDouble)
      canvas.removeEventListener('keydown', onKey)
      cancelAnimationFrame(looking)
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onFound)
      clearTimeout(missing)
      document.removeEventListener('visibilitychange', woken)
      reduced.removeEventListener('change', request)
      if (rings) disposeMarks(rings)
      dispose(scene)
      water.dispose()
      greenery?.dispose()
      yard?.dispose()
      shore?.dispose()
      pitches?.dispose()
      airfield.dispose()
      south.dispose()
      lines?.dispose()
      lanterns?.dispose()
      trees?.dispose()
      around.dispose()
      docks?.dispose()
      life?.dispose()
      waiting?.dispose()
      if (swimmer) disposeSwim(swimmer)
      far?.dispose()
      decksOver?.dispose()
      landing?.dispose()
      avenue?.dispose()
      beacons?.dispose()
      farLamps?.dispose()
      shopGlow?.dispose()
      for (const glow of campusGlow) glow.dispose()
      if (making) settle(making)
      if (founding) settle(founding)
      if (laying) settle(laying)
      lamps?.dispose()
      sun.shadow.dispose()
      shade?.dispose()
      disposeSurfaces()
      leavesNight.value = 0
      packed.pixels = 1
      if (warming) settle(warming)
      if (readying) settle(readying)
      if (buildingOn) settle(buildingOn)
      roofing?.dispose()
      warmed = true
      pace.dispose()
      lesser.dispose()
      posting = []
      handing.begin()
      handing.mesh.geometry.dispose()
      // A canvas that has gone with its page gives its context up now, and not at the browser's next collection: that
      // comes when the page's own memory fills, not the card's, and until then the context keeps its drawing buffer and
      // counts against the few a browser allows. A canvas still on the page keeps it: one let go cannot draw there again.
      if (!canvas.isConnected) renderer.forceContextLoss()
      renderer.dispose()
    },
  }
}
