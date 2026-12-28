// One table of two or more runs of scripts/perf-free-graphics.mjs, side by side, with an empty
// column for one more: the same test run on a machine with a real graphics card (?perf=1, "Run 30 s test").
//
//   node scripts/perf-free-compare.mjs .local/perf-free/before/results.json .local/perf-free/after/results.json > table.md
//   node scripts/perf-free-compare.mjs main/results.json earlier/results.json now/results.json --size desktop
//
// For each view and stage: frames a second, the time 95% of frames come within, the longest
// frame, and how many frames took more than two display frames (33.5 ms). A stage in which
// nothing moves draws no frames, and says so. The last run named is the one held to the aim.
// --size keeps one size and leaves its column out.
import { readFileSync } from 'node:fs'

const argv = process.argv.slice(2)
const at = argv.indexOf('--size')
const size = at < 0 ? '' : argv[at + 1]
const runs = argv.filter((_, i) => at < 0 || (i !== at && i !== at + 1)).map((file) => JSON.parse(readFileSync(file, 'utf8')))
if (runs.length < 2) {
  console.error('usage: node scripts/perf-free-compare.mjs before/results.json [more/results.json ...] after/results.json [--size desktop|phone]')
  process.exit(1)
}
const key = (r) => `${r.view}|${r.size}|${r.stage}`
const last = runs[runs.length - 1]
const earlier = runs.slice(0, -1).map((run) => new Map(run.results.map((r) => [key(r), r])))
const told = (r) => (!r || !r.frames ? 'no frames' : `${r.fps} fps · p95 ${r.p95} · worst ${r.worst} · ${r.over33} over 33`)
// The aim: 95% of frames within 20 ms and none over 33 while something moves.
const met = (r) => (!r || !r.frames ? '' : r.within20 >= 95 && r.over33 === 0 ? 'yes' : 'no')
const head = ['view', ...(size ? [] : ['size']), 'stage', ...runs.map((run) => run.label), `aim met (${last.label})`, 'your computer']
console.log(`| ${head.join(' | ')} |`)
console.log(`|${head.map(() => '---').join('|')}|`)
for (const r of last.results) {
  if (size && r.size !== size) continue
  console.log(`| ${[r.view, ...(size ? [] : [r.size]), r.stage, ...earlier.map((was) => told(was.get(key(r)))), told(r), met(r), ''].join(' | ')} |`)
}
// How many stages in which something moves meet the aim, run by run.
const moving = (run) => run.results.filter((r) => r.frames && (!size || r.size === size))
console.error(runs.map((run) => `${run.label}: ${moving(run).filter((r) => met(r) === 'yes').length} of ${moving(run).length} stages meet the aim`).join('; '))
