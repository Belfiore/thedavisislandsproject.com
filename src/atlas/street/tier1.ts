// The other Tier 1 landmarks of Davis Boulevard, Columbia Drive and the hospital, drawn by hand
// from lidar masses and the photographs listed in docs/pull-requests/atlas-fidelity-2/references.md.
// Villa de Leon is unchanged (villa-de-leon.ts). Yacht club, marina, airport and bridges stay
// with later phases. Present day only.
import { casement, wall, type Hole, type XY } from './masonry'
import { type Model, Tools } from './parts'
import { street } from './route'
import { local } from '../geo'
import { Side } from './house'
import { arcadeOn, battlements, drawMasses, eastWall, lawn, massesOf, streetRing } from './landmark'
import { drawMirasol, mirasol } from './mirasol'
import { drawVillaDeLeon, villaDeLeon, type Tint } from './villa-de-leon'

export const palace = 'city-772075'
export const palmerin = 'city-772047'
export const administration = 'city-772077'
export const gardenClub = 'city-43088'
export const juniorLeague = 'city-134638'
export const tennisClub = 'city-134427'
export const fireStation = 'city-440603'
export const hospital = 'city-392785'

const at = (x: number, z: number): XY => street(x, z) as XY

function drawPalace(model: Model, id: number, tint: Tint) {
  drawMasses(model, id, palace, tint, { storeys: 3, era: 'mediterranean-1920s' })
  const t = new Tools(model, 'Palace of Florence • fittings', id)
  t.part.from = { source: 'lidar; Commons photographs of 2006–2009; Burgert 1926–27', date: '2026-12', confidence: 'interpreted', basis: 'Towers, battlements, court arcade and arched windows from the photographs. Heights from the lidar.' }
  const tower = massesOf(palace).find((m) => m.eave > 18)
  if (tower) {
    const ring = streetRing(tower.ring)
    battlements(t, ring, lawn + tower.top, tint.trim, 0.9)
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i],
        b = ring[(i + 1) % ring.length]
      const s = new Side(t, a, b)
      if (s.long < 4) continue
      for (const k of [0.28, 0.5, 0.72]) {
        const h: Hole = { m: s.long * k, z: lawn + 16.4, wide: 0.95, high: 1.7, arch: 0.48, deep: 0.22 }
        casement(s, h, tint.trim, 1, 2)
      }
    }
  }
  const court = massesOf(palace).find((m) => m.open)
  if (court) arcadeOn(t, streetRing(court.ring)[0], streetRing(court.ring)[1], lawn + 0.1, 3.2, 5, tint.wall, tint.trim)
  // Fountain in the court.
  const c = at(22, -1372)
  t.box(tint.trim, c[0], c[1], lawn, 1.6, 1.6, 0.45)
  t.box('#3d8a90', c[0], c[1], lawn + 0.45, 1.2, 1.2, 0.12)
}

function drawPalmerin(model: Model, id: number, tint: Tint) {
  drawMasses(model, id, palmerin, tint, { storeys: 3, era: 'mediterranean-1920s' })
  const t = new Tools(model, 'Palmerin • fittings', id)
  t.part.from = { source: 'lidar; Commons photographs of 2006–07; Burgert 1926', date: '2026-12', confidence: 'interpreted', basis: 'Ogee entrance arcade, tower and tile skirts from the photographs. Heights from the lidar.' }
  const arcade = massesOf(palmerin).find((m) => m.roof === 'parapet' && m.eave < 6)
  if (arcade) {
    const [a, b] = eastWall(arcade.ring)
    const s = new Side(t, a, b)
    for (let i = 0; i < 3; i++) {
      const h: Hole = { m: (s.long * (i + 0.5)) / 3, z: lawn + 0.2, wide: Math.min(2.4, s.long / 3.6), high: 2.8, arch: 1.15, deep: 0.45 }
      casement(s, h, tint.trim, 2, 2)
    }
    for (let i = 0; i < 5; i++) {
      const p = s.at((s.long * i) / 4, lawn, 0.2)
      t.box(tint.trim, p[0], p[1], lawn, 0.32, 0.32, 3.4)
    }
  }
  const tower = massesOf(palmerin).find((m) => m.eave > 14)
  if (tower) {
    const ring = streetRing(tower.ring)
    for (let i = 0; i < ring.length; i++) {
      const s = new Side(t, ring[i], ring[(i + 1) % ring.length])
      const h: Hole = { m: s.long / 2, z: lawn + 12.4, wide: Math.min(2.2, s.long * 0.55), high: 2.2, arch: 0.9, deep: 0.2 }
      casement(s, h, tint.trim, 3, 2)
    }
  }
}

function drawAdministration(model: Model, id: number, tint: Tint) {
  drawMasses(model, id, administration, tint, { storeys: 2, era: 'mediterranean-1920s' })
  const t = new Tools(model, 'Administration Building • fittings', id)
  t.part.from = { source: 'lidar; Burgert photographs of 1926–27', date: '2026-12', confidence: 'interpreted', basis: 'Round stair tower, cone of tile and interlaced arches from the photographs. Present wall colour not photographed since 1927, so the County default stands.' }
  const tower = massesOf(administration).find((m) => m.roof === 'cone')
  if (!tower) return
  const ring = streetRing(tower.ring)
  const c: XY = [ring.reduce((n, p) => n + p[0], 0) / ring.length, ring.reduce((n, p) => n + p[1], 0) / ring.length]
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    const p: XY = [c[0] + Math.cos(a) * 2.3, c[1] + Math.sin(a) * 2.3]
    const q: XY = [c[0] + Math.cos(a + 0.4) * 2.3, c[1] + Math.sin(a + 0.4) * 2.3]
    const h: Hole = { m: 0.4, z: lawn + 5.6, wide: 0.7, high: 1.1, arch: 0.35, deep: 0.14 }
    casement(new Side(t, p, q), h, tint.trim, 1, 2)
  }
}

function drawGardenClub(model: Model, id: number, tint: Tint) {
  drawMasses(model, id, gardenClub, { ...tint, wall: tint.wall === '#e4ddcd' ? '#f2f0e8' : tint.wall }, { storeys: 1, era: 'ranch-1950s' })
  const t = new Tools(model, 'Garden Club • fittings', id)
  t.part.from = { source: 'lidar; Burgert photograph of 1958 (hcplc-8352)', date: '2026-12', confidence: 'interpreted', basis: 'Low white walls, tile roof and recessed porch from the 1958 view. Later siding is on the County record; the 1958 porch is drawn as the last clear photograph.' }
  const porch = at(292, -1126)
  for (const dx of [-2.2, 0, 2.2]) t.rod(tint.trim, [porch[0] + dx, porch[1], lawn], [porch[0] + dx, porch[1], lawn + 2.6], 0.07, 0.07, 8)
  t.slab(tint.trim, [at(288.5, -1128.2), at(295.5, -1128.2), at(295.5, -1124.4), at(288.5, -1124.4)], lawn + 2.55, lawn + 2.72)
}

function drawJuniorLeague(model: Model, id: number, tint: Tint) {
  drawMasses(model, id, juniorLeague, tint, { storeys: 1, era: 'midcentury' })
  const t = new Tools(model, 'Junior League • fittings', id)
  t.part.from = { source: 'lidar; County record; aerial of 2023', date: '2026-12', confidence: 'interpreted', basis: 'No licensed photograph of the walls. Massing, gray shingle roofs and the south door cover from the lidar and the aerial. Openings follow a mid-century civic building.' }
  const door = at(367, -1041)
  t.slab('#e8e6df', [at(365.6, -1042.4), at(368.4, -1042.4), at(368.4, -1039.6), at(365.6, -1039.6)], lawn + 2.5, lawn + 2.68)
  t.box('#5a4638', door[0], door[1], lawn, 1.1, 0.12, 2.15)
}

function drawTennisClub(model: Model, id: number, tint: Tint) {
  drawMasses(model, id, tennisClub, tint, { storeys: 1, era: 'contemporary-1980s', windows: true })
  const t = new Tools(model, 'Tennis clubhouse • fittings', id)
  t.part.from = { source: 'lidar; County porch record; aerial of 2023', date: '2026-12', confidence: 'interpreted', basis: 'Cross of tile gables with open porches at the four ends, as the lidar and the porch record show. Wall colour not photographed.' }
  // Terrace at 1.2 m under the clubhouse.
  const ring = streetRing(massesOf(tennisClub)[0]?.ring ?? [])
  if (ring.length >= 3) t.slab('#c4b09a', ring, lawn, lawn + 1.15)
}

function drawFireStation(model: Model, id: number, tint: Tint) {
  drawMasses(model, id, fireStation, tint, { storeys: 1, era: 'institutional', windows: true })
  const t = new Tools(model, 'Fire Station 17 • fittings', id)
  t.part.from = { source: 'lidar; Gandy photographs of 1973; aerial of 2023', date: '2026-12', confidence: 'interpreted', basis: 'Apparatus bay, side wings and hose tower from the lidar. Door openings from the 1973 views; the present doors are estimated.' }
  const bay = massesOf(fireStation).find((m) => m.eave > 5 && m.eave < 6)
  if (!bay) return
  const [a, b] = eastWall(bay.ring)
  const s = new Side(t, a, b)
  for (const k of [0.32, 0.68]) {
    const h: Hole = { m: s.long * k, z: lawn + 0.05, wide: Math.min(3.6, s.long * 0.32), high: 3.6, deep: 0.2 }
    wall(t, tint.wall, a, b, lawn, lawn + bay.eave, [h])
    s.pane('#d9d5cc', h.m - h.wide / 2, h.m + h.wide / 2, h.z, h.z + h.high, 0.04)
    s.pane('#8a9094', h.m - h.wide / 2 + 0.12, h.m + h.wide / 2 - 0.12, h.z + 0.1, h.z + h.high - 0.15, 0.06)
  }
}

function drawHospital(model: Model, id: number, tint: Tint) {
  // The campus already has measured wings. This lays brick colour, a name panel and cooling plant
  // on the readings in looks-by-hand, without replacing the helipads or the wing massing.
  const t = new Tools(model, 'Tampa General • fittings', id)
  t.part.from = { source: 'Commons photographs of 2009 and 2023; lidar helipads', date: '2026-12', confidence: 'interpreted', basis: 'West pavilion name panel, brick tones of the 1927 hospital and cooling towers from the photographs. Wings stay the measured campus masses.' }
  const name = at(-248, -1768)
  t.box('#8a3d4a', name[0], name[1], lawn + 8.2, 0.18, 6.4, 7.2)
  for (const [x, z] of [[8, -1810], [14, -1810], [20, -1810], [26, -1810]] as [number, number][]) {
    const p = at(x, z)
    t.box('#9aa0a0', p[0], p[1], lawn + 18.4, 2.4, 2.4, 2.6)
    t.rod('#6d7373', [p[0], p[1], lawn + 21], [p[0], p[1], lawn + 21.4], 0.7, 0.7, 10)
  }
  void tint
}

export const drawnLandmarks: Record<string, (model: Model, id: number, tint: Tint) => void> = {
  [villaDeLeon]: drawVillaDeLeon,
  [mirasol]: drawMirasol,
  [palace]: drawPalace,
  [palmerin]: drawPalmerin,
  [administration]: drawAdministration,
  [gardenClub]: drawGardenClub,
  [juniorLeague]: drawJuniorLeague,
  [tennisClub]: drawTennisClub,
  [fireStation]: drawFireStation,
}

export const fittedLandmarks: Record<string, (model: Model, id: number, tint: Tint) => void> = {
  [hospital]: drawHospital,
}

export const tier1 = [...Object.keys(drawnLandmarks), hospital]
