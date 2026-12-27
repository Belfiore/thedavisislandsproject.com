// One table of two runs of scripts/perf-free-graphics.mjs, side by side, with an empty column
// for a third: the same test run on a machine with a real graphics card (?perf=1, "Run 30 s test").
//
//   node scripts/perf-free-compare.mjs .local/perf-free/before/results.json .local/perf-free/after/results.json > table.md
//
// For each view and stage: frames a second, the time 95% of frames come within, the longest
// frame, and how many frames took more than two display frames (33.5 ms). A stage in which
// nothing moves on the baseline's page draws no frames, and says so.
import { readFileSync } from 'node:fs'

const [before, after] = process.argv.slice(2).map((file) => JSON.parse(readFileSync(file, 'utf8')))
if (!before || !after) {
  console.error('usage: node scripts/perf-free-compare.mjs before/results.json after/results.json')
  process.exit(1)
}
const key = (r) => `${r.view}|${r.size}|${r.stage}`
const was = new Map(before.results.map((r) => [key(r), r]))
const told = (r) => (!r || !r.frames ? 'no frames' : `${r.fps} fps · p95 ${r.p95} · worst ${r.worst} · ${r.over33} over 33`)
// The aim: 95% of frames within 20 ms and none over 33 while something moves.
const met = (r) => (!r || !r.frames ? '' : r.within20 >= 95 && r.over33 === 0 ? 'yes' : 'no')
console.log(`| view | size | stage | ${before.label} | ${after.label} | aim met (${after.label}) | your computer |`)
console.log('|---|---|---|---|---|---|---|')
for (const r of after.results) console.log(`| ${r.view} | ${r.size} | ${r.stage} | ${told(was.get(key(r)))} | ${told(r)} | ${met(r)} | |`)
