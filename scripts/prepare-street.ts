import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { buildings } from '../src/atlas/street/fronts'
import { promenade } from '../src/atlas/street/promenade'
import { world } from '../src/atlas/street/route'
import type { Model } from '../src/atlas/street/parts'

const parts: Model = []
buildings(parts, JSON.parse(readFileSync('public/atlas.json', 'utf8')).buildings)
promenade(parts)
const cameras = [
  ['Little Palm Café', world(47.35, 7, 1.8), world(44.45, 19, 2.43), 39],
  ['Bay Isle', world(149, 5, 2.6), world(138, -14, 4.05), 36],
  ['Bank OZK', world(31, 2, 2.15), world(30, -28, 3), 44],
  ['South to Biscayne', world(74, -1, 3.05), world(124, -2, 2.55), 33],
  ['KIKI', world(314, 2, 2.7), world(318, -22, 2.6), 34],
  ['Bird’s eye', world(-50, -64, 103), world(149, 0, 0), 35],
  ['Crosswalk to crosswalk', world(173, -1, 393), world(173, 0, 0), 34],
]
mkdirSync('.local/east-davis', { recursive: true })
writeFileSync(
  '.local/east-davis/geometry.json',
  JSON.stringify({ parts, cameras }, (_, v) =>
    typeof v === 'number' ? Math.round(v * 100000) / 100000 : v,
  ),
)
