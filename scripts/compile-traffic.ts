// Plans the streets of today's island (src/atlas/life/planner.ts) into src/content/traffic.generated.json: who drives, rides
// and walks where through one round of nineteen minutes, so that nobody runs into anybody.
//
//   tsx scripts/compile-traffic.ts     after compile-ways
//
// It takes about a minute, so it is left out when nothing it depends on has changed: the file says what it was made from.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import type { Bridges } from '../src/content/bridges'
import type { AtlasData } from '../src/atlas/geo'
import { planStreets } from '../src/atlas/life/planner'
import type { Ways } from '../src/atlas/life/ways'
import { bodies } from '../src/atlas/life/planned'
import { parked, stalls } from '../src/atlas/life/village'
import { standing } from './standing'

const out = 'src/content/traffic.generated.json'
const text = (file: string) => readFileSync(file, 'utf8')
/** The parts of the atlas that say where everyone goes, and what they read. A file more costs a minute now and then, and one that is missing leaves a plan that knows nothing of a car or a tree set since. */
const atlas = ['clock', 'day-rhythm', 'geo', 'paths', 'shore', 'sky', 'south-end', 'street/ground', 'street/props', 'street/route', ...['afoot', 'bayshore', 'companions', 'demand', 'figure', 'plan', 'planned', 'planner', 'rigs', 'roads', 'routes', 'schedule', 'tracks', 'village', 'ways'].map((f) => 'life/' + f)]
const parts = [
  'public/atlas.json', 'public/bridges.json', 'data/scene/people-places.json', 'data/scene/south-end-2026.json',
  ...['grounds', 'scene', 'shore', 'streetscape', 'trees', 'ways'].map((f) => `src/content/${f}.generated.json`),
  ...atlas.map((f) => `src/atlas/${f}.ts`), 'scripts/compile-traffic.ts', 'scripts/standing.ts',
]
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
