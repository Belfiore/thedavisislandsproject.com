// Map life: everything that moves on today's island, drawn in three draws (batch.ts).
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
import { waterLevel } from '../water'
import { batches, type Berth } from './batch'
import { aeroplane, barge, boat, car, carLong, cart, child, cyclist, dog, freighter, helicopter, liner, person, police, rotor, shipSize, trailer, tug } from './models'
import { census, type Model, type Sort, type Stream } from './schedule'
import { streetLife } from './traffic'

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
  person: 280,
  child: 48,
  dog: 80,
  cyclist: 100,
  trailer: 16,
  aeroplane: 10,
  helicopter: 6,
  rotor: 6,
  sloop: 4,
  'sloop-sail': 28,
  racer: 3,
  'racer-sail': 12,
  cruiser: 21,
  runabout: 34,
  skiff: 22,
  tender: 2,
  kayak: 5,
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
  trailer: 4.6,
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
const rolls = (model: Model) => model === 'saloon' || model === 'tall' || model === 'pickup' || model === 'cart' || model === 'cyclist' || model === 'trailer'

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
}

export type Extra = { streams: Stream[]; dispose?: () => void }

/**
 * The movers of today's island. `dry` says whether a place is on the land. `more` adds what is
 * not on the streets: the boats and the aircraft. `bridges` is the measured way over the water and
 * Bayshore beyond it (public/bridges.json): with it the cars, the walkers and the cyclists use
 * both, and without it they come and go at the map's own ends, as they did before it was measured.
 */
export function islandLife(data: AtlasData, dry: ((x: number, z: number) => boolean) | undefined, more: Extra[] = [], bridges?: Bridges) {
  const streets = streetLife(data, dry, bridges)
  const streams = [...streets.streams, ...more.flatMap((m) => m.streams)]
  const list = census(2200)
  const forms = (kind: Craft, rig: 'bare' | 'sail' = 'bare') => boat(kind, rig)
  const fleet: Berth[] = (
    [
      ['saloon', car('saloon')],
      ['tall', car('tall')],
      ['pickup', car('pickup')],
      ['cart', cart()],
      ['person', person()],
      ['child', child()],
      ['dog', dog()],
      ['cyclist', cyclist()],
      ['trailer', trailer()],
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
  ).map(([key, form]) => ({ key, form, capacity: room[key] }))
  const batch = batches(fleet, 2200)
  const used = Object.fromEntries(fleet.map((b) => [b.key, 0])) as Record<Model, number>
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

  let warmed = 0
  return {
    group: batch.group,
    cost: batch.cost,
    streets,
    /**
     * Works out who is about at a time, one stream at a call, and returns whether there is more to do.
     * The first picture of a new island asks for some hundreds of routes at once, which is a noticeable
     * wait: called from the browser's idle moments before the island is shown, this spreads it out. It
     * draws nothing and changes no answer, and a picture asked for before it is done is only slower.
     */
    warm(sim: number): boolean {
      if (warmed >= streams.length) return false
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
      batch.begin()
      for (const key in used) used[key as Model] = 0
      for (const key in counts) counts[key as Sort] = 0
      drawn = 0
      near = 0
      digest = 0
      const night = look.dark > 0.35 ? (look.dark - 0.35) / 0.65 : 0
      for (let i = 0; i < list.n; i++) {
        const s = list.items[i]
        counts[s.sort] = (counts[s.sort] ?? 0) + (s.model === 'dog' || s.model === 'rotor' || s.model === 'barge' ? 0 : 1)
        digest = (digest + Math.round(s.x * 10) * 31 + Math.round(s.z * 10) * 17 + (s.id % 1009)) | 0
        if (s.small && !people) continue
        // A machine that draws less draws a share of the movers; a ship is one of very few and is always drawn.
        if (look.share < 1 && s.lights !== 5 && threshold(s.id, 900) >= look.share) continue
        if (used[s.model] >= room[s.model]) continue
        const slot = batch.first[s.model] + used[s.model]++
        const ship = s.lights === 5,
          escort = ship && s.own
        const most = s.small ? enlarge.people : flies(s.model) ? enlarge.air : rolls(s.model) ? enlarge.road : ship ? enlarge.ship : enlarge.water
        const long = s.small ? (s.model === 'child' ? lengths.child : lengths.person) : ship ? lengths.liner : lengths[s.model]
        const grow = Math.min(most.most, Math.max(1, most.pixels / (long * s.size * look.scale)))
        // The ship's own enlargement, which the places of a tow follow; a cruise ship's escort grows by its own length where it is.
        const hull = 1 + (grow - 1) * s.grow
        const larger = escort ? 1 + (Math.min(enlarge.escort.most[s.model] ?? 1, Math.max(1, enlarge.escort.pixels / (lengths[s.model] * look.scale))) - 1) * s.grow : hull
        const size = s.size * larger
        const fade = s.fade * look.arrive
        // A part carried on something drawn larger rises with it, and one of a tow moves out along it.
        const x = s.x + Math.cos(s.turn) * s.ahead * (hull - 1),
          z = s.z - Math.sin(s.turn) * s.ahead * (hull - 1)
        // A shadow on the water is a faint thing: the water gives back the sky, not the sun.
        batch.set(slot, x, s.y + s.above * (larger - 1), z, s.turn, s.pitch, s.roll, size, s.r, s.g, s.b, fade, s.floor, s.model === 'rotor' ? 0 : s.floor < 0 ? 0.3 : 1)
        drawn++
        // In or near the view: what is high up is seen further off than what is on the ground under it. A thing that
        // stands where it is counts only while it is coming or going.
        if (!(s.still && s.fade >= 1) && Math.hypot(s.x - look.x, s.z - look.z) < look.reach + (s.y - s.floor) * 2) near++
        const afloat = s.lights === 3
        if (afloat && s.speed > 1.2 && fade > 0.2) {
          // A wake: a pale streak astern, longer the faster she goes, and faint after dark.
          const c = Math.cos(s.turn),
            sn = Math.sin(s.turn)
          const long = lengths[s.model] * size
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
            // A pool of light on the road ahead, and for a car a red glow behind.
            const reach = (s.lights === 1 ? 7 : 4) * size,
              ahead = (lengths[s.model] / 2 + (s.lights === 1 ? 3.2 : 1.6)) * size
            const warm = s.lights === 1 ? 0.8 : 0.42
            // The pool is laid flat: on a bridge's slope it is raised until the whole of it lies clear of the road. No bridge is steeper than this for the length of a pool.
            const slope = Math.min(0.07, Math.max(-0.07, Math.tan(s.pitch)))
            batch.glow(s.x + c * ahead, s.floor + 0.08 + slope * ahead + (Math.abs(slope) * reach) / 2, s.z - sn * ahead, s.turn, reach, 3.4 * size, warm * k, warm * 0.9 * k, warm * 0.68 * k)
            if (s.lights === 1) batch.glow(s.x - (c * lengths[s.model] * size) / 2, s.y + 0.7 * size, s.z + (sn * lengths[s.model] * size) / 2, s.turn, 1.8 * size, 2.6 * size, 0.85 * k, 0.07 * k, 0.04 * k)
          }
        }
      }
      if (night > 0) {
        glowing = night
        // A lamp is a point of light: from far off it is still drawn a few pixels across, or it would not be seen at all.
        least = 3.4 / look.scale
        for (const stream of streams) stream.lamps?.(sim, lamp)
      }
      lit = batch.end()
      batch.sun(look.sun, look.shade)
      total = list.n
      return total
    },
    /** Nothing is about: the batches draw nothing. */
    clear() {
      batch.begin()
      batch.end()
      total = drawn = near = lit = 0
      for (const key in counts) counts[key as Sort] = 0
    },
    /** What is about, by kind, for the page's tests: how many are in being, how many drawn, how many of those in or near the view, how many lights. */
    census: () => ({ ...counts, total, drawn, near, lit, digest }),
    dispose() {
      batch.dispose()
      for (const m of more) m.dispose?.()
    },
  }
}
export type IslandLife = ReturnType<typeof islandLife>
