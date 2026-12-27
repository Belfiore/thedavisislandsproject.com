import { test } from 'node:test'
import assert from 'node:assert/strict'
import { survey } from '../src/content/streetscape'
import { present } from '../src/content/village'
import type { Model, Part } from '../src/atlas/street/parts'
import { promenade } from '../src/atlas/street/promenade'
import { dateTrunk, isDatePalm, planted } from '../src/atlas/street/props'

const corners = (p: Part) => p.faces.flatMap((f) => f.slice(1) as number[][])

test('the palm the City names as a Canary Island date palm has its own form, at its measured size', () => {
  const model: Model = []
  promenade(model, present)
  const named = planted().filter((p) => p.drawn && isDatePalm(p) && /canariensis/.test(p.tree.species))
  // One row of the survey carries the name with a lidar height and crown.
  assert.deepEqual(named.map((p) => p.tree.id), ['tre-6240'])
  const row = survey.trees.find((t) => t.id === 'tre-6240')!
  assert.equal(row.speciesEvidence, 'verified_primary_fact')
  const parts = model.filter((p) => p.instances && /Canary Island date palm/.test(p.name))
  assert.equal(parts.length, 1)
  const [part] = parts
  assert.equal(part.instances!.length, 1)
  const copy = part.instances![0]
  // It carries its survey row and what the row cites, like every other tree.
  assert.equal(copy.from.source, 'tre-6240')
  assert.match(copy.from.basis ?? '', /Phoenix canariensis/)
  assert.ok(copy.from.refs!.length > 0)
  const all = corners(part)
  // Drawn height is the lidar's, to the centimetre.
  const top = Math.max(...all.map((c) => c[1]))
  assert.ok(Math.abs(top * copy.scale[1] - row.height!) < 0.01, `${top * copy.scale[1]}`)
  // The head is as wide as the lidar's crown: the longest leaf ends at its edge, and most end well inside it.
  const reach = all.filter((c) => c[1] > row.height! * 0.5).map((c) => Math.hypot(c[0], c[2]) * copy.scale[0]).sort((a, b) => a - b)
  assert.ok(Math.abs(reach.at(-1)! - row.crown! / 2) < 0.02, `${reach.at(-1)}`)
  assert.ok(reach[Math.floor(reach.length * 0.5)] < (row.crown! / 2) * 0.75)
  // The trunk at breast height is as thick as the City's inventory gives it.
  const breast = all.filter((c) => c[1] * copy.scale[1] < 2).map((c) => Math.hypot(c[0], c[2]) * copy.scale[0])
  const through = 2 * Math.max(...breast)
  assert.ok(through >= dateTrunk.low && through <= dateTrunk.high + 0.04, `${through}`)
  // Feather leaves: long and narrow, where the cabbage palm's are fans.
  const leaf = part.faces.filter((f) => ['#4f6a38', '#5b7440', '#476133', '#667c45'].includes(f[0] as string))
  assert.ok(leaf.length >= 500, `${leaf.length} leaf faces`)
  for (const f of leaf) {
    const cs = f.slice(1).filter((c) => Array.isArray(c)) as number[][]
    const sides = cs.map((c, i) => Math.hypot(...c.map((v, k) => v - cs[(i + 1) % cs.length][k])))
    // Each piece runs along the leaf for a metre or so and is no wider than a row of leaflets.
    assert.ok(Math.min(...sides) <= 0.7 && Math.max(...sides) > 0.5, `${sides}`)
  }
})

test('every other surveyed palm is still the cabbage palm, and no broadleaf tree is drawn as a palm', () => {
  const model: Model = []
  promenade(model, present)
  const palms = model.filter((p) => p.instances && /^Palm/.test(p.name))
  const sources = new Map(palms.flatMap((p) => p.instances!.map((i) => [i.from.source, p.name] as const)))
  // On the map each takes the form of the island's own palm of its kind, at its own height.
  for (const { name, instances } of palms) for (const { plant } of instances!) assert.ok(plant && plant.height > 5 && plant.kind === (name === 'Palm' ? 'sabal' : 'date'), name)
  for (const p of planted()) {
    if (!p.drawn) continue
    if (p.tree.kind !== 'palm') assert.ok(!sources.has(p.tree.id), p.tree.id)
    else assert.match(sources.get(p.tree.id)!, isDatePalm(p) ? /^Palm • (Canary Island date|Date) palm • tre-/ : /^Palm$/, p.tree.id)
  }
})
