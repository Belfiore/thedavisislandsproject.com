// Map life: everything that moves on today's island, drawn in three draws (batch.ts).
//
// This is the only part of it that knows three.js. It asks each stream what is about at the
// movers' time (traffic.ts, waterways.ts, airways.ts), stands each mover in a slot of the
// batches, and lays the lights and wakes. It keeps no time and asks for no frame: the scene's
// one loop calls `update()` from its own frame, and stops calling it when nothing may move.
import * as T from 'three'
import { threshold } from '../day-rhythm'
import type { AtlasData } from '../geo'
import { craft, type Craft } from '../marina'
import { waterLevel } from '../water'
import { batches, type Berth } from './batch'
import { aeroplane, boat, car, carLong, cart, cyclist, dog, helicopter, person, rotor } from './models'
import { census, type Model, type Sort, type Stream } from './schedule'
import { streetLife } from './traffic'

/**
 * How many of each model there is room for. A mover with no room is not drawn, and one that lost its
 * place for a moment would be seen to blink, so each has room for the most there ever are at once
 * (tests/atlas-life-traffic.test.ts counts them through three days) and some to spare.
 */
export const room: Record<Model, number> = {
  saloon: 52,
  tall: 46,
  pickup: 24,
  cart: 20,
  person: 80,
  dog: 24,
  cyclist: 16,
  aeroplane: 5,
  helicopter: 2,
  rotor: 2,
  sloop: 4,
  'sloop-sail': 6,
  racer: 3,
  'racer-sail': 11,
  cruiser: 5,
  runabout: 10,
  skiff: 5,
  tender: 2,
  kayak: 5,
  dinghy: 6,
}
/** How long each model is, in metres: what the far view enlarges it by. */
const lengths: Record<Model, number> = {
  ...carLong,
  cart: 2.4,
  person: 1.7,
  dog: 0.8,
  cyclist: 1.8,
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
}
/**
 * In the far view a car is a pixel and a person is less. Things are drawn larger there so the
 * island can be seen to be alive: up to `most` times their size, and no larger than `pixels` on
 * the screen. From the middle zooms inward a car or a boat is its true size.
 *
 * A person is still only seven pixels tall over the Village, and at true size the pavements read
 * as empty however many are on them. So people are drawn up to half as large again until they
 * stand `pixels` tall, which is close in over a single block: never so large that someone is
 * taller than a car is long. A dog is enlarged as its walker is. Below `least` pixels people are
 * not drawn at all.
 */
export const enlarge = { pixels: 6, most: 3, people: { pixels: 12, most: 1.5, least: 1.5 } }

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
 * not on the streets: the boats and the aircraft.
 */
export function islandLife(data: AtlasData, dry: ((x: number, z: number) => boolean) | undefined, more: Extra[] = []) {
  const streets = streetLife(data, dry)
  const streams = [...streets.streams, ...more.flatMap((m) => m.streams)]
  const list = census(460)
  const forms = (kind: Craft, rig: 'bare' | 'sail' = 'bare') => boat(kind, rig)
  const fleet: Berth[] = (
    [
      ['saloon', car('saloon')],
      ['tall', car('tall')],
      ['pickup', car('pickup')],
      ['cart', cart()],
      ['person', person()],
      ['dog', dog()],
      ['cyclist', cyclist()],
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
    ] as const
  ).map(([key, form]) => ({ key, form, capacity: room[key] }))
  const batch = batches(fleet, 420)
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

  return {
    group: batch.group,
    cost: batch.cost,
    streets,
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
        counts[s.sort] = (counts[s.sort] ?? 0) + (s.model === 'dog' || s.model === 'rotor' ? 0 : 1)
        digest = (digest + Math.round(s.x * 10) * 31 + Math.round(s.z * 10) * 17 + (s.id % 1009)) | 0
        if (s.small && !people) continue
        if (look.share < 1 && threshold(s.id, 900) >= look.share) continue
        if (used[s.model] >= room[s.model]) continue
        const slot = batch.first[s.model] + used[s.model]++
        const most = s.small ? enlarge.people : enlarge
        const long = s.small ? lengths.person : lengths[s.model]
        const grow = Math.min(most.most, Math.max(1, most.pixels / (long * s.size * look.scale)))
        const size = s.size * (1 + (grow - 1) * s.grow)
        const fade = s.fade * look.arrive
        // A shadow on the water is a faint thing: the water gives back the sky, not the sun.
        batch.set(slot, s.x, s.y, s.z, s.turn, s.pitch, s.roll, size, s.r, s.g, s.b, fade, s.floor, s.model === 'rotor' ? 0 : s.floor < 0 ? 0.3 : 1)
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
        if (afloat && night > 0 && fade > 0.2) {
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
            batch.glow(s.x + c * ahead, s.floor + 0.08, s.z - sn * ahead, s.turn, reach, 3.4 * size, warm * k, warm * 0.9 * k, warm * 0.68 * k)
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
