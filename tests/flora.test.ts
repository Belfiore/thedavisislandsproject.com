// The forms of the greenery: every kind the tree survey can name is drawn as itself, near the eye and
// from afar, within a budget of triangles, at the width, height and colour it was measured at.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { beside, chance, crown, extent, flora, formFor, forms, frondBytes, grove, leafBytes, leafGrow, leafShare, ownGreen, placing, settled, speciesNames, standing, tint, type Kind, type Plant } from '../src/atlas/flora'

/** The kinds the survey names, and which of them are palms. */
const surveyed: Kind[] = ['oak', 'broadleaf', 'sabal', 'royal', 'coconut', 'queen', 'date', 'fan', 'conifer', 'crape', 'mangrove', 'flowering', 'areca', 'paradise', 'shrub']
/** What grows near the ground, and is left out of the view of the whole island. */
const low: Kind[] = ['shrub']
/** What has fronds or long leaves about a stem or a clump, and no crown of cards. */
const fronded: Kind[] = ['sabal', 'royal', 'coconut', 'queen', 'date', 'fan', 'areca', 'paradise']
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
  areca: [6.5, 2.6, 0],
  paradise: [6, 2.2, 1],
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
    assert.equal(!!dot, !low.includes(kind), `a ${kind} from over the whole island`)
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
  assert.ok(forms.oak.models.length >= 4)
})

test('each species the survey can name has an outline of its own, and no palm is ever drawn as a round tree', () => {
  const drawnAs = (name: string, size: [number, number, number] = [9, 3, 2]) => {
    const p = crown(40, 12, size[0], size[1], 3, name, size[2])
    return { kind: p.kind, form: formFor(p) }
  }
  const seen = new Map<string, string>()
  for (const name of speciesNames) {
    const { kind, form } = drawnAs(name)
    assert.ok(forms[kind].models[form], `${name} has a form`)
    seen.set(name, kind + form)
  }
  // Those a resident tells apart from across the street are not drawn alike.
  const told = ['laurel', 'camphor', 'magnolia', 'norfolk', 'cypress', 'pine', 'foxtail', 'bismarck', 'jacaranda', 'bougainvillea', 'sago']
  assert.equal(new Set(told.map((name) => seen.get(name))).size, told.length)
  for (const name of ['foxtail', 'bismarck']) assert.ok(palms.includes(drawnAs(name).kind), `a ${name} palm is a palm`)
  for (const name of [...palms, 'areca']) assert.ok(fronded.includes(drawnAs(name, [9, 2, 6]).kind))
  for (const name of ['oak', 'laurel', 'magnolia', 'camphor', 'pine', 'crape']) assert.ok(!fronded.includes(drawnAs(name, [15, 1.8, 9]).kind), `a slender ${name} is still no palm`)
  // A live oak is as wide as it is high or wider, and a laurel oak holds itself upright.
  assert.ok(formFor(crown(0, 0, 11, 8, 1, 'oak')) < 2 && formFor(crown(0, 0, 14, 5.5, 1, 'laurel')) === 2)
  // Nothing is in flower that the photograph does not show in flower: it was taken in November and December.
  const plain = formFor(crown(8, 8, 6, 3, 1, 'flowering', 2, '#6a7a44'))
  assert.equal(formFor(crown(90, 31, 6, 3, 1, 'flowering', 2)), plain)
  for (const tone of ['#b85a8c', '#c8492e', '#d8b84a']) assert.notEqual(formFor(crown(8, 8, 6, 3, 1, 'flowering', 2, tone)), plain)
})

test('the forms keep to their budget of triangles', () => {
  // How many of each kind the 2025 lidar survey found, as compiled on December 23, 2026: what a view is a mix of.
  const mix: Record<string, number> = { oak: 4985, broadleaf: 3176, sabal: 306, royal: 144, coconut: 95, queen: 3468, date: 54, fan: 297, conifer: 11, crape: 163, mangrove: 462, flowering: 49, areca: 657, shrub: 10899 }
  let cost = 0
  for (const kind of kinds) {
    const { models, dot } = forms[kind]
    const far = models.map((m) => triangles(m.far!().geometry()))
    for (const near of models.map((m) => triangles(m.near().geometry()))) assert.ok(near <= (palms.includes(kind) ? 700 : 900), `${near} triangles a near ${kind}`)
    for (const n of far) assert.ok(n <= 160, `${n} triangles a far ${kind}`)
    // Ten for a crown, seven for the fronds of a palm or four for a clump of arecas, and the six of the trunk under it, which the view of the whole island leaves out.
    if (dot) assert.equal(triangles(dot().geometry()), kind === 'areca' ? 10 : palms.includes(kind) ? 13 : 16)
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
        if (fronded.includes(kind) || kind === 'conifer' || kind === 'shrub') continue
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
        // The radius on record is that of a circle over as much ground as the crown. A ragged crown with bays in its edge
        // reaches a little farther with its longest boughs than such a circle, and it is the ground that is held to, in the next test.
        assert.ok(across / radius > 0.98 && across / radius < 1.12, `${name} is ${across.toFixed(2)} m to its edge, of ${radius.toFixed(2)}`)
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
        const close = level === 'near'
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
        // Taken this way, by the farthest leaf each way round, 667 crowns of the lidar's own outlines reach 1.05 of the radius on record, and one in
        // twenty more than 1.10. A drawn crown has sprays of leaves besides, which the lidar's quarter meters even out. How much ground it covers is held below.
        assert.ok(across > 0.92 && across < (close ? 1.2 : 1.25), `${kind} ${i} ${level} shows ${across.toFixed(2)} of its radius`)
      }
})

test('a crown covers the ground the lidar found it over, with daylight at its rim, at every share of its leaves that is drawn', () => {
  const { data, size } = leafBytes()
  const n = 72,
    half = 1.4
  /** The ground under a form seen from straight above, as a share of the circle of its radius: all of it, and what lies in the outer third of that circle. */
  const cover = (form: ReturnType<(typeof forms)['oak']['models'][0]['near']>, share: number, grow: number) => {
    const g = form.geometry()
    const [p, l, uv] = ['position', 'leaf', 'uv'].map((name) => g.getAttribute(name))
    const solid: number = g.userData.solid
    const last = solid + Math.round(((p.count - solid) / 6) * share) * 6
    const seen = new Uint8Array(n * n)
    for (let t = 0; t < last; t += 3) {
      // What closes the inside of a crown is always drawn, and does not grow as the others do when fewer are.
      const wide = l.getW(t) > 0.99 && l.getW(t) < 0.999 ? 1 : grow
      const c = [t, t + 1, t + 2].map((k) => [((p.getX(k) + l.getX(k) * wide + half) / half / 2) * n, ((p.getZ(k) - l.getY(k) * wide + half) / half / 2) * n, uv.getX(k), uv.getY(k)])
      const area = (c[1][0] - c[0][0]) * (c[2][1] - c[0][1]) - (c[2][0] - c[0][0]) * (c[1][1] - c[0][1])
      if (Math.abs(area) < 1e-9) continue
      const [xs, zs] = [0, 1].map((k) => c.map((v) => v[k]))
      for (let j = Math.max(0, Math.floor(Math.min(...zs))); j < Math.min(n, Math.ceil(Math.max(...zs))); j++)
        for (let i = Math.max(0, Math.floor(Math.min(...xs))); i < Math.min(n, Math.ceil(Math.max(...xs))); i++) {
          const b = ((i + 0.5 - c[0][0]) * (c[2][1] - c[0][1]) - (c[2][0] - c[0][0]) * (j + 0.5 - c[0][1])) / area,
            d = ((c[1][0] - c[0][0]) * (j + 0.5 - c[0][1]) - (i + 0.5 - c[0][0]) * (c[1][1] - c[0][1])) / area
          if (b < 0 || d < 0 || b + d > 1) continue
          const [u, v] = [2, 3].map((k) => c[0][k] * (1 - b - d) + c[1][k] * b + c[2][k] * d)
          if (data[(Math.min(size - 1, Math.floor(v * size)) * size + Math.min(size - 1, Math.floor(u * 2 * size))) * 4 + 3] > 107) seen[j * n + i] = 1
        }
    }
    let all = 0,
      rim = 0,
      ring = 0
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const away = Math.hypot(((i + 0.5) / n) * 2 * half - half, ((j + 0.5) / n) * 2 * half - half)
        all += seen[j * n + i]
        if (away > 0.82 && away < 1) {
          ring++
          rim += seen[j * n + i]
        }
      }
    return [(all * (2 * half) ** 2) / (n * n) / Math.PI, rim / ring]
  }
  for (const kind of ['oak', 'broadleaf', 'mangrove', 'flowering'] as Kind[])
    for (const [i, { near, far }] of forms[kind].models.entries())
      for (const [level, form, share] of [['near', near(), 1], ['a third of near', near(), leafShare(0)], ['far', far!(), 1]] as const) {
        const [ground, rim] = cover(form, share, leafGrow(share))
        assert.ok(ground > 0.8 && ground < 1.12, `${kind} ${i} ${level} covers ${ground.toFixed(2)} of its ground`)
        assert.ok(rim < 0.93, `${kind} ${i} ${level}: ${rim.toFixed(2)} of its rim is closed`)
      }
})

test('a wide oak is a dome and a slender one an upright tree, each with its leaves from where they were found', () => {
  assert.notEqual(formFor(tree('oak', 1, [9, 7, 2.4])), 2)
  // The forms that belong to a species are given to none that was not named.
  for (let i = 0; i < 30; i++) assert.ok(formFor(tree('broadleaf', i)) < 3 && formFor(tree('royal', i)) === 0 && formFor(tree('sabal', i)) < 2 && formFor(tree('shrub', i)) !== 2)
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
    assert.ok(far.x - p.x <= extent(p).height * (kind === 'oak' ? 0.5 : 0.32) + 1e-6)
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
      const own = ownGreen(p)
      const [r, g, b] = [own.r * t.r, own.g * t.g, own.b * t.b]
      // Neither black nor bleached, whatever was read: the darkest crowns of the photograph are a third as light as the middle one of their kind,
      // and the palest leaves let less than half the light back.
      assert.ok(t.g >= 0.33 && Math.min(t.r, t.b) >= 0.2 && Math.max(r, g, b) < 0.5, `${kind} toward ${green}: ${[r, g, b].map((v) => v.toFixed(2))}`)
      // A crape myrtle's last leaves are russet in December, and it may be as red as that.
      if (kind === 'crape') assert.ok(g > b && g > r * 0.55, `crape toward ${green} is a leaf's color`)
      else if (kind !== 'flowering') assert.ok(g > b && g > r * 0.8, `${kind} toward ${green} is still green`)
    }
    // Two crowns that differ in the photograph differ on the map, dark ones among themselves and pale ones too, in how light they are and in
    // hue: a yellow tree beside a dark one was once hardly to be told from it.
    const as = (green: string) => tint({ ...tree(kind, 3), green })
    for (const [dark, light] of [['#5d6051', '#8b8c63'], ['#3a4a2c', '#5d6051'], ['#7a7c55', '#a4a272']]) {
      const seen = Math.log(new T.Color(light).g / new T.Color(dark).g),
        laid = Math.log(as(light).g / as(dark).g)
      assert.ok(laid >= Math.min(seen * 0.5, 0.35), `a ${kind} of ${light} beside one of ${dark}: ${laid.toFixed(2)} of ${seen.toFixed(2)}`)
    }
    const [yellow, blue] = [as('#9c975c'), as('#6c7a62')]
    // A palm or a thin conifer lets the ground through, so what was read of it is held closer to its kind's own green.
    if (!fronded.includes(kind) && kind !== 'conifer') assert.ok(yellow.r / yellow.g > (blue.r / blue.g) * 1.05 && blue.b / blue.g > (yellow.b / yellow.g) * 1.05, `a yellow ${kind} and a blue-green one`)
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
  // A plain level for each model that has a plant, and one mass a kind. The detailed level is made when a plant is first seen that close.
  const models = new Set(plants.map((p) => p.kind + formFor(p))).size
  assert.equal(meshes.length, models + surveyed.length - low.length)
  const count = () => Object.fromEntries(surveyed.map((kind) => [kind, meshes.filter((m) => m.name === kind).reduce((n, m) => n + m.count, 0)]))
  const all = Object.fromEntries(surveyed.map((kind) => [kind, 9]))
  green.detail(false, new T.Vector3(), 300)
  assert.deepEqual(count(), all)
  assert.ok(meshes.every((m) => m.visible === m.count > 0))
  green.detail(true, new T.Vector3(60, 0, 0), 60)
  assert.deepEqual(count(), all)
  const close = meshes.filter((m) => m.userData.form === 'near')
  assert.ok(close.length > 0 && close.length <= models && close.every((m) => m.count > 0), `${close.length} detailed forms of ${models}`)
  green.detail(false, new T.Vector3(), 2000, true)
  assert.deepEqual(count(), { ...all, ...Object.fromEntries(low.map((kind) => [kind, 0])) }, 'a shrub is smaller than a pixel from there')
  // Each is drawn whole but for its trunk. Its corners were once counted as they are kept and not as they are drawn, and the island had no trees from afar.
  for (const m of meshes.filter((m) => m.count)) assert.equal(Math.min(m.geometry.index!.count, m.geometry.drawRange.count) / 3, m.name === 'areca' ? 4 : palms.includes(m.name as Kind) ? 7 : 10, m.name)
  // Where the frame is told, the trees well outside it are not sent.
  const frame = { across: 100, deep: 80, bearing: 0, tilt: 0, sharp: 0.5 }
  green.detail(false, new T.Vector3(9000, 0, 0), 2000, true, frame)
  assert.equal(meshes.reduce((n, m) => n + m.count, 0), 0)
  green.detail(false, new T.Vector3(), 2000, true, { ...frame, across: 3000, deep: 3000 })
  assert.equal(count().oak, 9)
  green.dispose()

  const few = flora([tree('royal', 1), tree('royal', 2)])
  assert.equal(few.group.children.length, 2)
  // A scene that counts what it holds on the card has every form from the start.
  few.steady()
  assert.equal(few.group.children.length, 3)
  few.dispose()
})

test('a hedge stands beside the fence it was planted along, all of it on one side, and never in it', () => {
  // A hedge and a fence read as two straight lines that cross at a few degrees, as many do.
  const hedge: Plant[] = Array.from({ length: 12 }, (_, i) => ({ kind: 'hedge', x: 2 + i * 4, z: 0.9 - i * 0.12, size: 4.12, tall: 2.4, wide: 1.4, turn: 0.03, tone: 0.5 }))
  const fence = { k: 'fence', t: 24, p: [0, 0, 480, 0] }
  const moved = beside(hedge, [fence])
  assert.equal(moved.length, hedge.length)
  for (const p of moved) assert.ok(p.z - p.wide! / 2 > 0.45 && p.z < 1.5, `${p.z.toFixed(2)} m from the fence, where its leaves would come through`)
  // It keeps its length and its place along the fence, and lies along it.
  for (const [i, p] of moved.entries()) assert.ok(p.x === hedge[i].x && p.size === hedge[i].size && (Math.abs(p.z - hedge[i].z) < 1e-9 || Math.abs(p.turn!) < 1e-9))
  // One that crosses it, one that is clear of it, and one with no fence stay as they were.
  const across: Plant = { ...hedge[0], turn: Math.PI / 2 },
    clear: Plant = { ...hedge[0], z: 4 }
  assert.deepEqual(beside([across, clear], [fence]), [across, clear])
  assert.deepEqual(beside(hedge, []), hedge)
  assert.deepEqual(beside(hedge, [{ ...fence, t: 4 }]), hedge, 'a curb is no fence')
})

test('low growth by rule gives way where the shrubs were surveyed, and no palm has a crown as wide as an oak', () => {
  const shrub: Plant = { kind: 'shrub', x: 0, z: 0, size: 1, turn: 0, tone: 0.5 }
  const ruled: Plant = { ...shrub, x: 9, ruled: true }
  assert.deepEqual(settled([ruled]), [ruled], 'on a map with no survey of them the rule stands')
  assert.deepEqual(settled([shrub, ruled]), [shrub])
  // The street survey pairs a date palm's name with the crown of the tree over it, and has a palm at one of that crown's tops.
  const wide = crown(0, 0, 12.7, 6.65, 1, 'date'),
    top = crown(3, 1, 12.4, 2, 2, 'sabal'),
    other = crown(30, 1, 12.4, 2, 2, 'sabal')
  const out = settled([wide, top, other])
  assert.deepEqual(out.map((p) => p.kind), ['oak', 'sabal'])
  const { radius, height } = extent(out[0])
  assert.ok(Math.abs(radius - 6.65) < 0.4 && Math.abs(height - 12.7) < 0.4, `${radius} by ${height}`)
})
