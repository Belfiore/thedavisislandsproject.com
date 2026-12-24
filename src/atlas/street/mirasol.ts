// The Mirasol, 84 Davis Boulevard (city-169177). Masses from the 2025 lidar; street front,
// tower, arcades, pool and docks from the Burgert views of 1926–27, the Gandy views of the
// 1960s, the federal aerial of 2023 and the owner, December 2026. Photographs were looked at
// and are not in the map. Present day only.
import { casement, wall, type Hole, type XY } from './masonry'
import { type Model, Tools } from './parts'
import { street } from './route'
import { balcony, Side } from './house'
import { drawMasses, eastWall, lawn, massesOf, siteWall, streetRing } from './landmark'
import type { Tint } from './villa-de-leon'

export const mirasol = 'city-169177'

const at = (x: number, z: number): XY => street(x, z) as XY

/** Tower street front: nine axes, pair / single / pair, as the photographs show. */
function towerFront(t: Tools, tint: Tint) {
  const masses = massesOf(mirasol)
  const tower = masses.find((m) => m.eave > 20 && m.roof === 'skirt')
  if (!tower) return
  const [a, b] = eastWall(tower.ring)
  const s = new Side(t, a, b)
  const floors = [4.15, 7.25, 10.35, 13.45, 16.55, 19.65]
  const axes = [0.12, 0.22, 0.34, 0.44, 0.5, 0.56, 0.66, 0.78, 0.88]
  const pair = new Set([0, 2, 4, 6, 8])
  // Ground floor: triple pointed portal and flanking windows.
  const portal: Hole[] = [-1.7, 0, 1.7].map((off) => ({ m: s.long / 2 + off, z: lawn + 0.15, wide: 1.35, high: 2.55, arch: 0.85, deep: 0.28 }))
  wall(t, tint.wall, a, b, lawn, lawn + 3.9, portal)
  for (const h of portal) {
    casement(s, h, tint.trim, 2, 3)
    t.rod(tint.trim, s.at(h.m - h.wide / 2, lawn, 0.12), s.at(h.m - h.wide / 2, lawn + 2.4, 0.12), 0.09, 0.07, 8)
    t.rod(tint.trim, s.at(h.m + h.wide / 2, lawn, 0.12), s.at(h.m + h.wide / 2, lawn + 2.4, 0.12), 0.09, 0.07, 8)
  }
  for (const m of [s.long * 0.18, s.long * 0.82]) {
    const h: Hole = { m, z: lawn + 0.7, wide: 2.1, high: 2.2, deep: 0.16 }
    wall(t, tint.wall, a, b, lawn, lawn + 3.9, [h])
    casement(s, h, tint.trim, 2, 2)
  }
  s.block(tint.trim, 0.2, s.long - 0.2, lawn + 3.85, lawn + 4.05, 0.12)
  for (const z of floors) {
    for (const [i, k] of axes.entries()) {
      const wide = pair.has(i) ? 1.55 : 0.85
      const h: Hole = { m: s.long * k, z: lawn + z, wide, high: 1.85, arch: 0.18, deep: 0.16 }
      casement(s, h, tint.trim, pair.has(i) ? 2 : 1, 3)
    }
    if (z === 10.35 || z === 16.55) balcony(s, s.long * 0.5, lawn + z, 2.4, 0.85, { slab: tint.trim, rail: tint.trim })
  }
  // Sixth-floor belt and tile skirt are already in the mass roof.
  s.block(tint.trim, 0.15, s.long - 0.15, lawn + 19.4, lawn + 19.62, 0.14)
}

function penthouse(t: Tools, tint: Tint) {
  const top = massesOf(mirasol).find((m) => m.base >= 22)
  if (!top) return
  const ring = streetRing(top.ring)
  if (ring.length < 4) return
  // Street loggia: pointed openings in groups of two, three and two.
  const [a, b] = eastWall(top.ring)
  const s = new Side(t, a, b)
  const groups = [0.18, 0.28, 0.42, 0.5, 0.58, 0.72, 0.82]
  for (const k of groups) {
    const h: Hole = { m: s.long * k, z: lawn + 23.1, wide: 0.95, high: 2.15, arch: 0.55, deep: 0.35 }
    casement(s, h, tint.trim, 1, 2)
  }
  // Corner towers of the penthouse.
  for (const k of [0.08, 0.92]) {
    const p = s.at(s.long * k, lawn + 22.8, -0.4)
    t.box(tint.wall, p[0], p[1], lawn + 22.8, 2.4, 2.4, 4.4)
    t.box(tint.tile, p[0], p[1], lawn + 27.1, 2.7, 2.7, 0.35)
  }
  t.box(tint.wall, ...mid(ring), lawn + 26.0, 1.1, 1.1, 4.4)
}

function mid(ring: XY[]): [number, number] {
  return [ring.reduce((n, p) => n + p[0], 0) / ring.length, ring.reduce((n, p) => n + p[1], 0) / ring.length]
}

function arcades(t: Tools, tint: Tint) {
  // One-story links between tower and wings, three pointed arches each side of the street.
  const links = massesOf(mirasol).filter((m) => m.eave < 7 && m.eave > 5.4)
  for (const mass of links) {
    const ring = streetRing(mass.ring)
    if (ring.length < 4) continue
    const [a, b] = eastWall(mass.ring)
    const s = new Side(t, a, b)
    if (s.long < 4) continue
    for (let i = 0; i < 3; i++) {
      const h: Hole = { m: (s.long * (i + 0.5)) / 3, z: lawn + 0.1, wide: Math.min(2.1, s.long / 3.4), high: 2.6, arch: 0.9, deep: 0.4 }
      casement(s, h, tint.trim, 1, 2)
    }
    s.block(tint.trim, 0.1, s.long - 0.1, lawn + 5.55, lawn + 5.85, 0.18)
  }
}

function grounds(t: Tools, tint: Tint) {
  // Pool, deck, site walls and the canal dock, from the aerial and the grounds record.
  const pool: XY[] = [at(70.2, -1077.2), at(86.6, -1077.2), at(86.6, -1070), at(70.2, -1070)]
  t.slab('#cfc6b4', [at(68.4, -1079), at(88.4, -1079), at(88.4, -1068.2), at(68.4, -1068.2)], lawn, lawn + 0.08)
  t.slab('#2f7f86', pool, lawn + 0.02, lawn + 0.06)
  siteWall(t, [at(68, -1082), at(90, -1082), at(90, -1056), at(68, -1056), at(68, -1082)], lawn, 1.15, tint.wall, tint.trim)
  // Dock toward the canal.
  t.slab('#8a8174', [at(74.9, -1055.1), at(76.4, -1054.2), at(51.9, -1038.8), at(50.4, -1039.7)], 0.15, 0.42)
  t.slab('#8a8174', [at(43.1, -1049.1), at(44.6, -1048.2), at(58.9, -1027.4), at(57.4, -1028.3)], 0.15, 0.42)
  // Outside elevator on the pool side of the north wing.
  const shaft = at(80.2, -1072)
  t.box(tint.wall, shaft[0], shaft[1], lawn, 2.4, 4.4, 12.6)
  t.box(tint.tile, shaft[0], shaft[1], lawn + 12.6, 2.7, 4.7, 0.45)
}

export function drawMirasol(model: Model, id: number, tint: Tint) {
  drawMasses(model, id, mirasol, tint, { storeys: 7, era: 'mediterranean-1920s', windows: true })
  const t = new Tools(model, 'Mirasol • fittings', id)
  t.part.from = {
    source: 'USGS lidar 2025; photographs listed in docs/pull-requests/atlas-fidelity-2/references.md; owner, December 2026',
    date: '2026-12',
    confidence: 'interpreted',
    basis: 'Upper floors rebuilt from lidar masses, replacing the formula tiers. Pool, site walls and docks from the aerial and the grounds record. Wall colour estimated from the 2023 aerial.',
  }
  towerFront(t, tint)
  penthouse(t, tint)
  arcades(t, tint)
  grounds(t, tint)
}
