import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { exchange } from '../src/atlas/street/exchange'
import { present } from '../src/content/village'

// The editable scene shows the present year. Pass another year to export that state instead.
const year = Number(process.argv[2]) || present
const scene = exchange(year, JSON.parse(readFileSync('public/atlas.json', 'utf8')).buildings)
mkdirSync('.local/east-davis', { recursive: true })
writeFileSync(
  '.local/east-davis/geometry.json',
  JSON.stringify(scene, (_, v) => (typeof v === 'number' ? Math.round(v * 100000) / 100000 : v)),
)
console.log(`East Davis ${year} · ${scene.parts.length} parts · ${scene.buildings.length} buildings`)
