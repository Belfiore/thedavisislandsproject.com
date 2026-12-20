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
import { batches, type Berth } from './batch'
import { aeroplane, boat, car, cart, cyclist, dog, helicopter, person, rotor } from './models'
import { census, type Model, type Sort, type Stream } from './schedule'
import { streetLife } from './traffic'

/** How many of each model there is room for. A mover with no room is not drawn. */
export const room: Record<Model, number> = {
  saloon: 30,
  tall: 28,
  pickup: 14,
  cart: 16,
  person: 110,
  dog: 28,
  cyclist: 16,
  aeroplane: 5,
  helicopter: 2,
  rotor: 2,
  sloop: 5,
  'sloop-sail': 6,
  racer: 4,
  'racer-sail': 12,
  cruiser: 6,
  runabout: 12,
  skiff: 6,
  tender: 3,
  kayak: 8,
  dinghy: 8,
}
/** How long each model is, in metres: what the far view enlarges it by. */
const lengths: Record<Model, number> = {
  saloon: 4.5,
  tall: 4.7,
  pickup: 5.3,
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
 * the screen. From the middle zooms inward everything is its true size.
 */
export const enlarge = { pixels: 6, most: 3, people: { pixels: 3.2, most: 2.2, least: 1.5 } }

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
    lit = 0,
    digest = 0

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
        const grow = Math.min(most.most, Math.max(1, most.pixels / (lengths[s.model] * s.size * look.scale)))
        const size = s.size * (1 + (grow - 1) * s.grow)
        const fade = s.fade * look.arrive
        batch.set(slot, s.x, s.y, s.z, s.turn, s.pitch, s.roll, size, s.r, s.g, s.b, fade, s.floor, s.model === 'rotor' ? 0 : 1)
        drawn++
        if (night > 0 && s.lights && fade > 0.2) {
          const c = Math.cos(s.turn),
            sn = Math.sin(s.turn)
          const k = night * fade
          if (s.lights === 1 || s.lights === 2) {
            // A pool of light on the road ahead, and for a car a red glow behind.
            const reach = (s.lights === 1 ? 7 : 4) * size,
              ahead = (lengths[s.model] / 2 + (s.lights === 1 ? 3.2 : 1.6)) * size
            const warm = s.lights === 1 ? 0.5 : 0.28
            batch.glow(s.x + c * ahead, s.floor + 0.08, s.z - sn * ahead, s.turn, reach, 3.4 * size, warm * k, warm * 0.9 * k, warm * 0.68 * k)
            if (s.lights === 1) batch.glow(s.x - (c * lengths[s.model] * size) / 2, s.y + 0.7 * size, s.z + (sn * lengths[s.model] * size) / 2, s.turn, 1.5 * size, 2.3 * size, 0.55 * k, 0.05 * k, 0.03 * k)
          }
        }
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
      total = drawn = lit = 0
      for (const key in counts) counts[key as Sort] = 0
    },
    /** What is about, by kind, for the page's tests: how many are in being, how many drawn, how many lights. */
    census: () => ({ ...counts, total, drawn, lit, digest }),
    dispose() {
      batch.dispose()
      for (const m of more) m.dispose?.()
    },
  }
}
export type IslandLife = ReturnType<typeof islandLife>
