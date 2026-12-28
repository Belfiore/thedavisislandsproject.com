import { unbounded } from '../src/atlas/budget'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import * as T from 'three'
import { local, type AtlasData } from '../src/atlas/geo'
import { afloat, rampDocks } from '../src/atlas/marina'
import { amongRocks, groundOf, kinds, landward, presentLand, presentShore, reaches, rings, rooted, shoreToday, slopeAt, thicket, trimmed, trimmer, type Kind } from '../src/atlas/shore'
import { brink, cell, shoreField, waterLevel, type XY } from '../src/atlas/water'

const atlas = JSON.parse(readFileSync('public/atlas.json', 'utf8')) as AtlasData
type Row = { id: string; ring: number; kind: Kind; line: XY[]; width?: number[]; source: string; date: string; confidence: string; sorted_by: string; sorted_on: string; seen: number; crest: number; [key: string]: unknown }
const record = JSON.parse(readFileSync('data/scene/shore-2026.json', 'utf8')) as { stretches: Row[]; [key: string]: unknown }
const within = ([x, z]: XY, ring: XY[]) => {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[ax, az], [bx, bz]] = [ring[i], ring[j]]
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside
  }
  return inside
}
const toLine = ([x, z]: XY, line: XY[]) =>
  Math.min(
    ...line.slice(1).map(([bx, bz], i) => {
      const [ax, az] = line[i]
      const [dx, dz] = [bx - ax, bz - az]
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
      return Math.hypot(ax + dx * t - x, az + dz * t - z)
    }),
  )
/** The kind of shore nearest a place, and how far off it is. */
const kindAt = (x: number, z: number) => {
  let best = { far: Infinity, kind: '' as Kind | '', rock: undefined as string | undefined }
  for (const ring of rings)
    for (const s of ring.stretches) {
      const line = Array.from({ length: s.count }, (_, i) => ring.line[(s.at + i) % ring.line.length])
      const far = toLine([x, z], line)
      if (far < best.far) best = { far, kind: s.kind, rock: s.rock }
    }
  return best
}

test('each stretch of the shore says where it is from, when, and how sure it is, and the record is small', () => {
  assert.ok(statSync('data/scene/shore-2026.json').size < 300_000)
  assert.ok(record.stretches.length > 40)
  const ids = new Set(record.stretches.map((s) => s.id))
  assert.equal(ids.size, record.stretches.length)
  const vouched = (row: Record<string, unknown>, what: string) => {
    assert.ok(['src-3205', 'src-3207'].includes(row.source as string), `${what}: ${String(row.source)}`)
    assert.match(row.date as string, /^20\d\d-\d\d/)
    assert.ok(['measured', 'interpreted', 'estimated'].includes(row.confidence as string), what)
  }
  for (const s of record.stretches) {
    vouched(s, s.id)
    // The line is the lidar's and the sort is the aerial's. Where less than half of the edge was seen the line is not called measured.
    assert.equal(s.source, 'src-3205')
    assert.equal(s.sorted_by, 'src-3207')
    assert.equal(s.confidence, s.seen > 0.5 ? 'measured' : 'interpreted', s.id)
    assert.ok(kinds.includes(s.kind))
    // A wall has no slope, and all else has one, of a width for each place.
    if (s.kind === 'seawall') assert.equal(s.width, undefined)
    else assert.equal(s.width!.length, s.line.length)
  }
  for (const [name, rows] of Object.entries(record)) if (Array.isArray(rows) && name !== 'thicket' && name !== 'stretches') rows.forEach((row, i) => vouched(row as Record<string, unknown>, `${name} ${i}`))
})

test('today’s shore is two closed lines, clockwise, that never cross themselves', () => {
  assert.equal(rings.length, 2)
  for (const { line, stretches } of rings) {
    const n = line.length
    assert.ok(line.reduce((sum, [x, z], i) => sum + x * line[(i + 1) % n][1] - line[(i + 1) % n][0] * z, 0) > 0)
    // The stretches follow each other round the whole of it.
    stretches.forEach((s, i) => assert.equal((s.at + s.count - 1) % n, stretches[(i + 1) % stretches.length].at))
    const boxes = new Map<string, number[]>()
    line.forEach(([ax, az], i) => {
      const [bx, bz] = line[(i + 1) % n]
      assert.ok(Math.hypot(bx - ax, bz - az) > 0.02, `two places in one at ${ax}, ${az}`)
      for (let x = Math.floor(Math.min(ax, bx) / 20); x <= Math.floor(Math.max(ax, bx) / 20); x++)
        for (let z = Math.floor(Math.min(az, bz) / 20); z <= Math.floor(Math.max(az, bz) / 20); z++) {
          const key = x + ':' + z
          for (const j of boxes.get(key) ?? []) {
            if (j === i || (j + 1) % n === i || (i + 1) % n === j) continue
            const [[cx, cz], [dx, dz]] = [line[j], line[(j + 1) % n]]
            const side = (px: number, pz: number, qx: number, qz: number, rx: number, rz: number) => Math.sign((qx - px) * (rz - pz) - (qz - pz) * (rx - px))
            assert.ok(!(side(ax, az, bx, bz, cx, cz) * side(ax, az, bx, bz, dx, dz) < 0 && side(cx, cz, dx, dz, ax, az) * side(cx, cz, dx, dz, bx, bz) < 0), `the shore crosses itself at ${ax}, ${az}`)
          }
          boxes.set(key, [...(boxes.get(key) ?? []), i])
        }
    })
  }
})

type Wall = [x: number, z: number, slack: number]
const WALLS: Wall[] = [
  [1212, 950, 0.6], [-399, 1277, 0.4], [-331.6, -677.3, 0.6], [276.7, 636.7, 0.6], [267.7, 631.4, 0.6], [560.6, -720.4, 0.6],
  // Behind docks, boats in their lifts and roofs over the water, which hide the wall from above.
  [207.6, 550.6, 0.5], [204, 540, 0.6], [197, 508, 0.6], [-164.2, 765, 0.4], [-155.2, 650, 0.8], [-365.4, 451.6, 0.6],
]

test('the line lies where the lidar has the edge of the land', () => {
  // Read by hand off the lidar's returns of January 2025, a hand's width more or less. The first is the wall at the airport, which
  // the old outline had 8 m out in the water. At the next the wall bows out past the old outline, round a terrace or a pool.
  for (const [x, z, slack] of WALLS) assert.ok(kindAt(x, z).far < slack && kindAt(x, z).kind === 'seawall', `${x}, ${z}: ${JSON.stringify(kindAt(x, z))}`)
  // The map's first outline and today's agree on the island as a whole.
  const area = (ring: XY[]) => Math.abs(ring.reduce((sum, [x, z], i) => sum + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * z, 0)) / 2
  const [old, now] = [atlas.land.map((ring) => ring.map((p) => local(p) as XY)), presentLand.map((ring) => ring.map((p) => local(p) as XY))].map((all) => all.reduce((sum, ring) => sum + area(ring), 0))
  assert.ok(Math.abs(now / old - 1) < 0.015, `${now} and ${old} square meters`)
})

test('every kind of shore is where the aerial shows it', () => {
  const places: [number, number, Kind, string?][] = [
    [874, -75, 'riprap', 'brown'], [1253, 720, 'riprap', 'brown'], [665, -508, 'riprap', 'brown'], [585, 1554, 'riprap', 'pale'], [884, 1623, 'riprap', 'pale'],
    // Broken stone a pace long down the causeway and round the park's spit, and cobbles round its tip.
    [1077, 1491, 'riprap', 'rubble'], [1137, 1417, 'riprap', 'rubble'], [313, 1475, 'riprap', 'rubble'], [383, 1564, 'riprap', 'cobble'],
    [1042, 1454, 'beach'], [1146, 1119, 'beach'], [633, 1530, 'beach'],
    [930, 1559, 'mangrove'], [1054, 1261, 'mangrove'], [131, -1617, 'mangrove'],
    [577, 1290, 'seawall'], [-441, 167, 'seawall'], [76, 288, 'seawall'], [905, 1130, 'seawall'],
    [1029, 1197, 'ramp'], [1192, 1237, 'ramp'],
  ]
  for (const [x, z, kind, rock] of places) {
    const found = kindAt(x, z)
    assert.ok(found.far < 9, `${x}, ${z}: the shore is ${found.far} m off`)
    assert.equal(found.kind, kind, `${x}, ${z}`)
    if (rock) assert.equal(found.rock, rock, `${x}, ${z}`)
  }
  const long = (kind: Kind) => rings.reduce((sum, ring) => sum + ring.stretches.filter((s) => s.kind === kind).reduce((n, s) => n + Array.from({ length: s.count - 1 }, (_, i) => Math.hypot(...[0, 1].map((k) => ring.line[(s.at + i + 1) % ring.line.length][k] - ring.line[(s.at + i) % ring.line.length][k]))).reduce((a, b) => a + b, 0), 0), 0)
  // In meters: most of the island has a wall, and rock lies along the channel and round the south point.
  for (const [kind, least, most] of [['seawall', 12500, 13700], ['riprap', 3400, 3900], ['mangrove', 900, 1250], ['beach', 480, 620], ['ramp', 25, 40]] as [Kind, number, number][]) assert.ok(long(kind) > least && long(kind) < most, `${kind}: ${long(kind)} m`)
})

test('what was drawn by eye is where the aerial has it: the head of the canal, the tip of the spit, the corners of the walls', () => {
  const water = (p: XY) => !presentShore.some((ring) => within(p, ring))
  // The creek goes on under the leaves, 3 to 5 m wide, to its end.
  for (const p of [[507, 599.5], [510, 603.6], [513, 607.5], [515.6, 611.6], [517.6, 616]] as XY[]) assert.ok(water(p), `no water at ${p}`)
  for (const p of [[503, 607], [508, 613], [519, 608], [517, 623], [524, 618]] as XY[]) assert.ok(!water(p), `water at ${p}`)
  // The stones round the tip go 14 m from the lawn to the water, and the old line lay behind their middle.
  for (const [x, z] of [[375, 1562.6], [336, 1537.5], [413.2, 1535.6]] as XY[]) assert.ok(kindAt(x, z).far < 1.6 && kindAt(x, z).rock === 'cobble', `${x}, ${z}: ${JSON.stringify(kindAt(x, z))}`)
  // Two walls run straight on where the rule had rounded the corner or bent them: by their pale caps.
  for (const [x, z] of [[985.5, 1115.95], [1002.6, 1111.5], [270, 1432.55], [258, 1439.1], [237.7, 1450.4], [287.4, 1422]] as XY[]) assert.ok(kindAt(x, z).far < 0.35 && kindAt(x, z).kind === 'seawall', `${x}, ${z}: ${JSON.stringify(kindAt(x, z))}`)
  // Past an outfall on Channel Drive the wall behind the rock is one line. The tops of the bank are its face.
  const [a, b]: XY[] = [[637.6, -561.2], [653.2, -529.5]]
  const tops = rings[0].stretches.flatMap((s) => (s.strip ? s.top! : [])).filter(([x, z]) => z > a[1] + 0.5 && z < b[1] - 0.5 && Math.hypot(x - 645, z + 545) < 20)
  assert.ok(tops.length > 3)
  for (const p of tops) assert.ok(toLine(p, [a, b]) < 0.35, `the wall is ${toLine(p, [a, b])} m out of line at ${p}`)
})

test('a wall has one cap from end to end, and the low wall behind a bank of rock is straight', () => {
  for (const s of record.stretches) {
    const caps = (s.caps ?? []) as [number, number, string][]
    for (const [, wide] of caps) assert.ok(wide === caps[0][1] && wide >= 0.4 && wide <= 0.9, `${s.id}: caps of ${wide} and ${caps[0][1]} m`)
  }
  for (const ring of rings)
    for (const s of ring.stretches) {
      if (!s.strip) continue
      // From one place to the next but one, over no more than 25 m, it is never a hand's width out of line.
      let [bent, all] = [0, 0]
      for (let i = 1; i + 1 < s.count; i++) {
        const [p, q, r] = [s.top![i - 1], s.top![i], s.top![i + 1]]
        // At the foot of the bridges the wall turns a corner.
        if (Math.hypot(r[0] - p[0], r[1] - p[1]) > 25 || Math.hypot(q[0] + 235, q[1] + 1678) < 3) continue
        all++
        if (toLine(q, [p, r]) > 0.3) bent++
      }
      assert.ok(bent <= all * 0.06, `${bent} bends in ${all} places of a wall behind ${s.rock} rock`)
    }
})

test('what shows through the water is what the aerial shows: sand off the beaches, weed off the spit, and nothing where it is deep', () => {
  /** The readings at the place nearest one given, and how far it is. */
  const off = (x: number, z: number) => {
    let best = { far: Infinity, sand: [] as number[], weed: [] as number[], tone: '' }
    for (const ring of rings)
      for (const s of ring.stretches)
        for (const part of s.bottom?.parts ?? [])
          for (const v of part) {
            const far = Math.hypot(v.at[0] - x, v.at[1] - z)
            if (far < best.far) best = { far, sand: v.sand, weed: v.weed, tone: s.bottom!.tone }
          }
    return best
  }
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length
  for (const ring of rings)
    for (const s of ring.stretches) {
      // Every shore but a wall's was read, and each reading goes out from the line itself.
      if (s.kind !== 'seawall') assert.ok(s.bottom?.parts.length, `nothing off a ${s.kind} at ${ring.line[s.at]}`)
      for (const part of s.bottom?.parts ?? [])
        for (const v of part) {
          assert.ok(v.sand.length === v.weed.length && v.weed.length === v.light.length && v.sand.length >= 1 && v.sand.length <= reaches.length)
          assert.ok([...v.sand, ...v.weed, ...v.light].every((n) => n >= 0 && n <= 1) && Math.abs(Math.hypot(...v.out) - 1) < 0.02)
          assert.ok(Math.min(...presentShore.map((line) => toLine(v.at, [...line, line[0]]))) < 0.3, `a reading adrift at ${v.at}`)
        }
    }
  // Where one kind of shore meets the next, both look into the water the same way, so that no edge of the one shows across the other,
  // and round a hollow no two ways out cross.
  let joints = 0
  for (const { stretches } of rings)
    stretches.forEach((s, i) => {
      const [a, b] = [s.bottom?.parts.at(-1)?.at(-1), stretches[(i + 1) % stretches.length].bottom?.parts[0]?.[0]]
      if (a && b && Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) < 3) {
        joints++
        assert.deepEqual([a.sand, a.weed, a.out, a.tone], [b.sand, b.weed, b.out, b.tone], `a seam at ${a.at}`)
      }
      for (const part of s.bottom?.parts ?? [])
        for (let k = 1; k < part.length; k++)
          for (let j = 0; j < Math.min(part[k].sand.length, part[k - 1].sand.length); j++) {
            const [p, q] = [part[k - 1].spots![j], part[k].spots![j]]
            const along = [part[k].at[0] - part[k - 1].at[0], part[k].at[1] - part[k - 1].at[1]]
            assert.ok((q[0] - p[0]) * along[0] + (q[1] - p[1]) * along[1] > -9, `two ways out cross at ${p}`)
          }
    })
  assert.ok(joints > 8, `${joints} joints`)
  // Amber out to some 8 m below the airport's wall, and from the beach to the breakwater and past it.
  const [airport, beach] = [off(1262, 740), off(1146, 1119)]
  assert.ok(airport.far < 8 && mean(airport.sand.slice(1, 4)) > 0.45 && mean(airport.sand.slice(6)) < 0.25, JSON.stringify(airport))
  assert.ok(beach.far < 8 && mean(beach.sand.slice(1, 7)) > 0.7 && beach.sand[9] < 0.4, JSON.stringify(beach))
  for (const { tone } of [airport, beach]) {
    const [r, , b] = [1, 3, 5].map((i) => parseInt(tone.slice(i, i + 2), 16))
    assert.ok(r > b * 1.6, `sand the color of ${tone}`)
  }
  // Weed and drowned stones close round the spit's tip and off the park's wall, and hardly any on the sand of the beach.
  for (const [x, z] of [[375, 1563], [340, 1545], [572, 1300]] as XY[]) assert.ok(mean(off(x, z).weed.slice(1, 4)) > 0.55, `${x}, ${z}: ${JSON.stringify(off(x, z))}`)
  assert.ok(mean(beach.weed) < 0.2, JSON.stringify(beach))
  // The channel off the airport's rock farther north is deep up to the stones.
  assert.ok(mean(off(870, -85).sand) < 0.1, JSON.stringify(off(870, -85)))
})

test('from the water to the lawn the ground rises without a step, and a beach has no wall', () => {
  for (const ring of rings)
    for (const s of ring.stretches) {
      if (s.kind === 'seawall') continue
      for (let i = 0; i < s.count; i += 5) {
        const [p, q] = [ring.line[(s.at + i) % ring.line.length], s.top![i]]
        const wide = Math.hypot(q[0] - p[0], q[1] - p[1])
        assert.ok(wide > 0.5 && wide < 17, `${s.kind} ${wide} m wide at ${p}`)
        const at = (t: number) => slopeAt(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)
        const mid = at(0.5)
        if (mid !== undefined) assert.ok(mid > waterLevel - 0.1 && mid < 2.2, `${mid} at ${p}`)
        if (s.kind === 'beach' && wide > 4) {
          // Sand rises less than one in three.
          const [low, high] = [at(0.2), at(0.8)]
          if (low !== undefined && high !== undefined) assert.ok(high >= low - 0.02 && (high - low) / (wide * 0.6) < 0.34, `sand as steep as ${(high - low) / (wide * 0.6)} at ${p}`)
        }
      }
    }
  // The middle of the island is no slope.
  assert.equal(slopeAt(0, 0), undefined)
  assert.ok(!amongRocks(0, 0))
})

test('what the survey has on the ground is cut back to the land, and what lies inland is left as it is', () => {
  const field = shoreField(presentShore, cell, undefined, true)
  const cut = trimmer(field)
  const inland: XY[] = [[-10, -10], [10, -10], [10, 10], [-10, 10]]
  assert.equal(cut(inland), inland)
  // A square half in the water keeps the half on land; one off the shore goes.
  const wall = rings[0].stretches.find((s) => s.kind === 'seawall' && s.count > 6)!
  const [x, z] = rings[0].line[(wall.at + 3) % rings[0].line.length]
  const half = cut([[x - 12, z - 12], [x + 12, z - 12], [x + 12, z + 12], [x - 12, z + 12]])
  assert.ok(half.length > 3)
  for (const p of half) assert.ok(presentShore.some((ring) => within(p, ring)) || Math.min(...presentShore.map((ring) => toLine(p, ring))) < 0.05, `${p} is over the water`)
  assert.deepEqual(cut([[1262, 720], [1270, 720], [1270, 728]]), [])
  assert.deepEqual(trimmed([[0, 0], [4, 0], [4, 4], [0, 4]], [[2, -10], [20, -10], [20, 10], [2, 10]]).map(([a]) => a >= 2), [true, true, true, true])

  // And so with all of today's paving and lots: nothing of it hangs over the water.
  const grounds = JSON.parse(readFileSync('src/content/grounds.generated.json', 'utf8')) as Parameters<typeof landward>[0]
  const today = landward(grounds, cut)
  assert.ok(today.paving.length > grounds.paving.length * 0.99)
  let over = 0
  for (const row of [...today.paving, ...(today.lots ?? [])])
    for (let i = 0; i < row.r.length; i += 2) {
      const p: XY = [row.r[i] / 10, row.r[i + 1] / 10]
      if (!presentShore.some((ring) => within(p, ring)) && Math.min(...presentShore.map((ring) => toLine(p, ring))) > 0.35) over++
    }
  assert.equal(over, 0)

  // A yard's fence ends at the seawall, or a stride past it, as by the courts north of the marina, where the aerial shows it, and one
  // drawn across a canal stops on either side. The airport's three run on into the bay.
  const wet = (p: XY) => !presentShore.some((ring) => within(p, ring)) && Math.min(...presentShore.map((ring) => toLine(p, ring))) > 1
  const afield = today.barriers.filter((b) => {
    if (b.k === 'hedge' || b.k === 'seawall') return false
    const ends = Array.from({ length: b.p.length / 2 }, (_, i): XY => [b.p[i * 2] / 10, b.p[i * 2 + 1] / 10])
    return ends.some((p, i) => wet(p) || (i > 0 && wet([(p[0] + ends[i - 1][0]) / 2, (p[1] + ends[i - 1][1]) / 2])))
  })
  assert.equal(afield.length, 3, JSON.stringify(afield))
  for (const b of afield) assert.ok(b.p[0] > 11000 && (b.m === 'chain-link' || b.m === 'picket'), JSON.stringify(b))
  // All else of the fences stays, and of the hedges, but for those of the wild shore, which nobody clips: they are loose shrubs there.
  assert.ok(today.barriers.length > grounds.barriers.length * 0.995)
  const hedges = (list: typeof grounds.barriers) => list.filter((b) => b.k === 'hedge').map((b): XY => [(b.p[0] + b.p[b.p.length - 2]) / 20, (b.p[1] + b.p[b.p.length - 1]) / 20])
  const wild: XY[] = [[1122, 1403], [1047, 1483], [1105, 1442], [978, 1570], [272, 1431]]
  for (const [x, z] of wild) assert.ok(!hedges(today.barriers).some(([a, b]) => Math.hypot(a - x, b - z) < 6), `a hedge at ${x}, ${z}`)
  assert.ok(hedges(grounds.barriers).length - hedges(today.barriers).length < 15)
  const shrubs = today.planting!.shrubs.slice(grounds.planting?.shrubs.length ?? 0)
  assert.ok(shrubs.length % 5 === 0 && shrubs.length > 20)
  for (let i = 0; i < shrubs.length; i += 5) assert.ok(kindAt(shrubs[i] / 10, shrubs[i + 1] / 10).far < 32 && shrubs[i + 2] > 3 && shrubs[i + 3] < 30, `${shrubs.slice(i, i + 5)}`)

  // Dry grass at the foot of a wall, boats on trailers and the loose shell beside the causeway's road are no slabs of concrete.
  const paved = ([x, z]: XY) => today.paving.filter((row) => row.u !== 'road' && within([x, z], Array.from({ length: row.r.length / 2 }, (_, i): XY => [row.r[i * 2] / 10, row.r[i * 2 + 1] / 10])))
  for (const p of [[246, 1445.4], [288.6, 1426.7], [895, 1603.2], [900.4, 1606.4], [649.6, -536.4], [519.1, 1329.6], [1111, 1410], [1071.3, 1464.6], [1096.6, 1391.4], [1057.2, 1501]] as XY[]) assert.deepEqual(paved(p).map((row) => row.s), [], `paving at ${p}`)
  // Nor do the painted spaces of a car park stand in the grass where the boats lie on their trailers.
  for (const row of today.stalls) for (const [x, z] of row.p) assert.ok(x < 8330 || x > 8450 || z < 15980 || z > 16200, `a stall at ${x / 10}, ${z / 10}`)
  // The club's road is a road's width, and grass lies on either side.
  assert.equal(paved([930, 1581.5])[0].s, 'asphalt')
  for (const p of [[930, 1571], [935, 1592], [960, 1577]] as XY[]) assert.equal(paved(p).length, 0, `paving at ${p}`)
})

test('plants on a slope stand on it, a tree that leans over the seawall has its foot on land, and the thicket keeps to the mangroves', () => {
  const plain = { kind: 'oak', x: 0, z: 0, size: 7, turn: 0, tone: 0.5 } as const
  const [oak, mangrove, far] = rooted([{ ...plain, x: -116.3, z: 115.7, tall: 15.3 }, { ...plain, kind: 'mangrove', x: 1040, z: 1223.9, size: 3, tall: 5 }, plain])
  assert.ok(presentShore.some((ring) => within([oak.x, oak.z], ring)) && Math.hypot(oak.x + 116.3, oak.z - 115.7) < 6)
  assert.ok(mangrove.x === 1040 && mangrove.ground! < 0 && mangrove.ground! >= waterLevel)
  assert.equal(far, plain)
  // Nor does a trunk stand in the water whose crown is over the land: the oak behind the wall of the canal south of Ladoga Avenue.
  const [leaning] = rooted([{ ...plain, x: 295.9, z: 640.6, tall: 15.5, foot: [5.6, 2.8] }])
  assert.ok(presentShore.some((ring) => within([leaning.x + leaning.foot![0], leaning.z + leaning.foot![1]], ring)))
  const beach = rings[0].stretches.filter((s) => s.kind === 'beach').sort((a, b) => b.count - a.count)[0]
  const i = beach.count >> 1
  const [p, q] = [rings[0].line[(beach.at + i) % rings[0].line.length], beach.top![i]]
  const plant = { kind: 'hedge', x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, size: 1 } as unknown as Parameters<typeof rooted>[0][number]
  const inland = { ...plant, x: 0, z: 0 }
  const [down, level] = rooted([plant, inland])
  assert.ok(down.ground! > waterLevel && down.ground! < 0.5)
  assert.equal(level, inland)
  const clumps = thicket()
  assert.ok(clumps.length > 1000)
  for (const c of clumps) {
    const found = kindAt(c.x, c.z)
    // The widest are at the head of the canal west of Severn Avenue, where the mud goes 30 m inland.
    assert.ok(found.far < 32, `a clump ${found.far} m from the water at ${c.x}, ${c.z}`)
    assert.ok(c.ground! <= waterLevel + 0.5 && c.tall! >= 1)
  }
})

test('the shore is drawn: rocks only where there is rock, near squares made when they are close, and a band from afar', () => {
  const shore = shoreToday()!
  const land = shore.group.getObjectByName('Land') as T.Mesh
  land.geometry.computeBoundingBox()
  assert.ok(Math.abs(land.geometry.boundingBox!.max.y - 0.5) < 1e-6)
  const count = (o: T.Object3D) => {
    let [triangles, draws] = [0, 0]
    o.traverseVisible((m) => {
      if (!(m instanceof T.Mesh)) return
      const g = m.geometry as T.BufferGeometry
      const one = (g.index ? g.index.count : g.getAttribute('position').count) / 3
      const many = m instanceof T.InstancedMesh ? m.count : 1
      if (many) draws++
      triangles += one * many
    })
    return { triangles, draws }
  }
  // As the map asks for it: the view is 2400 m high at a zoom of 1, and 900 pixels.
  const see = (x: number, z: number, zoom: number) => {
    const high = 2400 / zoom
    const frame = { across: high * 0.75, deep: high / 2, bearing: 0, tilt: 0, sharp: 900 / high }
    for (let i = 0; i < 400; i++) if (!shore.detail(zoom >= 5, frame.sharp, frame, new T.Vector3(x, 0, z), unbounded) && !shore.waiting) break
    return count(shore.group)
  }
  // The whole island is a band of a few thousand triangles, in a handful of draws.
  const far = see(400, 0, 2)
  assert.ok(far.triangles < 60_000 && far.draws <= 6, JSON.stringify(far))
  const near = see(870, 1622, 11)
  assert.ok(near.triangles < 450_000 && near.draws < 90, JSON.stringify(near))
  const close = see(870, 1622, 40)
  assert.ok(close.triangles > 5_000 && close.triangles < 260_000, JSON.stringify(close))
  // Each stone lies at a bank of rock, or on one of the two heaps in the water off the beach.
  const m = new T.Matrix4(),
    at = new T.Vector3()
  shore.group.traverse((o) => {
    if (!(o instanceof T.InstancedMesh) || o.name !== 'Rocks') return
    for (let i = 0; i < o.count; i += 37) {
      o.getMatrixAt(i, m)
      at.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld)
      const found = kindAt(at.x, at.z)
      assert.ok((found.kind === 'riprap' && found.far < 18) || Math.hypot(at.x - 1160, at.z - 1110) < 45, `a stone at ${at.x}, ${at.z}, ${found.far} m from ${found.kind}`)
      assert.ok(at.y > waterLevel - 1.2 && at.y < 2.4)
    }
  })
  // The breakwater is stones all over, end to end, and none of it bare.
  see(1171, 1136, 40)
  const heap: XY[] = []
  shore.group.traverse((o) => {
    if (!(o instanceof T.InstancedMesh) || o.name !== 'Rocks') return
    for (let i = 0; i < (o.instanceMatrix.count as number); i++) {
      o.getMatrixAt(i, m)
      at.setFromMatrixPosition(m)
      if (Math.abs(at.x - 1170) < 5 && Math.abs(at.z - 1135) < 13) heap.push([at.x, at.z])
    }
  })
  assert.ok(heap.length > 200, `${heap.length} stones`)
  for (let z = 1127; z <= 1143; z += 2) for (const x of [1169.2, 1170.4, 1171.6]) assert.ok(heap.some((p) => Math.hypot(p[0] - x, p[1] - z) < 0.8), `no stone at ${x}, ${z}`)
  shore.dispose()
})

test('no stone is left from a closer look: not after a walk on the street, nor after a look from afar', () => {
  // The south end, where the rock lies, at the scales of the map's own zooms.
  const shore = shoreToday()!
  const at = new T.Vector3(870, 0, 1622)
  const see = (zoom: number) => {
    const high = 2400 / zoom
    const frame = { across: high * 0.75, deep: high / 2, bearing: 0, tilt: 0, sharp: 900 / high }
    for (let i = 0; i < 400; i++) if (!shore.detail(zoom >= 5, frame.sharp, frame, at, unbounded) && !shore.waiting) break
    let stones = 0
    shore.group.traverse((o) => { if (o instanceof T.InstancedMesh && o.name === 'Rocks') stones += o.count })
    return stones
  }
  const [wide, close] = [see(5.05), see(20)]
  assert.ok(close > wide + 2000, `${wide} stones at zoom 5, ${close} at 20`)
  assert.equal(see(5.05), wide)
  // On the street every stone is drawn, whatever its size.
  shore.detail(true)
  assert.equal(see(5.05), wide)
  // From afar the shore is a band, and no stone is counted there.
  see(20)
  see(4.9)
  assert.equal(see(5.05), wide)
  shore.dispose()
})
test('an exact field knows the wall to a hand’s width, and the field of the earlier years is the one it was', () => {
  const old = atlas.land.map((ring) => ring.map((p) => local(p) as XY))
  const [plain, again, exact] = [shoreField(old), shoreField(old, cell), shoreField(presentShore, cell, undefined, true)]
  assert.deepEqual(again.data, plain.data)
  // The second figure of a cell is how far its middle lies from the line, out at sea above the middle of the scale and on land below it.
  let checked = 0
  for (let row = 0; row < exact.height; row += 7)
    for (let col = 0; col < exact.width; col += 3) {
      const v = exact.data[(row * exact.width + col) * 2 + 1]
      if (v < 20 || v > 235) continue
      const p: XY = [exact.west + (col + 0.5) * cell, exact.north + (row + 0.5) * cell]
      const off = Math.min(...presentShore.map((ring) => toLine(p, ring))) * (presentShore.some((ring) => within(p, ring)) ? -1 : 1)
      assert.ok(Math.abs(((v - 127.5) / 127.5) * brink - off) < 0.08, `${((v - 127.5) / 127.5) * brink} for ${off} m at ${p}`)
      checked++
    }
  assert.ok(checked > 200, String(checked))
})

test('the beach grass stands on the sand of the airport’s beach, behind the water and in front of the fence', () => {
  const [row] = record.oats as { clumps: [number, number, number, number][] }[]
  assert.ok(row.clumps.length > 200 && row.clumps.length < 400)
  for (const [lon, lat, wide, high] of row.clumps) {
    const p = local([lon, lat]) as XY
    assert.ok(presentShore.some((ring) => within(p, ring)) && kindAt(...p).far < 26, `${p}`)
    assert.ok(wide > 0.1 && wide <= 1.1 && high >= 0.3 && high <= 2.2)
  }
})

test('the public boat ramp: its floats lie on the water, joined, and the ways down begin on land', () => {
  const inside = (p: XY) => presentShore.some((ring) => within(p, ring))
  const boxes = rampDocks.floats.map(({ a, b, wide }) => ({ line: [a, b], wide }))
  for (const { line, wide } of boxes) for (const p of line) assert.ok(!inside(p) && Math.min(...presentShore.map((ring) => toLine(p, ring))) > wide / 2, `a float ashore at ${p}`)
  for (const { head, foot } of rampDocks.gangways) {
    assert.ok(Math.min(...presentShore.map((ring) => toLine(head, ring))) < 2.5 || inside(head), `the way down at ${head} starts over water`)
    assert.ok(boxes.some(({ line, wide }) => toLine(foot, line) < wide / 2 + 0.5), `the way down to ${foot} ends in the water`)
  }
  for (const p of rampDocks.piles) assert.ok(boxes.some(({ line, wide }) => toLine(p, line) < wide / 2 + 1.3), `a pile adrift at ${p}`)
  for (const p of rampDocks.posts) assert.ok(!inside(p), `a post ashore at ${p}`)
  assert.ok(rampDocks.wall.line.every((p) => !inside(p)) && rampDocks.wall.top > afloat)
})

test('the bottom off one kind of shore goes over into the next one’s little by little, with no line across the shallows', () => {
  let joints = 0
  for (const { stretches } of rings)
    stretches.forEach((s, i) => {
      const next = stretches[(i + 1) % stretches.length]
      const [before, after] = [s.bottom?.parts.at(-1), next.bottom?.parts[0]]
      if (!before || !after || Math.hypot(before.at(-1)!.at[0] - after[0].at[0], before.at(-1)!.at[1] - after[0].at[1]) > 0.01) return
      joints++
      for (const [part, own] of [[[...before].reverse(), s.bottom!.tone], [after, next.bottom!.tone]] as const)
        for (let k = 1; k < part.length; k++) {
          const run = Math.hypot(part[k].at[0] - part[k - 1].at[0], part[k].at[1] - part[k - 1].at[1])
          const [a, b] = [part[k - 1], part[k]].map((p) => new T.Color(p.tone ?? own).getHex(T.SRGBColorSpace))
          const step = Math.max(...[16, 8, 0].map((by) => Math.abs(((a >> by) & 255) - ((b >> by) & 255))))
          assert.ok(step <= 4 + run * 6, `the bottom changes by ${step} of 255 in ${run.toFixed(1)} m at ${part[k].at.map(Math.round)}`)
        }
    })
  assert.ok(joints > 10, `${joints} joints`)
})
