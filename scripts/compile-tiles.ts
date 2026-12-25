// The map's ground, a square at a time: what a view from afar draws in one file (overview.json), and for every square of 250 m what a
// close view of it needs (public/grounds). It is cut back to today's shore here, once, and not by every page that is opened.
//   tsx scripts/compile-tiles.ts     after compile-grounds, compile-shore and compile-docks
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { landward, presentShore, trimmer } from '../src/atlas/shore'
import { cell, shoreField } from '../src/atlas/water'
import type { Flat, Grounds, GroundTile } from '../src/content/grounds'

type Tile = Required<Omit<GroundTile, 'planting'>> & { planting: NonNullable<Grounds['planting']> }
/** The side of a ground tile, in metres: the same squares the yards are drawn in. */
const tile = 250
const tileKey = (x: number, z: number) => Math.floor(x / 10 / tile) + '_' + Math.floor(z / 10 / tile)
const areaOf = (r: Flat) => {
  let n = 0
  for (let i = 0; i < r.length; i += 2) {
    const j = (i + 2) % r.length
    n += r[i] * r[j + 1] - r[j] * r[i + 1]
  }
  return Math.abs(n) / 2 / 100
}
function emptyTile(): Tile {
  return { kerbs: [], beside: [], gutters: [], walks: [], marks: [], arrows: [], paving: [], pools: [], cages: [], beds: [], tracks: [], stalls: [], bays: [], decks: [], barriers: [], pillars: [], gateways: [], pergolas: [], docks: [], planting: { strips: [], shrubs: [] } }
}
function writeTiles(all: Grounds) {
  const tiles = new Map<string, Tile>()
  const square = (key: string) => tiles.get(key) ?? (tiles.set(key, emptyTile()), tiles.get(key)!)
  const of = (flat: Flat) => square(tileKey(flat[0], flat[1]))
  /** A long run of figures, so many each, shared out by the square each lies in. `unit` is how many of them make a decimetre. */
  const share = (p: number[], each: number, unit = 1) => {
    const groups = new Map<string, number[]>()
    for (let i = 0; i + each <= p.length; i += each) {
      const key = tileKey(p[i] / unit, p[i + 1] / unit)
      groups.set(key, [...(groups.get(key) ?? []), ...p.slice(i, i + each)])
    }
    return groups
  }
  all.kerbs.forEach((line, n) => {
    const t = of(line)
    t.kerbs.push(line)
    t.beside.push(all.beside?.[n] ?? -1)
  })
  for (const row of all.gutters ?? []) of(row.p).gutters.push(row)
  for (const row of all.walks) of(row.p).walks.push(row)
  // Paint is stored in centimetres, and the squares are counted in decimetres.
  for (const row of all.marks ?? []) for (const [key, p] of share(row.p, 5, 10)) square(key).marks.push({ ...row, p })
  for (const row of all.arrows ?? []) of(row.r).arrows.push(row)
  // The airfield is one piece a mile long: it stays with the streets, which every square has its own part of.
  for (const row of all.paving) if (row.y === undefined) of(row.r).paving.push(row)
  for (const row of all.pools) of(row.r).pools.push(row)
  for (const row of all.cages ?? []) of(row.r).cages.push(row)
  for (const row of all.beds ?? []) of(row.r).beds.push(row)
  for (const row of all.tracks ?? []) of(row.p).tracks.push(row)
  for (const row of all.pergolas ?? []) of(row.r).pergolas.push(row)
  for (const row of all.bays ?? []) for (const [key, p] of share(row.p, 6)) square(key).bays.push({ ...row, p })
  for (const { c, p } of all.stalls) {
    const groups = new Map<string, Flat[]>()
    for (const line of p) groups.set(tileKey(line[0], line[1]), [...(groups.get(tileKey(line[0], line[1])) ?? []), line])
    for (const [key, lines] of groups) square(key).stalls.push({ c, p: lines })
  }
  for (const { cars, ...row } of all.decks ?? []) of([row.p[0], row.p[1]]).decks.push(row)
  for (const row of all.barriers) if (row.k !== 'hedge') of(row.p).barriers.push(row)
  for (const row of all.pillars ?? []) for (const [key, p] of share(row.p, 5)) square(key).pillars.push({ ...row, p })
  for (const row of all.gateways ?? []) of(row.r).gateways.push(row)
  for (const row of all.docks ?? []) of(row.r).docks.push(row)
  for (let i = 0, at = all.planting?.strips ?? []; i + 7 < at.length; i += 8) of(at.slice(i, i + 8)).planting.strips.push(...at.slice(i, i + 8))

  const overview = {
    roads: all.roads,
    kerbs: [],
    beside: [],
    walks: all.walks,
    marks: [],
    // From afar a drive is its outline and its tone: the joints and the cuts of a sidewalk are for a close view.
    paving: all.paving.filter((p) => p.y !== undefined || areaOf(p.r) > 20).map(({ u, s, c, r, h, y }) => ({ u, s, c, r, ...(h ? { h } : {}), ...(y === undefined ? {} : { y }) })),
    pools: all.pools.map(({ r, c, d, s, g }) => ({ r, c, ...(d ? { d } : {}), ...(s ? { s } : {}), ...(g ? { g } : {}) })),
    stalls: [],
    barriers: all.barriers.filter((b) => b.k === 'hedge'),
    ...(all.lawns ? { lawns: all.lawns } : {}),
    ...(all.beds ? { beds: all.beds.filter((b) => areaOf(b.r) > 20).map(({ k, c, r }) => ({ k, c, r })) } : {}),
    ...(all.lots ? { lots: all.lots } : {}),
    ...(all.worn ? { worn: all.worn } : {}),
    ...(all.traced ? { traced: all.traced } : {}),
    // The cars are one drawing for the whole island (parked.ts), with those on the roofs of the garages.
    ...(all.cars ? { cars: all.cars } : {}),
    ...(all.decks ? { decks: all.decks.filter((d) => d.cars?.length).map(({ c, cars }) => ({ c, p: [], cars })) } : {}),
    planting: { strips: [], shrubs: all.planting?.shrubs ?? [] },
    lamps: all.lamps,
    poles: all.poles,
    wires: all.wires,
    tiles: [...tiles.keys()].sort(),
    hold: all.paving.filter((p) => p.s !== 'turf').map((p) => p.r),
  }
  writeFileSync('src/content/grounds-overview.generated.json', JSON.stringify(overview) + '\n')
  mkdirSync('public/grounds', { recursive: true })
  for (const name of readdirSync('public/grounds')) if (name.endsWith('.json')) rmSync('public/grounds/' + name)
  writeFileSync('public/grounds/overview.json', JSON.stringify(overview) + '\n')
  writeFileSync('public/grounds/index.json', JSON.stringify(overview.tiles) + '\n')
  let raw = 0
  for (const [key, body] of tiles) {
    const text = JSON.stringify(body)
    raw += text.length
    writeFileSync('public/grounds/' + key + '.json', text + '\n')
  }
  console.log(`Tiles · ${tiles.size} squares of ${tile} m · overview ${(JSON.stringify(overview).length / 1e6).toFixed(2)} MB · tiles ${(raw / 1e6).toFixed(2)} MB`)
}
const whole = JSON.parse(readFileSync('src/content/grounds.generated.json', 'utf8')) as Grounds
writeTiles(landward(whole, trimmer(shoreField(presentShore, cell, undefined, true))))
