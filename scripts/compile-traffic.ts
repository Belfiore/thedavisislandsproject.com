// Plans the streets of today's island (src/atlas/life/planner.ts) into src/content/traffic.generated.json: who drives, rides
// and walks where through one round of nineteen minutes, so that nobody runs into anybody.
//
//   tsx scripts/compile-traffic.ts     after compile-ways
//
// It takes some seconds, so it is left out when nothing it depends on has changed: the file says what it was made from.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { Bridges } from '../src/content/bridges'
import type { AtlasData } from '../src/atlas/geo'
import { planStreets } from '../src/atlas/life/planner'
import type { Ways } from '../src/atlas/life/ways'
import { bodies } from '../src/atlas/life/planned'
import { parked, stalls } from '../src/atlas/life/village'
import { standing } from './standing'

const out = 'src/content/traffic.generated.json'
const text = (file: string) => readFileSync(file, 'utf8')
const parts = ['public/atlas.json', 'public/bridges.json', 'src/content/ways.generated.json', 'data/scene/south-end-2026.json', 'src/atlas/paths.ts', 'src/atlas/day-rhythm.ts', 'scripts/compile-traffic.ts', 'scripts/standing.ts', ...readdirSync('src/atlas/life').filter((f) => ['afoot', 'bayshore', 'demand', 'figure', 'plan', 'planned', 'planner', 'rigs', 'roads', 'routes', 'tracks', 'village', 'ways'].includes(f.replace('.ts', ''))).map((f) => 'src/atlas/life/' + f)]
const hash = createHash('sha256')
for (const p of parts) hash.update(p).update(text(p).replace(/"built":"[^"]*"/, ''))
const built = hash.digest('hex').slice(0, 16)
if (existsSync(out) && !process.argv.includes('--again') && text(out).includes(`"built":"${built}"`)) {
  console.log('The plan of the streets is as it was')
} else {
  const still = standing()
  const { plan, asked, made, blocked, struck, spun, home } = planStreets(JSON.parse(text('public/atlas.json')) as AtlasData, JSON.parse(text('public/bridges.json')) as Bridges, JSON.parse(text('src/content/ways.generated.json')) as Ways, built, (x, z, c, s, front, back, half) => still.near(x, z, c, s, front, back, half).room)
  // A space is free where the longest car, a pickup, stands clear of everything in it.
  plan.spaces = stalls().flatMap((stall, i) => {
    const [x, z] = parked(stall, 2 * bodies.pickup.front)
    return still.near(x, z, Math.cos(stall.turn), -Math.sin(stall.turn), bodies.pickup.front, bodies.pickup.back, bodies.pickup.half).room > 0.05 ? [i] : []
  })
  writeFileSync(out, JSON.stringify(plan))
  console.log(`Planned ${plan.trips.length} trips by ${plan.lines.length} ways, ${Math.round(JSON.stringify(plan).length / 1024)} KB; ${struck} ways left out that run into something and ${spun} that turn on the spot, and ${home} trips that touched another. ${plan.spaces.length} of the Village's ${stalls().length} spaces are free`)
  for (const name of Object.keys(asked) as (keyof typeof asked)[]) console.log(`  ${name}: ${made[name]} of ${asked[name]}`)
  if (process.argv.includes('--why')) for (const [who, { n, at }] of Object.entries(blocked).sort((a, b) => b[1].n - a[1].n).slice(0, 16)) console.log(`  ${who}: ${n} times, ${Object.entries(at).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} x${v}`).join('  ')}`)
}
