// Map life: everything that moves on today's island, drawn by instances (batch.ts).
//
// This is the only part of it that knows three.js. It asks each stream what is about at the
// movers' time (traffic.ts, waterways.ts, airways.ts), stands each mover in a slot of the
// batches, and lays the lights and wakes. It keeps no time and asks for no frame: the scene's
// one loop calls `update()` from its own frame, and stops calling it when nothing may move.
import * as T from 'three'
import { threshold } from '../day-rhythm'
import type { AtlasData } from '../geo'
import type { Bridges } from '@/content/bridges'
import { craft, type Craft } from '../marina'
import { trailerLot, trailers } from '../trailers'
import { waterLevel } from '../water'
import { batches, shaped, soft, within, type Berth, type Pane } from './batch'
import { type Act, acts, aeroplane, aground, barge, bikeColors, bikeForm, bikeShade, bikeTable, boat, body, bodyShade, car, carBodies, carBody, carForm, carLong, cart, cartKinds, childSeat, collarAt, dogColors, dogForm, dogShade, dogTable, dress, freighter, headBone, helicopter, jointsAt, leash, liner, paddle, paddleAt, police, rotor, shipSize, stroller, table, trailer, tug, wardrobe } from './models'
import { paddlers, share, stroke } from './paddlers'
import { boats } from './rigs'
import { flat } from './roads'
import { census, type Model, type Seen, type Sort, type Stream } from './schedule'
import { streetLife } from './traffic'

/** What goes along with something that is counted already: a dog with its walker, a stroller with who pushes it, a trailer and the boat on it with their truck. */
const towed: ReadonlySet<Model> = new Set<Model>(['dog', 'stroller', 'rotor', 'barge', 'trailer'])

/**
 * How many of each model there is room for. A mover with no room is not drawn, and one that lost its
 * place for a moment would be seen to blink, so each has room for the most there ever are at once
 * and some to spare. tests/atlas-life-traffic.test.ts counts the streets through three days without the
 * bridges, and tests/atlas-life-bridges.test.ts the streets and the water with them, which is more: the
 * cars along Bayshore, the walkers beside it and the boats that go under.
 */
export const room: Record<Model, number> = {
  saloon: 190,
  tall: 148,
  pickup: 66,
  cart: 37,
  person: 460,
  child: 48,
  dog: 100,
  cyclist: 195,
  stroller: 42,
  trailer: 16,
  'runabout-dry': 12,
  'skiff-dry': 12,
  aeroplane: 10,
  helicopter: 6,
  rotor: 6,
  sloop: 9,
  'sloop-sail': 40,
  racer: 3,
  'racer-sail': 12,
  cruiser: 21,
  runabout: 34,
  skiff: 22,
  tender: 4,
  kayak: 8,
  dinghy: 6,
  // One large vessel is under way in the ship channel at a time, and up to three cruise ships lie at
  // the terminals, each with her tug and police boat while she is under way, and a barge's tug besides (shipping.ts).
  liner: 4,
  freighter: 2,
  tanker: 2,
  tug: 5,
  barge: 2,
  police: 4,
}
/** How long each model is, in metres: what the far view enlarges it by. */
const lengths: Record<Model, number> = {
  ...carLong,
  cart: 2.4,
  person: 1.7,
  child: 1.15,
  dog: 0.8,
  cyclist: 1.8,
  stroller: 0.95,
  // What a truck draws is enlarged by as much as the truck, so that it stays on its ball (rigs.ts, `boats`).
  trailer: carLong.pickup,
  'runabout-dry': carLong.pickup / boats.runabout,
  'skiff-dry': carLong.pickup / boats.skiff,
  aeroplane: 9,
  helicopter: 10,
  rotor: 10,
  sloop: craft.sloop.long,
  'sloop-sail': craft.sloop.long,
  racer: craft.racer.long,
  'racer-sail': craft.racer.long,
  cruiser: craft.cruiser.long,
  runabout: craft.runabout.long,
  skiff: craft.skiff.long,
  tender: craft.tender.long,
  kayak: craft.kayak.long,
  dinghy: craft.dinghy.long,
  liner: shipSize.liner.long,
  freighter: shipSize.freighter.long,
  tanker: shipSize.tanker.long,
  tug: shipSize.tug.long,
  barge: shipSize.barge.long,
  police: shipSize.police.long,
}
/**
 * In the far view a car is less than a pixel and an aircraft is two. Things are drawn larger
 * there so the island can be seen to be alive, in the manner of the pieces on a model of a
 * town: up to `most` times their size, and no larger than `pixels` long on the screen. The owner
 * looked at the whole island on 2026-12-21 and saw nothing moving, at up to three times and six
 * pixels: so what is on the road is now drawn at least eight and a half pixels long, a boat
 * thirteen, and what flies, which has the sky to itself, twenty-seven. Close in, each is its true
 * size. From far off this is much larger than life: a car is drawn longer than a house.
 *
 * A person is still only seven pixels tall over the Village, and at true size the pavements read
 * as empty however many are on them. So people are drawn up to half as large again until they
 * stand `pixels` tall, which is close in over a single block: never so large that someone is
 * taller than a car is long. A dog is enlarged as its walker is. Below `least` pixels people are
 * not drawn at all.
 *
 * A ship is the largest thing that moves and is seen from the whole island at her true size, but
 * on a phone a cruise ship is then twenty pixels long and a freighter a dark sliver on dark water.
 * Out in the cut, and only there (shipping.ts), she is drawn up to `most` times her size, until a
 * cruise ship is `pixels` long. Every ship is measured by the cruise ship, so that a barge and
 * her tug, or two ships passing, are drawn larger by the same amount and keep their places. The
 * cut has room for no more: drawn at the most, no hull reaches the land (tests/atlas-life-ships.test.ts).
 * A cruise ship's tug and police boat would then be three pixels and one: out in the cut, where
 * they keep on her line ahead of her and astern (shipping.ts), they grow by their own length
 * instead, until they are `pixels` long, as the island's own boats nearly are, or `most` times
 * their size. Then neither is wider than she is drawn, and the water between them and her is
 * enough that, both drawn at their most, they stay apart (tests/atlas-life-ships.test.ts).
 */
export const enlarge = {
  road: { pixels: 8.5, most: 11 },
  water: { pixels: 13, most: 7 },
  air: { pixels: 27, most: 16 },
  people: { pixels: 12, most: 1.5, least: 1.5 },
  ship: { pixels: 44, most: 1.5 },
  escort: { pixels: 12, most: { tug: 4, police: 9 } as Partial<Record<Model, number>> },
}
const flies = (model: Model) => model === 'aeroplane' || model === 'helicopter' || model === 'rotor'
const rolls = (model: Model) => model === 'saloon' || model === 'tall' || model === 'pickup' || model === 'cart' || model === 'cyclist' || model === 'trailer' || model === 'runabout-dry' || model === 'skiff-dry'

/** What a frame is drawn for. */
export type Look = {
  /** Screen pixels to a metre. */
  scale: number
  /** 0 by day to 1 at night: how far the lamps are on. */
  dark: number
  /** The way to the sun, and how dark a shadow it casts: 0 for none. */
  sun: T.Vector3
  shade: number
  /** The share of the movers that are drawn: less on a machine that draws less. */
  share: number
  /** How much of everything is there: less for a moment after the movers' clock jumps. */
  arrive: number
  /** The middle of the view on the ground, and how far from it the view reaches, in metres. */
  x: number
  z: number
  reach: number
  /** The frame itself, where the map is looked down on: what is outside it is not drawn. */
  pane?: Pane
}

/** Streams from elsewhere: with acts of their own for their people (figure.ts), and stiff things of their own that `Seen.model` may name. */
export type Extra = { streams: Stream[]; acts?: Record<string, Act>; things?: (Berth & { long: number })[]; /** Those who stay at a place (places.ts), fetched and made the first time the view is near enough to see one. */ crowd?: { from: number; make: () => Promise<Crowd> }; dispose?: () => void }
/** Movers that are drawn by batches of their own. `update` stands them for a frame and says how many are in the view. */
export type Crowd = { group: T.Object3D; cost(): { triangles: number; draws: number }; update(sim: number, look: Look): number; clear(): void; dispose(): void }
/**
 * How many pixels a meter is drawn in from which a car has a body of its own and not only the outline of its sort, and from which it is drawn in full;
 * from which a golf cart is; from which a person has his hands and his hat, and he has arms and legs at all. From `limbs` on, too, a shadow has the shape of what throws it.
 */
export const close = { body: 2.2, car: 5, cart: 9, person: 12, limbs: shaped }
const isCar = (model: Model): model is keyof typeof carBodies => model === 'saloon' || model === 'tall' || model === 'pickup'
/** Which body, or which cart, one with this number has. */
const own = (s: Seen) => (isCar(s.model) ? s.model + carBody(s.model, s.id) : s.model === 'cart' ? 'cart' + Math.floor(threshold(Math.abs(s.id) % 1e9, 641) * cartKinds) : s.model)

/**
 * The movers of today's island. `dry` says whether a place is on the land. `more` adds what is
 * not on the streets: the boats and the aircraft. `bridges` is the measured way over the water and
 * Bayshore beyond it (public/bridges.json): with it the cars, the walkers and the cyclists use
 * both, and without it they come and go at the map's own ends, as they did before it was measured.
 * The scene makes the `streets` in a turn of their own before this, and hands them over.
 */
export function islandLife(data: AtlasData, dry: ((x: number, z: number) => boolean) | undefined, more: Extra[] = [], bridges?: Bridges, streets = streetLife(data, dry, bridges)) {
  const streams = [...streets.streams, ...(more.length ? [paddlers()] : []), ...more.flatMap((m) => m.streams)]
  const list = census(2200)
  const forms = (kind: Craft, rig: 'bare' | 'sail' = 'bare') => boat(kind, rig)
  const fleet: Berth[] = (
    [
      ['saloon', car('saloon')],
      ['tall', car('tall')],
      ['pickup', car('pickup')],
      ['stroller', stroller()],
      ['trailer', trailer(), () => trailer(true)],
      ['runabout-dry', aground('runabout')],
      ['skiff-dry', aground('skiff')],
      ['aeroplane', aeroplane()],
      ['helicopter', helicopter()],
      ['rotor', rotor()],
      ['sloop', forms('sloop')],
      ['sloop-sail', forms('sloop', 'sail')],
      ['racer', forms('racer')],
      ['racer-sail', forms('racer', 'sail')],
      ['cruiser', forms('cruiser')],
      ['runabout', forms('runabout')],
      ['skiff', forms('skiff')],
      ['tender', forms('tender')],
      ['kayak', forms('kayak')],
      ['dinghy', forms('dinghy')],
      ['liner', liner()],
      ['freighter', freighter('freighter')],
      ['tanker', freighter('tanker')],
      ['tug', tug()],
      ['barge', barge()],
      ['police', police()],
    ] as const
  ).map(([key, form, near]) => ({ key, form, near, capacity: room[key] }))
  fleet.push({ key: 'leash', form: leash(), capacity: 90 }, { key: 'paddle', form: paddle(), capacity: room.kayak })
  // Every body a car can have has room for all of its sort: who is about changes, and none is to be missing.
  for (const kind of ['saloon', 'tall', 'pickup'] as const)
    for (let k = 0; k < carBodies[kind]; k++) {
      const far = carForm(kind, k, false)
      fleet.push({ key: kind + k, form: { ...far, cast: far.positions }, near: () => carForm(kind, k, true), capacity: room[kind] })
    }
  for (let k = 0; k < cartKinds; k++) {
    const far = cart(k)
    fleet.push({ key: 'cart' + k, form: { ...far, cast: far.positions }, near: () => cart(k, true), capacity: room.cart })
  }
  // The trailers that stand in the lot at the ramp are drawn with the south end (../trailers.ts), of bars thinner than the scene's shadow
  // map can hold, and lay on the ground with no weight. What they throw is drawn here, from the same bars, beside those that are driven about.
  const row = trailers.filter((t) => t.carries !== 'boat').map(({ hitch, end, long }) => ({ x: (hitch[0] + end[0]) / 2, z: (hitch[1] + end[1]) / 2, turn: Math.atan2(end[1] - hitch[1], hitch[0] - end[0]), long }))
  const [mx, mz] = [0, 1].map((k) => row.reduce((sum, t) => sum + (k ? t.z : t.x), 0) / row.length)
  const bars: number[] = []
  type P = [number, number, number]
  const tri = (a: P, b: P, c: P) => [a, b, c].forEach(([x, y, z]) => bars.push(x - mx, y - flat, z - mz))
  trailerLot({ tri, quad: (a, b, c, d) => (tri(a, b, c), tri(a, c, d)) })
  const none = Array(9).fill(0) as number[]
  fleet.push({ key: 'trailers', form: { positions: none, normals: none, colours: none, paint: [0, 0, 0], shade: [[0, 0, 0, 0, 0, 0]], cast: bars }, capacity: 1 })
  const others: Record<string, number> = {}
  for (const thing of more.flatMap((m) => m.things ?? [])) {
    fleet.push(thing)
    others[thing.key] = thing.long
  }
  const riders = room.cyclist * 2,
    all = { ...acts, ...Object.assign({}, ...more.map((m) => m.acts ?? {})) } as Record<string, Act>
  const batch = batches(
    fleet,
    [
      { key: 'body', forms: [body.near, body.far, body.speck], poses: table(all), colors: wardrobe(), head: [headBone, jointsAt[headBone][1]], shade: bodyShade, capacity: room.person + room.child + riders },
      { key: 'dog', forms: [dogForm.near, dogForm.far], poses: dogTable(), colors: dogColors(), head: [-9, 0], shade: dogShade, capacity: room.dog },
      { key: 'bicycle', forms: [bikeForm.near, bikeForm.far], poses: bikeTable(), colors: bikeColors(), head: [-9, 0], shade: bikeShade, capacity: room.cyclist },
    ],
    2200,
  )
  const sizes = { ...lengths, ...others } as Record<string, number>
  const used = Object.fromEntries(Object.keys(room).map((key) => [key, 0])) as Record<Model, number>
  const counts = {} as Record<Sort, number>
  let total = 0,
    drawn = 0,
    near = 0,
    lit = 0,
    digest = 0
  // The lights that stand where they are (the airfield's) are laid through one function, made once, at the night's strength.
  let glowing = 0,
    least = 0
  const lamp = (x: number, y: number, z: number, turn: number, long: number, across: number, r: number, g: number, b: number) =>
    batch.glow(x, y, z, turn, Math.max(long, least), Math.max(across, least), r * glowing, g * glowing, b * glowing)

  const up = new T.Vector3(0, 1, 0)
  let warmed = 0
  const wanted = more.find((m) => m.crowd)?.crowd
  let crowd: Crowd | undefined,
    asked = false,
    gone = false
  return {
    group: batch.group,
    cost() {
      const [a, b] = [batch.cost(), crowd?.cost()]
      return b ? { triangles: a.triangles + b.triangles, draws: a.draws + b.draws } : a
    },
    streets,
    /**
     * Works out who is about at a time, a part at a call, and returns whether there is more to do: first the ways
     * of those on the streets, for some milliseconds, and then one stream at a call.
     * The first picture of a new island asks for some hundreds of ways at once, which is a noticeable
     * wait: called from the browser's idle moments before the island is shown, this spreads it out. It
     * draws nothing and changes no answer, and a picture asked for before it is done is only slower.
     */
    warm(sim: number): boolean {
      if (warmed >= streams.length) return false
      const stop = performance.now() + 8
      if (!streets.ready(sim, () => performance.now() > stop)) return true
      list.clear()
      streams[warmed++].each(sim, list)
      list.clear()
      return warmed < streams.length
    },
    /**
     * Stands everything that is about at the movers' time `sim`, and returns how many things
     * are in being, drawn or not: with none, nothing needs another frame.
     */
    update(sim: number, look: Look): number {
      list.clear()
      const people = look.scale * 1.7 * enlarge.people.most >= enlarge.people.least
      for (const stream of streams) stream.each(sim, list)
      batch.begin(look.sun, look.shade, look.scale >= close.limbs, look.x, look.z)
      for (const key in used) used[key as Model] = 0
      for (const key in counts) counts[key as Sort] = 0
      drawn = 0
      near = 0
      digest = 0
      const night = look.dark > 0.35 ? (look.dark - 0.35) / 0.65 : 0
      for (let i = 0; i < list.n; i++) {
        const s = list.items[i]
        counts[s.sort] = (counts[s.sort] ?? 0) + (towed.has(s.model) || (s.sort !== 'boat' && (s.model === 'runabout-dry' || s.model === 'skiff-dry')) ? 0 : 1)
        digest = (digest + Math.round(s.x * 10) * 31 + Math.round(s.z * 10) * 17 + (s.id % 1009)) | 0
        if (s.small && !people) continue
        // A machine that draws less draws a share of the movers; a ship is one of very few and is always drawn.
        if (look.share < 1 && s.lights !== 5 && threshold(s.id, 900) >= look.share) continue
        if (used[s.model] !== undefined && used[s.model]++ >= room[s.model]) continue
        const ship = s.lights === 5,
          escort = ship && s.own
        const most = s.small ? enlarge.people : flies(s.model) ? enlarge.air : rolls(s.model) ? enlarge.road : ship ? enlarge.ship : enlarge.water
        const long = s.small ? lengths.person : ship ? lengths.liner : sizes[s.model]
        const grow = Math.min(most.most, Math.max(1, most.pixels / (long * s.size * look.scale)))
        // The ship's own enlargement, which the places of a tow follow; a cruise ship's escort grows by its own length where it is.
        const hull = 1 + (grow - 1) * s.grow
        const larger = escort ? 1 + (Math.min(enlarge.escort.most[s.model] ?? 1, Math.max(1, enlarge.escort.pixels / (sizes[s.model] * look.scale))) - 1) * s.grow : hull
        const size = s.size * larger
        const fade = s.fade * look.arrive
        // A part carried on something drawn larger rises with it, and one of a tow moves out along it.
        const x = s.x + Math.cos(s.turn) * s.ahead * (hull - 1),
          z = s.z - Math.sin(s.turn) * s.ahead * (hull - 1)
        drawn++
        // In or near the view: what is high up is seen further off than what is on the ground under it. A thing that
        // stands where it is counts as moving only while it is coming or going.
        const off = Math.hypot(s.x - look.x, s.z - look.z) - (s.y - s.floor) * 2
        if (!(s.still && s.fade >= 1) && off < look.reach) near++
        // What is out of the view is not sent to the card, nor its lights: a ship's reach far.
        // What is low and small shows only in the frame itself, or a little beside it with its shadow and its lamps.
        if (off > look.reach + (ship ? 700 : 40)) continue
        if ((s.small || rolls(s.model)) && !within(look.pane, s.x - look.x, s.z - look.z, s.y)) continue
        const pixels = look.scale * larger
        if (s.model === 'person' || s.model === 'child' || s.model === 'dog' || s.model === 'cyclist') {
          const form = pixels >= close.person ? 0 : pixels >= close.limbs ? 1 : 2
          if (s.model === 'dog') {
            batch.bend('dog', form, s.act, s.phase, s.look, s.girth, 1, x, s.y, z, s.turn, s.pitch, s.roll, size, fade, s.floor, s.slope)
            if (s.lead && form < 2) {
              // The lead, from the hand to the collar: where the walker is drawn larger, he and his dog are drawn larger about their own feet, and it reaches from the one to the other.
              const c = Math.cos(s.turn),
                sn = Math.sin(s.turn)
              const [ax, ay, az] = [x + (c * collarAt[0] + sn * collarAt[2]) * size, s.y + collarAt[1] * size, z + (-sn * collarAt[0] + c * collarAt[2]) * size]
              const [hx, hy, hz] = [s.hx, s.floor + (s.hy - s.floor) * larger, s.hz]
              const flat = Math.hypot(ax - hx, az - hz)
              batch.stand('leash', false, hx, hy, hz, Math.atan2(-(az - hz), ax - hx), Math.atan2(ay - hy, flat), 0, Math.hypot(flat, ay - hy), 1, 1, 1, fade, s.floor, 0, 0)
            }
          } else {
            if (s.model === 'cyclist') batch.bend('bicycle', Math.min(1, form), 'roll', s.phase, s.bike, 0, 1, x, s.y, z, s.turn, s.pitch, s.roll, size, fade, s.floor, s.slope)
            // On a bicycle the bicycle's shadow is the rider's too.
            batch.bend('body', form, s.act, s.phase, s.look, s.girth, s.head, x, s.y, z, s.turn, s.pitch, s.roll, size, fade, s.floor, s.slope, s.model !== 'cyclist')
            if (s.child >= 0) batch.bend('body', form, 'carried', 0, s.child, 0, 1.35, x + Math.cos(s.turn) * childSeat[0] * size, s.y + childSeat[1] * size, z - Math.sin(s.turn) * childSeat[0] * size, s.turn, s.pitch, s.roll, size * 0.58, fade, s.floor, s.slope, false)
          }
        }
        // A shadow on the water is a faint thing: the water gives back the sky, not the sun.
        else batch.stand(isCar(s.model) && pixels < close.body ? s.model : own(s), pixels >= (s.model === 'cart' ? close.cart : close.car), x, s.y + s.above * (larger - 1), z, s.turn, s.pitch, s.roll, size, s.r, s.g, s.b, fade, s.floor, s.slope, s.model === 'rotor' ? 0 : s.floor < 0 ? 0.3 : 1)
        // What stands on wheels takes the sky from the ground under it: a soft dark that ends a little beyond its sides.
        if (pixels >= close.limbs && rolls(s.model) && s.model !== 'cyclist' && !s.model.endsWith('-dry') && fade > 0.05) {
          const trailer = s.model === 'trailer'
          batch.glow(x, s.floor + 0.05, z, s.turn, (trailer ? 3.4 : sizes[s.model] + 0.5) * size, (s.model === 'cart' ? 1.7 : trailer ? 2.6 : 2.5) * size, (trailer ? 0.3 : 0.62) * fade, 0, 0, soft.dark, s.slope)
        }
        if (s.model === 'kayak' && pixels >= close.limbs) {
          // Whoever paddles her, and the paddle in his hands: a ring where the blade goes in.
          const t = sim / stroke + share(s.id)
          const beat = t - Math.floor(t)
          const { middle, turn, tip } = paddleAt(beat)
          const c = Math.cos(s.turn),
            sn = Math.sin(s.turn)
          batch.bend('body', pixels >= close.person ? 0 : 1, 'paddle', beat, dress('paddler', threshold(s.id % 1e6, 72)), threshold(s.id % 1e6, 73) - 0.5, 1, x, s.y, z, s.turn, s.pitch, s.roll, size, fade, s.floor)
          batch.stand('paddle', false, x + (c * middle[0] + sn * middle[2]) * size, s.y + middle[1] * size, z + (-sn * middle[0] + c * middle[2]) * size, s.turn + turn, 0, tip + s.roll, size, 0.93, 0.62, 0.12, fade, s.floor)
          const dip = Math.max(0, Math.abs(tip) - 0.5) * 3.4 * fade * (1 - 0.8 * look.dark)
          if (dip > 0.02) {
            const out = 1.12 * Math.sign(tip) * Math.cos(tip) * size
            const [ax, az] = [middle[0] * size + out * Math.sin(turn), out * Math.cos(turn)]
            batch.glow(x + c * ax + sn * az, waterLevel + 0.07, z - sn * ax + c * az, 0, 1.1, 1.1, 0.3 * dip, 0.32 * dip, 0.31 * dip, soft.ring)
          }
        }
        const afloat = s.lights === 3
        if (s.model === 'kayak' && fade > 0.2) {
          // Hers is a slight one, and close astern.
          const k = 0.13 * fade * (1 - 0.82 * look.dark)
          batch.glow(x - Math.cos(s.turn) * 3.3 * size, waterLevel + 0.06, z + Math.sin(s.turn) * 3.3 * size, s.turn, 4.6 * size, 1.5 * size, k, k * 1.06, k * 1.04)
        } else if (afloat && s.speed > 1.2 && fade > 0.2) {
          // A wake: a pale streak astern, longer the faster she goes, and faint after dark.
          const c = Math.cos(s.turn),
            sn = Math.sin(s.turn)
          const long = sizes[s.model] * size
          const k = (1 - 0.82 * look.dark) * fade * Math.min(1, s.speed / 5) * 0.2
          batch.glow(s.x - c * long * (0.55 + s.speed * 0.09), waterLevel + 0.07, s.z + sn * long * (0.55 + s.speed * 0.09), s.turn, long * (0.7 + s.speed * 0.2), long * 0.3 + 0.7, k, k * 1.08, k * 1.06)
        }
        if (ship && fade > 0.2) {
          // Where she is drawn and how large: her wake and her lights go with her.
          const c = Math.cos(s.turn),
            sn = Math.sin(s.turn)
          const long = shipSize[s.model as keyof typeof shipSize].long * size,
            beam = shipSize[s.model as keyof typeof shipSize].beam * size
          if (s.speed > 1.5 && s.model !== 'barge') {
            // A ship's wake: a white streak astern of her, as wide as she is and about as long, and the two arms of
            // the V spreading from her quarters. None while she is brought alongside, and a barge's is her tug's.
            const k = (1 - 0.82 * look.dark) * fade * Math.min(1, s.speed / 4) * 0.24
            const back = long * 0.92
            batch.glow(x - c * back, waterLevel + 0.07, z + sn * back, s.turn, long * 0.84, beam * 1.25, k, k * 1.04, k * 1.03)
            for (const side of [-1, 1]) {
              const heading = s.turn + side * 0.2,
                arm = long * 0.9
              const qx = x - c * long * 0.45 + sn * side * beam * 0.5,
                qz = z + sn * long * 0.45 + c * side * beam * 0.5
              batch.glow(qx - (Math.cos(heading) * arm) / 2, waterLevel + 0.07, qz + (Math.sin(heading) * arm) / 2, heading, arm, beam * 0.35, k * 0.7, k * 0.73, k * 0.72)
            }
          }
          if (night > 0) {
            const k = night * fade
            if (s.model === 'liner') {
              // A cruise ship after dark: her decks lit from end to end, warm, and a white light at the masthead.
              for (let i = 0; i < 6; i++) {
                const at = -0.36 + i * 0.13
                batch.glow(x + c * long * at, s.y + 24 * size, z - sn * long * at, s.turn, long * 0.15, beam * 1.1, 0.5 * k, 0.42 * k, 0.26 * k)
              }
              batch.glow(x + c * long * 0.25, s.y + 46 * size, z - sn * long * 0.25, 0, 7 * size, 7 * size, 0.6 * k, 0.6 * k, 0.55 * k)
            } else if (s.model === 'police') {
              // A police boat on escort: her light bar flashing blue and red by turns, a few times a second.
              const blue = Math.floor(sim / 330 + (s.id % 5)) % 2 === 0
              batch.glow(x, s.y + 3.7 * size, z, 0, 5 * size, 5 * size, (blue ? 0.1 : 0.85) * k, (blue ? 0.3 : 0.08) * k, (blue ? 0.95 : 0.06) * k)
            } else {
              // A working vessel: the house lit aft, a white light at the masthead, and a red or green one on the side seen.
              const aft = s.model === 'tug' || s.model === 'barge' ? 0.1 : -0.38
              batch.glow(x + c * long * aft, s.y + (s.model === 'barge' ? 5 : 16) * size, z - sn * long * aft, 0, 9 * size, 9 * size, 0.5 * k, 0.48 * k, 0.4 * k)
              batch.glow(x + c * long * 0.46, s.y + 12 * size, z - sn * long * 0.46, 0, 5 * size, 5 * size, 0.5 * k, 0.5 * k, 0.46 * k)
            }
          }
        } else if (afloat && night > 0 && fade > 0.2) {
          // A white light, as a boat under way or at anchor shows after dark.
          const k = night * fade * 0.6
          batch.glow(s.x, s.y + 1.6 * size, s.z, 0, 2.6, 2.6, k, k * 0.96, k * 0.85)
        } else if (night > 0 && s.lights && fade > 0.2) {
          const c = Math.cos(s.turn),
            sn = Math.sin(s.turn)
          const k = night * fade
          if (s.lights === 4) {
            // An aircraft's lights: a white one that shows steadily, and a red one that flashes about once a second.
            batch.glow(s.x, s.y + 1.2 * size, s.z, 0, 3.4 * size, 3.4 * size, 0.5 * k, 0.5 * k, 0.46 * k)
            if (Math.floor(sim / 550 + (s.id % 7)) % 2 === 0) batch.glow(s.x - c * 3 * size, s.y + 2.2 * size, s.z + sn * 3 * size, 0, 4.6 * size, 4.6 * size, 0.75 * k, 0.06 * k, 0.04 * k)
          } else if (s.lights === 1 || s.lights === 2) {
            // Its lamps, and the light they throw on the road ahead. On a bridge's slope that lies as the road does. From far
            // off a car is a pool of light with a red spot behind; close to, two lamps with a beam each and two red ones.
            const cart = s.lights === 2
            const half = (sizes[s.model] / 2) * size
            const warm = cart ? 0.42 : 0.8
            const slope = Math.tan(s.pitch)
            const near = pixels >= close.limbs
            const reach = (near ? (cart ? 7 : 13) : cart ? 4 : 7) * size,
              ahead = near ? half + reach / 2 - 0.15 : half + (cart ? 0.4 : 0.85) * size
            // The road may grow steeper ahead: what lies a hand over it lies clear of it.
            batch.glow(s.x + c * ahead, s.floor + (near ? 0.15 : 0.1) + slope * ahead + (near ? 0 : (Math.abs(slope) * reach) / 2), s.z - sn * ahead, s.turn, reach, (near ? 6.4 : 3.4) * size, warm * k, warm * 0.9 * k, warm * 0.68 * k, near ? soft.beam : soft.patch, near ? slope : 0)
            const lamp = (u: number, high: number, v: number, wide: number, r: number, g: number, b: number) =>
              batch.glow(s.x + c * u + sn * v, s.y + high * size + slope * u, s.z - sn * u + c * v, 0, wide * size, wide * size, r * k, g * k, b * k, soft.lamp)
            if (near) {
              const [high, apart] = cart ? [0.62, 0.36] : s.model === 'saloon' ? [0.68, 0.62] : [0.86, 0.68]
              for (const side of [-1, 1]) {
                lamp(half - 0.04, high, side * apart * size, cart ? 0.62 : 0.95, 0.95, 0.9, 0.74)
                lamp(-half + 0.02, high + (cart ? 0 : 0.14), side * (apart + 0.04) * size, cart ? 0.42 : 0.62, 0.95, 0.09, 0.05)
              }
              // What the red ones give the road behind.
              if (!cart) batch.glow(s.x - c * (half + 0.7), s.floor + 0.08 - slope * (half + 0.7), s.z + sn * (half + 0.7), s.turn, 2.2 * size, 2.6 * size, 0.2 * k, 0.018 * k, 0.012 * k, soft.patch, slope)
            } else if (!cart) batch.glow(s.x - c * half, s.y + 0.7 * size, s.z + sn * half, s.turn, 1.8 * size, 2.6 * size, 0.85 * k, 0.07 * k, 0.04 * k)
          }
        }
      }
      if (look.scale >= close.limbs) {
        let any = false
        for (const t of row) {
          if (Math.hypot(t.x - look.x, t.z - look.z) > look.reach + 8) continue
          any = true
          // The soft dark under it, toward its end, where its wheels are.
          batch.glow(t.x - Math.cos(t.turn) * t.long * 0.2, flat + 0.05, t.z + Math.sin(t.turn) * t.long * 0.2, t.turn, t.long * 0.55, 2.6, 0.3, 0, 0, soft.dark)
        }
        if (any) batch.stand('trailers', false, mx, flat, mz, 0, 0, 0, 1, 1, 1, 1, 1, flat)
      }
      if (night > 0) {
        glowing = night
        // A lamp is a point of light: from far off it is still drawn a few pixels across, or it would not be seen at all.
        least = 3.4 / look.scale
        for (const stream of streams) stream.lamps?.(sim, lamp)
      }
      lit = batch.end()
      total = list.n
      if (wanted && !asked && look.scale >= wanted.from) {
        asked = true
        wanted.make().then((made) => {
          if (gone) return made.dispose()
          crowd = made
          batch.group.add(made.group)
        }, () => {})
      }
      if (crowd) near += crowd.update(sim, look)
      return total
    },
    /** Nothing is about: the batches draw nothing. */
    clear() {
      batch.begin(up, 0)
      batch.end()
      crowd?.clear()
      total = drawn = near = lit = 0
      for (const key in counts) counts[key as Sort] = 0
    },
    /** What is about, by kind, for the page's tests: how many are in being, how many drawn, how many of those in or near the view, how many lights. */
    census: () => ({ ...counts, total, drawn, near, lit, digest }),
    dispose() {
      gone = true
      crowd?.dispose()
      batch.dispose()
      for (const m of more) m.dispose?.()
    },
  }
}
export type IslandLife = ReturnType<typeof islandLife>
