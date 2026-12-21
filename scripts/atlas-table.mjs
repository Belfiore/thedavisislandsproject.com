// Turns the figures scripts/profile-atlas.mjs wrote into Markdown tables: one run on its own, or
// one beside another with the change.
//
//   node scripts/atlas-table.mjs before.json [after.json] [--title "..."]
import { readFileSync } from 'node:fs'

const argv = process.argv.slice(2)
const files = argv.filter((a, i) => !a.startsWith('--') && !(argv[i - 1] ?? '').startsWith('--'))
const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
const runs = files.map(read)
const names = { overview: 'Whole island', village: 'Village from 220 East', walk: 'Walk on East Davis', marina: 'Marina basin', residential: 'Residential street', past: 'The island in 1952' }
const round = (n, to = 0) => (n === undefined || n === null || Number.isNaN(n) ? '' : (Math.round(n * 10 ** to) / 10 ** to).toLocaleString('en-US'))
const figures = (r) =>
  r && {
    gpu: r.still?.fresh.gpu.median,
    flow: r.still?.flow.gpu.median,
    draws: r.still?.fresh.draws.median,
    triangles: r.still?.fresh.triangles.median,
    programs: r.card?.programs,
    textures: r.card?.textures,
    memory: r.card?.memory.total,
    first: r.load?.firstFrame,
    between: r.pan?.betweenFrames.median,
    panGpu: r.pan?.gpu.median,
    script: r.pan?.longestScript,
    over50: r.pan?.scriptOver50,
  }
const columns = [
  ['gpu', 'Frame on the card, ms', 1],
  ['draws', 'Draw calls', 0],
  ['triangles', 'Triangles', 0],
  ['programs', 'Shader programs', 0],
  ['textures', 'Textures', 0],
  ['memory', 'Card memory, MB (estimate)', 1],
  ['first', 'First frame, ms', 0],
  ['panGpu', 'Pan: frame on the card, ms', 1],
  ['between', 'Pan: between frames, ms', 1],
  ['script', 'Pan: longest script, ms', 1],
]
const find = (run, view, size) => run.results.find((r) => r.view === view && r.size === size)
const change = (a, b) => (a === undefined || b === undefined || !a ? '' : ` (${b >= a ? '+' : ''}${Math.round(((b - a) / a) * 100)}%)`)

for (const size of ['desktop', 'phone']) {
  console.log(`\n### ${size === 'desktop' ? '1440 by 900' : '390 by 844'}\n`)
  const views = [...new Set(runs.flatMap((run) => run.results.filter((r) => r.size === size).map((r) => r.view)))]
  if (runs.length === 1) {
    console.log('| View | ' + columns.map((c) => c[1]).join(' | ') + ' |')
    console.log('| --- | ' + columns.map(() => '---:').join(' | ') + ' |')
    for (const view of views) {
      const f = figures(find(runs[0], view, size))
      console.log(`| ${names[view] ?? view} | ` + columns.map(([key, , to]) => round(f?.[key], to)).join(' | ') + ' |')
    }
  } else {
    console.log('| View | Measure | ' + runs.map((r) => r.label).join(' | ') + ' |')
    console.log('| --- | --- | ' + runs.map(() => '---:').join(' | ') + ' |')
    for (const view of views) {
      const all = runs.map((run) => figures(find(run, view, size)))
      columns.forEach(([key, title, to], i) => {
        console.log(`| ${i ? '' : names[view] ?? view} | ${title} | ` + all.map((f, n) => round(f?.[key], to) + (n ? change(all[0]?.[key], f?.[key]) : '')).join(' | ') + ' |')
      })
    }
  }
}
const scripts = runs.map((run) => run.results[0]?.scripts)
console.log('\n### Script sent for /explore\n')
console.log('| Run | Scripts | Bytes | Gzipped | Scene chunks, gzipped |')
console.log('| --- | ---: | ---: | ---: | ---: |')
runs.forEach((run, i) => {
  const s = scripts[i]
  if (s) console.log(`| ${run.label} | ${s.count} | ${round(s.raw)} | ${round(s.gzip)} | ${round(s.scene.reduce((n, c) => n + c.gzip, 0))} |`)
})
