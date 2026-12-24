// The forms of the greenery: every kind the tree survey can name is drawn as itself, near the eye and
// from afar, within a budget of triangles, at the width, height and colour it was measured at.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { chance, crown, extent, flora, formFor, forms, frondBytes, grove, leafBytes, ownGreen, placing, standing, tint, type Kind, type Plant } from '../src/atlas/flora'

/** The kinds the survey names, and which of them are palms. */
const surveyed: Kind[] = ['oak', 'broadleaf', 'sabal', 'royal', 'coconut', 'queen', 'date', 'fan', 'conifer', 'crape', 'mangrove', 'flowering', 'shrub']
const palms: Kind[] = ['sabal', 'royal', 'coconut', 'queen', 'date', 'fan']
const kinds = Object.keys(forms) as Kind[]
type Row = Parameters<typeof grove>[0]['trees'][number]
const triangles = (g: T.BufferGeometry) => g.getAttribute('position').count / 3
/** The middling tree of each kind in the 2025 lidar survey: height, crown radius and lowest leaves, in metres. */
const usual: Record<string, [number, number, number]> = {
  oak: [10.4, 4.2, 3.3],
  broadleaf: [5.1, 1.7, 1.1],
  sabal: [7.6, 2, 4.5],
  royal: [13.8, 2.8, 9],
  coconut: [9.4, 2.7, 5.2],
  queen: [7.3, 1.9, 3.7],
  date: [7.3, 2.6, 3.4],
  fan: [17.6, 1.6, 14.8],
  conifer: [7.4, 1.7, 2],
  crape: [4.3, 1.9, 2.1],
  mangrove: [2.3, 1.3, 0],
  flowering: [4.8, 1.6, 1.7],
  shrub: [2.1, 1.1, 0.6],
}
const tree = (kind: string, i = 0, [tall, wide, base] = usual[kind]): Plant => crown(30 + i * 17.3, -40 + i * 9.1, tall, wide, i, kind, base)

/**
 * The corners of a plant as the card draws them, seen from above: the trunk and the crown stretched
 * as the shader stretches them, and each card of leaves taken to where its leaves end, across and upward.
 */
function drawn(p: Plant, near: boolean) {
  const model = forms[p.kind].models[formFor(p)]
  const form = near ? model.near() : model.far!()
  const [from, to, tall] = standing(p),
    m = placing(p, 0)
  return Array.from({ length: form.positions.length / 3 }, (_, i) => {
    const [x, y, z] = form.positions.slice(i * 3, i * 3 + 3)
    const up = y < from ? (y * to) / Math.max(1e-6, from) : tall - ((tall - y) * (tall - to)) / (tall - from)
    const [across, above, beside, leafy] = form.leaves.slice(i * 4, i * 4 + 4)
    const own = Math.hypot(across, above) * 0.56
    return { at: new T.Vector3(x, up, z).applyMatrix4(m), own, rise: above ? Math.abs(beside / above) * own * Math.min((m.elements[5] * (tall - to)) / (tall - from), 2 * extent(p).radius) : 0, leafy: leafy > 0 }
  })
}

test('every kind of the survey has a form of its own, near and far, and one mass for the whole island', () => {
  const seen = new Map<string, string>()
  for (const kind of surveyed) {
    const { models, dot } = forms[kind]
    assert.ok(models.length >= 1)
    if (kind !== 'shrub') assert.ok(dot, `a ${kind} from over the whole island`)
    for (const [i, { near, far }] of models.entries()) {
      assert.ok(far, `a ${kind} from afar`)
      const levels = [['near', near()], ['far', far()], ...(dot && !i ? [['dot', dot()] as const] : [])] as const
      for (const [level, form] of levels) {
        const print = form.positions.map((v) => v.toFixed(3)).join()
        assert.ok(!seen.has(print), `${kind} ${i} ${level} is drawn as ${seen.get(print)}`)
        seen.set(print, `${kind} ${i} ${level}`)
        assert.ok([...form.positions, ...form.normals, ...form.colours, ...form.uvs, ...form.leaves].every(Number.isFinite))
      }
    }
  }
  // The commonest tree is never one model at different sizes.
  assert.equal(forms.oak.models.length, 4)
})

test('the forms keep to their budget of triangles', () => {
  // How many of each kind the 2025 lidar survey found, as compiled on December 23, 2026: what a view is a mix of.
  const mix: Record<string, number> = { oak: 4985, broadleaf: 3176, sabal: 306, royal: 144, coconut: 95, queen: 3468, date: 54, fan: 297, conifer: 11, crape: 163, mangrove: 462, flowering: 49, shrub: 11556 }
  let cost = 0
  for (const kind of kinds) {
    const { models, dot } = forms[kind]
    const far = models.map((m) => triangles(m.far!().geometry()))
    for (const near of models.map((m) => triangles(m.near().geometry()))) assert.ok(near <= (palms.includes(kind) ? 700 : 900), `${near} triangles a near ${kind}`)
    for (const n of far) assert.ok(n <= 160, `${n} triangles a far ${kind}`)
    // Twenty for the crown, and the six of the trunk under it, which the view of the whole island leaves out.
    if (dot) assert.equal(triangles(dot().geometry()), 26)
    cost += ((mix[kind] ?? 0) * far.reduce((n, v) => n + v, 0)) / far.length
  }
  const mean = cost / Object.values(mix).reduce((n, v) => n + v, 0)
  assert.ok(mean < 110, `${mean.toFixed(0)} triangles a plant from afar, over the mix of the island`)
})

test('a tree is drawn at the width and height it was measured at, whatever its kind', () => {
  for (const kind of surveyed)
    for (const near of [true, false])
      for (let i = 0; i < 6; i++) {
        // The usual size, then the same tree a third taller, then a third wider.
        const [tall, wide, base] = usual[kind]
        const p = tree(kind, i, [tall * (i % 3 === 1 ? 1.33 : 1), wide * (i % 3 === 2 ? 1.33 : 1), base])
        const name = `${kind} ${i} ${near ? 'near' : 'far'}`
        const { radius, height } = extent(p)
        const leaves = drawn(p, near).filter((v) => v.leafy)
        const m = placing(p, 0).elements
        const top = Math.max(...leaves.map((v) => v.at.y + v.rise))
        // A crown a third taller for its width than most of its kind has its leaves stretched only so far, so its top is let off a little more.
        assert.ok(Math.abs(top / height - 1) < (i % 3 === 1 ? 0.08 : 0.06), `${name} stands ${top.toFixed(2)} m of ${height.toFixed(2)}`)
        // A frond's corners are clear air, so what grows fronds is measured by what shows of it, in the next test.
        if (palms.includes(kind) || kind === 'conifer' || kind === 'shrub') continue
        // The mean of the farthest leaf each way round is the crown's radius, measured from the trunk's line, which leans with the tree, and with its turn taken off.
        const reach = new Array<number>(16).fill(0)
        for (const v of leaves) {
          const up = v.at.y / m[5]
          const x = v.at.x - m[12] - m[4] * up,
            z = v.at.z - m[14] - m[6] * up
          const sector = Math.floor((((Math.atan2(z, x) + p.turn + Math.PI * 5) % (Math.PI * 2)) / (Math.PI * 2)) * 15.999)
          reach[sector] = Math.max(reach[sector], Math.hypot(x, z) + v.own * radius)
        }
        const across = reach.reduce((n, v) => n + v, 0) / reach.filter((v) => v > 0).length
        // From afar a ragged crown is fifty cards, and where they fall among the sixteen directions counts for a little.
        assert.ok(Math.abs(across / radius - 1) < (near ? 0.03 : 0.05), `${name} is ${across.toFixed(2)} m to its edge, of ${radius.toFixed(2)}`)
      }
})

test('what shows of a plant from above is as wide as it was measured', () => {
  // The two halves of the sheet: a leaf shows where the shader keeps it.
  const [leaves, fronds] = [leafBytes(), frondBytes()]
  const shows = (u: number, v: number) => {
    const { data, size } = u < 0.5 ? leaves : fronds
    const x = Math.min(size - 1, Math.floor((u % 0.5) * 2 * size)),
      y = Math.min(size - 1, Math.floor(v * size))
    return data[(y * size + x) * 4 + 3] >= 0.42 * 255
  }
  for (const kind of surveyed)
    for (const [i, { near, far }] of forms[kind].models.entries())
      for (const [level, form] of [['near', near()], ['far', far!()]] as const) {
        const reach = new Array<number>(16).fill(0)
        const { positions: p, leaves: l, uvs } = form
        for (let at = 0; at < p.length / 3; at += 3) {
          if (!(l[at * 4 + 3] > 0)) continue
          const corners = [at, at + 1, at + 2].map((k) => [p[k * 3] + l[k * 4], p[k * 3 + 2] - l[k * 4 + 1], uvs[k * 2], uvs[k * 2 + 1]])
          for (let a = 0; a <= 24; a++)
            for (let b = 0; a + b <= 24; b++) {
              const [x, z, u, v] = [0, 1, 2, 3].map((k) => (corners[0][k] * a + corners[1][k] * b + corners[2][k] * (24 - a - b)) / 24)
              const away = Math.hypot(x, z),
                sector = Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 15.999)
              if (away > reach[sector] && shows(u, v)) reach[sector] = away
            }
        }
        const across = reach.reduce((n, v) => n + v, 0) / 16
        assert.ok(across > 0.93 && across < 1.13, `${kind} ${i} ${level} shows ${across.toFixed(2)} of its radius`)
      }
})

test('a wide oak is a dome and a slender one an upright tree, each with its leaves from where they were found', () => {
  assert.notEqual(formFor(tree('oak', 1, [9, 7, 2.4])), 2)
  assert.equal(formFor(tree('oak', 1, [11, 3, 4])), 2)
  for (const base of [1.5, 3, 5]) {
    const [, to, tall] = standing(tree('broadleaf', 2, [11, 3, base]))
    assert.ok(Math.abs((to / tall) * 11 - base) < 0.01)
  }
  // A taller palm is more trunk, not a deeper head.
  const head = (p: Plant) => p.size * (1 - standing(p)[1] / standing(p)[2])
  const short = head(crown(5, 5, 9, 2, 1, 'sabal')),
    high = head(crown(5, 5, 15, 2, 1, 'sabal'))
  assert.ok(Math.abs(short / high - 1) < 0.05, `${short} and ${high} m of head`)
})

test('a tree whose trunk was seen stands on it, and keeps its crown where the lidar found that', () => {
  for (const kind of ['oak', 'queen', 'conifer']) {
    const p: Plant = { ...tree(kind, 4), foot: [1.2, -0.9] }
    const m = placing(p, 0)
    const foot = new T.Vector3().applyMatrix4(m)
    assert.ok(Math.hypot(foot.x - p.x - 1.2, foot.z - p.z + 0.9) < 1e-6)
    const middle = new T.Vector3(0, (kind === 'queen' ? 0.92 : 0.7) * standing(p)[2], 0).applyMatrix4(m)
    assert.ok(Math.hypot(middle.x - p.x, middle.z - p.z) < 1e-6)
    // One far from its crown is brought only as far as a tree of that height leans.
    const far = new T.Vector3().applyMatrix4(placing({ ...p, foot: [30, 0] }, 0))
    assert.ok(far.x - p.x <= extent(p).height * 0.32 + 1e-6)
  }
  const [near, plain] = grove({ kinds: ['oak'], greens: [], trees: [[0, 0, 90, 40, 20, 0, -1, 12, -9] as unknown as Row, [0, 0, 90, 40, 20, 0, -1]] })
  assert.deepEqual(near.foot, [1.2, -0.9])
  assert.equal(plain.foot, undefined)
})

test('each tree is tinted toward the green the aerial shows, and stays a tree', () => {
  for (const kind of surveyed) {
    for (const [i, green] of ['#5d6051', '#3a4a2c', '#8fa05a', '#ffffff', '#000000', '#c02020', '#2040c0'].entries()) {
      const p = { ...tree(kind, i), green }
      const t = tint(p)
      for (const v of [t.r, t.g, t.b]) assert.ok(v >= 0.4 && v <= 2.5, `${kind} toward ${green}: ${v}`)
      const own = ownGreen(p)
      const [r, g, b] = [own.r * t.r, own.g * t.g, own.b * t.b]
      if (kind !== 'flowering') assert.ok(g > b && g > r * 0.8, `${kind} toward ${green} is still green`)
      if (i > 2) continue
      // Nearer to the wanted lightness than the form's own green is, unless that was there already.
      const want = new T.Color(green).g * 1.35
      const before = Math.abs(Math.log(own.g / want)),
        after = Math.abs(Math.log(g / want))
      assert.ok(after < before || after < 0.12, `${kind} toward ${green}: ${before.toFixed(2)} then ${after.toFixed(2)}`)
    }
    assert.ok(tint({ ...tree(kind, 3), green: '#8fa05a' }).g > tint({ ...tree(kind, 3), green: '#3a4a2c' }).g)
  }
  // Two neighbours with no colour of their own still differ.
  assert.ok(!tint(tree('oak', 1)).equals(tint(tree('oak', 2))))
})

test('the greenery is the same on every visit', () => {
  const rows = Array.from({ length: 60 }, (_, i) => [i * 71 - 900, 400 - i * 53, 70 + i, 22 + (i % 5) * 6, 24, i % surveyed.length, i % 3] as Row)
  const survey = { kinds: surveyed as string[], greens: ['#5d6051', '#3a4a2c', '#8fa05a'], trees: rows }
  const plants = grove(survey)
  assert.deepEqual(grove(survey), plants)
  // A tree keeps its own look when others are taken off the list or added to it.
  assert.deepEqual(grove({ ...survey, trees: rows.slice(20) }), plants.slice(20))
  for (const [i, p] of plants.entries()) {
    assert.equal(p.kind, surveyed[i % surveyed.length])
    assert.deepEqual(placing(p).elements, placing({ ...p }).elements)
    assert.deepEqual(tint(p).toArray(), tint({ ...p }).toArray())
  }
  for (const kind of kinds) assert.deepEqual(forms[kind].models[0].near().positions, forms[kind].models[0].near().positions)
  assert.ok(Buffer.from(frondBytes().data.buffer).equals(Buffer.from(frondBytes().data.buffer)))
  assert.equal(chance(7, 3), chance(7, 3))
})

test('hedges meet end to end at the width and height surveyed, and long ones are drawn in lengths', () => {
  const p: Plant = { kind: 'hedge', x: 4, z: 6, size: 3.5, tall: 2.2, wide: 1.3, turn: 0.4, tone: 0.5 }
  const sides = (q: Plant) => {
    const m = placing(q).elements
    return [Math.hypot(m[0], m[1], m[2]), m[5], Math.hypot(m[8], m[9], m[10])].map((v) => +v.toFixed(6))
  }
  assert.deepEqual(sides(p), [3.5, 2.2, 1.3])
  assert.deepEqual(sides({ ...p, wide: undefined }), [3.5, 2.2, 0.9], 'one planted by rule is 0.9 m wide')
  // The box under the leaves runs the whole length, so that two lengths touch.
  for (const near of [true, false]) {
    const form = near ? forms.hedge.models[0].near() : forms.hedge.models[0].far!()
    const ends = form.positions.filter((_, i) => i % 3 === 0 && i < (form.solid ?? Infinity) * 3)
    assert.ok(Math.min(...ends) === -0.5 && Math.max(...ends) === 0.5)
  }
  const green = flora([{ ...p, size: 11 }, p])
  green.detail(true, new T.Vector3(), 50)
  assert.equal(green.counts.hedge, 2)
  assert.equal(
    (green.group.children as T.InstancedMesh[]).reduce((n, m) => n + m.count, 0),
    4,
  )
  green.dispose()
})

test('a form with no plants has no mesh, and every tree is drawn once at every distance', () => {
  const none = flora([])
  assert.equal(none.group.children.length, 0)
  none.dispose()
  const plants = surveyed.flatMap((kind) => Array.from({ length: 9 }, (_, i) => tree(kind, i)))
  const green = flora(plants)
  const meshes = green.group.children as T.InstancedMesh[]
  assert.ok(meshes.every((m) => surveyed.includes(m.name as Kind) && m.instanceMatrix.count > 0))
  // Two levels for each model that has a plant, and one mass a kind.
  const models = new Set(plants.map((p) => p.kind + formFor(p))).size
  assert.equal(meshes.length, models * 2 + surveyed.length - 1)
  const count = () => Object.fromEntries(surveyed.map((kind) => [kind, meshes.filter((m) => m.name === kind).reduce((n, m) => n + m.count, 0)]))
  const all = Object.fromEntries(surveyed.map((kind) => [kind, 9]))
  green.detail(false, new T.Vector3(), 300)
  assert.deepEqual(count(), all)
  assert.ok(meshes.every((m) => m.visible === m.count > 0))
  green.detail(true, new T.Vector3(60, 0, 0), 60)
  assert.deepEqual(count(), all)
  green.detail(false, new T.Vector3(), 2000, true)
  assert.deepEqual(count(), { ...all, shrub: 0 }, 'a shrub is smaller than a pixel from there')
  green.dispose()

  const few = flora([tree('royal', 1), tree('royal', 2)])
  assert.equal(few.group.children.length, 3)
  few.dispose()
})
